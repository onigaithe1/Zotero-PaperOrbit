const {readFileSync}=require("node:fs"),cytoscape=require("../stage-a/plugin/cytoscape.min.js"),assert=require("node:assert/strict")
global.window={addEventListener(){},removeEventListener(){}}
let next,time=performance.now()
global.requestAnimationFrame=fn=>{next=fn;return 1}
global.cancelAnimationFrame=()=>next=null
const {arrange,elasticDrag}=new Function(readFileSync("plugin/view.js","utf8")+";return {arrange,elasticDrag}")()
const view={nodes:Array.from({length:51},(_,i)=>({data:{id:String(i)}})),edges:Array.from({length:144},(_,i)=>({data:{source:String(i%36),target:String((i%36+1+Math.floor(i/36))%36)}}))}
arrange(view,1200,720)
const cy=cytoscape({headless:true,elements:view,layout:{name:"preset",positions:n=>n.data("pos")}})
elasticDrag(cy,{})
const a=cy.nodes()[0],x=a.position().x
a.position("x",x+180);a.emit("drag")
function advance(n){while(n--&&next){const fn=next;next=null;fn(time+=17)}}
advance(35)
assert.equal(a.position().x,x+180)
const moved=cy.nodes().filter(n=>Math.abs(n.position().x-n.data("pos").x)>3).length
assert.ok(moved>8)
a.emit("free");advance(300)
assert.ok(!next)
assert.ok(Math.abs(a.position().x-x)>2)
console.log({moved,settled:true})
cy.destroy()
// Check hub separation and a spring crossing its resting length after release.
const stars={nodes:Array.from({length:18},(_,i)=>({data:{id:String(i),kind:i%9?"keyword":"paper"}})),edges:[]}
for(const root of [0,9])for(let i=1;i<=8;i++)stars.edges.push({data:{source:String(root),target:String(root+i),weight:1}})
arrange(stars,1200,720)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const points=stars.nodes.map(n=>n.data.pos)
for(let i=1;i<9;i++)assert.ok(distance(points[0],points[i])<distance(points[9],points[i]))
const pair=cytoscape({headless:true,elements:{nodes:[0,1].map(i=>({data:{id:String(i),size:14},position:{x:i*160,y:0}})),edges:[{data:{source:"0",target:"1"}}]},layout:{name:"preset"}})
elasticDrag(pair,{})
const [left,right]=pair.nodes()
time=performance.now()
right.position("x",260);right.emit("drag");advance(3);right.emit("free")
let flips=0,sign=1
for(let i=0;i<250;i++){
  advance(1)
  const delta=distance(left.position(),right.position())-160
  if(delta*sign < -4){flips++;sign*=-1}
}
assert.ok(flips>=2)
assert.ok(!next)
console.log({flips})
pair.destroy()
