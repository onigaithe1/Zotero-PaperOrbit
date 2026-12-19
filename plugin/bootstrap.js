var base, graphWindow;
const menuID = "paper-map-open";
function install(){}
function uninstall(){}
function startup({rootURI}) {
  base = rootURI;
  for (const window of Zotero.getMainWindows()) onMainWindowLoad({window});
}
function onMainWindowLoad({window}) {
  const d = window.document;
  const launch = () => openGraph(window).catch(e => {
    Zotero.logError(e);
    Zotero.alert(window,"文献关系图谱",String(e));
  });
  const menu = d.getElementById("menu_ToolsPopup");
  if (menu && !d.getElementById(menuID)) {
    const item = d.createXULElement("menuitem");
    item.id = menuID;
    item.setAttribute("label","文献关系图谱…");
    item.addEventListener("command",launch);
    menu.appendChild(item);
  }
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
  window.document.getElementById(menuID)?.remove();
  window.document.getElementById("paper-orbit-button")?.remove();
}
function shutdown() {
  if (graphWindow && !graphWindow.closed) graphWindow.close();
  for (const window of Zotero.getMainWindows()) onMainWindowUnload({window});
}
async function openGraph(main) {
  const pane = main.ZoteroPane, collection = pane.getSelectedCollections()[0];
  if (!collection) return Zotero.alert(main,"文献关系图谱","请先在左侧选择一个文献分类。");
  const items = collection.getChildItems().filter(i => i.isRegularItem() && !i.deleted);
  const papers = items.map(i => ({
    author:i.getCreators()[0]?.lastName || "", key:i.key, libraryID:i.libraryID, title:i.getField("title") || "无标题",
    year:i.getField("date","",true)?.match(/\d{4}/)?.[0] || "", tags:i.getTags()
  }));
  if (graphWindow && !graphWindow.closed) graphWindow.close();
  const w = graphWindow = main.openDialog("about:blank","paperMap","chrome,dialog=no,resizable,width=1100,height=720");
  await Zotero.Promise.delay(250);
  if (w.closed) return;
  for (const file of ["cytoscape.min.js","graph.js","view.js"]) {
    Services.scriptloader.loadSubScript(base+file,w);
  }
  const pref="extensions.paperMap.physics";
  w.renderGraph(collection.name,w.JSON.parse(JSON.stringify(papers)),async (libraryID,key)=>{
    const item = await Zotero.Items.getByLibraryAndKeyAsync(libraryID,key);
    if (!item || item.deleted || main.closed) throw new Error("条目已删除或主窗口已关闭，请重新打开图谱。");
    await pane.selectItem(item.id);
    main.focus();
  },Services.prefs.getStringPref(pref,"{}"),value=>Services.prefs.setStringPref(pref,value));
}
