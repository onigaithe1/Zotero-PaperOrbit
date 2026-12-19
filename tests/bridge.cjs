const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs")
const analyze=new Function(fs.readFileSync("plugin/bridge.js","utf8")+";return orbitAnalyze")()
function graph(n,pairs){
 return {nodes:Array.from({length:n},(_,i)=>({data:{id:String(i),tagIDs:[]}})),edges:pairs.map(([a,b,w=1])=>({data:{source:String(a),target:String(b),weight:w}}))}
}
test("Two cliques, connector and an isolate",async()=>{
 const edges=[[3,4,.4],[4,5,.4]]
 for(const start of [0,5])for(let i=start;i<start+4;i++)for(let j=start;j<i;j++)edges.push([i,j])
 const r=await analyze(graph(10,edges))
 assert.equal(r.communities.length,2)
 assert.equal(r.isolates,1)
 assert.equal(r.byID.get("4").bc,16)
 assert.equal(r.byID.get("4").participation,.5)
 assert.equal(r.ranked[0].node.id,"4")
 assert.equal(r.byID.get("9").score,0)
})
test("Equal shortest paths, reciprocal lengths and disconnected graphs",async()=>{
 const d=await analyze(graph(4,[[0,1],[0,2],[1,3],[2,3]]))
 for(const r of d.byID.values())assert.equal(r.bc,.5)
 for(const [w,bc] of [[.5,.5],[.25,1],[1,0]]){
  const g=await analyze(graph(3,[[0,1],[1,2],[0,2,w]]))
  assert.equal(g.byID.get("1").bc,bc)
 }
 assert.equal((await analyze(graph(0,[]))).ranked.length,0)
 assert.equal((await analyze(graph(5,[[0,1],[2,3]]))).ranked.length,0)
})
