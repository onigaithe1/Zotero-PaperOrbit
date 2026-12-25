function orbitWorkspace({toggleStar,root,head,main,add,button,snapshot,analyze,openPaper,openBridge,filter,pause,locate,actionsAPI}){
  const switcher=add(root,"nav","","space-switch");
  const graphBtn=button(switcher,"图谱探索",graph,"space-graph");
  const insightsBtn=button(switcher,"科研洞察",()=>enter(tab,null,true),"space-insights");
  const desk=add(root,"div","","desk"),rail=add(desk,"nav","","rail");
  const page=add(desk,"div","","dash-page");
  const top=add(page,"div","","dash-top"),title=add(top,"h2"),scope=button(top,"",filter,"scope");
  const content=add(page,"div","","dashboard");
  const titles=["文献概览","社区分析","桥梁论文","关联空白"];
  let bridgeID,bridgeLimit=5;
  let tab=0,epoch=0,dirty=true,expanded=null;
  const links=titles.map((label,i)=>button(rail,label,()=>enter(i),i===3?"gap-launch":""));
  const graphLink=button(rail,"← 返回图谱",graph);
  graphLink.style.marginTop="auto";
  const gap=orbitInsights({add,button,side:content,actionsAPI,locate});
  function display(active){
    desk.hidden=!active;main.inert=active;
    root.classList.toggle("inspecting",active);
    for(const [b,on] of [[graphBtn,!active],[insightsBtn,active]]){
      b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
    }
    pause(active);
  }
  function graph(){display(false)}
  function enter(next=tab,id=null,resume=false){
    display(true);
    if(next!==tab||dirty||id||(expanded&&!resume)){
      tab=next;page.scrollTop=0;render(id);
    }
  }
  function card(parent,label){
    const el=add(parent,"div","","dash-card");
    add(el,"h3",label);return el;
  }
  function line(parent,text,number,fn,ratio,color){
    const b=button(parent,"",fn,"dash-line");
    const label=add(b,"span",text);
    if(ratio!=null){
      const track=add(label,"i");
      const bar=add(track,"i");bar.style.width=ratio*100+"%";bar.style.background=color||"var(--mint)";
    }
    add(b,"b",String(number));return b;
  }
  function render(id){
    dirty=false;expanded=null;
    const token=++epoch;
    const {items,full,labels,range,drawn,selection}=snapshot();
    const byID=new Map(items.map(p=>[paperID(p),p]));
    title.textContent=titles[tab];
    scope.textContent=range+" · "+items.length+" 篇  ⌄";
    scope.title="调整高级筛选";
    links.forEach((b,i)=>b.classList.toggle("active",i===tab));
    content.replaceChildren();
    function see(p){graph();openPaper(paperID(p))}
    function drill(name,rows,renderRow){
      const previous=expanded,saved=page.scrollTop;
      if(previous)previous.hidden=true;
      expanded=add(page,"div","","dash-card drill");
      content.hidden=true;
      button(expanded,previous?"← 返回列表":"← 返回概览",()=>{
        target.remove();expanded=previous;
        (previous||content).hidden=false;page.scrollTop=saved;
      });
      add(expanded,"h2",name+" · "+rows.length);
      const target=expanded;
      let offset=0;
      const more=button(target,"显示更多",batch);
      function batch(){
        for(const r of rows.slice(offset,offset+50)){
          if(renderRow)renderRow(target,r);
          else line(target,r.title,r.year||"年份未知",()=>see(r));
        }
        offset+=50;more.hidden=offset>=rows.length;target.appendChild(more);
      }
      batch();page.scrollTop=0;
    }
    for(const pane of page.querySelectorAll(".drill"))pane.remove();
    content.hidden=false;
    if(!items.length){
      const empty=card(content,"当前范围没有文献");
      add(empty,"p","请选择其他分类，或放宽时间、收藏和关键词条件。");
      button(empty,"调整筛选",filter,"primary");return;
    }
    if(tab===3){gap.explore(items,snapshot().source,()=>enter(0));return}
    function ready(fn){
      analyze(full).then(data=>{
        if(epoch!==token)return;
        orbitCommunityNames(data,labels);
        fn(data);
      }).catch(e=>{if(token===epoch&&e.message!=="cancelled")add(content,"p","分析失败 · "+e.message)});
    }
    if(tab){
      const panel=card(content,"正在计算研究社区…");
      ready(data=>{
        panel.remove();
        const grid=add(content,"div","","dash-grid analysis-grid");
        if(tab===1){
          orbitNetwork({grid,data,full,labels,selection,add,button,card,
            paper:key=>see(byID.get(key)),rank:key=>enter(2,key)});
          return;
        }
        const list=card(grid,"桥梁候选 · "+data.ranked.length),evidence=card(grid,"关联证据");
        const controls=add(list,"div","","filterbar"),rows=add(list,"div","","orbit-scroll");
        if(!data.ranked.length){
          add(list,"p","当前范围没有符合条件的桥梁论文。");
          add(evidence,"p","候选需存在跨社区关联，且邻居分布在至少两个社区。");
          return;
        }
        const ranks=new Map(data.ranked.map((r,i)=>[r.node.id,i+1]));
        bridgeID=[id,bridgeID,selection].find(key=>ranks.has(key))||data.ranked[0].node.id;
        if(ranks.get(bridgeID)>bridgeLimit)bridgeLimit=Infinity;
        function highlight(key){
          for(const b of rows.children){
            const active=b.dataset.key===key;
            b.classList.toggle("chosen",active);
            b.setAttribute("aria-pressed",String(active));
            if(active)rows.scrollTop=b.offsetTop;
          }
        }
        function select(key){
          bridgeID=key;
          orbitPanel({analysis:data,side:evidence,add,button,labels,leave:()=>enter(0),
            resume:{id:key},openGraph:openBridge,highlight,
            favorite:n=>({on:byID.get(n.id).starred,toggle:()=>toggleStar(n.id)}),
            locate:n=>locate(n.libraryID,n.key).catch(e=>add(evidence,"p",e.message)),
            openPaper:n=>see(byID.get(n.id))});
        }
        function ranking(){
          controls.replaceChildren();rows.replaceChildren();
          for(const n of [5,10,Infinity])button(controls,n===Infinity?"全部":"前 "+n,()=>{
            bridgeLimit=n;
            if(ranks.get(bridgeID)>n)bridgeID=data.ranked[0].node.id;
            ranking();
          },bridgeLimit===n?"active":"");
          data.ranked.slice(0,bridgeLimit).forEach((r,i)=>{
            const b=button(rows,"",()=>select(r.node.id),"row bridge-row");
            b.dataset.key=r.node.id;
            add(b,"small",String(i+1).padStart(2,"0")+"　"+r.score.toFixed(1)+" / 100　·　跨组 "+r.cross+" 条");
            add(b,"div",r.node.title);
            add(b,"small",r.community.title).style.color=r.community.color;
          });
          select(bridgeID);
        }
        ranking();
      });
      return;
    }
    const {years,terms,tagged,linked,stars}=orbitSummary(items,full);
    const metrics=add(content,"div","","dash-metrics");
    const pct=n=>Math.round(100*n/items.length)+"%";
    function metric(label,n,help,fn){
      const b=button(metrics,"",fn,"dash-card metric");
      add(b,"span",label);add(b,"strong",n);add(b,"small",help);
    }
    function termRow(parent,[tag,ps]){
      line(parent,tag,ps.length,()=>drill(tag,ps),ps.length/terms[0][1].length);
    }
    metric("文献总量",items.length,"标签覆盖率 "+pct(tagged),()=>drill("全部文献",items));
    metric("有效关键词",terms.length,terms.filter(([,ps])=>ps.length>1).length+" 个共享词",()=>drill("有效关键词",terms,termRow));
    metric("完整论文关联",full.edges.length,"覆盖 "+pct(linked.size)+" · 画布 "+drawn+" 条",()=>drill("论文关联",full.edges, (parent,{data:e})=>{
      const a=byID.get(e.source),b=byID.get(e.target);
      line(parent,a.title+" ↔ "+b.title,Math.round(100*e.weight)+"%",()=>drill(e.evidence.map(t=>labels.get(t)).join(" · "),[a,b]));
    }));
    metric("收藏论文",stars.length,"占比 "+pct(stars.length),()=>drill("收藏论文",stars));
    const grid=add(content,"div","","dash-grid");
    const yearCard=card(grid,"发表年份分布"),chart=add(yearCard,"div","","year-chart");
    const max=years.reduce((m,[,v])=>Math.max(m,v.length),1);
    for(const [year,ps] of years){
      const b=button(chart,"",()=>drill(year,ps),"year-bar");
      add(b,"b",ps.length);add(b,"i").style.height=Math.max(3,114*ps.length/max)+"px";add(b,"span",year);
    }
    const groups=card(grid,"研究社区");
    const freq=card(grid,"高频关键词");
    terms.slice(0,6).forEach(t=>termRow(freq,t));
    if(!terms.length)add(freq,"p","当前范围没有有效关键词");
    const bridge=card(grid,"桥梁候选 · 前五");
    const waiting=add(groups,"p","正在计算研究社区与桥梁…");
    ready(data=>{
      waiting.remove();
      const row=add(groups,"div","","group-row"),ring=add(row,"div","","ring");
      add(ring,"b",data.communities.length+" 个社区");
      const list=add(row,"div","","group-list"),parts=[];
      let sum=0;
      const groupsList=data.communities.slice();
      if(data.isolates)groupsList.push({title:"孤立论文",color:"#80899a",members:[...data.byID].filter(([,r])=>!r.community).map(([k])=>k)});
      for(const c of groupsList){
        const start=sum;sum+=100*c.members.length/items.length;
        parts.push(c.color+" "+start+"% "+sum+"%");
        const b=line(list,c.title,c.members.length,()=>drill(c.title,c.members.map(k=>byID.get(k))));
        b.style.borderLeft="3px solid "+c.color;
        if(c.members.includes(selection))b.title="当前选中论文所在分组";
      }
      ring.style.background="conic-gradient("+parts.join(",")+")";
      data.ranked.slice(0,5).forEach((r,i)=>line(bridge,(i+1)+"　"+r.node.title,r.score.toFixed(1),()=>enter(2,r.node.id),r.score/100,"#ffcf57"));
      if(!data.ranked.length)add(bridge,"p","当前范围没有符合条件的桥梁论文。");
      button(bridge,"查看榜单 ↗",()=>enter(2));
    });
  }
  desk.hidden=true;graphBtn.classList.add("on");
  return {enter,graph,active:()=>!desk.hidden,invalidate(){
    dirty=true;epoch++;
    if(!desk.hidden)render();
  }};
}

