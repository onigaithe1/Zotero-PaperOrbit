const fs=require("node:fs"),{readFileSync}=fs,assert=require("node:assert/strict"),makeCatalog=new Function(readFileSync("plugin/filter.js","utf8")+";return makeCatalog")()

const neighborhood=new Function(readFileSync("plugin/filter.js","utf8")+";return starNeighborhood")()
const stars=["/star,x","x,y","y","/star"].map((s,i)=>({key:String(i),libraryID:1,tags:s.split(",").map(tag=>({tag}))}))
assert.deepEqual(neighborhood(stars,[stars[0]]),stars.slice(0,2))
assert.deepEqual(neighborhood(stars,[stars[0]],.51),stars.slice(0,1))
assert.deepEqual(neighborhood(stars,[stars[0],stars[3]]),[stars[0],stars[1],stars[3]])
assert.equal(makeCatalog(stars).terms.has("/star"),false)
