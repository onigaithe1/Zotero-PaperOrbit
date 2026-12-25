// Weighted undirected Louvain. Aggregate both directions, including internal
// edges, so that a supernode's degree is the sum of its members' degrees.
function orbitLouvain(adj){
  let graph=adj, membership=adj.map((_,i)=>i);
  while(graph.length){
    const degrees=graph.map(row=>Array.from(row.values()).reduce((a,b)=>a+b,0));
    const total=degrees.reduce((a,b)=>a+b,0);
    if(!total)break;
    const volumes=degrees.slice(),group=graph.map((_,i)=>i);
    for(let pass=0;pass<100;pass++){
      let changed=false;
      for(let i=0;i<graph.length;i++){
        const old=group[i],degree=degrees[i],weights=new Map([[old,0]]);
        if(!degree)continue;
        volumes[old]-=degree;
        for(const [j,w] of graph[i]){
          if(j===i)continue;
          const c=group[j];
          weights.set(c,(weights.get(c)||0)+w);
        }
        const gain=c=>weights.get(c)-degree*volumes[c]/total;
        let best=old,score=gain(old);
        for(const c of weights.keys()){
          const g=gain(c);
          if(g>score+1e-12){best=c;score=g}
        }
        group[i]=best;volumes[best]+=degree;
        if(best!==old)changed=true;
      }
      if(!changed)break;
    }
    const compact=new Map();
    const ids=group.map(c=>{
      if(!compact.has(c))compact.set(c,compact.size);
      return compact.get(c);
    });
    membership=membership.map(i=>ids[i]);
    if(compact.size===graph.length)break;
    const next=Array.from(compact,()=>new Map());
    graph.forEach((row,i)=>{
      const target=next[ids[i]];
      for(const [j,w] of row)target.set(ids[j],(target.get(ids[j])||0)+w);
    });
    graph=next;
  }
  return membership;
}

// Brandes with positive inverse-similarity costs. Split credit on tied paths.
async function orbitCentrality(adj,checkpoint){
  const n=adj.length,bc=new Float64Array(n);
  let last=Date.now();
  for(let s=0;s<n;s++){
    if(!adj[s].size)continue;
    if(checkpoint&&Date.now()-last>24){await checkpoint();last=Date.now()}
    const order=[],done=new Uint8Array(n),pred=adj.map(()=>[]);
    const dist=new Float64Array(n).fill(Infinity),paths=new Float64Array(n),dep=new Float64Array(n);
    dist[s]=0;paths[s]=1;
    while(true){
      let v=-1,best=Infinity;
      for(let i=0;i<n;i++)if(!done[i]&&dist[i]<best){best=dist[i];v=i}
      if(v<0)break;
      done[v]=1;order.push(v);
      for(const [w,similarity] of adj[v]){
        if(done[w])continue;
        const cost=best+1/similarity,eps=1e-10*Math.max(1,cost);
        if(cost<dist[w]-eps){
          dist[w]=cost;paths[w]=0;pred[w]=[];
        }
        if(Math.abs(cost-dist[w])<=eps){paths[w]+=paths[v];pred[w].push(v)}
      }
    }
    while(order.length){
      const w=order.pop();
      for(const v of pred[w])dep[v]+=paths[v]/paths[w]*(1+dep[w]);
      if(w!==s)bc[w]+=dep[w]/2;
    }
  }
  return bc;
}

