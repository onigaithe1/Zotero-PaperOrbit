function orbitTheme(root,add){
  add(root,"style",`
  body{--mint:#64d8cb;--panel:#1c1f26;--line:#343a46;--card:#22262e;background:#191c22;color:#e7eaf0}
  header{height:56px;background:var(--panel)}
  main{height:calc(100vh - 91px)}
  main>section{overflow:hidden}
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
  .gap-grid{grid-template-columns:minmax(235px,2fr) minmax(0,3fr);align-items:start}
  .gap-grid .orbit-scroll,.gap-evidence{max-height:calc(100vh - 340px);min-height:185px;overflow:auto;scrollbar-width:thin}
  .gap-evidence{max-height:calc(100vh - 240px)}
  .gap-star{float:right;margin:0 0 6px 8px}
  .gap-query{display:block;width:100%;min-height:70px;padding:10px;background:#191c22;color:#b5ede5;border:1px solid var(--line);border-radius:8px;resize:vertical;user-select:text}
  .gap-copy,.gap-all{margin:8px 0 14px}
  .gap-map{display:grid;grid-template-columns:1fr 1.35fr 1fr;align-items:center;gap:14px;max-height:260px;overflow:auto;padding:8px 0}
  .gap-map>b{background:#254842;color:var(--mint);border-radius:8px;text-align:center;padding:9px 4px;position:sticky;top:0;bottom:0}
  .gap-middle{position:relative;display:grid;gap:6px;min-width:0}
  .gap-middle:before{content:"";position:absolute;inset:17px -8px;border:1px solid #547892;border-radius:6px}
  .gap-term{position:relative;white-space:normal;overflow-wrap:anywhere;min-height:34px;padding:6px}
  .gap-term:before,.gap-term:after,.gap-map>b:before{content:"";position:absolute;width:9px;height:1px;background:#547892;top:50%}
  .gap-term:before,.gap-map>b:last-child:before{right:100%}
  .gap-term:after,.gap-map>b:first-child:before{left:100%}
  .gap-grid .chosen{box-shadow:inset 3px 0 var(--mint);background:#203c3c;color:var(--mint)}
  .gap-columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
  .gap-paper{display:flex;align-items:center}
  .gap-paper .row{min-width:0;flex:1;padding:8px}
  .gap-paper button:last-child{background:transparent;padding:5px;color:var(--mint)}
  @media(max-width:1020px){.gap-grid .orbit-scroll{max-height:210px}.gap-evidence{max-height:none}}
  @media(max-width:680px){.gap-columns{grid-template-columns:1fr}}
  .analysis-grid{align-items:start}
  .analysis-grid>.dash-card{max-height:calc(100vh - 180px);overflow:auto;scrollbar-width:thin}
  .network-left{min-width:0;display:grid;gap:16px}
  .network-info{position:sticky;top:0}
  .network-scroll,.orbit-scroll{overflow:auto;scrollbar-width:thin;max-height:350px}
  .orbit-scroll{position:relative;max-height:calc(100vh - 290px);min-height:120px}
  .orbit-map{position:relative;margin:auto}
  .community-edge{position:absolute;transform-origin:0 50%;height:14px;margin-top:-7px;padding:0;background:transparent}
  .community-edge:before{content:"";display:block;width:100%;height:var(--weight);background:#819abb95}
  .community-edge:hover,.community-edge:focus-visible{background:transparent}
  .community-edge:hover:before,.community-edge:focus-visible:before{background:var(--mint);height:max(3px,var(--weight))}
  .network-left h3,.member-sort{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:6px}
  .network-left select,.member-sort select{font:400 12px/1.5 "Microsoft YaHei",sans-serif}
  .member-tools{margin:10px 0}
  .member-tools button,.explore-selected{font-size:12px;padding:7px 9px}
  .member-tools .representative{margin:0}
  .member-sort{border-top:1px solid var(--line);padding:12px 0 6px;color:#b1bdce}
  .community-members .row small{display:block;margin-top:2px;color:#9ca6b8}
  button:disabled{opacity:.55;cursor:default}
  .leave-lens{color:var(--mint);padding:4px 10px}
  .member-summary{font-variant-numeric:tabular-nums;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));margin:10px 0;padding:10px 0;background:#1b2028;border-radius:8px}
  .member-summary div{display:grid;gap:3px;text-align:center;border-right:1px solid var(--line)}
  .member-summary div:last-child{border:0}
  .member-summary small{font-size:11px;color:#b8c3d3}
  .member-summary b{font:600 16px "Segoe UI",sans-serif}
  .member-summary div:last-child b{color:var(--mint)}
  .community-choice b{flex:none;white-space:nowrap}
  .community-choice label span{min-width:0}
  .community-controls .community-number{width:70px}
  .community-controls .community-slider{min-width:110px}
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
  @media(max-width:1240px){.space-switch{left:50%}header .collection{max-width:16vw}}
  @media(max-width:1020px){.space-switch{left:32%}header .brand{font-size:0}header .collection{max-width:12vw}.dash-metrics{grid-template-columns:repeat(2,1fr)}.rail{width:142px}.dash-grid{grid-template-columns:1fr}}
  @media(max-width:900px){aside{position:absolute;right:0;top:57px;bottom:34px;max-width:88vw;z-index:5}.space-switch{left:16px;transform:none}header .brand,header .collection{display:none}header .refresh-graph{margin-left:auto}}
  @media(max-width:680px){.desk:not([hidden]){flex-direction:column}.rail{width:100%;flex-direction:row;overflow:auto;padding:4px}.rail button{padding:8px}.dash-page{padding:12px}.space-switch button{padding:7px}.space-switch{left:4px}header{padding-left:95px}}
  @media(max-width:470px){header{gap:2px;padding-right:3px}header button{width:calc((100vw - 116px)/9);min-width:24px}.dash-metrics{grid-template-columns:1fr}}
  .space-switch{top:6px;gap:2px}
  .space-switch button{display:grid;place-items:center;position:relative;width:38px;height:38px;padding:0;color:#99a7bc}
  .space-switch .on{background:#64d8cb25;color:#64d8cb;box-shadow:inset 0 0 0 1px #64d8cb45}
  .space-switch svg{width:22px;height:22px;stroke:currentColor;stroke-width:1.65;stroke-linejoin:round;stroke-linecap:round;fill:none;pointer-events:none}
  .space-switch button:after{content:attr(aria-label);opacity:0;position:absolute;top:calc(100% + 9px);background:#0f141e;border:1px solid #404754;padding:5px 10px;color:white;white-space:nowrap;border-radius:6px;pointer-events:none}
  .space-switch button:hover:after{opacity:1;transition:opacity .1s .35s}
  .space-switch button:focus-visible:after{opacity:1;transition:none}
  .space-switch button:focus-visible,.desk :focus-visible,.source-back:focus-visible{outline:2px solid var(--mint);outline-offset:2px}
  .source-back:not([hidden]){position:absolute;left:16px;top:72px;z-index:4;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;text-align:left;max-width:min(44vw,460px);background:#202a35f5;border:1px solid #43535e;box-shadow:0 4px 15px #0003;padding:9px 13px;color:var(--mint);border-radius:9px}
  .source-back span{color:#c4cddd;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .inspecting .source-back:not([hidden]){display:none}
  .source-back:hover{border-color:var(--mint)}
  .community-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr)) auto;align-items:center;margin:0 0 12px;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:12px 16px;gap:12px}
  .community-stats div{display:flex;gap:5px 10px;flex-wrap:wrap;align-items:center;color:#aeb9ca}
  .community-stats strong{font:600 21px/1.3 "Segoe UI",sans-serif;color:#e7eaf0}
  .community-stats div:nth-child(2) strong{color:var(--mint)}
  .community-stats small{color:#a4afc3}
  .community-controls{padding:12px 16px;margin-bottom:14px}
  .community-bar,.community-choice,.community-choice label,.community-chips:not([hidden]){display:flex;align-items:center;gap:8px}
  .community-bar{flex-wrap:wrap}
  .community-bar h3{margin:0}
  .community-number,.community-search,.community-directory,.community-grid select,.community-grid input[type=text]{box-sizing:border-box;background:#171c25;border:1px solid #424b59;color:#e7eaf0;font:inherit;padding:6px 9px;border-radius:7px;max-width:100%}
  .community-number{width:74px;color:var(--mint);font-weight:bold;text-align:center}
  .community-slider{flex:1;min-width:80px;accent-color:var(--mint)}
  .community-toggle,.add-community{background:#203c3c;color:var(--mint)}
  .community-reset,.solo{background:transparent;color:#acb8cb}
  .community-chips{overflow:auto;scrollbar-width:thin;margin-top:10px;gap:6px}
  .community-chip,.add-community{font-size:12px;line-height:20px;padding:3px 9px}
  .community-chip{background:color-mix(in srgb,currentColor 10%,transparent);box-shadow:inset 0 0 0 1px color-mix(in srgb,currentColor 30%,transparent)}
  .community-filters p{margin:8px 0}
  .community-search{width:100%;margin:2px 0 10px}
  .community-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,312px),1fr));gap:2px 16px;max-height:220px;overflow:auto;scrollbar-width:thin;margin:6px 0}
  .community-choice{min-width:0;padding:4px;border-bottom:1px solid var(--line)}
  .community-choice label{min-width:0;flex:1;cursor:pointer}
  .community-choice input{accent-color:var(--mint);flex:none}
  .community-choice span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .community-choice small{color:#bac4d4}
  .community-below summary{cursor:pointer;color:#a6b0c4;padding:5px 0 0}
  .community-below .community-choice label{cursor:default}
  .community-grid .network-info{max-height:calc(100vh - 118px)}
  .community-directory{flex:1;min-width:0}
  .network-info>.community-bar{margin:0 0 15px;justify-content:space-between}
  .community-detail small{white-space:normal}
  .representative{display:block;margin:12px 0}
  .community-reason{background:#332e28;border-radius:8px;padding:10px;margin:10px 0}
  .community-reason p{margin:0 0 8px;color:#f2c892}
  .orbit-matrix .chosen{outline:2px solid var(--mint);outline-offset:-2px}
  .network-info .orbit-entry{min-width:0}
  .network-info .orbit-entry button{margin:4px 0}
  .network-info .orbit-entry .orbit-rank{font-size:12px;padding:5px 8px}
  @media(max-width:1020px){.community-stats{grid-template-columns:repeat(4,minmax(0,1fr))}.community-stats small{grid-column:1/-1}.community-grid .network-info{max-height:none}}
  @media(max-width:680px){.community-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.community-slider{flex-basis:50%}.space-switch button{padding:0}.space-switch svg{width:20px}.source-back:not([hidden]){left:5px;max-width:38vw}.community-bar{gap:5px}.community-controls{padding:10px}}
  .page-back{color:var(--mint);background:#203539}
  .dash-top h2{margin-right:auto}
  .style-editor{margin:8px 0 10px}
  .style-editor summary{color:var(--mint);cursor:pointer}
  .style-editor label{display:grid;gap:4px;margin:8px 0}
  .style-editor input{min-width:0;accent-color:var(--mint)}
  .style-editor .community-hex{width:110px}
  .style-editor input[type=color]{width:34px;height:32px;border:0;padding:1px;background:none;cursor:pointer}
  .style-editor small{color:#ffb7ad}
  .community-chart{position:relative}
  .network-tools{display:flex;align-items:center;gap:4px;justify-content:flex-end;margin:-36px 0 10px auto;max-width:max-content}
  .network-tools button{padding:4px 8px;background:#303743;color:#c2cfdd;line-height:18px;font-size:12px}
  .network-tools button:hover{color:var(--mint)}
  .network-tools small{font:12px "Segoe UI",sans-serif;min-width:34px;margin-right:4px;color:#a4afc3}
  .network-tools .network-expand{font-size:15px}
  .network-stage{position:relative;height:clamp(240px,36vh,370px);overflow:hidden;touch-action:none;cursor:grab;user-select:none;background:#1b2028;border-radius:9px}
  .network-stage.moving,.network-stage.moving button{cursor:grabbing}
  .network-stage .orbit-map{position:absolute;top:50%;left:50%;transform-origin:0 0;width:0;height:0}
  .orbit-node{isolation:isolate;background:#252d38;box-shadow:0 0 0 4px #1b2028;font-weight:600}
  .orbit-node:before{content:"";position:absolute;inset:0;background:currentColor;opacity:.10;border-radius:50%;z-index:-1}
  .network-stage .orbit-node strong{margin-top:1px;font-size:15px}
  .network-stage .orbit-node:hover{background:#35404f}
  .network-stage .orbit-node[aria-pressed=true]{background:#2f3b4a;box-shadow:0 0 0 2px currentColor,0 0 0 6px #1b2028}
  .network-stage .muted{opacity:.22}
  .community-edge{left:0;top:0}
  .community-edge.direct:before,.community-edge.picked:before{background:var(--mint)}
  .network-status{color:#a5b2c3;font-size:12px;line-height:18px;margin-top:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .community-chart.enlarged{position:fixed;inset:65px 14px 14px;display:flex;flex-direction:column;padding:16px;z-index:20;border-radius:12px;background:#22262e;border:1px solid #3d4754;box-shadow:0 0 0 100vw #0f141ec9}
  .community-chart.enlarged .network-tools{margin:0 0 10px auto}
  .community-chart.enlarged .network-stage{height:auto;flex:1}
  .desk:has(.community-chart.enlarged){z-index:20}
  .desk:has(.community-chart.enlarged) .dash-page{overflow:hidden}
  @media(max-width:680px){.network-tools{margin:-4px 0 10px 0}.dash-top{flex-wrap:wrap;gap:6px}.dash-top .scope{max-width:100%}}
  @media(prefers-reduced-motion:reduce){body *{transition:none!important;animation:none!important}}
  `);
}
