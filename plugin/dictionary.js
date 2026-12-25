function orbitDictionary(){
  return {version:1,format:true,aliases:[],ignored:[]};
}

function orbitNormalize(raw,dict){
  const presets=[
    ["Zero-Shot Learning","ZeroShot","ZSL"],
    ["Soft Sensor","Soft Sensors"],
    ["Variational Autoencoder","VAE","Variational Autoencoders"],
    ["Principal Component Analysis","PCA"],
    ["Multirate"],
    ["Large Language Model","LLM","LLMs","Large Language Models"],
    ["Fault Detection and Diagnosis","FDD"],
    ["Physics-Informed Neural Network","PINN","PINNs","Physics-Informed Neural Networks"]
  ];
  const clean=s=>s.trim().toLowerCase();
  const valid=s=>typeof s==="string"&&clean(s)&&!["/read","/unread","/star"].includes(clean(s));
  if(dict?.version!==1||typeof dict.format!=="boolean"||
    ![dict.aliases,dict.ignored].every(rows=>Array.isArray(rows)&&rows.every(pair=>
      Array.isArray(pair)&&pair.length===2&&pair.every(valid))))throw Error("词典格式无效，或包含保留标签");
  // Strip separators inside words only. Preserve signs, punctuation and numeric ranges.
  const key=s=>dict.format?clean(s).replace(/(?<=\p{L})[\s‐‑‒–—−-]+(?=\p{L})/gu,""):clean(s);
  const names=new Map(),links=new Map(),counts=new Map();
  if(dict.format)for(const [name] of presets)names.set(key(name),name);
  for(const [from,to] of dict.aliases){
    const a=key(from),b=key(to);
    if(a===b)throw Error(from+" 与 "+to+" 已等价，请移除重复规则或关闭格式统一");
    if(links.has(a))throw Error(from+" 已有规则，请先删除原规则");
    links.set(a,b);names.set(b,to.trim());
  }
  const roots=new Map();
  function root(k){
    const path=new Set();
    while(links.has(k)&&!roots.has(k)){
      if(path.has(k))throw Error("别名不能循环指向，请检查规则");
      path.add(k);k=links.get(k);
    }
    k=roots.get(k)||k;
    for(const a of path)roots.set(a,k);
    return k;
  }
  for(const k of links.keys())root(k);
  for(const tags of raw){
    const seen=new Set();
    for(const {tag} of tags){
      if(!valid(tag)||seen.has(clean(tag)))continue;
      const id=clean(tag),k=key(tag);
      seen.add(id);
      if(!names.has(k))names.set(k,tag.trim());
      if(!counts.has(id))counts.set(id,{name:tag.trim(),count:0});
      counts.get(id).count++;
    }
  }
  const resolve=s=>names.get(root(key(s)))||s.trim();
  const totals=new Map();
  const papers=raw.map(tags=>{
    const unique=new Map();
    for(const t of tags){
      if(!valid(t.tag))continue;
      const tag=resolve(t.tag);
      if(unique.has(tag))continue;
      unique.set(tag,{...t,tag});
      totals.set(tag,(totals.get(tag)||0)+1);
    }
    return [...unique.values()];
  });
  function suggestions(){
    const hidden=new Set(dict.ignored.map(([a,b])=>JSON.stringify([key(a),key(b)])));
    const found=new Map(),available=new Map([...totals.keys()].map(s=>[key(s),s]));
    const offer=(a,b,reason)=>{
      const from=available.get(key(a)),to=resolve(b);
      if(!from||key(from)===key(to)||hidden.has(JSON.stringify([key(from),key(to)])))return;
      const id=JSON.stringify([key(from),key(to)]);
      if(!found.has(id))found.set(id,{from,to,reason});
    };
    for(const [to,...terms] of presets)for(const from of terms)offer(from,to,"专业词典");
    for(const name of totals.keys()){
      const words=name.match(/[a-z0-9]+/gi)||[];
      if(words.length>=2){
        const initials=words.filter(w=>!/^(of|and|the|for|in)$/i.test(w)).map(w=>w[0]).join("");
        if(initials.length>=2)offer(initials,name,"首字母");
      }
      if(/[a-z]{3}s$/i.test(name)&&!/(ss|is|us)$/i.test(name)){
        const single=name.slice(0,-1);
        if(available.has(key(single)))offer(name,single,"单复数");
      }
    }
    return [...found.values()];
  }
  return {papers,counts,totals,resolve,suggestions};
}

