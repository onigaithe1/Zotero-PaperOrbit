const test=require("node:test")
const assert=require("node:assert/strict")
const {readFileSync}=require("node:fs")
const source=["analytics","communities","bridge"].map(name=>readFileSync("plugin/"+name+".js","utf8")).join("\n")
const {orbitAnalyze,orbitPairs,orbitCommunityKey,orbitCommunityPrefs,orbitCommunityScope}=new Function(source+
  ";return {orbitAnalyze,orbitPairs,orbitCommunityKey,orbitCommunityPrefs,orbitCommunityScope}")()

function model(sizes){
  const communities=sizes.map((size,i)=>{
    const c={number:i+1,members:Array.from({length:size},(_,k)=>i+"-"+k)}
    c.signature=orbitCommunityKey(c)
    return c
  })
  const byID=new Map(communities.flatMap(c=>c.members.map(id=>[id,{community:c}])))
  const edges=[]
  function connect(i,j,k=1){
    for(let t=0;t<k;t++)edges.push({data:{source:communities[i].members[0],target:communities[j].members[t],weight:(t+1)/10}})
  }
  connect(0,1,2);connect(0,2,1);connect(1,2,3)
  const relations=orbitPairs({communities,byID},{edges})
  const excluded=new Set()
  const scope=t=>orbitCommunityScope(communities,relations,excluded,t)
  return {communities,relations,scope,excluded}
}
test("threshold is strict, without top N truncation or replacement",()=>{
  const {scope,communities,excluded}=model([32,25,18,15,10,8,5,4,3,2])
  assert.deepEqual([0,3,5,10,20,32].map(t=>scope(t).visible.length),[10,8,6,4,2,0])
  excluded.add(communities[0].signature)
  assert.deepEqual(scope(5).visible.map(c=>c.number),[2,3,4,5,6])
  assert.equal(scope(5).papers,76)
  assert.equal(scope(32).edges,0)
  assert.equal(scope(0).visible.length,9)
  assert.equal(scope(5).visible.length,5)
})
test("visible counts use the induced community network; full counts and evidence remain intact",()=>{
  const {scope,communities:[a,b,c],relations,excluded}=model([4,5,6])
  const evidence=relations.get(b,c)
  assert.deepEqual(scope(5).visible,[c])
  assert.equal(scope(5).edges,0)
  assert.equal(scope(0).edges,6)
  assert.equal(scope(4).outside.get(c),3)
  assert.equal(relations.counts.get(c).outside,4)
  excluded.add(a.signature)
  assert.equal(scope(0).edges,3)
  assert.equal(scope(0).links[0].edges,evidence)
  excluded.add(b.signature);excluded.add(c.signature)
  assert.equal(scope(0).papers,0)
  assert.equal(scope(0).edges,0)
  assert.equal(orbitCommunityKey({number:99,members:a.members.slice().reverse()}),a.signature)
  assert.notEqual(orbitCommunityKey({number:1,members:b.members}),a.signature)
})
test("saved threshold is scoped to the active collection and survives reload",()=>{
  let collection="A"
  const store=new Map()
  const api={readCommunityPrefs:()=>store.get(collection),saveCommunityPrefs:v=>store.set(collection,v)}
  const prefs=orbitCommunityPrefs(api,assert.fail)
  prefs.save({threshold:5})
  collection="B";prefs.load()
  assert.equal(prefs.current.threshold,0)
  prefs.save({threshold:2})
  collection="A";prefs.load()
  assert.equal(prefs.current.threshold,5)
})
test("Louvain 4/5/6 fixture retains all three groups when only one meets the threshold",async()=>{
  const {indexPapers}=await import("../src/graph.mts")
  const fixture=[4,5,6].flatMap((size,i)=>Array.from({length:size},(_,j)=>({
    libraryID:1,key:i+"-"+j,title:"P"+i+j,tags:["group"+i,...(j===0?["common"]:[])]
  })))
  const full=indexPapers(fixture)(),data=await orbitAnalyze(full,async()=>{})
  const before=JSON.stringify(data.ranked)
  assert.deepEqual(data.communities.map(c=>c.members.length),[4,5,6])
  const scope=orbitCommunityScope(data.communities,orbitPairs(data,full),new Set(),5)
  assert.deepEqual(scope.visible.map(c=>c.members.length),[6])
  assert.equal(data.communities.length,3)
  assert.equal(JSON.stringify(data.ranked),before)
})

