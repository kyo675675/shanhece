'use strict';
// 僅跑一般回歸。長期經營與極限情境另外指定，不會碰觸正式進度。
const {spawnSync}=require('node:child_process');
const names=['arsenal','battle','campaign','dev','economy','forces','integrated','league','merit','military','nation','network','sites','state-long','trade','village'];
const result=spawnSync(process.execPath,['--test','--test-concurrency=4',...names.map(n=>'tests/'+n+'.cjs')],{cwd:__dirname,stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
