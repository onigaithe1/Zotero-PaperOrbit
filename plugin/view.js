// Seed local hubs first, then relax using radial repulsion and weighted links.
function arrange(view,width,height,positions){
  const nodes=view.nodes.map(({data})=>({data,near:[],x:0,y:0}));
  const map=new Map(nodes.map(n=>[n.data.id,n]));
  const edges=view.edges.map(({data})=>{
    const a=map.get(data.source),b=map.get(data.target);
    a.near.push(b);b.near.push(a);
    return {a,b,weight:data.weight??1};
  });
  const mixed=nodes.some(n=>n.data.kind==="paper")&&nodes.some(n=>n.data.kind==="keyword");
  for(const n of nodes){
    n.degree=n.near.length;
    n.score=n.degree*(mixed&&n.data.kind==="keyword"?.42:1);
    n.data.size=10+Math.min(28,5.6*Math.sqrt(n.score));
    n.data.tint=n.data.kind==="keyword"?"#65b6b0":n.degree?"#d2d4dd":"#848996";
  }
  if(positions&&nodes.every(n=>positions.has(n.data.id))){
    for(const n of nodes)n.data.pos=positions.get(n.data.id);
    return;
  }
  const order=nodes.slice().sort((a,b)=>b.score-a.score);

  for(const n of order){
    if(n.score<3)break;
    if(!n.near.some(b=>b.hub&&b.score>n.score*1.6)){
      n.hub=true;
    }
  }
  let seed=37;
  function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const radius=92*Math.sqrt(Math.max(4,nodes.length));
  const aspect=Math.min(1.45,Math.sqrt(width/height));
  for(const n of order){
    const parent=!n.hub&&n.near.filter(b=>b.placed).sort((a,b)=>b.score-a.score)[0];
    const angle=random()*Math.PI*2;
    const r=parent?115+random()*85:radius*(n.degree?Math.sqrt(random())*.75:.96+random()*.26);
    n.x=(parent?parent.x:0)+r*Math.cos(angle)*aspect;
    n.y=(parent?parent.y:0)+r*Math.sin(angle)/aspect;
    n.placed=true;
  }
  const rounds=Math.max(1,Math.min(240,Math.floor(11000000/Math.max(1,nodes.length**2))));
  for(let k=0;k<rounds;k++){
    for(const n of nodes){
      const gravity=n.hub?.011:n.degree?.003:.004;
      n.dx=-n.x*gravity/aspect;n.dy=-n.y*gravity*aspect;
    }
    for(const {a,b,weight} of edges){
      const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y)||1;
      const leaf=Math.min(a.degree,b.degree)===1;
      const rest=leaf?142:175;
      const f=(leaf?.115:.065)*(1-rest/d)*(.8+.35*Math.min(weight,2))/Math.sqrt(Math.min(a.degree,b.degree));
      a.dx+=x*f;a.dy+=y*f;b.dx-=x*f;b.dy-=y*f;
    }
    for(let i=0;i<nodes.length;i++)for(let j=0;j<i;j++){
      const a=nodes[i],b=nodes[j],x=a.x-b.x,y=a.y-b.y,d=Math.sqrt(x*x+y*y+.01);
      const space=86+(a.data.size+b.data.size)*.48;
      const f=(315/(d+1)*(a.hub&&b.hub?2.3:1)+.44*Math.max(0,space-d))/d;
      a.dx+=x*f;a.dy+=y*f;b.dx-=x*f;b.dy-=y*f;
    }
    for(const n of nodes){
      const step=Math.min(1,24*(1-k/rounds)/Math.max(.01,Math.hypot(n.dx,n.dy)));
      n.x+=n.dx*step;n.y+=n.dy*step;
    }
  }
  for(const n of nodes)n.data.pos={x:n.x+width/2,y:n.y+height/2};
}
// Local calendar days, with partial dates represented by their full month or year.
function recentPapers(items,months,now=new Date()){
  if(!months)return items;
  const y=now.getFullYear(),m=now.getMonth(),day=now.getDate();
  const today=new Date(y,m,day);
  const start=new Date(y,m-months,Math.min(day,new Date(y,m-months+1,0).getDate()));
  return items.filter(item=>{
    const [year,month=0,date=0]=(item.published||item.year||"").split("-").map(Number);
    if(!year||month>12||date>31)return false;
    const first=new Date(year,(month||1)-1,date||1);
    const last=date?first:new Date(year,month||12,0);
    return last>=start&&first<=today;
  });
}
function renderGraph(name,papers,locate,saved="{}",persist=()=>{},actionsAPI={}){
  const d=document,root=d.body||d.documentElement;
  d.title=name+" · 文献关系图谱";
  function add(parent,tag,text="",cls=""){
    const el=d.createElementNS("http://www.w3.org/1999/xhtml",tag);
    el.className=cls;el.textContent=text;parent.appendChild(el);return el;
  }
  add(root,"style",`
    .settings{position:fixed;top:62px;right:12px;z-index:10;width:min(276px,80vw);max-height:calc(100vh - 120px);overflow:auto;background:#2c3038;border:1px solid #484e59;border-radius:12px;box-shadow:0 12px 36px #0006;padding:16px}
    .settings h2{margin:2px 0 14px}.settings label{display:block;margin:14px 0}
    .settings output{float:right;color:#8dd4c8;font-variant-numeric:tabular-nums}
    .settings input{display:block;width:100%;margin:6px 0;accent-color:#70ccbd;cursor:pointer}
    .settings p{font-size:12px;color:#b6bfcd;margin:0}
    .settings div{display:flex;gap:8px;padding-top:12px;border-top:1px solid #434956}
    header{overflow-x:auto}
    .view-menu{position:fixed;z-index:30;width:178px;padding:6px;background:#2c3038;border:1px solid #484e59;border-radius:10px;box-shadow:0 9px 24px #0006}
    .view-menu button{width:100%;text-align:left;padding:8px 12px;background:transparent}
    .view-menu button:hover{background:#404651}
    .view-menu button.active{background:#275851;color:#baf4ea}
    .view-menu button.active::after{content:"✓";float:right}
    #paper-orbit-views button:last-child{margin-top:5px;border-top:1px solid #484e59;color:#a9c7ea}

    @media(max-width:1020px){header small{display:none}header strong{margin-right:auto}header button{padding:5px 7px}}
    body{margin:0;color:#e3e5ec;background:#24262b;font:13px/1.55 "Microsoft YaHei",sans-serif}
    header,footer{display:flex;align-items:center;gap:10px;padding:0 18px}
    header{height:54px;background:#292c32;border-bottom:1px solid #393d45}
    strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:16px}
    small{color:#8dd4c8;white-space:nowrap}header small{margin-right:auto}
    main{display:flex;height:calc(100vh - 89px)}section{position:relative;flex:1;min-width:0}
    footer{height:34px;color:#a8aebb;font-size:12px}
    aside{width:min(300px,35vw);padding:18px;overflow:auto;background:#2b2e35;overflow-wrap:anywhere}
    button{font:inherit;white-space:nowrap;cursor:pointer;background:#363a43;color:#d6dce6;border:0;padding:6px 11px;border-radius:6px}
    button:hover{background:#464b57}button.active,.primary{background:#275851;color:#baf4ea}
    .row{white-space:normal;display:block;width:100%;text-align:left;margin:6px 0;padding:9px}
    h2{font-size:16px;margin:12px 0}h3{font-size:13px;color:#acb3c0}
    .chip{display:inline-block;padding:3px 8px;background:#244947;color:#a2e3db;border-radius:5px;margin:2px}
    .close{float:right} .tip{position:fixed;pointer-events:none;max-width:320px;background:#121417ef;padding:9px 12px;border-radius:6px}
    @media(max-width:780px){header small{display:none}strong{margin-right:auto}header{gap:4px;padding:0 6px}}
  `);
  add(root,"style",`
    header .stars{color:#ffd36a}header .stars.active{background:#594826;color:#ffe5a1}header button{flex:none}
    .paper-search{position:sticky;top:-18px;background:#2b2e35;padding:10px 0;z-index:1}
    .paper-search input{width:100%;box-sizing:border-box;color-scheme:dark;background:#202329;color:#fff;font:inherit;padding:9px;border:1px solid #58606e;border-radius:7px}
    .paper-search .title-only{display:flex;align-items:center;gap:5px;margin-top:6px;cursor:pointer;color:#cbd4e2}
    .title-only input[type=checkbox]{width:auto;accent-color:var(--mint);margin:0;cursor:pointer}
    .paper-search input:focus{outline:1px solid #ff8ebe}
    .result[hidden]{display:none}
    .result.found{background:#4a3344;color:#ffb6d4;box-shadow:inset 3px 0 #ff85b8}
    .result.found.active{background:#603449;box-shadow:inset 0 0 0 1px #ff8ebe}
    .result.found:hover{background:#604054}
  `);
  const head=add(root,"header");
  add(head,"div","PaperOrbit","brand");
  const collection=add(head,"div","","collection");
  const heading=add(collection,"strong",name);heading.title=name;
  const stats=add(collection,"small");
  const main=add(root,"main"),box=add(main,"section"),side=add(main,"aside"),footer=add(root,"footer"),tip=add(root,"div","","tip");
  const legend=add(footer,"div","","legend"),foot=add(footer,"span");
  const paperKey=add(legend,"span","论文"),termKey=add(legend,"span","关键词"),starKey=add(legend,"i","★ 收藏");
  tip.hidden=true;
  const sourcePapers=papers;
  const raw=sourcePapers.map(p=>p.tags);
  const state=actionsAPI.dictionary?JSON.parse(actionsAPI.dictionary):{current:orbitDictionary()};
  let normalized,rules=state.current;
  let index;
  const authors=new Map(papers.map(p=>["p:"+p.libraryID+":"+p.key,p.author]));
  const labels=new Map();
  function setTerms(model){
    normalized=model;labels.clear();
    sourcePapers.forEach((p,i)=>{
      p.rawTags=raw[i];
      p.tags=model.papers[i];
    });
    for(const name of model.totals.keys())labels.set("t:"+name.toLowerCase(),name);
  }
  setTerms(orbitNormalize(raw,state.current));
  index=indexPapers(papers);
  let cy,mixed=false,keyword=false,selected=null,all=false;
  const records=new Map(papers.map(p=>["p:"+p.libraryID+":"+p.key,p]));
  const cached=new Map(),analytics=orbitAnalysisCache();
  let workspace,lens=null,dataDirty=false,collectionChanged=false;
  function resetData(){
    dataDirty=true;cached.clear();analytics.clear();
  }
  function dataFor(mode){
    if(!cached.has(mode))cached.set(mode,index(mode));
    return cached.get(mode);
  }
  function button(parent,label,fn,cls=""){const b=add(parent,"button",label,cls);b.onclick=fn;return b}
  button(head,"刷新",()=>actionsAPI.refresh?.(),"refresh-graph");
  const trigger=button(head,"",()=>setMenu(menu.hidden),"view-toggle");
  const menu=add(root,"div","","view-menu");
  menu.id="paper-orbit-views";
  trigger.setAttribute("aria-controls",menu.id);
  function setMenu(open){
    menu.hidden=!open;
    trigger.setAttribute("aria-expanded",String(open));
    if(open){
      if(!settings.hidden)toggle.click();
      const r=trigger.getBoundingClientRect();
      menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-6,r.right-menu.offsetWidth))+"px";
      menu.style.top=(r.bottom+7)+"px";
      menu.querySelector(".active")?.focus();
    }
  }
  const paperBtn=button(menu,"论文",()=>draw("paper")),mixBtn=button(menu,"论文 + 关键词",()=>draw("mixed"));
  const keyBtn=button(menu,"关键词",()=>draw("keyword"));
  const filter=button(menu,"",()=>{all=!all;draw(keyword?"keyword":"mixed")});
  setMenu(false);
  d.addEventListener("pointerdown",e=>{
    if(!menu.hidden&&!menu.contains(e.target)&&!trigger.contains(e.target))setMenu(false);
  },true);
  d.addEventListener("keydown",e=>{
    if(!menu.hidden&&e.key==="Escape"){setMenu(false);trigger.focus()}
  });
  window.addEventListener("blur",()=>setMenu(false));
  window.addEventListener("resize",()=>setMenu(false));
  const advanced=createFilter({root,head,add,button,sourcePapers,getScope,resolve:s=>normalized.resolve(s),apply:applyFilters,openPanel(){
    setMenu(false);
    if(!settings.hidden)toggle.click();
  }});
  let starsOnly=false,paintStars=()=>{};
  const pending=new Set();
  const stars=button(head,"",()=>{
    starsOnly=!starsOnly;
    applyFilters();
  },"stars");
  function updateStars(){
    const count=sourcePapers.filter(p=>p.starred).length;
    stars.textContent="★ 收藏 "+count;
    stars.classList.toggle("active",starsOnly);
    stars.setAttribute("aria-pressed",String(starsOnly));
    paintStars();
  }
  const paperMenu=add(root,"div","","keyword-popup paper-popup");
  paperMenu.hidden=true;
  const notice=add(root,"div","","tip");
  notice.style.cssText="top:68px;left:50%;transform:translateX(-50%);z-index:60";
  notice.hidden=true;
  let noticeTimer;
  function announce(message){
    clearTimeout(noticeTimer);notice.textContent=message;notice.hidden=false;
    noticeTimer=setTimeout(()=>notice.hidden=true,2200);
  }
  async function toggleStar(id){
    const p=records.get(id);
    if(!p||pending.has(id))return;
    pending.add(id);
    try{
      const enabled=!p.starred;
      await actionsAPI.saveStar(p.libraryID,p.key,enabled);
      p.starred=enabled;
      const star=side.querySelector(".paper-star");
      if(star&&selected?.id===id)star.textContent=enabled?"★":"☆";
      workspace.invalidate();
      if(starsOnly)applyFilters();else updateStars();
      announce(enabled?"★ 已收藏":"已取消收藏");
    }catch(err){announce("收藏操作失败 · "+err.message)}
    finally{pending.delete(id)}
  }
  function paperContext(n,x,y){
    advanced.close();
    const id=n.id(),p=records.get(id);
    paperMenu.replaceChildren();
    function action(label,fn){
      button(paperMenu,label,()=>{paperMenu.hidden=true;fn()});
    }
    action(p.starred?"★ 取消收藏":"☆ 添加到收藏",()=>toggleStar(id));
    action("在 Zotero 中打开",()=>jump(n));
    action("查看关联论文",()=>relatedList(id));
    action("复制论文标题",()=>{
      try{actionsAPI.copyTitle(p.title);announce("已复制论文标题")}catch{announce("未能复制标题")}
    });
    paperMenu.hidden=false;
    paperMenu.style.left=Math.max(4,Math.min(x,innerWidth-paperMenu.offsetWidth-6))+"px";
    paperMenu.style.top=Math.max(4,Math.min(y,innerHeight-paperMenu.offsetHeight-6))+"px";
  }
  d.addEventListener("pointerdown",e=>{if(!paperMenu.contains(e.target))paperMenu.hidden=true},true);
  window.addEventListener("blur",()=>paperMenu.hidden=true);
  window.addEventListener("keydown",e=>{
    if(workspace?.active()||d.querySelector(".dictionary[open]"))return;
    if(e.key==="Escape")paperMenu.hidden=true;
    if(e.key.toLowerCase()!=="s"||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey||
      e.target.isContentEditable||e.target.closest?.("input,textarea,select,[contenteditable]"))return;
    if(selected&&records.has(selected.id)&&cy.getElementById(selected.id).length){
      e.preventDefault();paperMenu.hidden=true;toggleStar(selected.id);
    }
  });
  function mountStars(graph){
    const layer=add(box,"div","","star-layer");
    layer.style.cssText="position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:4";
    let badges=[];
    function position(){
      for(const [n,badge] of badges){
        badge.hidden=!n.visible();
        const {x,y}=n.renderedPosition(),r=n.renderedWidth()*.4;
        badge.style.transform="translate("+(x+r-7)+"px,"+(y-r-10)+"px)";
        badge.style.opacity=n.hasClass("dim")||n.hasClass("hoverAway")||n.hasClass("unmatched")?".35":"1";
      }
    }
    paintStars=()=>{
      layer.replaceChildren();badges=[];
      graph.nodes().forEach(n=>{
        if(!records.get(n.id())?.starred)return;
        const badge=add(layer,"span","★");
        badge.style.cssText="position:absolute;left:0;top:0;font:17px/18px sans-serif;color:#ffd257;text-shadow:0 1px 3px #171920,0 0 3px #171920";
        badges.push([n,badge]);
      });
      position();
    };
    graph.on("render",position);
    graph.on("destroy",()=>{paintStars=()=>{};layer.remove()});
    updateStars();
  }
  let result=advanced.evaluate(sourcePapers);
  function getScope(months){
    let scope=recentPapers(sourcePapers,months);
    if(starsOnly)scope=starNeighborhood(scope,scope.filter(p=>p.starred),options.threshold/100);
    return scope;
  }
  function communityView(groups,highlight){
    const colors=new Map();
    for(const c of groups)for(const id of c.members)colors.set(id,c.color);
    const caption=groups.length>4?groups.length+" 个社区":groups.map(orbitCommunityCode).join(" · ");
    return {colors,highlight,caption,signatures:groups.map(orbitCommunityKey)};
  }
  async function refreshCommunityView(state){
    // Changes to a collection may invalidate a focused community. Revalidate
    // against the same partition the observatory uses, never against numbers.
    const token=++request;
    try{
      const data=await analytics.get(dataFor("paper"));
      if(token!==request)return;
      orbitDecorate(data,labels,prefs);
      const groups=new Map(data.communities.map(c=>[c.signature,c]));
      const restored=state.lens.signatures.map(k=>groups.get(k));
      if(restored.every(Boolean))state.lens=communityView(restored,state.lens.highlight);
      else{
        state.lens=null;
        announce("原社区的成员已变化，已退出社区视图。");
      }
      draw("paper",null,state);
    }catch(error){
      if(token!==request||error.message==="cancelled")return;
      state.lens=null;
      draw("paper",null,state);
      announce("无法恢复社区视图 · "+error.message);
    }
  }
  function applyFilters(){
    result=advanced.evaluate();
    papers=result.focus?result.hits:result.scope;
    index=indexPapers(papers);resetData();selected=null;
    if(analysis)return runBridge({bridge:bridgeSnapshot(),scroll:0});

    draw(keyword?"keyword":mixed?"mixed":"paper");

  }
  let analysis=null,returnMode="mixed",request=0;
  function leaveAnalysis(){
    selected=null;draw(returnMode);
  }
  let bridgeSnapshot;
  const bridgeBtn=button(head,"桥梁分析",()=>analysis?leaveAnalysis():runBridge(),"bridge-launch");
  async function runBridge(resume){
    const token=++request;
    bridgeBtn.disabled=true;bridgeBtn.textContent="分析中…";
    try{
      const full=dataFor("paper");
      const answer=await analytics.get(full);
      if(token!==request)return;
      orbitDecorate(answer,labels,prefs);
      if(!resume)returnMode=keyword?"keyword":mixed?"mixed":"paper";
      selected=null;draw("paper",answer,resume);
    }catch(error){
      if(error.message!=="cancelled")announce("分析失败 · "+error.message);
    }finally{
      bridgeBtn.disabled=false;
      bridgeBtn.textContent=analysis?"退出分析":"桥梁分析";
    }
  }
  const {reading}=orbitInsights({add,button,side,actionsAPI,locate});
  button(head,"社区分析",()=>workspace.enter(1),"community-launch");
  const listBtn=button(head,"文献列表",()=>{
    if(workspace.active())workspace.graph();
    if(analysis)leaveAnalysis();
    if(side.querySelector(".paper-search"))return show(null);
    if(result.filtered)results();
    else if(keyword)show(null,side.hidden);
    else showList(papers,"全部文献");
    side.querySelector(".paper-search input")?.focus();
  },"paper-list");
  let physics;
  const settings=add(root,"div","","settings");
  settings.hidden=true;
  orbitManager({root,head,button,add,raw,api:actionsAPI,state,commit:(model,next)=>{
    rules=next;
    setTerms(model);advanced.refreshTerms();applyFilters();
  }});
  const toggle=button(head,"图谱设置",()=>{
    settings.hidden=!settings.hidden;
    toggle.classList.toggle("active",!settings.hidden);
  });
  toggle.className="gear";
  const icons={
    ".brand":"M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0 M5 12C-11 31 36 -1 19 8",
    ".view-toggle":"M14.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M8.5 9.5 5.8 6.8M13.6 9.6 17.5 5.8M14 14 18 17M8.4 14.4 5.6 17.6M6 5a2 2 0 1 1-4 0 2 2 0 1 1 4 0M21 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M22 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0M6 19a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
    ".filter-toggle":"M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M15.7 15.7 22 22M6 7h8l-3.3 3.8V13l-1.4.8v-3Z",
    ".bridge-launch":"M2 16h20M6 20V4m12 0v16M1 13Q5 11 6 5Q12 21 18 5Q19 11 23 13",
    ".community-launch":"M9 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 5a3 3 0 1 1-6 0 3 3 0 1 1 6 0M15 18a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 8l4 7m6-7-4 7M11.5 5h1",
    ".dict-launch":"M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
    ".paper-list":"M3 3h13l5 5v13H3ZM7 9h5M7 13h10M7 17h8",
    ".refresh-graph":"M20 10a8 8 0 1 0 0 5M20 4v6h-6",
    ".stars":"M12 2l3 6.5 7 1-5 5 1.2 7L12 18l-6.2 3.5L7 14.5l-5-5 7-1Z",
    ".gear":"M10 2h4l.6 2.5 2.5 1.4 2.5-.7 2 3.5-1.9 1.9v2.8l1.9 1.9-2 3.5-2.5-.7-2.5 1.4L14 22h-4l-.6-2.5-2.5-1.4-2.5.7-2-3.5 1.9-1.9v-2.8L2.4 8.7l2-3.5 2.5.7 2.5-1.4Z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0",
    ".advanced h3:first-of-type":"M3 5h18v16H3ZM3 10h18M8 3v4m8-4v4",
    ".advanced h3:last-of-type":"M3 3h9l10 10-9 9L3 12ZM8 8h.5"
  };
  for(const [selector,path] of Object.entries(icons)){
    const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="black" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
    root.querySelector(selector).style.setProperty("--icon",'url("data:image/svg+xml,'+encodeURIComponent(svg)+'")');
  }
  add(root,"style",`
    body{--mint:#88ebd0;--panel:#1e222b;--line:#383f4c;color-scheme:dark}
    header,footer{background:#191d25;border-color:var(--line);gap:5px;white-space:nowrap}
    .brand,.collection{display:flex;flex-direction:column;line-height:1.35}
    .brand{flex:none;flex-direction:row;align-items:center;font:bold 18px "Segoe UI",sans-serif;color:#fafaff;padding-right:16px;border-right:1px solid var(--line)}
    .collection{min-width:0;margin:0 auto 0 10px}
    .collection strong{font-size:14px;font-weight:500}
    .collection small{color:#a9b4c4;font-size:11px;overflow:hidden;text-overflow:ellipsis;max-width:100%}
    header button,.close{background:transparent;padding:7px 10px}
    header button{display:flex;align-items:center;justify-content:center;width:36px;height:36px;font-size:0;padding:0}
    header button::before,.brand::before,.advanced h3::before{content:"";display:inline-block;width:18px;height:18px;margin-right:7px;vertical-align:middle;background:currentColor;mask:var(--icon) center/contain no-repeat}
    .brand::before{width:30px;height:30px;color:var(--mint)}
    header .refresh-graph{--accent:#88d6e8}
    header .view-toggle{--accent:#96baff}
    header .filter-toggle{--accent:var(--mint)}
    header .stars{--accent:#ffd36a}
    header .bridge-launch{--accent:#c4a6ff}
    header .community-launch{--accent:#f5a7c3}
    header .paper-list{--accent:#91cbff}
    header .dict-launch{--accent:#ffbc92}
    header .gear{--accent:#c4cdda}
    header button::before{margin:0;width:20px;height:20px;background:var(--accent,currentColor)}
    header button:hover::before{filter:brightness(1.15)}
    .tool-caption{position:fixed;z-index:80;pointer-events:none;background:#11151c;color:#edf2fa;border:1px solid #464e5a;box-shadow:0 4px 14px #0004;border-radius:6px;padding:5px 10px;white-space:nowrap}
    button{transition:background-color .14s,color .14s,box-shadow .14s}
    button:focus-visible{outline:2px solid var(--mint);outline-offset:1px}
    header button:hover,.close:hover,.row:hover{background:#333b49}
    header button.active,.filter-toggle[aria-expanded="true"],.view-toggle[aria-expanded="true"],.advanced .filterbar button.active{color:var(--mint);background:#223d3b;box-shadow:inset 0 0 0 1px #498778}
    body :is(.advanced,.settings,.keyword-popup,.view-menu,aside,.paper-search){background:var(--panel);border-color:var(--line);scrollbar-width:thin}
    aside{border-left:1px solid var(--line)}
    .row{border-radius:8px;background:#282e39;padding:11px 12px}
    .settings,.advanced{padding:18px;box-shadow:0 16px 40px #0005}
    .settings input{accent-color:var(--mint)}
    .settings output{background:#293b40;color:var(--mint);border-radius:5px;padding:0 7px}
    .advanced h3{color:#e2e8ef;font-weight:500}
    .time-options,.advanced .filterbar:not(:last-child){background:#151921;border:1px solid var(--line);border-radius:8px;padding:3px;gap:3px}
    .time-options button,.advanced .filterbar button:not(.primary){background:transparent}
    .advanced button:hover{background:#373f4f}
    .advanced .time-options button.active,.advanced .primary{background:var(--mint);color:#102e29;font-weight:bold}
    .advanced .primary:hover{background:#abffe7}
    .advanced .filterbar:not(:last-child) button{flex:1}
    .advanced{scroll-padding-bottom:70px}
    .advanced .filterbar:last-child{position:sticky;bottom:-18px;background:var(--panel);border-top:1px solid var(--line);padding:12px 0}
    .rule{--tone:#8de4c8;border-color:var(--line)}
    .rule:nth-child(2){--tone:#91caff}.rule:last-child{--tone:#ffafbd}
    .rule small{display:inline-block;background:var(--tone);color:#14202a;margin:0 9px 0 0;padding:0 7px;border-radius:4px;font:bold 11px/19px "Segoe UI",sans-serif}
    .rule .chip,.rule .plus.active{background:color-mix(in srgb,var(--tone) 12%,transparent);color:var(--tone);box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--tone) 40%,transparent)}
    .tokens:empty,.suggest:empty{display:none}
    .advanced input,.paper-search input{background:#151921;border-color:#424957}
    footer{overflow:auto;gap:16px}
    .legend:not([hidden]){display:flex;gap:12px;align-items:center}
    .legend i{font-style:normal;color:#ffd257}
    .legend span::before{content:"";display:inline-block;width:9px;height:9px;background:#d2d4dd;border-radius:50%;margin-right:5px}
    .legend span+span::before{background:#65b6b0}
    .detail-back{display:block;margin-bottom:10px;color:var(--mint);background:#253c3b}
    .reading{background:#242a34;margin:9px 0;border-radius:7px;padding:8px 10px}
    .reading summary{cursor:pointer;color:var(--mint)}
    .reading .reading{padding:3px 0}.reading .reading summary{color:#dfe6ef}
    .reading-text{white-space:pre-wrap;max-height:210px;overflow:auto;user-select:text;line-height:1.7;margin:7px 0;scrollbar-width:thin}
    .paper-reading>small{display:block;margin-top:7px;color:#a9b4c4}
    .gap-row b{float:right;color:var(--mint);margin-left:8px}
    .gap-row small{display:block;color:#a9b4c4}
    header button:hover{background:color-mix(in srgb,var(--accent) 12%,transparent)}
    header button:is(.active,[aria-expanded="true"]),
    body:has(.paper-search) .paper-list,body:has(.dictionary[open]) .dict-launch{
      background:color-mix(in srgb,var(--accent) 16%,transparent);
      box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--accent) 55%,transparent)
    }
    @media(max-width:850px){.brand{font-size:0;padding-right:4px}.collection{margin-left:4px}}
    @media(max-width:620px){.brand{display:none}.collection{min-width:65px}header button{width:30px}}
    @media(prefers-reduced-motion:no-preference){.settings,.advanced,.view-menu,aside{animation:reveal .15s ease-out}@keyframes reveal{from{opacity:0;transform:translateY(-4px)}}}
  `);
  const caption=add(root,"div","","tool-caption");
  caption.hidden=true;
  function hideCaption(){caption.hidden=true}
  for(const control of head.querySelectorAll("button")){
    const updateLabel=()=>{
      let text=control.textContent.trim();
      if(control===trigger)text="切换图谱 · "+text;
      if(control===stars)text=text.replace("★ ","")+(starsOnly?" · 返回全部":" · 查看收藏及邻居");
      control.setAttribute("aria-label",text);
    };
    updateLabel();
    new MutationObserver(updateLabel).observe(control,{childList:true});
    function reveal(){
      const rect=control.getBoundingClientRect();
      caption.textContent=control.getAttribute("aria-label");
      caption.hidden=false;
      caption.style.top=(rect.bottom+7)+"px";
      caption.style.left=Math.max(5,Math.min(innerWidth-caption.offsetWidth-5,rect.left+(rect.width-caption.offsetWidth)/2))+"px";
    }
    control.addEventListener("mouseenter",reveal);
    control.addEventListener("focus",()=>{if(control.matches(":focus-visible"))reveal()});
    for(const event of ["mouseleave","blur","click"])control.addEventListener(event,hideCaption);
  }
  head.addEventListener("scroll",hideCaption);
  window.addEventListener("blur",hideCaption);
  window.addEventListener("resize",hideCaption);
  head.addEventListener("keydown",e=>{if(e.key==="Escape")hideCaption()});
  button(settings,"×",()=>toggle.click(),"close");
  add(settings,"h2","布局与物理");
  const options={},inputs={};
  let initial={};
  try{initial=JSON.parse(saved)||{}}catch{}
  for(const [key,title,min,max,help] of [
    ["spacing","节点间距",60,200,"拉开或收紧整张图，保留当前缩放"],
    ["repulsion","斥力",0,300,"越大，靠近的小球越容易互相推开"],
    ["spring","弹性",20,200,"越大，连线拉伸后回弹越快"],
    ["damping","阻尼",20,300,"越小，松手后摆动越久"]
  ]){
    const label=add(settings,"label",title),out=add(label,"output");
    const input=add(label,"input");input.type="range";input.min=min;input.max=max;input.step=5;
    input.setAttribute("aria-label",title);
    add(label,"p",help);
    function set(value){
      input.value=value;options[key]=Number(input.value)/100;out.textContent=input.value+"%";
    }
    inputs[key]=set;
    set(Number.isFinite(initial[key])?initial[key]*100:100);
    input.oninput=()=>{
      const previous=options[key];set(input.value);
      physics.update(key,previous);
    };
    input.onchange=()=>persist(JSON.stringify(options));
  }
  const relations=add(settings,"fieldset");
  relations.style.cssText="margin:12px 0;border:1px solid #484e59;border-radius:8px;min-width:0";
  add(relations,"h2","混合图连线");
  const defaults={paper:true,membership:true,keyword:false,threshold:0};
  const checks={};
  for(const [key,text,color] of [["paper","论文 ↔ 论文","#c0a4ff"],["membership","论文 ↔ 关键词","#55acff"],["keyword","关键词 ↔ 关键词","#55d6bb"]]){
    const label=add(relations,"label");
    const check=checks[key]=add(label,"input");
    check.type="checkbox";check.style.cssText="display:inline;width:auto;margin:0 9px 0 0";
    check.checked=options[key]=typeof initial[key]==="boolean"?initial[key]:defaults[key];
    add(label,"span",text).style.color=color;
    check.onchange=()=>{options[key]=check.checked;applyLinks()};
  }
  const limit=add(relations,"label","论文相似度下限"),value=add(limit,"output");
  const threshold=add(limit,"input");threshold.type="range";threshold.min=0;threshold.max=100;
  threshold.value=Number.isFinite(initial.threshold)?initial.threshold:0;
  function readLimit(){
    options.threshold=Number(threshold.value);
    value.textContent=threshold.value+"%";
    threshold.disabled=!options.paper;
  }
  readLimit();
  threshold.oninput=()=>{
    readLimit();
    if(mixed)cy.batch(()=>cy.edges('[relation="paper"]').forEach(e=>
      e.toggleClass("belowLimit",e.data("weight")<options.threshold/100)));
  };
  threshold.onchange=applyLinks;
  function applyLinks(){
    readLimit();persist(JSON.stringify(options));
    if(starsOnly)applyFilters();else if(mixed)draw("mixed");
  }
  add(relations,"p","仅影响论文 + 关键词视图。松开滑块后重新布局。");
  settings.insertBefore(relations,settings.querySelector("label"));
  const actions=add(settings,"div");
  button(actions,"试弹一下",()=>physics.pulse(),"primary");
  button(actions,"恢复默认",()=>{
    Object.assign(options,defaults);
    for(const key in checks)checks[key].checked=defaults[key];
    threshold.value=0;readLimit();
    for(const set of Object.values(inputs))set(100);
    persist(JSON.stringify(options));
    if(starsOnly)return applyFilters();
    draw(keyword?"keyword":mixed?"mixed":"paper");
  });
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&!settings.hidden)toggle.click()});
  let smooth;
  // Entries belong to a single graph. Rebuilding or closing it discards the trail.
  const trail=[];
  let current=null;
  function resetTrail(){trail.length=0;current=null}
  function visit(id,open,back){
    if(!back&&current&&current.id!==id){
      trail.push({...current,scroll:side.scrollTop});
      if(trail.length>100)trail.shift();
    }
    current={id,open};
  }
  function backButton(){
    if(!trail.length)return;
    const b=button(side,"← 返回",()=>{
      const previous=trail.pop();
      previous.open(previous);
      side.scrollTop=previous.scroll;
    },"detail-back");
    b.title="返回上一条详情";
  }
  function readDetail(n,back,tab){
    const entry=current;
    reading(n,null,tab).then(()=>{
      if(back&&current===entry)side.scrollTop=back.scroll;
    });
  }
  function fit(){smooth?.stop();cy.resize();cy.fit(undefined,34)}
  function draw(mode,answer=null,resume=null){
    resetTrail();request++;analysis=answer;
    lens=mode==="paper"&&!answer?resume?.lens||null:null;
    leaveLens.hidden=!lens;
    bridgeBtn.classList.toggle("active",!!analysis);
    bridgeBtn.textContent=analysis?"退出分析":"桥梁分析";
    if(!menu.hidden){setMenu(false);trigger.focus()}
    trigger.textContent=mode==="paper"?"论文":mode==="mixed"?"论文 + 关键词":"关键词";
    mixed=mode==="mixed";keyword=mode==="keyword";
    smooth?.stop();cy?.destroy();tip.hidden=true;side.hidden=true;side.replaceChildren();
    paperBtn.classList.toggle("active",mode==="paper");mixBtn.classList.toggle("active",mixed);
    keyBtn.classList.toggle("active",keyword);
    filter.hidden=mode==="paper";filter.textContent=all?"仅看共享":"显示全部";
    listBtn.textContent=keyword?"关键词列表":"文献列表";
    advanced.close();
    if(result.filtered)listBtn.textContent="匹配文献";
    const view={...dataFor(mode)};
    // Restrict the projection before limiting dense edges. Keep the shared index,
    // analysis and filters intact for the observatory and the return action.
    if(lens&&!lens.highlight){
      view.nodes=view.nodes.filter(n=>lens.colors.has(n.data.id));
      view.edges=view.edges.filter(e=>lens.colors.has(e.data.source)&&lens.colors.has(e.data.target));
    }
    const total=view.nodes.length-(mixed?papers.length:0);
    if((mixed||keyword)&&!all){
      view.nodes=view.nodes.filter(n=>n.data.kind==="paper"||n.data.count>1||selected?.tags.includes(n.data.id)||result.terms?.has(n.data.id));
      const kept=new Set(view.nodes.map(n=>n.data.id));
      view.edges=view.edges.filter(e=>kept.has(e.data.source)&&kept.has(e.data.target));
    }
    let reduced=false;
    if(mixed){
      const visible=new Set(view.nodes.map(n=>n.data.id));
      const links=[];
      for(const type of ["membership","paper","keyword"]){
        if(!options[type])continue;
        let part=type==="membership"?view.edges:dataFor(type).edges.filter(({data})=>
          type==="paper"?data.weight>=options.threshold/100:visible.has(data.source)&&visible.has(data.target));
        if(type!=="membership"&&part.length>4000){
          reduced=true;
          part=strongest(part);
        }
        for(const {data} of part)links.push({data:{...data,relation:type}});
      }
      view.edges=links;
    }
    const fullCount=view.edges.length;
    if(!mixed&&fullCount>4000)view.edges=strongest(view.edges);
    function strongest(edges){
      // Keep each node's strongest neighbors, including ties in stable input order.
      const rankings=new Map();
      return edges.slice().sort((a,b)=>b.data.weight-a.data.weight).filter(({data})=>{
        let keep=false;
        for(const id of [data.source,data.target]){
          const rank=(rankings.get(id)||0)+1;
          rankings.set(id,rank);
          if(rank<=6)keep=true;
        }
        return keep;
      });
    }
    const count=view.nodes.length-(mixed?papers.length:0);
    stats.textContent=(result.months?papers.length+"/"+sourcePapers.length+" 篇 · ":"")+(keyword||mixed?count+"/"+total+" 个关键词":(!result.months?papers.length+" 篇 · ":"")+view.edges.length+" 条关联");
    paperKey.hidden=starKey.hidden=keyword;
    termKey.hidden=!keyword&&!mixed;
    legend.hidden=!!analysis;
    foot.textContent=(keyword?"连线越粗，共现论文越多 · 点击连线查看论文":mixed?"青色为关键词 · 浅灰色为论文":"点击连线查看共同标签")+
      ((mixed||keyword)&&!all?"　·　仅显示共享词及选中项":"")+"　 /　右键平移 · 左键拖节点　·　滚轮缩放";
    if(mixed)foot.textContent="悬停或点击节点高亮　紫色 · 论文相似度 ≥ "+options.threshold+"%　 蓝色 · 标签归属　 青绿 · 关键词共现　｜　"+view.edges.length+" 条连线"+(reduced?"（密集关系仅显示各节点前 6 条的并集）":"");
    if(view.edges.length<fullCount)foot.textContent="密集图 · 各节点前 6 条强关联的并集，显示 "+view.edges.length+" / "+fullCount+" 条 · 建议缩小分类";
    if(lens){
      stats.textContent=(lens.highlight?"高亮 ":"仅看 ")+lens.colors.size+" / "+papers.length+" 篇 · "+view.edges.length+" 条关联";
      foot.textContent=lens.caption+" · "+(lens.highlight?"其余论文已淡化":"仅显示所选社区")+" · "+fullCount+" 条完整关联，绘制 "+view.edges.length+" 条";
    }
    for(const {data:n} of view.nodes){
      const title=n.kind==="keyword"?n.label:[authors.get(n.id),n.year].filter(Boolean).join(", ")||n.title;
      n.caption=title.length>20?title.slice(0,19)+"…":title;
    }
    arrange(view,Math.max(840,box.clientWidth),Math.max(560,box.clientHeight),resume?.positions);
    if(resume?.positions)for(const {data} of view.nodes){
      const pos=resume.positions.get(data.id);
      if(pos)data.pos=pos;
    }
    cy=window.paperGraph=cytoscape({container:box,elements:view,boxSelectionEnabled:false,autounselectify:true,minZoom:.03,maxZoom:4,userZoomingEnabled:false,
      layout:{name:"preset",positions:n=>n.data("pos"),padding:34},
      style:[
        {selector:"node",style:{"transition-property":"background-color color opacity","transition-duration":"300ms","transition-timing-function":"ease-in-out"}},
        {selector:"edge",style:{"transition-property":"line-color opacity width","transition-duration":"300ms","transition-timing-function":"ease-in-out"}},
        {selector:"node",style:{opacity:1,width:"data(size)",height:"data(size)","background-color":"data(tint)",label:"data(caption)","font-size":13,"text-margin-y":5,"text-valign":"bottom",color:"#d6d8df","text-outline-color":"#24262b","text-outline-width":2,"min-zoomed-font-size":7}},
        {selector:"edge",style:{width:keyword?"mapData(weight,1,6,1,5)":mixed?1:"mapData(weight,0,1,0.9,3)","line-color":"#9096a6","curve-style":"straight",opacity:.37}},
        {selector:'edge[relation="membership"]',style:{width:1.3}},
        {selector:'edge[relation="paper"]',style:{width:"mapData(weight,0,1,1,4)"}},
        {selector:'edge[relation="keyword"]',style:{width:"mapData(weight,1,6,1,4)"}},
        {selector:".belowLimit",style:{display:"none"}},
        {selector:".communityMuted",style:{opacity:.12}},
        {selector:"node.communityMember",style:{"background-color":"data(communityColor)","border-width":1.5,"border-color":"#dce7f5","border-opacity":.6}},
        {selector:"node.unmatched",style:{opacity:.14}},
        {selector:"edge.unmatched",style:{opacity:.045}},
        {selector:"node.match",style:{"border-color":"#70dfbe","border-width":2.5,"border-opacity":.95}},
        {selector:"node.near",style:{opacity:1,"min-zoomed-font-size":0}},
        {selector:"node.found",style:{"min-zoomed-font-size":0,"background-color":"#ff78af","border-color":"#ffc0da","border-width":2,"z-index":7,color:"#ffc0da",opacity:1}},
        {selector:"node.located",style:{opacity:1,"min-zoomed-font-size":0,"border-color":"#ffd38c","border-width":5,"z-index":8}},
        {selector:"node.community",style:{"background-color":"data(communityColor)"}},
        {selector:"node.bridgeWinner",style:{"border-color":"#ffcf57","border-width":3,"border-opacity":1}},
        {selector:"edge.bridgeCross",style:{"line-color":"#e5bb69",width:3,opacity:.84}},
        {selector:".bridgeHide",style:{display:"none"}},
        {selector:".dim",style:{opacity:.12}},
        {selector:"node.hot",style:{opacity:1,"min-zoomed-font-size":0,"background-color":"#e4a4b9",color:"#fff","z-index":5}},
        {selector:"edge.hot",style:{"line-color":"#86d2c9",opacity:1,width:2}},
        {selector:"node.hoverAway",style:{opacity:.16}},
        {selector:"edge.hoverAway",style:{opacity:.055}},
        {selector:"node.hoverNear",style:{opacity:1,"background-color":"data(tint)",color:"#f0eef9","min-zoomed-font-size":0,"z-index":7}},
        {selector:"edge.hoverNear",style:{opacity:.95,"line-color":"#9372ef",width:1.6,"z-index":6}},
        {selector:'edge.hot[relation="membership"],edge.hoverNear[relation="membership"]',style:{"line-color":"#55acff"}},
        {selector:'edge.hot[relation="paper"],edge.hoverNear[relation="paper"]',style:{"line-color":"#be9bff"}},
        {selector:'edge.hot[relation="keyword"],edge.hoverNear[relation="keyword"]',style:{"line-color":"#55d6bb"}},
        {selector:"edge.hoverAway[relation]",style:{"line-color":"#9096a6"}},
        {selector:"node.hoverFocus",style:{opacity:1,"background-color":"#8860ed",color:"#fff","min-zoomed-font-size":0,"z-index":9}}
      ]});
    if(lens)cy.batch(()=>{
      cy.nodes().forEach(n=>{
        const color=lens.colors.get(n.id());
        if(color)n.data("communityColor",color).addClass("communityMember");
        else n.addClass("communityMuted");
      });
      if(lens.highlight)cy.edges().filter(e=>!lens.colors.has(e.source().id())||!lens.colors.has(e.target().id())).addClass("communityMuted");
    });
    physics=elasticDrag(cy,tip,options);
    const retained=resume?.positions&&cy.nodes().some(n=>resume.positions.has(n.id()));
    if(!retained&&options.spacing!==1)physics.update("spacing",1);
    if(!retained&&options.repulsion!==1)physics.update("repulsion",1);
    let inspect;
    cy.on("tap",e=>inspect?inspect(e.target):show(e.target===cy?null:e.target));
    cy.on("dbltap","node",e=>{if(e.target.data("kind")==="paper")jump(e.target)});
    const graph=cy;
    smooth=bindSmoothZoom(graph,box);
    paperMenu.hidden=true;mountStars(graph);
    bindPan(graph,box,(n,x,y)=>n.data("kind")==="paper"?paperContext(n,x,y):advanced.context(n,x,y,related));
    if(!analysis&&result.filtered&&!result.focus){
      graph.batch(()=>{
        graph.nodes().forEach(n=>{
          const hit=n.data("kind")==="paper"?result.ids.has(n.id()):result.keys.has(n.id());
          if(!hit)n.addClass("unmatched");
          else if(keyword||n.data("kind")==="paper")n.addClass("match");
        });
        graph.edges().forEach(e=>{
          if(e.connectedNodes().some(n=>n.hasClass("unmatched"))||
            (e.source().data("kind")==="keyword"&&e.target().data("kind")==="keyword"&&!e.data("evidence").some(id=>result.ids.has(id))))e.addClass("unmatched");
        });
      });
    }
    let hovered=null,tooltipTimer;
    function clearHover(){
      if(!hovered)return;
      clearTimeout(tooltipTimer);
      hovered=null;tip.hidden=true;
      graph.elements().removeClass("hoverAway hoverNear hoverFocus");
    }
    graph.on("mouseover","node",e=>{
      const n=e.target;
      if(n.grabbed())return;
      graph.batch(()=>{
        clearHover();
        hovered=n;
        const group=n.closedNeighborhood();
        graph.elements().difference(group).addClass("hoverAway");
        group.addClass("hoverNear");
        n.addClass("hoverFocus");
      });
      tooltipTimer=setTimeout(()=>{
        const pos=n.renderedPosition();
        tip.textContent=n.data("title")||n.data("label");tip.hidden=false;
        tip.style.left=Math.max(0,Math.min(innerWidth-tip.offsetWidth-10,pos.x+24))+"px";
        tip.style.top=Math.max(0,Math.min(innerHeight-tip.offsetHeight-10,pos.y+78))+"px";
      },550);
    });
    graph.on("mouseout","node",e=>{if(hovered===e.target)clearHover()});
    graph.on("grab tap viewport",clearHover);
    box.addEventListener("mouseleave",clearHover);
    window.addEventListener("blur",clearHover);
    graph.on("destroy",()=>{
      clearTimeout(tooltipTimer);
      box.removeEventListener("mouseleave",clearHover);
      window.removeEventListener("blur",clearHover);
    });
    if(resume?.trail&&!analysis){
      for(const {id,scroll} of resume.trail){
        const node=graph.getElementById(id);
        if(node.length)trail.push({id,scroll,open:entry=>show(node,false,entry)});
      }
    }
    if(analysis){
      foot.textContent="完整论文图 · "+papers.length+" 篇 · "+fullCount+" 条关系 · 颜色表示社区，金圈表示桥梁候选"+(view.edges.length<fullCount?" · 画布已限边":"");
      inspect=orbitPanel({resume:resume?.bridge,graph,analysis,side,add,button,labels,readDetail,visit,resetTrail,backButton,leave:leaveAnalysis,locate:jump,fit,
        select:n=>{smooth.stop();selected=n?capture(n):null}});
      bridgeSnapshot=inspect.snapshot;
      if(resume?.trail&&current){
        for(const {id,scroll} of resume.trail){
          const node=graph.getElementById(id);
          if(node.isNode())trail.push({id,scroll,open:entry=>inspect(node,entry)});
        }
        backButton();
        const back=side.querySelector(".detail-back");
        if(back)side.querySelector("h2").after(back);
      }
    }else if(selected&&(!resume||graph.getElementById(selected.id).length))restore();
    else if(resume?.detail&&graph.getElementById(resume.detail).length)show(graph.getElementById(resume.detail));
    else if(result.filtered&&!lens){results();fit()}
    else if(!view.nodes.length)show(null,true);
    if(resume){
      if(resume.tab&&selected)side.querySelector('.detail-tabs [data-tab="'+resume.tab+'"]')?.click();
      if(!analysis&&resume.list){
        const {query,only,focus,active,origin}=resume.list;
        if(origin)relatedList(origin);
        if(!side.querySelector(".paper-search"))showList(papers,"全部文献");
        const input=side.querySelector(".paper-search input");
        side.querySelector(".title-only input").checked=only;
        input.value=query;
        if(only)input.placeholder="输入论文标题片段";
        input.oninput();
        if(active)Array.from(side.querySelectorAll(".result")).find(r=>r.paperID===active&&!r.hidden)?.click();
        if(focus)input.focus();
      }else if(resume.keywordList&&!analysis)show(null,true);
      side.scrollTop=resume.scroll;
      if(retained){
        graph.resize();graph.viewport({zoom:resume.zoom,pan:resume.pan});
      }
    }
    if(dataDirty){
      dataDirty=false;
      workspace.invalidate(collectionChanged);
      collectionChanged=false;
    }
    if(workspace.active())physics.pause(true);
  }
  function related(n){
    relatedList(n.id());
  }
  function relatedList(id){
    if(id.startsWith("t:")){
      const name=labels.get(id);
      showList(papers.filter(p=>p.tags.some(t=>"t:"+t.tag.toLowerCase()===id)),name||id.slice(2),id);
    }else{
      const seed=records.get(id);
      const items=seed&&papers.includes(seed)?starNeighborhood(papers,[seed],options.threshold/100).filter(q=>q!==seed):[];
      showList(items,"关联论文",id);
    }
  }
  function results(){showList(result.hits,"匹配文献")}
  function spotlight(nodes){
    const links=nodes.connectedEdges(),neighbors=links.connectedNodes().difference(nodes);
    cy.elements().difference(nodes.union(neighbors).union(links)).addClass("dim");
    neighbors.addClass("near");
    links.addClass("hot");
    return links.length;
  }
  function showList(items,title,origin=null){
    if(lens&&!lens.highlight){
      items=items.filter(p=>lens.colors.has(paperID(p)));
      if(title==="全部文献")title="所选社区";
    }
    resetTrail();smooth.stop();selected=null;side.hidden=false;side.replaceChildren();side.scrollTop=0;
    cy.elements().removeClass("dim hot located found near");cy.resize();
    button(side,"×",()=>show(null),"close");
    const heading=add(side,"h2",title+" · "+items.length);
    const bar=add(side,"div","","paper-search");
    const input=add(bar,"input");
    input.originKey=origin;
    input.type="search";input.placeholder="标题、作者、年份、期刊、DOI、关键词";
    input.setAttribute("aria-label","搜索论文");
    const allFields=input.placeholder;
    const scope=add(bar,"label","","title-only");
    const titleOnly=add(scope,"input");titleOnly.type="checkbox";
    add(scope,"span","仅标题");
    titleOnly.onchange=()=>{
      input.placeholder=titleOnly.checked?"输入论文标题片段":allFields;
      input.oninput();input.focus();
    };
    const rows=[];
    if(!items.length)add(side,"p","没有匹配文献，请调整关键词或时间范围。");
    const hint=add(side,"p","单击定位 · 双击在 Zotero 中打开");
    function preview(ids,select=false){
      const hits=keyword?cy.nodes().filter(n=>n.data("paperIDs").some(id=>ids.has(id))):
        cy.nodes().filter(n=>ids.has(n.id()));
      let count=0;
      cy.batch(()=>{
        cy.elements().removeClass("dim hot located found near");
        if(!hits.length)return;
        hits.addClass("found");
        if(select)hits.addClass("located");
        count=spotlight(hits);
      });
      if(!hits.length){
        if(ids.size)hint.textContent="没有可见关键词，可切换到论文视图。";
        return;
      }
      if(ids.size===1){
        smooth.stop();cy.center(hits);
        hint.textContent=(count?"直接关联 "+count+" 条":"当前视图暂无可见关联")+" · 双击在 Zotero 中打开";
      }else hint.textContent="已高亮匹配项及直接关联 · 单击聚焦一篇";
    }
    for(const p of items){
      const row=button(side,(p.year?p.year+" · ":"")+p.title,()=>{
        for(const b of side.querySelectorAll(".result"))b.classList.remove("active");
        row.classList.add("active");
        preview(new Set([paperID(p)]),true);
      },"row result");
      const text=[p.title,p.author,...(p.creators||[]),p.year,p.journal,p.doi,...p.tags.map(t=>t.tag),...p.rawTags.map(t=>t.tag)].join(" ").normalize("NFKC").toLowerCase();
      row.paperID=paperID(p);
      rows.push({row,id:paperID(p),text,headingText:p.title.normalize("NFKC").toLowerCase()});
      row.ondblclick=()=>locate(p.libraryID,p.key).catch(e=>hint.textContent=String(e));
    }
    input.oninput=()=>{
      const terms=input.value.normalize("NFKC").toLowerCase().trim().split(/\s+/).filter(Boolean);
      const ids=new Set();
      for(const {row,id,text,headingText} of rows){
        const target=titleOnly.checked?headingText:text;
        const match=terms.every(t=>target.includes(t));
        row.hidden=!match;row.classList.remove("active");
        row.classList.toggle("found",match&&terms.length>0);
        if(match)ids.add(id);
      }
      heading.textContent=title+" · "+(terms.length?ids.size+" / ":"")+items.length;
      hint.textContent=ids.size?"单击定位 · 双击在 Zotero 中打开":"没有匹配论文，请换个搜索词";
      preview(terms.length?ids:new Set());
      side.scrollTop=0;
    };
    input.onkeydown=e=>{
      if(e.isComposing)return;
      if(e.key==="Escape"){input.value="";input.oninput()}
      if(e.key==="Enter")rows.find(r=>!r.row.hidden)?.row.click();
    };
  }
  function paperRows(ids){
    for(const id of ids){
      const p=records.get(id);
      button(side,p.title,()=>locate(p.libraryID,p.key).catch(e=>add(side,"p",String(e))),"row");
    }
  }
  function restore(){
    const direct=cy.getElementById(selected.id);
    if(direct.length&&!(mixed&&direct.isEdge()&&direct.data("relation")!=="membership")){show(direct);return}
    const ids=new Set([...selected.papers,...selected.tags]);
    const nodes=cy.nodes().filter(n=>ids.has(n.id()));
    const edges=cy.edges().filter(e=>ids.has(e.source().id())&&ids.has(e.target().id()));
    const group=nodes.union(edges);
    side.hidden=false;
    button(side,"×",()=>show(null),"close");
    add(side,"h2",selected.label);
    if(!nodes.length)add(side,"p","选中项在此视图中没有对应节点。");
    if(selected.tags.length){add(side,"h3","相关关键词");chips(selected.tags)}
    add(side,"h3","相关论文 · "+selected.papers.length);
    paperRows(selected.papers);
    cy.resize();fit();
    if(nodes.length){
      cy.elements().difference(group).addClass("dim");group.addClass("hot");
    }
  }
  function capture(el){
    const papers=[],tags=[];
    for(const n of (el.isNode()?[el]:el.connectedNodes())){
      if(n.data("kind")==="paper")papers.push(n.id());else tags.push(n.id());
    }
    if(el.isNode()){
      if(tags.length)papers.push(...el.data("paperIDs"));else tags.push(...el.data("tagIDs"));
    }else if(el.data("relation")!=="membership"){
      (keyword||el.data("relation")==="keyword"?papers:tags).push(...el.data("evidence"));
    }
    return {id:el.id(),papers,tags,label:el.isNode()?el.data("label"):
      el.source().data("caption")+" ↔ "+el.target().data("caption")};
  }
  function jump(n){locate(n.data("libraryID"),n.data("key")).catch(e=>add(side,"p",String(e)))}
  function chips(ids){for(const id of ids)add(side,"span",labels.get(id),"chip")}
  function row(n,prefix=""){button(side,prefix+(n.data("title")||n.data("label")),()=>show(n),"row")}
  function paperDetails(el,back){
    const id=el.id(),p=records.get(id);
    const star=button(side,p.starred?"★":"☆",()=>toggleStar(id),"paper-star");
    star.title="切换收藏 · S";
    add(side,"small",el.data("caption"));
    add(side,"h2",p.title);
    add(side,"div",[p.creators?.join("、")||p.author,p.year,p.journal].filter(Boolean).join(" · "),"paper-meta");
    const tabs=add(side,"div","","detail-tabs"),links=add(side,"div","","paper-links");
    const actions=add(side,"div","","paper-actions");
    function select(tab){
      for(const b of tabs.children)b.classList.toggle("on",b.dataset.tab===tab);
      links.hidden=tab!=="links";
      let area=side.querySelector(".paper-reading");
      if(!area&&links.hidden){
        readDetail(el,back,tab);area=side.querySelector(".paper-reading");
        if(area)actions.before(area);
      }
      if(area){area.hidden=!links.hidden;area.dataset.tab=tab}
    }
    for(const [key,text] of [["links","关联"],["abstract","摘要"],["notes","笔记"]]){
      button(tabs,text,()=>select(key)).dataset.tab=key;
    }
    add(links,"h3","关键词 · "+el.data("tagIDs").length);
    for(const key of el.data("tagIDs")){
      const term=cy.getElementById(key);
      button(links,labels.get(key),()=>term.length?show(term):relatedList(key),"chip");
    }
    const edges=el.connectedEdges().filter(e=>!mixed||e.data("relation")==="paper")
      .sort((a,b)=>b.data("weight")-a.data("weight"));
    add(links,"h3","关联论文 · "+edges.length+"　按相似度排序");
    for(const edge of edges){
      const other=edge.source().same(el)?edge.target():edge.source();
      const line=add(links,"div","","similarity");
      const entry=button(line,other.data("title"),()=>show(other),"row");
      const percent=Math.round(edge.data("weight")*100)+"%";
      add(entry,"i").style.width=percent;
      add(entry,"small",edge.data("evidence").map(t=>labels.get(t)).join(" · "));
      const score=button(line,percent,()=>show(edge),"score");
      score.title="查看共同关键词与相似度";
    }
    if(!edges.length)add(links,"p","当前画布没有直接关联的论文。");
    button(actions,"查看所在社区 ↗",()=>workspace.enter(1,id));
    button(actions,"在 Zotero 中定位",()=>jump(el),"primary");
    select("links");
  }
  function show(el,list=false,back=null){
    if(el)visit(el.id(),entry=>show(el,false,entry),back);
    else resetTrail();
    smooth.stop();
    selected=el?.isNode()?capture(el):null;
    tip.hidden=true;side.replaceChildren();side.scrollTop=0;side.hidden=!el&&!list;
    cy.elements().removeClass("dim hot located found near");
    if(!el)cy.resize();
    if(side.hidden)return;
    button(side,"×",()=>show(null),"close");
    if(el)backButton();
    if(!el){
      const emptyMessage=starsOnly?"当前时间范围内没有收藏。点击顶部收藏按钮返回全部论文。":!result.months?"当前分类没有直接收录的文献":"该时间段没有匹配文献，请扩大范围或选择全部时间。";
      if(keyword){
        add(side,"h2",cy.nodes().length?"关键词":!papers.length?emptyMessage:dataFor("keyword").nodes.length?"没有共享关键词，请选择显示全部":"当前分类没有有效标签");
        cy.nodes().sort((a,b)=>b.data("count")-a.data("count")).forEach(n=>row(n,n.data("count")+" 篇 · "));return;
      }
      if(papers.length)showList(papers,"全部文献");else add(side,"h2",emptyMessage);return;
    }
    cy.resize();
    if(el.isNode()){
      spotlight(el);el.addClass("hot");
      const pos=el.position();
      cy.pan({x:cy.width()/2-pos.x*cy.zoom(),y:cy.height()/2-pos.y*cy.zoom()});
      if(el.data("kind")==="keyword"){
        add(side,"small",el.data("count")>1?"共享关键词":"关键词");add(side,"h2",el.data("label"));
        if(keyword){
          add(side,"h3","相关论文 · "+el.data("count"));paperRows(el.data("paperIDs"));
          add(side,"h3","共现关键词");
          el.connectedEdges().sort((a,b)=>b.data("weight")-a.data("weight")).forEach(e=>{
            const other=e.source().same(el)?e.target():e.source();
            button(side,e.data("weight")+" 篇 · "+other.data("label"),()=>show(e),"row");
          });return;
        }
        el.connectedEdges().forEach(e=>{
          const other=e.source().same(el)?e.target():e.source();
          if(other.data("kind")==="paper")row(other);
          else button(side,e.data("weight")+" 篇 · "+other.data("label"),()=>show(e),"row");
        });return;
      }
      paperDetails(el,back);return;
    }else{
      if(keyword||el.data("relation")==="keyword"){
        add(side,"small","共同出现于 "+el.data("weight")+" 篇论文");
        row(el.source());row(el.target());paperRows(el.data("evidence"));return;
      }
      if(!mixed||el.data("relation")==="paper"){
        add(side,"small","标签相似度 · Jaccard");add(side,"h2",(100*el.data("weight")).toFixed(1)+"%");
        add(side,"h3","共同标签 · "+el.data("evidence").length);chips(el.data("evidence"));
      }else add(side,"h3","论文与关键词");
      row(el.source());row(el.target());
    }
  }
  // Preserve the graph before a drill-through. Returning to the observatory
  // restores its previous view, never the underlying papers or user settings.
  function graphState(changed=false){
    const search=side.querySelector(".paper-search input");

    return {
      lens:changed?null:lens,
      tab:side.querySelector(".detail-tabs .on")?.dataset.tab,
      positions:changed?null:new Map(cy.nodes().map(n=>[n.id(),{...n.position()}])),
      zoom:cy.zoom(),pan:{...cy.pan()},scroll:changed?0:side.scrollTop,

      keywordList:keyword&&!side.hidden&&!selected&&!search,
      bridge:analysis&&{...bridgeSnapshot(),id:changed?null:selected?.id},
      list:search&&{origin:changed?null:search.originKey,query:search.value,only:side.querySelector(".title-only input").checked,
        focus:d.activeElement===search,active:side.querySelector(".result.active")?.paperID}
    };
  }
  function saveGraph(){
    return {state:graphState(),mode:keyword?"keyword":mixed?"mixed":"paper",
      selected,all,analysis,returnMode,index,trail:trail.map(({id,scroll})=>({id,scroll})),detail:current?.id};
  }
  function restoreGraph(saved){
    const {state,mode}=saved;
    ++request;
    all=saved.all;returnMode=saved.returnMode;
    state.trail=saved.trail;state.detail=saved.detail;
    selected=saved.selected;
    if(selected&&!records.has(selected.id)&&!labels.has(selected.id))selected=null;
    if(saved.index!==index){
      if(saved.analysis){runBridge(state);return}
      if(state.lens){refreshCommunityView(state);return}
      if(selected&&!dataFor(mode).nodes.some(n=>n.data.id===selected.id))selected=null;
    }
    if(lens!==state.lens||saved.analysis||analysis||state.list||state.keywordList||mode!==(keyword?"keyword":mixed?"mixed":"paper")||saved.index!==index){
      draw(mode,saved.analysis,state);
    }else{
      show(null);selected=saved.selected;
      cy.batch(()=>cy.nodes().forEach(n=>{
        const pos=state.positions.get(n.id());if(pos)n.position(pos);
      }));
      for(const {id,scroll} of saved.trail){
        const node=cy.getElementById(id);
        if(node.length)trail.push({id,scroll,open:entry=>show(node,false,entry)});
      }
      if(selected)restore();
      else if(saved.detail&&cy.getElementById(saved.detail).length)show(cy.getElementById(saved.detail));
      if(state.tab)side.querySelector('.detail-tabs [data-tab="'+state.tab+'"]')?.click();
      side.scrollTop=state.scroll;
      cy.resize();cy.viewport({zoom:state.zoom,pan:state.pan});
    }
  }
  const leaveLens=button(footer,"退出社区视图",()=>draw("paper"),"leave-lens");
  footer.prepend(leaveLens);
  const prefs=orbitCommunityPrefs(actionsAPI,announce);
  orbitTheme(root,add);
  workspace=orbitWorkspace({prefs,notify:announce,saveGraph,restoreGraph,dictionary:()=>({normalized,rules}),toggleStar,root,head,main,add,button,locate,actionsAPI,
    updateColors:data=>{
      cy.batch(()=>cy.nodes(".community,.communityMember").forEach(n=>{
        const color=data.byID.get(n.id())?.community?.color;
        if(color){
          n.data("communityColor",color);
          if(lens?.colors.has(n.id()))lens.colors.set(n.id(),color);
        }
      }));
    },
    filter:()=>advanced.open(),analyze:view=>analytics.get(view),
    snapshot:()=>({items:papers,source:sourcePapers,full:dataFor("paper"),labels,
      selection:selected?.id,range:advanced.description()+(starsOnly?" · 收藏及邻居":""),
      drawn:keyword?0:cy.edges().filter(e=>!mixed||e.data("relation")==="paper").length}),
    openPaper:id=>{
      resetTrail();
      if(keyword||analysis||lens){selected=null;draw("mixed")}
      const n=cy.getElementById(id);if(n.length)show(n);
    },
    openGroups:(groups,highlight)=>{
      selected=null;
      draw("paper",null,{lens:communityView(groups,highlight),scroll:0});
    },
    openBridge:id=>{
      if(!analysis)returnMode=keyword?"keyword":mixed?"mixed":"paper";
      runBridge({bridge:{id,local:true},scroll:0});
    },
    pause:active=>{
      if(active){
        setMenu(false);advanced.close();smooth?.stop();tip.hidden=true;
        if(!settings.hidden)toggle.click();
      }
      physics?.pause(active);
    }
  });
  window.addEventListener("resize",()=>{if(side.hidden&&!workspace.active())fit()});
  window.addEventListener("unload",()=>cy.destroy(),{once:true});
  draw("mixed");
  function rename(value){
    heading.textContent=heading.title=value;
    d.title=value+" · 文献关系图谱";
  }
  function read(){
    const area=side.querySelector(".paper-reading");
    const n=selected&&cy.getElementById(selected.id);
    if(area&&n?.length)reading(n,area);
  }
  function update(value,next,changed){
    rename(value);
    const resume=graphState(changed);
    if(changed){prefs.load();collectionChanged=true}
    sourcePapers.length=raw.length=0;
    records.clear();authors.clear();
    for(const p of next){
      sourcePapers.push(p);raw.push(p.tags);
      records.set(paperID(p),p);authors.set(paperID(p),p.author);
    }
    setTerms(orbitNormalize(raw,rules));
    advanced.refreshTerms(true);
    result=advanced.evaluate();
    papers=result.focus?result.hits:result.scope;
    index=indexPapers(papers);resetData();
    if(changed||selected&&!records.has(selected.id)&&!labels.has(selected.id))selected=null;
    if(selected&&!analysis&&!dataFor(keyword?"keyword":mixed?"mixed":"paper").nodes.some(n=>n.data.id===selected.id))selected=null;
    if(analysis)runBridge(resume);
    else if(resume.lens)refreshCommunityView(resume);
    else draw(keyword?"keyword":mixed?"mixed":"paper",null,resume);
  }
  return {update,rename,read,announce,busy:()=>pending.size||bridgeBtn.disabled||cy.nodes(":grabbed").length||
    !!d.querySelector(".dictionary[open],.advanced:not([hidden]),.keyword-popup:not([hidden])")};
}
// Integrate free springs at a fixed 60 Hz.
function elasticDrag(cy,tip,options={spacing:1,repulsion:1,spring:1,damping:1}){
  const bodies=cy.nodes().map(node=>{
    const {x,y}=node.position();
    return {node,x,y,vx:0,vy:0,r:node.data("size")/2+27,
      mass:Math.sqrt(1+node.degree()*.28)};
  });
  const byID=new Map(bodies.map(b=>[b.node.id(),b]));
  const links=cy.edges().map(e=>{
    const a=byID.get(e.source().id()),b=byID.get(e.target().id());
    return {a,b,length:Math.hypot(a.x-b.x,a.y-b.y),
      stiffness:.054/Math.max(a.mass,b.mass)};
  });
  let held=null,frame=0,last=0,elapsed=0,quiet=0,age=0;
  function step(){
    for(const b of bodies)b.fx=b.fy=0;
    for(const {a,b,length,stiffness} of links){
      const x=b.x-a.x,y=b.y-a.y,d=Math.hypot(x,y)||.001;
      const force=stiffness*options.spring*(d-length*options.spacing)/d;
      const dx=x*force,dy=y*force;
      a.fx+=dx;a.fy+=dy;b.fx-=dx;b.fy-=dy;
    }
    const cells=new Map();
    const radius=options.spacing*(.6+.4*options.repulsion);
    const cellSize=Math.max(48,96*radius);
    for(const a of bodies){
      const col=Math.floor(a.x/cellSize),row=Math.floor(a.y/cellSize);
      for(let i=col-1;i<=col+1;i++)for(let j=row-1;j<=row+1;j++){
        const near=cells.get(i+":"+j);
        if(!near)continue;
        for(const b of near){
          const x=a.x-b.x,y=a.y-b.y,d=Math.hypot(x,y),overlap=Math.max(a.r+b.r-54,(a.r+b.r)*radius)-d;
          if(overlap<=0)continue;
          const f=(.04+.1*options.repulsion)*overlap,dx=d?x*f/d:f,dy=d?y*f/d:0;
          a.fx+=dx;a.fy+=dy;b.fx-=dx;b.fy-=dy;
        }
      }
      const key=col+":"+row;
      if(!cells.has(key))cells.set(key,[]);
      cells.get(key).push(a);
    }
    if(!held)age++;
    const decay=Math.pow(.958,options.damping);
    const damping=Math.max(.4,decay-Math.max(0,age-55/Math.sqrt(options.damping))*.004);
    let speed=0;
    for(const b of bodies){
      if(b===held)continue;
      b.vx=damping*(b.vx+b.fx/b.mass);
      b.vy=damping*(b.vy+b.fy/b.mass);
      const v=Math.hypot(b.vx,b.vy);
      if(v>34){b.vx*=34/v;b.vy*=34/v}
      b.x+=b.vx;b.y+=b.vy;speed=Math.max(speed,v);
    }
    quiet=speed<.065 ? quiet+1 : 0;
  }
  function tick(now){
    frame=0;
    elapsed+=Math.min(64,now-last);last=now;
    if(elapsed>=1000/60){
      while(elapsed>=1000/60){step();elapsed-=1000/60}
      cy.batch(()=>{
        for(const b of bodies)if(b!==held)b.node.position({x:b.x,y:b.y});
      });
    }
    if(quiet<9)frame=requestAnimationFrame(tick);
  }
  function wake(){
    quiet=0;age=0;
    if(!frame){last=performance.now();elapsed=0;frame=requestAnimationFrame(tick)}
  }
  cy.on("drag","node",e=>{
    tip.hidden=true;
    held=byID.get(e.target.id());
    const p=e.target.position();
    // Estimate release velocity independent of pointer event frequency.
    const now=performance.now(),dt=Math.max(5,now-(held.time??now-16));
    const blend=1-Math.exp(-dt/25);
    const gain=16.67/dt;
    held.vx+=blend*((p.x-held.x)*gain-held.vx);
    held.vy+=blend*((p.y-held.y)*gain-held.vy);
    const limit=Math.max(1,Math.hypot(held.vx,held.vy)/20);
    held.vx/=limit;held.vy/=limit;
    held.x=p.x;held.y=p.y;held.time=now;
    wake();
  });
  function release(){
    if(!held)return;
    const momentum=Math.exp(-(performance.now()-held.time)/66);
    held.vx*=momentum;held.vy*=momentum;held.time=undefined;
    held=null;wake();
  }
  cy.on("free","node",release);
  window.addEventListener("blur",release);
  const hub=bodies.reduce((a,b)=>!a||b.mass>a.mass?b:a,null);
  function pulse(){
    if(!hub||held)return;
    hub.vx=10;hub.vy=-5;wake();
  }
  function update(key,previous){
    if(!bodies.length)return;
    if(key==="spacing"){
      const scale=options.spacing/previous;
      const x=bodies.reduce((sum,b)=>sum+b.x,0)/bodies.length;
      const y=bodies.reduce((sum,b)=>sum+b.y,0)/bodies.length;
      cy.batch(()=>{
        for(const b of bodies){
          b.x=x+(b.x-x)*scale;b.y=y+(b.y-y)*scale;
          b.node.position({x:b.x,y:b.y});
        }
      });
    }else if(key==="repulsion"){
      // A change in charge also spreads sparse neighborhoods beyond contact.
      const ratio=Math.pow((1+options.repulsion)/(1+previous),.25);
      for(const link of links)link.length*=ratio;
    }else if(!frame)pulse();
    wake();
  }
  cy.on("destroy",()=>{
    cancelAnimationFrame(frame);
    window.removeEventListener("blur",release);
  });
  function pause(active){
    if(active){cancelAnimationFrame(frame);frame=0}
  }
  return {update,pulse,pause};
}

