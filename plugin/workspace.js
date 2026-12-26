function orbitWorkspace({dictionary,toggleStar,root,main,add,button,snapshot,analyze,openPaper,openBridge,openGroups,filter,pause,locate,actionsAPI,prefs,notify,saveGraph,restoreGraph,updateColors}){
  const switcher=add(root,"nav","","space-switch");
  switcher.setAttribute("aria-label","工作空间");
  function space(label,cls,fn,path){
    const b=button(switcher,"",fn,cls);
    b.setAttribute("aria-label",label);
    const ns="http://www.w3.org/2000/svg";
    const svg=root.ownerDocument.createElementNS(ns,"svg");
    svg.setAttribute("aria-hidden","true");svg.setAttribute("viewBox","0 0 24 24");
    const glyph=root.ownerDocument.createElementNS(ns,"path");
    glyph.setAttribute("d",path);svg.appendChild(glyph);b.appendChild(svg);
    return b;
  }
  const graphBtn=space("星图","space-graph",graph,
    "M6 2l1.3 3.7L11 7 7.3 8.3 6 12 4.7 8.3 1 7l3.7-1.3ZM10.5 7.5l7-2M20 7l-3 9m-3.5 2-7-2M8 10l6 6M20 2v5m-2.5-2.5h5M16 14l1.2 3L20 18l-2.8 1L16 22l-1.2-3L12 18l2.8-1ZM4 14v4m-2-2h4");
  const insightsBtn=space("观测站","space-insights",()=>enter(),
    "M5 9 18 2l3.1 7L7.3 14ZM17 3l3 6M5 10l-3 1.5 1.2 3 3-1.5M11 13v2m0 0-5 7m5-7 5 7m-5-7v7");
  const desk=add(root,"div","","desk"),rail=add(desk,"nav","","rail");
  const titles=["文献概览","社区分析","桥梁论文","关联空白"];
  const source=button(root,"",goBack,"source-back");
  source.hidden=true;
  const links=titles.map((label,i)=>button(rail,label,()=>enter(i,null,true),i===3?"gap-launch":""));
  const graphLink=button(rail,"← 返回星图",graph);
  graphLink.style.marginTop="auto";
  // One live view per page. Each view retains its controls and list nodes while
  // detached; only an actual change of the data snapshot discards those nodes.
  const screens=new Map(),pages=[];
  function follow(next,id){
    if(tab!==next)pages.push({tab,context:screens.get(tab)?.state.context});
    enter(next,id);
  }
  function pageBack(){
    const previous=pages.pop();
    if(previous)enter(previous.tab);
  }
  function stepBack(){
    if(root.querySelector("dialog[open],.advanced:not([hidden]),.dictionary[open]"))return false;
    if(desk.hidden){
      const detail=main.querySelector("aside:not([hidden]) .detail-back");
      if(detail)detail.click();
      else if(origin)goBack();
      else return false;
    }else{
      const local=activePage.querySelector(".community-chart.enlarged .network-expand,.drill:not([hidden]) .drill-back,.pair-back");
      if(local)local.click();
      else if(pages.length)pageBack();
      else graph();
    }
    return true;
  }
  function shortcut(event){
    if(event.defaultPrevented||event.isComposing)return;
    const keyboard=event.type==="keydown";
    if(keyboard){
      if(event.key==="Escape"){
        activePage?.querySelector(".community-chart.enlarged .network-expand")?.click();
        return;
      }
      if(event.key!=="ArrowLeft"||!event.altKey||event.ctrlKey||event.metaKey||event.shiftKey||event.repeat)return;
    }else if(event.button!==3)return;
    if(stepBack()){event.preventDefault();event.stopPropagation()}
  }
  root.addEventListener("keydown",shortcut,true);
  root.addEventListener("mousedown",shortcut,true);
  root.addEventListener("auxclick",e=>{if(e.button===3)e.preventDefault()},true);
  let tab=0,epoch=0,origin=null,activePage=null;
  const scrollables=".network-info,.network-scroll,.orbit-scroll,.community-options,.community-chips,.group-list,.gap-evidence,.analysis-grid>.dash-card,.year-chart";
  function scrollState(page){
    return [page,...page.querySelectorAll(scrollables)];
  }
  function remember(){
    const screen=screens.get(tab);
    if(screen?.page===activePage&&activePage&&!desk.hidden){
      screen.scroll=scrollState(activePage).map(el=>[el.scrollTop,el.scrollLeft]);
    }
  }
  function resume(screen){
    if(!screen.scroll||screen.page!==activePage||desk.hidden)return;
    scrollState(screen.page).forEach((el,i)=>{
      const pos=screen.scroll[i];
      if(pos){el.scrollTop=pos[0];el.scrollLeft=pos[1]}
    });
  }
  function display(active){
    desk.hidden=!active;main.inert=active;
    root.classList.toggle("inspecting",active);
    for(const [b,on] of [[graphBtn,!active],[insightsBtn,active]]){
      b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
    }
    pause(active);
  }
  function graph(){
    remember();display(false);
  }
  function jump(open,context=screens.get(tab).state.context){
    origin={tab,graph:saveGraph()};
    source.replaceChildren();
    add(source,"b","← 返回"+titles[tab]);
    if(context)add(source,"span",context);
    source.hidden=false;
    graph();
    open();
  }
  function goBack(){
    if(!origin)return;
    const previous=origin;
    source.hidden=true;origin=null;
    if(previous.graph)restoreGraph(previous.graph);
    enter(previous.tab);
  }
  function enter(next=tab,id=null,explicit=false){
    // A normal workspace switch keeps the latest graph. Only the explicit
    // source action rewinds the temporary drill-through.
    if(origin){origin=null;source.hidden=true}
    if(explicit||id&&next===1)pages.length=0;
    remember();
    const screen=screens.get(next)||{state:{}};
    screens.set(next,screen);
    if(id||explicit&&tab===next&&screen.state.drills?.length){
      screen.dispose?.();screen.page=null;screen.scroll=null;
      if(next===0)screen.state.drills=[];
    }
    if(activePage!==screen.page)activePage?.remove();
    tab=next;
    display(true);
    if(screen.page){
      activePage=screen.page;
      if(!activePage.isConnected)desk.appendChild(activePage);
      resume(screen);
    }else{
      activePage=screen.page=add(desk,"div","","dash-page");
      render(screen,id);
    }
    const back=activePage.querySelector(".page-back");
    const previous=pages.at(-1);
    back.hidden=!previous;
    if(previous){
      back.textContent="← 返回"+titles[previous.tab];
      back.title=previous.context||titles[previous.tab];
    }
    links.forEach((b,i)=>b.classList.toggle("active",i===tab));
  }
  function invalidate(changed=false){
    remember();
    epoch++;
    for(const screen of screens.values()){screen.dispose?.();screen.dispose=null}
    if(changed){
      pages.length=0;screens.clear();source.hidden=true;origin=null;
    }else{
      for(const screen of screens.values())screen.page=null;
    }
    activePage?.remove();activePage=null;
    if(!desk.hidden)enter(tab);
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
  function render(screen,id){
    const {page,state}=screen;
    const token=epoch,section=tab;
    const top=add(page,"div","","dash-top");
    button(top,"",pageBack,"page-back");
    add(top,"h2",titles[section]);
    const scope=button(top,"",filter,"scope");
    const content=add(page,"div","","dashboard");
    const {items,full,labels,range,drawn,selection}=snapshot();
    const byID=new Map(items.map(p=>[paperID(p),p]));
    scope.textContent=range+" · "+items.length+" 篇  ⌄";
    scope.title="调整高级筛选";
    function see(p){jump(()=>openPaper(paperID(p)))}
    let expanded=null;
    const path=state.drills??=[];
    const savedPath=path.slice();
    const drills=new Map();
    function drill(name,rows,renderRow,key=name){
      const previous=expanded,saved=page.scrollTop;
      if(previous)previous.hidden=true;
      const step={key,name,loaded:0,scroll:savedPath[path.length]?.scroll??saved};
      path.push(step);state.context=name;
      expanded=add(page,"div","","dash-card drill");
      content.hidden=true;
      button(expanded,previous?"← 返回列表":"← 返回概览",()=>{
        target.remove();expanded=previous;
        path.pop();state.context=path.at(-1)?.name;
        (previous||content).hidden=false;page.scrollTop=step.scroll;
      },"drill-back");
      add(expanded,"h2",name+" · "+rows.length);
      const target=expanded;
      const more=button(target,"显示更多",()=>batch(50));
      function batch(limit){
        for(const r of rows.slice(step.loaded,step.loaded+limit)){
          if(renderRow)renderRow(target,r);
          else line(target,r.title,r.year||"年份未知",()=>see(r));
        }
        step.loaded=Math.min(rows.length,step.loaded+limit);
        more.hidden=step.loaded>=rows.length;target.appendChild(more);
      }
      batch(Math.max(50,savedPath[path.length-1]?.loaded||0));page.scrollTop=0;
    }
    function drillAction(key,name,rows,renderRow){
      const open=()=>drill(name,rows,renderRow,key);
      drills.set(key,open);return open;
    }
    function restorePath(){
      path.length=0;
      for(const {key} of savedPath){
        if(!drills.has(key)){notify("当前范围内已找不到原统计项目。");break}
        drills.get(key)();
      }
      savedPath.length=0;
      resume(screen);
    }
    if(section===3){
      const gap=orbitInsights({add,button,side:content,actionsAPI,locate});
      gap.explore(items,snapshot().source,()=>enter(0),dictionary(),see,state,()=>epoch===token,notify)
        .then(()=>resume(screen));
      return;
    }
    if(!items.length&&section!==1){
      const empty=card(content,"当前范围没有文献");
      add(empty,"p","请选择其他分类，或放宽时间、收藏和关键词条件。");
      button(empty,"调整筛选",filter,"primary");return;
    }
    function ready(fn){
      analyze(full).then(data=>{
        if(epoch!==token||screen.page!==page)return;
        orbitDecorate(data,labels,prefs);
        fn(data);resume(screen);
      }).catch(e=>{if(token===epoch&&e.message!=="cancelled")add(content,"p","分析失败 · "+e.message)});
    }
    if(section){
      const panel=card(content,"正在计算研究社区…");
      ready(data=>{
        panel.remove();
        if(section===1){
          if(id){const c=data.byID.get(id)?.community;state.member=c?orbitCommunityKey(c):null;state.pair=null}
          screen.dispose=orbitCommunityPage({changeStyle(){
            orbitDecorate(data,labels,prefs);
            updateColors(data);
            invalidate();
          },records:byID,content,data,full,labels,selection:id||selection,add,button,card,state,prefs,notify,
            explore:(groups,highlight)=>jump(()=>openGroups(groups,highlight),groups.length>4?groups.length+" 个社区":groups.map(orbitCommunityCode).join(" · ")),
            paper:key=>see(byID.get(key)),rank:key=>follow(2,key)});
          return;
        }
        const grid=add(content,"div","","dash-grid analysis-grid");
        let bridgeID=state.bridgeID,bridgeLimit=state.limit||5;
        const list=card(grid,"桥梁候选 · "+data.ranked.length),evidence=card(grid,"关联证据");
        const controls=add(list,"div","","filterbar"),rows=add(list,"div","","orbit-scroll");
        if(!data.ranked.length){
          add(list,"p","当前范围没有符合条件的桥梁论文。");
          add(evidence,"p","候选需存在跨社区关联，且邻居分布在至少两个社区。");
          return;
        }
        const ranks=new Map(data.ranked.map((r,i)=>[r.node.id,i+1]));
        if(bridgeID&&!id&&!ranks.has(bridgeID))notify("此前查看的论文已不在当前榜单。");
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
          state.bridgeID=bridgeID=key;state.context="第 "+ranks.get(key)+" 名";
          orbitPanel({analysis:data,side:evidence,add,button,labels,leave:()=>pages.length?pageBack():enter(0),
            resume:{id:key},openGraph:key=>jump(()=>openBridge(key)),highlight,
            favorite:n=>({on:byID.get(n.id).starred,toggle:()=>toggleStar(n.id)}),
            locate:n=>locate(n.libraryID,n.key).catch(e=>add(evidence,"p",e.message)),
            openPaper:n=>see(byID.get(n.id))});
        }
        function ranking(){
          state.limit=bridgeLimit;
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
      line(parent,tag,ps.length,drillAction("term:"+tag,tag,ps),ps.length/terms[0][1].length);
    }
    metric("文献总量",items.length,"标签覆盖率 "+pct(tagged),drillAction("all","全部文献",items));
    metric("有效关键词",terms.length,terms.filter(([,ps])=>ps.length>1).length+" 个共享词",drillAction("terms","有效关键词",terms,termRow));
    metric("完整论文关联",full.edges.length,"覆盖 "+pct(linked.size)+" · 画布 "+drawn+" 条",drillAction("edges","论文关联",full.edges, (parent,{data:e})=>{
      const a=byID.get(e.source),b=byID.get(e.target);
      line(parent,a.title+" ↔ "+b.title,Math.round(100*e.weight)+"%",drillAction("pair:"+JSON.stringify([e.source,e.target].sort()),e.evidence.map(t=>labels.get(t)).join(" · "),[a,b]));
    }));
    metric("收藏论文",stars.length,"占比 "+pct(stars.length),drillAction("stars","收藏论文",stars));
    const grid=add(content,"div","","dash-grid");
    const yearCard=card(grid,"发表年份分布"),chart=add(yearCard,"div","","year-chart");
    const max=years.reduce((m,[,v])=>Math.max(m,v.length),1);
    for(const [year,ps] of years){
      const b=button(chart,"",drillAction("year:"+year,year,ps),"year-bar");
      add(b,"b",ps.length);add(b,"i").style.height=Math.max(3,114*ps.length/max)+"px";add(b,"span",year);
    }
    const groups=card(grid,"研究社区");
    const freq=card(grid,"高频关键词");
    terms.slice(0,6).forEach(t=>termRow(freq,t));
    if(!terms.length)add(freq,"p","当前范围没有有效关键词");
    const bridge=card(grid,"桥梁候选 · 前五");
    const waiting=add(groups,"p","正在计算研究社区与桥梁…");
    if(!savedPath[0]?.key.startsWith("group:"))restorePath();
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
        const b=line(list,c.title,c.members.length,drillAction("group:"+orbitCommunityKey(c),c.title,c.members.map(k=>byID.get(k))));
        b.style.borderLeft="3px solid "+c.color;
        if(c.members.includes(selection))b.title="当前选中论文所在分组";
      }
      if(savedPath.length)restorePath();
      ring.style.background="conic-gradient("+parts.join(",")+")";
      data.ranked.slice(0,5).forEach((r,i)=>line(bridge,(i+1)+"　"+r.node.title,r.score.toFixed(1),()=>follow(2,r.node.id),r.score/100,"#ffcf57"));
      if(!data.ranked.length)add(bridge,"p","当前范围没有符合条件的桥梁论文。");
      button(bridge,"查看榜单 ↗",()=>follow(2));
    });
  }
  desk.hidden=true;graphBtn.classList.add("on");
  graphBtn.setAttribute("aria-pressed","true");insightsBtn.setAttribute("aria-pressed","false");
  return {enter,graph,active:()=>!desk.hidden,invalidate};
}