async function orbitAnalyze(view,checkpoint){
  const nodes=view.nodes.map(n=>n.data).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const ids=new Map(nodes.map((n,i)=>[n.id,i]));
  const adj=nodes.map(()=>new Map());
  for(const {data:e} of view.edges){
    const i=ids.get(e.source),j=ids.get(e.target);
    adj[i].set(j,e.weight);adj[j].set(i,e.weight);
  }
  const groups=orbitLouvain(adj),bc=await orbitCentrality(adj,checkpoint);
  const communities=new Map(),byID=new Map();
  const rows=nodes.map((node,i)=>{
    let community=null;
    if(adj[i].size){
      const c=groups[i];
      if(!communities.has(c))communities.set(c,{number:communities.size+1,members:[],tags:new Map()});
      community=communities.get(c);
      community.members.push(node.id);
      for(const t of node.tagIDs)community.tags.set(t,(community.tags.get(t)||0)+1);
    }
    const row={node,community,bc:bc[i],neighbors:new Map(),cross:0,strength:0,participation:0};
    byID.set(node.id,row);
    return row;
  });
  for(const row of rows){
    const i=ids.get(row.node.id),degree=adj[i].size;
    if(!degree)continue;
    for(const [j,weight] of adj[i]){
      const other=rows[j],c=other.community;
      if(!row.neighbors.has(c))row.neighbors.set(c,[]);
      row.neighbors.get(c).push({node:other.node,weight});
      if(c!==row.community){row.cross++;row.strength+=weight}
    }
    row.participation=1-Array.from(row.neighbors.values()).reduce((v,a)=>v+(a.length/degree)**2,0);
  }
  const maxima=["bc","participation","strength"].map(key=>rows.reduce((v,r)=>Math.max(v,r[key]),0)||1);
  for(const r of rows){
    r.metrics=[r.bc/maxima[0],r.participation/maxima[1],r.strength/maxima[2]];
    r.score=50*r.metrics[0]+30*r.metrics[1]+20*r.metrics[2];
  }
  const ranked=rows.filter(r=>r.cross&&r.neighbors.size>=2).sort((a,b)=>b.score-a.score||b.bc-a.bc);
  return {byID,ranked,communities:[...communities.values()],isolates:rows.filter(r=>!r.community).length};
}

