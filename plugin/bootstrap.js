var base, graphWindow,session,quitting=false,disabled=false,restoring=false;
const resumePref="extensions.paperMap.openCollection";
function quittingSoon(){quitting=true}
function ready(main){
  return main&&!main.closed&&main.ZoteroPane?.collectionsView&&main.ZoteroPane.itemsView;
}
async function restoreGraph(main){
  const id=Services.prefs.getIntPref(resumePref,0);
  if(!id||restoring||session||disabled)return;
  restoring=true;
  try{
    await Zotero.uiReadyPromise;
    for(let i=0;i<100&&!main.closed&&!disabled&&!ready(main);i++)await Zotero.Promise.delay(100);
    if(disabled||session||!ready(main)||!Services.prefs.getIntPref(resumePref,0))return;
    const last=Zotero.Collections.get(id);
    const target=main.ZoteroPane.getSelectedCollections()[0]||last;
    if(target&&!target.deleted){
      await Zotero.Libraries.get(target.libraryID).waitForDataLoad("item");
      if(!disabled&&!session&&ready(main))await openGraph(main,target);
    }
    else Services.prefs.clearUserPref(resumePref);
  }catch(e){Zotero.logError(e)}
  finally{restoring=false}
}
function install(){}
function uninstall(){}
function startup({rootURI}) {
  base = rootURI;
  disabled=quitting=false;
  Services.obs.addObserver(quittingSoon,"quit-application-granted");
  for (const window of Zotero.getMainWindows()) onMainWindowLoad({window});
}
function onMainWindowLoad({window}) {
  if(session&&!session.main)session.main=window;
  else if(!session)restoreGraph(window);
  const d = window.document;
  const launch = () => openGraph(window).catch(e => {
    Zotero.logError(e);
    Zotero.alert(window,"文献关系图谱",String(e));
  });
  const anchor = d.getElementById("zotero-tb-note-add");
  if (!anchor || d.getElementById("paper-orbit-button")) return;
  const button = d.createXULElement("toolbarbutton");
  button.id = "paper-orbit-button";
  button.classList.add("zotero-tb-button");
  button.setAttribute("tooltiptext","PaperOrbit · 打开文献关系图谱");
  button.setAttribute("aria-label","打开文献关系图谱");
  button.setAttribute("tabindex","0");
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="context-stroke #858994" stroke-width="1.7"><path d="M5 5l4 4m3 0 3-3m-4 6 3 3M8 11l-4 4"/><circle cx="10" cy="10" r="3"/><circle cx="4" cy="4" r="2.2"/><circle cx="16" cy="5" r="2"/><circle cx="15" cy="16" r="2.2"/><circle cx="3.5" cy="15.5" r="1.7"/></svg>';
  button.style.setProperty("-moz-context-properties","stroke");
  button.style.stroke="currentColor";
  button.style.listStyleImage='url("data:image/svg+xml,'+encodeURIComponent(svg)+'")';
  button.addEventListener("command",launch);
  anchor.after(button);
}
function onMainWindowUnload({window}) {
  if(session?.main===window)session.main=null;
  window.document.getElementById("paper-orbit-button")?.remove();
}
function shutdown(data,reason) {
  disabled=true;
  Services.obs.removeObserver(quittingSoon,"quit-application-granted");
  if(reason===2)quitting=true;
  if(!quitting)Services.prefs.clearUserPref(resumePref);
  session?.stop?.();
  if (graphWindow && !graphWindow.closed) graphWindow.close();
  for (const window of Zotero.getMainWindows()) onMainWindowUnload({window});
}
async function openGraph(main,collection=main.ZoteroPane.getSelectedCollections()[0]) {
  if (!collection) return Zotero.alert(main,"文献关系图谱","请先在左侧选择一个文献分类。");
  const papers=collectionPapers(collection);
  if (graphWindow && !graphWindow.closed) graphWindow.close();
  const w = graphWindow = main.openDialog("about:blank","paperMap","chrome,dialog=no,resizable,width=1100,height=720");
  const connection=session={main,scope:communityPref(collection)};
  await Zotero.Promise.delay(250);
  if(disabled||connection!==session)return;
  if(w.closed){session=null;return}
  Services.prefs.setIntPref(resumePref,collection.id);
  w.addEventListener("unload",()=>{
    connection.stop?.();
    if(session!==connection)return;
    session=null;
    if(!quitting&&!disabled&&connection.main&&!connection.main.closed)Services.prefs.clearUserPref(resumePref);
  },{once:true});
  for (const file of ["cytoscape.min.js","graph.js","filter.js","bridge.js","insights.js","dictionary.js","analytics.js","theme.js","communities.js","workspace.js","view.js"]) {
    Services.scriptloader.loadSubScript(base+file,w);
  }
  const pref="extensions.paperMap.physics";
  const live=w.renderGraph(collection.name,w.JSON.parse(JSON.stringify(papers)),async (libraryID,key)=>{
    const item = await Zotero.Items.getByLibraryAndKeyAsync(libraryID,key);
    if(!item||item.deleted)throw Error("条目已删除");
    const target=connection.main;
    if(!ready(target))throw Error("请先重新打开 Zotero 主窗口。");
    await target.ZoteroPane.selectItem(item.id);
    target.focus();
  },Services.prefs.getStringPref(pref,"{}"),value=>Services.prefs.setStringPref(pref,value),{
    refresh:()=>connection.refresh?.(),
    dictionary:Services.prefs.getStringPref("extensions.paperMap.dictionary",""),
    saveDictionary(value){
      if(new w.TextEncoder().encode(value).length>950000)throw Error("词典过大，请精简规则");
      Services.prefs.setStringPref("extensions.paperMap.dictionary",value);
    },
    async dictionaryFile(text){
      const {FilePicker}=ChromeUtils.importESModule("chrome://zotero/content/modules/filePicker.mjs");
      const fp=new FilePicker(),save=text!==null;
      fp.init(w,save?"导出关键词词典":"导入关键词词典",save?fp.modeSave:fp.modeOpen);
      fp.appendFilter("JSON","*.json");
      if(save)fp.defaultString="PaperOrbit-keywords.json";
      const result=await fp.show();
      if(result!==fp.returnOK&&result!==fp.returnReplace)return null;
      if(save){
        await IOUtils.writeUTF8(fp.file,text,{noOverwrite:result!==fp.returnReplace});
        return true;
      }
      if((await IOUtils.stat(fp.file)).size>1000000)throw Error("词典文件超过 1 MB");
      return IOUtils.readUTF8(fp.file);
    },
    async readPaper(libraryID,key){
      const item=await Zotero.Items.getByLibraryAndKeyAsync(libraryID,key);
      if(!item||item.deleted)throw Error("原条目已删除");
      const data={abstract:String(item.getField("abstractNote")||"").trim(),notes:[]};
      try{
        const ids=item.getNotes();
        const notes=ids.length?await Zotero.Items.getAsync(ids):[];
        for(const note of notes){
          if(!note||note.deleted||!note.isNote())continue;
          // Parse into an inert template. Only text crosses into the graph window.
          const template=w.document.createElementNS("http://www.w3.org/1999/xhtml","template");
          template.innerHTML=note.getNote();
          const fragment=template.content;
          for(const el of fragment.querySelectorAll("script,style,iframe,object,embed,template"))el.remove();
          for(const el of fragment.querySelectorAll("br,p,li,h1,h2,h3,h4,div,tr"))el.after("\n");
          for(const el of fragment.querySelectorAll("td,th"))el.after("  ");
          const text=fragment.textContent.replace(/\n{3,}/g,"\n\n").trim();
          data.notes.push({title:note.getNoteTitle(),key:note.key,text});
        }
      }catch(e){Zotero.logError(e);data.error=true}
      return data;
    },
    async saveStar(libraryID,key,enabled){
      const item=await Zotero.Items.getByLibraryAndKeyAsync(libraryID,key);
      if(!item||item.deleted)throw new Error("条目已删除，请重新打开图谱");
      if(!item.isEditable())throw new Error("当前文献没有编辑权限");
      if(item.hasTag("/star")===enabled)return;
      const before=item.getTags();
      try{
        if(enabled)item.addTag("/star");else item.removeTag("/star");
        await item.saveTx();
      }catch(error){
        item.setTags(before);
        throw error;
      }
    },
    readCommunityPrefs:()=>connection.scope?Services.prefs.getStringPref(connection.scope,"{}"):"{}",
    saveCommunityPrefs(value){
      if(!connection.scope)return;
      if(new w.TextEncoder().encode(value).length>950000)throw Error("社区设置过大");
      Services.prefs.setStringPref(connection.scope,value);
    },
    readCombinations:()=>Services.prefs.getStringPref("extensions.paperMap.combinations","[]"),
    saveCombinations(value){
      if(new w.TextEncoder().encode(value).length>950000)throw Error("收藏容量不足");
      Services.prefs.setStringPref("extensions.paperMap.combinations",value);
    },
    copyTitle(title){
      Components.classes["@mozilla.org/widget/clipboardhelper;1"]
        .getService(Components.interfaces.nsIClipboardHelper).copyString(title);
    }
  });
  watchCollection(connection,w,collection,papers,live);
}

