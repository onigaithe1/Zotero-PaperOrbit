function install(){}
function uninstall(){}
function shutdown(){}
function startup(){Zotero.Promise.delay(1800).then(check)}
async function check(){
 await Zotero.uiReadyPromise;
 const path=Zotero.DataDirectory.dir;
 if(!/[\\/]smokeC[\\/]data$/.test(path)||!await IOUtils.exists(PathUtils.join(path,"smoke.marker")))return;
 const result={version:Zotero.version};
 const wait=async f=>{for(let i=0;i<120;i++){if(f())return;await Zotero.Promise.delay(100)}throw Error("timeout "+f)};
 try{
 const m=Zotero.getMainWindow(),p=m.ZoteroPane;
 await wait(()=>p.itemsView&&p.collectionsView?.itemTreeView);
 const {AddonManager}=ChromeUtils.importESModule("resource://gre/modules/AddonManager.sys.mjs");
 const plugin=await AddonManager.getAddonByID("paper-map@graph.local");
 const entries=()=>m.document.querySelectorAll("#paper-map-open").length;
 result.build=plugin.version;
 result.startMenus=entries();
 result.restarted=await IOUtils.exists(PathUtils.join(path,"restart-"+plugin.version));
 const c=new Zotero.Collection();c.name="示例";await c.saveTx();
 const ids=[];
 for(const [title,tags] of [["A",["VAE","SS"]],["B",["VAE"]],["C",[]]]){
  const i=new Zotero.Item("journalArticle");i.setField("title",title);i.setCreators([{creatorType:"author",lastName:"Li",firstName:"M"}]);i.setField("date","2024");for(const t of tags)i.addTag(t);i.addToCollection(c.id);await i.saveTx();ids.push(i.id);
 }
 await p.collectionsView.selectCollection(c.id);
 await p.selectItem(ids[0]);
 result.collection=p.getSelectedCollections()[0]?.id;
 const menu=m.document.getElementById("paper-map-open");result.menu=!!menu;
 const toolbar=()=>m.document.querySelectorAll("#paper-orbit-button");
 const btn=toolbar()[0],note=m.document.getElementById("zotero-tb-note-add");
 const rect=btn.getBoundingClientRect();
 result.toolbar=toolbar().length===1&&btn.previousElementSibling===note&&rect.width>0&&rect.left>=note.getBoundingClientRect().right-1&&m.getComputedStyle(btn).listStyleImage.includes("svg");
 btn.click();
 let w;
 await wait(()=>{const en=Services.wm.getEnumerator(null);while(en.hasMoreElements()){const x=en.getNext();if(x.paperGraph){w=x;return true}}});
 result.defaultMixed=w.document.querySelector(".view-toggle")?.textContent==="论文 + 关键词"&&w.paperGraph.nodes().length===4&&w.paperGraph.edges().length===3;
 const trigger=w.document.querySelector(".view-toggle"),menuBox=w.document.querySelector(".view-menu");
 const buttons=menuBox.querySelectorAll("button");
 result.dropdown=menuBox.hidden&&buttons.length===4&&w.document.querySelectorAll("header button").length===3;
 trigger.click();result.dropdown=result.dropdown&&!menuBox.hidden;
 buttons[0].click();result.dropdown=result.dropdown&&menuBox.hidden&&trigger.textContent==="论文";
 const surface=w.document.querySelector("section canvas");
 function mouse(type,button,buttons,x){
   return surface.dispatchEvent(new w.MouseEvent(type,{button,buttons,clientX:x,clientY:80,bubbles:true,cancelable:true,view:w}));
 }
 const g0=w.paperGraph,z0=g0.zoom(),zoomRect=g0.container().getBoundingClientRect();
 const nativeZoom=w.requestAnimationFrame;let tickZoom,clock=w.performance.now();
 w.requestAnimationFrame=fn=>{tickZoom=fn;return 1};
 function advanceZoom(n){while(n--&&tickZoom){const fn=tickZoom;tickZoom=null;fn(clock+=17)}}
 const anchor=()=> (120-zoomRect.left-g0.pan().x)/g0.zoom();
 const initialAnchor=anchor();
 surface.dispatchEvent(new w.WheelEvent("wheel",{bubbles:true,cancelable:true,clientX:120,clientY:110,deltaY:-100}));
 const immediate=g0.zoom();advanceZoom(3);const partial=g0.zoom();advanceZoom(45);
 const finalZoom=g0.zoom();
 result.zoom=immediate===z0&&partial>z0&&partial<finalZoom&&Math.abs(anchor()-initialAnchor)<.01;
 w.requestAnimationFrame=nativeZoom;
 const startX=w.paperGraph.pan().x;
 mouse("mousedown",2,2,20);mouse("mousemove",0,2,80);mouse("mousemove",0,2,110);mouse("mouseup",2,0,110);
 result.rightPan=Math.abs(w.paperGraph.pan().x-startX-90)<.01&&!mouse("contextmenu",2,0,110);
 mouse("mousedown",0,1,20);mouse("mousemove",0,1,80);mouse("mousemove",0,1,110);mouse("mouseup",0,0,110);
 result.leftStill=Math.abs(w.paperGraph.pan().x-startX-90)<.01&&w.paperGraph.userPanningEnabled();
 const cy=w.paperGraph,side=w.document.querySelector("aside");
 async function tug(g){
   const a=g.edges()[0].source(),b=g.edges()[0].target();
   const axis=Math.abs(a.position().x-b.position().x)>Math.abs(a.position().y-b.position().y)?"x":"y";
   const x=a.position(axis),other=b.position(axis);
   const shift=x>other?120:-120;
   const native=w.requestAnimationFrame;let callback,now=w.performance.now();
   w.requestAnimationFrame=fn=>{callback=fn;return 1};
   function frames(n){while(n--&&callback){const f=callback;callback=null;f(now+=17)}}
   a.emit("grab");a.position(axis,x+shift);if(Math.abs(a.position(axis)-x-shift)>1)throw Error("position");a.emit("drag");
   frames(6);if(Math.abs(b.position(axis)-other)<5)throw Error("no pull");
   const pulled=Math.round(b.position(axis)-other);
   a.emit("free");
   frames(10);if(Math.abs(a.position(axis)-x-shift)<4)throw Error("no release");
   frames(300);w.requestAnimationFrame=native;result.fixedFrames=true;
   return pulled;
 }
 result.pull=await tug(cy);
 result.count=[cy.nodes().length,cy.edges().length];
 cy.edges()[0].emit("tap");result.edge=side.textContent;
 const b=cy.nodes().filter(n=>n.data("title")==="B")[0];
 b.emit("tap");result.node=side.textContent;
 function hoverTest(g,n){
   const before=side.textContent,hot=g.elements(".hot").length;
   n.emit("mouseover");
   const ok=n.hasClass("hoverFocus")&&g.nodes(".hoverNear").length===n.neighborhood("node").length+1
     &&g.edges(".hoverNear").length===n.degree()&&g.elements(".hoverAway").length===g.elements().length-n.closedNeighborhood().length
     &&n.style("transition-duration")==="300ms";
   n.emit("mouseout");
   return ok&&!g.elements(".hoverNear,.hoverAway,.hoverFocus").length&&g.elements(".hot").length===hot&&side.textContent===before;
 }
 result.hover=hoverTest(cy,cy.nodes().filter(n=>n.degree()===0)[0])&&hoverTest(cy,b);


 result.pass=result.count.join()==="3,1"&&result.edge.includes("50.0%")&&result.edge.includes("VAE")&&result.node.includes("2024");
 result.caption=b.data("caption");

 cy.edges()[0].emit("tap");buttons[1].click();
 const mix=w.paperGraph;
 await Zotero.Promise.delay(250);result.visibility=w.document.visibilityState;result.mixPull=await tug(mix);
 const neutral=g=>!g.elements(".hot,.dim,.hoverNear,.hoverFocus,.hoverAway").length;
 result.highlight=neutral(mix);
 const edge=mix.edges('[relation="paper"]')[0];
 edge.emit("mouseover");result.highlight=result.highlight&&neutral(mix);
 edge.emit("mouseout");edge.emit("tap");
 result.highlight=result.highlight&&neutral(mix)&&side.textContent.includes("50.0%");
 mix.nodes('[kind="paper"]')[0].emit("tap");
 result.highlight=result.highlight&&mix.nodes(".hot").length===1&&mix.edges(".hot").length===2;
 result.mixHover=hoverTest(mix,mix.getElementById("t:vae"));
 result.mixed=[mix.nodes().length,mix.edges().length];
 mix.getElementById("t:vae").emit("tap");
 result.pass=result.pass&&result.caption==="Li, 2024"&&result.mixed.join()==="4,3"&&side.textContent.includes("共享关键词");
 buttons[2].click();
 result.keyword=w.paperGraph.nodes().length===1&&w.paperGraph.nodes(".hot").length===1;
 buttons[3].click();
 const kg=w.paperGraph;
 result.keyHover=hoverTest(kg,kg.nodes()[0]);
 kg.edges()[0].emit("tap");
 result.cooccur=kg.nodes().length===2&&kg.edges().length===1&&side.textContent.includes("共同出现于 1 篇论文")&&side.textContent.includes("A");
 buttons[1].click();
 result.back=neutral(w.paperGraph);
 const controls=w.document.querySelectorAll(".settings fieldset input");
 const count=type=>w.paperGraph.edges('[relation="'+type+'"]').length;
 const setLimit=v=>{controls[3].value=v;for(const type of ["input","change"])controls[3].dispatchEvent(new w.Event(type,{bubbles:true}))};
 setLimit(51);
 result.links=count("paper")===0&&count("membership")===3&&count("keyword")===0;
 setLimit(50);controls[1].click();controls[2].click();
 result.links=result.links&&count("paper")===1&&count("membership")===0&&count("keyword")===1;
 controls[0].click();
 result.links=result.links&&count("paper")===0&&controls[3].disabled;
 controls[0].click();controls[1].click();
 result.pass=result.pass&&result.links;
 result.pass=result.pass&&result.highlight&&result.keyword&&result.cooccur&&result.back;
 buttons[0].click();
 w.paperGraph.nodes().filter(n=>n.data("title")==="B")[0].emit("dbltap");
 await wait(()=>p.getSelectedItems()[0]?.id===ids[1]);result.jump=true;
 const removed=Zotero.Items.get(ids[2]);
 removed.deleted=true;await removed.saveTx();
 w.paperGraph.nodes().filter(n=>n.data("title")==="C")[0].emit("dbltap");
 await wait(()=>side.textContent.includes("条目已删除"));
 result.deleted=true;
 const sliders=w.document.querySelectorAll(".settings > label input");
 const panel=w.document.querySelector(".settings");
 w.document.querySelector("header button:last-child").click();
 const graph=w.paperGraph;
 function distance(){
   const a=graph.nodes()[0].position(),b=graph.nodes()[1].position();
   return Math.hypot(a.x-b.x,a.y-b.y);
 }
 const before=distance();
 for(const [i,v] of [145,130,80,65].entries()){
   sliders[i].value=v;
   for(const type of ["input","change"])sliders[i].dispatchEvent(new w.Event(type,{bubbles:true}));
 }
 result.live=!panel.hidden&&graph===w.paperGraph&&Math.abs(distance()/before-1.45)<.01;
 panel.querySelector(".primary").click();
 const empty=new Zotero.Collection();empty.name="空分类";await empty.saveTx();
 await p.collectionsView.selectCollection(empty.id);
 menu.doCommand();
 await wait(()=>w.closed);
 let other;
 await wait(()=>{const en=Services.wm.getEnumerator(null);while(en.hasMoreElements()){const x=en.getNext();if(x!==w&&x.paperGraph){other=x;return true}}});
 result.empty=other.paperGraph.nodes().length===0&&other.document.querySelector("aside").textContent.includes("没有直接收录");
 const prefs=()=>Array.from(other.document.querySelectorAll(".settings > label input"),i=>i.value).join();
 result.saved=prefs()==="145,130,80,65";
 other.document.querySelector(".settings div button:last-child").click();
 result.reset=prefs()==="100,100,100,100";
 result.pass=result.pass&&result.hover&&result.mixHover&&result.keyHover&&result.empty&&result.live&&result.saved&&result.reset;
 const uri=plugin.getResourceURI().spec;
 await plugin.disable();
 await wait(()=>entries()===0&&toolbar().length===0&&other.closed);
 result.disabled=true;
 await plugin.enable();
 await wait(()=>entries()===1&&toolbar().length===1);
 result.enabled=entries();
 result.pass=result.zoom&&result.dropdown&&result.rightPan&&result.leftStill&&result.defaultMixed&&result.pass&&result.toolbar&&result.startMenus===1&&result.enabled===1;
 if(!result.restarted){
   result.performance=[];
   for(const size of [100,500])for(const dense of [false,true]){
     const win=m.openDialog("about:blank","paperBench","chrome,dialog=no,resizable,width=1100,height=720");
     try{
       await Zotero.Promise.delay(300);
       for(const file of ["cytoscape.min.js","graph.js","view.js"])Services.scriptloader.loadSubScript(uri+file,win);
       const papers=win.JSON.parse(JSON.stringify(Array.from({length:size},(_,i)=>({
         key:String(i),libraryID:1,title:"Paper "+i,author:"Test",year:"2025",
         tags:[{tag:"G"+Math.floor(i/8)},{tag:dense?"common":"T"+(i%80)}]
       }))));
       const start=Date.now(),raw=win.indexPapers(papers)().edges.length;
       const graphMs=Date.now()-start,t=Date.now();
       win.renderGraph("Benchmark",papers,()=>Promise.resolve());
       win.document.querySelector(".view-menu button").click();
       const g=win.paperGraph;
       g.nodes()[0].emit("tap");
       const interactive=win.document.querySelector("aside").textContent.includes("Paper 0");
       result.performance.push({size,dense,raw,shown:g.edges().length,graphMs,renderToTapMs:Date.now()-t,interactive});
       result.pass=result.pass&&interactive;
     }finally{win.close()}
   }
   if(result.pass)await IOUtils.writeJSON(PathUtils.join(path,"restart-"+plugin.version),true);
 }
 }catch(e){result.pass=false;result.error=String(e)+e.stack}
 await IOUtils.writeJSON(PathUtils.join(path,"result.json"),result);
 Services.startup.quit(Services.startup.eAttemptQuit)
}
