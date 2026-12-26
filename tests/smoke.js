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
 if(result.restarted||Services.prefs.getIntPref("extensions.paperMap.openCollection",0)){
   await wait(()=>{const en=Services.wm.getEnumerator(null);while(en.hasMoreElements()){
     const win=en.getNext();if(win.paperGraph){win.close();return true}
   }});
   await wait(()=>!Services.prefs.getIntPref("extensions.paperMap.openCollection",0));
   result.restored=true;
 }
 if(!result.restarted)Services.prefs.clearUserPref("extensions.paperMap.dictionary");
 if(!result.restarted)Services.prefs.clearUserPref("extensions.paperMap.combinations");
 if(!result.restarted)Services.prefs.clearUserPref("extensions.paperMap.physics");
 const c=new Zotero.Collection();c.name="示例";await c.saveTx();
 const sampleTitle="Hierarchical Spatiotemporal Graph Network for Fault Diagnosis of Industrial Processes";
 const ids=[];
 for(const [title,tags] of [["A",["VAE","SS"]],["B",["VAE"]],["C",[]]]){
  const i=new Zotero.Item("journalArticle");i.setField("title",title==="C"?sampleTitle:title);if(title==="B"){i.setField("abstractNote","Sample abstract");i.setField("publicationTitle","Graph Journal");i.setField("DOI","10.1234/sample");}i.setCreators([{creatorType:"author",lastName:"Li",firstName:"M"}]);if(title!=="C")i.setField("date",title==="B"?"2024":new Date().toLocaleDateString("sv-SE"));for(const t of tags)i.addTag(t);i.addToCollection(c.id);await i.saveTx();ids.push(i.id);
 }
 const child=new Zotero.Item("note");
 child.parentID=ids[1];child.setNote("<p>Research note</p><p>Metric &amp; <b>results</b></p>");await child.saveTx();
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
 const dialog=w.document.querySelector(".dictionary");
 const manage=()=>w.document.querySelector(".dict-launch").click();
 const saveTerms=()=>dialog.querySelector(".dict-bar:last-child .primary").click();
 const hasLong=()=>w.paperGraph.getElementById("t:variational autoencoder").length===1;
 manage();
 if(result.restarted){
   result.dictionaryRestart=hasLong();
   dialog.querySelector(".dict-undo").click();saveTerms();
 }else{
   const choice=dialog.querySelector(".dict-list input");
   choice.click();dialog.querySelector(".dict-list + .dict-bar .primary").click();saveTerms();
   result.dictionaryMerge=hasLong()&&Zotero.Items.get(ids[0]).hasTag("VAE");
   manage();dialog.querySelector(".dict-undo").click();saveTerms();
 }
 result.dictionary=(result.restarted?result.dictionaryRestart:result.dictionaryMerge)&&!hasLong()&&w.paperGraph.getElementById("t:vae").length===1;
 const doc=w.document,advanced=doc.querySelector(".advanced"),openFilter=doc.querySelector(".filter-toggle");
 const search=advanced.querySelector("input"),commit=advanced.querySelector(".primary");
 function hit(el){
   if(advanced.contains(el))el.scrollIntoView({block:"nearest"});
   const r=el.getBoundingClientRect();
   const target=w.document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
   if(!el.contains(target))throw Error("Blocked control "+el.textContent+" by "+target?.localName);
   target.click();
 }
 function range(months){
   const original=w.paperGraph;
   hit(openFilter);
   hit(advanced.querySelector('[data-months="'+months+'"]'));
   if(original!==w.paperGraph||advanced.hidden)throw Error("Premature filter");
   hit(commit);
   if(!advanced.hidden)throw Error("Period selection failed");
 }
 range(12);range(24);range(36);
 range(6);
 result.period=w.paperGraph.nodes().length===1&&w.paperGraph.nodes()[0].data("title")==="A"&&w.paperGraph.edges().length===0;
 range(0);
 result.period=result.period&&w.paperGraph.nodes().length===4;

 hit(doc.querySelector(".paper-list"));
 const paperSearch=doc.querySelector(".paper-search input");
 function searchPapers(q){
   paperSearch.value=q;paperSearch.dispatchEvent(new w.Event("input",{bubbles:true}));
   return w.paperGraph.nodes(".found").length;
 }
 const onlyTitle=doc.querySelector(".title-only input");
 searchPapers("Graph");
 onlyTitle.click();
 result.titleSearch=w.paperGraph.nodes(".found").length===1&&searchPapers("hierarchical   Spatiotemporal")===1&&doc.querySelector(".result.found").textContent.includes(sampleTitle);
 paperSearch.dispatchEvent(new w.KeyboardEvent("keydown",{key:"Enter"}));
 result.titleSearch=result.titleSearch&&w.paperGraph.nodes(".located").data("title")===sampleTitle&&searchPapers("Graph Journal")===0;
 onlyTitle.click();
 result.titleSearch=result.titleSearch&&w.paperGraph.nodes(".found").length===1;
 const sg=w.paperGraph;
 result.searchLinks=sg.edges(".hot").length===2&&sg.nodes(".near").length===2&&sg.nodes(".dim").length===1;
 searchPapers("vae");
 result.searchLinks=result.searchLinks&&sg.edges(".hot").length===3;
 Array.from(doc.querySelectorAll(".result.found")).find(row=>row.textContent.endsWith("B")).click();
 result.searchLinks=result.searchLinks&&sg.nodes(".found").length===1&&sg.edges(".hot").length===2;
 searchPapers("");
 result.searchLinks=result.searchLinks&&!sg.elements(".dim,.hot,.near,.located,.found").length;
 result.search=result.searchLinks&&result.titleSearch&&searchPapers("li 2024 GRAPH 1234/sam")===1&&doc.querySelector(".result.found").textContent.includes("B")&&searchPapers("vae")===2&&searchPapers("missingterm")===0&&!doc.querySelector(".result:not([hidden])")&&searchPapers("")===0&&doc.querySelectorAll(".result:not([hidden])").length===3;
 hit(doc.querySelector(".paper-list"));
 const gap=doc.querySelector(".gap-launch");
 const dashboard=doc.querySelector(".desk");
 const graphMode=doc.querySelector(".space-graph"),insights=doc.querySelector(".space-insights");
 const initialGraph=w.paperGraph,initialPan={...initialGraph.pan()},initialZoom=initialGraph.zoom();
 hit(insights);
 await wait(()=>dashboard.querySelector(".ring"));
 result.metrics=Array.from(dashboard.querySelectorAll(".metric strong"),n=>n.textContent).join(",");
 result.unknown=Array.from(dashboard.querySelectorAll(".year-bar")).some(b=>b.textContent.includes("年份未知"));
 hit(dashboard.querySelector(".year-bar"));
 result.drill=!!dashboard.querySelector(".drill .dash-line");
 hit(dashboard.querySelector(".drill button"));
 hit(gap);
 await wait(()=>dashboard.textContent.includes("没有符合条件的组合"));
 result.emptyGaps=true;
 result.savedGapRestart=!result.restarted||dashboard.querySelector(".gap-saved").textContent.includes("1");
 hit(graphMode);
 result.workspace=graphMode.getAttribute("aria-label")==="星图"&&insights.getAttribute("aria-label")==="观测站"&&!!graphMode.querySelector("svg")&&!!insights.querySelector("svg")&&dashboard.querySelector(".rail button:last-child").textContent==="← 返回星图"&&result.metrics==="3,2,1,0"&&result.drill&&w.paperGraph===initialGraph&&initialGraph.zoom()===initialZoom&&initialGraph.pan().x===initialPan.x;
 hit(insights);hit(dashboard.querySelector(".rail button"));
 hit(dashboard.querySelectorAll(".metric")[1]);
 hit(dashboard.querySelector(".drill .dash-line"));
 hit(dashboard.querySelector(".drill:last-child button"));
 result.nested=dashboard.querySelectorAll(".drill").length===1&&!dashboard.querySelector(".drill").hidden;
 hit(dashboard.querySelector(".drill button"));
 hit(dashboard.querySelector(".metric"));hit(dashboard.querySelector(".drill .dash-line"));
 result.toPaper=dashboard.hidden&&w.paperGraph.nodes(".hot").length===1;
 const sourceBack=doc.querySelector(".source-back");
 result.historyChecks={overview:sourceBack.textContent.includes("返回文献概览")&&sourceBack.textContent.includes("全部文献")};
 hit(sourceBack);
 result.historyChecks.overview=result.historyChecks.overview&&!dashboard.hidden&&!!dashboard.querySelector(".drill .dash-line")&&initialGraph===w.paperGraph&&initialZoom===initialGraph.zoom();
 hit(dashboard.querySelector(".drill button"));
 hit(graphMode);
 w.paperGraph.emit("tap");
 const launch=doc.querySelector(".bridge-launch");
 hit(launch);await wait(()=>doc.querySelector("aside").textContent.includes("个社区"));
 result.bridgeEmpty=doc.querySelector("aside").textContent.includes("0 篇候选");
 w.paperGraph.nodes().filter(n=>n.data("title")==="B")[0].emit("tap");
 await wait(()=>doc.querySelector("aside").textContent.includes("Metric & results"));
 result.bridgeReading=doc.querySelector("aside").textContent.includes("Sample abstract");
 hit(launch);
 const favorites=doc.querySelector(".stars");
 const findA=()=>w.paperGraph.nodes().filter(n=>n.data("title")==="A")[0];
 const aNode=findA(),point=aNode.renderedPosition(),frame=w.paperGraph.container().getBoundingClientRect();
 for(const type of ["mousedown","mouseup"])doc.querySelector("section canvas").dispatchEvent(new w.MouseEvent(type,{button:2,buttons:type==="mousedown"?2:0,bubbles:true,clientX:frame.left+point.x,clientY:frame.top+point.y}));
 hit(doc.querySelector(".paper-popup button"));
 await wait(()=>favorites.textContent.includes("1"));
 const stored=Zotero.Items.get(ids[0]);
 result.star=stored.hasTag("/star")&&doc.querySelectorAll(".star-layer span").length===1;
 hit(favorites);
 result.neighbors=w.paperGraph.nodes('[kind="paper"]').length===2&&w.paperGraph.edges().length===3;
 hit(favorites);
 findA().emit("tap");
 doc.dispatchEvent(new w.KeyboardEvent("keydown",{key:"s",bubbles:true}));
 await wait(()=>favorites.textContent.includes("0"));
 result.unstar=!stored.hasTag("/star")&&stored.hasTag("VAE")&&stored.hasTag("SS")&&!doc.querySelector(".star-layer span");
 w.paperGraph.emit("tap");
 const term=w.paperGraph.getElementById("t:vae"),pt=term.renderedPosition(),bounds=w.paperGraph.container().getBoundingClientRect();
 for(const type of ["mousedown","mouseup"])doc.querySelector("section canvas").dispatchEvent(new w.MouseEvent(type,{button:2,buttons:type==="mousedown"?2:0,bubbles:true,clientX:bounds.left+pt.x,clientY:bounds.top+pt.y}));
 const popup=doc.querySelector(".keyword-popup");
 result.context=!popup.hidden;
 hit(popup.querySelector("button"));
 result.context=result.context&&advanced.querySelector(".tokens").textContent.includes("VAE");
 hit(commit);
 result.highlightFilter=w.paperGraph.nodes(".match").length===2&&doc.querySelectorAll("aside .result").length===2;
 const extra=Zotero.Items.get(ids[2]);
 extra.addTag("VAE");await extra.saveTx();
 await wait(()=>w.paperGraph.nodes(".match").length===3&&doc.querySelectorAll("aside .result").length===3);
 extra.removeTag("VAE");await extra.saveTx();
 await wait(()=>w.paperGraph.nodes(".match").length===2&&doc.querySelectorAll("aside .result").length===2);
 result.liveFilters=true;
 hit(doc.querySelector("aside .result"));
 result.located=w.paperGraph.nodes(".located").length===1;
 hit(openFilter);hit(advanced.querySelectorAll(".plus")[2]);search.value="ss";search.dispatchEvent(new w.Event("input"));
 hit(advanced.querySelector(".suggest button"));
 hit(advanced.querySelectorAll(".filterbar")[0].lastElementChild);hit(commit);
 result.focusFilter=w.paperGraph.nodes('[kind="paper"]').length===1&&doc.querySelector("aside .result").textContent.includes("B");
 doc.querySelectorAll("#paper-orbit-views button")[2].click();
 hit(doc.querySelector("aside .result"));
 result.keyLocate=w.paperGraph.getElementById("t:vae").hasClass("located");
 doc.querySelector("aside .result").dispatchEvent(new w.MouseEvent("dblclick",{bubbles:true}));
 await wait(()=>p.getSelectedItems()[0]?.id===ids[1]);
 result.resultJump=true;
 await p.selectItem(ids[0]);
 doc.querySelectorAll("#paper-orbit-views button")[1].click();
 range(6);result.noMatches=w.paperGraph.nodes().length===0;
 hit(openFilter);hit(advanced.querySelector(".primary").previousElementSibling);
 result.resetFilter=w.paperGraph.nodes().length===4;
 result.filters=result.keyLocate&&result.resultJump&&result.context&&result.highlightFilter&&result.located&&result.focusFilter&&result.noMatches&&result.resetFilter;
 const trigger=w.document.querySelector(".view-toggle"),menuBox=w.document.querySelector("#paper-orbit-views");
 const buttons=menuBox.querySelectorAll("button");
 const caption=doc.querySelector(".tool-caption");
 result.icons=Array.from(doc.querySelectorAll("header button")).every(control=>{
   const style=w.getComputedStyle(control,"::before");
   control.dispatchEvent(new w.MouseEvent("mouseenter"));
   const ok=w.getComputedStyle(control).fontSize==="0px"&&style.display!=="none"&&style.maskImage.includes("svg")&&!caption.hidden&&caption.textContent===control.getAttribute("aria-label")&&caption.textContent.length>0;
   control.dispatchEvent(new w.MouseEvent("mouseleave"));
   return ok&&caption.hidden;
 });
 result.iconColors=new Set(Array.from(doc.querySelectorAll("header button"),b=>w.getComputedStyle(b,"::before").backgroundColor)).size;
 result.dropdown=result.iconColors===9&&result.icons&&menuBox.hidden&&buttons.length===4&&w.document.querySelectorAll("header button").length===9;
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
 cy.edges()[0].emit("tap");result.edge=side.textContent;cy.emit("tap");
 const b=cy.nodes().filter(n=>n.data("title")==="B")[0];
 b.emit("tap");
 result.lazy=!side.querySelector(".paper-reading");
 side.querySelector('[data-tab="abstract"]').click();
 await wait(()=>side.textContent.includes("Metric & results")||side.textContent.includes("读取失败"));
 result.reading=side.textContent.includes("Sample abstract")&&side.textContent.includes("Metric & results");
 result.node=side.textContent;
 side.querySelector('[data-tab="notes"]').click();
 result.tabs=w.getComputedStyle(side.querySelector(".abstract-part")).display==="none"&&w.getComputedStyle(side.querySelector(".note-part")).display!=="none";
 side.querySelector('[data-tab="links"]').click();
 side.querySelector(".score").click();
 result.evidence=side.textContent.includes("50.0%");
 side.querySelector(".detail-back").click();
 const focused=(graph,title)=>{
   const node=graph.nodes(".hot");
   if(node.length!==1||node.data("title")!==title)return false;
   const pos=node.renderedPosition();
   return Math.hypot(pos.x-graph.width()/2,pos.y-graph.height()/2)<2;
 };
 side.querySelector(".row").click();
 result.detailNav=focused(cy,"A");
 side.querySelector(".detail-back").click();
 result.detailNav=result.detailNav&&focused(cy,"B")&&!side.querySelector(".detail-back");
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
 mix.nodes().filter(n=>n.data("title")==="A")[0].emit("tap");
 result.highlight=result.highlight&&mix.nodes(".hot").length===1&&mix.edges(".hot").length===2;
 const linked=()=>side.querySelector(".similarity .row");
 linked().click();
 result.detailNav=result.detailNav&&focused(mix,"B");
 linked().click();
 side.querySelector(".detail-back").click();
 result.detailNav=result.detailNav&&focused(mix,"B");
 side.querySelector(".detail-back").click();
 result.detailNav=result.detailNav&&focused(mix,"A");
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
 const liveB=Zotero.Items.get(ids[1]);
 const getB=()=>w.paperGraph.nodes().filter(n=>n.data("key")===liveB.key)[0];
 getB().emit("tap");
 side.querySelector('[data-tab="notes"]').click();
 await wait(()=>side.textContent.includes("Sample abstract"));
 liveB.setField("abstractNote","Updated abstract");await liveB.saveTx();
 child.setNote("<p>Updated child note</p>");await child.saveTx();
 await wait(()=>side.textContent.includes("Updated abstract")&&side.textContent.includes("Updated child note"));
 result.liveReading=true;
 w.paperGraph.emit("tap");
 doc.querySelector(".paper-list").click();
 const liveSearch=()=>side.querySelector(".paper-search input");
 liveSearch().value="updated title";liveSearch().dispatchEvent(new w.Event("input"));
 const liveZoom=w.paperGraph.zoom(),livePos={...getB().position()};
 liveB.setField("title","Updated title");liveB.addTag("SS");liveB.addTag("/star");await liveB.saveTx();
 await wait(()=>getB()?.data("title")==="Updated title"&&getB().hasClass("found"));
 result.liveEdit=liveSearch().value==="updated title"&&getB().position().x===livePos.x&&Math.abs(w.paperGraph.zoom()-liveZoom)<.001&&favorites.textContent.includes("1")&&w.paperGraph.edges()[0].data("weight")===1;
 doc.querySelector(".paper-list").click();
 const rp=getB().renderedPosition(),rb=w.paperGraph.container().getBoundingClientRect();
 for(const type of ["mousedown","mouseup"])doc.querySelector("section canvas").dispatchEvent(new w.MouseEvent(type,{button:2,buttons:type==="mousedown"?2:0,bubbles:true,clientX:rb.left+rp.x,clientY:rb.top+rp.y}));
 Array.from(doc.querySelectorAll(".paper-popup button")).find(el=>el.textContent==="查看关联论文").click();
 liveSearch().value="Live";liveSearch().dispatchEvent(new w.Event("input"));
 const added=new Zotero.Item("journalArticle");added.setField("title","Live item");added.addTag("SS");added.addToCollection(c.id);await added.saveTx();
 await wait(()=>w.paperGraph.nodes().length===4);
 result.liveRelated=side.querySelector("h2").textContent.includes("关联论文")&&liveSearch().value==="Live"&&side.querySelector(".result.found")?.textContent.includes("Live item");
 launch.click();
 await wait(()=>!launch.disabled&&side.textContent.includes("个社区"));
 added.addTag("NewTopic");await added.saveTx();
 const oldBridge=w.paperGraph;
 await wait(()=>w.paperGraph!==oldBridge&&!launch.disabled&&side.textContent.includes("个社区"));
 result.liveBridge=true;
 launch.click();
 insights.click();gap.click();
 await wait(()=>dashboard.querySelector(".gap-row"));
 const gapStar=dashboard.querySelector(".gap-star");
 if(!result.restarted)gapStar.click();
 result.gapSaved=dashboard.querySelector(".gap-star").textContent.includes("已收藏");
 dashboard.querySelector(".gap-saved").click();
 dashboard.querySelector(".gap-term").click();
 result.gapTerms=dashboard.querySelectorAll(".gap-columns .row").length>=2&&dashboard.querySelector(".gap-query").value.includes(" AND ");
 if(result.restarted)dashboard.querySelector(".gap-star").click();
 result.gapRemoved=!result.restarted||dashboard.querySelector(".gap-saved").textContent.includes("0");
 result.pass=result.pass&&result.gapSaved&&result.gapTerms&&result.savedGapRestart&&result.gapRemoved;
 const beforeGapChange=dashboard.querySelector(".gap-panel");
 added.removeTag("NewTopic");await added.saveTx();
 await wait(()=>dashboard.querySelector(".gap-panel")!==beforeGapChange&&dashboard.querySelector(".gap-saved.active"));
 result.gapTabRestored=true;
 dashboard.querySelector(".gap-grid .filterbar button").click();
 await wait(()=>dashboard.textContent.includes("没有符合条件的组合"));
 result.liveGaps=true;
 graphMode.click();
 added.removeFromCollection(c.id);await added.saveTx();
 await wait(()=>w.paperGraph.nodes().length===3);
 result.liveMembership=true;
 const beforeRefresh=w.paperGraph;
 doc.querySelector(".refresh-graph").click();
 await wait(()=>w.paperGraph!==beforeRefresh);
 result.manualRefresh=w.paperGraph.nodes().length===3;
 result.pass=result.pass&&result.manualRefresh;
 const removed=Zotero.Items.get(ids[2]);
 removed.deleted=true;await removed.saveTx();
 await wait(()=>w.paperGraph.nodes().length===2);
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
 panel.querySelector(".close").click();
 doc.querySelector(".community-launch").click();
 await wait(()=>dashboard.querySelector(".community-number"));
 const clusterNumber=dashboard.querySelector(".community-number");
 clusterNumber.value="1";clusterNumber.dispatchEvent(new w.Event("input"));
 dashboard.querySelector(".style-editor summary").click();
 dashboard.querySelector(".community-name").value="Local cluster";
 dashboard.querySelector(".community-hex").value="#65eecc";
 dashboard.querySelector(".save-style").click();
 await wait(()=>dashboard.querySelector(".community-detail h3")?.textContent.includes("Local cluster"));
 const clusterSaved=JSON.parse(Services.prefs.getStringPref("extensions.paperMap.community."+c.libraryID+"."+c.key));
 result.stylePref=clusterSaved.threshold===1&&clusterSaved.styles[0].color==="#65eecc"&&clusterSaved.styles[0].members.length===2;
 const empty=new Zotero.Collection();empty.name="空分类";await empty.saveTx();
 await p.collectionsView.selectCollection(empty.id);
 await wait(()=>w.paperGraph.nodes().length===0&&doc.querySelector(".collection strong").textContent==="空分类");
 result.liveSwitch=true;
 result.styleCleared=!dashboard.textContent.includes("Local cluster")&&!dashboard.querySelector(".community-directory");
 await p.collectionsView.selectCollection(c.id);
 await wait(()=>dashboard.querySelector(".community-detail h3")?.textContent.includes("Local cluster"));
 result.styleReturn=dashboard.querySelector(".community-number").value==="1";
 result.pass=result.pass&&result.stylePref&&result.styleCleared&&result.styleReturn;
 graphMode.click();
 await p.collectionsView.selectCollection(empty.id);
 await wait(()=>w.paperGraph.nodes().length===0&&doc.querySelector(".collection strong").textContent==="空分类");
 btn.click();
 await wait(()=>w.closed);
 let other;
 await wait(()=>{const en=Services.wm.getEnumerator(null);while(en.hasMoreElements()){const x=en.getNext();if(x!==w&&x.paperGraph){other=x;return true}}});
 result.empty=other.paperGraph.nodes().length===0&&other.document.querySelector("aside").textContent.includes("没有直接收录");
 const prefs=()=>Array.from(other.document.querySelectorAll(".settings > label input"),i=>i.value).join();
 result.saved=prefs()==="145,130,80,65";
 other.document.querySelector(".settings div button:last-child").click();
 result.reset=prefs()==="100,100,100,100";
 result.pass=result.pass&&result.liveRelated&&result.liveBridge&&result.liveGaps&&result.liveFilters&&result.liveReading&&result.liveEdit&&result.liveMembership&&result.liveSwitch&&result.hover&&result.mixHover&&result.keyHover&&result.empty&&result.live&&result.saved&&result.reset;
 // Leave a rule saved through the UI for the next launch, without changing fixtures.
 const od=other.document;
 od.querySelector(".dict-launch").click();
 const fields=od.querySelectorAll(".dictionary input[type=text]");
 fields[0].value="VAE";fields[1].value="Variational Autoencoder";
 od.querySelector(".dict-add").click();
 od.querySelector(".dict-bar:last-child .primary").click();
 result.dictionarySaved=JSON.parse(Services.prefs.getStringPref("extensions.paperMap.dictionary")).current.aliases[0][0]==="VAE";
 const uri=plugin.getResourceURI().spec;
 await plugin.disable();
 await wait(()=>entries()===0&&toolbar().length===0&&other.closed);
 result.disabled=true;
 await plugin.enable();
 await wait(()=>entries()===0&&toolbar().length===1);
 result.enabled=toolbar().length;
 result.pass=result.unknown&&result.nested&&result.toPaper&&result.evidence&&result.workspace&&result.tabs&&result.lazy&&result.dictionarySaved&&result.dictionary&&result.detailNav&&result.emptyGaps&&result.bridgeReading&&result.reading&&result.bridgeEmpty&&result.star&&result.neighbors&&result.unstar&&result.search&&result.filters&&result.period&&result.zoom&&result.dropdown&&result.rightPan&&result.leftStill&&result.defaultMixed&&result.pass&&result.toolbar&&result.startMenus===0&&result.enabled===1;
 if(!result.restarted){
   result.performance=[];
   for(const size of [100,500])for(const dense of [false,true]){
     const win=m.openDialog("about:blank","paperBench","chrome,dialog=no,resizable,width=1100,height=720");
     try{
       await Zotero.Promise.delay(300);
       for(const file of ["cytoscape.min.js","graph.js","filter.js","bridge.js","insights.js","dictionary.js","analytics.js","theme.js","communities.js","workspace.js","view.js"])Services.scriptloader.loadSubScript(uri+file,win);
       const papers=win.JSON.parse(JSON.stringify(Array.from({length:size},(_,i)=>({
         key:String(i),libraryID:1,title:"Paper "+i,author:"Test",year:"2025",
         tags:[{tag:"G"+Math.floor(i/8)},{tag:dense?"common":"T"+(i%80)}]
       }))));
       if(size===100&&!dense){
         const demo=win.JSON.parse(JSON.stringify(Array.from({length:9},(_,i)=>({key:String(i),libraryID:1,title:"P"+i,tags:(i===4?["X","Y"]:i<4?["L",...(i===3?["X"]:[])]:["R",...(i===5?["Y"]:[])]).map(tag=>({tag}))}))));
         const sample=win.JSON.parse(JSON.stringify(Array.from({length:12},(_,i)=>demo.map(p=>({
           ...p,key:i+"-"+p.key,title:i+"-"+p.title,tags:p.tags.map(t=>({tag:i+"-"+t.tag}))
         }))).flat()));
         let copied="";
         win.renderGraph("Bridge",sample,()=>Promise.resolve(),"{}",()=>{},{copyTitle:text=>{copied=text}});
         const bd=win.document;
         bd.querySelector(".space-insights").click();
         await wait(()=>bd.querySelector(".ring"));
         bd.querySelectorAll(".rail button")[1].click();
         await wait(()=>bd.querySelector(".orbit-cell"));
         const communityChecks=result.communityChecks={};
         const number=bd.querySelector(".community-number"),range=bd.querySelector(".community-slider");
         const pickThreshold=(value,el=number)=>{
           el.value=String(value);
           el.dispatchEvent(new win.Event("input",{bubbles:true}));
         };
         const groupCount=()=>bd.querySelectorAll(".orbit-node").length;
         const totalGroups=groupCount(),originalGraph=win.paperGraph;
         pickThreshold(number.max);
         communityChecks.none=groupCount()===0&&range.value===number.value&&bd.querySelectorAll(".community-directory option").length===totalGroups;
         pickThreshold(0,range);
         const chip=bd.querySelector(".community-chip");chip.click();
         pickThreshold(number.max);pickThreshold(0);
         communityChecks.mask=groupCount()===totalGroups-1&&!!bd.querySelector(".community-reason")&&originalGraph===win.paperGraph;
         bd.querySelector(".community-reason button").click();
         communityChecks.reveal=groupCount()===totalGroups&&totalGroups>5;
         const mode=bd.querySelector(".matrix-mode");
         for(const select of ["density","mean","count"]){
           mode.value=select;mode.dispatchEvent(new win.Event("change"));
           communityChecks[select]=bd.querySelector(".orbit-cell").textContent.includes("%")===(select!=="count");
         }
         bd.querySelector(".community-edge").click();
         communityChecks.edge=!!bd.querySelector(".orbit-pair");
         bd.querySelector(".orbit-node").click();
         const expected=bd.querySelectorAll(".community-members .row").length;
         const restore=bd.querySelector(".source-back");
         bd.querySelector(".highlight-community").click();
         communityChecks.highlight=win.paperGraph.nodes().length===sample.length&&win.paperGraph.nodes(".communityMember").length===expected;
         restore.click();
         bd.querySelector(".only-community").click();
         communityChecks.single=win.paperGraph.nodes().length===expected;
         restore.click();
         bd.querySelector(".community-chip").click();
         bd.querySelector(".explore-selected").click();
         communityChecks.multiple=win.paperGraph.nodes().length===sample.length-expected;
         restore.click();bd.querySelector(".community-reset").click();
         result.pass=result.pass&&Object.values(communityChecks).every(Boolean);
         const cell=Array.from(bd.querySelectorAll(".orbit-cell")).pop();
         cell.click();
         const rank=bd.querySelector(".orbit-pair .orbit-rank");
         result.matrix=bd.querySelectorAll(".orbit-pair").length===Number(cell.textContent)&&!!rank&&bd.querySelector(".orbit-pair small").textContent.includes("%");
         const key=rank.dataset.key;
         const back=bd.querySelector(".source-back");
         const pairRow=bd.querySelector(".orbit-pair .row");
         pairRow.click();
         result.historyChecks.community=back.textContent.includes("返回社区分析")&&back.textContent.includes("↔");
         back.click();
         result.historyChecks.community=result.historyChecks.community&&pairRow.isConnected&&bd.querySelector(".orbit-pair .row")===pairRow;
         rank.click();
         await wait(()=>bd.querySelector(".desk .chosen"));
         const all=Array.from(bd.querySelectorAll(".analysis-grid .filterbar button")).find(b=>b.textContent==="全部");
         all.click();
         const countRows=()=>bd.querySelectorAll(".desk .bridge-row").length;
         const total=countRows();
         result.rankLink=bd.querySelector(".desk .chosen").dataset.key===key&&total>10&&!!bd.querySelector(".cross-track");
         bd.querySelectorAll(".analysis-grid .filterbar button")[1].click();
         result.rankLink=result.rankLink&&countRows()===10;
         bd.querySelector(".analysis-grid .filterbar button").click();
         result.rankLink=result.rankLink&&countRows()===5;
         result.rankTotal=total;
         const bridgeChosen=bd.querySelector(".desk .chosen");
         bd.querySelector(".desk .bridge-local").click();
         await wait(()=>win.paperGraph.nodes(".located").length>0);
         result.historyChecks.bridge=back.textContent.includes("返回桥梁论文")&&back.textContent.includes("名");
         const bridgeOrigin=win.paperGraph.nodes(".located").id();
         bd.querySelector("aside .row").click();
         const altBack=()=>bd.body.dispatchEvent(new win.KeyboardEvent("keydown",{key:"ArrowLeft",altKey:true,bubbles:true,cancelable:true}));
         altBack();
         result.historyChecks.details=win.paperGraph.nodes(".located").id()===bridgeOrigin;
         altBack();
         result.historyChecks.bridge=result.historyChecks.bridge&&bridgeChosen===bd.querySelector(".desk .chosen")&&countRows()===5;
         result.pass=result.pass&&result.matrix&&result.rankLink;
         await wait(()=>bd.querySelector(".desk .bridge-row"));
         bd.querySelector(".desk .bridge-row").click();
         result.dashBridge=bd.querySelector(".desk").textContent.includes("参与系数");
         result.pass=result.pass&&result.dashBridge;
         bd.body.dispatchEvent(new win.MouseEvent("mousedown",{button:3,bubbles:true,cancelable:true}));
         result.historyChecks.multi=pairRow.isConnected&&bd.querySelector(".orbit-pair .row")===pairRow;
         result.pass=result.pass&&result.historyChecks.multi;
         bd.querySelector(".gap-launch").click();
         await wait(()=>bd.querySelector(".gap-row"));
         bd.querySelector(".gap-row").click();
         await wait(()=>bd.querySelector(".gap-panel .gap-paper .row"));
         result.gaps=bd.querySelector(".gap-panel").textContent.includes("Adamic");
         bd.querySelector(".gap-copy").click();
         result.gapCopy=copied===bd.querySelector(".gap-query").value&&copied.includes(" AND ");
         bd.querySelector(".gap-term").click();
         const support=bd.querySelector(".gap-paper .row");
         support.click();
         result.gapFocus=bd.querySelector(".desk").hidden&&win.paperGraph.nodes(".hot").data("title")===support.textContent;
         result.historyChecks.gap=back.textContent.includes("返回关联空白")&&back.textContent.includes("×");
         back.click();
         result.historyChecks.gap=result.historyChecks.gap&&!!bd.querySelector(".gap-term.chosen")&&bd.querySelector(".gap-paper .row")===support;
         result.pass=result.pass&&result.gaps&&result.gapCopy&&result.gapFocus&&Object.values(result.historyChecks).every(Boolean);
         bd.querySelector(".space-graph").click();
         bd.querySelector(".bridge-launch").click();
         await wait(()=>bd.querySelector(".bridge-row"));
         result.bridge=win.paperGraph.nodes(".bridgeWinner").length>0&&win.paperGraph.edges(".bridgeCross").length>0;
         bd.querySelector(".bridge-row").click();
         result.bridge=result.bridge&&bd.querySelector("aside").textContent.includes("参与系数");
         bd.querySelector("aside .primary").click();
         result.bridge=result.bridge&&win.paperGraph.nodes(".bridgeHide").length>0;
         const origin=win.paperGraph.nodes(".located").id();
         bd.querySelector("aside .row").click();
         result.bridge=result.bridge&&win.paperGraph.nodes(".located").id()!==origin;
         bd.querySelector(".detail-back").click();
         result.bridge=result.bridge&&win.paperGraph.nodes(".located").id()===origin&&win.paperGraph.nodes(".bridgeHide").length>0;
         bd.querySelector(".bridge-launch").click();
         result.pass=result.pass&&result.bridge;
         win.paperGraph.destroy();bd.body.replaceChildren();
       }
       const start=Date.now(),raw=win.indexPapers(papers)().edges.length;
       const graphMs=Date.now()-start,t=Date.now();
       win.renderGraph("Benchmark",papers,()=>Promise.resolve());
       win.document.querySelector("#paper-orbit-views button").click();
       const g=win.paperGraph;
       g.nodes()[0].emit("tap");
       const interactive=win.document.querySelector("aside").textContent.includes("Paper 0");
       result.performance.push({size,dense,raw,shown:g.edges().length,graphMs,renderToTapMs:Date.now()-t,interactive});
       result.pass=result.pass&&interactive;
     }finally{win.close()}
   }
   if(result.pass)await IOUtils.writeJSON(PathUtils.join(path,"restart-"+plugin.version),true);
 }
 if(result.pass){
   await p.collectionsView.selectCollection(empty.id);
   toolbar()[0].click();
   await wait(()=>Services.prefs.getIntPref("extensions.paperMap.openCollection",0)===empty.id);
   let survivor;
   await wait(()=>{const en=Services.wm.getEnumerator(null);while(en.hasMoreElements()){
     const win=en.getNext();if(win.paperGraph){survivor=win;return true}
   }});
   if(result.restarted){
     m.close();
     await wait(()=>m.closed);
     await Zotero.Promise.delay(600);
     Zotero.openMainWindow();
     let reopened;
     await wait(()=>{reopened=Zotero.getMainWindow();return reopened&&!reopened.closed&&reopened.ZoteroPane?.itemsView&&reopened.ZoteroPane.collectionsView});
     await reopened.ZoteroPane.collectionsView.selectCollection(c.id);
     await wait(()=>!survivor.closed&&survivor.paperGraph.nodes().some(n=>n.data("key")===liveB.key));
     survivor.paperGraph.nodes().filter(n=>n.data("key")===liveB.key)[0].emit("dbltap");
     await wait(()=>reopened.ZoteroPane.getSelectedItems()[0]?.id===ids[1]);
     result.reconnected=true;
   }
 }
 }catch(e){result.pass=false;result.error=String(e)+e.stack}
 await IOUtils.writeJSON(PathUtils.join(path,"result.json"),result);
 Services.startup.quit(Services.startup.eAttemptQuit)
}
