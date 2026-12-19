param([string]$ZoteroExe = "$env:ProgramFiles\Zotero\zotero.exe")
$ErrorActionPreference='Stop'
$base="$PWD\smokeC"
$p="$base\profile"
$d="$base\data"
New-Item -ItemType Directory -Force "$p\extensions",$d,"$base\harness" |Out-Null
New-Item -ItemType File -Force "$d\smoke.marker" |Out-Null
$version=(Get-Content plugin/manifest.json -Raw|ConvertFrom-Json).version
if(!(Test-Path "$p\extensions\paper-map@graph.local.xpi") -or (Get-FileHash "dist/paper-map-$version.xpi").Hash -ne (Get-FileHash "$p\extensions\paper-map@graph.local.xpi").Hash){
Copy-Item "dist/paper-map-$version.xpi" "$p\extensions\paper-map@graph.local.xpi"
}
Copy-Item tests/smoke.js "$base\harness\bootstrap.js"
(Get-Content plugin/manifest.json -Raw).Replace('paper-map@','test-map@').Replace('文献关系图谱','Smoke')|Set-Content "$base\harness\manifest.json"
python -m zipfile -c "$p\extensions\test-map@graph.local.xpi" "$base\harness\manifest.json" "$base\harness\bootstrap.js"
@"
user_pref("extensions.sideloadScopes", 1);
user_pref("extensions.startupScanScopes", 15);
user_pref("extensions.autoDisableScopes", 0);
user_pref("extensions.enabledScopes", 15);
user_pref("extensions.zotero.firstRun", false);
user_pref("extensions.zotero.useDataDir", true);
user_pref("extensions.zotero.dataDir", "$($d.Replace('\','/'))");
user_pref("extensions.zotero.automaticScraperUpdates", false);
"@ | Set-Content "$p\user.js"
$start=Get-Date
Start-Process $ZoteroExe -ArgumentList "-no-remote -profile `"$p`" -datadir `"$d`" -ZoteroDebugText" -RedirectStandardError "$base\err" -RedirectStandardOutput "$base\out" -WindowStyle Hidden
for($i=0;$i -lt 55;$i++){
 Start-Sleep -Seconds 1
 if((Test-Path "$d\result.json") -and (Get-Item "$d\result.json").LastWriteTime -gt $start){Get-Content "$d\result.json";break}
}
