(()=>{
'use strict';
const $=id=>document.getElementById(id),E=Core.escape,fmt=n=>Number(n).toLocaleString('zh-TW'),kb=Object.keys,all=Object.values;
const local='shanhe3-world-',ui={};let g=null,seat=0,panel='',map=false,dispose=null,cleanup=null,tid,switching=false,muted=false,ctx,previous='';
const title={supply:'物資來源',resource:'來源明細',directory:'官署直達',marshal:'兵部與軍工',tasks:'軍府懸榜',ranks:'兵械與整編',nation:'國戰與城務',farm:'戶籍與農牧',build:'營造與工坊',trade:'行商與市舶',army:'練兵與征伐',policy:'政令與格物',stock:'倉儲與戶計',court:'將領與人事',journal:'山河紀事',guide:'行略',save:'存讀進度',setup:'開創新局',drill:'沙場演武',coop:'同國協作',network:'區網會盟',menu:'遊戲選單'};
const paths={farm:'M12 22V3m0 5C7 8 6 5 6 2c4 1 6 2 6 6zm0 5c5 0 7-3 7-6-5 0-7 3-7 6zm0 5c-5 0-7-3-7-6 5 0 7 3 7 6zm0 2c5 0 7-2 7-6-5 1-6 2-7 6z',build:'M3 11h18L12 4zM12 4V1M6 11v9m4-9v9m4-9v9m4-9v9M3 21h18M2 8l10-4 10 4',trade:'M2 6h3l2 11h13l2-8H6M8 9V4h5v5m1 0V2h5v7M10 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M20 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',army:'M3 3l4 1 11 12-2 2L4 7zM14 19l5-5m-2 3 4 4M14 10l6-7 1 4-6 6m-5 1-6 7m5-2-5-5',policy:'M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 2-4-4-9-2zM12 6v15M6 8l3 1m6 0 3-1M6 12l3 1m6 0 3-1',stock:'M3 7l9-4 9 4v13H3zM3 7h18M6 11h5v4H6zm7 0h5v4h-5zM7 15v5m10-5v5',court:'M12 3a4 4 0 1 0 .1 0M4 21v-4l4-4 4 5 4-5 4 4v4H4zM12 18v3',map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',gold:'M12 2a10 10 0 1 0 .01 0M9 9h6v6H9z',morale:'M12 21C-8 9 8 0 12 7 16 0 32 9 12 21z',menu:'M3 5h18M3 12h18M3 19h18',right:'M5 5l7 7-7 7m8-14 7 7-7 7',fame:'M5 22V2m1 2q4-2 8 0t7 0l-3 5 3 5q-3 2-7 0t-8 0',save:'M4 3h14l3 3v15H3V3zM8 3v6h8V3M7 21v-8h10v8',journal:'M6 20V3h14v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1h13m-5-9h6m-6 4h6'};
const icon=(k,d=24)=>`<svg width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.policy}"/></svg>`;
const btn=(s,fn,c='',no=false)=>`<button class="${c}" onclick="${E(fn)}" ${no?'disabled':''}>${s}</button>`;
const go=(s,k,c='')=>btn(s,"UI.show('"+k+"')",c);
const actbtn=(s,a,c='',no=false)=>btn(s,'UI.act('+JSON.stringify(a)+')',c,no);
const opt=(x,t,y)=>`<option value="${x}" ${x===y?'selected':''}>${E(t)}</option>`;
const mug=(i,c='')=>`<span class="mug ${c}" style="background-position:${(i%3)*50}% ${i>=3?100:0}%"></span>`;
const box=(s,t)=>`<section class="box"><h3>${s}</h3>${t}</section>`;
const row=(a,b)=>`<div class="row"><div>${a}</div><div>${b}</div></div>`;
const logList=(v,n)=>v.logs.slice(0,n).map(l=>`<div class="log ${l.kind}"><time>${l.day} 日</time><span>${E(l.text)}${l.count>1?" × "+l.count:""}</span></div>`).join('');
const cal=d=>{let a=Core.date(d);return `${a.year} 年 · ${a.season} ${a.d} 日`};
function toast(s){if(!s)return;$('toast').textContent=s;$('toast').classList.add('on');clearTimeout(tid);tid=setTimeout(()=>$('toast').classList.remove('on'),2600)}
function sound(){
 if(muted)return;
 try{ctx??=new AudioContext();const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime;osc.type='sine';osc.frequency.setValueAtTime(560,now);osc.frequency.exponentialRampToValueAtTime(92,now+.072);gain.gain.setValueAtTime(.055,now);gain.gain.exponentialRampToValueAtTime(.0001,now+.088);osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+.1)}catch{}
}
function compressed(key,x){
 if(['fields','shops','barn'].includes(key)&&Array.isArray(x)&&x.length>40){
   const table=[],ids=new Map(),runs=[];
   for(const item of x){
    const json=JSON.stringify(item);let i=ids.get(json);
    if(i==null){i=table.length;ids.set(json,i);table.push(item)}
    if(runs.at(-1)?.[0]===i)runs.at(-1)[1]++;else runs.push([i,1])
   }
   return {table,runs}
 }
 return x
}
function unpack(key,x){
 if(['fields','shops','barn'].includes(key)&&x?.table&&x?.runs){
  const arr=[];for(const [i,n] of x.runs){Core.check(Number.isSafeInteger(n)&&n>0&&n+arr.length<=1000000&&x.table[i],'存檔規模有誤');for(let j=0;j<n;j++)arr.push(structuredClone(x.table[i]))}return arr
 }
 return x
}
// 正式卷保留既有鍵名。空間不足時，將同一份快照寫入此遊戲的 IndexedDB。
const shelf=new Map(),pendingWrites=new Map(),readErrors=new Map(),lastAttempt=new Map();
let db=null,loaded=false,autoFailure='',slotNotice='',stamp=0;
const archiveKey=n=>(location.protocol==='file:'?location.pathname:'web')+'#'+n;
const ready=new Promise(resolve=>{
 let done=false;
 const finish=()=>{if(done)return;done=true;clearTimeout(timer);loaded=true;resolve()};
 const timer=setTimeout(finish,5000);
 try{
  const req=indexedDB.open('shanhe3-local-saves',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('slots'))req.result.createObjectStore('slots')};
  req.onerror=req.onblocked=finish;
  req.onsuccess=()=>{
   if(done){req.result.close();return}
   try{
    db=req.result;db.onversionchange=()=>{db.close();db=null};
    const tx=db.transaction('slots','readonly'),store=tx.objectStore('slots');
    tx.onabort=tx.onerror=finish;
    tx.oncomplete=()=>{finish();if(shelf.size&&!g&&(!panel||panel==='save'))refresh()};
    for(const n of [0,1,2,3]){
     const get=store.get(archiveKey(n));
     get.onsuccess=()=>{if(get.result?.raw){shelf.set(n,get.result);stamp=Math.max(stamp,get.result.savedAt||0)}}
    }
   }catch{finish()}
  }
 }catch{finish()}
});
function rawSlot(n){
 let raw=null;
 try{raw=localStorage.getItem(local+n)}catch{}
 try{
  const alternate=localStorage.getItem(local+'backup-'+n);
  const time=s=>Number(/^\{"savedAt":(\d+),/.exec(s)?.[1]||0);
  if(alternate&&(!raw||time(alternate)>time(raw)))raw=alternate
 }catch{}
 const backup=shelf.get(n);
 if(!backup)return raw;
 if(!raw)return backup.raw;
 const when=Number(/^\{"savedAt":(\d+),/.exec(raw)?.[1]||0);
 return backup.savedAt>=when?backup.raw:raw
}
function read(n){
 try{
  const raw=rawSlot(n);if(!raw)return null;
  const s=JSON.parse(raw,unpack);
  if(s?.g&&!s.g.state){
   const k=local+'legacy-'+n;
   try{if(!localStorage.getItem(k))localStorage.setItem(k,raw)}catch{}
  }
  Core.validate(s.g);
  Core.check(typeof n!=='number'||!s.g.testing,'開發紀錄不可載入正式卷');
  if(!Number.isInteger(s.seat)||!s.g.players[s.seat])s.seat=0;
  readErrors.delete(n);return s
 }catch(e){readErrors.set(n,e.message);return null}
}
function album(id){
 try{const rows=JSON.parse(localStorage.getItem(local+'album-'+id)||'[]');return Array.isArray(rows)?rows:[]}catch{return []}
}
function updateAlbum(world,id){
 try{
  const entries=Object.entries(world.players[id].album||{}).filter(([,x])=>x?.joined).map(([key])=>key);
  if(entries.length)localStorage.setItem(local+'album-'+id,JSON.stringify([...new Set([...album(id),...entries])]))
 }catch{} // 圖鑑索引可重建，不影響正式卷。
}
let battleNote=null;
function snapshot(world,id){
 stamp=Math.max(Date.now(),stamp+1);
 return JSON.stringify({savedAt:stamp,g:world,seat:id,battle:world===g&&battleNote&&Core.pendingBattle(world)?.id===battleNote.id?battleNote:undefined,time:new Date().toLocaleString('zh-TW')},compressed)
}
function storeProgress(key,world,id){
 try{localStorage.setItem(local+key,snapshot(world,id))}
 catch{throw Error('無法寫入開發紀錄，請匯出進度')}
}
function archive(n,raw,savedAt){
 return new Promise((resolve,reject)=>{
  if(!db)return reject(Error('瀏覽器不允許備用儲存'));
  const tx=db.transaction('slots','readwrite');
  tx.onabort=()=>reject(tx.error||Error('備用儲存未完成'));
  tx.oncomplete=()=>{shelf.set(n,{raw,savedAt});resolve()};
  tx.objectStore('slots').put({raw,savedAt},archiveKey(n))
 })
}
function saveIndicator(){
 const out=$('save-notice');
 if(out){
  out.hidden=!g||Net.active||g.testing||!autoFailure;
  out.querySelector('span').textContent=autoFailure
 }
 const manual=$('slot-notice');if(manual)manual.textContent=slotNotice||(pendingWrites.has(0)?'正在保存進度，請稍候':autoFailure)
}
function save(n=0){
 if(!g||Net.active)return true;
 if(n&&!loaded)return ready.then(()=>save(n));
 if(g.testing){
  if(n)return toast('測試進度請使用測試點或匯出功能');
  try{storeProgress('dev',g,seat);return true}catch(e){toast(e.message);return false}
 }
 if(n&&pendingWrites.has(n))return toast('此卷仍在寫入');
 if(n&&hasSlot(n)){
  const old=read(n);
  if(!confirm('覆蓋第 '+n+' 卷（'+(old?old.g.players[old.seat].name+' 第 '+old.g.day+' 日':'無法辨識的紀錄')+'）？將改存 '+g.players[seat].name+' 第 '+g.day+' 日。'))return false
 }
 const world=g,id=seat,day=g.day,attempt={};
 lastAttempt.set(n,attempt);
 const label=n?'第 '+n+' 卷':'自動紀錄';
 function finish(ok,source){
  if(lastAttempt.get(n)!==attempt)return ok;
  pendingWrites.delete(n);
  const msg=ok?label+'已保存 · 第 '+day+' 日 · '+source:label+'未保存。'+source+'，請另存 JSON 檔。';
  if(!n)autoFailure=ok?'':msg;
  if(n||!ok||panel==='save')slotNotice=msg;
  if(ok)updateAlbum(world,id);
  if(n&&panel==='save')refresh();
  saveIndicator();
  if(n||!ok)toast(msg);
  return ok
 }
 let raw;
 try{raw=snapshot(world,id)}catch{return finish(false,'進度無法編碼')}
 const savedAt=stamp;
 try{
  localStorage.setItem(local+n,raw);
 }catch(err){
  const reason=err.name==='QuotaExceededError'?'儲存空間不足':'瀏覽器拒絕寫入';
  const job=ready.then(()=>archive(n,raw,savedAt)).catch(()=>{
   if(lastAttempt.get(n)!==attempt)throw Error('已有更新進度');
   const key=local+'backup-'+n;
   localStorage.setItem(key,raw);
   if(localStorage.getItem(key)!==raw)throw Error('備用卷未寫入')
  }).then(()=>finish(true,'備用儲存'),()=>finish(false,reason));
  pendingWrites.set(n,job);
  if(n)slotNotice=label+'寫入中…';
  saveIndicator();return job
 }
 return finish(true,'瀏覽器')
}
function hasSlot(n){return rawSlot(n)!=null}
function resume(n){
 if(!loaded)return ready.then(()=>resume(n));
 if(pendingWrites.has(n))return toast('請等候寫入完成');
 const s=read(n);if(!s)return toast(hasSlot(n)?'讀取失敗，保留原進度。'+(readErrors.get(n)||''):'找不到這份紀錄');
 return enterSave(s.g,s.seat,n,s.battle)
}
function fileName(world){
 return '山河策III_'+(world.testing?'測試_':'')+'第'+world.day+'日_'+new Date().toISOString().replace(/[:.]/g,'-')+'.json'
}
function exportRaw(raw,name){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(new Blob([raw],{type:'application/json'}));link.download=name;
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
function download(n){
 if(Number.isInteger(n)){
  const raw=rawSlot(n);if(!raw)return toast('此卷沒有紀錄');
  return exportRaw(raw,'山河策III_第'+n+'卷備份_'+Date.now()+'.json')
 }
 if(g)try{exportRaw(snapshot(g,seat),fileName(g))}catch{toast('無法下載進度，請先寫入手動卷')}
}
async function saveFile(){
 if(!g)return;
 const world=g,note=battleNote,name=fileName(g);let raw;
 try{raw=snapshot(world,seat)}catch{return toast('進度無法編碼，請保留目前畫面')}
 if(typeof window.showSaveFilePicker==='function'){
  try{
   const handle=await window.showSaveFilePicker({suggestedName:name,types:[{description:'山河策進度',accept:{'application/json':['.json']}}]});
   const stream=await handle.createWritable();
   try{await stream.write(raw);await stream.close()}catch(e){await stream.abort().catch(()=>{});throw e}
    if(g!==world||battleNote!==note)return toast('已另存先前進度 '+handle.name);
   slotNotice='已寫入檔案 '+handle.name;saveIndicator();toast(slotNotice);return
  }catch(e){if(e.name==='AbortError')return}
 }
 try{exportRaw(raw,name)}catch{return toast('瀏覽器無法下載檔案，請先寫入手動卷')}
 slotNotice='已要求瀏覽器下載進度，請保留下載的 JSON 檔。';saveIndicator();toast(slotNotice)
}
async function upload(file){
 if(!file)return;
 try{await ready;Core.check(file.size<=60e6,'檔案過大');const s=JSON.parse((await file.text()).replace(/^\uFEFF/,''),unpack);
 const valid=x=>x==null||typeof x!=='object'?typeof x!=='string'||!/[<>"'\\&\x00-\x1F]/.test(x):Object.entries(x).every(([k,v])=>/^[\p{L}\p{N}_.·・．\/\s-]+$/u.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&valid(v));
 Core.check(valid(s.g)&&valid(s.battle),'不支援的資料格式');Core.validate(s.g);const i=Number.isInteger(s.seat)&&s.g.players[s.seat]?s.seat:0;
  if(!confirm('匯入「'+s.g.players[i].name+'」第 '+s.g.day+' 日 · '+s.g.players.length+' 村 · V'+s.g.version+'？目前手動卷不會變更。'))return;
  if(enterSave(s.g,i,'匯入檔',s.battle)){toast('已讀入第 '+g.day+' 日');return true}
  return false
 }catch(e){toast('讀取失敗，請用本版的進度檔。'+e.message);return false}
}
function enterSave(world,id,from,checkpoint=null){
 if(Net.active||!world.players[id])return toast('目前不能切換此進度');
 if(pendingWrites.size)return toast('請等候存檔完成後再切換');
 if(autoFailure&&g&&!confirm('目前進度尚未保存。確定放棄並讀取其他進度？'))return false;
 if(from!==0&&hasSlot(world.testing?'dev':0)&&!confirm('讀取 '+world.players[id].name+' 第 '+world.day+' 日會覆蓋'+(world.testing?'測試':'正式')+'自動紀錄，手動卷不變。繼續？'))return false;
 const old={battleNote,autoFailure,slotNotice,g,seat,panel,map,previous,ui:{...ui},route:route.slice(),mem:new Map(mem),pins:new Map(seatPins)};
 try{setWorld(world,id,checkpoint);if(from!==0)save();return true}
 catch(e){
  g=old.g;seat=old.seat;panel=old.panel;map=old.map;previous=old.previous;
  resetView();Object.keys(ui).forEach(k=>delete ui[k]);Object.assign(ui,old.ui);route.push(...old.route);
  autoFailure=old.autoFailure;slotNotice=old.slotNotice;battleNote=old.battleNote;
  for(const [k,s] of old.mem)mem.set(k,s);for(const [k,s] of old.pins)seatPins.set(k,s);
  refresh();toast('讀取失敗，已返回原畫面。'+e.message);return false
 }
}
function setWorld(world,id,checkpoint=null){
 seatPins.clear();resetView();DevTools.reset();
 autoFailure='';slotNotice='';
 battleNote=world&&!world.testing&&checkpoint&&Core.pendingBattle(world)?.id===checkpoint.id?checkpoint:null;
 g=world;seat=id;map=false;panel='';previous='';Object.keys(ui).forEach(k=>delete ui[k]);readPins();refresh()
}
function dev(){
 if(DevTools.active)return DevTools.close();
 if(!g||Net.active||dispose||g.battles.length||(g.ended&&!g.testing)||Sites.active)return;
 if(panel==='menu')close();
 DevTools.open({
  world:()=>({g,seat}),read,store:storeProgress,download,home,
  restore(s){setWorld(s.g,s.seat)},
  commit(world,id,restored){
   const playing=world.battles.length||world.ended;
   if(playing&&world.battles.length)id=Core.pendingBattle(world).actor;
   storeProgress('dev',world,id);
   if(playing)DevTools.close();
   if(restored||seat!==id||playing){resetView();panel='';map=false;previous='';Object.keys(ui).forEach(k=>delete ui[k])}
   g=world;seat=id;delete ui.troops;refresh()
  },
  launch(config){battle(config,undefined,()=>{refresh();dev()})}
 })
}
const ownSites=()=>[...document.querySelectorAll('#foundings select')].map(el=>+el.value);
function blockedFor(sites,seat){
 const blocked={};
 Data.sites.forEach(([,anchor],i)=>{
  const taken=sites.findIndex((s,id)=>id!==seat&&Core.sitePoint(s).anchor===anchor);
  if(taken>=0)blocked[i]='第 '+(taken+1)+' 村已接入';
 });
 return blocked
}
function siteRows(sites){
 return sites.map((s,id)=>{
  const blocked=blockedFor(sites,id);
  const options=Data.sites.map(([name,anchor],i)=>`<option value="${i}" ${i===s?'selected':''} ${blocked[i]?'disabled':''}>${name} · ${Estate.sites[i].style}　鄰近 ${Data.towns[anchor].name}${blocked[i]?' · '+blocked[i]:''}</option>`).join('');
  return `<div><label>${sites.length===1?'村址':'第 '+(id+1)+' 村'}<select id="${id?'site'+id:'site'}" onchange="UI.syncSites()">${options}</select></label><button type="button" onclick="UI.openSites(${id})">${icon('map',17)}輿圖選址</button></div>`
 }).join('')
}
function syncSites(sites=ownSites()){
 const n=+$('seats').value;sites=sites.slice(0,n);
 while(sites.length<n)sites.push(Data.sites.findIndex(([,k])=>sites.every(s=>Core.sitePoint(s).anchor!==k)));
 $('foundings').innerHTML=siteRows(sites)
}
function openSites(id){
 if(!g){
  const sites=ownSites();
  Sites.open({towns:Data.towns,site:sites[id],blocked:blockedFor(sites,id),title:sites.length>1?'第 '+(id+1)+' 村選址':'選擇村址',confirm:'選定此地',
   choose(i){sites[id]=i;syncSites(sites)}});
  return
 }
 const v=g.players[seat],reason=Core.moveBlocked(g,v);
 if(reason)return toast(reason);
 const blocked={};
 Data.sites.forEach((_,i)=>{const why=i===v.site?'目前村址':Core.siteBlocked(g,v,i);if(why)blocked[i]=why});
 Sites.open({towns:g.towns,site:v.site,blocked,title:'遷村 · '+Core.sitePoint(v.site).ref,confirm:'確認遷村',
  choose(i){if(g&&g.players[seat]===v&&confirm('由 '+Core.sitePoint(v.site).ref+' 遷往 '+Core.sitePoint(i).ref+'？村址資源與驛路將改接 '+g.towns[Core.sitePoint(i).anchor].name+'。'))act({type:'relocate',site:i})}})
}
function start(testing=false){
 if(!loaded)return ready.then(()=>{if(panel==='setup')start(testing)});
 if(pendingWrites.size)return toast('請等候存檔完成');
 const sites=ownSites();
 const target=$('goal').value,mode=$('mode').value;
 const world=Core.newGame({sites,names:[$('name').value],target,mode,difficulty:$('diff').value,seed:Math.floor(Math.random()*4294967296)});
 if(testing){
  world.testing=true;
  try{storeProgress('dev',world,0)}catch(e){return toast(e.message)}
  setWorld(world,0);dev();return
 }
 if(hasSlot(0)&&!confirm('建立 '+world.players[0].name+' 將取代正式自動紀錄，手動卷保留。確定立村？'))return;
 setWorld(world,0);save()
}
// 介面暫存只屬於當前席位，不進入世界、存檔或連線指令。
const groups={
 farm:['村務',{people:'戶籍與人力',staff:'人力調度',fields:'田畝輪作',wild:'林礦與狩獵',ranch:'育種',admin:'主管排程'}],
 build:['營造',{work:'工程',shops:'工坊產線',chain:'聯合製作',admin:'產業配置'}],
 stock:['倉儲',{goods:'庫存總覽',ledger:'戶計收支',admin:'倉管與主管'}],
 policy:['施政',{law:'政令與稅賦',lab:'格物院',admin:'主管任免'}],
 court:['人才',{people:'在籍與比較',hire:'在野招賢',records:'圖鑑與俘虜'}],
 army:['兵馬',{march:'出征整備',live:'外勤與召回',train:'募兵與軍需',care:'傷兵與巡防'}],
 marshal:['兵部',{teams:'編制與隊伍',works:'軍營與軍工',captives:'俘虜'}],
 coop:['會盟',{status:'各村與連線',aid:'求援與運送',plan:'聯合作戰',policy:'國策議政',history:'貢獻與年表'}],
 journal:['紀事',{events:'待辦與村誌',battle:'戰報重播'}]
};
const section=k=>ui.sections?.[k]||Object.keys(groups[k]?.[1]||{})[0];
function tabs(k){
 if(!groups[k])return '';
 const [,pages]=groups[k];
 return '<div class="flow-tabs">'+Object.entries(pages).map(([key,label])=>btn(label,"UI.page('"+k+"','"+key+"')",key===section(k)?'gold':'ghost')).join('')+'</div>'
}
function page(k,key){
 if(!groups[k]?.[1][key])return;
 remember();(ui.sections??={})[k]=key;
 if(panel!==k)show(k);else refresh(true)
}
function resetView(){
 route.length=0;mem.clear();visibleKey='';delete ui.sections;delete ui.pins;delete ui.workFilter;delete ui.workItem;delete ui.shopOffset;delete ui.desk;delete ui.tPrefs;delete ui.directory;
 delete ui.shopPicks;delete ui.shopDraft;
}
const route=[],mem=new Map(),seatPins=new Map();
let visibleKey='';
function viewKey(){
 return [panel,panel==='supply'?ui.material:panel==='build'?[ui.workItem,ui.workFilter,ui.shopOffset].join('/'):panel==='stock'?ui.period:panel==="resource"?ui.resource:"",section(panel),panel==='journal'?[ui.logDay,ui.logKind].join('/'):panel==='trade'?[ui.desk?.page,ui.desk?.bankMode,ui.desk?.mid,ui.desk?.person,ui.desk?.from,ui.desk?.to,ui.desk?.place,ui.desk?.page==='auto'?ui.desk?.stop:''].join('/'):panel==='policy'?[ui.studyFilter,ui.studySubject].join('/'):panel==='coop'?[ui.topic,ui.leagueCity].join('/'):panel==='nation'?[ui.source,ui.statePage,ui.account,ui.accountKind].join('/'):panel==='army'?[ui.cid,ui.marchStep].join('/'):panel==='farm'?[ui.staffFilter,ui.staffOffset,ui.fieldOffset].join('/'): ''].join(':')
}
function controls(root){
 const result=new Map(),counts=new Map();
 for(const el of root.querySelectorAll('input:not([type=file]),textarea,select')){
  const scope=el.closest('[data-memory],.sc-card,.box,.vl-box,.ec-tile');
  const name=el.id||el.getAttribute('aria-label')||el.name||el.placeholder||el.type;
  const base=(scope?.dataset.memory||scope?.querySelector('summary,h3')?.textContent.split(' · ')[0]||'')+'|'+name;
  const n=counts.get(base)||0;counts.set(base,n+1);
  result.set(base+'|'+n,el)
 }
 return result
}
function remember(){
 const root=$('paper');if(!root||!visibleKey)return;
 const state={scroll:root.scrollTop,open:[],fields:new Map(),offset:[],focus:null};
 root.querySelectorAll('details').forEach(d=>state.open.push([d.querySelector('summary')?.textContent,d.open]));
 root.querySelectorAll('.ec-freight-list,.flow-list,.flow-tabs,.ec-tabs').forEach(el=>state.offset.push([el.scrollTop,el.scrollLeft]));
 for(const [key,el] of controls(root)){
  if(el===document.activeElement)state.focus=[key,el.selectionStart,el.selectionEnd];
  if(el.dataset.edited==='yes'&&(el.type==='search'||el.closest('.stock-filter')||el.closest('.timeline-filter')||el.closest('.flow-deal')&&el.type==='number'||el.id==='shop-action'||el.name==='key'&&el.closest('.sc-form')||(!el.hasAttribute('onchange')&&!el.hasAttribute('oninput'))))
   state.fields.set(key,[el.value,el.checked,el.defaultValue])
 }
 mem.set(visibleKey,state);
 if(mem.size>90)mem.delete(mem.keys().next().value)
}
function restore(){
 const root=$('paper');if(!root)return;
 visibleKey=viewKey();const s=mem.get(visibleKey);
 root.addEventListener('input',e=>{e.target.dataset.edited='yes'});
 if(!s){root.querySelectorAll('.sc-search').forEach(el=>Desk.search(el));return}
 root.querySelectorAll('details').forEach((el,i)=>{if(s.open[i]?.[0]===el.querySelector('summary')?.textContent)el.open=s.open[i][1]});
 for(const [key,el] of controls(root)){
  const value=s.fields.get(key);
  if(value&&!el.disabled&&el.defaultValue===value[2]&&(el.tagName!=='SELECT'||[...el.options].some(o=>o.value===value[0]))){
    el.value=value[0];el.checked=value[1];el.dataset.edited='yes';if(el.type==='search'&&el.oninput)el.oninput();
    if(el.closest('.flow-deal')&&el.type==='number'&&el.oninput)el.oninput();
  }
  if(s.focus?.[0]===key&&!el.disabled&&el.getClientRects().length){
   el.focus({preventScroll:true});
   if(s.focus[1]!=null&&el.setSelectionRange)el.setSelectionRange(s.focus[1],s.focus[2])
  }
 }
 const timeline=root.querySelector('.timeline-filter input');if(timeline)League.filterHistory(timeline);
 const stock=root.querySelector('.stock-filter');if(stock)UI.stockFilter(stock);
 root.querySelectorAll('.sc-search').forEach(el=>Desk.search(el));
 root.querySelectorAll('.ec-freight-list,.flow-list,.flow-tabs,.ec-tabs').forEach((el,i)=>{if(s.offset[i]){el.scrollTop=s.offset[i][0];el.scrollLeft=s.offset[i][1]}});
 root.scrollTop=s.scroll
}
function back(){
 const last=route.pop();if(!last)return close();
 remember();panel=last.panel;map=last.map;
 if(last.supply)[ui.material,ui.receiveAt]=last.supply;
 if(last.resource)ui.resource=last.resource;
 if(last.filters)[ui.workItem,ui.workFilter,ui.shopOffset]=last.filters;
 if(last.key)(ui.sections??={})[panel]=last.key;
 if(last.commerce&&ui.desk){Object.assign(ui.desk,last.commerce);delete ui.tPrefs}
 if(last.context)Object.assign(ui,last.context);
 refresh(true);
 if(last.recruit){
  const {subject,idle}=last.recruit,diff=Village.idle(g.players[seat])-idle;
  const el=$('paper')?.querySelector('[data-subject="'+subject+'"]');
  if(el){el.scrollIntoView({block:'center'});el.classList.add('flow-found')}
  toast('閒人變化 '+(diff>0?'+':'')+diff+' 人，現有 '+Village.idle(g.players[seat])+' 人。請自行安排職務。')
 }
}
function trail(){
 const from=route.at(-1);
 return (from?btn('‹ '+title[from.panel],'UI.back()','ghost'):'')+tabs(panel)
}
function desk(page){
 if(panel==='trade'&&ui.desk) return Commerce.run('switch',['page',page]);
 ui.tPrefs={tab:'direct',page};show('trade')
}
function directory(){
 const links={
  '村務':[['戶籍','farm','people'],['田畝','farm','fields'],['林礦','farm','wild'],['育種','farm','ranch'],['營造','build','work'],['工坊','build','shops']],
  '財貨':[['倉儲','stock','goods'],['戶計','stock','ledger'],['調撥','trade','banks'],['行商','trade','manual'],['商報','trade','market'],['交易所','trade','exchange']],
  '施政':[['將領','court','people'],['招賢','court','hire'],['政令','policy','law'],['格物','policy','lab'],['主管','policy','admin']],
  '軍國':[['兵部','marshal','teams'],['出征','army','march'],['軍工','marshal','works'],['整編','ranks'],['國戰','nation'],['會盟','coop'],['戰報','journal','battle']]
 };
 return Object.entries(links).map(([label,items])=>box(label,'<div class="flow-links">'+items.map(([name,k,key])=>key?btn(name,k==='trade'?"UI.desk('"+key+"')":"UI.page('"+k+"','"+key+"')"):go(name,k)).join('')+'</div>')).join('')
}
function obtain(k){
 if(!Object.hasOwn(Data.items,k))return;
 ui.material=k;
 ui.receiveAt=['ranks','marshal','army'].includes(panel)&&g.players[seat].econ.army?'camp':'home';
 show('supply')
}
function supply(v){
 const k=ui.material,qty=h=>Industry.stock(h,k),item=Data.items[k];
 const to=ui.receiveAt||'home',stores={home:v,post:v.econ.post,camp:v.econ.camp};
 const from=Object.keys(stores).find(id=>id!==to&&qty(stores[id]))||to;
 const link=(text,fn)=>btn(text,fn,'ghost');
 const links=[];
 if(Village.crops.includes(k))links.push(link('查看田畝','UI.page("farm","fields")'));
 if(Village.feeds[k])links.push(link('查看牧場','UI.page("farm","ranch")'));
 if(['wood','stone','clay','fresh_meat','fur'].includes(k))links.push(link('林礦與狩獵','UI.page("farm","wild")'));
 if(Industry.materials.includes(k))links.push(link('預選採集目標','UI.pickSource()'));
 if(Village.recipe(k)){
  if(v.shops.some(w=>w.key===k))links.push(link('查看此產線','UI.production()'));
  else links.push(link('開設產線','UI.page("build","shops")'));
  links.push(link('查看產業鏈','UI.page("build","chain")'))
 }
 return box(E(item.name)+' · 供應去向',[v,v.econ.post,v.econ.camp].map((h,i)=>row(['村庫','商棧','軍營'][i]+' '+qty(h)+' 件',qty(h)?Industry.qualityText(h,k):'無現貨')).join('')+
 '<div class="flow-links">'+links.join('')+link(from===to?'庫房調撥':Economy.places[from]+'調往'+Economy.places[to],'UI.materialDesk("'+from+'")')+link('查閱商報','UI.marketItem()')+link('村口交易所','UI.exchangeItem("'+k+'")')+'</div>')
}
function extract(field){
 const e=g.players[seat].econ,k=field.value;
 if(k===e.extract)return;
 if(e.effort&&!confirm('改採'+Data.items[k].name+'將清除原本 '+e.effort+' 工量。確定更換？')){field.value=e.extract;return}
 field.value=e.extract;delete ui.pickSource;act({type:'v.extract',key:k})
}
function shopFields(){
 const mode=$('shop-action')?.value;if(!mode)return;
 $('shop-recipe').hidden=mode!=='refit';
 const input=$('shop-n');input.hidden=!['staff','stock','order'].includes(mode);
 input.min=mode==='stock'?1:0;input.max=mode==='staff'?6:100000000;
 ui.shopDraft={mode,n:input.value,k:$('shop-recipe').value}
}
function shopSelection(){
 const box=document.querySelector('.shop-bulk');
 if(!box)return;
 const key=JSON.stringify([ui.workFilter||'all',ui.workItem||'']);
 const picks=(ui.shopPicks??={})[key]??=new Set();
 const ids=box.dataset.matches.split(',').filter(Boolean).map(Number);
 const fields=[...$('paper').querySelectorAll('[data-shop]')];
 return {box,picks,ids,fields}
}
function markShops(checked,single){
 const state=shopSelection();if(!state)return;
 const {box,picks,ids,fields}=state;
 if(single){const id=+single.dataset.shop;if(single.checked)picks.add(id);else picks.delete(id)}
 else if(checked==='all')ids.forEach(id=>picks.add(id));
 else if(checked===true)fields.forEach(el=>picks.add(+el.dataset.shop));
 else if(checked===false)picks.clear();
 for(const el of fields)el.checked=picks.has(+el.dataset.shop);
 const stale=[...picks].filter(i=>!ids.includes(i));
 box.querySelector('output').textContent='已選 '+picks.size+' 坊 · 每批最多 20 坊'+(picks.size>20?' · 超出 '+(picks.size-20)+' 坊，請取消部分勾選':'')+(stale.length?' · 第 '+stale.map(i=>i+1).join('、')+' 坊已不符合，請清除重選':'');
 const preview=box.querySelector('[data-combined]');
 if(preview)preview.innerHTML=picks.size&&!stale.length?Village.selectedNeeds(g.players[seat],[...picks].sort((a,b)=>a-b)):'';
 return {selection:[...picks].sort((a,b)=>a-b),stale}
}
function shopSubmit(){
 const {selection,stale}=markShops();
 if(stale.length||selection.length>20)return toast(document.querySelector('.shop-bulk output').textContent);
 const b={type:'manage',op:'shopBatch',selection,mode:$('shop-action').value,k:$('shop-recipe').value,n:+$('shop-n').value};
 if(!$('shop-n').hidden&&(!$('shop-n').value||!$('shop-n').reportValidity()))return;
 if($('shop-n').hidden)b.n=0;
 const q=Estate.shopQuote(g.players[seat],b);
 if(q.error)return toast(q.error);
 if(confirm(q.text+'\n確認套用至以上工坊？'))act(b)
}
function pending(v){
 const links={team:'處理貨單',visitor:'前往交易',plan:'查看分工',banks:'騰出庫位',care:'醫療巡防',ledger:'查看收支',live:'查看行軍'};
 return Core.affairs(g,v).map(x=>row((x.id.startsWith('raid')?'⚑ 來襲 · ':x.route==='live'?'◷ 行軍 · ':['team','plan','visitor'].includes(x.route)?'◇ 待處理 · ':'△ 提醒 · ')+E(x.label),btn(links[x.route],'UI.resolveEvent('+JSON.stringify(x.id)+')',x.id.startsWith('raid')?'gold':'ghost')))
}
function resolveEvent(id){
 const x=Core.affairs(g,g.players[seat]).find(item=>item.id===id);
 if(!x){refresh();toast('狀態已更新，請查看村誌中的結束紀錄');return}
 switch(x.route){
 case 'team':return team(x.arg);
 case 'visitor':return visitor(x.arg);
 case 'banks':ui.tPrefs={tab:'direct',page:'banks',from:x.arg};return show('trade');
 case 'plan':return page('coop','plan');
 case 'ledger':return page('stock','ledger');
 case 'live':return focusItem('m'+x.arg,'army','live');
 default:return page('army','care')
 }
}
function focusItem(id,k,key){
 page(k,key);
 const root=$('paper');if(!root)return;
 const el=[...root.querySelectorAll('[data-subject]')].find(n=>n.dataset.subject===id);
 if(!el)return toast('目前清單已更新，請重新選取');
 if(el.hidden){const q=root.querySelector('input[aria-label="搜尋庫存"]');if(q){q.value='';root.querySelectorAll('.stock-filter select').forEach(s=>s.value='');UI.stockFilter(q)}}
 for(let n=el.parentElement;n&&n!==root;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;
 el.scrollIntoView({block:'center'});el.classList.add('flow-found')
}
function resource(ico){ui.resource=ico;show('resource')}
function detail(v){
 const depart=(label,k,key)=>btn(label,'UI.page('+JSON.stringify(k)+','+JSON.stringify(key)+')','gold');
 const n=Core.armies(v).reduce((a,m)=>a+m.count,0);
 const balance=v.balance?.[0];
 switch(ui.resource){
 case 'people':return box('人口與床位',row('在籍 '+fmt(v.pop)+' 人 · 空床 '+fmt(Village.housing(v)-v.pop),depart('戶籍與安置','farm','people'))+row('閒人 '+Village.idle(v)+' · 外勤士卒 '+n+' · 商旅人手 '+v.traders,depart('外勤名冊','army','live')));
 case 'gold':return box('現銀與來源',row('村庫 '+fmt(v.gold)+' 文 · 商棧 '+fmt(v.econ.post.gold)+' 文 · 軍營 '+fmt(v.econ.camp.gold)+' 文',depart('戶計收支','stock','ledger'))+(balance?row('第 '+balance.day+' 日 · 稅收 '+balance.tax+' 文 · 俸餉維護與政令 '+(balance.paid+balance.policyCost)+' 文',btn('當日村誌','UI.day('+balance.day+')')):'尚無完整日結')+btn('庫房調撥','UI.desk("banks")'));
 case 'farm':return box('口糧與倉位',row('可用 '+Village.food(v)+' 份 · 日需 '+Village.need(v)+' 份 · 約 '+Village.days(v)+' 日',depart('糧食來源','farm','people'))+row('農田 '+v.fields.length+' 畝 · 獵戶 '+v.jobs.hunters+' 人',depart('田畝輪作','farm','fields'))+row('可用庫位 '+Village.free(v)+' 格',depart('庫存總覽','stock','goods')));
 case 'army':return box('兵員去向',row('後備 '+Core.count(v.troops)+' · 駐隊 '+v.corps.reduce((s,c)=>s+c.count,0),depart('兵部編制','marshal','teams'))+row('外勤 '+n+' 人',depart('行軍與召回','army','live'))+row('負傷 '+v.hurt+' 人（含隨軍傷員）',depart('醫療巡防','army','care')));
 case 'morale':return box('民心與稅賦',row('民心 '+v.morale+' · 每人日稅 '+v.tax+' 文',depart('調整稅率','policy','law'))+row('欠餉 '+v.debt+' 文 · 缺糧 '+(v.short?'是':'否'),depart('近三十日','stock','ledger')));
 default:return box('聲望與軍功',row('聲望 '+v.fame+' · 可用軍功 '+v.merit+' · 累計 '+(v.merit+(v.meritSpent||0)),depart('貢獻與年表','coop','history'))+depart('查閱村誌','journal','events'))
 }
}
function reports(v,day){
 const item=(r,i)=>{
  if(day&&r.day!==day)return '';
  const actor=g.players[r.actor],owner=actor?' · '+E(actor.name)+' 指揮':'';
  const rec=r.receipt;
  const cargo=items=>items.map(([k,n])=>E(Data.items[k]?.name||k)+' × '+Number(n)).join('、')||'無';
  const arrival=rec?'<details><summary>第 '+Number(rec.day)+' 日返營 · 實到明細</summary>'+
   row('戰利與賞金 '+Number(rec.reward)+' 文','餘餉 '+Number(rec.pay)+' 文')+
   row(E(rec.bank)+' 淨增 '+Number(rec.funds)+' 文',cargo(rec.stock))+row('移入暫存',cargo(rec.buffer))+
   row('返營時隊庫餘額 '+Number(rec.cash)+' 文',cargo(rec.held))+'</details>':
   r.sortie!=null&&Core.armies(v).some(m=>m.id===r.sortie)?'<small>仍在外勤，返營後列實到明細。</small>':'';
  const label=E(r.config?.name||r.name)+' · 第 '+Number(r.day)+' 日'+owner+'<small>'+E(r.desc)+'</small>'+arrival;
  const log=r.ledger;
  if(!Array.isArray(log?.byRank))return row(label,r.config?btn('重播','UI.replay('+i+')','ghost'):'戰報摘要')
  const list=obj=>Object.entries(obj||{}).map(([k,n])=>E(Data.items[k]?.name||k)+' × '+Number(n)).join('、')||'無';
  return row(label,btn('重播','UI.replay('+i+')','ghost'))+
   '<details><summary>'+E(log.unit)+' · 兵階傷亡與裝備</summary>'+
   log.byRank.map(t=>row(E(Core.units[t.k]?.[0]||t.k)+' · '+(t.lv?Number(t.lv)+' 階':'未換裝')+' · 生還未傷 '+Number(t.left),'陣亡 '+Number(t.dead)+' · 重傷 '+Number(t.heavy)+' · 輕傷 '+Number(t.light)+' · 被俘 '+Number(t.captured))).join('')+
   row('回收裝備（含暫存）',list(log.recovered))+row('戰損',list(log.broken))+row('救回重傷',Number(log.rescued)+' 人')+btn('查看目前缺編與換裝','UI.show("ranks")','ghost')+'</details>'
 };
 return v.replays.map(item).join('')+(v.reportHistory||[]).map(item).join('')
}
function team(id){ui.tPrefs={tab:'manual',mid:id};show('trade')}
function visitor(id){ui.tPrefs={tab:'direct',page:'visitors',person:id};show('trade')}
function pinStore(id=seat){
 return local+'follow-'+g.initialSeed+'-'+id
}
function readPins(){
 if(!g||g.testing||g.initialSeed==null)return;
 try{
  const saved=JSON.parse(localStorage.getItem(pinStore())||'null');
  if(!saved||saved.day>g.day)return;
  ui.pins=saved.pins.filter(k=>Object.hasOwn(Data.items,k));
  ui.watch=saved.watch.filter(x=>typeof x.key==='string'&&typeof x.name==='string'&&Number.isSafeInteger(x.day))
 }catch{}
}
function storePins(){
 if(!g||g.testing||g.initialSeed==null)return;
 try{localStorage.setItem(pinStore(),JSON.stringify({day:g.day,pins:ui.pins||[],watch:ui.watch||[]}))}
 catch{toast('無法保存追蹤清單，僅在本次遊戲有效')}
}
function pin(k){
 const pins=ui.pins??=[];
 if(pins.includes(k))pins.splice(pins.indexOf(k),1);else pins.push(k);storePins();
 refresh()
}
function subjects(v){
 const list=[];
 const add=(key,name,js)=>list.push({key,name,js:js.startsWith('UI.page')?'UI.focusItem('+JSON.stringify(key)+','+js.slice(8):js});
 for(const c of v.trade.teams)add('t'+c.id,(c.title||'商隊 '+c.id)+' · '+(c.city?Economy.name(g,c.city):'在途'),'UI.team('+JSON.stringify(c.id)+')');
 for(const h of v.heroes)add('h'+h.id,h.name+' · 武 '+h.war+' 統 '+h.lead+' 智 '+h.int,'UI.page("court","people")');
 for(const p of v.plans)add('p'+p.recordId,Village.buildings[p.key][0]+' · 餘 '+(p.units||1)+' 座 · 本座餘工 '+p.left,'UI.page("build","work")');
 for(const c of v.corps)add('c'+c.cid,c.name+' · '+c.count+' 人','UI.page("marshal","teams")');
 for(const m of Core.armies(v))add('m'+m.id,(m.name||'行軍')+' · '+Core.targetName(g,m.target)+' · 餘 '+m.left+' 日','UI.page("army","live")');
 return list
}
function watch(key){
 const list=ui.watch??=[],index=list.findIndex(x=>x.key===key);
 if(index>=0)list.splice(index,1);
 else{
  const item=subjects(g.players[seat]).find(x=>x.key===key);
  if(!item)return toast('對象已離開或完成');
  list.push({key,name:item.name,day:g.day})
 }
 storePins();refresh()
}
function tracks(v,manage=false){
 const pins=ui.watch||[],items=manage||pins.length?subjects(v):[];
 const toggle=(key,label)=>btn(label,'UI.watch('+JSON.stringify(key)+')','ghost');
 const goods=(ui.pins||[]).map(k=>btn(E(Data.items[k].name)+' '+fmt(Industry.stock(v,k)),'UI.focusItem("k'+k+'","stock","goods")','ghost')+(manage?btn('取消','UI.pin('+JSON.stringify(k)+')','ghost'):'')).join('');
 const tracked=pins.map(p=>{
  const live=items.find(x=>x.key===p.key);
  const body=live?btn(E(live.name),live.js,'ghost'):btn('已結束或離開 · 第 '+p.day+' 日 '+E(p.name),'UI.day('+p.day+')','ghost');
  return manage?row(body,toggle(p.key,'取消追蹤')):body
 }).join('');
 if(!manage){
  const all=goods+tracked,count=(ui.pins?.length||0)+pins.length;
  return count>4?btn('已追蹤 '+count+' 項 ›','UI.page("journal","events")','ghost'):all
 }
 return goods+tracked+btn('釘選物資','UI.page("stock","goods")','ghost')+
 '<details><summary>追蹤隊伍、將領與工程</summary><div><input type="search" placeholder="搜尋名稱" oninput="UI.filter(this,\'.watch-row\')">'+items.filter(x=>!pins.some(p=>p.key===x.key)).map(x=>'<div class="watch-row">'+row(E(x.name),toggle(x.key,'追蹤'))+'</div>').join('')+'</div></details>'
}
function dayLog(v,logs){
 const kind=ui.logKind||'all';
 const related=[
  ...(['all','league'].includes(kind)?(g.league?.history||[]).filter(x=>x.aid).map(x=>({day:x.day,text:'會盟 · '+x.text,kind:'event'})):[]),
  ...(['all','life','trade'].includes(kind)?(v.publicLedger||[]).filter(x=>kind==='all'||(kind==='trade')===(x.kind==='採購')).map(x=>({day:x.day,text:x.kind+' #'+x.id+' · '+x.text,kind:'good'})):[])
 ];
 if(related.length)logs=[...logs,...related].sort((a,b)=>b.day-a.day);
 const days=[...new Set([...related,...v.logs,...(v.logHistory||[]),...v.replays,...(v.reportHistory||[])].map(x=>x.day))].sort((a,b)=>b-a);
 const day=ui.logDay||0;if(day&&!days.includes(day))days.unshift(day);
 const subset=day?logs.filter(x=>x.day===day):logs;
 const links=day?reports(v,day):"";
 return '<select aria-label="村誌日期" onchange="UI.set(\'logDay\',+this.value)">'+opt(0,'全部日期',day)+days.map(n=>opt(n,'第 '+n+' 日 · '+cal(n),day)).join('')+'</select>'+links+
 '<small>村誌保留最近 900 則，另列會盟派送與國庫核銷，舊存檔已移除的紀錄無法回補。點日期查看同日紀錄。</small>'+
 '<div><input type="search" placeholder="搜尋村誌" aria-label="搜尋村誌" oninput="UI.filter(this,\'.log\')">'+
 (subset.map(l=>'<div class="log '+E(l.kind)+'">'+btn(l.day+' 日','UI.day('+l.day+')','ghost')+'<span>'+E(l.text)+(l.count>1?' × '+l.count:'')+'</span></div>').join('')||'目前無此類紀錄。')+'</div>'
}

function returnPoint(){
 const keys={nation:['statePage','source','account','accountKind','frontTarget','frontN'],journal:['logDay','logKind'],coop:['topic','leagueCity'],policy:['studyFilter','studySubject'],stock:['period','flowItem'],farm:['staffFilter','staffOffset','fieldOffset','barnOffset','harvestOffset']};
 const copy=(src,names)=>Object.fromEntries(names.map(k=>[k,src[k]]));
 return {panel,key:section(panel),map,context:copy(ui,keys[panel]||[]),
  supply:panel==='supply'?[ui.material,ui.receiveAt]:null,resource:panel==='resource'?ui.resource:null,
  filters:panel==='build'?[ui.workItem,ui.workFilter,ui.shopOffset]:null,
  commerce:panel==='trade'&&ui.desk?copy(ui.desk,['page','mid','stop','person','place','from','to','bankMode','city','scan','compare','tripTeam','tripDay','tripRef','tripNumber']):null}
}
function show(k=''){
 if(k==='map'&&panel&&!map)ui.atlasOrigin={...returnPoint(),stack:route.slice()};
 if(k==='village'){delete ui.plot;delete ui.atlasOrigin}
 if(g&&panel&&k&&k!==panel&&!['map','village'].includes(k)){
  const last=route.at(-1);
  if(last?.panel===k&&panel!=='supply'&&panel!=='resource')route.pop();
  else {route.push(returnPoint());if(route.length>10)route.shift()}
 }else if(!k||k==='map'||k==='village')route.length=0;
 $('toast').classList.remove('on');
 if(k==='village'||k==='map'){map=k==='map';k=''}
 if(k==='network'&&Net.active&&g)k='coop';
 if(k==='trade'&&!ui.desk&&!ui.tPrefs&&g?.players[seat].trade.teams.some(c=>c.city&&c.manual&&!c.auto))ui.tPrefs={tab:'manual'};
 previous=panel;panel=k;refresh(true)
}
function close(){if(Net.active&&!g){if(!confirm('離開候場？此瀏覽器將保留席位資料。'))return;Net.leave()}show('')}
function changeSeat(id){
 seatPins.set(seat,{pins:ui.pins,watch:ui.watch,studyOrder:ui.studyOrder});
 resetView();Object.keys(ui).forEach(k=>delete ui[k]);seat=id;
 if(seatPins.has(id))Object.assign(ui,seatPins.get(id));else readPins()
}
function selectSeat(id){if(Net.active||!g.players[id])return;changeSeat(id);panel='';for(const k of ['marchLines','army','troops','hero','cid','reserveCannon','corpsName','ammo','cart','tPrefs','desk','target','city','via','source','statePage'])delete ui[k];refresh();save()}
function relocated(){
 for(const k of ['atlas','city','source','levy','target','tPrefs','desk'])delete ui[k];
 panel='';map=true
}
function clearMarchDraft(){delete ui.atlasOrigin;delete ui.plot;delete ui.marchStep;delete ui.marchLines;delete ui.via;delete ui.cid;delete ui.ammo;for(const k of kb(Battle.machines))delete ui['kit_'+k];route.length=0;panel='';map=false}
function act(a){
 if(['breakCamp','recall'].includes(a.type)){
  const m=Core.armies(g.players[seat]).find(x=>x.id===a.armyId);
  if(m?.stop?.arrived&&m.extraWeight){
   const goods=Object.entries(m.freight.stock).filter(([,n])=>n).map(([k,n])=>Data.items[k].name+' × '+n).join('、');
   if(!confirm('拔營將一併帶走 '+goods+'，尚餘 '+(m.capacity-m.load)+' 載。可取消並先交給同地守軍。確定離營？'))return
  }
 }
 if((a.type==='front'||a.type==='state')&&a.engine==='discard'&&!confirm('這道軍令授權撤離時棄置全部火砲、砲甲及工程器械，敵軍也可取得。仍保留傷員與人員。確定授權？'))return;
 if(a.type==='front'&&!['control','handover','supply','prepareExit','clearExit','search','normal','guard','chasePlan'].includes(a.op)){
  const w=g.wars.find(w=>w.player===seat&&w.id===a.id);
  if(w&&a.op!==w.stance&&(w.worksite||w.palisade!=null)&&!confirm('改令將拆除現有營防，已投入的木材與工日不退還。仍要改令？'))return
 }
 if(a.type==='v.edict'&&!confirm(Village.policyChange(g.players[seat],a)))return;
 if(a.type==='league'&&a.op==='send'){
  try{if(!confirm(League.aidQuote(g,g.players[seat],a)))return}
  catch(err){return toast(err.message)}
 }
 if(a.type==='army'&&a.op==='release'){
  const v=g.players[seat],c=v.corps.find(x=>x.cid===a.cid);
  if(!c)return toast('隊伍已離營或解編');
  if(!confirm('解編「'+c.name+'」？主將 '+v.heroes[c.hero].name+' 卸任，'+c.count+' 人歸入後備。'+(c.chest?'隨軍物資繳回。':'')+'原編制無法復原。'))return
 }
 if(a.type==='state'&&['offer','accept'].includes(a.op)){
  const h=g.state.rights.find(r=>r.id===a.id),offer=a.op==='offer';
  if(!h)return toast('這項權利已失效');
  const name=g.towns[h.city].name+Council.types[h.kind][0]+'權',peer=g.players[offer?a.to:h.owner]?.name;
  if(!peer||!a.n)return toast('請確認交易對象及價格');
  if(!confirm((offer?'轉讓「'+name+'」給 '+peer+'，收取 ':'向 '+peer+' 承接「'+name+'」，支付 ')+a.n+' 文。'+(offer?'提出後暫停使用，成交前可撤回。':'')+'成交後無法撤銷，剩餘期限及已用季額不重置。'))return
 }
 if(a.type==='state'&&a.op==='convert'&&!confirm('將核銷未償本金 '+a.n+' 文，換取 '+a.n/500+' 軍功。這筆本金不再償還，確定核銷？'))return;
 if(a.type==='v.dismissStudy'&&!confirm('撤回此將領會釋放席位。已投入的進度保留，費用不退。若無人留任將停止研習。'))return;
 if(a.type==='v.order'||a.type==='v.restock'){
  const v=g.players[seat],w=v.shops[a.i];
  if(w?.key.startsWith('butcher_')){
   const k=w.key.slice(8),stock=v.stock[k]||0,used=Math.max(0,a.n-Number(!!w.batch));
   if(a.n>0&&(a.type==='v.restock'||used>0&&stock-used<2)&&!confirm(Data.items[k].name+' 現有 '+stock+' 隻，育種至少需 2 隻。'+(a.type==='v.restock'?'補貨排程會持續消耗種畜。':'後續尚需 '+used+' 隻。')+'確定安排？')){refresh();return}
  }
 }
 if(a.type==='v.job'&&a.n<0&&a.key==='builders'){
  const v=g.players[seat],left=v.jobs.builders+a.n,priority=v.military?.work.length||0;
  if(left>=0&&(left<priority||left===priority&&v.plans.length)&&!confirm('調離後將有'+(left<priority?'軍工':'村內工程')+'停工。確定調離？'))return
 }
 if(a.type==='v.job'&&a.n<0&&['field','shop'].includes(a.key)){
  const v=g.players[seat],w=(a.key==='field'?v.fields:v.shops)[a.i];
  if(w&&w.workers+a.n===0&&(a.key==='field'?(g.day-1)%120<90:!w.paused&&!w.refit&&(w.batch?.left||w.restock||w.target&&!w.batch))&&!confirm('調走最後一人將中斷'+(a.key==='field'?'本田出勤':'本坊生產')+'，確定調離？'))return
 }
 if(Net.active&&g.battles.length&&a.type!=='result'&&a.type!=='cancelFuture'){
  if(!Object.hasOwn(Core.futureActions,a.type))return toast('會戰中可查看村務、預排生產或在途商隊指令');
  if(!confirm('將「'+Core.futureActions[a.type]+'」排入會戰後的決策，屆時按實際庫存與人力執行？'))return;
  a={...a,defer:true}
 }
 if(Net.active){Net.send(a);return}
 try{
 const out=Core.apply(g,seat,a);g=out.g;Commerce.done(a,g);
 if(a.type==='relocate')relocated();
 if(a.type==='next'&&g.ready[seat]&&!g.battles.length)selectSeat(g.players.find(x=>!g.ready[x.id]).id);
 if(a.type==='result'&&!g.battles.length){(ui.sections??={}).journal='battle';panel='journal';map=false}
 const notices=a.type==='next'&&g.halt&&!g.battles.length?g.players[seat].logs.filter(x=>x.day===g.day-1&&['event','bad'].includes(x.kind)).reverse():[];
 if(['army','recruit','disband','march','result','heal','recall','next'].includes(a.type))delete ui.troops;
 if(a.type==='army'&&a.op==='form')delete ui.corpsName;
 if(a.type==='march')clearMarchDraft()
 save();refresh();toast(notices.length?notices[0].text+(notices.length>1?' · 另有 '+(notices.length-1)+' 則，請查村誌':''):out.text)
 }catch(e){toast(e.message);if(a.type==='result')refresh()}
}
function receive(world,id){
 if(!g||seat!==id||!Net.active||panel==='network')setWorld(world,id);
 else if(world.revision!==g.revision){
  const prev=Core.pendingBattle(g,id),current=Core.pendingBattle(world,id);
  if(dispose&&prev&&(prev.id!==current?.id||prev.jointRound!==current?.jointRound)){dispose();dispose=null;battleNote=null}
  const old=g.players[id],p=world.players[id];
  if(old&&old.site!==p.site)relocated();
  if(!old||kb(p.troops).some(k=>p.troops[k]!==old.troops[k])||!!p.march!==!!old.march)delete ui.troops;
  if(old&&Core.armies(p).length!==Core.armies(old).length)delete ui.troops;
  if(old&&Core.armies(p).length>Core.armies(old).length)clearMarchDraft();
  if(Core.pendingBattle(g,id)&&!world.battles.length){(ui.sections??={}).journal='battle';panel='journal';map=false}
  g=world;refresh()
 }
}
function battle(cfg,replay,cb,progress,turn){
 $('toast').classList.remove('on');if(dispose)dispose();
 dispose=Battle.mount($('fight'),cfg,(orders,options)=>{dispose=null;cb?cb(orders,options):refresh()},replay,progress,turn)
}
function drill(i){
 const attack=i===1,def=i===2;
 const config={practiceLabel:true,rules:3,formation:2,mode:attack?'attack':def?'defend':'field',name:['長風原之戰','雁門攻城戰','石梁守備戰'][i],seed:12989+i,fort:i===0?0:3,own:{name:'陸昭',banner:'漢',skill:85,morale:85,tech:1,inf:def?17:31,pike:10,bow:14,cav:def?0:12,siege:attack?10:0,artillery:attack?2:0,ammo:30,kit:{ram:1}},enemy:{name:'賀蘭朔',banner:'朔',skill:82,morale:85,tech:1,inf:attack?15:33,pike:attack?8:13,bow:attack?9:13,cav:attack?0:13,siege:def?10:0,artillery:def?2:0,ammo:30,kit:{ram:1}}};
 battle(config)
}
function replay(i){const r=g.players[seat].replays[i];if(!r)return toast('這場戰役僅保留摘要');battle(r.config,r.orders)}
function cover(){
 const s=read(0);
 return `<main class="cover"><div class="coverInk"></div><div class="dust"></div><div class="call">
 <div class="emblem"><i></i>九 州 風 雲<i></i></div>
 <h1>山河策<span class="chop">參</span></h1><div class="subtitle">拓 土 開 疆　　商 通 四 海</div>
 <nav>${s?btn('繼續征程', 'UI.resume(0)','major'):''}${go('開創新局','setup',s?'':'major')}${go('沙場演武','drill')}${go('讀取進度','save')}${go('區網會盟','network')}</nav><div class="cover-guide">${go('遊玩指南','guide')}</div>
 </div><div class="corner">山 河 策　／　濤 生 卷　·　V3.0.2</div></main>`
}
function slotTitle(d){
 if(!d)return '舊紀錄無法讀取';
 const w=d.g;
 return E((w.players[d.seat]||w.players[0]).name)+' · 第 '+w.day+' 日 · '+(w.mode==='long'?'天下一統':'奉詔出師')+(w.battles.length?' · 會戰'+(d.battle?.round?'第 '+E(d.battle.round)+' 輪':'布陣'):'')+' · V'+w.version+' · '+E(d.time||'未記錄時間')
}
function setup(){
 const cities=all(Data.towns).filter(t=>t.owner>1).sort((a,b)=>Core.dist(null,'C01',a.id)-Core.dist(null,'C01',b.id));
 return `<div class="artstrip" style="background-image:url(art/village.webp)"><b>始於一村</b><span>統領十九人，經營田莊、開闢商路、收復城池。</span></div>
  <div class="formgrid"><label>戰役<select id="mode" onchange="document.getElementById('goal').disabled=this.value==='long'"><option value="short">奉詔出師 · 攻下一城</option><option value="long">天下一統 · 全境六十二城</option></select></label>
 <label>敵軍規模<select id="diff"><option value="ease">初征 · 七成守軍</option><option value="normal" selected>常制 · 標準守軍</option><option value="hard">勁敵 · 加三成守軍</option></select></label>
 <label>同機接力<select id="seats" onchange="UI.syncSites()">${[1,2,3,4,5].map(n=>opt(n,n===1?'單人遊玩':n+' 人同國合作',1)).join('')}</select></label>
<label>村名<input id="name" value="清溪村" maxlength="10"></label>
 <div id="foundings">${siteRows([0])}</div>
 <label>目標城池<select id="goal">${cities.map(t=>opt(t.id,t.name+' · '+Data.realms[t.owner],'N04')).join('')}</select></label>
 </div>
 <p class="note">同國各村共享大地圖與市場，輪流下令。每年 120 日，第 90 日秋收。國土盡失或所有村莊民心歸零即敗。</p>
 ${hasSlot(0)?'<p class="warn">即將取代自動紀錄 · '+slotTitle(read(0))+'。手動卷保留。</p>':''}${btn('立村啟程　›','UI.start()','gold wide')}
 ${g?.testing?'<div class="dv-new">'+btn('另開測試局','UI.start(true)','ghost')+'</div>':''}`
}
function saves(){
 if(Net.active)return '<p>會盟期間由主機保存進度。</p>'+btn('匯出本機副本','UI.download()');

 const actions=g?btn('另存 JSON 檔','UI.saveFile()','gold')+btn('下載進度','UI.download()','ghost'):'';
 const files='<div class="line">'+actions+'<label class="file">從檔案讀取<input type="file" accept=".json" onchange="UI.upload(this.files[0]);this.value=\'\'"></label></div>';
 const slots=[0,1,2,3].map(n=>{
  const d=read(n),occupied=hasSlot(n),writing=pendingWrites.has(n);
  const text=d?slotTitle(d)+'<small>'+d.g.players.length+' 村 · '+cal(d.g.day)+' · 可讀取</small>':occupied?'無法讀取 · '+E(readErrors.get(n)||'請先備份原卷'):'尚無紀錄';
  const write=g&&!g.testing&&n?btn(writing?'寫入中':'寫入第 '+n+' 卷','UI.save('+n+')','gold',writing):'';
  return box(n?'第 '+n+' 卷':'自動紀錄',row(text,write+btn('讀取','UI.resume('+n+')','',!d||writing)+(occupied?btn('備份','UI.download('+n+')','ghost',writing):'')))
 }).join('');
 return files+'<p id="slot-notice" role="status">'+E(autoFailure||slotNotice)+'</p><small>自動紀錄和三個手動卷保存在此瀏覽器。更換電腦、瀏覽器或搬移遊戲前，請另存 JSON 檔。手動卷不受自動保存影響。</small>'+slots+'<div class="line">'+btn('按鍵音效 · '+(muted?'關':'開'),'UI.mute()','ghost')+go('操作指南','guide','ghost')+(g?btn('返回標題','UI.home()','ghost'):'')+'</div>'
}
function manual(){
 return [
 ['立村與遷村','開局點「輿圖選址」，從十八處村址挑一處。城外的村莊沿支路接入鄰城，一城只接一村。之後可在「輿圖」點「村址」遷往其他可用地點，保留人口、建築與物資。'],
 ['初到清溪','點「農牧」安置村口流民，保留五人獵隊供糧，人口增加可再湊滿五人。春季至秋季要持續派人下田。秋收前建第二座穀倉，入冬保留木柴。村中每六天有機會迎來流民。'],
 ['軍府與將領','兵馬司的懸榜每七日換一次，接下委託前要留好往返軍糧。可派三支臨時遠征隊，另在兵部每營編一支常備隊，每隊需要不同將領。主官須先撤職才能出征，正在合研或帶商隊的將領須先結束任務。'],
 ['換裝與復員','選兵馬、換裝可檢查缺裝和傷兵。鄉勇及操作手出征各帶一份木械，基礎攻擊減少 25%。輕傷休養三日，重傷五日後轉輕傷。回村後可用庫存補裝。'],
 ['行商養軍','入商行查盛產、緊缺與市況。親自帶隊可在各城改買、改道，亦可直接委任多城商路。村口掛單使用商棧，請先調撥錢貨，或等城商抵村當面交易。'],
 ['親自帶隊','商行內可混裝出村。到站後開啟商行，看當地行情、保留回程糧，手動掛單再推進一日。補足旅費、口糧及牛馬草料後，能再去別城。旅資不足時會自動返村。'],
 ['沿途集結','兵馬選擇外城後，在輿圖選取沿途空地。可依序安排四個點，在末點停駐指定時辰後續行或返村。行軍中可傳令折返，停駐時可提前拔營。'],
 ['出征與軍令','先招募四人，再到兵馬編入長槍、刀盾。攻打松林盜寨只需行軍一日。選好陣勢，在箭程內可齊射，接戰可突擊。安排弓兵支援前排，對付高牆帶攻城兵，保留人手守村。'],
 ['征服城池','到輿圖選一座外城，先派斥候。軍報每十日降一階。攻下城池能設驛站，降低後續遠征時間。每年四季各三十日，打下目標城並守到當日結算即算勝利。'],
 ['國戰與城務','聲望達 100 可從邊城調兵。選國戰，檢視在途敵軍和抵達日期，提早運糧增援。驛道提升守軍上限，遠征至更遠的城時也能縮短接駁時間。'],
  ['操作與存檔','空白鍵推進一日，Esc 逐層返回。右上角存讀進度可寫入三個手動卷，另有自動紀錄。瀏覽器無法保存時，請按「另存 JSON 檔」或「下載進度」。下次從標題的「讀取進度」選「從檔案讀取」。'],

 ].map(([a,b])=>box(a,b)).join('')
}
function journal(v){
 const items=pending(v);
 const categories={all:'全部',army:'軍事',trade:'商貿',league:'盟村',life:'經營'};
 const channel=l=>/盟村|會盟|求援|議政|聯軍/.test(l.text)?'league':/商隊|行商|交割|商棧|貨單|交易/.test(l.text)?'trade':/守軍|出征|交戰|攻城|兵|戰報|敵軍|斥候|俘虜/.test(l.text)?'army':'life';
 const kind=ui.logKind||'all',logs=[...v.logs,...(v.logHistory||[])].filter(l=>kind==='all'||(l.group||channel(l))===kind);
 const channels='<div class="flow-links">'+Object.entries(categories).map(([k,t])=>btn(t,"UI.set('logKind','"+k+"')",kind===k?'gold':'ghost')).join('')+'</div>';
 const ongoing=(g.state.engagements||[]).filter(b=>b.actor===seat||b.player===seat).map(b=>row(E(b.config.name)+' · '+(b.round||0)+' 輪',g.ready[seat]?'等候盟村':actbtn('續戰至下一日',{type:'next',n:1},'gold'))).join('');
 if(section('journal')==='battle')return ongoing+(g.remainingDays&&!g.ready[seat]?row('先前快進尚餘 '+g.remainingDays+' 日',actbtn('繼續推進',{type:'next',n:g.remainingDays},'gold')):'')+box('戰報重播',reports(v)||'尚無戰報')+btn('回兵部補編','UI.page("marshal","teams")');
 return box('待辦 · '+items.length,items.join('')||'目前沒有待辦')+box('追蹤清單',tracks(v,true))+box('當地大事',channels+dayLog(v,logs))
}
function court(v){return Desk.court(g,v,mug,g.testing||Net.active?[]:album(seat))}
function coop(v){
 const n=g.players.filter(p=>p.id!==seat);
 const tab=section('coop');
 const status=(Net.active?box('區網會盟',E(Net.status())+Net.seats(g)+Net.invitations()+btn('離開會盟','UI.home()','ghost')):box('各村動向',g.players.map(p=>row(E(p.name)+' · '+p.pop+' 人',g.ready[p.id]?'已準備':p.id===seat?'本村':Net.active?'議事中':btn('接手','UI.seat('+p.id+')'))).join('')));
 const assist=(n.length?box('運送援助','<small>派一名閒將、一名挑夫及一名護衛，按載重備牛，封存往返旅資與補給。遇劫按實交付，滿倉餘貨返村。</small>'+ `<div class="line"><select id="to">${n.map(p=>opt(p.id,p.name+' · '+Core.dist(g,v.home,p.home)+' 日')).join('')}</select><select id="goods">${opt('gold','銅錢')+kb(v.stock).filter(k=>v.stock[k]>0).map(k=>opt(k,Data.items[k].name)).join('')}</select><input type="number" min="1" id="amt" value="50" style="width:80px">${btn('送出',"UI.aid()")}</div>`+g.aid.filter(a=>a.to!=null).map(a=>'<p>第 '+a.day+' 日送達'+E(g.players[a.to].name)+'</p>').join(''))+Core.armies(v).map(m=>box('委任指揮 · '+E(Core.targetName(g,m.target)),g.players.map(p=>actbtn(E(p.name),{type:'delegate',n:p.id,armyId:m.id},m.commander===p.id?'gold':'ghost')).join(''))).join(''):'');
 return League.view(g,v,box,tab)+(tab==='status'?status:'')+(tab==='aid'?assist:'')
}


function ranksView(v){
 if(v.econ.army)v={...v,...v.econ.camp};
 const current=ui.n||1;
 const slots=kb(Core.units).map(k=>{
  const gear=Core.gear[k],n=k==='siege'?Math.max(5,Math.floor(current/5)*5):current;
  const level=i=>!i?'鄉勇':k==='siege'?'重砲組':i+' 階';
  return box(Core.units[k][0]+'　·　在營 '+v.troops[k]+' 人',v.ranks[k].map((q,i)=>{
   if(!q)return '';
   const next=gear[i+1],old=gear[i];
   const qty=Math.min(q,k==='siege'&&i?n:current),retire=actbtn((i?'退為鄉勇 ':'歸田 ')+qty,{type:'army',op:'demote',k,tier:i,n:qty},'ghost');
   if(!next)return row(level(i)+' ×'+q,retire);
   const ask=kb(next).filter(x=>next[x]>(old[x]||0)),fee=i?40*(i+1):0;
   const tech=k==='gun'?[5,7,9][i]:k==='siege'?9:[k==='cav'?2:['bow','pike'].includes(k)?1:0,1,4][i],legacy=k==='siege'?3:k==='gun'?Math.max(2,i*2):Math.max(1,i*2);
   const locked=v.tech.M<tech&&v.tech.war<legacy,step=k==='siege'?5:1;
   const cap=locked?0:step*Math.floor(Math.min(q,fee?Math.floor(v.gold/fee):q,...ask.map(x=>Math.floor((v.stock[x]||0)/(next[x]-(old[x]||0)))))/step);
   const qtyKey=k+i,size=cap&&ui.fit?.[qtyKey]===current?cap:n;
   const material=ask.map(x=>{
    const need=(next[x]-(old[x]||0))*size,stock=v.stock[x]||0;
    const detail=Industry.qualityText(v,x);
    const text=Data.items[x].name+' '+stock+' / '+need+(stock<need?'　缺 '+(need-stock):'');
    return btn(E(text),'UI.obtain('+JSON.stringify(x)+')','ghost')+(stock&&detail?'<small>'+E(detail)+'</small>':'')
   }).join('');
   const parts=kb(old).map(x=>Data.items[x].name+' × '+Math.round(old[x]*size)+(next[x]?' 沿用':' 回收')).join('、');
   const selection=cap&&cap!==n?btn(size===cap?'按批次':'選可換全數 '+cap,'UI.fit('+JSON.stringify(qtyKey)+','+(size===cap?0:current)+')','ghost'):'';
   return row(level(i)+' ×'+q+' → '+level(i+1)+material+'<small>'+parts+'</small><small>軍制 '+tech+' 級 · '+(fee*size)+' 文'+(locked?' · 軍制不足':q<size?' · 人數不足':fee*size>v.gold?' · 村款不足':'')+'</small>',selection+actbtn('換裝 '+size,{type:'equip',k,from:i,n:size},'gold',size<1||size>cap)+retire)
  }).join('')||'<small>尚無此兵種</small>')
 }).join('');
 const recovery=kb(Core.units).filter(k=>v.muster[k]).map(k=>{
  const a=Core.gaps(v,k);return row(Core.units[k][0]+' · 原 '+a.goal+'<small>健兵 '+a.now+'　行軍 '+a.away+'　負傷 '+a.recover+'</small>','即缺 '+a.short+'<small>歸隊後缺 '+a.lost+'</small>'+(a.lost?btn('預覽補員','UI.replaceLoss("'+k+'")','ghost'):'') )
 }).join('');
 return box('軍備整編',row('每批人數',[1,3,5,10,...(v.pop>=200?[100,500]:[]),...(v.pop>=2000?[1000,5000]:[])].map(n=>btn(n+' 人','UI.set("n",'+n+')',current===n?'':'ghost')).join('')+go('返回兵馬','army','gold'))+
 '<small>材料顯示庫存 / 所需。升階繳回舊裝，相同部件沿用。出征優先選高階兵。重砲每五人一組，五副鐵甲與一門砲，完整砲組解甲一次五人。鄉勇及操作手出征每人需一木材，攻擊修正 −25%。一至三階正規兵的攻擊加成為 8%、23%、43%。</small>')+
 `<div class="cols"><div>${slots}</div><div>${box('重整上次出征編制',recovery||'尚無出征戰報。')+box('傷兵營',v.wounded.map(w=>row(kb(w.units).filter(k=>w.units[k]).map(k=>Core.units[k][0]+' '+w.units[k]).join('、'),w.away?'返村後休養':w.days+(w.heavy?' 日轉輕傷':' 日內歸隊'))).join('')||'無人負傷。')+box('兵械來源',btn('工坊鍛造','UI.page("build","shops")')+' '+go('採購物資','trade')+'<p>火銃每次射擊耗一份火藥，每人預配五份，砲每門預配二十五份。倉內火藥 '+(v.stock.gunpowder||0)+' 份。</p>')}</div></div>`
}
function nation(v){
 const own=all(g.towns).filter(t=>t.owner===1);
 const s=own.find(t=>t.id===ui.source)||own.find(t=>t.id===v.home)||own[0];
 const desk=StateView.view(g,v,s,ui,{row,box,btn,actbtn,opt});
 const links=Core.edges.filter(([a,b])=>a===s.id||b===s.id).map(([a,b])=>g.towns[a===s.id?b:a]).filter(t=>t.owner>1);
 const t=links.find(t=>t.id===ui.levy)||links[0],days=t?Core.dist(g,s.id,t.id):0;
 const n=Math.max(0,Math.min(s.men-2,ui.levyMen||10)),fee=200+n*(60+days*5);
 const picker=`<select class="wide" aria-label="國戰城鎮" onchange="UI.set('source',this.value)">${own.map(c=>opt(c.id,c.name+' · 守 '+c.men+' 人',s.id)).join('')}</select>`;
 const road=s.project?'第 '+s.project.day+' 日竣工':s.works>=3?'驛道已完備':actbtn('修驛道 '+fmt(Core.worksCost(s))+' 文',{type:'works',target:s.id},'gold',v.gold<Core.worksCost(s));
 const plan=t?`<select class="wide" aria-label="國戰目標" onchange="UI.set('levy',this.value)">${links.map(c=>opt(c.id,c.name+' · '+Data.realms[c.owner],t.id)).join('')}</select>
 <p>${report(t.id,v)}</p>
 <label>調兵人數 <input style="width:80px" type="number" min="1" max="${Math.max(0,s.men-2)}" value="${n}" onchange="UI.set('levyMen',Math.trunc(+this.value))"></label>
 <p>出師 ${days} 日，耗城糧 ${n*days} 份、村庫 ${fmt(fee)} 文。出征後留守 ${s.men-n} 人 · 至少留守兩人。</p>
 <div class="flow-short">${[!Fronts.legal(g,t)&&'目前不可攻打此城',n<1&&'無可調兵員',n*days>s.grain&&'城糧缺 '+(n*days-s.grain)+' 份',fee>v.gold&&'村款缺 '+fmt(fee-v.gold)+' 文',v.fame<100&&'聲望尚差 '+(100-v.fame),v.spy&&'斥候已外派'].filter(Boolean).join(' ／ ')}</div>
 ${actbtn('奉調出征',{type:'levy',from:s.id,target:t.id,n},'gold',!Fronts.legal(g,t)||n<1||n*days>s.grain||fee>v.gold||v.fame<100)} ${actbtn('派斥候',{type:'spy',target:t.id,n:5},'ghost',!!v.spy)}`:'此城附近沒有敵國城池。';
 const wars=g.wars.filter(w=>w.owner===1||g.towns[w.to].owner===1||Core.sight(g,v,w.from).rank>=3);
 const front=wars.map(w=>row(E(g.towns[w.from].name)+' → '+E(g.towns[w.to].name)+'<small>'+Data.realms[w.owner]+' '+w.men+' 人 · 軍糧 '+w.food+' 份</small>','第 '+w.arrival+' 日抵達')).join('');
 const realms=Data.realms.slice(1).map((name,i)=>{const list=all(g.towns).filter(c=>c.owner===i+1);return row(name+'<small>'+E(list.find(c=>c.seat)?.name||'')+'</small>',list.length?list.length+' 城':'已亡')}).join('');
 return box('中原王朝　·　'+own.length+' / 62 城',row('聲望 '+v.fame+'　·　軍功 '+v.merit+'　·　庫銀 '+fmt(v.gold),go('查閱輿圖','map'))+picker)+desk+(ui.statePage&&ui.statePage!=='home'?'':
 `<div class="cols"><div>${box(s.name+' · 城務',row('守軍 '+s.men+' / '+s.cap+' · 後備 '+s.levies,actbtn('增援 500 文',{type:'support',target:s.id},'',s.levies<=0||s.men>=s.cap+10||v.gold<500))+
 row('門耐久 '+s.gate+' · 府庫 '+s.treasury+' 文','')+row('城糧 '+s.grain+' 份',actbtn('商隊送糧 500 份',{type:'supply',target:s.id},'ghost',Village.food(v)<500))+
 g.aid.filter(a=>a.town===s.id).map(a=>'<small>第 '+a.day+' 日到糧 '+a.n+'</small>').join('')+
 row('驛道 '+s.works+' 級',road)+'<small>每級增加五名守備上限，縮短由本村經此城出征的接駁日數並節省軍費。城池易主時中止在建工程。</small>')+
 box('相鄰城池出兵',plan+'<small>本村聲望滿 100 可自費調兵，須有戰詔。軍功兵權可在軍團頁調動國軍。城兵依實際抵達日自動攻守。駐軍每日消耗城糧，缺糧守備削弱。親自帶兵請至兵馬司。</small>')}</div><div>${box('在途軍報',front||'暫無已知戰事。')+box('諸國形勢',realms)}</div></div>`)
}
function tasks(v){
 const entries=Core.offers(g,v);
 return box('軍事委託　·　已完成 '+v.jobsDone+' 件',row('第 '+(Math.floor((g.day-1)/7)*7+8)+' 日換榜',go('返回兵馬','army','gold'))+'<small>出榜七日，可與討賊、攻城同時分隊。賞金在返村覆命後發放。撤回或戰敗將失去聲望，賞金未扣軍餉。</small>')+
 (entries.map(j=>box('★'.repeat(j.star)+'　'+j.name,row(j.issuer+' · '+j.goal+'　'+(j.men?'預估 '+j.men+' 敵兵':'無戰鬥')+'<small>最低 '+(j.star+1)+' 人　往返 '+(Math.ceil(j.duration/2)*2)+' 日　賞金 '+j.award+' 文　軍功 '+j.merit+'</small>',btn('選用兵力',"UI.pickTask('"+j.id+"')",'',Core.armies(v).length>=3)))).join('')||'<p>本期委託已接完。</p>')
}
function musterBox(v){
 const k=ui.unitType||'inf',tier=k==='siege'?3:ui.armTier||1,groups=ui.groups||1;
 const q=Core.muster(v,k,tier,groups);
 const missing=q.missing.length?'<p class="warn">不足 · '+E(q.missing.join('、'))+'</p>':'';
 return box('折衝府 · 直接整編',
  '<div class="unitpick army-order"><label>兵種<select onchange="UI.set(\'unitType\',this.value)">'+kb(Core.units).map(t=>opt(t,t==='siege'?'重砲':Core.units[t][0],k)).join('')+'</select></label>'+
  '<label>兵階<select onchange="UI.set(\'armTier\',+this.value)">'+(k==='siege'?[3]:[1,2,3]).map(t=>opt(t,t+' 階',tier)).join('')+'</select></label>'+
  '<label>組數<input type="number" min="1" max="50000" value="'+groups+'" onchange="UI.set(\'groups\',Math.max(1,Math.min(50000,Math.floor(+this.value||1))))"></label></div>'+
  '<p>轉用刀盾鄉勇 '+q.from+' 人，另調閒人 '+q.idle+' 人<br>'+kb(q.parts).map(t=>Data.items[t].name+' × '+q.parts[t]).join('、')+'</p>'+missing+
  actbtn('整編 '+q.num+' 人 · '+q.cost+' 文',{type:'army',op:'muster',k,tier,groups},'gold wide',!!missing))
}
function marshal(v){
 const d=v.military,b=Core.barracks(v),bank=v.econ.army?v.econ.camp:v;
 const admin=(name,op,args={},off=false,style='ghost')=>actbtn(name,{type:'army',op,...args},style,off);
 const units=ui.troops||{...v.troops},count=Core.count(units);
 const free=v.heroes.map((h,i)=>Village.busy(v,i)?null:i).filter(i=>i!==null);
 const hero=free.includes(ui.hero)?ui.hero:free[0];
 const brief=force=>kb(force).filter(k=>force[k]).map(k=>Core.units[k][0]+' '+force[k]).join('　');
 const team=box('兵部 · 編立常備隊',row('軍營 '+b.levels.length+' 座　空隊額 '+b.available+'<small>佔營 '+b.used+' / '+b.capacity+' 人，含傷兵、出征將領和車夫</small>',go('返回兵馬','army','gold'))+
  '<p>從後備軍選兵，至少一組正規兵。部隊返村後保留主將、隊名和餘資。缺少裝備可先'+go('換裝','ranks','ghost')+'。</p>'+
  '<label>主將<select class="wide" onchange="UI.set(\'hero\',+this.value)">'+free.map(i=>opt(i,v.heroes[i].name+'　武 '+v.heroes[i].war+'　統 '+v.heroes[i].lead,hero)).join('')+'</select></label>'+
  '<div class="unitpick">'+kb(units).map(k=>troopPicker(v,k,units[k])).join('')+'</div>'+
  row(btn('全選','UI.fill(1)','ghost')+btn('清空','UI.fill(0)','ghost'),'<b>選中 '+count+' 人</b>')+
  '<label>隊名<input id="corps-name" class="wide" maxlength="16" value="'+E(ui.corpsName||'')+'" oninput="UI.ui.corpsName=this.value" placeholder="第'+(d.serial+1)+'軍"></label>'+
  btn('編立部隊','UI.act({...'+JSON.stringify({type:'army',op:'form',units,hero})+',name:document.getElementById("corps-name").value.trim()})','gold wide',!count||!b.available||hero==null));
 const corps=v.corps.map(c=>{
  const cid=c.cid,h=v.heroes[c.hero];
  return box(E(c.name)+' · '+c.count+' 人',row('<span data-subject="c'+cid+'">'+E(h.name)+'</span>'+(h.injury?' · 傷休 '+h.injury+' 日':h.captive?' · 被俘':'')+'<small>士氣 '+c.mood+'　疲勞 '+c.fatigue+'　操演 '+c.drill+'/7</small>',
    btn('追蹤／取消','UI.watch("c'+cid+'")','ghost')+btn('出征','UI.dispatch('+cid+')','gold',!c.count||h.captive||h.injury))+
   '<small>'+brief(c.units)+'</small>'+row('在營軍令',['待命','操演','守城'].map((s,i)=>{const op=['ready','drill','guard'][i];return admin(s,op,{cid},false,c.mode===op?'':'ghost')}).join(''))+
   (c.chest?row('隨軍 '+c.chest.gold+' 文 · '+Village.food(c.chest)+' 糧 · '+(c.chest.stock.gunpowder||0)+' 藥',admin('繳回', 'unload',{cid})):'')+
   row(admin('調入所選 '+count+' 人','reinforce',{cid,units},!count),admin('換主將','change',{cid,hero},hero==null)+admin('解編','release',{cid})))
 }).join('');
 const project=i=>{
  const p=Core.campPlan(v,i);
  return row((i<0?'新建軍營':'第 '+(i+1)+' 營升至 '+p.result+' 級')+' · '+Core.capTable[p.result]+' 人<small>木 '+p.wood+'　石 '+p.stone+'　'+p.days+' 日</small>',
   admin(i<0?'新建':'擴建','camp',{index:i},d.work.length>=3||i>=0&&d.work.some(w=>w.index===i)))
 };
 const work=box('營造與軍工 · '+d.work.length+'/3','<p>'+(v.econ.army?'軍營專庫':'村庫')+'　木 '+(bank.stock.wood||0)+'　石 '+(bank.stock.stone||0)+'　鐵 '+(bank.stock.iron||0)+'</p><small>動工先扣料。每件優先調一名營造工，每天加耗一份糧。同時最多三件。每營每級日費 10 文。</small>'+
   d.work.map((w,i)=>row(w.name,'餘 '+w.days+' 日'+(v.jobs.builders>i?'':' · 停工'))).join('')+project(-1)+b.levels.map((l,i)=>l===10?row('第 '+(i+1)+' 營','滿級 · 1,000 人'):project(i)).join(''));
 const gear=box('攻城器械','<small>出征時另選攜帶數量。操作手從該線操作兵、刀盾和長槍調用。每類每輪有 12% 機會損壞一具。</small>'+
  kb(Battle.machines).map(k=>{
   const [name,w,i,n,p,where]=Battle.machines[k];
   return row('<b>'+name+' × '+(d.kit[k]||0)+'</b> · '+({gate:'近門',range:'遠攻',wall:'登城'})[where]+'<small>木 '+w+'　鐵 '+i+'　'+Math.ceil(n*(v.tech.M>=3?.85:1))+' 日<br>操作 '+n+' 人　結構值 '+p+'</small>',admin('製作','make',{k},d.work.length>=3))
  }).join(''));
 const prisoners=d.captives.length?box('被俘兵員',d.captives.map(p=>{
  const free=g.towns[p.where]?.owner===1||Core.bandit(p.where)&&!v.camps[+p.where[1]];
  return row((Core.targetName(g,p.where)||'失聯')+' · '+p.n+' 人',admin(free?'接回':'贖回 '+p.n*60+' 文','ransom',{id:p.id}))
 }).join('')):'';
 const tab=section('marshal');
 return tab==='works'?work+gear:tab==='captives'?(prisoners||box('俘虜','目前沒有被俘兵員')):team+corps+musterBox(v.econ.army?{...v,...bank}:v)
}
function marchLoad(v,order){
 const kit=v.military?.kit||{};
 return '<details class="muster"><summary>行裝與器械 · '+(order.cart||1)+' 牛車</summary>'+
  row('每車一名車夫，先扣去回自耗','<select aria-label="車型" onchange="UI.set(\'cart\',+this.value)">'+[1,2,3].map(n=>opt(n,n+' 牛 · '+300*n+' 載',order.cart)).join('')+'</select>')+
  row('砲銃混編 · 預留給重砲','<select aria-label="重砲預留" onchange="UI.set(\'reserveCannon\',+this.value)">'+[0,1,2,3].map(n=>opt(n,n?n+' 輪':'按接戰順序',order.reserve)).join('')+'</select>')+
  '<div class="unitpick army-order"><label>火藥<input placeholder="自動" type="number" min="0" value="'+(order.ammo??'')+'" onchange="UI.set(\'ammo\',this.value===\'\'?undefined:+this.value)"></label>'+
  kb(kit).filter(k=>kit[k]).map(k=>'<label>'+Battle.machines[k][0]+' / '+kit[k]+'<input type="number" min="0" max="'+kit[k]+'" value="'+order.kit[k]+'" onchange="UI.set(\'kit_'+k+'\',+this.value)"></label>').join('')+
  '</div><small>重砲需整組，每門每發 5 藥。火銃每發 1 藥。留空按庫存配發，無藥仍可出發。</small></details>'
}
function campCargo(v,m,groups){
 const stops=m.stop,others=groups.filter(c=>Core.sameCamp(m,c));
 if(!stops&&!m.extraWeight)return '';
 const capacity=c=>Math.max(0,c.capacity-c.load);
 const follow=stops?.points?btn('另派部隊送貨至此','UI.rally('+m.id+')','ghost'):'';
 const list=Object.keys(m.freight?.stock||{}).flatMap(k=>Industry.distribution(m.freight,k).map((n,i)=>{
  if(!n)return '';
  const label=E(Data.items[k].name)+' '+(i+1)+' 階 × '+n;
  return row(label,others.map(c=>{
   const limit=Math.min(n,Math.floor(capacity(c)/Trade.weight(k)));
   const id='camp-'+m.id+'-'+c.id+'-'+k+'-'+i;
   return '<div>交給 '+E(c.name||v.heroes[c.hero].name)+' · 空載 '+capacity(c)+
    (limit?`<input aria-label="交接數量" id="${id}" type="number" min="1" max="${limit}" value="${limit}">`+
     btn('交接',`UI.passCargo('${id}',${m.id},${c.id},'${k}',${i+1})`,'ghost'):' · 載重不足')+'</div>'
  }).join(''))
 })).join('');
 const post=stops?.arrived&&Core.fieldCamp(g,m);
 return (post?row('行營 · '+(post.hp?'木柵 '+post.hp:post.build?'施工 '+post.work+' / 600':'未加固'),Object.entries(post.stores[v.id]?.stock||{}).filter(([,n])=>n).map(([k,n])=>E(Data.items[k].name)+' × '+n).join('、')||'無寄存物資'):'')+
 row('隨軍貨物 '+m.extraWeight+' 載 · 空載 '+capacity(m),follow)+
  (list?'<details><summary>隨軍貨單與行營交接</summary>'+list+(others.length?'':'<small>兩隊須同地停駐滿兩時辰。未移交的貨物隨原隊離營。</small>')+'</details>':'')
}
function army(v){
 const m=v.march,idle=Village.idle(v),groups=Core.armies(v),jobs=Core.offers(g,v);
 const squad=v.corps.find(c=>c.cid===ui.cid);
 const canHire=v.admin&&(v.short||v.morale<35)?0:Math.max(0,Math.min(v.gate,Village.housing(v)-v.pop,Math.floor(v.gold/Estate.fee(v))));
 if(v.econ.army)v={...v,...v.econ.camp};
 const amt=ui.n||1;
 const intro=`<div class="milhead">${mug(v.heroes[m?.hero||0]?.art||0)}<div><h3>兵馬司</h3>後備 ${Core.count(v.troops)}　駐隊 ${v.corps.reduce((n,c)=>n+c.count,0)}　出征 ${groups.reduce((s,x)=>s+x.count,0)}　負傷 ${v.hurt}　閒置 ${idle}<br>${v.raid.arrival?'來襲 '+v.raid.men+' 人，抵村日 '+v.raid.arrival:'城防 '+v.buildings.wall+' 階　·　兵法軍制 '+v.tech.M+' 級　門耐久 '+v.gateHP}</div><div class="milnav">${go('兵部與軍工','marshal','gold')+go('懸榜','tasks')+go('換裝','ranks')+go('國戰','nation')+btn('戰報','UI.page("journal","battle")')}</div></div>`;
 const train=box('軍需庫房',row((v.econ.army?'軍營專庫':'村庫')+'　'+fmt(v.gold)+' 文 · '+Village.food(v)+' 糧',actbtn(v.econ.army?'切回村庫':'啟用軍營專庫',{type:'t.armyBank'},'ghost')+btn('調撥','UI.desk("banks")')))+box('募兵整編',row('可招流民 '+canHire+' 人',canHire?actbtn('安置 '+canHire+' 人',{type:'v.hire',n:canHire},'gold'):btn('調派人手','UI.page("farm","people")'))+row('每次編入 '+amt+' 人 · 閒人 '+idle+' · 空營位 '+(Core.barracks(v).capacity-Core.barracks(v).used),[1,3,5,10,...(v.pop>=200?[100,500]:[]),...(v.pop>=2000?[1000,5000]:[])].map(x=>btn(x+' 人','UI.set("n",'+x+')',amt===x?'':'ghost')).join(''))+
 kb(Core.units).map(k=>{const [name,price,key,w,note]=Core.units[k],q=Core.draft(v,k,amt);
 return row(`<b data-subject="recruit-${k}">${name}　${v.troops[k]}</b><small>${note}</small><small>${q.missing||(k==='siege'?'操作手，器械另製':('本批正規 '+q.used+' · 鄉勇 '+(amt-q.used)))}</small>`,actbtn(k==='siege'&&!v.ranks.siege[0]&&v.ranks.siege[1]>=5?'−5':'−',{type:'disband',k},'ghost',!v.troops[k])+actbtn(q.missing?'缺裝或軍制不足':'＋'+amt+' · '+q.cost+' 文',{type:'recruit',k,n:amt},'',Core.barracks(v).used+amt>Core.barracks(v).capacity||idle<amt||v.gold<q.cost||(k==='cav'&&v.tech.M<2&&!v.tech.war)||(k==='gun'&&(q.used!==amt||(v.tech.M<5&&v.tech.war<2)))))}).join('')+'<small>兵法軍制一階開放槍弓正規軍，二階開放騎兵，三階輕器械募費減 15%。刀盾缺裝時招為鄉勇，出行每人攜木械一件。槍、弓、騎、銃須全套配備。駐軍每組日餉一、二、三階各 1、2、4 文。重砲五人計一組。</small>');
 const treat=Math.min(v.stock.hemostatic||0,v.wounded.filter(w=>!w.away).reduce((s,w)=>s+w.n,0));
 const stance=box('醫療與巡防',row('止血散 '+(v.stock.hemostatic||0)+' 份 · 可治 '+treat+' 人',btn('藥材來源','UI.obtain("hemostatic")','ghost')+actbtn('治一人',{type:'heal'},'ghost',!v.wounded.some(w=>!w.away)||!v.stock.hemostatic))+
 v.wounded.map(w=>'<small>'+(w.heavy?'重傷轉輕傷 · ':'輕傷 · ')+w.n+' 人 · '+(w.away?'隨軍返程中':'休養 '+w.days+' 日')+'</small>').join('')+
 row('每五日 45 文，查探近境',actbtn(v.patrol?'停止巡防':'開啟巡防',{type:'patrol'})));
 let action='';
 const live=groups.map(m=>box(m.standoff?'兩軍相持':m.engaged?'會戰中':m.back?'班師回朝':m.stop?.arrived?m.stop.spent>=2?'行營':'停駐':'行軍途中',`<h3 data-subject="m${m.id}">${E(m.name||'')}　${E(v.heroes[m.hero].name)}　→　${Core.targetName(g,m.target)}</h3><p>距${m.back||m.stop?.turn?'返村':'抵達'} ${m.left} 日　·　健兵 ${m.count} 人</p><p>軍糧 ${m.food}　餘餉 ${m.pay} 文<br>火藥 ${m.ammo}　草料 ${m.feed||0}　車夫 ${m.drivers||0}</p>${m.standoff?actbtn(m.renew?'已傳令續戰':'整隊續戰',{type:'renew',armyId:m.id},'gold',m.renew):''}${campCargo(v,m,groups)}${m.stop?row((m.stop.arrived?'停駐中 · 餘 ':'集結點停駐 ')+(m.stop.hours-m.stop.spent)+' 時辰後'+(m.stop.turn?'折返':'續行'),m.stop.arrived?actbtn('提前拔營',{type:'breakCamp',armyId:m.id},'ghost',m.stop.hours===m.stop.spent):''):''}${actbtn('傳令折返',{type:'recall',armyId:m.id},'ghost',m.back||m.engaged)} ${actbtn('推進至事件',{type:'next',n:30},'gold')}`)).join('');
 if(groups.filter(m=>!m.cid).length<3||v.corps.length){
  const options=['B0','B1','B2'].filter(x=>v.camps[+x[1]]).concat(jobs.map(j=>j.id),kb(g.towns).filter(k=>g.towns[k].owner>1).sort((a,b)=>Core.dist(g,v.home,a)-Core.dist(g,v.home,b)),kb(g.towns).filter(k=>g.towns[k].owner===1&&k!==v.home));
  if(!options.length)return intro+({care:stance,train,live:live||'尚無外勤隊伍。'}[section('army')]||box('出征整備','目前沒有可征討目標。'+go('查看懸榜','tasks')));
  if(ui.target&&!options.includes(ui.target)){ui.marchStep=1;delete ui.via}
  if(ui.cid&&!squad){delete ui.cid;ui.marchStep=2}
  const target=ui.target=options.includes(ui.target)?ui.target:options[0];
  const job=jobs.find(j=>j.id===target);
  const localRoute=g.towns[target]?.owner===1;
  const enemy=job?job.issuer+' · '+(job.men?'敵 '+job.men+' 人':'無戰鬥')+'<small>賞 '+job.award+' 文 · 最少 '+(job.star+1)+' 人</small>':Core.bandit(target)?'賊兵 '+v.camps[+target[1]]+' 人':localRoute?'本國沿途集結，停駐後原路返村':report(target,v);
  if(!squad&&ui.hero!=null&&ui.marchStep===3&&(!v.heroes[ui.hero]||Village.busy(v,ui.hero)))ui.marchStep=2;
  const h=ui.hero=Number.isInteger(ui.hero)&&ui.hero>=0&&v.heroes[ui.hero]&&!Village.busy(v,ui.hero)?ui.hero:v.heroes.findIndex((_,i)=>!Village.busy(v,i));
  const units=squad?.units||ui.troops||{...v.troops};
  const via=ui.via?.id===target?ui.via:null;
  const pointPlan=via?'<small>依序經過 '+via.points.split('-').map(s=>s.split('_').map(n=>Number(n)/100).join('，')).join(' → ')+'</small>'+
   row('選點間路線',`<select onchange="UI.waypoint('direct',this.value==='field')"><option value="road">沿驛路經過各點</option><option value="field" ${via.direct?'selected':''}>依序直行</option></select>`)+
   (via.delivery!=null?'<small>滿兩時辰卸貨。原隊不在時交同地己方部隊，餘貨原地寄存。滿百木且有人駐守時用於加固。</small>':'')+
   row('末點停駐（時辰）',`<input type="number" min="0" step="1" value="${via.waitHours||0}" onchange="UI.waypoint('waitHours',+this.value)">`)+
   row('停駐後',localRoute?'原路返村':`<select onchange="UI.waypoint('turnHome',this.value==='home')"><option value="go">續往目標</option><option value="home" ${via.turnHome?'selected':''}>原路返村</option></select>`)+
   '<small>連續停駐兩時辰設行營。每日照付糧餉，已計入軍需。</small>':'';
  const order={type:'march',...(ui.marchLines?.length?{lines:ui.marchLines}:{}),...(via?{...(via.delivery!=null?{delivery:via.delivery}:{}),via:via.points,direct:!!via.direct,waitHours:via.waitHours||0,turnHome:localRoute||!!via.turnHome}:{}),target,hero:squad?squad.hero:h,cid:squad?.cid,units,cart:ui.cart||1,reserve:ui.reserveCannon||0,ammo:ui.ammo,
   kit:Object.fromEntries(kb(Battle.machines).map(k=>[k,Math.min(ui['kit_'+k]||0,v.military.kit[k]||0)]))};
  let info='',off=false;
  try{const p=Core.preview(g,v.econ.army?{...v,inCamp:true,econ:{...v.econ,camp:g.players[seat]}}:v,order);off=p.missing.length>0;
   const chest=squad?.chest,held=k=>chest?.stock[k]||0;
   const cargo=k=>(order.lines||[]).reduce((s,l)=>s+(l.k===k?l.n:0),0);
   const grass=Math.min(p.feed,held('hemp')+(v.stock.hemp||0)-cargo('hemp'));
   const rice=p.feed-grass,ownFood=Math.max(0,(chest?Village.food(chest):0)-Math.min(rice,held('rice')));
   const after=Village.food(v)-p.cargoFood-Math.max(0,p.food-ownFood)-Math.max(0,rice-held('rice'));
   const village=g.players[seat];
   info=`<p>${p.terrain?.length?p.terrain.map(k=>Core.landTypes[k][0]).join("、")+" · ":""}${p.stop?'至集結點約 '+Math.ceil(p.stop.at)+' 時辰 · 停 '+p.stop.hours+' 時辰後'+(p.stop.turn?'折返':'續行')+' · 預備 '+p.duration+' 日糧餉':'單程 '+Math.ceil(p.hours)+' 時辰（約 '+p.days+' 日）'}${p.extra?"（繞行 "+Math.ceil(p.extra*12)+" 時辰）":""}　·　往返糧 ${p.food} 份<br>軍餉與驛站費共 ${fmt(p.cost)} 文<br>${p.start!==v.home?'借道 '+g.towns[p.start].name+'　':''}在村 ${Village.local(village)-p.count-1-p.drivers} 人　·　閒人 ${Math.max(0,idle-p.drivers)}<br>車夫 ${p.drivers}　役牛 ${p.ox}　草料 ${p.feed}　載重 ${p.load} / ${p.capacity}<br>火藥 ${p.ammo}　重砲 ${p.art} 門${p.art?' · 可供 '+Math.floor(p.ammo/(p.art*5))+' 輪':''}　器械需 ${p.hands} 人${kb(p.kit).map(k=>" · "+Battle.machines[k][0]+" × "+p.kit[k]).join("")}${p.art&&p.ammo<5?' · 無法開砲':''}</p><p class="${after<v.pop*5?'warn':''}">留守 ${Core.count(v.troops)+v.corps.reduce((n,c)=>n+c.count,0)-p.count} 人　${v.econ.army?'軍營餘糧':'村內餘糧'} ${after} 份${v.econ.army?' · 村庫另有 '+Village.food(village)+' 份':'，約 '+Math.floor(after/Math.max(1,Village.need(v)-p.count-1-p.drivers))+' 日'}</p>${off?'<p class="warn">'+E(p.missing.join('、'))+'</p>':''}`
   const draw=(label,need,stock)=>row(label+' '+need,'隊庫 '+Math.min(need,stock)+' · '+(v.econ.army?'軍營':'村庫')+' 補 '+Math.max(0,need-stock));
   info+='<details><summary>系統預扣與額外載貨 · '+p.extraWeight+' 載</summary>'+
    draw('錢文',p.cost,chest?.gold||0)+draw('口糧',p.food,ownFood)+draw('草料用麻',grass,held('hemp'))+draw('草料用米',rice,held('rice'))+draw('火藥',p.ammo,held('gunpowder'))+draw('役牛',p.ox,held('cattle'))+draw('木械',p.tools,held('wood'))+
    '<small>額外裝載 · '+((order.lines||[]).map(l=>E(Data.items[l.k]?.name||'銅錢')+' × '+l.n).join('、')||'無')+'</small></details>'
  }catch(e){info='<p class="warn">'+E(e.message)+'</p>';off=true}
  const step=ui.marchStep||1;
  const move=n=>'UI.set("marchStep",'+n+')';
  const nav='<div class="flow-links">'+['① 目標與路線','② 兵力','③ 軍需'].map((s,i)=>btn(s,move(i+1),step===i+1?'gold':'ghost')).join('')+'</div>';
  const body=step===1?`<label>目標與行軍方向<select class="wide" onchange="UI.set('target',this.value)">${options.map(x=>opt(x,(x===g.goal?'★ ':'')+Core.targetName(g,x)+(Core.mission(x)?' · 委託':Core.bandit(x)?' · 近郊':g.towns[x].owner===1?' · 本國集結':' · '+Data.realms[g.towns[x].owner]),target)).join('')}</select></label>
  ${row(enemy,job?go('懸榜','tasks'):Core.bandit(target)||localRoute?'':actbtn('派斥候 · 200 文 · '+Math.max(1,Math.ceil(Core.dist(g,v.home,target)/5)+2)+' 日後回報',{type:'spy',target,n:5},'ghost',!!v.spy))}${v.spy?'<small>斥候尚需 '+v.spy.left+' 日</small>':''}
  ${g.towns[target]?row('行軍路線',btn(ui.via?.id===target?'增設集結點':'輿圖選點','UI.plot()','ghost',via?.points.split('-').length===4)+(ui.via?.id===target?btn('撤回末點','UI.undoPoint()','ghost')+btn('恢復驛路','UI.set("via",null)','ghost'):'')) + pointPlan:''}`:step===2?`  <label>出征隊伍<select class="wide" onchange="UI.set('cid',+this.value)">${opt(0,'臨時調兵',squad?.cid||0)+v.corps.map(c=>opt(c.cid,c.name+' · '+c.count+' 人',squad?.cid)).join('')}</select></label>
  ${squad?.chest?row('隊庫原有','錢 '+squad.chest.gold+' 文 · 糧 '+Village.food(squad.chest)+' · 火藥 '+(squad.chest.stock.gunpowder||0)):''}
  ${squad?'<p>主將 '+E(v.heroes[squad.hero].name)+' · '+E(squad.name)+'　士氣 '+squad.mood+'</p>':' ' }
  <div ${squad?'hidden':''}><label>主將<select class="wide" onchange="UI.set('hero',+this.value)">${v.heroes.map((a,i)=>Village.busy(v,i)?'':opt(i,a.name+(Village.busy(v,i)?'（暫離政務）':'')+' · 武 '+a.war+'　統 '+a.lead,h)).join('')}</select></label>
  <div class="unitpick">${kb(units).map(k=>troopPicker(v,k,units[k])).join('')}</div>
  ${btn('全軍','UI.fill(1)','ghost')} ${btn('留守兩人','UI.fill(2)','ghost')} ${btn('清空','UI.fill(0)','ghost')}
  <details class="muster"><summary>常用編組</summary>${[0,1,2].map(n=>row('第 '+(n+1)+' 隊 · '+(v.presets[n]?Core.count(v.presets[n])+' 人':'未記錄'),actbtn('記錄',{type:'formation',units,n},'ghost',!Core.count(units))+btn('調入','UI.recallPreset('+n+')','',!v.presets[n]))).join('')}</details></div>`:
   marchLoad(v,order)+Commerce.march(v)+'<div class="flow-links">'+btn('火藥來源','UI.obtain("gunpowder")','ghost')+btn('調撥物資','UI.desk("banks")','ghost')+btn('工坊補貨','UI.page("build","shops")','ghost')+btn('軍工製造','UI.page("marshal","works")','ghost')+'</div>';
  const footer=(step>1?btn('上一步',move(step-1),'ghost'):'')+(step<3?btn(step===1?'選擇兵力':'整備軍需',move(step+1),'gold'):actbtn('發兵　'+Core.count(units)+' 人',order,'gold',off));
  action=box('調兵出征 · '+E(Core.targetName(g,target)),nav+body+'<div class="march-summary">'+info+'<div class="flow-links">'+footer+'</div></div>')
 }
 const part=section('army');
 return intro+(part==='care'?stance:part==='live'?(live||box('外勤','尚無行軍部隊')):part==='train'?train:
  (action||live||train))
}
function report(id,v){const q=Core.sight(g,v,id);return q.rank?'軍報 '+q.rank+' 階 · '+(q.rank>=3?'守軍 '+q.men+' 人':q.rank===2?'約 '+Math.max(5,Math.round(q.men/5)*5)+' 人':'兵力未明')+(q.rank>=4?' · 城防 '+q.fort:'')+'<small>第 '+q.day+' 日觀察</small>':'兵力未明'}
function troopPicker(v,k,n){
 const limit=v.troops[k],label=Core.units[k][0];
 return `<label>${label} / ${limit}<input type="number" min="0" max="${limit}" value="${n}" oninput="this.nextElementSibling.value=this.value" onchange="UI.amount('${k}',+this.value)"><input type="range" aria-label="${label}出征人數" min="0" max="${limit}" value="${n}" ${limit?'':'disabled'} oninput="this.previousElementSibling.value=this.value" onchange="UI.amount('${k}',+this.value)"></label>`
}
function fill(n){const v=g.players[seat];ui.troops=n?{...v.troops}:Core.army();if(n===2){let left=2;for(const k of kb(ui.troops)){let u=Math.min(ui.troops[k],left);ui.troops[k]-=u;left-=u}}refresh()}
function amount(k,n){const v=g.players[seat];ui.troops={...(ui.troops||v.troops),[k]:Math.min(v.troops[k],Math.max(0,Math.trunc(n||0)))};refresh()}
function objective(v){
 const m=v.march,n=Village.avail(v);
 if(v.raid.arrival)return ['烽火告急',v.raid.men+' 人將在第 '+v.raid.arrival+' 日抵村。',btn('整備村防','UI.page("army","care")','gold')];
 if(Village.days(v)<5||v.jobs.hunters<5)return ['糧秣要務','每五名獵戶可出勤一隊，目前 '+v.jobs.hunters+' 人。',btn('調派獵戶','UI.page("farm","wild")','gold')];
 if(m)return [m.back?'班師途中':'軍情急報',Core.targetName(g,m.target)+' · 距'+(m.back?'返村':'接戰')+' '+m.left+' 日',btn('查閱部隊','UI.page("army","live")','gold')];
 if(n>0&&v.pop===19&&g.day<=6)return ['招納流民','村口有 '+n+' 人等候安置。招募後可經商或從軍。',actbtn('安置 '+n+' 人 · '+n*Estate.fee(v)+' 文',{type:'v.hire',n},'gold')];
 if(!v.expeditions&&v.camps[0])return ['初試鋒芒','松林盜寨盤踞四名山賊。招募刀盾與長槍，領軍討伐。',btn('前往兵馬司','UI.page("army","train")','gold')];
 if(!v.trade.teams.length&&!v.trade.trips)return ['開通商路','選擇兩地行情有利的貨品，派出第一支商隊。',btn('查看商路','UI.desk("manual")','gold')];
 if(g.day%120>56&&g.day%120<90&&v.buildings.store<2)return ['預備秋收','第 90 日收穫，先擴建穀倉以免滿倉。',btn('興建穀倉','UI.page("build","work")','gold')];
 return ['軍國大計','聲望 '+v.fame+'　·　制下 '+all(g.towns).filter(t=>t.owner===1).length+' 城',go('查看輿圖','map','gold')];
}
const nav={farm:'農牧',build:'營造',policy:'政務',stock:'倉儲',trade:'商行',court:'將領',army:'兵馬',map:'輿圖'};
function shell(v){
 const goals=g.mode==='short'?'取下'+g.towns[g.goal].name:'一統六十二城';
 const [task,txt,action]=objective(v);
 const waiting=pending(v);
 // Icon centres and crop sizes in the original 1536 × 864 R2 artwork.
 const symbols={people:[1228,364,27],gold:[54,534,48],farm:[484,36,44],morale:[1228,399,29],army:[54,356,48],fame:[1204,35,46],build:[1223,602,48],policy:[53,233,46],stock:[1222,535,48],trade:[640,693,48],court:[54,294,48],map:[54,415,54],village:[1210,327,32],menu:[54,653,46],guide:[54,594,48],nation:[1228,431,27],journal:[740,693,42]};
 const glyph=k=>{
  const [x,y,w]=symbols[k];
  return `<i aria-hidden="true" class="r2-symbol" style="background-position:${(x-w/2)*100/(1536-w)}% ${(y-w/2)*100/(864-w)}%;background-size:${153600/w}% auto"></i>`
 };
 const res=(k,ico,s,n,hint)=>`<button class="res" title="${E(hint)}" onclick="UI.resource('${ico}')">${glyph(ico)}<span>${s}<b>${n}</b></span></button>`;
 const point=(k,x,y,s)=>`<button class="point" style="left:${x}%;top:${y}%" onclick="${k==='trade'?"UI.desk('manual')":"UI.page('"+k+"','"+({policy:'law',build:'shops',farm:'fields',army:'train'})[k]+"')"}">${icon(k,19)}${s}</button>`;
 const hot=!!g.ready[seat];
 return `<main class="world">
 <header class="bar"><button type="button" id="dev-seal" title="山河策" aria-label="山河策"></button>
 <div class="vname">${mug(0,'small')}<div><b title="${E(v.name)}">${E(v.name)}</b><small>${cal(g.day)}<span>　總第 ${g.day} 日</span></small></div></div>
 <div class="reslist">${res('farm','people','人口',v.pop+' / '+Village.housing(v),'閒置 '+Village.idle(v)+' 人')+res('stock','gold','銅錢',fmt(v.gold),'打開戶計收支')+res('farm','farm','口糧',fmt(Village.food(v))+'<em>'+Village.days(v)+'日</em>','未計新增產量')+res('policy','morale','民心',v.morale,'調整稅率與政令')+res('army','army','駐軍',Core.count(v.troops)+v.corps.reduce((s,c)=>s+c.count,0),'出征 '+Core.armies(v).reduce((s,x)=>s+x.count,0)+' 人')+res('journal','fame','聲望',v.fame,'百點開啟首收後賊襲')}</div>
 <div class="barbuttons">${btn('官署','UI.show("directory")')}${go('會盟','coop')}${g.testing&&!Net.active?btn('測試中','UI.dev()'):''}<button title="存讀進度" aria-label="存讀進度" onclick="UI.show('save')">${icon('save',21)}<span>存讀</span></button><button title="遊戲選單" aria-label="遊戲選單" onclick="UI.show('menu')">${glyph('menu')}</button></div></header>
 <div id="view">${map?'':`<div class="land"></div><div class="wisps"></div><div class="birds"><i></i><i></i><i></i></div>
 <div class="quest ink"><div class="eyebrow">戰 役　／　${E(goals)}</div><h3>${task}</h3><small>閒人 ${Village.idle(v)} · 空位 ${Village.free(v)} · 農田 ${v.fields.length} 畝</small><p>${txt}</p>${action}<div class="flow-pins">${btn('待辦 '+waiting.length,'UI.page("journal","events")','ghost')+(g.remainingDays&&!hot?actbtn('續推 '+g.remainingDays+' 日',{type:'next',n:g.remainingDays},'gold'):'')+tracks(v)}</div></div>
 ${point('policy',44,24,'政事堂')+point('build',62,43,'工坊')+point('trade',76,71,'商棧')+point('farm',24,63,'田莊')+point('army',82,23,'校場')}
 <div class="side">${go(glyph('guide')+'行略','guide')+go(glyph('nation')+'國戰','nation')}${go(glyph('journal')+'紀事','journal')}${btn(glyph('map')+'淨景','UI.clean()')}</div>
 <div class="news ink"><button class="news-title" onclick="UI.day(0)">${icon('journal',19)}　村 誌</button>${v.logs.slice(0,5).map(l=>`<button class="log ${E(l.kind)}" onclick="UI.day(${Number(l.day)})"><time>${l.day} 日</time><span>${E(l.text)}</span></button>`).join('')}</div>
 ${v.econ.visitors.length||v.trade.teams.length?'<div class="onroad cargo-links">'+(v.econ.visitors.length?btn('來訪 '+v.econ.visitors.length+' 支　›','UI.desk("visitors")'):'')+(v.trade.teams.length?btn('商隊 '+v.trade.teams.length+' 支　›','UI.desk("fleet")'):'')+'</div>':''}`}</div>
 <footer class="bar"><div class="nav">${Object.entries(nav).map(([k,s])=>go(glyph(map&&k==='map'?'village':k)+'<span>'+(map&&k==='map'?'回村':s)+'</span>',map&&k==='map'?'village':k,panel===k?'active':'')).join('')}</div>
 <div class="turn">${g.battles.length?btn('戰況與預令 '+(g.state.afterBattle?.[seat]?.length||0),"UI.set('watchVillage',false)",'gold'):hot?actbtn('取消準備',{type:'cancel'},'gold'):btn('下一日'+icon('right',20),"UI.act({type:'next',n:1})",'gold')}${hot||g.battles.length?'':`<div>${actbtn('＋5 日',{type:'next',n:5})}${actbtn('至事件',{type:'next',n:30})}</div>`}</div></footer></main>`
}
function panelBody(k,v){
 switch(k){
 case 'supply':return supply(v);
 case 'resource':return detail(v);
 case 'directory':return directory();
 case 'setup':return setup();
 case 'guide':return manual();
 case 'menu':return `<div class="menurows">${go('存讀進度','save')+go('行略與操作','guide')+go('沙場演武','drill')+btn('按鍵音效　'+(muted?'關':'開'),'UI.mute()','ghost')+btn('返回標題','UI.home()','ghost')}</div>`;
 case 'drill':return `<div class="artstrip" style="background-image:url(art/battle.webp)"><b>軍前演武</b><span>自在操演，不影響戰役進度。</span></div>${['長風原 · 兩軍野戰','雁門關 · 器械攻城','石梁堡 · 據城迎敵'].map((s,i)=>row(s,btn('進入戰場','UI.drill('+i+')','gold'))).join('')}`;
 case 'network':return Net.lobby();
 case 'coop':return coop(v);
 case 'marshal':return marshal(v);
 case 'army':return army(v);
 case 'ranks':return ranksView(v);
 case 'tasks':return tasks(v);
 case 'nation':return nation(v);
 case 'journal':return journal(v);
 case 'court':return court(v);
 case 'save':return saves();
 case 'trade':return Trade.view(g,v,k,ui);
 default:return Village.view(g,v,k,ui)
 }
}
function refresh(reset=false){
 if(dispose)return;
 if(Sites.active)Sites.close();
 if(cleanup){cleanup();cleanup=null}
 if(g)remember();
 visibleKey='';
 const v=g?.players[seat];
 $('app').innerHTML=g?shell(v):cover();
 saveIndicator();
 if(map&&g)cleanup=Atlas.mount($('view'),g,v,ui);
 if(g&&Net.active&&(Net.rejoin||Net.pending)){
  $('app').insertAdjacentHTML('beforeend',`<div class="veil"><aside class="paper compact"><h2>${Net.rejoin?'主機進度已變更':'會戰軍令已暫存'}</h2><p>${E(Net.status())}</p>${Net.seats(g)}${btn('離開會盟','UI.home()')}</aside></div>`);return
 }
 if(g?.battles.length){
  const b=Core.pendingBattle(g,Net.active?seat:undefined);if(b){
   if(!Net.active&&seat!==b.actor){changeSeat(b.actor);panel=''}
   const progress=Net.active||g.testing?null:{
    saved:battleNote?.id===b.id?battleNote:null,
    async write(state,toFile){
     battleNote={...state,id:b.id};
     if(toFile)return saveFile();
     if(await save())toast('已保存戰場 · '+(state.round?'第 '+state.round+' 輪':'布陣中'))
    }
   };
   battle(b.config,undefined,(orders,options)=>{battleNote=null;act({type:'result',battle:b.id,orders,...options})},progress,b);return
  }
  if(!ui.watchVillage){
   const list=(g.state.afterBattle?.[seat]||[]).map(({action:a},i)=>row(E(Core.futureActions[a.type])+' '+E(String(a.k||a.key||a.id||''))+' '+E(String(a.n??'')),actbtn('撤回',{type:'cancelFuture',i},'ghost'))).join('');
  $('app').insertAdjacentHTML('beforeend',`<div class="veil"><aside class="paper compact"><h2>${E(g.players[Core.pendingBattle(g).actor].name)} 正在指揮會戰</h2>同時辰軍令收齊後統一結算。${Net.seats(g)}${list}${btn('查看村務與預排生產商隊',"UI.set('watchVillage',true)",'gold')}${btn('離開會盟','UI.home()')}</aside></div>`);return
  }
 }
 if(g?.ended){
  const win=g.ended==='win';$('app').insertAdjacentHTML('beforeend',`<div class="veil"><div class="paper compact ending"><div class="artstrip" style="background-image:url(art/cover.webp)"><b>${win?'功 成 凱 旋':'山 河 遠 去'}</b></div><h2>${win?(g.mode==='short'?E(g.towns[g.goal].name)+'歸入版圖':'平定天下，共掌六十二城'):'山河失守，來日再起'}</h2>
  ${win&&g.mode==="long"?'<details style="max-height:40vh;overflow:auto;text-align:left"><summary>五村共同年表</summary>'+League.history(g)+'</details>':""}<p>歷時 ${g.day-1} 日　·　勝戰 ${v.victories} 場　·　行商 ${v.trade.trips} 趟</p>${win?actbtn('繼續經營',{type:'continue'},'gold'):''} ${g.testing?btn('開發者測試','UI.dev()'):''} ${Net.active?'':btn('另存 JSON 檔','UI.saveFile()')} ${btn('返回標題','UI.home()','ghost')}</div></div>`);return
 }
 if(panel){
 const compact=['supply','resource','menu','setup','save','drill','guide','network'].includes(panel);
 $('app').insertAdjacentHTML('beforeend',`<div class="veil ${g&&!compact?'right':''}" onclick="if(event.target===this)UI.close()"><aside class="paper ${compact?'compact':''}"><div class="head"><h2>${icon(panel)}${title[panel]}</h2><button aria-label="關閉" onclick="UI.close()">×</button></div><div id="paper">${g?trail():''}${panelBody(panel,v)}</div></aside></div>`);
 if(g){restore();
  if($('shop-action')){
   const d=ui.shopDraft;
   if(d){$('shop-action').value=d.mode;$('shop-n').value=d.n;$('shop-recipe').value=d.k}
   shopFields();markShops()
  }if(panel==='build')Desk.restore($('paper'))}
 }
}
async function home(){
 if(g&&!Net.active){
  const current=g,ok=await save();
  if(pendingWrites.size)await Promise.all([...pendingWrites.values()]);
  if(g!==current)return;
  if(!ok&&!confirm('進度尚未保存，離開可能遺失本局。取消可返回遊戲另存 JSON 檔。仍要離開？'))return
 }
 if(Net.active)Net.leave();setWorld(null,0)
}
globalThis.UI={ui,marketItem(){ui.tPrefs={tab:'direct',page:'market',scan:ui.material};show('trade')},mapBack(){
 const prev=ui.atlasOrigin;delete ui.atlasOrigin;delete ui.plot;
 if(!prev)return show('village');
 route.splice(0,route.length,...prev.stack);map=false;panel=prev.panel;
 Object.assign(ui,prev.context||{});
 if(prev.commerce&&ui.desk){Object.assign(ui.desk,prev.commerce);delete ui.tPrefs}
 if(prev.filters)[ui.workItem,ui.workFilter,ui.shopOffset]=prev.filters;
 if(prev.key)(ui.sections??={})[panel]=prev.key;
 refresh(true)
},funds(){ui.statePage='funds';show('nation')},joint(target){
 if(!g.towns[target]||g.towns[target].owner<=1)return toast('城權已變更，請重新確認目標');
 if(ui.target!==target)delete ui.via;
 ui.target=target;ui.marchStep=1;page('army','march')
},staff(filter){ui.staffFilter=filter;ui.staffOffset=0;refresh(true)},
 hireFor(subject){
  const prev=returnPoint();
  prev.recruit={subject,idle:Village.idle(g.players[seat])};
  remember();route.push(prev);if(route.length>10)route.shift();
  panel='farm';(ui.sections??={}).farm='people';refresh(true)
 },
 staffDetail(key,i){
  const offset=Math.floor(i/20)*20;
  if(key==='shop'){ui.workItem='';ui.workFilter='all';ui.shopOffset=offset;return focusItem('shop'+i,'build','shops')}
  if(key==='builders')return page('build','work');
  route.push({panel:'farm',key:'staff',map});
  if(key==='field'){ui.fieldOffset=offset;return focusItem('field'+i,'farm','fields')}
  page('farm','wild')
 },replaceLoss(k){
 const v=g.players[seat],gap=Core.gaps(v,k);
 if(!gap.lost)return toast('目前沒有缺額');
 ui.n=Math.min(50000,gap.lost);
 focusItem('recruit-'+k,'army','train')
},fit(key,n){(ui.fit??={})[key]=n;refresh()},obtain,extract,shopFields,markShops,shopSubmit,
 pickSource(){ui.pickSource=ui.material;page('farm','wild')},
 production(){ui.workItem=ui.material;ui.workFilter='all';ui.shopOffset=0;page('build','shops')},
 materialDesk(from){ui.tPrefs={tab:'direct',page:'banks',from,to:ui.receiveAt,moveKey:ui.material};show('trade')},
 rally(id){
  const m=Core.armies(g.players[seat]).find(a=>a.id===id);
  if(!m?.stop?.points)return toast('部隊已離開集結點');
  ui.via={delivery:m.id,id:m.target,points:m.stop.points,direct:m.stop.direct,waitHours:Math.max(2,m.stop.hours),turnHome:true};
  ui.target=m.target;ui.marchStep=1;page('army','march')
 },
 passCargo(id,armyId,to,k,q){act({type:'campCargo',armyId,to,k,q,n:Number($(id)?.value)})},
 undoPoint(){if(!ui.via)return;const points=ui.via.points.split('-');points.pop();if(points.length)ui.via.points=points.join('-');else delete ui.via;refresh()},
 waypoint(k,n){if(!ui.via)return;if(k==='waitHours'&&(!Number.isSafeInteger(n)||n<0)){toast('請填非負整數');refresh();return}ui.via[k]=n;refresh()},
 resource,focusItem,resolveEvent,watch,locate(id){ui.mapFocus=id;show("map")},day(day){if(g.ended){toast(g.players[seat].logs.concat(g.players[seat].logHistory||[]).filter(x=>x.day===day).map(x=>x.text).join(" ／ ")||"無當日紀錄");return}ui.logDay=day;ui.logKind="all";page("journal","events")},plot(){ui.plot=ui.target;show('map');toast('點選沿途空地作為集結點，最多四處。')},section,page,desk,back,pin,team,visitor,work(key,val){ui[key]=val;ui.shopOffset=0;refresh(true)},
 exchangeItem(k){ui.tPrefs={tab:'direct',page:'exchange',postKey:k};show('trade')},
 compareItem(k){ui.tPrefs={tab:'direct',page:'market',scan:k};show('trade')},
 stockFilter(el){
  const root=$('paper'),[cat,place]=root.querySelectorAll('.stock-filter select'),q=root.querySelector('[aria-label="搜尋庫存"]');
  if(!q||!place)return;
  const search=q.value.trim().toLowerCase();let count=0;
  for(const r of root.querySelectorAll('.flow-good')){
   r.hidden=!!((cat.value&&cat.value!==r.dataset.cat)||(place.value&&!r.dataset.stores.split(' ').includes(place.value))||!r.textContent.toLowerCase().includes(search));
   if(!r.hidden)count++
  }
  root.querySelector('[data-stock-count]').textContent=count?'符合 '+count+' 項':'未找到商品，請更換分類、位置或關鍵字'
 },
 filter(el,selector){
  const rows=el.parentElement.querySelectorAll(selector);let hits=0;
  for(const r of rows){r.hidden=!r.textContent.toLowerCase().includes(el.value.trim().toLowerCase());if(!r.hidden)hits++}
  let out=el.nextElementSibling;
  if(!out?.classList.contains('flow-hits')){out=document.createElement('small');out.className='flow-hits';out.setAttribute('role','status');el.after(out)}
  out.textContent=el.value.trim()?(hits?'符合 '+hits+' 項':'查無相符項目，請換個關鍵字'):''
 },
 studyMove(key,delta){
  const list=UI.studyList(Village.projects(g.players[seat])),i=list.findIndex(x=>x.key===key);
  if(i<0||!list[i+delta])return;
  [list[i],list[i+delta]]=[list[i+delta],list[i]];ui.studyOrder=list.map(s=>s.key);refresh()
 },
 studyList(list){
  const pos=k=>{const i=ui.studyOrder?.indexOf(k)??-1;return i<0?999:i};
  return [...list].sort((a,b)=>pos(a.key)-pos(b.key))
 },act,refresh,show,toast,ready,save,saveFile,download,upload,resume,close,home,drill,replay,fill,amount,start,receive,seat:selectSeat,syncSites,openSites,dev,
 dispatch(cid){ui.marchStep=1;ui.cid=cid;page('army','march')},pickTask(id){ui.marchStep=1;delete ui.cid;ui.target=id;delete ui.troops;page('army','march')},recallPreset(n){const v=g.players[seat],p=v.presets[n];if(!p)return;ui.troops=Object.fromEntries(kb(p).map(k=>[k,Math.min(v.troops[k],p[k])]));refresh();if(Core.count(ui.troops)<Core.count(p))toast('兵員不足，已按在營人數調入')},
 set(k,n){ui[k]=n;refresh()},mute(){muted=!muted;refresh()},clean(){document.querySelector('.world').classList.toggle('clean')},
 aid(){act({type:'aid',k:$('goods').value,n:+$('amt').value,to:+$('to').value})}};
document.addEventListener('keydown',e=>{
 if(e.key==='F8'&&!e.repeat){if(!g&&panel==='setup'&&!Net.active&&!Sites.active){e.preventDefault();start(true);return}if(g&&!Net.active&&!dispose&&!Sites.active){e.preventDefault();dev()}return}
 if(DevTools.active)return;
 if(Sites.active||dispose||e.repeat||/input|select|textarea/i.test(e.target.tagName))return;
 if(e.key==='Escape'){if(document.querySelector('.clean'))UI.clean();else if(panel)back();else if(map)UI.mapBack();else if(g)show('menu')}
 if(!e.defaultPrevented&&!e.target.closest?.('button,a,[contenteditable=true],[role=button]')&&g&&!ui.plot&&!g.ended&&!panel&&e.code==='Space'&&!g.battles.length){e.preventDefault();act({type:'next',n:1})}
});
let sealTime=0,sealCount=0;
document.addEventListener('click',e=>{
 if(e.target.closest('button'))sound();
 if(Net.active||!e.target.closest('#dev-seal')){sealCount=0;return}
 const now=performance.now();sealCount=now-sealTime<=900?sealCount+1:1;sealTime=now;
 if(sealCount===3){sealCount=0;dev()}
},true);
window.addEventListener('beforeunload',e=>{
 if(pendingWrites.size||(g&&!Net.active&&!g.testing&&autoFailure)){e.preventDefault();e.returnValue=''}
});
if(Net.invited)panel='network';
refresh();
})();

