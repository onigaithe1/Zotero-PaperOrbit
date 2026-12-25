/* Use the full collection to rule out known links, even outside a focused view. */
async function orbitGaps(items,collection,checkpoint){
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
          if(top.length<20||compare(pair,top[19])<0){
            top.push(pair);top.sort(compare);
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
  async function explore(items,collection,close){
    const panel=add(side,"div","","gap-panel");
    const label=key=>model.terms.get(key).label;
    function clear(title){
      panel.replaceChildren();side.scrollTop=0;
      button(panel,"×",close,"close");
      add(panel,"h2",title);
    }
    clear("关联空白");
    const status=add(panel,"p","正在分析关键词共现…");
    const active=()=>panel.isConnected;
    const checkpoint=async()=>{
      await new Promise(resolve=>setTimeout(resolve,0));
      if(!active())throw Error("cancelled");
    };
    let model;
    try{
      await checkpoint();
      model=await orbitGaps(items,collection,checkpoint);
    }catch(e){if(active())status.textContent="分析失败 · "+e.message;return}
    if(!active())return;
    const {adj,top,total,tags}=model;
    function ranking(){
      clear("关联空白");
      add(panel,"small",items.length+" 篇论文 · "+adj.size+" 个关键词 · "+total+" 个组合");
      add(panel,"p","两词在当前范围有共同邻居，但在整个分类中未共同出现。仅供选题检索，不能据此认定科研空白。");
      if(!total){add(panel,"p","没有符合条件的组合。可扩大时间范围或补充文献标签。");return}
      const help=block(panel,"推荐指数如何计算？");
      add(help,"p","共同邻居数、Adamic–Adar 和资源分配指数各除以本次最高值，等权平均后换算为百分制。后两项降低通用词的影响。分数仅用于本次排序，不是概率。");
      if(total>top.length)add(panel,"small","显示排名前 "+top.length+" 的组合");
      top.forEach((pair,i)=>{
        const row=button(panel,"",()=>detail(pair),"row gap-row");
        add(row,"b",pair.score.toFixed(1));
        add(row,"span",(i+1)+". "+label(pair.a)+" + "+label(pair.b));
        add(row,"small","共同邻居 "+pair.values[0]+" 个");
      });
    }
    function detail({a,b,values,score}){
      clear("关联依据");
      button(panel,"← 返回排名",ranking);
      add(panel,"h2",label(a)+" + "+label(b));
      add(panel,"small","推荐指数 "+score.toFixed(1)+" / 100");
      add(panel,"p","共同邻居 "+values[0]+" 个 · Adamic–Adar "+values[1].toFixed(3)+" · 资源分配 "+values[2].toFixed(3));
      add(panel,"p","展开共同关键词，查看两侧各自的支撑论文。点击标题可定位原条目。");
      const shared=[...adj.get(a)].filter(k=>adj.get(b).has(k)).sort((x,y)=>adj.get(x).size-adj.get(y).size);
      for(const k of shared){
        const section=block(panel,label(k)+" · 连接 "+adj.get(k).size+" 个词");
        section.ontoggle=()=>{
          if(!section.open||section.childElementCount>1)return;
          for(const term of [a,b]){
            add(section,"h3",label(term)+" + "+label(k));
            for(const p of items){
              const keys=tags.get(paperID(p));
              if(keys.has(term)&&keys.has(k))button(section,p.title,()=>locate(p.libraryID,p.key).catch(e=>add(section,"p",String(e))),"row");
            }
          }
        };
      }
      panel.querySelector("details").open=true;
    }
    ranking();
  }
  return {reading,explore};
}