function communityPref(collection){
  return "extensions.paperMap.community."+collection.libraryID+"."+collection.key;
}

function collectionPapers(collection){
  const items = collection.getChildItems().filter(i => i.isRegularItem() && !i.deleted);
  return items.map(i => ({
    author:i.getCreators()[0]?.lastName || "", key:i.key, libraryID:i.libraryID, title:i.getField("title") || "无标题",
    creators:i.getCreators().map(c=>[c.firstName,c.lastName].filter(Boolean).join(" ")),
    journal:i.getField("publicationTitle")||i.getField("proceedingsTitle")||i.getField("bookTitle"),
    doi:i.getField("DOI"),
    published:i.getField("date",false,true)?.slice(0,10) || "",
    year:i.getField("date",false,true)?.match(/^(?!0000)\d{4}/)?.[0] || "", starred:i.hasTag("/star"),
    tags:i.getTags().filter(t=>t.tag.trim().toLowerCase()!=="/star")
  }));
}

// Notifications cover edits. Only poll the selection ID, never the full library.
function watchCollection(connection,w,initial,papers,live){
  let attached=connection.main,force=false;
  function owner(){
    if(!ready(connection.main))connection.main=Zotero.getMainWindows().find(ready)||null;
    return connection.main;
  }
  connection.refresh=()=>{
    if(!owner()){live.announce("等待 Zotero 主窗口重新打开");return}
    force=true;refresh();
  };
  let current=initial.id,signature=JSON.stringify(papers),timer,stopped=false;
  let itemChanges=false;
  function schedule(){
    if(stopped)return;
    w.clearTimeout(timer);
    timer=w.setTimeout(refresh,240);
  }
  function refresh(){
    if(stopped||w.closed)return;
    try{
      const target=owner();
      if(!target)return;
      let collection=target.ZoteroPane.getSelectedCollections()[0];
      if(!collection&&force&&current)collection=Zotero.Collections.get(current);
      if(collection?.deleted)collection=null;
      if(!collection){
        const previous=current&&Zotero.Collections.get(current);
        if(current&&(!previous||previous.deleted)){
          connection.scope=null;
          live.update("请选择文献分类",w.JSON.parse("[]"),true);
          current=null;signature="[]";Services.prefs.clearUserPref(resumePref);
        }
        if(force)live.announce("请先选择文献分类");
        force=false;return;
      }
      if(live.busy()){schedule();return}
      const changed=current!==collection.id;
      const next=collectionPapers(collection),json=JSON.stringify(next);
      if(force||changed||signature!==json){
        connection.scope=communityPref(collection);
        live.update(collection.name,w.JSON.parse(json),changed);
        current=collection.id;signature=json;
        Services.prefs.setIntPref(resumePref,current);
      }else{
        live.rename(collection.name);
        if(itemChanges)live.read();
      }
      if(force)live.announce("已刷新 · "+collection.name+" · "+next.length+" 篇");
      force=itemChanges=false;
    }catch(e){force=false;live.announce("刷新失败，请稍后重试");Zotero.logError(e)}
  }
  const observer=Zotero.Notifier.registerObserver({
    notify(event,type){
      if(type==="item")itemChanges=true;
      schedule();
    }
  },["item","item-tag","collection-item","collection","tag"],"paperOrbit");
  let last=initial.id;
  const interval=w.setInterval(()=>{
    if(w.closed){stop();return}
    const target=owner();
    if(target!==attached){
      attached=target;
      if(target){force=true;schedule()}
      else live.announce("主窗口已关闭，等待重新连接");
    }
    if(!target)return;
    const id=target.ZoteroPane.getSelectedCollections()[0]?.id;
    if(last!==id){last=id;schedule()}
  },450);
  function stop(){
    if(stopped)return;
    stopped=true;
    Zotero.Notifier.unregisterObserver(observer);
    w.clearInterval(interval);w.clearTimeout(timer);
    connection.refresh=null;
  }
  connection.stop=stop;
  schedule();
}
