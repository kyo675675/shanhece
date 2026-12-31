(()=>{
'use strict';
const $=id=>document.getElementById(id),E=Core.escape,fmt=n=>Number(n).toLocaleString('zh-TW'),kb=Object.keys,all=Object.values;
const local='shanhe3-world-',ui={};let g=null,seat=0,panel='',map=false,dispose=null,cleanup=null,tid,switching=false,muted=false,ctx,previous='';
const title={marshal:'兵部與軍工',tasks:'軍府懸榜',ranks:'兵械與整編',nation:'國戰與城務',farm:'戶籍與農牧',build:'營造與工坊',trade:'行商與市舶',army:'練兵與征伐',policy:'政令與格物',stock:'倉儲與戶計',court:'將領與人事',journal:'山河紀事',guide:'行略',save:'存讀進度',setup:'開創新局',drill:'沙場演武',coop:'同國協作',network:'區網會盟',menu:'遊戲選單'};
const paths={farm:'M12 22V3m0 5C7 8 6 5 6 2c4 1 6 2 6 6zm0 5c5 0 7-3 7-6-5 0-7 3-7 6zm0 5c-5 0-7-3-7-6 5 0 7 3 7 6zm0 2c5 0 7-2 7-6-5 1-6 2-7 6z',build:'M3 11h18L12 4zM12 4V1M6 11v9m4-9v9m4-9v9m4-9v9M3 21h18M2 8l10-4 10 4',trade:'M2 6h3l2 11h13l2-8H6M8 9V4h5v5m1 0V2h5v7M10 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0M20 20a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',army:'M3 3l4 1 11 12-2 2L4 7zM14 19l5-5m-2 3 4 4M14 10l6-7 1 4-6 6m-5 1-6 7m5-2-5-5',policy:'M3 4q5-2 9 2 4-4 9-2v15q-5-2-9 2-4-4-9-2zM12 6v15M6 8l3 1m6 0 3-1M6 12l3 1m6 0 3-1',stock:'M3 7l9-4 9 4v13H3zM3 7h18M6 11h5v4H6zm7 0h5v4h-5zM7 15v5m10-5v5',court:'M12 3a4 4 0 1 0 .1 0M4 21v-4l4-4 4 5 4-5 4 4v4H4zM12 18v3',map:'M2 6l7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15M15 6v15',gold:'M12 2a10 10 0 1 0 .01 0M9 9h6v6H9z',morale:'M12 21C-8 9 8 0 12 7 16 0 32 9 12 21z',menu:'M3 5h18M3 12h18M3 19h18',right:'M5 5l7 7-7 7m8-14 7 7-7 7',fame:'M5 22V2m1 2q4-2 8 0t7 0l-3 5 3 5q-3 2-7 0t-8 0',save:'M4 3h14l3 3v15H3V3zM8 3v6h8V3M7 21v-8h10v8',journal:'M6 20V3h14v15a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3v-1h13m-5-9h6m-6 4h6'};
const icon=(k,d=24)=>`<svg width="${d}" height="${d}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${paths[k]||paths.policy}"/></svg>`;
const btn=(s,fn,c='',no=false)=>`<button class="${c}" onclick="${E(fn)}" ${no?'disabled':''}>${s}</button>`;
const go=(s,k,c='')=>btn(s,"UI.show('"+k+"')",c);
const actbtn=(s,a,c='',no=false)=>btn(s,'UI.act('+JSON.stringify(a)+')',c,no);
const opt=(x,t,y)=>`<option value="${x}" ${x===y?'selected':''}>${E(t)}</option>`;
const mug=(i,c='')=>`<span class="mug ${c}" style="background-position:${(i%3)*50}% ${i>=3?100:0}%"></span>`;
const box=(s,t)=>`<section class="box"><h3>${s}</h3>${t}</section>`;
const row=(a,b)=>`<div class="row"><div>${a}</div><div>${b}</div></div>`;
const logList=(v,n)=>v.logs.slice(0,n).map(l=>`<div class="log ${l.kind}"><time>${l.day} 日</time><span>${E(l.text)}</span></div>`).join('');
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
function read(n){try{const s=JSON.parse(localStorage.getItem(local+n),unpack);if(!s)return null;if(s.g&&!s.g.state&&!localStorage.getItem(local+'legacy-'+n))localStorage.setItem(local+'legacy-'+n,localStorage.getItem(local+n));if(!Core.validate(s.g))return null;return s}catch{return null}}
function storeProgress(key,world,id){
 try{localStorage.setItem(local+key,JSON.stringify({g:world,seat:id,time:new Date().toLocaleString('zh-TW')},compressed))}
 catch{throw Error('無法儲存，請檢查瀏覽器空間或先匯出進度')}
}
function save(n=0){
 if(!g||Net.active)return;
 if(g.testing&&n)return toast('測試進度請使用測試點或匯出功能');
 try{
  if(!g.testing){
   const k=local+'album-'+seat,old=JSON.parse(localStorage.getItem(k)||'[]');
   const ids=Object.keys(g.players[seat].album).filter(id=>g.players[seat].album[id].joined);
   if(ids.length)localStorage.setItem(k,JSON.stringify([...new Set(old.concat(ids))]))
  }
  storeProgress(g.testing?'dev':n,g,seat);if(n){toast('已記錄至第 '+n+' 卷');refresh()}}catch(e){toast(e.message)}
}
function resume(n){
 const s=read(n);if(!s)return toast('找不到這份紀錄');
 setWorld(s.g,s.seat||0);save()
}
function download(){
 if(!g)return;const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([JSON.stringify({g,seat})],{type:'application/json'}));link.download='山河策III_'+(g.testing?'測試_':'')+'第'+g.day+'日.json';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),1000)
}
async function upload(file){
 if(!file)return;
 try{Core.check(file.size<60e6,'檔案過大');const s=JSON.parse(await file.text());Core.validate(s.g);
 const valid=x=>x==null||typeof x!=='object'?typeof x!=='string'||!/[<>"'\\&\x00-\x1F]/.test(x):Object.entries(x).every(([k,v])=>/^[\p{L}\p{N}_.·・．\/\s-]+$/u.test(k)&&!['__proto__','constructor','prototype'].includes(k)&&valid(v));
 Core.check(valid(s.g),'不支援的資料格式');const i=Number.isInteger(s.seat)&&s.g.players[s.seat]?s.seat:0;
 setWorld(s.g,i);save();toast('已讀入第 '+g.day+' 日')
 }catch(e){toast('讀取失敗，請用本版的進度檔。'+e.message)}
}
function setWorld(world,id){
 DevTools.reset();
 g=world;seat=id;map=false;panel='';previous='';Object.keys(ui).forEach(k=>delete ui[k]);refresh()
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
   if(playing&&world.battles.length)id=world.battles[0].actor;
   storeProgress('dev',world,id);
   if(playing)DevTools.close();
   if(restored||seat!==id||playing){panel='';map=false;previous='';Object.keys(ui).forEach(k=>delete ui[k])}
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
  choose(i){if(g&&g.players[seat]===v)act({type:'relocate',site:i})}})
}
function start(testing=false){
 const sites=ownSites();
 const target=$('goal').value,mode=$('mode').value;
 const world=Core.newGame({sites,names:[$('name').value],target,mode,difficulty:$('diff').value,seed:Math.floor(Math.random()*4294967296)});
 if(testing){
  world.testing=true;
  try{storeProgress('dev',world,0)}catch(e){return toast(e.message)}
  setWorld(world,0);dev();return
 }
 setWorld(world,0);save()
}
function show(k=''){
 $('toast').classList.remove('on');
 if(k==='village'||k==='map'){map=k==='map';k=''}
 if(k==='network'&&Net.active)k='coop';
 if(k==='trade'&&!ui.tPrefs&&g?.players[seat].trade.teams.some(c=>c.city&&c.manual&&!c.auto))ui.tPrefs={tab:'manual'};
 previous=panel;panel=k;refresh(true)
}
function close(){show('')}
function selectSeat(id){if(Net.active||!g.players[id])return;seat=id;panel='';for(const k of ['army','troops','hero','cid','reserveCannon','corpsName','ammo','cart','tPrefs','desk','target','city','via','source','statePage'])delete ui[k];refresh();save()}
function relocated(){
 for(const k of ['atlas','city','source','levy','target','tPrefs','desk'])delete ui[k];
 panel='';map=true
}
function act(a){
 if(Net.active){Net.send(a);return}
 try{
 const out=Core.apply(g,seat,a);g=out.g;Commerce.done(a,g);
 if(a.type==='relocate')relocated();
 if(a.type==='next'&&g.ready[seat]&&!g.battles.length)selectSeat(g.players.find(x=>!g.ready[x.id]).id);
 if(a.type==='result'){panel='journal';map=false}
 if(a.type==='next'&&g.halt&&!g.battles.length){const recent=g.players[seat].logs.find(x=>x.day===g.day-1&&['event','bad'].includes(x.kind));if(recent)toast(recent.text)}
 if(['army','recruit','disband','march','result','heal','recall','next'].includes(a.type))delete ui.troops;
 if(a.type==='army'&&a.op==='form')delete ui.corpsName;
 if(a.type==='march'){delete ui.via;delete ui.cid;delete ui.ammo;for(const k of kb(Battle.machines))delete ui['kit_'+k];panel='';map=false}
 save();refresh();toast(out.text)
 }catch(e){toast(e.message);if(a.type==='result')refresh()}
}
function receive(world,id){
 if(!g||seat!==id||!Net.active||panel==='network')setWorld(world,id);
 else if(world.revision!==g.revision){
  const old=g.players[id],p=world.players[id];
  if(old&&old.site!==p.site)relocated();
  if(!old||kb(p.troops).some(k=>p.troops[k]!==old.troops[k])||!!p.march!==!!old.march)delete ui.troops;
  if(old&&Core.armies(p).length!==Core.armies(old).length)delete ui.troops;
  if(old&&Core.armies(p).length>Core.armies(old).length){panel='';map=false}
  if(g.battles[0]?.actor===id&&world.battles[0]?.id!==g.battles[0].id){panel='journal';map=false}
  g=world;refresh()
 }
}
function battle(cfg,replay,cb){
 $('toast').classList.remove('on');if(dispose)dispose();
 dispose=Battle.mount($('fight'),cfg,orders=>{dispose=null;cb?cb(orders):refresh()},replay)
}
function drill(i){
 const attack=i===1,def=i===2;
 const config={rules:3,formation:2,mode:attack?'attack':def?'defend':'field',name:['長風原之戰','雁門攻城戰','石梁守備戰'][i],seed:12989+i,fort:i===0?0:3,own:{name:'陸昭',banner:'漢',skill:85,morale:85,tech:1,inf:def?17:31,pike:10,bow:14,cav:def?0:12,siege:attack?10:0,artillery:attack?2:0,ammo:30,kit:{ram:1}},enemy:{name:'賀蘭朔',banner:'朔',skill:82,morale:85,tech:1,inf:attack?15:33,pike:attack?8:13,bow:attack?9:13,cav:attack?0:13,siege:def?10:0,artillery:def?2:0,ammo:30,kit:{ram:1}}};
 battle(config)
}
function replay(i){const r=g.players[seat].replays[i];battle(r.config,r.orders)}
function cover(){
 const s=read(0);
 return `<main class="cover"><div class="coverInk"></div><div class="dust"></div><div class="call">
 <div class="emblem"><i></i>九 州 風 雲<i></i></div>
 <h1>山河策<span class="chop">參</span></h1><div class="subtitle">拓 土 開 疆　　商 通 四 海</div>
 <nav>${s?btn('繼續征程', 'UI.resume(0)','major'):''}${go('開創新局','setup',s?'':'major')}${go('沙場演武','drill')}${go('讀取進度','save')}${Net.available?go('區網會盟','network'):''}</nav>
 </div><div class="corner">山 河 策　／　濤 生 卷　·　V3.1</div></main>`
}
function setup(){
 const cities=all(Data.towns).filter(t=>t.owner>1).sort((a,b)=>Core.dist(null,'C01',a.id)-Core.dist(null,'C01',b.id));
 return `<div class="artstrip" style="background-image:url(art/village.webp)"><b>始於一村</b><span>統領十九人，經營田莊、開闢商路、收復城池。</span></div>
 <div class="formgrid"><label>村名<input id="name" value="清溪村" maxlength="10"></label>
 <label>同機接力<select id="seats" onchange="UI.syncSites()">${[1,2,3,4,5].map(n=>opt(n,n===1?'單人遊玩':n+' 人同國合作',1)).join('')}</select></label>
 <div id="foundings">${siteRows([0])}</div>
 <label>戰役<select id="mode" onchange="document.getElementById('goal').disabled=this.value==='long'"><option value="short">奉詔出師 · 攻下一城</option><option value="long">天下一統 · 全境六十二城</option></select></label>
 <label>目標城池<select id="goal">${cities.map(t=>opt(t.id,t.name+' · '+Data.realms[t.owner],'N04')).join('')}</select></label>
 <label>敵軍規模<select id="diff"><option value="ease">初征 · 七成守軍</option><option value="normal" selected>常制 · 標準守軍</option><option value="hard">勁敵 · 加三成守軍</option></select></label>
 </div>
 <p class="note">同國各村共享大地圖與市場，輪流下令。每年 120 日，第 90 日秋收。國土盡失或所有村莊民心歸零即敗。</p>
 ${read(0)?'<p class="warn">立村啟程會替換正式自動紀錄，手動存檔仍會保留。</p>':''}${btn('立村啟程　›','UI.start()','gold wide')}
 ${g?.testing?'<div class="dv-new">'+btn('另開測試局','UI.start(true)','ghost')+'</div>':''}`
}
function saves(){
 if(Net.active)return '<p>會盟期間由主機保存進度。</p>'+btn('匯出本機副本','UI.download()');
 const test=read('dev'),checkpoint=read('dev-checkpoint');
 const testing=(d,k,t)=>d?box(t,row(E(d.g.players[d.seat].name)+' · '+cal(d.g.day)+'<small>'+E(d.time)+'</small>',btn('讀取',"UI.resume('"+k+"')"))):'';
 return [0,1,2,3].map(n=>{const d=read(n);return box(n?'第 '+n+' 卷':'自動紀錄',row(d?E(d.g.players[0].name)+' · '+cal(d.g.day)+'<small>'+E(d.time)+'</small>':'尚無紀錄',(g&&!g.testing&&n?btn('寫入','UI.save('+n+')','ghost'):'')+btn('讀取','UI.resume('+n+')','',!d)))}).join('')+testing(test,'dev','測試自動紀錄')+testing(checkpoint,'dev-checkpoint','測試點')+`<div class="line">${g?btn('匯出進度','UI.download()'):''}<label class="file">匯入進度<input type="file" accept=".json" onchange="UI.upload(this.files[0])"></label></div>`
}
function manual(){
 return [
 ['立村與遷村','開局點「輿圖選址」，從十八處村址挑一處。城外的村莊沿支路接入鄰城，一城只接一村。之後可在「輿圖」點「村址」遷往其他可用地點，保留人口、建築與物資。'],
 ['初到清溪','點「農牧」安置村口流民，保留五人獵隊供糧，人口增加可再湊滿五人。春季至秋季要持續派人下田。秋收前建第二座穀倉，入冬保留木柴。村中每六天有機會迎來流民。'],
 ['軍府與將領','兵馬司的懸榜每七日換一次，接下委託前要留好往返軍糧。可派三支臨時遠征隊，另在兵部每營編一支常備隊，每隊需要不同將領。主官須先撤職才能出征，正在合研或帶商隊的將領須先結束任務。'],
 ['換裝與復員','選兵馬、換裝可檢查缺裝和傷兵。鄉勇及操作手出征各帶一份木械，基礎攻擊減少 25%。輕傷休養三日，重傷五日後轉輕傷。回村後可用庫存補裝。'],
 ['行商養軍','入商行查盛產、緊缺與市況。親自帶隊可在各城改買、改道，亦可直接委任多城商路。村口掛單使用商棧，請先調撥錢貨，或等城商抵村當面交易。'],
 ['親自帶隊','商行內可混裝出村。到站後開啟商行，看當地行情、保留回程糧，手動掛單再推進一日。補足旅費、口糧及牛馬草料後，能再去別城。旅資不足時會自動返村。'],
 ['出征與軍令','先招募四人，再到兵馬編入長槍、刀盾。攻打松林盜寨只需行軍一日。選好陣勢，在箭程內可齊射，接戰可突擊。安排弓兵支援前排，對付高牆帶攻城兵，保留人手守村。'],
 ['征服城池','到輿圖選一座外城，先派斥候。軍報每十日降一階。攻下城池能設驛站，降低後續遠征時間。每年四季各三十日，打下目標城並守到當日結算即算勝利。'],
 ['國戰與城務','聲望達 100 可從邊城調兵。選國戰，檢視在途敵軍和抵達日期，提早運糧增援。驛道提升守軍上限，遠征至更遠的城時也能縮短接駁時間。'],
 ['操作與存檔','按空白鍵推進一日，Esc 關閉面板。快進遇到大事會中止。每次決策皆自動保存，另有三個手動存檔。更換瀏覽器或搬動資料夾前請先匯出。'],

 ].map(([a,b])=>box(a,b)).join('')
}
function journal(v){
 return (v.replays.length?box('戰報重播',v.replays.map((r,i)=>row(E(r.config.name)+' · 第 '+r.day+' 日<small>'+E(r.desc)+'</small>',btn('重播','UI.replay('+i+')','ghost'))).join('')):'')+box('當地大事',logList(v,90))
}
function court(v){return Desk.court(g,v,mug,g.testing||Net.active?[]:JSON.parse(localStorage.getItem(local+'album-'+seat)||'[]'))}
function coop(v){
 const n=g.players.filter(p=>p.id!==seat);
 return League.view(g,v,box)+(Net.active?box('區網會盟',E(Net.status())+Net.invitations()+btn('離開會盟','UI.home()','ghost')):'')+box('各村動向',g.players.map(p=>row(E(p.name)+' · '+p.pop+' 人',g.ready[p.id]?'已準備':p.id===seat?'本村':Net.active?'議事中':btn('接手','UI.seat('+p.id+')'))).join(''))+
 (n.length?box('運送援助','<small>派一名閒將、一名挑夫及一名護衛，按載重備牛，封存往返旅資與補給。遇劫按實交付，滿倉餘貨返村。</small>'+ `<div class="line"><select id="to">${n.map(p=>opt(p.id,p.name+' · '+Core.dist(g,v.home,p.home)+' 日')).join('')}</select><select id="goods">${opt('gold','銅錢')+kb(v.stock).filter(k=>v.stock[k]>0).map(k=>opt(k,Data.items[k].name)).join('')}</select><input type="number" min="1" id="amt" value="50" style="width:80px">${btn('送出',"UI.aid()")}</div>`+g.aid.filter(a=>a.to!=null).map(a=>'<p>第 '+a.day+' 日送達'+E(g.players[a.to].name)+'</p>').join(''))+Core.armies(v).map(m=>box('委任指揮 · '+E(Core.targetName(g,m.target)),g.players.map(p=>actbtn(E(p.name),{type:'delegate',n:p.id,armyId:m.id},m.commander===p.id?'gold':'ghost')).join(''))).join(''):'')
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
   const ask=kb(next).filter(x=>next[x]>(old[x]||0)),price=i?40*(i+1)*n:0;
   const gearText=ask.map(x=>Data.items[x].name+' '+(v.stock[x]||0)+' / '+n*(next[x]-(old[x]||0))).join('、');
   const can=q>=n&&v.gold>=price&&ask.every(x=>(v.stock[x]||0)>=n*(next[x]-(old[x]||0)));
   const tech=k==='gun'?[5,7,9][i]:k==='siege'?9:[k==='cav'?2:['bow','pike'].includes(k)?1:0,1,4][i],legacy=k==='siege'?3:k==='gun'?Math.max(2,i*2):Math.max(1,i*2);
   return row(level(i)+' ×'+q+' → '+level(i+1)+'<small>'+gearText+'</small><small>兵法軍制 '+tech+' 級 · '+price+' 文</small>',actbtn('換裝 '+n,{type:'equip',k,from:i,n},'gold',!can||v.tech.M<tech&&v.tech.war<legacy)+retire)
  }).join('')||'<small>尚無此兵種</small>')
 }).join('');
 const recovery=kb(Core.units).filter(k=>v.muster[k]).map(k=>{
  const a=Core.gaps(v,k);return row(Core.units[k][0]+' · 原 '+a.goal+'<small>健兵 '+a.now+'　行軍 '+a.away+'　負傷 '+a.recover+'</small>','即缺 '+a.short+'<small>歸隊後缺 '+a.lost+'</small>')
 }).join('');
 return box('軍備整編',row('每批人數',[1,3,5,10,...(v.pop>=200?[100,500]:[]),...(v.pop>=2000?[1000,5000]:[])].map(n=>btn(n+' 人','UI.set("n",'+n+')',current===n?'':'ghost')).join('')+go('返回兵馬','army','gold'))+
 '<small>材料顯示庫存 / 所需。升階繳回舊裝，相同部件沿用。出征優先選高階兵。重砲每五人一組，五副鐵甲與一門砲，完整砲組解甲一次五人。鄉勇及操作手出征每人需一木材，攻擊修正 −25%。一至三階正規兵的攻擊加成為 8%、23%、43%。</small>')+
 `<div class="cols"><div>${slots}</div><div>${box('重整上次出征編制',recovery||'尚無出征戰報。')+box('傷兵營',v.wounded.map(w=>row(kb(w.units).filter(k=>w.units[k]).map(k=>Core.units[k][0]+' '+w.units[k]).join('、'),w.away?'返村後休養':w.days+(w.heavy?' 日轉輕傷':' 日內歸隊'))).join('')||'無人負傷。')+box('兵械來源',go('工坊鍛造','build')+' '+go('採購物資','trade')+'<p>火銃每次射擊耗一份火藥，每人預配五份，砲每門預配二十五份。倉內火藥 '+(v.stock.gunpowder||0)+' 份。</p>')}</div></div>`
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
 <p>出師 ${days} 日，耗城糧 ${n*days} 份、村庫 ${fmt(fee)} 文。至少留守兩人。</p>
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
  '<div class="unitpick">'+kb(units).map(k=>'<label>'+Core.units[k][0]+' / '+v.troops[k]+'<input type="number" min="0" max="'+v.troops[k]+'" value="'+units[k]+'" onchange="UI.amount(\''+k+'\',+this.value)"></label>').join('')+'</div>'+
  row(btn('全選','UI.fill(1)','ghost')+btn('清空','UI.fill(0)','ghost'),'<b>選中 '+count+' 人</b>')+
  '<label>隊名<input id="corps-name" class="wide" maxlength="16" value="'+E(ui.corpsName||'')+'" oninput="UI.ui.corpsName=this.value" placeholder="第'+(d.serial+1)+'軍"></label>'+
  btn('編立部隊','UI.act({...'+JSON.stringify({type:'army',op:'form',units,hero})+',name:document.getElementById("corps-name").value.trim()})','gold wide',!count||!b.available||hero==null));
 const corps=v.corps.map(c=>{
  const cid=c.cid,h=v.heroes[c.hero];
  return box(E(c.name)+' · '+c.count+' 人',row(E(h.name)+(h.injury?' · 傷休 '+h.injury+' 日':h.captive?' · 被俘':'')+'<small>士氣 '+c.mood+'　疲勞 '+c.fatigue+'　操演 '+c.drill+'/7</small>',
    btn('出征','UI.dispatch('+cid+')','gold',!c.count||h.captive||h.injury))+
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
 return '<div class="cols"><div>'+team+corps+prisoners+'</div><div>'+musterBox(v.econ.army?{...v,...bank}:v)+work+gear+'</div></div>'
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
function army(v){
 const m=v.march,idle=Village.idle(v),groups=Core.armies(v),jobs=Core.offers(g,v);
 const squad=v.corps.find(c=>c.cid===ui.cid);
 const canHire=Math.max(0,Math.min(v.gate,Village.housing(v)-v.pop,Math.floor(v.gold/Estate.fee(v))));
 if(v.econ.army)v={...v,...v.econ.camp};
 const amt=ui.n||1;
 const intro=`<div class="milhead">${mug(v.heroes[m?.hero||0]?.art||0)}<div><h3>兵馬司</h3>後備 ${Core.count(v.troops)}　駐隊 ${v.corps.reduce((n,c)=>n+c.count,0)}　出征 ${groups.reduce((s,x)=>s+x.count,0)}　負傷 ${v.hurt}　閒置 ${idle}<br>${v.raid.arrival?'來襲 '+v.raid.men+' 人，抵村日 '+v.raid.arrival:'城防 '+v.buildings.wall+' 階　·　兵法軍制 '+v.tech.M+' 級　門耐久 '+v.gateHP}</div><div class="milnav">${go('兵部與軍工','marshal','gold')+go('懸榜','tasks')+go('換裝','ranks')+go('國戰','nation')+go('戰報','journal')}</div></div>`;
 const train=box('軍需庫房',row((v.econ.army?'軍營專庫':'村庫')+'　'+fmt(v.gold)+' 文 · '+Village.food(v)+' 糧',actbtn(v.econ.army?'切回村庫':'啟用軍營專庫',{type:'t.armyBank'},'ghost')+btn('調撥','UI.desk("banks")')))+box('募兵整編',row('可招流民 '+canHire+' 人',canHire?actbtn('安置 '+canHire+' 人',{type:'v.hire',n:canHire},'gold'):go('調派人手','farm'))+row('每次編入',[1,3,5,10,...(v.pop>=200?[100,500]:[]),...(v.pop>=2000?[1000,5000]:[])].map(x=>btn(x+' 人','UI.set("n",'+x+')',amt===x?'':'ghost')).join(''))+
 kb(Core.units).map(k=>{const [name,price,key,w,note]=Core.units[k],q=Core.draft(v,k,amt);
 return row(`<b>${name}　${v.troops[k]}</b><small>${note}</small><small>${q.missing||(k==='siege'?'操作手，器械另製':('本批正規 '+q.used+' · 鄉勇 '+(amt-q.used)))}</small>`,actbtn(k==='siege'&&!v.ranks.siege[0]&&v.ranks.siege[1]>=5?'−5':'−',{type:'disband',k},'ghost',!v.troops[k])+actbtn(q.missing?'缺裝或軍制不足':'＋'+amt+' · '+q.cost+' 文',{type:'recruit',k,n:amt},'',idle<amt||v.gold<q.cost||(k==='cav'&&v.tech.M<2&&!v.tech.war)||(k==='gun'&&(q.used!==amt||(v.tech.M<5&&v.tech.war<2)))))}).join('')+'<small>兵法軍制一階開放槍弓正規軍，二階開放騎兵，三階輕器械募費減 15%。刀盾缺裝時招為鄉勇，出行每人攜木械一件。槍、弓、騎、銃須全套配備。駐軍每組日餉一、二、三階各 1、2、4 文。重砲五人計一組。</small>');
 const stance=box('醫療與巡防',row('止血散 '+(v.stock.hemostatic||0)+' 份',actbtn('治一人',{type:'heal'},'ghost',!v.wounded.some(w=>!w.away)||!v.stock.hemostatic))+
 v.wounded.map(w=>'<small>'+(w.heavy?'重傷轉輕傷 · ':'輕傷 · ')+w.n+' 人 · '+(w.away?'隨軍返程中':'休養 '+w.days+' 日')+'</small>').join('')+
 row('每五日 45 文，查探近境',actbtn(v.patrol?'停止巡防':'開啟巡防',{type:'patrol'})));
 let action='';
 const live=groups.map(m=>box(m.back?'班師回朝':'行軍途中',`<h3>${E(m.name||'')}　${E(v.heroes[m.hero].name)}　→　${Core.targetName(g,m.target)}</h3><p>距${m.back?'返村':'抵達'} ${m.left} 日　·　健兵 ${m.count} 人</p><p>軍糧 ${m.food}　餘餉 ${m.pay} 文<br>火藥 ${m.ammo}　草料 ${m.feed||0}　車夫 ${m.drivers||0}</p>${actbtn('傳令折返',{type:'recall',armyId:m.id},'ghost',m.back)} ${actbtn('推進至事件',{type:'next',n:30},'gold')}`)).join('');
 if(groups.filter(m=>!m.cid).length<3||v.corps.length){
  const options=['B0','B1','B2'].filter(x=>v.camps[+x[1]]).concat(jobs.map(j=>j.id),kb(g.towns).filter(k=>g.towns[k].owner>1).sort((a,b)=>Core.dist(g,v.home,a)-Core.dist(g,v.home,b)));
  const target=ui.target=options.includes(ui.target)?ui.target:options[0];
  const job=jobs.find(j=>j.id===target);
  const enemy=job?job.issuer+' · '+(job.men?'敵 '+job.men+' 人':'無戰鬥')+'<small>賞 '+job.award+' 文 · 最少 '+(job.star+1)+' 人</small>':Core.bandit(target)?'賊兵 '+v.camps[+target[1]]+' 人':report(target,v);
  const h=ui.hero=Number.isInteger(ui.hero)&&ui.hero>=0&&!Village.busy(v,ui.hero)?ui.hero:v.heroes.findIndex((_,i)=>!Village.busy(v,i));
  const units=squad?.units||ui.troops||{...v.troops};
  const order={type:'march',...(ui.via&&ui.via.id===target?{via:ui.via.points}:{}),target,hero:squad?squad.hero:h,cid:squad?.cid,units,cart:ui.cart||1,reserve:ui.reserveCannon||0,ammo:ui.ammo,
   kit:Object.fromEntries(kb(Battle.machines).map(k=>[k,Math.min(ui['kit_'+k]||0,v.military.kit[k]||0)]))};
  let info='',off=false;
  try{const p=Core.preview(g,v,order);off=p.missing.length>0;
   const after=Village.food(v)-Math.max(0,p.food-(squad?.chest?Village.food(squad.chest):0))-Math.max(0,p.feed-(v.stock.hemp||0));
   info=`<p>單程 ${p.days} 日${p.extra?"（繞行 "+p.extra+" 日）":""}　·　往返糧 ${p.food} 份<br>軍餉與驛站費共 ${fmt(p.cost)} 文<br>${p.start!==v.home?'借道 '+g.towns[p.start].name+'　':''}在村 ${v.pop-v.traders-p.count-1-p.drivers-groups.reduce((a,m)=>a+m.count+1+(m.drivers||0),0)-v.wounded.filter(w=>w.away).reduce((a,w)=>a+w.n,0)-v.trade.teams.filter(t=>t.hero>=0).length} 人　·　閒人 ${idle}<br>車夫 ${p.drivers}　役牛 ${p.ox}　草料 ${p.feed}　載重 ${p.load} / ${p.capacity}<br>火藥 ${p.ammo}　重砲 ${p.art} 門${p.art?' · 可供 '+Math.floor(p.ammo/(p.art*5))+' 輪':''}　器械需 ${p.hands} 人${p.art&&p.ammo<5?' · 無法開砲':''}</p><p class="${after<v.pop*5?'warn':''}">留守 ${Core.count(v.troops)+v.corps.reduce((n,c)=>n+c.count,0)-p.count} 人　村內餘糧 ${after} 份，約 ${Math.floor(after/Math.max(1,Village.need(v)-p.count-1-p.drivers))} 日</p>${off?'<p class="warn">'+E(p.missing.join('、'))+'</p>':''}`
  }catch(e){info='<p class="warn">'+E(e.message)+'</p>';off=true}
  action=box('調兵出征',`<label>征討地點<select class="wide" onchange="UI.set('target',this.value)">${options.map(x=>opt(x,(x===g.goal?'★ ':'')+Core.targetName(g,x)+(Core.mission(x)?' · 委託':Core.bandit(x)?' · 近郊':' · '+Data.realms[g.towns[x].owner]),target)).join('')}</select></label>
  ${row(enemy,job?go('懸榜','tasks'):Core.bandit(target)?'':actbtn('派斥候',{type:'spy',target,n:5},'ghost',!!v.spy))}${v.spy?'<small>斥候尚需 '+v.spy.left+' 日</small>':''}
  ${g.towns[target]?row('行軍路線',btn(ui.via?.id===target?'增設集結點':'輿圖選點','UI.plot()','ghost')+(ui.via?.id===target?btn('恢復驛路','UI.set("via",null)','ghost'):'')):''}
  <label>出征隊伍<select class="wide" onchange="UI.set('cid',+this.value)">${opt(0,'臨時調兵',squad?.cid||0)+v.corps.map(c=>opt(c.cid,c.name+' · '+c.count+' 人',squad?.cid)).join('')}</select></label>
  ${squad?'<p>主將 '+E(v.heroes[squad.hero].name)+' · '+E(squad.name)+'　士氣 '+squad.mood+'</p>':' ' }
  <div ${squad?'hidden':''}><label>主將<select class="wide" onchange="UI.set('hero',+this.value)">${v.heroes.map((a,i)=>Village.busy(v,i)?'':opt(i,a.name+(Village.busy(v,i)?'（暫離政務）':'')+' · 武 '+a.war+'　統 '+a.lead,h)).join('')}</select></label>
  <div class="unitpick">${kb(units).map(k=>`<label>${Core.units[k][0]}<input type="number" min="0" max="${v.troops[k]}" value="${units[k]}" onchange="UI.amount('${k}',+this.value)"></label>`).join('')}</div>
  ${btn('全軍','UI.fill(1)','ghost')} ${btn('留守兩人','UI.fill(2)','ghost')} ${btn('清空','UI.fill(0)','ghost')}
  <details class="muster"><summary>常用編組</summary>${[0,1,2].map(n=>row('第 '+(n+1)+' 隊 · '+(v.presets[n]?Core.count(v.presets[n])+' 人':'未記錄'),actbtn('記錄',{type:'formation',units,n},'ghost',!Core.count(units))+btn('調入','UI.recallPreset('+n+')','',!v.presets[n]))).join('')}</details>
  </div>${marchLoad(v,order)}${info}${actbtn('發兵　'+Core.count(units)+' 人',order,'gold wide',off)}`)
 }
 return intro+`<div class="cols"><div>${train}</div><div>${live+action+stance}</div></div>`
}
function report(id,v){const q=Core.sight(g,v,id);return q.rank?'軍報 '+q.rank+' 階 · '+(q.rank>=3?'守軍 '+q.men+' 人':'約 '+Math.max(5,Math.round(q.men/5)*5)+' 人')+(q.rank>=4?' · 城防 '+q.fort:'')+'<small>第 '+q.day+' 日觀察</small>':'兵力未明'}
function fill(n){const v=g.players[seat];ui.troops=n?{...v.troops}:Core.army();if(n===2){let left=2;for(const k of kb(ui.troops)){let u=Math.min(ui.troops[k],left);ui.troops[k]-=u;left-=u}}refresh()}
function amount(k,n){const v=g.players[seat];ui.troops={...(ui.troops||v.troops),[k]:Math.min(v.troops[k],Math.max(0,Math.trunc(n||0)))};refresh()}
function objective(v){
 const m=v.march,n=Math.max(0,Math.min(v.gate,Village.housing(v)-v.pop,Math.floor(v.gold/Estate.fee(v))));
 if(v.raid.arrival)return ['烽火告急',v.raid.men+' 人將在第 '+v.raid.arrival+' 日抵村。',go('整備村防','army','gold')];
 if(Village.days(v)<5||v.jobs.hunters<5)return ['糧秣要務','每五名獵戶可出勤一隊，目前 '+v.jobs.hunters+' 人。',go('調派獵戶','farm','gold')];
 if(m)return [m.back?'班師途中':'軍情急報',Core.targetName(g,m.target)+' · 距'+(m.back?'返村':'接戰')+' '+m.left+' 日',go('查閱部隊','army','gold')];
 if(n>0&&v.pop===19&&g.day<=6)return ['招納流民','村口有 '+n+' 人等候安置。招募後可經商或從軍。',actbtn('安置 '+n+' 人 · '+n*Estate.fee(v)+' 文',{type:'v.hire',n},'gold')];
 if(!v.expeditions&&v.camps[0])return ['初試鋒芒','松林盜寨盤踞四名山賊。招募刀盾與長槍，領軍討伐。',go('前往兵馬司','army','gold')];
 if(!v.trade.teams.length&&!v.trade.trips)return ['開通商路','選擇兩地行情有利的貨品，派出第一支商隊。',go('查看商路','trade','gold')];
 if(g.day%120>56&&g.day%120<90&&v.buildings.store<2)return ['預備秋收','第 90 日收穫，先擴建穀倉以免滿倉。',go('興建穀倉','build','gold')];
 return ['軍國大計','聲望 '+v.fame+'　·　制下 '+all(g.towns).filter(t=>t.owner===1).length+' 城',go('查看輿圖','map','gold')];
}
const nav={farm:'農牧',build:'營造',policy:'政務',stock:'倉儲',trade:'商行',court:'將領',army:'兵馬',map:'輿圖'};
function shell(v){
 const goals=g.mode==='short'?'取下'+g.towns[g.goal].name:'一統六十二城';
 const [task,txt,action]=objective(v);
 // Icon centres and crop sizes in the original 1536 × 864 R2 artwork.
 const symbols={people:[1228,364,27],gold:[54,534,48],farm:[484,36,44],morale:[1228,399,29],army:[54,356,48],fame:[1204,35,46],build:[1223,602,48],policy:[53,233,46],stock:[1222,535,48],trade:[640,693,48],court:[54,294,48],map:[54,415,54],village:[1210,327,32],menu:[54,653,46],guide:[54,594,48],nation:[1228,431,27],journal:[740,693,42]};
 const glyph=k=>{
  const [x,y,w]=symbols[k];
  return `<i aria-hidden="true" class="r2-symbol" style="background-position:${(x-w/2)*100/(1536-w)}% ${(y-w/2)*100/(864-w)}%;background-size:${153600/w}% auto"></i>`
 };
 const res=(k,ico,s,n,hint)=>`<button class="res" title="${E(hint)}" onclick="UI.show('${k}')">${glyph(ico)}<span>${s}<b>${n}</b></span></button>`;
 const point=(k,x,y,s)=>`<button class="point" style="left:${x}%;top:${y}%" onclick="UI.show('${k}')">${icon(k,19)}${s}</button>`;
 const hot=!!g.ready[seat];
 return `<main class="world">
 <header class="bar"><button type="button" id="dev-seal" title="山河策" aria-label="山河策"></button>
 <div class="vname">${mug(0,'small')}<div><b title="${E(v.name)}">${E(v.name)}</b><small>${cal(g.day)}<span>　總第 ${g.day} 日</span></small></div></div>
 <div class="reslist">${res('farm','people','人口',v.pop+' / '+Village.housing(v),'閒置 '+Village.idle(v)+' 人')+res('stock','gold','銅錢',fmt(v.gold),'打開戶計收支')+res('farm','farm','口糧',fmt(Village.food(v))+'<em>'+Village.days(v)+'日</em>','未計新增產量')+res('policy','morale','民心',v.morale,'調整稅率與政令')+res('army','army','駐軍',Core.count(v.troops)+v.corps.reduce((s,c)=>s+c.count,0),'出征 '+Core.armies(v).reduce((s,x)=>s+x.count,0)+' 人')+res('journal','fame','聲望',v.fame,'百點開啟首收後賊襲')}</div>
 <div class="barbuttons">${go('會盟','coop')}${g.testing&&!Net.active?btn('測試中','UI.dev()'):''}<button title="存讀進度" aria-label="存讀進度" onclick="UI.show('save')">${icon('save',21)}</button><button title="遊戲選單" aria-label="遊戲選單" onclick="UI.show('menu')">${glyph('menu')}</button></div></header>
 <div id="view">${map?'':`<div class="land"></div><div class="wisps"></div><div class="birds"><i></i><i></i><i></i></div>
 <div class="quest ink"><div class="eyebrow">戰 役　／　${E(goals)}</div><h3>${task}</h3><p>${txt}</p>${action}</div>
 ${point('policy',44,24,'政事堂')+point('build',62,43,'工坊')+point('trade',76,71,'商棧')+point('farm',24,63,'田莊')+point('army',82,23,'校場')}
 <div class="side">${go(glyph('guide')+'行略','guide')+go(glyph('nation')+'國戰','nation')}${go(glyph('journal')+'紀事','journal')}${btn(glyph('map')+'淨景','UI.clean()')}</div>
 <button class="news ink" onclick="UI.show('journal')"><span>${icon('journal',19)}　村 誌</span>${logList(v,2)}</button>
 ${v.econ.visitors.length?btn('來訪商隊　'+v.econ.visitors.length+' 支　›','UI.desk("visitors")','onroad'):''}
 ${v.trade.teams.length?go('商隊在途　'+v.trade.teams.length+' 支　›','trade','onroad'):''}`}</div>
 <footer class="bar"><div class="nav">${Object.entries(nav).map(([k,s])=>go(glyph(map&&k==='map'?'village':k)+'<span>'+(map&&k==='map'?'回村':s)+'</span>',map&&k==='map'?'village':k,panel===k?'active':'')).join('')}</div>
 <div class="turn">${hot?actbtn('取消準備',{type:'cancel'},'gold'):btn('下一日'+icon('right',20),"UI.act({type:'next',n:1})",'gold')}${hot?'':`<div>${actbtn('＋5 日',{type:'next',n:5})}${actbtn('至事件',{type:'next',n:30})}</div>`}</div></footer></main>`
}
function panelBody(k,v){
 switch(k){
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
 const scroll=reset?0:($('paper')?.scrollTop||0),v=g?.players[seat];
 const open=reset?[]:[...document.querySelectorAll('#paper details')].map(d=>d.open);
 $('app').innerHTML=g?shell(v):cover();
 if(map&&g)cleanup=Atlas.mount($('view'),g,v,ui);
 if(g?.battles.length){
  const b=g.battles[0];if(!Net.active||b.actor===seat){
   if(!Net.active)seat=b.actor;
   battle(b.config,undefined,orders=>act({type:'result',battle:b.id,orders}));return
  }
  $('app').insertAdjacentHTML('beforeend',`<div class="veil"><aside class="paper compact"><h2>${E(g.players[b.actor].name)} 正在指揮會戰</h2>請等候戰報。${btn('離開會盟','UI.home()')}</aside></div>`);return
 }
 if(g?.ended){
  const win=g.ended==='win';$('app').insertAdjacentHTML('beforeend',`<div class="veil"><div class="paper compact ending"><div class="artstrip" style="background-image:url(art/cover.webp)"><b>${win?'功 成 凱 旋':'山 河 遠 去'}</b></div><h2>${win?(g.mode==='short'?E(g.towns[g.goal].name)+'歸入版圖':'平定天下，共掌六十二城'):'山河失守，來日再起'}</h2>
  ${win&&g.mode==="long"?'<details style="max-height:40vh;overflow:auto;text-align:left"><summary>五村共同年表</summary>'+League.history(g)+'</details>':""}<p>歷時 ${g.day-1} 日　·　勝戰 ${v.victories} 場　·　行商 ${v.trade.trips} 趟</p>${win?actbtn('繼續經營',{type:'continue'},'gold'):''} ${g.testing?btn('開發者測試','UI.dev()'):''} ${btn('返回標題','UI.home()','ghost')}</div></div>`);return
 }
 if(panel){
 const compact=['menu','setup','save','drill','guide','coop','network'].includes(panel);
 $('app').insertAdjacentHTML('beforeend',`<div class="veil ${g&&!compact?'right':''}" onclick="if(event.target===this)UI.close()"><aside class="paper ${compact?'compact':''}"><div class="head"><h2>${icon(panel)}${title[panel]}</h2><button aria-label="關閉" onclick="UI.close()">×</button></div><div id="paper">${panelBody(panel,v)}</div></aside></div>`);
 $('paper').querySelectorAll('details').forEach((d,i)=>{if(open[i])d.open=true});$('paper').scrollTop=scroll
 }
}
function home(){save();if(Net.active)Net.leave();setWorld(null,0)}
globalThis.UI={ui,plot(){ui.plot=ui.target;show('map');toast('點選沿途空地作為集結點，最多四處。')},desk(page){ui.tPrefs={tab:'direct',page};show('trade')},act,refresh,show,toast,save,download,upload,resume,close,home,drill,replay,fill,amount,start,receive,seat:selectSeat,syncSites,openSites,dev,
 dispatch(cid){ui.cid=cid;show('army')},pickTask(id){delete ui.cid;ui.target=id;delete ui.troops;show('army')},recallPreset(n){const v=g.players[seat],p=v.presets[n];if(!p)return;ui.troops=Object.fromEntries(kb(p).map(k=>[k,Math.min(v.troops[k],p[k])]));refresh();if(Core.count(ui.troops)<Core.count(p))toast('兵員不足，已按在營人數調入')},
 set(k,n){ui[k]=n;refresh()},mute(){muted=!muted;refresh()},clean(){document.querySelector('.world').classList.toggle('clean')},
 aid(){act({type:'aid',k:$('goods').value,n:+$('amt').value,to:+$('to').value})}};
document.addEventListener('keydown',e=>{
 if(e.key==='F8'&&!e.repeat){if(!g&&panel==='setup'&&!Net.active&&!Sites.active){e.preventDefault();start(true);return}if(g&&!Net.active&&!dispose&&!Sites.active){e.preventDefault();dev()}return}
 if(DevTools.active)return;
 if(Sites.active||dispose||e.repeat||/input|select|textarea/i.test(e.target.tagName))return;
 if(e.key==='Escape'){if(document.querySelector('.clean'))UI.clean();else if(panel)close();else if(g)show(map?'village':'menu')}
 if(g&&!g.ended&&!panel&&e.code==='Space'&&!g.battles.length){e.preventDefault();act({type:'next',n:1})}
});
let sealTime=0,sealCount=0;
document.addEventListener('click',e=>{
 if(e.target.closest('button'))sound();
 if(Net.active||!e.target.closest('#dev-seal')){sealCount=0;return}
 const now=performance.now();sealCount=now-sealTime<=900?sealCount+1:1;sealTime=now;
 if(sealCount===3){sealCount=0;dev()}
},true);
if(Net.invited)panel='network';
refresh();
})();