function orbitPanel({favorite,highlight,openGraph,openPaper,graph,analysis,side,add,button,labels,leave,locate,select,fit,resume,readDetail,visit,resetTrail,backButton}){
  const {byID,ranked,communities,isolates}=analysis;
  let limit=resume?.limit||5,display=resume?.display||"rank";
  if(graph)orbitCommunityNames(analysis,labels);
  if(graph)graph.nodes().forEach(n=>n.data("communityColor",byID.get(n.id()).community?.color||"#858998"));
  const candidates=new Set(ranked.map(r=>r.node.id));
  function decorate(){
    if(!graph)return;
    const winners=new Set(ranked.slice(0,limit).map(r=>r.node.id));
    graph.batch(()=>{
      graph.elements().removeClass("bridgeWinner bridgeCross bridgeHide dim hot located");
      graph.nodes().addClass("community");
      if(display==="groups")return;
      graph.nodes().filter(n=>winners.has(n.id())).addClass("bridgeWinner");
      graph.edges().filter(e=>{
        const a=e.source().id(),b=e.target().id();
        return (winners.has(a)||winners.has(b))&&byID.get(a).community!==byID.get(b).community;
      }).addClass("bridgeCross");
    });
  }
  function clear(title){
    side.hidden=false;side.replaceChildren();side.scrollTop=0;
    button(side,"×",leave,"close");
    add(side,"h2",title);
  }
  function section(c){
    const h=add(side,"h3","● "+c.title);
    h.style.color=c.color;
  }
  function ranking(){
    resetTrail?.();select?.(null);decorate();clear(display==="groups"?"社区分布":"桥梁分析");
    const controls=add(side,"div","","filterbar");
    for(const [text,n] of [["前 5",5],["前 10",10],["社区分布",0]]){
      if(!graph&&((n===0)!==(display==="groups")))continue;
      button(controls,text,()=>{display=n?"rank":"groups";if(n)limit=n;ranking()},n?display==="rank"&&limit===n?"active":"":display==="groups"?"active":"");
    }
    add(side,"p",communities.length+" 个社区 · "+ranked.length+" 篇候选 · "+isolates+" 篇孤立");
    if(display==="groups"){
      for(const c of communities){
        section(c);
        button(side,"查看 "+c.members.length+" 篇论文",()=>{
          clear(c.title);button(side,"返回社区分布",ranking);
          if(graph){
          graph.elements().addClass("dim");
          const members=graph.nodes().filter(n=>byID.get(n.id()).community===c);
          members.union(members.edgesWith(members)).removeClass("dim");
          }
          for(const id of c.members)button(side,byID.get(id).node.title,()=>detail(byID.get(id)),"row");
        },"row");
      }
    }else{
      add(side,"small","介数 50% · 社区参与 30% · 跨社区强度 20%");
      if(!ranked.length)add(side,"p","没有论文直接连接两个或更多邻居社区。可扩大时间范围或放宽筛选条件。");
      ranked.slice(0,limit).forEach((r,i)=>{
        const b=button(side,"",()=>detail(r),"row bridge-row");
        add(b,"small",String(i+1).padStart(2,"0")+"　"+r.score.toFixed(1)+" / 100");
        add(b,"div",r.node.title);
        const line=add(b,"div");line.style.cssText="margin:7px 0;background:#24262b;height:4px";
        add(line,"div").style.cssText="height:4px;background:#ffd477;width:"+r.score+"%";
        for(const c of r.neighbors.keys())add(b,"div","● "+c.title).style.color=c.color;
      });
    }
    add(side,"p","社区名称取自高频标签。金圈标记入榜论文，粗线表示其跨社区关联。得分仅供当前图谱内比较。");
    fit?.();
  }
  function detail(r,back=null){
    let local=false;
    visit?.(r.node.id,entry=>{
      detail(r,entry);
      if(local)side.querySelector(".bridge-local").click();
    },back);
    decorate();clear(candidates.has(r.node.id)?"桥梁依据":"社区关联");
    const n=graph?graph.getElementById(r.node.id):r.node;
    let group;
    if(graph){
    select(n);
    group=n.closedNeighborhood();
    graph.elements().difference(group).addClass("dim");
    n.addClass("located");
    graph.resize();graph.center(n);
    backButton();
    }
    if(graph)button(side,"← 返回分析",ranking);
    else{
      highlight(r.node.id);
      const star=favorite(r.node);
      button(side,star.on?"★ 已收藏":"☆ 收藏",star.toggle,"orbit-star");
      add(side,"p",r.node.tagIDs.map(t=>labels.get(t)).join(" · "));
    }
    add(side,"h2",r.node.title);
    if(r.community)section(r.community);
    if(candidates.has(r.node.id))add(side,"small","桥梁得分 "+r.score.toFixed(1)+" / 100");
    add(side,"p","介数 "+r.bc.toFixed(2)+" · 参与系数 "+r.participation.toFixed(3)+" · 跨社区强度 "+r.strength.toFixed(3));
    add(side,"p","邻居分布在 "+r.neighbors.size+" 个社区，其中跨社区论文 "+r.cross+" 篇。");
    if(candidates.has(r.node.id))add(side,"p","得分贡献　"+r.metrics.map((x,i)=>(x*[50,30,20][i]).toFixed(1)).join(" + ")+"（各项除以图内最大值）");
    if(!graph&&r.cross){
      for(const [c,links] of r.neighbors){
        if(c===r.community)continue;
        add(side,"small",c.title+" · "+links.length+" 条");
        const track=add(side,"div","","cross-track");
        const fill=add(track,"div");
        fill.style.width=100*links.length/r.cross+"%";
        fill.style.background=c.color;
      }
    }
    const bar=add(side,"div","","filterbar");
    const localBtn=button(bar,"查看局部图谱",()=>{
      if(!graph)return openGraph(r.node.id);
      local=!local;
      const localNodes=group.nodes();
      graph.elements().difference(group.union(localNodes.edgesWith(localNodes))).toggleClass("bridgeHide",local);
      localBtn.textContent=local?"返回全图":"查看局部图谱";
      graph.fit(local?localNodes:graph.nodes(),45);
    },"primary bridge-local");
    button(bar,"打开原条目",()=>locate(n));
    if(graph)readDetail(n,back);
    else button(bar,"图谱详情",()=>openPaper(r.node));
    for(const [c,links] of r.neighbors){
      section(c);
      add(side,"small",(c===r.community?"本社区":"跨社区")+" · "+links.length+" 篇");
      for(const {node,weight} of links.slice().sort((a,b)=>b.weight-a.weight)){
        const b=button(side,node.title,()=>graph?detail(byID.get(node.id)):openPaper(node),"row");
        const shared=node.tagIDs.filter(t=>r.node.tagIDs.includes(t)).map(t=>labels.get(t));
        add(b,"div",(weight*100).toFixed(1)+"% · "+shared.join(" / ")).style.color="#a1e1d4";
      }
    }
  }
  if(graph)ranking();
  if(resume?.id&&byID.has(resume.id)){
    detail(byID.get(resume.id));
    if(resume.local)side.querySelector(".bridge-local").click();
  }
  const inspect=target=>target.isNode?.()?detail(byID.get(target.id())):ranking();
  inspect.snapshot=()=>({limit,display,local:!!graph?.elements(".bridgeHide").length});
  return inspect;
}
