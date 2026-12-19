import test from "node:test"
import assert from "node:assert/strict"
import {indexPapers} from "../src/graph.mts"
import cytoscape from "../stage-a/plugin/cytoscape.min.js"

const paper = (key, tags = [], libraryID = 1) => ({key, tags, libraryID, title:"同名"})
const graph = indexPapers([
  paper("A", ["故障诊断","VAE","多速率"]), paper("B", ["故障诊断","VAE"]),
  paper("C", ["VAE","分子生成"]), paper("D")
])
const links = view => view.edges.map(e=>e.data)
test("论文相似度及证据",()=>{
  assert.equal(graph().nodes.length,4)
  const edges = links(graph()).sort((a,b)=>a.id.localeCompare(b.id))
  assert.deepEqual(edges.map(e=>[e.source,e.target,e.weight,e.evidence]),[
    ["p:1:A","p:1:B",2/3,["t:故障诊断","t:vae"]],
    ["p:1:A","p:1:C",1/4,["t:vae"]],
    ["p:1:B","p:1:C",1/3,["t:vae"]]
  ])
})
test("关键词共现与原论文",()=>{
  const view=graph("keyword")
  assert.equal(view.nodes.length,4)
  assert.deepEqual(links(view).map(e=>e.weight).sort(),[1,1,1,2])
  const pair=links(view).find(e=>e.weight===2)
  assert.deepEqual([pair.source,pair.target,...pair.evidence],["t:vae","t:故障诊断","p:1:A","p:1:B"])
})
test("混合归属及 Cytoscape 无界面导入",()=>{
  for(const [mode,n,m] of [["mixed",8,7],["paper",4,3],["keyword",4,4]]){
    const cy=cytoscape({headless:true,elements:graph(mode)})
    assert.equal(cy.nodes().length,n)
    assert.equal(cy.edges().length,m)
    if(mode!=="keyword") assert.equal(cy.getElementById("p:1:D").degree(),0)
    if(mode==="mixed") for(const edge of cy.edges()){
      assert.ok(edge.source().data("tagIDs").includes(edge.target().id()))
    }
    cy.destroy()
  }
})
test("状态过滤、标签去重、同名跨库、重复条目、保留单复数",()=>{
  const a=paper("A",[" /READ","/Unread "," ",{tag:" VAE "},"vae","Sensor"])
  const g=indexPapers([a,a,paper("A",["sensors","vae"],2)])
  assert.equal(g().nodes.length,2)
  assert.equal(links(g())[0].weight,1/3)
  assert.equal(g("mixed").edges.length,4)
  assert.deepEqual(g("keyword").nodes.map(n=>n.data.label),["VAE","Sensor","sensors"])
})
test("空分类、无标签、单篇及分类隔离",()=>{
  for(const mode of ["mixed","keyword","paper"]){
    assert.deepEqual(indexPapers([])(mode),{nodes:[],edges:[]})
    const view=indexPapers([paper("X"),paper("Y",["/read"])])(mode)
    assert.equal(view.nodes.length,mode==="keyword"?0:2)
    assert.equal(view.edges.length,0)
  }
  assert.equal(indexPapers([paper("X",["a","b"])])("keyword").edges.length,1)
  assert.equal(graph().edges.length,3)
})

test("收藏标签不产生关联或关键词",()=>{
  const g=indexPapers([paper("A",["/star"]),paper("B",["/star","VAE"])])
  assert.equal(g().edges.length,0)
  assert.equal(g("keyword").nodes.length,1)
  assert.equal(g("mixed").edges.length,1)
})
