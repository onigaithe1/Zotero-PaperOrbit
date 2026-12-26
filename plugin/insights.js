/* Use the full collection to rule out known links, even outside a focused view. */
async function orbitGaps(items,collection,checkpoint,tracked){
  const {terms,tags}=makeCatalog(items);
  const known=new Map(),adj=new Map();
  for(const key of terms.keys()){
    known.set(key,new Set());
    adj.set(key,new Set());
  }
  let work=0;
  for(const [id,keys] of makeCatalog(collection).tags){
    for(const k of keys)known.get(k)?.add(id);
  }
  for(const keys of tags.values()){
    for(const a of keys){
      for(const b of keys)if(b!==a)adj.get(a).add(b);
      if((work+=keys.size)>30000){work=0;await checkpoint()}
    }
  }
  function overlap(a,b){
    if(a.size>b.size)return overlap(b,a);
    for(const id of a)if(b.has(id))return true;
    return false;
  }
  // Accumulate only one source's two-hop paths at a time.
  const max=[0,0,0],top=[];
  let total=0;
  const compare=(x,y)=>y.score-x.score||y.values[0]-x.values[0]||x.a.localeCompare(y.a)||x.b.localeCompare(y.b);
  for(const pass of [0,1]){
    for(const [a,neighbors] of adj){
      const pairs=new Map();
      for(const k of neighbors){
        const next=adj.get(k),degree=next.size;
        if(degree<2)continue;
        const aa=1/Math.log(degree),ra=1/degree;
        for(const b of next){
          if(b<=a||neighbors.has(b))continue;
          if(!pairs.has(b))pairs.set(b,overlap(known.get(a),known.get(b))?null:[0,0,0]);
          const v=pairs.get(b);
          if(v){v[0]++;v[1]+=aa;v[2]+=ra}
        }
        if((work+=degree)>30000){work=0;await checkpoint()}
      }
      for(const [b,values] of pairs){
        if(!values)continue;
        if(!pass){
          total++;
          values.forEach((x,i)=>max[i]=Math.max(max[i],x));
        }else{
          const score=100*(values[0]/max[0]+values[1]/max[1]+values[2]/max[2])/3;
          const pair={a,b,values,score};
          if(tracked?.has(a)&&tracked.get(a).has(b))tracked.get(a).set(b,pair);
          if(top.length<20||compare(pair,top[19])<0){
            top.push(pair);top.sort(compare);
            if(tracked?.has(a)&&tracked.get(a).has(b))tracked.get(a).set(b,pair);
          if(top.length>20)top.pop();
          }
        }
      }
    }
    if(!total)break;
  }
  return {terms,tags,adj,top,total};
}