function orbitManager({root,head,button,add,raw,api,state,commit}){
  const dialog=add(root,"dialog","","dictionary");
  add(root,"style",`
    .dictionary{color:#e6eaf3;background:#1e222b;border:1px solid #434c59;border-radius:14px;width:min(650px,88vw);padding:20px;box-shadow:0 16px 60px #0007}
    .dictionary::backdrop{background:#080d1580}
    .dictionary h2{margin:0 0 5px}.dictionary p{color:#b8c2ce;margin:6px 0}
    .dictionary input[type=text]{background:#161b22;border:1px solid #475363;border-radius:6px;padding:8px;color:inherit;font:inherit;flex:1;min-width:85px}
    .dictionary input[type=checkbox]{accent-color:var(--mint)}
    .dict-bar,.dict-row{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-top:10px}
    .dict-row{flex-wrap:nowrap;border-bottom:1px solid var(--line);padding:6px 2px;margin:0}
    .dict-row span,.dict-bar span{flex:1;overflow-wrap:anywhere}
    .dict-list{height:min(32vh,290px);overflow:auto;margin:8px 0}
    .dict-row button{padding:3px 9px}
    .dictionary .notice{color:#ffc993;min-height:1.5em}
    .dictionary button:disabled{opacity:.5;cursor:default}
  `);
  button(head,"关键词管理",()=>{
    draft=state.current;history=[];tab=0;from.value=to.value="";
    render();dialog.showModal();
  },"dict-launch");
  let draft,history,tab,model;
  const bar=()=>add(dialog,"div","","dict-bar");
  button(dialog,"×",()=>dialog.close(),"close");
  add(dialog,"h2","关键词管理");
  add(dialog,"p","按当前分类发现候选。保存后应用于本机所有分类，不改写 Zotero 标签。");
  const summary=add(dialog,"small");
  const settings=bar(),format=add(settings,"input");format.type="checkbox";
  format.id="dict-format";add(settings,"label","自动统一字母间的空格、连字符与连写").htmlFor=format.id;
  format.onchange=()=>edit({...draft,format:format.checked});
  const manual=bar();
  function field(hint){
    const input=add(manual,"input");input.type="text";input.placeholder=hint;
    input.setAttribute("aria-label",hint);return input;
  }
  const from=field("别名，如 VAE");add(manual,"b","→");const to=field("标准词，如 Variational Autoencoder");
  button(manual,"添加别名",()=>{
    if(edit({...draft,aliases:[...draft.aliases,[from.value.trim(),to.value.trim()]]},1))from.value=to.value="";
  },"dict-add");
  const tabs=bar(),list=add(dialog,"div","","dict-list"),actions=bar();
  const notice=add(dialog,"p","","notice");
  const footer=bar();
  function edit(next,page=tab){
    try{orbitNormalize([],next)}
    catch(e){notice.textContent=e.message;format.checked=draft.format;return false}
    history.push(draft);if(history.length>50)history.shift();draft=next;tab=page;render();return true;
  }
  const undo=button(footer,"撤销",()=>{
    draft=history.pop()||state.previous;render();
  },"dict-undo");
  function fileAction(save){
    return async()=>{
      try{
        const data=await api.dictionaryFile(save?JSON.stringify(draft,null,2):null);
        if(save&&data===true)notice.textContent="已导出当前预览词典";
        if(!save&&data!=null&&edit(JSON.parse(data),1))notice.textContent="已载入词典预览。保存后将替换当前规则。";
      }catch(e){notice.textContent="词典操作失败 · "+e.message}
    };
  }
  button(footer,"导入 JSON",fileAction(false));
  button(footer,"导出 JSON",fileAction(true));
  add(footer,"span");
  button(footer,"取消",()=>dialog.close());
  const save=button(footer,"保存并应用",()=>{
    try{
      const next={current:draft,previous:state.current};
      api.saveDictionary(JSON.stringify(next));
      state=next;commit(model,draft);dialog.close();
    }catch(e){notice.textContent=e.message}
  },"primary");
  function render(){
    model=orbitNormalize(raw,draft);
    const {counts,totals,resolve}=model;
    const candidates=model.suggestions();
    const variants=[...counts.values()].filter(v=>v.name!==resolve(v.name));
    summary.textContent="原始关键词 "+counts.size+" 个　→　统一后 "+totals.size+" 个";
    format.checked=draft.format;
    undo.disabled=!history.length&&(!state.previous||draft===state.previous);
    save.disabled=draft===state.current;
    notice.textContent=save.disabled?"候选需手动勾选。存在歧义时可选择忽略。":"尚未保存。应用后会清空关键词筛选并重新建图。";
    tabs.replaceChildren();list.replaceChildren();actions.replaceChildren();list.scrollTop=0;
    const pages=[candidates,draft.aliases,variants,draft.ignored];
    ["待确认","别名规则","统一明细","已忽略"].forEach((title,i)=>{
      button(tabs,title+" "+pages[i].length,()=>{tab=i;render()},i===tab?"active":"");
    });
    const rows=pages[tab];
    if(!rows.length)add(list,"p",tab===0?"当前分类没有待确认的组合，也可以手动添加别名。":"暂无记录");
    const checked=new Set();
    rows.forEach((pair,i)=>{
      const row=add(list,tab===0?"label":"div","","dict-row");
      if(tab===0){
        const box=add(row,"input");box.type="checkbox";
        box.onchange=()=>box.checked?checked.add(pair):checked.delete(pair);
        add(row,"span",pair.from+" · "+totals.get(pair.from)+" 篇　→　"+pair.to+" · "+(totals.get(pair.to)||0)+" 篇");
        add(row,"small",pair.reason);
      }else if(tab===2){
        add(row,"span",pair.name+" · "+pair.count+" 篇　→　"+resolve(pair.name)+" · "+totals.get(resolve(pair.name))+" 篇");
      }else{
        const key=tab===1?"aliases":"ignored";
        add(row,"span",pair.join("　→　"));
        button(row,tab===1?"删除":"恢复",()=>edit({...draft,[key]:rows.filter((_,n)=>n!==i)}));
      }
    });
    if(tab===0&&rows.length){
      for(const [label,key] of [["忽略","ignored"],["确认合并","aliases"]]){
        button(actions,label,()=>{
          if(!checked.size){notice.textContent="请先勾选候选项";return}
          edit({...draft,[key]:draft[key].concat([...checked].map(p=>[p.from,p.to]))});
        },key==="aliases"?"primary":"");
      }
    }
  }
}
