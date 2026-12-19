const assert=require("node:assert/strict")
const recent=new Function(require("node:fs").readFileSync("plugin/view.js","utf8")+";return recentPapers")()
const dates=["2024-02-28","2024-02-29","2024-03-00","2024-00-00","2024-08-31","2024-09-01","0000-00-00","", "2023-08-31","2022-08-31","2021-08-31"]
const items=dates.map(published=>({published}))
for(const [m,ids] of [[6,[1,2,3,4]],[12,[0,1,2,3,4,8]],[24,[0,1,2,3,4,8,9]],[36,[0,1,2,3,4,8,9,10]]]){
  assert.deepEqual(recent(items,m,new Date(2024,7,31)),ids.map(i=>items[i]))
}
assert.equal(recent(items,0).length,items.length)
