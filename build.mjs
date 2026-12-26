import {stripTypeScriptTypes} from "node:module"
import {readFileSync,writeFileSync,mkdirSync,copyFileSync} from "node:fs"
import {execFileSync} from "node:child_process"
const {version}=JSON.parse(readFileSync("plugin/manifest.json","utf8"))
const dir="dist/package"
mkdirSync(dir,{recursive:true})
for(const file of ["bootstrap.js","manifest.json","filter.js","bridge.js","insights.js","dictionary.js","analytics.js","theme.js","communities.js","workspace.js","view.js"]) copyFileSync("plugin/"+file,dir+"/"+file)
for(const file of ["cytoscape.min.js","LICENSE"]) copyFileSync("stage-a/plugin/"+file,dir+"/"+file)
const js=stripTypeScriptTypes(readFileSync("src/graph.mts","utf8")).replace("export function indexPapers","function indexPapers")
writeFileSync(dir+"/graph.js",js)
execFileSync("python",["-m","zipfile","-c",`../paper-map-${version}.xpi`,"manifest.json","bootstrap.js","graph.js","filter.js","bridge.js","insights.js","dictionary.js","analytics.js","theme.js","communities.js","workspace.js","view.js","cytoscape.min.js","LICENSE"],{cwd:dir})