// Disable native mouse panning only during a left drag. Cytoscape also
// checks this flag for wheel zoom, so leave it enabled between gestures.
function bindPan(graph,box,context){
  let drag=null,left=false;
  function stop(){
    drag=null;box.style.cursor="";
    if(left&&!graph.destroyed())graph.userPanningEnabled(true);
    left=false;
  }
  function down(e){
    if(e.button===0&&!drag){
      left=true;graph.userPanningEnabled(false);return;
    }
    if(e.button!==2||left)return;
    e.preventDefault();e.stopImmediatePropagation();
    drag={x:e.clientX,y:e.clientY,pan:{...graph.pan()}};
    box.style.cursor="grabbing";
  }
  function move(e){
    if(left&&!(e.buttons&1))stop();
    if(!drag)return;
    if(!(e.buttons&2)){stop();return}
    e.preventDefault();e.stopImmediatePropagation();
    if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;
    drag.moved=true;
    graph.pan({x:drag.pan.x+e.clientX-drag.x,y:drag.pan.y+e.clientY-drag.y});
  }
  function up(e){
    if(drag&&e.button===2){
      e.stopImmediatePropagation();
      const click=!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4;
      stop();
      if(click){
        const r=box.getBoundingClientRect();
        let nearest=null,best=Infinity;
        graph.nodes().forEach(n=>{
          const pos=n.renderedPosition(),dist=Math.hypot(e.clientX-r.left-pos.x,e.clientY-r.top-pos.y);
          if(dist<=Math.max(6,n.renderedWidth()/2)&&dist<best){nearest=n;best=dist}
        });
        if(nearest)context(nearest,e.clientX,e.clientY);
      }
    }
    if(left&&e.button===0)stop();
  }
  const menu=e=>e.preventDefault();
  const events=[[box,"mousedown",down],[box,"contextmenu",menu],[window,"mousemove",move],
    [window,"mouseup",up],[window,"blur",stop]];
  for(const [target,type,fn] of events)target.addEventListener(type,fn,true);
  graph.on("destroy",()=>{
    stop();
    for(const [target,type,fn] of events)target.removeEventListener(type,fn,true);
  });
}

