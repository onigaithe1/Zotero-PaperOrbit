var base, graphWindow;
const menuID = "paper-map-open";
function install(){}
function uninstall(){}
function startup({rootURI}) {
  base = rootURI;
  for (const window of Zotero.getMainWindows()) onMainWindowLoad({window});
}
function onMainWindowLoad({window}) {
  const d = window.document, menu = d.getElementById("menu_ToolsPopup");
  if (!menu || d.getElementById(menuID)) return;
  const item = d.createXULElement("menuitem");
  item.id = menuID;
  item.setAttribute("label","文献关系图谱…");
  item.addEventListener("command", () => openGraph(window).catch(e => {
    Zotero.logError(e);
    Zotero.alert(window,"文献关系图谱",String(e));
  }));
  menu.appendChild(item);
}
function onMainWindowUnload({window}) {
  window.document.getElementById(menuID)?.remove();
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
