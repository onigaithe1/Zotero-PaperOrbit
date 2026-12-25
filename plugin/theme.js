function orbitTheme(root,add){
  add(root,"style",`
  body{--mint:#64d8cb;--panel:#1c1f26;--line:#343a46;--card:#22262e;background:#191c22;color:#e7eaf0}
  header{height:56px;background:var(--panel)}
  main{height:calc(100vh - 91px)}
  aside{box-sizing:border-box;width:clamp(360px,31vw,420px);border-left:1px solid var(--line)}
  .space-switch,.detail-tabs{display:flex;gap:3px;background:#13161d;border-radius:10px;padding:3px}
  .space-switch{position:absolute;top:8px;left:50%;transform:translateX(-50%);z-index:6}
  .space-switch button,.detail-tabs button{flex:1;padding:7px 14px;background:transparent;color:#adb6c6}
  .space-switch .on,.detail-tabs .on{background:#21433f;color:var(--mint);box-shadow:inset 0 0 0 1px #34615a}
  .space-switch button:hover,.rail button:hover,.detail-tabs button:hover{color:white;background:#323944}
  .inspecting main,.inspecting footer{visibility:hidden}
  .inspecting header button:not(.refresh-graph,.filter-toggle,.stars,.paper-list){display:none}
  .desk:not([hidden]){position:absolute;inset:57px 0 0;display:flex;background:#191c22;z-index:5}
  .rail{width:180px;flex:none;padding:20px 12px;box-sizing:border-box;border-right:1px solid var(--line);display:flex;flex-direction:column;gap:7px;background:var(--panel)}
  .rail button{text-align:left;padding:11px 15px;background:transparent;color:#b6bfce}
  .rail button.active{background:#203c3c;color:var(--mint);box-shadow:inset 3px 0 var(--mint)}
  .dash-page{flex:1;min-width:0;overflow:auto;scrollbar-width:thin;padding:18px 24px}
  .dashboard,.dash-top,.drill{max-width:1370px;margin:auto}
  .dashboard[hidden],.reading[hidden],.paper-reading[hidden],.paper-links[hidden]{display:none}
  .dash-top,.group-row,.dash-line,.paper-meta{display:flex;align-items:center;gap:14px}
  .dash-top{justify-content:space-between;margin-bottom:16px}
  .dash-top h2{font-size:21px;margin:0}
  .scope{background:#203539;color:#88e6db;white-space:normal}
  .dash-grid,.dash-metrics{display:grid;gap:16px;grid-template-columns:repeat(2,minmax(0,1fr))}
  .dash-metrics{grid-template-columns:repeat(4,minmax(0,1fr));margin-bottom:16px}
  .dash-card,.dashboard>.gap-panel{padding:16px;background:var(--card);border:1px solid var(--line);border-radius:12px;text-align:left;min-width:0;overflow-wrap:anywhere}
  .dash-card h3{font-size:15px;color:#e7eaf0;margin:0 0 12px}
  .dash-card p,.metric small,.year-bar span,.paper-meta,.paper-links small{color:#9ca6b8;white-space:normal}
  .metric{white-space:normal}.metric:hover{border-color:var(--mint);background:#28323a}
  .metric strong{display:block;font:600 27px/1.6 "Segoe UI",sans-serif;color:#fcfdff}
  .metric:first-child strong,.dash-line b{color:var(--mint)}.metric:last-child strong{color:#ffcf57}
  .year-chart{display:flex;align-items:end;height:185px;overflow-x:auto;gap:4px}
  .year-bar{background:transparent;display:flex;flex-direction:column;align-items:center;gap:7px;flex:1;min-width:45px;padding:6px}
  .year-bar i{width:70%;max-width:48px;background:linear-gradient(#77ded0,#397878);border-radius:5px 5px 0 0}
  .year-bar span{white-space:nowrap;font-size:12px}
  .dash-line{width:100%;text-align:left;white-space:normal;padding:8px;background:transparent;justify-content:space-between}
  .dash-line span{flex:1;overflow-wrap:anywhere;min-width:0}.dash-line b{font-variant-numeric:tabular-nums}
  .dash-line i,.similarity i{height:4px;display:block;background:#38404b;border-radius:4px;margin-top:5px}
  .group-row{min-height:184px}.group-list{max-height:185px;overflow:auto;flex:1;min-width:0}
  .group-list button{margin-bottom:5px;border-radius:2px}
  .ring{width:38%;max-width:154px;aspect-ratio:1;border-radius:50%;display:grid;place-items:center}
  .ring b{display:grid;place-items:center;background:var(--card);border-radius:50%;width:72%;height:72%}
  .paper-star{float:right;color:#ffd36a;background:transparent;font-size:18px;padding:2px 9px}
  .paper-meta{display:block;clear:both;margin-bottom:14px}
  .paper-links h3{margin:18px 0 6px}.paper-links .chip{white-space:normal}
  .similarity{display:flex;align-items:center;gap:5px;border-bottom:1px solid var(--line)}
  .similarity .row{flex:1;white-space:normal;min-width:0;background:transparent;padding:6px}
  .similarity .row:hover{background:#323944}
  .similarity .score{color:var(--mint);padding:6px}
  .similarity i{background:var(--mint)}.similarity small{display:block;margin-top:5px}
  .paper-actions{display:flex;gap:6px;flex-wrap:wrap;margin:18px 0}
  .paper-reading[data-tab=abstract]>.note-part,.paper-reading[data-tab=notes]>.abstract-part{display:none}
  .paper-reading[data-tab] .reading-text{max-height:none}
  .analysis-grid{align-items:start}
  .analysis-grid>.dash-card{max-height:calc(100vh - 180px);overflow:auto;scrollbar-width:thin}
  .network-left{min-width:0;display:grid;gap:16px}
  .network-info{position:sticky;top:0}
  .network-scroll,.orbit-scroll{overflow:auto;scrollbar-width:thin;max-height:350px}
  .orbit-scroll{position:relative;max-height:calc(100vh - 290px);min-height:120px}
  .orbit-map{position:relative;margin:auto}
  .orbit-map i{position:absolute;background:#819abb80;transform-origin:0 50%}
  .orbit-node{position:absolute;transform:translate(-50%,-50%);border:1px solid currentColor;border-radius:50%;aspect-ratio:1;padding:0;background:#252d38;font-size:12px}
  .orbit-node strong{display:block;color:#e7eaf0;margin-top:4px}
  .orbit-node[aria-pressed=true]{box-shadow:0 0 0 2px currentColor;background:#364654}
  .orbit-matrix{width:100%;text-align:center;font-variant-numeric:tabular-nums;color:#9ca6b8}
  .orbit-matrix th,.orbit-matrix td{min-width:46px;font-size:12px}
  .orbit-matrix th{position:sticky;background:var(--card);top:0}
  .orbit-matrix tr th:first-child{left:0;z-index:1}
  .orbit-matrix button{width:100%;padding:8px 4px}
  .orbit-cell:hover{outline:1px solid var(--mint)}
  .orbit-entry{display:flex;align-items:center;gap:8px}
  .orbit-entry .row{flex:1;min-width:0}
  .orbit-rank,.orbit-pair small,.network-info small{color:var(--mint)}
  .orbit-pair{border-bottom:1px solid var(--line);padding:9px 0}
  .network-info>.primary{display:block;margin:14px 0}
  .analysis-grid .chosen{box-shadow:inset 3px 0 var(--mint);background:#203c3c}
  .cross-track,.cross-track div{height:5px;background:#171c24;border-radius:3px;margin:6px 0 12px}
  .orbit-star{color:#ffd477}
  @media(max-width:1020px){.network-info{position:static}}
  @media(max-width:1240px){.space-switch{left:44%}header .collection{max-width:16vw}}
  @media(max-width:1020px){.space-switch{left:32%}header .brand{font-size:0}header .collection{max-width:12vw}.dash-metrics{grid-template-columns:repeat(2,1fr)}.rail{width:142px}.dash-grid{grid-template-columns:1fr}}
  @media(max-width:900px){aside{position:absolute;right:0;top:57px;bottom:34px;max-width:88vw;z-index:5}.space-switch{left:16px;transform:none}header .brand,header .collection{display:none}header .refresh-graph{margin-left:auto}}
  @media(max-width:680px){.desk:not([hidden]){flex-direction:column}.rail{width:100%;flex-direction:row;overflow:auto;padding:4px}.rail button{padding:8px}.dash-page{padding:12px}.space-switch button{padding:7px}.space-switch{left:4px}header{padding-left:155px}}
  @media(max-width:470px){.dash-metrics{grid-template-columns:1fr}}
  @media(prefers-reduced-motion:reduce){body *{transition:none!important;animation:none!important}}
  `);
}
