const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs")
const gaps=new Function(fs.readFileSync("plugin/filter.js","utf8")+"\n"+fs.readFileSync("plugin/insights.js","utf8")+";return orbitGaps")()
const fixture=rows=>rows.map((tags,key)=>({key,libraryID:1,tags:tags.map(tag=>({tag}))}))
const run=(rows,n=rows.length)=>gaps(fixture(rows).slice(0,n),fixture(rows),async()=>{})
test("two distinct common neighbors, duplicate labels, generic tags and exact weights",async()=>{
 const model=await run([["A","X"," x ","/read"],["B","X","/star"],["A","Y"],["b","Y"],["X","C","/unread"]])
 const ab=model.top.find(p=>p.a==="a"&&p.b==="b")
 assert.equal(ab.values[0],2)
 assert.equal(ab.values[1],1/Math.log(3)+1/Math.log(2))
 assert.equal(ab.values[2],1/3+1/2)
 assert.equal(model.adj.size,5)
 assert.ok(model.top.every(p=>p.score<=100&&p.score>0&&!model.adj.get(p.a).has(p.b)))
})
test("exclude observed pairs even outside the selected time or focus scope",async()=>{
 const rows=[["A","X"],["B","X"],["a"," b "]]
 assert.equal((await run(rows,2)).total,0)
 assert.equal((await run(rows)).total,0)
 assert.equal((await run([])).total,0)
})
test("a specific shared term outweighs a generic term with the same count",async()=>{
 const m=await run([["A","X"],["B","X"],["C","Y"],["D","Y"],["E","Y"]])
 assert.equal(m.total,4)
 assert.equal(m.top[0].score,100)
 assert.ok(m.top[0].score>m.top[1].score)
})
test("return twenty unique pairs and count all candidates",async()=>{
 const m=await run(Array.from({length:12},(_,i)=>["shared","k"+i]))
 assert.equal(m.total,66)
 assert.equal(m.top.length,20)
 assert.equal(new Set(m.top.map(v=>JSON.stringify([v.a,v.b]))).size,20)
})

const query=new Function(fs.readFileSync("plugin/insights.js","utf8")+";return orbitQuery")()
const normalize=new Function(fs.readFileSync("plugin/dictionary.js","utf8")+";return orbitNormalize")()
test("gap queries use only confirmed aliases and observed forms",()=>{
 const raw=fixture([["Multi-rate","Multirate","multi-Rate","VAE","VQ-VAE"]]).map(p=>p.tags)
 const rules={version:1,format:true,ignored:[],aliases:[["VAE","Variational Autoencoder"],["VAEs","VAE"]]}
 assert.equal(query(["Multirate","Variational Autoencoder"],normalize(raw,rules),rules),
  '("Multirate" OR "Multi-rate") AND ("Variational Autoencoder" OR "VAE" OR "VAEs")')
 rules.aliases=[]
 assert.equal(query(["VAE","C++"],normalize(raw,rules),rules),'("VAE") AND ("C++")')
})
test("saved combinations outside top twenty retain current evidence",async()=>{
 const data=fixture(Array.from({length:10},(_,i)=>["Topic"+i,"Shared"]))
 const saved=new Map([["topic8",new Map([["topic9",null]])]])
 const result=await gaps(data,data,async()=>{},saved)
 assert.equal(result.top.length,20)
 assert.ok(!result.top.some(p=>p.a==="topic8"))
 assert.equal(saved.get("topic8").get("topic9").values[0],1)
})
