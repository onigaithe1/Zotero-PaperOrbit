function paperID(p){return "p:"+p.libraryID+":"+p.key}
function makeCatalog(papers){
  const terms=new Map(),tags=new Map();
  for(const p of papers){
    const keys=new Set();
    tags.set(paperID(p),keys);
    for(const raw of p.tags){
      const label=raw.tag.trim(),key=label.toLowerCase();
      if(!key||key==="/read"||key==="/unread"||key==="/star"||keys.has(key))continue;
      keys.add(key);
      if(!terms.has(key))terms.set(key,{key,label,count:0});
      terms.get(key).count++;
    }
  }
  return {terms,tags};
}
function matchesTerms(keys,{and,or,not}){
  return and.every(k=>keys.has(k))&&(!or.length||or.some(k=>keys.has(k)))&&!not.some(k=>keys.has(k));
}
function createFilter({root,head,add,button,sourcePapers,getScope,resolve,apply,openPanel}){
  let catalog=makeCatalog(sourcePapers);
  const groups=[["and","必须包含","AND"],["or","包含任意","OR"],["not","排除关键词","NOT"]];
  const blank=()=>({months:0,and:[],or:[],not:[],mode:"highlight"});
  let applied=blank(),draft=blank(),preview=sourcePapers,group="and";
  const active=()=>groups.some(([k])=>applied[k].length);
  const matching=(rules,items)=>items.filter(p=>matchesTerms(catalog.tags.get(paperID(p)),rules));
  add(root,"style",`
    .advanced,.keyword-popup{position:fixed;z-index:35;background:#2b2e36;border:1px solid #484e59;border-radius:12px;box-shadow:0 15px 44px #0007;padding:16px;overflow:auto;overflow-wrap:anywhere}
    .advanced{top:60px;right:14px;width:min(432px,88vw);max-height:calc(100vh - 108px)}
    .advanced h3{font-size:14px;margin:14px 0 8px;color:#abdcd6}
    .time-options{display:flex;gap:5px;flex-wrap:wrap}
    .time-options button{flex:auto;padding:7px 6px;font-size:13px}
    .advanced h2{margin:3px 0 12px}.rule{padding:9px 0;border-top:1px solid #414650}
    .rule b{font-weight:500}.rule small{margin-left:8px}.rule .plus{float:right;font-size:12px;padding:3px 9px}
    .tokens{clear:both;padding-top:5px}.tokens button{white-space:normal;text-align:left;overflow-wrap:anywhere}

    .advanced input{font:inherit;width:100%;box-sizing:border-box;border:1px solid #58606e;border-radius:6px;background:#202329;color:#eee;padding:9px}
    .advanced input:focus{outline:1px solid #78cfc0}.suggest{max-height:128px;overflow:auto;margin:5px 0 12px}
    .suggest button,.keyword-popup button{display:block;width:100%;background:transparent;text-align:left;white-space:normal;overflow-wrap:anywhere}
    .suggest button:hover,.keyword-popup button:hover{background:#404753}.suggest small{float:right;margin-left:12px}
    .filterbar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:12px}
    .filterbar small{margin-right:auto}.keyword-popup{width:210px;padding:9px;max-height:70vh}.keyword-popup h3{margin:5px 10px}
    .advanced[hidden],.keyword-popup[hidden]{display:none}.result.active{outline:1px solid #75c5ba}
  `);
  const toggle=button(head,"高级筛选",()=>panel.hidden?open():close(),"filter-toggle");
  const panel=add(root,"div","","advanced"),popup=add(root,"div","","keyword-popup");
  panel.hidden=popup.hidden=true;
  function close(){panel.hidden=true;popup.hidden=true;toggle.setAttribute("aria-expanded","false")}
  button(panel,"×",close,"close");
  add(panel,"h2","高级筛选");
  add(panel,"h3","发表时间");
  const times=add(panel,"div","","time-options");
  times.title="仅有年份或月份时按时间段相交计入，缺失日期仅在全部时间显示。";
  const periods=new Map([[0,"全部时间"],[6,"近半年"],[12,"近一年"],[24,"近两年"],[36,"近三年"]]);
  for(const [months,label] of periods){
    const option=button(times,label,()=>{
      draft.months=months;
      preview=getScope(months);
      refresh();
    });
    option.dataset.months=months;
  }
  add(panel,"h3","关键词");
  const rows=add(panel,"div"),tokens={},plus={};
  for(const [k,name,op] of groups){
    const row=add(rows,"div","","rule");
    plus[k]=button(row,"＋ 添加",()=>choose(k),"plus");
    add(row,"small",op);add(row,"b",name);
    tokens[k]=add(row,"div","","tokens");
  }
  const query=add(panel,"input");
  query.type="search";query.autocomplete="off";
  const suggest=add(panel,"div","","suggest");
  const modes=add(panel,"div","","filterbar");
  const highlight=button(modes,"高亮模式",()=>{draft.mode="highlight";refresh()});
  const focus=button(modes,"聚焦模式",()=>{draft.mode="focus";refresh()});
  const bar=add(panel,"div","","filterbar"),count=add(bar,"small");
  button(bar,"重置",()=>{draft=blank();query.value="";commit()});
  button(bar,"应用筛选",commit,"primary");
  function choose(k){
    group=k;query.value="";
    query.placeholder="搜索关键词 · "+groups.find(g=>g[0]===k)[1];
    for(const key in plus)plus[key].classList.toggle("active",key===k);
    refresh();query.focus();
  }
  function insert(k,key){
    if(!draft[k].includes(key))draft[k].push(key);
    query.value="";refresh();query.focus();
  }
  function candidates(){
    suggest.replaceChildren();
    const text=resolve(query.value).toLowerCase();
    const list=[...catalog.terms.values()].filter(t=>t.key.includes(text)&&!draft[group].includes(t.key))
      .sort((a,b)=>Number(b.key===text)-Number(a.key===text)||b.count-a.count||a.label.localeCompare(b.label));
    for(const {key,label,count} of list){
      const b=button(suggest,label,()=>insert(group,key));add(b,"small",count+" 篇");
    }
    if(!list.length)add(suggest,"p","没有其他匹配关键词");
    suggest.scrollTop=0;
  }
  query.oninput=candidates;
  query.onkeydown=e=>{
    if(e.key==="Enter"&&!e.isComposing){e.preventDefault();suggest.querySelector("button")?.click()}
  };
  function refresh(){
    for(const [k] of groups){
      tokens[k].replaceChildren();
      for(const key of draft[k])button(tokens[k],(catalog.terms.get(key)?.label||key)+" ×",()=>{
        draft[k]=draft[k].filter(v=>v!==key);refresh();
      },"chip");
    }
    for(const option of times.children){
      const selected=Number(option.dataset.months)===draft.months;
      option.classList.toggle("active",selected);
      option.setAttribute("aria-pressed",String(selected));
    }
    highlight.classList.toggle("active",draft.mode==="highlight");
    focus.classList.toggle("active",draft.mode==="focus");
    count.textContent="匹配文献 "+matching(draft,preview).length+" / "+preview.length;
    candidates();
  }
  function open(k="and"){
    openPanel();popup.hidden=true;
    if(panel.hidden)draft=JSON.parse(JSON.stringify(applied));
    preview=getScope(draft.months);
    panel.hidden=false;toggle.setAttribute("aria-expanded","true");choose(k);
  }
  function commit(){
    const key=resolve(query.value).toLowerCase();
    if(key&&!catalog.terms.has(key)){
      count.textContent="请从候选中选择已有关键词";query.focus();return;
    }
    if(key&&!draft[group].includes(key))draft[group].push(key);
    applied=draft;close();apply();
  }
  function evaluate(scope=getScope(applied.months)){
    close();
    const filtered=active(),hits=filtered?matching(applied,scope):scope;
    const {months}=applied;
    toggle.textContent="高级筛选"+(months?" · "+periods.get(months):"")+(filtered?" · "+hits.length:"");
    toggle.classList.toggle("active",filtered||months>0);
    const keys=new Set();
    if(filtered)for(const p of hits)for(const key of catalog.tags.get(paperID(p)))keys.add("t:"+key);
    const terms=new Set([...applied.and,...applied.or,...applied.not].map(k=>"t:"+k));
    return {months,filtered,hits,scope,keys,terms,ids:new Set(hits.map(paperID)),focus:filtered&&applied.mode==="focus"};
  }
  function context(n,x,y,details){
    close();popup.replaceChildren();
    add(popup,"h3",n.data("label"));
    for(const [k,name] of groups)button(popup,name+"此关键词",()=>{
      open(k);insert(k,n.id().slice(2));
    });
    button(popup,"查看关联论文",()=>{close();details(n)});
    popup.hidden=false;
    popup.style.left=Math.max(4,Math.min(x,innerWidth-popup.offsetWidth-6))+"px";
    popup.style.top=Math.max(4,Math.min(y,innerHeight-popup.offsetHeight-6))+"px";
  }
  root.ownerDocument.addEventListener("pointerdown",e=>{
    if(!popup.contains(e.target))popup.hidden=true;
    if(!panel.contains(e.target)&&!toggle.contains(e.target)&&!popup.contains(e.target))close();
  },true);
  window.addEventListener("keydown",e=>{if(e.key==="Escape")close()});
  window.addEventListener("blur",()=>{popup.hidden=true});
  function refreshTerms(keep=false){
    catalog=makeCatalog(sourcePapers);
    if(!keep)applied={...blank(),months:applied.months};
    close();
  }
  function description(){
    const parts=[periods.get(applied.months)];
    if(active()){
      parts.push(applied.mode==="focus"?"聚焦":"高亮");
      for(const [k,,op] of groups)if(applied[k].length)parts.push(op+" "+applied[k].join("、"));
    }
    return parts.join(" · ");
  }
  return {evaluate,context,close,refreshTerms,description,open};
}

// Compare only against the original seeds. A neighbor never becomes a new seed.
function starNeighborhood(items,seeds,minimum=0){
  const {tags}=makeCatalog(items);
  const seedTags=seeds.map(p=>tags.get(paperID(p))).filter(Boolean);
  const members=new Set(seeds.map(paperID));
  return items.filter(p=>{
    if(members.has(paperID(p)))return true;
    const keys=tags.get(paperID(p));
    return seedTags.some(other=>{
      let shared=0;
      for(const key of keys)if(other.has(key))shared++;
      return shared>0&&shared/(keys.size+other.size-shared)>=minimum;
    });
  });
}
