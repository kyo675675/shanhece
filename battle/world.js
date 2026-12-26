// Shared-world command seats. No wall clock advances a solo world.
function batWorld(s=GameState){
 return s.commandWorld??={actor:1,players:[{id:1,online:true,ready:null}],seconds:0,opened:Date.now(),records:[],pending:[],serial:0};
}
function batSeat(id){return batWorld().players.find(p=>p.id===id)}
function batOwner(p){return p.ownerSeat||1}
function batOperator(p){return p.operatorSeat||batOwner(p)}
function batOwn(p){return !p||batOwner(p)===batWorld().actor}
function batOrder(p,owner=false){
 const w=batWorld(),a=batSeat(w.actor);
 if(a?.online&&!a.ready&&(!p||batOperator(p)===a.id&&(!owner||batOwn(p))))return true;
 showToast('請由未完成回合的指揮者操作，整備須由原所有者接管。');return false;
}
function batOffline(p){return GameState.commandWorld?.players.find(x=>x.id===batOperator(p))?.online===false}
function batUnits(){return m02AllUnits()}
function batKey(p){return p.partyId||p.id}
function batBase(p){
 const cv=!!p.cargo;const bag=cv?p.cargo:p.supplies;
 const prices=Object.fromEntries(Object.entries(ITEMS).map(([k,v])=>[k,Number(v.basePrice)||0]));
 const used={};for(const [k,q] of Object.entries(bag||{}))if(q>0)used[k]=prices[k]??null;
 const base={day:GameState.day,inventory:{...bag},cash:(cv?p.copper:p.loot)||0,people:cv?cvCount32(p):localPeople(p),prices:used};
 base.assetValue=batValue(p,base);return base;
}
function batValue(p,base){
 let n=(p.cargo?p.copper:p.loot)||0;
 for(const [k,q] of Object.entries(p.cargo||p.supplies||{})){
  if(!q)continue;
  const price=base.prices[k]??ITEMS[k]?.basePrice;
  if(!Number.isFinite(price))return null;
  n+=q*price;
 }
 return n;
}
function batDepart(p){
 p.ownerSeat??=m02Seat();p.operatorSeat??=p.ownerSeat;
 p.batBase=batBase(p);p.batReports=[];delete p.batStop;
}
function batArchive(p,reason){
 const w=batWorld();
 if(!p.batBase&&!p.batReports?.length)return;
 w.records.unshift({day:GameState.day,id:batKey(p),owner:batOwner(p),operator:batOperator(p),reason,departure:p.batBase,reports:[...(p.batReports||[])],arrival:batBase(p)});
 w.records.length=Math.min(100,w.records.length);
 p.batReports=[];delete p.batBase;
}
function batLoss(p){
 if(!p.batPolicy||!batOffline(p)||p.returning||p.status==='returning'||p.mission?.kind==='defend'||p.state==='ready')return '';
 const b=p.batBase,a=p.batPolicy,bag=p.cargo||p.supplies||{};
 const food=Object.entries(bag).reduce((n,[k,q])=>n+foodWeight(k)*q,0);
 if(a.food!=null&&food<=a.food)return '糧食';
 if(a.morale!=null&&(p.spirit??p.morale??80)<=a.morale)return '士氣';
 if(b?.people&&a.people!=null&&(b.people-(p.cargo?cvCount32(p):localPeople(p)))*100>=b.people*a.people)return '人員損失';
 if(a.assets!=null&&b?.assetValue>0){
  const v=batValue(p,b);if(v==null)return '估價不足';
  if((b.assetValue-v)*100>=b.assetValue*a.assets)return '資產損失';
 }
 return '';
}
function batReturn(p,reason){
 if(!reason||p.assetsSettled||p.returning||p.status==='returning')return;
 p.batStop=reason;
 if(p.cargo){
  const plan=tradePlan(p.planId);if(plan)plan.state='stopping';
  const days=GameState.towns[p.townId]?.dist||p.legDays||1;
  p.remDays=p.status==='arrived'||p.staying?days:Math.max(1,Math.ceil(days-(p.remDays||0)));
  p.status='returning';p.staying=false;reportEvent(p,'停損返村',0,{reason});
 }else{
  if(p.mission.kind==='commission')return commissionFinish(p,'停損撤退');
  marchHome(p);
 }
 addLog('【離線停損】'+batKey(p)+' 因'+reason+'返村。','warn');
}
function batPrepare(){
 for(const p of [...militaryParties(),...GameState.caravans]){
  if(p.assetsSettled)continue;
  if(p.state==='decision'&&batOffline(p)){marchHome(p);continue;}
  const reason=batLoss(p);
  if(reason)batReturn(p,reason);
  else if(p.engaged32&&batOffline(p)){p.engaged32=false;p.arrival=GameState.day+1;p.retry32=true}
 }
}
function batConfigure(n,seconds){
 const w=batWorld();if(w.actor!==1||GameState.day!==1||w.locked||!Number.isInteger(n)||n<1||n>5||!Number.isInteger(seconds)||seconds<0||seconds>86400)throw Error('僅開局可設定 1 至 5 人與回合時限');
 if(batUnits().some(p=>Math.max(batOwner(p),batOperator(p))>n))throw Error('既有隊伍仍由此席位持有');
 w.players=Array.from({length:n},(_,i)=>({id:i+1,online:true,ready:null}));w.seconds=n>1?seconds:0;w.opened=Date.now();w.locked=true;m02Setup(n);
}
function batPresence(id,online){
 const p=batSeat(id);if(!p||id===batWorld().actor)return;
 p.online=online;if(!online&&!p.ready)p.ready='offline';if(online&&p.ready==='offline')p.ready=null;
}
function batQueue(p,kind,to){
 const w=batWorld(),a=batSeat(w.actor);
 if(!p||!a?.online||a.ready||!batOwn(p)||p.assetsSettled||p.state==='decision'||!['delegate','give','reclaim'].includes(kind))throw Error('無法移交此隊');
 if(kind==='give'&&p.cargo)throw Error('商隊只可委託');
 if(kind!=='reclaim'&&(!batSeat(to)||to===a.id))throw Error('請選擇其他席位');
 w.pending.push({seq:++w.serial,actor:a.id,id:batKey(p),kind,to:kind==='reclaim'?a.id:to});
}
function batFlush(){
 const w=batWorld();
 for(const q of w.pending.sort((a,b)=>a.actor-b.actor||a.seq-b.seq)){
  const p=batUnits().find(x=>batKey(x)===q.id);
  if(!p||batOwner(p)!==q.actor||p.assetsSettled||!batSeat(q.to))continue;
  if(q.kind==='give'){if(!m02TransferArmy(p,q.to)){m02In(m02Find(p)||GameState,()=>addLog('【讓渡未完成】'+q.id+'，請核對部隊或目的村容量。','warn'));continue;}p.ownerSeat=q.to;}
  p.operatorSeat=q.to;
  if(p.cargo){p.profitSeat=q.to;m02In(m02Find(p)||GameState,()=>reportEvent(p,'指揮交接',0,{to:q.to}));}
  addLog('【指揮交接】'+q.id+' → 玩家 '+q.to+(q.kind==='give'?'（永久）':''));
 }
 w.pending=[];
}
function batMerge(a,b){
 if(!a||!b||a===b||!batOrder(a,true)||!batOrder(b,true)||[a,b].some(p=>p.state!=='ready'||p.position!=='村落'||!p.transport||p.assetsSettled))throw Error('須由同一所有者接管兩支村內待命軍隊');
 const ids=[...new Set([...staff32(b),...staff32(a)].filter(Boolean))];
 if(ids.length>5)throw Error('合併後超過一主將四副將');
 const t={...b.transport},bag={...b.supplies};
 for(const k of ['porters','horses','cattle'])t[k]=(t[k]||0)+(a.transport[k]||0);
 t.capacity=getCaravanCapacity(t.porters,t.cattle,t.horses,b.leaderId);
 for(const [k,v] of Object.entries(a.supplies))bag[k]=(bag[k]||0)+v;
 const powder=(a.powder32||0)+(b.powder32||0);if(powder>=1){if(!(bag.gunpowder>=1))throw Error('火藥零數不足');bag.gunpowder--;}
 if(cargoMass(bag)>t.capacity)throw Error('合併後運力不足');
 const x=localPeople(a),y=localPeople(b);
 b.spirit=((a.spirit??normal32(a))*x+(b.spirit??normal32(b))*y)/Math.max(1,x+y);
 b.transport=t;b.supplies=bag;b.powder32=powder%1;b.fatigue=Math.max(a.fatigue||0,b.fatigue||0);
 for(const k of ['loot','prisoners','unarmedMilitia'])b[k]=(b[k]||0)+(a[k]||0);
 for(const u of UNIT_TYPES){b.squadCounts[u.id]=(b.squadCounts[u.id]||0)+(a.squadCounts[u.id]||0);for(const tier of [1,2,3])b.tiers[u.id][tier]+=a.tiers[u.id][tier]||0;}
 b.leaderId||=a.leaderId;b.deputies=ids.filter(k=>k!==b.leaderId);
 for(const id of b.deputies){const g=officer32(id);if(g)g.status='deputy';}
 for(const k of ['light','heavy'])for(const meta of woundMeta(k))if(meta?.partyId===a.partyId)meta.partyId=b.partyId;
 b.batReports=[...(b.batReports||[]),...(a.batReports||[])];
 detachDuty(a);a.assetsSettled=true;addLog('【併軍】'+a.partyId+' 併入 '+b.partyId);
}
function batComplete(timeout=false){
 if(!GameState||GameState.nationWar?.fallen||GameState.nationWar?.unified)return;
 const w=batWorld(),a=batSeat(w.actor),now=Date.now();
 if(timeout&&(!w.seconds||now-w.opened<w.seconds*1000))return;
 if(!timeout&&(!a?.online||a.ready))return;
 if(m02Group()&&m02Pending())return;
 const pending=militaryParties().find(p=>p.state==='decision'&&!batOffline(p));
 if(pending){w.actor=batOperator(pending);requestOrders(pending);return;}
 if(GameState.pendingHarvestQueue?.length)return advanceWorldRound();
 if(timeout)for(const p of w.players){if(!p.ready)p.ready='timeout';}
 else a.ready='manual';
 const next=w.players.find(p=>!p.ready&&p.online);
 if(next){w.actor=next.id;m02Switch(next.id);updateAllUI();m02ArrivalNotice();showToast('請玩家 '+next.id+' 操作');return;}
 const day=GameState.day;
 w.locked=true;batFlush();m02Prepare();
 for(const p of w.players)p.ready=p.online?null:'offline';
 w.actor=w.players.find(p=>p.online)?.id||1;
 w.opened=now;
 m02Advance();
 if(GameState.day===day+1)w.opened=Date.now();
}
function advanceOneDay(){return batComplete(false)}
function batValidateWorld(s){
 const w=s.commandWorld;if(!w)return;
 if(!Array.isArray(w.players)||!w.players.length||w.players.length>5||!w.players.every((p,i)=>p.id===i+1&&typeof p.online==='boolean'&&[null,'manual','offline','timeout'].includes(p.ready))||!w.players.some(p=>p.id===w.actor&&p.online)||!Number.isInteger(w.seconds)||w.seconds<0||w.seconds>86400||!Array.isArray(w.records)||!Array.isArray(w.pending))throw Error('回合指揮資料不完整');
 for(const p of [...(s.roster||[]),...(s.caravans||[])])if(!w.players.some(a=>a.id===batOwner(p))||!w.players.some(a=>a.id===batOperator(p)))throw Error('隊伍歸屬錯誤');
 w.opened=Date.now();
}
function batAction(kind,i=0){
 try{
  const w=batWorld(),p=batUnits()[i],read=id=>document.getElementById(id).value;
  if(kind==='setup')batConfigure(+read('batN'),+read('batSeconds'));
  else if(kind==='seat'){if(!batSeat(i)?.online||batSeat(i).ready)throw Error('此席位目前無法操作');w.actor=i;m02Switch(i);}
  else if(kind==='presence')batPresence(i,!batSeat(i).online);
  else if(kind==='merge'){const b=batUnits()[+read('batMerge'+i)],src=m02Find(p);if(!src||m02Find(b)!==src)throw Error('須於同村併軍');m02In(src,()=>batMerge(p,b));}
  else if(kind==='policy'){
   if(!batOrder(p))return;
   const values={};
   for(const k of ['food','morale','people','assets']){
    const el=document.getElementById('bat'+k+i);if(!el||el.value==='')continue;
    const n=+el.value;if(!Number.isSafeInteger(n)||n<0||n>+el.max||(['people','assets'].includes(k)&&!n))throw Error('請輸入範圍內的整數，空白表示停用');
    values[k]=n;
   }
   if(values.assets&&!(p.batBase?.assetValue>0))throw Error('缺少有效出發估價');
   p.batPolicy=values;
   if(!p.cargo)p.batDefense=JSON.parse(JSON.stringify({formation:p.formation||{},orders32:p.orders32||[]}));
   showToast('已保存離線設定');
  }else if(kind==='reclaim')batQueue(p,kind,w.actor);
  else if(kind==='cancel')w.pending=w.pending.filter(q=>q.actor!==w.actor||q.id!==batKey(p));
  else{
   if(kind==='give'&&!confirm('永久讓渡後原所有者無法接管，確認讓渡？'))return;
   batQueue(p,kind,+read('seatTo'+i));
  }
  updateAllUI();batPanel();
 }catch(e){showToast(e.message)}
}
function batPanel(){
 const w=batWorld(),esc=escapeHtml,units=batUnits();
 const button=(name,kind,i)=>`<button onclick="batAction('${kind}',${i})">${name}</button>`;
 const seats=w.players.map(a=>`<div>玩家 ${a.id}　${a.id===w.actor?'操作中':a.online?a.ready?'已完成':'待命':'離線'}　${a.id===w.actor?'':(a.online&&!a.ready?button('切換','seat',a.id):'')+button(a.online?'離線':'重連','presence',a.id)}</div>`).join('');
 const setup=!w.locked&&GameState.day===1?`<p>開局人數 <select id="batN">${[1,2,3,4,5].map(n=>'<option>'+n+'</option>').join('')}</select>　合作回合秒數 <input type="number" id="batSeconds" min="0" max="86400" value="0" style="width:90px">（0 不限時）${button('確定開局','setup',0)}</p>`:'';
 const cards=units.map((p,i)=>{
  const own=batOwn(p),operator=batOperator(p)===w.actor,canMerge=own&&operator&&p.state==='ready';
  const options=w.players.filter(a=>a.id!==w.actor).map(a=>'<option value="'+a.id+'">玩家 '+a.id+'</option>').join('');
  const eligible=units.map((x,j)=>j!==i&&x.state==='ready'&&batOwn(x)&&batOperator(x)===w.actor?'<option value="'+j+'">'+esc(x.partyName||x.partyId)+'</option>':'').join('');
  const handover=own&&options?`<select id="seatTo${i}">${options}</select>${button('委託','delegate',i)}${p.cargo?'':button('永久讓渡','give',i)}${!operator?button('接管','reclaim',i):''}`:'';
  const policy=operator?[['food','存糧下限',9999999],['morale','士氣下限',120],['people','人員損失 %',100],...(p.cargo?[['assets','資產損失 %',100]]:[])].map(([k,title,max])=>`<label>${title} <input style="width:74px" type="number" min="0" max="${max}" id="bat${k}${i}" value="${p.batPolicy?.[k]??''}"></label>`).join('　')+button(p.cargo?'儲存停損':'儲存停損與目前陣形','policy',i):'';
  const pending=w.pending.filter(q=>q.id===batKey(p)).at(-1);
  return `<div class="card-item"><strong>${esc(p.partyName||p.townName||batKey(p))}</strong>　所有者 P${batOwner(p)}　指揮 P${batOperator(p)}　${p.cargo?'商隊':'軍隊'}<p>${handover} ${pending?'待交接至 P'+pending.to+(own?button('撤銷','cancel',i):''):''}</p>${canMerge&&eligible?'<p>併入 <select id="batMerge'+i+'">'+eligible+'</select>'+button('併軍','merge',i)+'</p>':''}${policy}${m02UnitButtons(p,i)}<p>${p.batBase?'出發第 '+p.batBase.day+' 日 · '+p.batBase.people+' 人 · '+fmtCopper(p.batBase.cash)+' · '+reportGoods(p.batBase.inventory):'村內整備中'}</p></div>`;
 }).join('');
 openModal('共同指揮 · 第 '+GameState.day+' 回合',setup+'<p>同機輪流操作，各玩家獨立村庫。交接於全部席位完成回合時，依入場順序處理。停損欄位留空即停用。</p>'+seats+(m02Group()?'<p>'+m02VillageName(m02Seat())+' <button onclick="m02StashPanel()">暫存庫</button></p>':'')+'<h3>軍隊與商隊</h3>'+ (cards||'目前無在編隊伍')+'<h3>交接紀錄</h3>'+w.records.slice(0,15).map(r=>'<p>'+esc(r.id)+' · 第 '+r.day+' 日 '+esc(r.reason)+' · 所有者 P'+r.owner+' · 指揮 P'+r.operator+' · '+r.departure?.people+' → '+r.arrival.people+' 人 · '+r.reports.length+' 場交戰</p>').join(''),'<button onclick="closeModal()">返回</button>');
}
function batTick(){
 if(!GameState)return;
 const w=batWorld();if(!w.seconds||w.players.length<2)return;
 const remaining=Math.max(0,w.seconds-Math.floor((Date.now()-w.opened)/1000));
 const btn=document.querySelector('.turn-finish');
 if(btn)btn.textContent='P'+w.actor+' 完成回合 · '+remaining+' 秒';
 if(!remaining&&!document.getElementById('modalBackdrop')?.classList.contains('open')&&!document.querySelector('dialog[open]'))batComplete(true);
}
if(typeof setInterval==='function')setInterval(batTick,1000);