function orbitInsights({add,button,side,actionsAPI,locate}){
  function block(parent,title,open=false){
    const details=add(parent,"details","","reading");
    add(details,"summary",title);details.open=open;
    return details;
  }
  async function reading(n,previous,tab){
    if(!actionsAPI.readPaper)return;
    const area=previous||add(side,"div","正在读取摘要和笔记…","paper-reading");
    if(tab)area.dataset.tab=tab;
    const token=Symbol();
    area.readToken=token;
    try{
      const data=await actionsAPI.readPaper(n.data("libraryID"),n.data("key"));
      if(!area.isConnected||area.readToken!==token)return;
      const snapshot=JSON.stringify(data);
      if(snapshot===area.snapshot)return;
      area.snapshot=snapshot;
      area.replaceChildren();
      const abstract=add(area,"div","","abstract-part"),notes=add(area,"div","","note-part");
      if(data.abstract){
        add(block(abstract,"摘要",true),"div",data.abstract,"reading-text");
      }else add(abstract,"small","暂无摘要");
      if(data.error){add(notes,"p","子笔记读取失败，请重新打开详情。");return}
      if(!data.notes.length){add(notes,"small","暂无子笔记");return}
      const list=block(notes,"子笔记 · "+data.notes.length,true);
      for(const note of data.notes){
        const entry=block(list,note.title||"无标题笔记",data.notes.length===1);
        add(entry,"div",note.text||"没有可预览的文字","reading-text");
        button(entry,"在 Zotero 中查看笔记",()=>locate(n.data("libraryID"),note.key).catch(e=>add(entry,"p",String(e))));
      }
    }catch(e){if(area.readToken!==token)return;area.snapshot=null;area.textContent="无法读取摘要和笔记 · "+e.message}
  }
  async function explore(items,collection,close,{normalized,rules},see,state,valid,notify){
    let saved=JSON.parse(actionsAPI.readCombinations?.()||"[]");
    const key=name=>normalized.resolve(name).toLowerCase();
    const ids=names=>names.map(key).sort();
    const tracked=new Map();
    for(const names of saved){
      const [a,b]=ids(names);
      if(!tracked.has(a))tracked.set(a,new Map());
      tracked.get(a).set(b,null);
    }
    const panel=add(side,"div","","gap-panel");
    const label=key=>model.terms.get(key).label;
    function clear(title){
      panel.replaceChildren();side.scrollTop=0;
      button(panel,"×",close,"close");
      add(panel,"h2",title);
    }
    clear("关联空白");
    const status=add(panel,"p","正在分析关键词共现…");
    const active=()=>valid()&&panel.parentNode===side;
    const checkpoint=async()=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!active())throw Error("cancelled");
    };
    let model;
    try{
      await checkpoint();
      model=await orbitGaps(items,collection,checkpoint,tracked);
    }catch(e){if(active())status.textContent="分析失败 · "+e.message;return}
    if(!active())return;
    const {adj,top,total,tags}=model;
    clear("关联空白");
    add(panel,"p",items.length+" 篇论文 · "+adj.size+" 个关键词 · "+total+" 个组合。共同邻居按当前范围计算，已在整个分类共现的组合会被排除。请检索外部文献核实。");
    const grid=add(panel,"div","","dash-grid gap-grid");
    const list=add(grid,"div","","dash-card"),info=add(grid,"div","","dash-card gap-evidence");
    const tabs=add(list,"div","","filterbar"),rows=add(list,"div","","orbit-scroll");
    const help=block(list,"推荐指数如何计算？");
    add(help,"p","共同邻居数、Adamic–Adar、资源分配指数分别除以本次最大值后等权平均。分数用于本次排序，不代表概率。");
    const identity=names=>JSON.stringify(ids(names));
    const favorites=new Map(saved.map(names=>[identity(names),names]));
    const nameOf=p=>[label(p.a),label(p.b)];
    function savedPair(names){
      const [a,b]=ids(names);
      return top.find(p=>p.a===a&&p.b===b)||tracked.get(a)?.get(b);
    }
    function ranking(only=false,current=null){
      state.saved=only;
      tabs.replaceChildren();rows.replaceChildren();info.replaceChildren();
      button(tabs,"候选组合",()=>ranking(),only?"":"active");
      button(tabs,"★ 已收藏 "+favorites.size,()=>ranking(true),only?"active gap-saved":"gap-saved");
      const choices=only?[...favorites.values()]:top.map(nameOf);
      if(!choices.length){
        add(rows,"p",only?"还没有收藏组合。":"没有符合条件的组合。可扩大时间范围或补充文献标签。");
        add(info,"p",only?"在候选组合中点击「收藏组合」即可保存在本机。":"可切换至「已收藏」查看此前保存的研究方向。");
        return;
      }
      if(!only&&total>top.length)add(rows,"small","显示前 "+top.length+" 组");
      if(current&&current===state.combo&&!choices.some(names=>identity(names)===current))notify("原关键词组合已不在当前列表。");
      const chosenIndex=Math.max(0,choices.findIndex(c=>identity(c)===current));
      let selected;
      choices.forEach((names,i)=>{
        const id=identity(names),pair=only?savedPair(names):top[i];
        const row=button(rows,"",()=>{
          if(state.combo!==id)state.neighbor=null;
          state.combo=id;state.context=names.join(" × ");
          selected?.classList.remove("chosen");selected=row;row.classList.add("chosen");
          info.replaceChildren();info.scrollTop=0;
          const stored=favorites.has(id);
          button(info,stored?"★ 已收藏":"☆ 收藏组合",()=>{
            const next=stored?saved.filter(entry=>identity(entry)!==id):[...saved,names];
            try{actionsAPI.saveCombinations(JSON.stringify(next));saved=next}
            catch(e){add(info,"p","保存失败 · "+e.message);return}
            if(stored)favorites.delete(id);else favorites.set(id,names);
            ranking(only,id);
          },"orbit-star gap-star");
          add(info,"h3",names.join(" × "));
          if(pair)detail(pair);
          else add(info,"p","当前范围内未列为候选。请检查筛选条件、关键词合并或已有共现。");
          const [first,second]=ids(names);
          if(first===second){
            add(info,"p","词典已将两项归为同一关键词，请检查别名设置。");
            return;
          }
          const formula=orbitQuery(names,normalized,rules);
          const box=add(info,"textarea","","gap-query");box.readOnly=true;box.value=formula;
          box.setAttribute("aria-label","布尔检索式");
          const copy=button(info,"复制检索式",()=>{
            try{actionsAPI.copyTitle(formula);copy.textContent="已复制"}
            catch{box.select();copy.textContent="请按 Ctrl+C 复制"}
          },"primary gap-copy");
          if(pair)support(pair);
        },"row gap-row");
        add(row,"b",pair?pair.score.toFixed(1):"—");
        add(row,"span",(favorites.has(id)?"★ ":"")+(i+1)+". "+names.join(" × "));
        add(row,"small",pair?"共同邻居 "+pair.values[0]+" 个":"本机收藏 · 当前未入选");
        const track=add(row,"div","","cross-track");
        add(track,"div").style.cssText="background:var(--mint);width:"+(pair?.score||0)+"%";
        if(i===chosenIndex)row.click();
      });
    }
    function detail({values,score}){
      add(info,"small","推荐指数 "+score.toFixed(1)+" / 100");
      add(info,"p","共同邻居 "+values[0]+" 个 · Adamic–Adar "+values[1].toFixed(3)+" · 资源分配 "+values[2].toFixed(3));
    }
    function support({a,b}){
      const shared=[...adj.get(a)].filter(k=>adj.get(b).has(k)).sort((x,y)=>adj.get(x).size-adj.get(y).size);
      add(info,"h3","共同关键词 · 点击筛选支撑论文");
      const diagram=add(info,"div","","gap-map");
      add(diagram,"b",label(a));
      const middle=add(diagram,"div","","gap-middle");
      add(diagram,"b",label(b));
      const heading=add(info,"h3");
      const columns=add(info,"div","","gap-columns");
      let selected;
      function show(k,btn){
        selected?.classList.remove("chosen");selected=btn;btn.classList.add("chosen");
        state.neighbor=k;
        heading.textContent="支撑论文 · "+(k?label(k):"全部共同词");
        columns.replaceChildren();
        for(const term of [a,b]){
          const group=add(columns,"div");
          const papers=items.filter(p=>{
            const keys=tags.get(paperID(p));
            return keys.has(term)&&(k?keys.has(k):shared.some(t=>keys.has(t)));
          });
          add(group,"small",label(term)+" · "+papers.length+" 篇");
          for(const p of papers){
            const line=add(group,"div","","gap-paper");
            button(line,p.title,()=>see(p),"row").title="在图谱中定位";
            button(line,"↗",()=>locate(p.libraryID,p.key).catch(e=>add(group,"p",String(e)))).title="在 Zotero 中定位";
          }
        }
      }
      let restored;
      for(const k of shared){
        const btn=button(middle,label(k),()=>show(k,btn),"gap-term");
        if(k===state.neighbor)restored=btn;
        btn.title="只看经由「"+label(k)+"」的支撑论文";
      }
      const all=button(info,"全部共同词",()=>show(null,all),"gap-all");
      info.insertBefore(all,heading);
      if(restored)show(state.neighbor,restored);
      else show(null,all);
    }
    ranking(!!state.saved,state.combo);
  }
  return {reading,explore};
}

function orbitQuery(names,normalized,rules){
  const variants=[...normalized.counts.values()].map(v=>v.name).concat(rules.aliases.flat());
  const quote=s=>'"'+s.replace(/"/g,'""')+'"';
  return names.map(name=>{
    const standard=normalized.resolve(name);
    const unique=new Map();
    for(const term of [standard,name,...variants]){
      if(normalized.resolve(term).toLowerCase()!==standard.toLowerCase())continue;
      const key=term.trim().toLowerCase();
      if(!unique.has(key))unique.set(key,quote(term.trim()));
    }
    return "("+[...unique.values()].join(" OR ")+")";
  }).join(" AND ");
}