// Integrate in log space so zooming in and out feels symmetric.
function bindSmoothZoom(graph,box){
  let frame=0,target,anchor,last;
  function stop(){
    if(frame)cancelAnimationFrame(frame);
    frame=0;
  }
  function tick(now){
    const dt=Math.min(40,Math.max(1,now-last));
    last=now;
    const remaining=Math.log(target/graph.zoom())*Math.exp(-dt/65);
    const done=Math.abs(remaining)<.001;
    graph.zoom({level:done?target:target*Math.exp(-remaining),renderedPosition:anchor});
    frame=done?0:requestAnimationFrame(tick);
  }
  function by(factor,point){
    const current=graph.zoom();
    // Reverse immediately instead of finishing queued travel.
    const base=frame&&(target-current)*(factor-1)>0?target:current;
    target=Math.max(graph.minZoom(),Math.min(graph.maxZoom(),base*factor));
    anchor=point;
    if(!frame){last=performance.now();frame=requestAnimationFrame(tick)}
  }
  function wheel(e){
    e.preventDefault();e.stopImmediatePropagation();
    if(e.buttons||!e.deltaY)return;
    const rect=box.getBoundingClientRect();
    const unit=e.deltaMode===1?30:e.deltaMode===2?120:1;
    const delta=Math.max(-140,Math.min(140,e.deltaY*unit));
    by(Math.exp(-delta*.00165),{x:e.clientX-rect.left,y:e.clientY-rect.top});
  }
  box.addEventListener("wheel",wheel,{capture:true,passive:false});
  box.addEventListener("mousedown",stop,true);
  window.addEventListener("blur",stop);
  graph.on("destroy",()=>{
    stop();
    box.removeEventListener("wheel",wheel,true);
    box.removeEventListener("mousedown",stop,true);
    window.removeEventListener("blur",stop);
  });
  return {by,stop};
}
