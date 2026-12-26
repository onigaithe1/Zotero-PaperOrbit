// A community number is only meaningful within one partition. Use actual
// paper IDs for session selections so a renumbered group never inherits a mask.
function orbitCommunityKey(group){
  return JSON.stringify(group.members.slice().sort());
}

function orbitCommunityPrefs(api,notify){
  let prefs;
  function load(){
    try{prefs=JSON.parse(api.readCommunityPrefs?.()||"{}")}
    catch{prefs=null}
    if(!prefs||typeof prefs!=="object"||Array.isArray(prefs))prefs={};
    prefs.styles=Array.isArray(prefs.styles)?prefs.styles.filter(s=>s&&Array.isArray(s.members)&&
      s.members.length&&s.members.every(id=>typeof id==="string")&&typeof s.name==="string"&&
      typeof s.color==="string"&&(!s.color||/^#[0-9a-f]{6}$/i.test(s.color))):[];
    if(!Number.isSafeInteger(prefs.threshold)||prefs.threshold<0)prefs.threshold=0;
  }
  function save(change){
    const next={...prefs,...change};
    try{
      api.saveCommunityPrefs?.(JSON.stringify(next));
      prefs=next;
      return true;
    }catch(e){notify("社区设置未保存 · "+e.message);return false}
  }
  load();
  return {load,save,get current(){return prefs}};
}

function orbitCommunityScope(groups,relations,excluded,threshold){
  const eligible=groups.filter(c=>c.members.length>threshold);
  const visible=eligible.filter(c=>!excluded.has(c.signature));
  const outside=new Map(visible.map(c=>[c,0]));
  let papers=0,edges=0;
  for(const c of visible)papers+=c.members.length;
  const links=[];
  for(const pair of relations.pairs.values()){
    const {a,b,edges:list}=pair;
    if(!outside.has(a)||!outside.has(b))continue;
    links.push(pair);
    edges+=list.length;
    for(const c of [a,b])outside.set(c,outside.get(c)+list.length);
  }
  return {eligible,visible,outside,links,papers,edges};
}

function orbitCommunityCode(c){return "C"+String(c.number).padStart(2,"0")}

function orbitMatrixValue(mode,pair){
  const count=pair?.edges.length||0;
  if(mode==="density")return count?count/(pair.a.members.length*pair.b.members.length):0;
  if(mode==="mean"){
    if(!count)return null;
    return pair.edges.reduce((sum,e)=>sum+e.weight,0)/count;
  }
  return count;
}

function orbitMemberStats(row,paper){
  const links=row.neighbors.get(row.community)||[];
  return {
    id:row.node.id,inside:links.length,strength:links.reduce((sum,e)=>sum+e.weight,0),
    bc:row.bc,cross:row.cross,year:Number(paper.year)||0,starred:!!paper.starred,
    unread:(paper.rawTags||paper.tags).some(t=>t.tag.trim().toLowerCase()==="/unread")
  };
}

function orbitSortMembers(members,order){
  return members.slice().sort((a,b)=>{
    if(order==="old"||order==="new"){
      if(!a.year||!b.year)return Number(!a.year)-Number(!b.year);
      return order==="old"?a.year-b.year:b.year-a.year;
    }
    return b[order]-a[order]||b.inside-a.inside||b.strength-a.strength;
  });
}

function orbitMemberLabel(m,order){
  switch(order){
    case "strength":return "内部强度 "+m.strength.toFixed(3);
    case "bc":return "介数 "+m.bc.toFixed(2);
    case "cross":return "跨组 "+m.cross+" 条";
    case "old":case "new":return m.year||"年份未知";
    case "starred":return m.starred?"★ 已收藏":"未收藏";
    case "unread":return m.unread?"未读":"无未读标签";
    default:return "组内 "+m.inside+" 条";
  }
}

// Use Jaccard overlap of paper identities, not display numbers. Require a
// strong mutual match before reapplying a style after a split or merge.
function orbitStyleMatches(groups,styles){
  const owners=new Map();
  for(const c of groups)for(const id of c.members)owners.set(id,c);
  const choices=new Map(),bestForStyle=new Map();
  function consider(map,key,match){
    const prior=map.get(key);
    if(!prior||match.overlap>prior.overlap)map.set(key,match);
    else if(match.overlap===prior.overlap)prior.ambiguous=true;
  }
  for(const style of styles){
    const common=new Map();
    for(const id of new Set(style.members)){
      const c=owners.get(id);
      if(c)common.set(c,(common.get(c)||0)+1);
    }
    for(const [c,n] of common){
      const overlap=n/(c.members.length+style.members.length-n);
      const match={style,overlap,shared:n};
      consider(choices,c,match);
      consider(bestForStyle,style,match);
    }
  }
  for(const match of choices.values()){
    match.apply=match.overlap>=.8&&!match.ambiguous&&bestForStyle.get(match.style)===match;
  }
  return choices;
}

function orbitDecorate(data,labels,prefs){
  orbitCommunityNames(data,labels);
  const matches=orbitStyleMatches(data.communities,prefs.current.styles);
  for(const c of data.communities){
    c.signature=orbitCommunityKey(c);
    c.baseColor=c.color;
    c.keywords=[...c.tags].sort((a,b)=>b[1]-a[1]).map(([t])=>labels.get(t)||t.slice(2));
    c.baseName=c.keywords.slice(0,2).join(" / ")||"未命名社区";
    c.match=matches.get(c);
    const style=c.match?.apply?c.match.style:null;
    c.name=style?.name||c.baseName;
    c.color=style?.color||c.baseColor;
    c.title="社区 "+c.number+" · "+c.name;
  }
}

function orbitStyleEditor({detail,c,add,button,prefs,changeStyle}){
  const match=c.match;
  const style=match?.apply?match.style:null;
  function commit(next){
    const updated=prefs.current.styles.filter(s=>s!==style);
    if(next)updated.push({...next,members:[...c.members].sort()});
    if(prefs.save({styles:updated}))changeStyle();
  }
  if(match&&!match.apply){
    const review=add(detail,"div","","community-reason");
    add(review,"p","社区成员已变化。与历史设置「"+(match.style.name||"自定义颜色")+"」重合 "+match.shared+" 篇（"+Math.round(match.overlap*100)+"%），请确认是否沿用。");
    button(review,"沿用到当前社区",()=>commit(match.style),"primary confirm-style");
    button(review,"暂不沿用",()=>review.remove());
  }
  const editor=add(detail,"details","","style-editor");
  add(editor,"summary","名称与颜色");
  const label=add(editor,"label","社区名称");
  const name=add(label,"input","","community-name");
  name.type="text";name.maxLength=48;name.value=style?.name||"";name.placeholder=c.baseName;
  const row=add(editor,"div","","community-bar");
  const swatch=add(row,"input","","community-color");
  swatch.type="color";swatch.setAttribute("aria-label","选择社区颜色");
  swatch.value=c.color.startsWith("#")?c.color:"#64d8cb";
  const hex=add(row,"input","","community-hex");
  hex.type="text";hex.maxLength=7;hex.value=style?.color||"";
  hex.placeholder=c.baseColor;hex.setAttribute("aria-label","自定义十六进制颜色");
  swatch.oninput=()=>{hex.value=swatch.value};
  hex.oninput=()=>{if(/^#[0-9a-f]{6}$/i.test(hex.value))swatch.value=hex.value};
  const warning=add(editor,"small");
  const apply=button(row,"保存",()=>{
    const color=hex.value.trim();
    if(color&&!/^#[0-9a-f]{6}$/i.test(color)){
      warning.textContent="请输入 # 加六位十六进制颜色值。";hex.focus();return;
    }
    const title=name.value.trim();
    commit(title||color?{name:title,color}:null);
  },"primary save-style");
  for(const field of [name,hex])field.onkeydown=e=>{
    if(e.key==="Enter"&&!e.isComposing){e.preventDefault();apply.click()}
  };
  button(row,"恢复默认",()=>commit(null),"reset-style");
}

function orbitCommunityPage({changeStyle,records,explore,content,data,full,labels,selection,add,button,card,paper,rank,state,prefs,notify}){
  const groups=data.communities;
  const code=orbitCommunityCode;
  const title=c=>code(c)+" · "+c.name;
  const relations=orbitPairs(data,full);
  const {counts,get}=relations;
  const ranks=new Map(data.ranked.map((r,i)=>[r.node.id,i+1]));
  const catalog=new Map();
  for(const c of groups)catalog.set(c.signature,c);
  const largest=groups.reduce((m,c)=>Math.max(m,c.members.length),0);
  const excluded=state.excluded??=new Set();
  const stats=add(content,"div","","community-stats");
  const values=["全部社区","展示社区","展示论文","跨社区关联"].map(name=>{
    const box=add(stats,"div");
    add(box,"span",name);
    return add(box,"strong");
  });
  stats.setAttribute("aria-live","polite");
  const isolated=add(stats,"small",data.isolates+" 篇孤立论文");
  isolated.title="未与其他论文建立联系，不计入社区规模";
  if(!groups.length){
    values.forEach(v=>v.textContent="0");
    card(content,"没有可划分的社区。请放宽高级筛选或补充论文标签。");
    return;
  }
  let selected=catalog.get(state.member)||data.byID.get(selection)?.community||groups[0];
  if(state.member&&!catalog.has(state.member))notify("社区成员已变化，已重新定位。");
  const previousCount=excluded.size;
  for(const key of excluded)if(!catalog.has(key))excluded.delete(key);
  if(excluded.size!==previousCount)notify("社区划分已更新，已清除成员不匹配的排除项。");
  let threshold=Math.min(largest,prefs.current.threshold);
  let scope;
  const controls=add(content,"div","","dash-card community-controls");
  const bar=add(controls,"div","","community-bar");
  const field=add(bar,"label","社区规模 > ");
  function input(parent,type,label,cls){
    const el=add(parent,"input","",cls);
    el.type=type;el.setAttribute("aria-label",label);
    return el;
  }
  const number=input(field,"number","社区规模阈值（篇）","community-number");
  add(field,"span"," 篇");
  const range=input(bar,"range","调节社区规模阈值","community-slider");
  range.title="社区规模阈值 · 0 至 "+largest+" 篇";
  for(const el of [number,range]){
    el.min="0";el.max=String(largest);el.step="1";
    el.oninput=()=>{
      if(el.value!=="")setLimit(el.valueAsNumber);
    };
    el.onchange=()=>{
      if(!el.value)setLimit(0);
      else if(el.valueAsNumber!==threshold)setLimit(el.valueAsNumber);
    };
  }
  const toggle=button(bar,"社区筛选",()=>expand(filters.hidden),"community-toggle");
  button(bar,"恢复默认",reset,"community-reset");
  const compare=button(bar,"在星图中查看所选社区 ↗",()=>explore(scope.visible,false),"primary explore-selected");
  const chips=add(controls,"div","","community-chips");
  const filters=add(controls,"div","","community-filters");
  const note=add(filters,"p");
  const search=input(filters,"search","搜索社区名称、编号、关键词","community-search");
  search.placeholder="搜索社区名称、编号、关键词…";
  search.value=state.query||"";
  search.oninput=()=>{state.query=search.value;listGroups()};
  const actions=add(filters,"div","","community-bar");
  for(const cmd of ["全选","清空","反选"]){
    const b=button(actions,cmd,()=>{
      for(const c of scope.eligible)choose(c,cmd==="全选"||cmd==="反选"&&excluded.has(c.signature));
      update();
    });
    b.title="对所有超过阈值的社区"+cmd;
  }
  const tally=add(actions,"small");
  const options=add(filters,"div","","community-options");
  const below=add(filters,"details","","community-below");
  const summary=add(below,"summary");
  const hiddenGroups=add(below,"div","","community-options");
  below.open=!!state.below;
  below.ontoggle=()=>{state.below=below.open};
  function expand(on){
    state.open=on;
    filters.hidden=!on;chips.hidden=on;
    toggle.setAttribute("aria-expanded",String(on));
    toggle.textContent="社区筛选 "+(on?"▴":"▾");
  }
  expand(!!state.open);
  function setLimit(value){
    if(!Number.isFinite(value))return;
    const next=Math.min(largest,Math.max(0,Math.trunc(value)));
    if(next!==prefs.current.threshold)prefs.save({threshold:next});
    threshold=next;
    update();
  }
  function reset(){
    excluded.clear();
    state.query=search.value="";
    setLimit(0);
  }
  function choose(c,on){
    if(on)excluded.delete(c.signature);else excluded.add(c.signature);
  }
  function reveal(c,solo=false){
    if(solo)for(const other of groups)choose(other,other===c);
    choose(c,true);
    if(c.members.length<=threshold)setLimit(c.members.length-1);
    else update();
  }
  function listGroups(){
    options.replaceChildren();hiddenGroups.replaceChildren();
    const query=search.value.trim().toLowerCase();
    for(const c of groups){
      if(query&&![code(c),c.title,...c.keywords].some(t=>t?.toLowerCase().includes(query)))continue;
      const allowed=c.members.length>threshold;
      const row=add(allowed?options:hiddenGroups,"div","","community-choice");
      const label=add(row,"label");
      const check=input(label,"checkbox",title(c),"community-check");
      check.checked=!excluded.has(c.signature);check.disabled=!allowed;
      check.onchange=()=>{choose(c,check.checked);update()};
      add(label,"b",code(c)).style.color=c.color;
      const text=add(label,"span",c.name);text.title=c.keywords.join(" · ");
      add(row,"small",c.members.length+" 篇");
      if(allowed)button(row,"仅选",()=>reveal(c,true),"solo");
      else button(row,"成员",()=>members(c),"solo");
    }
    if(!options.childElementCount)add(options,"p",scope.eligible.length?"没有匹配的社区":"没有超过阈值的社区");
    below.hidden=!hiddenGroups.childElementCount;
    summary.textContent="未超过阈值的社区 · "+hiddenGroups.childElementCount;
  }
  const grid=add(content,"div","","dash-grid analysis-grid community-grid");
  const left=add(grid,"div","","network-left");
  const network=card(left,"社区关系网络");
  const chart=add(network,"div","","community-chart");
  const matrix=card(left,"跨社区关联");
  function selectControl(parent,cls,label,options,initial,change){
    const select=add(parent,"select","",cls);
    select.setAttribute("aria-label",label);
    for(const [value,name] of Object.entries(options))add(select,"option",name).value=value;
    select.value=initial;
    select.onchange=()=>change(select.value);
    return select;
  }
  state.mode??="count";
  const mode=selectControl(matrix.querySelector("h3"),"matrix-mode","矩阵统计模式",
    {count:"论文对数",density:"连接密度",mean:"平均相似度"},state.mode,value=>{
      state.mode=value;
      tableWrap.replaceChildren();
      drawMatrix();
    });
  const tableWrap=add(matrix,"div","","network-scroll");
  const info=add(grid,"div","","dash-card network-info");
  const infoHead=add(info,"div","","community-bar");
  add(infoHead,"h3","社区成员");
  const directory=add(infoHead,"select","","community-directory");
  directory.setAttribute("aria-label","全部社区");
  for(const c of groups){
    const entry=add(directory,"option",title(c)+" · "+c.members.length+" 篇");
    entry.value=String(c.number);
  }
  directory.onchange=()=>members(groups[directory.selectedIndex]);
  const detail=add(info,"div","","community-detail");
  let diagram;
  function update(){
    range.value=number.value=String(threshold);
    const previous=scope;
    scope=orbitCommunityScope(groups,relations,excluded,threshold);
    const {visible,eligible,papers,edges}=scope;
    compare.disabled=!visible.length;
    mode.disabled=visible.length<2;
    [groups.length,visible.length,papers,edges].forEach((n,i)=>values[i].textContent=n);
    note.textContent="仅展示论文数量大于 "+threshold+" 篇的社区 · 符合条件 "+eligible.length+" / "+groups.length+" 个";
    tally.textContent="已选择 "+visible.length+" / "+eligible.length;
    const unchanged=previous&&visible.length===previous.visible.length&&visible.every((c,i)=>previous.visible[i]===c);
    chips.replaceChildren();
    for(const c of visible){
      const b=button(chips,code(c)+"  ×",()=>{choose(c,false);update()},"community-chip");
      b.title="移除 "+title(c);b.setAttribute("aria-label",b.title);b.style.color=c.color;
    }
    button(chips,"＋",()=>{expand(true);search.focus()},"add-community").title="选择社区";
    listGroups();
    if(!unchanged||!visible.length){
      diagram?.destroy();
      chart.replaceChildren();tableWrap.replaceChildren();
      if(!visible.length){
        add(chart,"p",eligible.length?"已清空展示选择，仍可从全部社区查看成员。":"没有社区超过 "+threshold+" 篇。请降低阈值。");
        button(chart,"恢复默认",reset,"primary");
        add(tableWrap,"p","暂无可比较的社区。");
        diagram=null;
      }else{
        diagram=orbitDiagram({chart,scope,add,button,members,show,explore,state});
        drawMatrix();
      }
    }
    if(unchanged&&scope.outside.has(selected))return;
    const [a,b]=state.pair?.map(k=>catalog.get(k))||[];
    if(a&&b&&scope.outside.has(a)&&scope.outside.has(b)&&get(a,b))show(a,b,state.loaded);
    else{
      if(state.pair)notify("原社区对不在展示范围内，已返回成员列表。");
      members(selected,false);
    }
  }
  function drawMatrix(){
    const {visible}=scope;
    if(visible.length===1){add(tableWrap,"p","仅展示一个社区，当前没有可比较的社区对。");return}
    const values=new Map();
    let peak=0;
    for(const pair of scope.links){
      const v=orbitMatrixValue(state.mode,pair);
      peak=Math.max(peak,v);
      values.set(pair.edges,v);
    }
    const text=value=>state.mode==="count"?String(value):value>0&&value<.0005?"<0.1%":(100*value).toFixed(1)+"%";
    const table=add(tableWrap,"table","","orbit-matrix");
    const header=add(table,"tr");add(header,"th","社区");
    for(const c of visible){
      const th=add(header,"th",code(c));th.style.color=c.color;th.title=title(c);
    }
    for(const a of visible){
      const row=add(table,"tr");
      const label=button(add(row,"th"),code(a),()=>members(a));
      label.title=title(a);label.style.color=a.color;
      for(const b of visible){
        const td=add(row,"td"),edges=get(a,b);
        if(!edges){td.textContent=a===b||state.mode==="mean"?"—":text(0);continue}
        const value=values.get(edges);
        const cell=button(td,text(value),()=>show(a,b),"orbit-cell");
        cell.title=title(a)+" ↔ "+title(b)+" · "+mode.selectedOptions[0].textContent+" "+text(value);
        if(state.pair?.[0]===a.signature&&state.pair[1]===b.signature)cell.classList.add("chosen");
        cell.dataset.pair=a.number+"-"+b.number;
        cell.setAttribute("aria-label",cell.title+" · "+edges.length+" 对");
        cell.style.background="rgba(70,204,180,"+(.08+.42*Math.sqrt(value/peak))+")";
      }
    }
  }
  function focus(a,b,scroll=true){
    selected=a;state.member=a.signature;state.pair=b?[a.signature,b.signature]:null;
    directory.value=String(a.number);
    state.context=b?code(a)+" ↔ "+code(b):code(a);
    infoHead.querySelector("h3").textContent=b?"论文对证据":"社区成员";
    diagram?.select(a,b);
    tableWrap.querySelector(".chosen")?.classList.remove("chosen");
    if(b)tableWrap.querySelector('[data-pair="'+a.number+'-'+b.number+'"]')?.classList.add("chosen");
    detail.replaceChildren();info.scrollTop=0;
    if(scroll&&grid.ownerDocument.defaultView.innerWidth<=1020)info.scrollIntoView({block:"nearest"});
  }
  function entry(parent,id,metric){
    const line=add(parent,"div","","orbit-entry");
    const b=button(line,data.byID.get(id).node.title,()=>paper(id),"row");
    if(metric!=null)add(b,"small",String(metric));
    if(ranks.has(id)){
      const link=button(line,"桥梁榜 #"+ranks.get(id),()=>rank(id),"orbit-rank");
      link.dataset.key=id;
    }
  }
  function members(c,scroll=true){
    focus(c,null,scroll);
    add(detail,"h3",title(c)).style.color=c.color;
    orbitStyleEditor({detail,c,add,button,prefs,changeStyle});
    if(!scope.outside.has(c)){
      const sizeHidden=c.members.length<=threshold;
      const why=add(detail,"div","","community-reason");
      add(why,"p",sizeHidden?"该社区包含 "+c.members.length+" 篇论文，当前规模阈值为 "+threshold+"，未在关系网络中展示。":"该社区已手动排除，未在关系网络中展示。");
      button(why,sizeHidden?"调整阈值并显示":"加入展示",()=>reveal(c),"primary");
    }
    const {inside,outside}=counts.get(c);
    const summary=add(detail,"div","","member-summary");
    for(const [text,count] of [["论文",c.members.length],["内部关联",inside],["全部外联",outside],["可见外联",scope.outside.get(c)||0]]){
      const metric=add(summary,"div");
      add(metric,"small",text);
      add(metric,"b",count);
    }
    summary.title="全部外联为连接其他社区的论文对数，可见外联仅统计当前网络中展示的关联。";
    add(detail,"small",c.keywords.slice(0,4).join(" · "));
    const metrics=c.members.map(key=>orbitMemberStats(data.byID.get(key),records.get(key)));
    const representative=metrics.reduce((best,m)=>m.bc>best.bc?m:best);
    const tools=add(detail,"div","","community-bar member-tools");
    button(tools,"查看代表论文",()=>paper(representative.id),"primary representative").title="组内全图介数最高的论文";
    button(tools,"高亮整个社区",()=>explore([c],true),"highlight-community");
    button(tools,"仅看此社区",()=>explore([c],false),"only-community");
    const sorter=add(detail,"label","成员排序","community-bar member-sort");
    const list=add(detail,"div","","community-members");
    state.order??="inside";
    const order=selectControl(sorter,"member-order","成员排序",{
      inside:"内部关联数",strength:"内部关联强度",bc:"全图介数中心性",cross:"跨社区关联数",
      new:"发表年份 · 从新到旧",old:"发表年份 · 从旧到新",starred:"收藏优先",unread:"未读优先"
    },state.order,sort);
    order.title="未读按 Zotero 的 /unread 标签判断；内部强度为组内 Jaccard 权重之和";
    function sort(value){
      state.order=value;list.replaceChildren();
      for(const m of orbitSortMembers(metrics,value))entry(list,m.id,orbitMemberLabel(m,value));
    }
    sort(state.order);
  }
  function show(a,b,loaded=0){
    const edges=get(a,b);
    focus(a,b,!loaded);
    add(detail,"h3",state.context+" · "+edges.length+" 对");
    button(detail,"← 返回社区",()=>members(a),"pair-back");
    let offset=0;
    const more=button(detail,"显示更多",()=>batch(40),"pair-more");
    function batch(count){
      for(const e of edges.slice(offset,offset+count)){
        const pair=add(detail,"div","","orbit-pair");
        const first=data.byID.get(e.source).community===a;
        entry(pair,first?e.source:e.target);
        add(pair,"small",(100*e.weight).toFixed(1)+"% · "+e.evidence.map(t=>labels.get(t)).join(" / "));
        entry(pair,first?e.target:e.source);
      }
      state.loaded=offset=Math.min(edges.length,offset+count);
      more.hidden=offset>=edges.length;detail.appendChild(more);
    }
    batch(Math.max(40,loaded));
  }
  update();
  return ()=>diagram?.destroy();
}

// This diagram has its own transform and never touches the Cytoscape viewport.
// Positions are kept in world units so magnification does not change drag speed.
function orbitDiagram({chart,scope,add,button,members,show,explore,state}){
  const {visible,links}=scope;
  const n=visible.length,code=orbitCommunityCode;
  const key=JSON.stringify(visible.map(c=>c.signature));
  if(state.map?.key!==key)state.map={key,points:new Map(),x:0,y:0,zoom:1};
  const view=state.map;
  const controls=add(chart,"div","","network-tools");
  const readout=add(controls,"small");
  const minus=button(controls,"−",()=>zoom(1/1.25),"network-minus");
  const plus=button(controls,"＋",()=>zoom(1.25),"network-plus");
  minus.setAttribute("aria-label","缩小社区网络");plus.setAttribute("aria-label","放大社区网络");
  button(controls,"复位",()=>{view.points.clear();layout();fit()},"network-reset");
  const expand=button(controls,"⛶",()=>enlarge(!chart.classList.contains("enlarged")),"network-expand");
  function enlarge(on){
    chart.classList.toggle("enlarged",on);
    expand.textContent=on?"退出放大":"⛶";
    expand.title=on?"退出放大（Esc）":"放大查看社区网络";
    expand.setAttribute("aria-label",expand.title);
    expand.setAttribute("aria-pressed",String(on));
    state.enlarged=on;
  }
  enlarge(!!state.enlarged);
  const stage=add(chart,"div","","network-stage");
  const map=add(stage,"div","","orbit-map");
  const status=add(chart,"div","","network-status");
  const hint="拖动节点或空白处 · 滚轮缩放 · 双击节点进入星图";
  status.textContent=hint;
  const nodes=new Map(),incident=new Map(),lines=[];
  const largest=visible.reduce((m,c)=>Math.max(m,c.members.length),1);
  const points=new Map();
  let scale=1,base=1,drag=null,hover=null;
  for(const c of visible)incident.set(c,[]);
  for(const {a,b,edges} of links){
    const line=button(map,"",()=>{
      if(state.enlarged)enlarge(false);
      show(a,b);
    },"community-edge");
    line.title=code(a)+" ↔ "+code(b)+" · "+edges.length+" 对";
    line.setAttribute("aria-label",line.title);
    line.style.setProperty("--weight",Math.min(9,Math.max(1.6,Math.sqrt(edges.length)))+"px");
    const link={a,b,line};
    lines.push(link);incident.get(a).push(link);incident.get(b).push(link);
  }
  function emphasize(c){
    if(hover===c)return;
    hover=c;
    const near=new Set([c]);
    for(const {a,b,line} of lines){
      const hit=c===a||c===b;
      if(hit){near.add(a);near.add(b)}
      line.classList.toggle("direct",hit);
      line.classList.toggle("muted",!!c&&!hit);
    }
    for(const [group,b] of nodes)b.classList.toggle("muted",!!c&&!near.has(group));
    status.textContent=c?c.title+" · "+incident.get(c).length+" 个相邻社区":hint;
  }
  for(const c of visible){
    const b=button(map,code(c),()=>members(c,!state.enlarged),"orbit-node");
    nodes.set(c,b);
    add(b,"strong",c.members.length+" 篇");
    b.title=c.title;
    b.setAttribute("aria-label",code(c)+" "+c.name+" "+c.members.length+" 篇");
    b.style.color=c.color;b.style.width=(58+24*Math.sqrt(c.members.length/largest))+"px";
    b.onmouseenter=()=>{if(!drag)emphasize(c)};
    b.onmouseleave=()=>{if(!drag)emphasize(null)};
    b.onfocus=()=>{if(b.matches(":focus-visible"))emphasize(c)};
    b.onblur=()=>emphasize(null);
    b.ondblclick=()=>explore([c],false);
    b.onpointerdown=e=>begin(e,c);
  }
  function drawLine({a,b,line}){
    const p=points.get(a),q=points.get(b),dx=q.x-p.x,dy=q.y-p.y;
    line.style.width=Math.hypot(dx,dy)+"px";
    line.style.transform="translate("+p.x+"px,"+p.y+"px) rotate("+Math.atan2(dy,dx)+"rad)";
  }
  function move(c){
    const p=points.get(c);
    const b=nodes.get(c);
    b.style.left=p.x+"px";b.style.top=p.y+"px";
  }
  let width,height;
  function layout(){
    const radius=n===1?0:n===2?82:Math.max(107,n*17);
    width=height=0;
    visible.forEach((c,i)=>{
      const angle=i*2*Math.PI/n-(n===2?0:Math.PI/2);
      const x=radius*Math.cos(angle),y=radius*Math.sin(angle);
      width=Math.max(width,Math.abs(x)*2+108);height=Math.max(height,Math.abs(y)*2+108);
      points.set(c,view.points.get(c.signature)||{x,y});
      move(c);
    });
    lines.forEach(drawLine);
  }
  function transform(){
    scale=base*view.zoom;
    map.style.transform="translate("+view.x+"px,"+view.y+"px) scale("+scale+")";
    readout.textContent=Math.round(view.zoom*100)+"%";
    plus.disabled=view.zoom>=Math.max(12,1.8/base);minus.disabled=view.zoom<=.25;
  }
  function resize(){
    if(!stage.clientWidth||!stage.clientHeight)return;
    base=Math.min(n<3?1.55:2,stage.clientWidth/width,stage.clientHeight/height);
    transform();
  }
  function fit(){
    view.zoom=1;view.x=view.y=0;
    resize();
  }
  function zoom(factor,x=0,y=0){
    const next=Math.max(.25,Math.min(Math.max(12,1.8/base),view.zoom*factor));
    view.x=x-(x-view.x)*next/view.zoom;
    view.y=y-(y-view.y)*next/view.zoom;
    view.zoom=next;transform();
  }
  stage.addEventListener("wheel",event=>{
    event.preventDefault();
    if(drag)return;
    const r=stage.getBoundingClientRect();
    const step=event.deltaY*(event.deltaMode?16:1);
    zoom(Math.exp(-Math.max(-250,Math.min(250,step))*.0018),
      event.clientX-r.left-r.width/2,event.clientY-r.top-r.height/2);
  },{passive:false});
  function begin(event,c){
    if(drag||event.button!==0)return;
    const {x,y}=c?points.get(c):view;
    drag={c,id:event.pointerId,el:event.currentTarget,x:event.clientX,y:event.clientY,
      start:{x,y},moved:false};
    drag.el.setPointerCapture(event.pointerId);
  }
  stage.onpointerdown=e=>{if(e.target===stage||e.target===map)begin(e,null)};
  stage.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {x,y,c,start}=drag,dx=e.clientX-x,dy=e.clientY-y;
    if(!drag.moved&&Math.hypot(dx,dy)<4)return;
    drag.moved=true;
    stage.classList.add("moving");
    if(c){
      const pos={x:start.x+dx/scale,y:start.y+dy/scale};
      points.set(c,pos);view.points.set(c.signature,pos);
      move(c);incident.get(c).forEach(drawLine);
    }else{
      view.x=start.x+dx;view.y=start.y+dy;transform();
    }
  };
  function end(e){
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.moved){
      const stop=ev=>{ev.preventDefault();ev.stopPropagation()};
      stage.addEventListener("click",stop,true);
      setTimeout(()=>stage.removeEventListener("click",stop,true),0);
    }
    drag=null;stage.classList.remove("moving");emphasize(null);
  }
  stage.onlostpointercapture=stage.onpointerup=stage.onpointercancel=end;
  layout();resize();
  const observer=new ResizeObserver(resize);
  observer.observe(stage);
  return {
    destroy(){observer.disconnect();chart.classList.remove("enlarged")},
    select(a,b){
      for(const [c,node] of nodes)node.setAttribute("aria-pressed",String(c===a||c===b));
      for(const link of lines)link.line.classList.toggle("picked",!!b&&(a===link.a&&b===link.b||b===link.a&&a===link.b));
    }
  };
}
