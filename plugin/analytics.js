function orbitSummary(items,full){
  const years=new Map(),terms=new Map(),linked=new Set(),stars=[];
  let tagged=0;
  for(const p of items){
    const year=p.year||"年份未知";
    if(!years.has(year))years.set(year,[]);
    years.get(year).push(p);
    if(p.starred)stars.push(p);
    if(p.tags.length)tagged++;
    for(const {tag} of p.tags){
      if(!terms.has(tag))terms.set(tag,[]);
      terms.get(tag).push(p);
    }
  }
  for(const {data:e} of full.edges){linked.add(e.source);linked.add(e.target)}
  return {years:[...years].sort(([a],[b])=>a<b?-1:a>b?1:0),stars,tagged,linked,
    terms:[...terms].sort(([a,x],[b,y])=>y.length-x.length||a.localeCompare(b))};
}

// One analysis per complete paper graph, shared by the dashboard and the graph.
function orbitAnalysisCache(){
  let current;
  return {
    get(view){
      if(current?.view===view)return current.task;
      const job=current={view};
      job.task=orbitAnalyze(view,async()=>{
        await new Promise(resolve=>setTimeout(resolve,0));
        if(job!==current)throw Error("cancelled");
      });
      return job.task;
    },
    clear(){current=null}
  };
}

function orbitCommunityNames(analysis,labels){
  const palette=["#62afff","#58d2ac","#f4a35e","#bd93ff","#f48eac","#e3d269","#6cd8e7"];
  for(const c of analysis.communities){
    c.color=palette[c.number-1]||"hsl("+Math.round(c.number*137.5%360)+",65%,68%)";
    const names=[...c.tags].sort((a,b)=>b[1]-a[1]).slice(0,2).map(([t])=>labels.get(t)||t.slice(2));
    c.title="社区 "+c.number+" · "+names.join(" / ");
  }
}

// Keep references to the original evidence, one bucket per unordered pair.
function orbitPairs(data,full){
  const counts=new Map(data.communities.map(c=>[c,{inside:0,outside:0}]));
  const pairs=new Map();
  const key=(a,b)=>Math.min(a.number,b.number)+":"+Math.max(a.number,b.number);
  let max=0;
  for(const {data:e} of full.edges){
    const a=data.byID.get(e.source).community,b=data.byID.get(e.target).community;
    if(a===b){counts.get(a).inside++;continue}
    counts.get(a).outside++;counts.get(b).outside++;
    const k=key(a,b);
    if(!pairs.has(k))pairs.set(k,{a,b,edges:[]});
    max=Math.max(max,pairs.get(k).edges.push(e));
  }
  return {counts,pairs,max,get:(a,b)=>pairs.get(key(a,b))?.edges};
}
