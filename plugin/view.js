// Seed local hubs first, then relax using radial repulsion and weighted links.
function arrange(view,width,height){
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
function renderGraph(name,papers,locate,saved="{}",persist=()=>{}){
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
    .view-toggle::after{content:"▾";margin-left:10px;color:#90d7cc}
    .view-toggle[aria-expanded="true"]::after{content:"▴"}
    .view-menu{position:fixed;z-index:30;width:178px;padding:6px;background:#2c3038;border:1px solid #484e59;border-radius:10px;box-shadow:0 9px 24px #0006}
    .view-menu button{width:100%;text-align:left;padding:8px 12px;background:transparent}
    .view-menu button:hover{background:#404651}
    .view-menu button.active{background:#275851;color:#baf4ea}
    .view-menu button.active::after{content:"✓";float:right}
    .view-menu button:last-child{margin-top:5px;border-top:1px solid #484e59;color:#a9c7ea}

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
  const head=add(root,"header");
  add(head,"strong",name);
  const stats=add(head,"small");
  const main=add(root,"main"),box=add(main,"section"),side=add(main,"aside"),foot=add(root,"footer"),tip=add(root,"div","","tip");
  tip.hidden=true;
  const index=indexPapers(papers),authors=new Map(papers.map(p=>["p:"+p.libraryID+":"+p.key,p.author]));
  const labels=new Map();
  for(const p of papers)for(const t of p.tags){
    const label=t.tag.trim(),key="t:"+label.toLowerCase();
    if(!labels.has(key))labels.set(key,label);
  }
  let cy,mixed=false,keyword=false,selected=null,all=false;
  const records=new Map(papers.map(p=>["p:"+p.libraryID+":"+p.key,p]));
  const cached=new Map();
  function dataFor(mode){
    if(!cached.has(mode))cached.set(mode,index(mode));
    return cached.get(mode);
  }
  function button(parent,label,fn,cls=""){const b=add(parent,"button",label,cls);b.onclick=fn;return b}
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
  const listBtn=button(head,"文献列表",()=>show(null,side.hidden));
  let physics;
  const settings=add(root,"div","","settings");
  settings.hidden=true;
  const toggle=button(head,"图谱设置",()=>{
    settings.hidden=!settings.hidden;
    toggle.classList.toggle("active",!settings.hidden);
  });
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
    if(mixed)draw("mixed");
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
    draw(keyword?"keyword":mixed?"mixed":"paper");
  });
  window.addEventListener("keydown",e=>{if(e.key==="Escape"&&!settings.hidden)toggle.click()});
  let smooth;
  function fit(){smooth?.stop();cy.resize();cy.fit(undefined,34)}
  function draw(mode){
    if(!menu.hidden){setMenu(false);trigger.focus()}
    trigger.textContent=mode==="paper"?"论文":mode==="mixed"?"论文 + 关键词":"关键词";
    mixed=mode==="mixed";keyword=mode==="keyword";
    cy?.destroy();tip.hidden=true;side.hidden=true;side.replaceChildren();
    paperBtn.classList.toggle("active",mode==="paper");mixBtn.classList.toggle("active",mixed);
    keyBtn.classList.toggle("active",keyword);
    filter.hidden=mode==="paper";filter.textContent=all?"仅看共享":"显示全部";
    listBtn.textContent=keyword?"关键词列表":"文献列表";
    const view={...dataFor(mode)};
    const total=view.nodes.length-(mixed?papers.length:0);
    if((mixed||keyword)&&!all){
      view.nodes=view.nodes.filter(n=>n.data.kind==="paper"||n.data.count>1||selected?.tags.includes(n.data.id));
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
    stats.textContent=keyword||mixed?count+"/"+total+" 个关键词":papers.length+" 篇 · "+view.edges.length+" 条关联";
    foot.textContent=(keyword?"连线越粗，共现论文越多 · 点击连线查看论文":mixed?"青色为关键词 · 浅灰色为论文":"点击连线查看共同标签")+
      ((mixed||keyword)&&!all?"　·　仅显示共享词及选中项":"")+"　 /　右键平移 · 左键拖节点　·　滚轮缩放";
    if(mixed)foot.textContent="悬停或点击节点高亮　紫色 · 论文相似度 ≥ "+options.threshold+"%　 蓝色 · 标签归属　 青绿 · 关键词共现　｜　"+view.edges.length+" 条连线"+(reduced?"（密集关系仅显示各节点前 6 条的并集）":"");
    if(view.edges.length<fullCount)foot.textContent="密集图 · 各节点前 6 条强关联的并集，显示 "+view.edges.length+" / "+fullCount+" 条 · 建议缩小分类";
    for(const {data:n} of view.nodes){
      const title=n.kind==="keyword"?n.label:[authors.get(n.id),n.year].filter(Boolean).join(", ")||n.title;
      n.caption=title.length>20?title.slice(0,19)+"…":title;
    }
    arrange(view,Math.max(840,box.clientWidth),Math.max(560,box.clientHeight));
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
        {selector:".dim",style:{opacity:.12}},
        {selector:"node.hot",style:{"background-color":"#e4a4b9",color:"#fff","z-index":5}},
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
    physics=elasticDrag(cy,tip,options);
    if(options.spacing!==1)physics.update("spacing",1);
    if(options.repulsion!==1)physics.update("repulsion",1);
    cy.on("tap",e=>show(e.target===cy?null:e.target));
    cy.on("dbltap","node",e=>{if(e.target.data("kind")==="paper")jump(e.target)});
    const graph=cy;
    smooth=bindSmoothZoom(graph,box);
    bindPan(graph,box);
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
    if(selected)restore();
    else if(!view.nodes.length)show(null,true);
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
  function row(n,prefix=""){button(side,prefix+(n.data("title")||n.data("label")),()=>{show(n);cy.center(n)},"row")}
  function show(el,list=false){
    smooth.stop();
    selected=el?.isNode()?capture(el):null;
    tip.hidden=true;side.replaceChildren();side.hidden=!el&&!list;
    cy.elements().removeClass("dim hot");
    if(!el)cy.resize();
    if(side.hidden)return;
    button(side,"×",()=>show(null),"close");
    if(!el){
      if(keyword){
        add(side,"h2",cy.nodes().length?"关键词":!papers.length?"当前分类没有直接收录的文献":dataFor("keyword").nodes.length?"没有共享关键词，请选择显示全部":"当前分类没有有效标签");
        cy.nodes().sort((a,b)=>b.data("count")-a.data("count")).forEach(n=>row(n,n.data("count")+" 篇 · "));return;
      }
      add(side,"h2",papers.length?"全部文献":"当前分类没有直接收录的文献");
      cy.nodes('[kind="paper"]').forEach(n=>row(n,n.data("caption")+" · "));return;
    }
    cy.resize();
    if(el.isNode()){
      cy.elements().difference(el.closedNeighborhood()).addClass("dim");el.addClass("hot");
      cy.center(el);
      el.connectedEdges().addClass("hot");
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
      add(side,"small",el.data("caption"));add(side,"h2",el.data("title"));
      button(side,"在 Zotero 中定位",()=>jump(el),"primary");
      add(side,"h3","标签 · "+el.data("tagIDs").length);chips(el.data("tagIDs"));
      add(side,"h3",(mixed?"直接关联":"关联文献")+" · "+el.degree());
      el.connectedEdges().sort((a,b)=>b.data("weight")-a.data("weight")).forEach(e=>{
        const other=e.source().same(el)?e.target():e.source();
        if(other.data("kind")==="keyword")row(other);
        else button(side,Math.round(100*e.data("weight"))+"% · "+other.data("title"),()=>show(e),"row");
      });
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
  window.addEventListener("resize",()=>{if(side.hidden)fit()});
  window.addEventListener("unload",()=>cy.destroy(),{once:true});
  draw("mixed");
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
  return {update,pulse};
}

// Disable native mouse panning only during a left drag. Cytoscape also
// checks this flag for wheel zoom, so leave it enabled between gestures.
function bindPan(graph,box){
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
    graph.pan({x:drag.pan.x+e.clientX-drag.x,y:drag.pan.y+e.clientY-drag.y});
  }
  function up(e){
    if(drag&&e.button===2){e.stopImmediatePropagation();stop()}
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