function orbitNetwork({grid,data,full,labels,selection,add,button,card,paper,rank}){
  const groups=data.communities,n=groups.length;
  const left=add(grid,"div","","network-left"),network=card(left,"社区关系网络");
  add(network,"p",n+" 个社区 · "+data.isolates+" 篇孤立论文 · "+full.edges.length+" 条完整关联");
  if(!n){add(network,"p","当前没有相连论文，可放宽筛选范围。");return}
  const {counts,pairs,max,get}=orbitPairs(data,full);
  const ranks=new Map(data.ranked.map((r,i)=>[r.node.id,i+1]));
  const code=c=>"C"+String(c.number).padStart(2,"0");
  const info=card(grid,"社区成员");
  info.classList.add("network-info");
  const scroll=add(network,"div","","network-scroll"),map=add(scroll,"div","","orbit-map");
  const radius=n===1?0:Math.max(100,n*16),size=radius*2+100;
  map.style.width=map.style.height=size+"px";
  const points=new Map(groups.map((c,i)=>{
    const theta=i*2*Math.PI/n-Math.PI/2;
    return [c,[size/2+radius*Math.cos(theta),size/2+radius*Math.sin(theta)]];
  }));
  for(const {a,b,edges} of pairs.values()){
    const [x,y]=points.get(a),[u,v]=points.get(b);
    const line=add(map,"i");
    line.style.cssText="left:"+x+"px;top:"+y+"px;width:"+Math.hypot(u-x,v-y)+"px;height:"+Math.min(9,Math.sqrt(edges.length))+"px;transform:rotate("+Math.atan2(v-y,u-x)+"rad)";
  }
  const nodes=new Map(),largest=groups.reduce((m,c)=>Math.max(m,c.members.length),1);
  for(const [c,[x,y]] of points){
    const b=button(map,code(c),()=>members(c),"orbit-node");
    nodes.set(c,b);
    add(b,"strong",c.members.length+" 篇");
    b.title=c.title;
    b.style.cssText="left:"+x+"px;top:"+y+"px;color:"+c.color+";width:"+(60+30*Math.sqrt(c.members.length/largest))+"px";
  }
  scroll.scrollLeft=(size-scroll.clientWidth)/2;
  add(network,"small","圆内为论文数，连线越粗表示跨组论文对越多。点击圆查看成员。");
  const matrix=card(left,"跨社区关联 · 论文对数");
  const table=add(add(matrix,"div","","network-scroll"),"table","","orbit-matrix");
  const header=add(table,"tr");add(header,"th","社区");
  for(const c of groups){
    const th=add(header,"th",code(c));th.style.color=c.color;th.title=c.title;
  }
  for(const a of groups){
    const row=add(table,"tr");
    const label=button(add(row,"th"),code(a)+" · "+a.title.split(" · ").slice(1).join(" · ").slice(0,18),()=>members(a));
    label.style.cssText="max-width:146px;overflow:hidden;text-overflow:ellipsis";
    label.title=a.title;label.style.color=a.color;
    for(const b of groups){
      const td=add(row,"td"),edges=get(a,b);
      if(!edges){td.textContent=a===b?"—":"0";continue}
      const cell=button(td,String(edges.length),()=>show(a,b,edges),"orbit-cell");
      cell.title=a.title+" ↔ "+b.title;
      cell.setAttribute("aria-label",cell.title+" · "+edges.length+" 对");
      cell.style.background="rgba(70,204,180,"+(.08+.42*Math.sqrt(edges.length/max))+")";
    }
  }
  let initial=true;
  function focus(a,b){
    for(const [c,node] of nodes)node.setAttribute("aria-pressed",String(c===a||c===b));
    info.replaceChildren();info.scrollTop=0;
    if(!initial&&grid.ownerDocument.defaultView.innerWidth<=1020)info.scrollIntoView({block:"nearest"});
    initial=false;
  }
  function entry(parent,id){
    const line=add(parent,"div","","orbit-entry");
    button(line,data.byID.get(id).node.title,()=>paper(id),"row");
    if(ranks.has(id)){
      const link=button(line,"桥梁榜 #"+ranks.get(id),()=>rank(id),"orbit-rank");
      link.dataset.key=id;
    }
  }
  function members(c){
    focus(c);
    add(info,"h3",c.title).style.color=c.color;
    const {inside,outside}=counts.get(c);
    add(info,"p",c.members.length+" 篇论文 · "+inside+" 条内部联系 · "+outside+" 条外部联系");
    add(info,"small",[...c.tags].sort((a,b)=>b[1]-a[1]).slice(0,4).map(([t])=>labels.get(t)).join(" · "));
    const ids=c.members.slice().sort((a,b)=>data.byID.get(b).bc-data.byID.get(a).bc);
    button(info,"在图谱中查看代表论文 ↗",()=>paper(ids[0]),"primary");
    for(const id of ids)entry(info,id);
  }
  function show(a,b,edges){
    focus(a,b);
    add(info,"h3",code(a)+" ↔ "+code(b)+" · "+edges.length+" 对");
    button(info,"← 返回社区",()=>members(a));
    let offset=0;
    const more=button(info,"显示更多",batch);
    function batch(){
      for(const e of edges.slice(offset,offset+40)){
        const pair=add(info,"div","","orbit-pair");
        const first=data.byID.get(e.source).community===a;
        entry(pair,first?e.source:e.target);
        add(pair,"small",(100*e.weight).toFixed(1)+"% · "+e.evidence.map(t=>labels.get(t)).join(" / "));
        entry(pair,first?e.target:e.source);
      }
      offset+=40;more.hidden=offset>=edges.length;info.appendChild(more);
    }
    batch();
  }
  members(data.byID.get(selection)?.community||groups[0]);
}