const {orbitMatrixValue,orbitMemberStats,orbitSortMembers}=new Function(source+
  ";return {orbitMatrixValue,orbitMemberStats,orbitSortMembers}")()
test("matrix counts, density and mean weight use separate denominators",()=>{
  const {relations}=model([4,5,6])
  const ab=relations.pairs.get("1:2")
  assert.equal(orbitMatrixValue("count",ab),2)
  assert.equal(orbitMatrixValue("density",ab),.1)
  assert.ok(Math.abs(orbitMatrixValue("mean",ab)-.15)<1e-12)
  assert.equal(orbitMatrixValue("mean",null),null)
  assert.equal(orbitMatrixValue("density",null),0)
})
test("member order distinguishes internal degree, strength, BC, stars and explicit unread tags",()=>{
  const group={}
  function sample(id,weights,bc,cross,paper){
    return orbitMemberStats({node:{id},bc,cross,community:group,
      neighbors:new Map([[group,weights.map(weight=>({weight}))]])},{tags:[],...paper})
  }
  const a=sample("a",[.1,.1,.1],3,1,{year:"2021"})
  const b=sample("b",[.9],7,2,{starred:true})
  const c=sample("c",[.3,.3],1,8,{year:"2025",rawTags:[{tag:"/unread"}]})
  const rows=[a,b,c]
  for(const [key,expected] of Object.entries({inside:a,strength:b,bc:b,cross:c,old:a,new:c,starred:b,unread:c})){
    const sorted=orbitSortMembers(rows,key)
    assert.equal(sorted[0],expected)
    if(key==="old"||key==="new")assert.equal(sorted[2],b)
  }
  assert.deepEqual(rows,[a,b,c])
})

const {orbitStyleMatches,orbitDecorate}=new Function(source+";return {orbitStyleMatches,orbitDecorate}")()
test("custom identity follows papers, never a reused community number",()=>{
  const style={name:"Multirate",color:"#1256bc",members:["a","b","c","d","e"]}
  const a={number:1,members:["f","g","h"],tags:new Map([["t:x",1]])}
  const b={number:2,members:["b","e","d","c"],tags:new Map([["t:y",1]])}
  const data={communities:[a,b]}
  const prefs={current:{styles:[style]}}
  orbitDecorate(data,new Map(),prefs)
  assert.notEqual(a.name,style.name)
  assert.equal(b.color,style.color)
  assert.equal(b.name,style.name)
  b.members=["b","e","d"]
  orbitDecorate(data,new Map(),prefs)
  assert.equal(b.match.apply,false)
  assert.equal(b.name,"y")
  assert.notEqual(b.color,style.color)
  assert.deepEqual(style.members,["a","b","c","d","e"])
})
test("ambiguous and split matches require confirmation; disjoint groups get no prompt",()=>{
  const members=["a","b","c","d","e"]
  const style={members}
  const group={members:members.slice(0,4)}
  const duplicate={members:[...members.slice(0,4),"f"]}
  assert.equal(orbitStyleMatches([group],[style,duplicate]).get(group).apply,false)
  const split=[{members:members.slice(0,3)},{members:members.slice(3)}]
  assert.ok([...orbitStyleMatches(split,[style]).values()].every(m=>!m.apply))
  assert.equal(orbitStyleMatches([{members:["z"]}],[style]).size,0)
})
