const test = require("node:test")
const assert = require("node:assert/strict")
const source = require("node:fs").readFileSync("plugin/analytics.js","utf8")
const load = new Function("orbitAnalyze",source+";return {orbitSummary,orbitAnalysisCache}")

test("overview counts all associations including edges omitted on canvas",async()=>{
  const {indexPapers}=await import("../src/graph.mts")
  const papers=Array.from({length:500},(_,i)=>({
    key:String(i),libraryID:1,title:String(i),tags:[{tag:"common"}],
    year:i?"2025":"",starred:i===4
  }))
  const full=indexPapers(papers)()
  const stats=load().orbitSummary(papers,full)
  assert.equal(full.edges.length,124750)
  assert.equal(stats.linked.size,500)
  assert.equal(stats.terms[0][1].length,500)
  assert.deepEqual(stats.stars,[papers[4]])
  assert.deepEqual(stats.years.map(([k,v])=>[k,v.length]),[["2025",499],["年份未知",1]])
})

test("workspaces share analysis until the scope changes",async()=>{
  const cache=load(async(view,tick)=>{await tick();return view}).orbitAnalysisCache()
  const view={}, task=cache.get(view)
  assert.equal(cache.get(view),task)
  cache.clear()
  await assert.rejects(task,/cancelled/)
  assert.equal(await cache.get(view),view)
  const next={}
  assert.equal(await cache.get(next),next)
})

const pairs = new Function(source+";return orbitPairs")()
test("community matrix counts each undirected pair once and preserves evidence",()=>{
  const [a,b,c]=[1,2,3].map(number=>({number}))
  const data={communities:[a,b,c],byID:new Map([a,a,b,c,null].map((community,i)=>[i,{community}]))}
  const edges=[[0,1],[0,2],[2,1],[2,3]].map(([source,target])=>({data:{source,target,evidence:["x"]}}))
  const matrix=pairs(data,{edges})
  assert.deepEqual(matrix.counts.get(a),{inside:1,outside:2})
  assert.deepEqual(matrix.counts.get(b),{inside:0,outside:3})
  assert.equal(matrix.get(a,b),matrix.get(b,a))
  assert.equal(matrix.get(b,a)[1],edges[2].data)
  assert.equal(matrix.get(a,c),undefined)
  assert.equal(matrix.max,2)
  assert.equal(matrix.pairs.size,2)
})
test("isolated papers and internal edges create no cross-community links",()=>{
  const a={number:1}
  for(const communities of [[],[a]]){
    const byID=new Map([[0,{community:a}],[1,{community:a}]])
    const edges=communities.length?[{data:{source:0,target:1}}]:[]
    assert.equal(pairs({communities,byID},{edges}).pairs.size,0)
  }
})
