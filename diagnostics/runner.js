/* No production rule overrides. Only suppress modal display and presentation. */
window.onload=null;
const qaToken=new URLSearchParams(location.search).get('run');
const qaPost=(data)=>parent.postMessage({qaToken,...data},'*');
const qaSerial=v=>{try{return JSON.parse(JSON.stringify(v,(_k,x)=>typeof x==='number'&&!Number.isFinite(x)?String(x):x));}catch{return String(v);}};
let qaModalCalls=[];
function qaStubUI(){
 for(const name of ['updateAllUI','renderHubContent','renderHubTabs','drawVillageCanvas','openModal','closeModal','showToast','setGameSpeed']){
  if(typeof window[name]==='function')window[name]=(...args)=>{if(name==='showToast'||name==='openModal')qaModalCalls.push({name,text:String(args[0]||'').slice(0,200)});};
 }
 if(typeof window.updateAllUI==='function')window.updateAllUI=()=>{if(m02Ticking||m02Silent||!GameState)return;initialMUpdates();for(const b of BANDIT_CAMPS_BASE)if(GameState.banditPositions?.[b.id])Object.assign(b,GameState.banditPositions[b.id]);ensurePopulation();};
 if(typeof window.queueModal==='function')window.queueModal=(key,fn)=>{qaModalCalls.push({name:'queueModal',key:String(key)});};
}
addEventListener('message',async e=>{
 if(e.source!==parent||e.data?.qaToken!==qaToken||e.data?.qa!=='run')return;
 const i=e.data.index;globalThis.QA_INPUT=e.data.save||'';globalThis.QA_TRACE=[];globalThis.QA_SIM_LIMIT=3000;globalThis.QA_OBJECTIVE=e.data.objective||'land';qaStubUI();
 const t=performance.now();let result,status='PASS',detail='通過',error;
 try{
  if(window.__qaStartupErrors?.length)throw new Error('核心載入失敗：'+window.__qaStartupErrors.join('；'));
  if(i>=QA_CASES.length+QA_LEGACY.length){result=await QA_EXT[i-QA_CASES.length-QA_LEGACY.length].fn();if(result?.qaStatus){status=result.qaStatus;detail=result.reason||status;}}
  else if(i<58||i>=58+QA_LEGACY.length){const coreIndex=i<58?i:i-QA_LEGACY.length;result=await QA_CASES[coreIndex].fn();if(result?.qaStatus){status=result.qaStatus;detail=result.reason||status;}}
  else {const item=QA_LEGACY[i-58];result=await new Function(item.setup+'\nreturn eval('+JSON.stringify(item.body)+');')();if(result!==true){status='FAIL';detail='既有回歸斷言未通過；需核對是否規則已更新';}}
 }catch(e){status=e.qaBlocked?'BLOCKED':e.qaAssertion?'FAIL':'ERROR';detail=e.message||String(e);error={actual:qaSerial(e.actual),expected:qaSerial(e.expected),stack:e.stack};}
 qaPost({qa:'result',index:i,status,detail,durationMs:Math.round(performance.now()-t),result:qaSerial(result),error,trace:qaSerial(globalThis.QA_TRACE),messages:qaModalCalls.slice(-30),startupErrors:window.__qaStartupErrors});
},{once:true});
qaPost({qa:'ready'});
