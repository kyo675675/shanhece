// M02: village-local accounting, shared world, and existing turn barrier.
const M02_SHARED=['towns','nationalEconomy','nationWar','enemyWorld','ecology','banditPositions','clearedCamps','b03Active','commandWorld','batSeed','batSequence','nextMilitaryPartyId','nextCaravanId'];
let m02Ticking=false,m02WorldPass=false,m02Silent=0;
function m02Group(s=GameState){return s?._m02||null}
function m02Seat(s=GameState){return s?._villageSeat||1}
function m02States(){return m02Group()?.villages||[GameState]}
function m02At(id){return m02States().find(s=>m02Seat(s)===id)}
function m02In(s,fn){const prev=GameState;GameState=s;try{return fn()}finally{GameState=prev}}
function m02Snapshot(s){return Object.fromEntries(Object.keys(s).map(k=>[k,s[k]]))}
function m02Attach(villages,actor,shared){
 const g={villages,shared:shared||Object.fromEntries(M02_SHARED.map(k=>[k,villages[0][k]]))};
 const initialMerit=g.shared.nationWar?.merit||0;
 for(const [i,s] of villages.entries()){
  s.m02Merit??=i===0?initialMerit:0;
  Object.defineProperties(s,{_m02:{value:g,configurable:true},_villageSeat:{value:i+1,configurable:true},toJSON:{configurable:true,value(){
    const base=m02Snapshot(this);
    base.m02Villages=g.villages.map(m02Snapshot);base.m02Actor=g.shared.commandWorld.actor;
    return base;
  }}});
  for(const k of M02_SHARED){delete s[k];Object.defineProperty(s,k,{configurable:true,enumerable:true,get(){return g.shared[k]},set(v){g.shared[k]=v}})}
 }
 Object.defineProperty(g.shared.nationWar,"merit",{configurable:true,enumerable:true,get(){return (villages.includes(GameState)?GameState:villages[0]).m02Merit},set(v){(villages.includes(GameState)?GameState:villages[0]).m02Merit=v}});
 return villages[actor-1];
}
function m02Setup(n){
 if(n===1||m02Group())return;
 initialMUpdates();nationState();ensureEnemyWorld();ecologyState();
 const first=GameState,states=[first];
 // Retain original starting resources and parameters for every village.
 for(let i=1;i<n;i++){const s=createInitialState();s.atlas.site=SHAtlas.sites.find(x=>!states.some(v=>SHAtlas.home(v).anchor===x.anchor)).id;s.towns=first.towns;s.nationalEconomy=first.nationalEconomy;m02In(s,()=>{initialMUpdates();ensureTroopTierCounts()});states.push(s)}
 GameState=m02Attach(states,1);
}
function m02Switch(id){
 const s=m02At(id);if(!s)return;
 if(s!==GameState){
  GameState=s;activeCaravanCargoDraft={};cargoLocks={};activeCaravanSetupDraft={townId:'C01',leaderId:'',porters:2,cattle:0,horses:0,guards:0,copper:300};
 }
}
function m02Find(p){return m02States().find(s=>s.roster?.includes(p)||s.caravans?.includes(p)||s.moored?.includes(p))}
function m02Support(w){return m02Group()?w?.supportByVillage?.[m02Seat()]:w?.support}
function m02SetSupport(w,choice){if(m02Group()){(w.supportByVillage??={})[m02Seat()]=choice;w.support??=choice}else w.support=choice}
function m02WarParties(w=nationState().active){return m02States().flatMap(s=>(s.roster||[]).filter(p=>p.mission.kind==="war"&&p.warId===w?.id&&!p.assetsSettled))}
function m02GarrisonSite(id){return m02States().map(s=>s.siegeWorks?.sites?.[id]).find(Boolean)}
function m02JoinedTeams(p){return m02AllUnits().filter(q=>q.mission?.kind==="reinforce"&&q.m02Joined===p.partyId&&q.position===(p.campId||p.city34)&&!q.returning&&localPeople(q)>0)}
function m02AllUnits(){return m02States().flatMap(s=>[...(s.roster||[]).filter(p=>p.transport&&!p.assetsSettled),...(s.caravans||[])])}
function m02AllExpeditions(){return m02States().flatMap(s=>m02In(s,()=>m02OriginalExpeditions()))}
function m02Load(data){
 if(!data?.m02Villages){if(data?.commandWorld?.players?.length>1)throw Error('須包含各村資料');return m02OriginalMigrate(data)}
 const w=data.commandWorld,rows=data.m02Villages;
 if(!w||!Array.isArray(w.players)||!Array.isArray(rows)||rows.length!==w.players.length||rows.length<2||rows.length>5||data.m02Actor!==w.actor||rows.some(s=>s.day!==data.day))throw Error('多村存檔不完整');
 const ids=new Set();
 for(const s of rows)if(!Number.isSafeInteger(s.m02Merit)||s.m02Merit<0)throw Error("村莊軍功異常");
 for(const s of rows)if(!Number.isSafeInteger(s.m02InboxCash||0)||(s.m02InboxCash||0)<0)throw Error('暫存銀錢異常');
 for(const s of rows)for(const bag of [s.m02Inbox||{},...Object.values(s.m02Stash||{})])if(Object.entries(bag).some(([k,n])=>!ITEMS[k]||!Number.isSafeInteger(n)||n<0))throw Error('暫存庫存異常');
 for(let i=0;i<rows.length;i++)for(const p of [...(rows[i].roster||[]),...(rows[i].caravans||[]),...(rows[i].moored||[])]){
  const id=p.partyId||p.id;if(!id||ids.has(id)||batOwner(p)!==i+1)throw Error('隊伍歸屬或編號異常');ids.add(id);
 }
 const villages=rows.map(s=>m02OriginalMigrate(s));
 if(new Set(villages.map(s=>SHAtlas.home(s).anchor)).size!==villages.length)throw Error('村址重疊');
 return m02Attach(villages,w.actor);
}
function m02ArrivalNotice(){
 if(!m02Group())return;
 const p=m02AllUnits().find(p=>batOperator(p)===batWorld().actor&&(p.cargo?p.status==='arrived':p.state==='active'&&p.mission?.kind==='town')&&p.m02Arrival!==p.townId+'|'+p.mission?.target);
 if(p){p.m02Arrival=p.townId+'|'+p.mission?.target;queueModal('m02arrival'+batKey(p),()=>openCaravanTownModal(batKey(p)))}
}
function m02Pending(){
 for(const s of m02States()){
  if(s.pendingHarvestQueue?.length){
   if(!batSeat(m02Seat(s))?.online){s.pendingHarvestQueue.length=0;continue} // original repeat crops
   batWorld().actor=m02Seat(s);m02Switch(m02Seat(s));openFieldHarvestModal();return true;
  }
 }
 for(const s of m02States())for(const p of s.roster||[]){
  if(p.state!=='decision'||batOffline(p))continue;
  batWorld().actor=batOperator(p);batSeat(batOperator(p)).ready=null;m02Switch(batOperator(p));m02OrderPanel(p);return true;
 }
 return false;
}
function m02Advance(){
 if(!m02Group())return advanceWorldRound();
 const g=m02Group(),w=batWorld(),day=GameState.day;
 m02Ticking=true;
 try{
  for(const s of g.villages){
   m02WorldPass=s===g.villages[0];
   m02In(s,()=>{advanceWorldRound();if(s.day!==day+1)throw Error('村莊回合未完成')});
  }
  for(const s of g.villages)m02In(s,()=>tickCampaigns());
  const front=g.villages.find(s=>s.roster?.some(p=>p.mission?.kind==='war'))||g.villages[0];
  m02In(front,()=>tickNation());
  m02In(g.villages[0],()=>{const cal=getCalendarInfo(GameState.day);if(cal.dayInSeason===30)for(const t of Object.values(GameState.towns)){settleTownInvestment(t);seasonGrowth(t)}npcMarkets()});
 }finally{m02Ticking=false;m02WorldPass=false}
 m02Switch(w.actor);updateAllUI(true);m02ArrivalNotice();
 try{localStorage.setItem(SAVE_STORAGE_PREFIX+0,JSON.stringify(GameState))}catch(e){}
}
function m02Prepare(){for(const s of m02States())m02In(s,()=>batPrepare())}
function m02TransferArmy(p,to){
 const src=m02Find(p),dst=m02At(to);if(!src||!dst||src===dst)return true;
 if(p.state==='decision'||p.assetsSettled)return false;
 const people=partyCount32(p),staff=staff32(p),wounds=[];
 const newCap=m02In(dst,()=>getCaravanCapacity(p.transport.porters,p.transport.cattle,p.transport.horses));
 if(cargoMass(p.supplies)>newCap)return false;
 if(staff.some(id=>!src.generals.some(g=>g.id===id)||dst.generals.some(g=>g.id===id)))return false;
 for(const kind of ['light','heavy'])m02In(src,()=>{woundMeta(kind).forEach((m,i)=>{if(m?.partyId===p.partyId)wounds.push({kind,i,m,days:src[kind+'WoundedList'][i]})})});
 if(src.population.totalVillagers<people+wounds.length)return false;
 for(const u of UNIT_TYPES)for(const t of [1,2,3])if((p.tiers?.[u.id]?.[t]||0)>(src.troopTierCounts[u.id][t]||0))return false;
 // A permanent gift transfers actual people and their equipment, with no new units created.
 for(const u of UNIT_TYPES)for(const t of [1,2,3]){const n=p.tiers?.[u.id]?.[t]||0;src.troopTierCounts[u.id][t]-=n;dst.troopTierCounts[u.id][t]+=n;src.troops[u.id]-=n;dst.troops[u.id]+=n}
 src.population.totalVillagers-=people+wounds.length;dst.population.totalVillagers+=people+wounds.length;
 for(const id of staff){const i=src.generals.findIndex(g=>g.id===id);dst.generals.push(src.generals.splice(i,1)[0]);for(const e of Object.values(src.edicts))if(e.generalId===id)e.generalId='';if(src.tradeExchange?.generalId===id)src.tradeExchange.generalId=''}
 for(const x of wounds.reverse()){src[x.kind+'WoundedList'].splice(x.i,1);src[x.kind+'WoundMeta'].splice(x.i,1);m02In(dst,()=>addBattleWound(x.kind,x.days,x.m))}
 src.roster.splice(src.roster.indexOf(p),1);dst.roster.push(p);
 if(src.selectedExpedition===p.partyId)delete src.selectedExpedition;
 if(p.mission?.kind==='town')p.returnDays=m02In(dst,()=>travelDays(p,m02HomeDays(GameState.towns[p.mission.target])));
 p.transport.capacity=m02In(dst,()=>getCaravanCapacity(p.transport.porters,p.transport.cattle,p.transport.horses,p.leaderId));
 if(p.state==='ready'||p.mission?.kind==='defend'||p.returning){const days=roadTimes(m02Anchor(m02Seat(src)))[m02Anchor(to)];m02In(dst,()=>startReturn(p,Math.max(1,days),'返程中'));}
 if(p.loot){m02In(src,()=>cashBook('軍隊','部隊讓渡',-p.loot,p.partyId));m02In(dst,()=>cashBook('軍隊','接收部隊',p.loot,p.partyId))}
 return true;
}
// Existing map towns serve as village access points. No changes to road lengths.
function m02Anchor(id){return SHAtlas.home(m02At(+id)).anchor}
function m02HomeDays(t){if(m02Anchor(m02Seat())==='C01')return t.dist;return Math.max(2,roadTimes(m02Anchor(m02Seat()))[t.id]??t.dist)}
function m02VillageName(id){return '玩家 '+id+' 村莊（'+(GameState.towns[m02Anchor(id)]?.name||'')+'）'}
function m02OrderPanel(p){
 const src=m02Find(p);if(!src||!batOrder(p))return;
 openModal('軍情急報・據點易手',escapeHtml(p.partyName||p.partyId)+' 需要下令。',
 '<button onclick="m02UnitAction(\''+p.partyId+'\',\'retake\')">奪回</button><button onclick="m02UnitAction(\''+p.partyId+'\',\'return\')">撤退</button>');
}
function m02UnitAction(id,action,target){
 const p=m02AllUnits().find(x=>batKey(x)===id),src=m02Find(p);
 if(!src||!batOrder(p))return;
 try{m02Silent++;try{m02In(src,()=>{
  if(action==='return'){
   if(p.cargo){if(p.status!=='arrived')throw Error('商隊須抵達後啟程返村');p.status='returning';p.remDays=p.legDays=m02HomeDays(GameState.towns[p.townId]);p.staying=false;}
   else{if(p.state==='ready')throw Error('已在村內');marchHome(p)}
  }else if(action==='retake'){siteChoice(p.partyId,true)}
  else if(action==='town'){
   const t=GameState.towns[m02Anchor(target)];if(!t)throw Error('目的地無效');
   if(p.cargo){if(p.status!=='arrived')throw Error('須抵達後再轉向');const from=GameState.towns[p.townId];if(tradeBanned(t)||!friendlyTown(t))throw Error('交戰禁運或城鎮不可抵達');p.mapFrom=from.id;p.townId=t.id;p.townName=t.name;p.haggleLock=null;p.status='outbound';delete p.m02Arrival;p.remDays=getTownLegDays(from,t);p.legDays=p.remDays;}
   else{if(!goTown(p,t,m02HomeDays(t)))throw Error('部隊不能啟程');delete p.m02Arrival;}
  }else if(action==='continue'){if(!p.engaged32)throw Error('不在交戰中');p.engaged32=false;p.arrival=GameState.day+1;p.retry32=true}
  else throw Error('無效軍令');
 });}finally{m02Silent--}closeModal();updateAllUI();batPanel()}catch(e){showToast(e.message)}
}
function m02Visit(id){const p=m02AllUnits().find(x=>batKey(x)===id);if(!p||!batOrder(p))return null;
 const town=p.cargo?(p.status==='arrived'?p.townId:null):p.mission?.kind==='town'&&p.state==='active'?p.mission.target:null;
 const dst=m02States().find(s=>s!==m02Find(p)&&m02Anchor(m02Seat(s))===town);
 return dst?{p,dst,src:m02Find(p)}:null;
}
function m02Trade(id,orderId,qty){
 const v=m02Visit(id);if(!v||!Number.isSafeInteger(qty)||qty<=0)throw Error('無有效到站交易');
 const {p,dst,src}=v,bag=p.cargo||p.supplies,ck=p.cargo?'copper':'loot',dept=p.cargo?'商隊':'軍隊';
 const ex=dst.tradeExchange,od=ex.orders.find(o=>o.id===orderId);
 if(!od||qty>od.target-od.done||!m02In(dst,()=>!!getExchangeGeneral()&&!closedMarket()))throw Error('交易所未開單或數量不足');
 const k=od.itemKey,money=qty*od.limitPrice,fee=m02In(dst,()=>Math.ceil(money*getExchangeEffects().fee));
 if(od.type==='sell'){
  const capacity=m02In(src,()=>p.cargo?getCaravanCapacity(p.porters,p.cattle,p.horses,p.leaderId):p.transport.capacity);
  if(od.lockedQty<qty||(p[ck]||0)<money||cargoMass(bag)+cargoWeight(k)*qty>capacity)throw Error('庫存、運力或現金不足');
  p[ck]-=money;bag[k]=(bag[k]||0)+qty;od.lockedQty-=qty;od.earned+=money-fee;ex.claimCopper+=money-fee;
  m02In(src,()=>cashBook(dept,'玩家交易買入',-money,id));m02In(dst,()=>{cashBook('交易所','玩家交易賣出',money);cashBook('交易所','委託手續費',-fee)});
 }else{
  if((bag[k]||0)<qty||od.reserve<money+fee||m02In(dst,()=>getExchangeWarehouseCap()-getExchangeWarehouseUsed())<qty)throw Error('貨量、倉位或預撥款不足');
  bag[k]-=qty;p[ck]=(p[ck]||0)+money;od.reserve-=money+fee;od.spent+=money+fee;ex.claimGoods[k]=(ex.claimGoods[k]||0)+qty;
  m02In(src,()=>cashBook(dept,'玩家交易賣出',money,id));m02In(dst,()=>{cashBook('交易所','玩家交易買入',-money);cashBook('交易所','委託手續費',-fee)});
 }
 od.done+=qty;
 if(od.done===od.target){ex.claimCopper+=od.reserve||0;if(od.lockedQty)ex.claimGoods[k]=(ex.claimGoods[k]||0)+od.lockedQty;ex.orders=ex.orders.filter(o=>o!==od)}
 m02In(dst,()=>settleExchange());if(p.cargo)m02In(src,()=>reportEvent(p,'玩家交易',od.type==='sell'?-money:money,{item:k,qty}));
}
function m02Stash(id,k,qty,deposit){
 const v=m02Visit(id);if(!v||!ITEMS[k]||!Number.isSafeInteger(qty)||qty<=0)throw Error('無有效暫存交接');
 const {p,dst,src}=v,by=dst.m02Stash??={},bag=by[batOperator(p)]??={},cargo=p.cargo||p.supplies;
 // The operator may leave goods for the village or collect goods designated for that player.
 if(deposit){if((cargo[k]||0)<qty)throw Error('貨量不足');cargo[k]-=qty;dst.m02Inbox??={};dst.m02Inbox[k]=(dst.m02Inbox[k]||0)+qty;}
 else{const cap=m02In(src,()=>p.cargo?getCaravanCapacity(p.porters,p.cattle,p.horses,p.leaderId):p.transport.capacity);if((bag[k]||0)<qty||cargoMass(cargo)+cargoWeight(k)*qty>cap)throw Error('貨量或運力不足');bag[k]-=qty;cargo[k]=(cargo[k]||0)+qty;}
 if(p.cargo)m02In(src,()=>reportEvent(p,deposit?'村莊暫存交付':'村莊暫存領取',0,{item:k,qty,seat:m02Seat(dst)}));
}
function m02HomeStash(target,k,qty,deposit){
 if(!m02Group()||m02Seat()!==batWorld().actor||!batOrder(null)||!ITEMS[k]||!Number.isSafeInteger(qty)||qty<=0||!m02At(target)||target===m02Seat())throw Error('無效暫存操作');
 const s=GameState,bag=(s.m02Stash??={})[target]??={};
 if(deposit){if(exportable(k)<qty)throw Error('村庫可撥物資不足');s.stock[k]-=qty;bag[k]=(bag[k]||0)+qty}
 else{if((s.m02Inbox?.[k]||0)<qty)throw Error('待領不足');const got=addStockSafe(k,qty);s.m02Inbox[k]-=got}
}
function m02LeaveCash(id,qty){
 const v=m02Visit(id);if(!v||!Number.isSafeInteger(qty)||qty<=0)throw Error('無效銀錢交接');
 const {p,src,dst}=v,ck=p.cargo?'copper':'loot';if((p[ck]||0)<qty)throw Error('隨隊銀錢不足');p[ck]-=qty;dst.m02InboxCash=(dst.m02InboxCash||0)+qty;
 m02In(src,()=>{cashBook(p.cargo?'商隊':'軍隊','物資交接',-qty,id);if(p.cargo)reportEvent(p,'交付銀錢',-qty)});
}
function m02ClaimCash(){if(!batOrder(null)||m02Seat()!==batWorld().actor)return;const q=GameState.m02InboxCash||0;GameState.m02InboxCash=0;GameState.copper+=q;cashBook('村落','接收銀錢',q);m02StashPanel()}
function m02VisitPanel(id){
 const v=m02Visit(id);if(!v)return showToast('須抵達其他玩家村莊所在城鎮');
 const {dst,p}=v,esc=escapeHtml,opts=Object.keys(ITEMS).map(k=>'<option value="'+k+'">'+esc(ITEMS[k].name)+'</option>').join('');
 const actions=dst.tradeExchange.orders.map(o=>'<p>'+esc(ITEMS[o.itemKey].name)+' · '+(o.type==='sell'?'村莊出售':'村莊收購')+' '+(o.target-o.done)+' × '+o.limitPrice+'文 <input type="number" min="1" value="1" id="m02_'+o.id+'"><button onclick="m02Do(\'trade\',\''+id+'\',\''+o.id+'\')">成交</button></p>').join('');
 openModal(m02VillageName(m02Seat(dst)),actions||'<p>村口交易所目前沒有掛單。</p>','<select id="m02Item">'+opts+'</select><input id="m02Qty" type="number" min="1" value="1"><button onclick="m02Do(\'deposit\',\''+id+'\')">留下物資</button><button onclick="m02Do(\'withdraw\',\''+id+'\')">領取指定物資</button><button onclick="m02Do(\'cash\',\''+id+'\')">留下銀錢（文）</button><button onclick="batPanel()">返回</button>');
}
function m02StashPanel(){
 const opts=Object.keys(ITEMS).map(k=>'<option value="'+k+'">'+escapeHtml(ITEMS[k].name)+'</option>').join('');
 const seats=batWorld().players.filter(p=>p.id!==batWorld().actor).map(p=>'<option value="'+p.id+'">'+m02VillageName(p.id)+'</option>').join('');
 openModal('村莊暫存庫','<p>待領物資 '+reportGoods(GameState.m02Inbox)+' · 銀錢 '+fmtCopper(GameState.m02InboxCash||0)+' <button onclick="m02ClaimCash()">領取銀錢</button></p>'+Object.entries(GameState.m02Stash||{}).map(([id,b])=>'<p>P'+id+' 指定領取 '+reportGoods(b)+'</p>').join('')+'<select id="m02Target">'+seats+'</select><select id="m02Item">'+opts+'</select><input type="number" id="m02Qty" min="1" value="1">','<button onclick="m02Do(\'homeDeposit\')">指定存放</button><button onclick="m02Do(\'homeClaim\')">收入村庫</button><button onclick="batPanel()">返回</button>');
}
function m02Do(action,id,key){try{
 const read=x=>document.getElementById(x).value;
 if(action==='cash')m02LeaveCash(id,+read('m02Qty'));else if(action==='trade')m02Trade(id,key,+read('m02_'+key));
 else if(action.startsWith('home'))m02HomeStash(+read('m02Target'),read('m02Item'),+read('m02Qty'),action==='homeDeposit');
 else m02Stash(id,read('m02Item'),+read('m02Qty'),action==='deposit');
 if(action.startsWith('home'))m02StashPanel();else m02VisitPanel(id);
 }catch(e){showToast(e.message)}}
function m02UnitButtons(p,i){
 if(!m02Group()||batOperator(p)!==batWorld().actor)return '';
 const id=batKey(p),opts=batWorld().players.filter(a=>a.id!==batOwner(p)).map(a=>'<option value="'+a.id+'">'+m02VillageName(a.id)+'</option>').join('');
 return '<p><select id="m02Go'+i+'">'+opts+'</select><button onclick="m02UnitAction(\''+id+'\',\'town\',+document.getElementById(\'m02Go'+i+'\').value)">前往村莊</button><button onclick="m02VisitPanel(\''+id+'\')">村口交易／暫存</button><button onclick="m02UnitAction(\''+id+'\',\'return\')">返村</button>'+(p.engaged32?'<button onclick="m02UnitAction(\''+id+'\',\'continue\')">繼續交戰</button>':'')+'</p>'+((p.cargo&&p.status==='arrived'||!p.cargo&&p.mission?.kind==='town'&&p.state==='active')?'<button onclick="openCaravanTownModal(\''+id+'\')">城鎮交易</button>':'')+m02DutyMarkup(p,i);
}
function m02ForeignUnit(id,fn){
 const p=m02AllUnits().find(x=>batKey(x)===id),src=m02Find(p);
 if(!m02Group()||!src)return fn();
 if(!batOrder(p))return;
 if(src===GameState)return fn();
 m02Silent++;
 try{return m02In(src,fn)}finally{m02Silent--}
}
function m02Duty(id,i,key,qty){
 const p=m02AllUnits().find(x=>batKey(x)===id),src=m02Find(p);
 if(!src||!batOrder(p))return;
 const ok=m02In(src,()=>{const opt=dutyOptions(p)[i];return opt&&issueDuty(p,opt.kind+'_'+opt.id,key,qty)});
 if(!ok)showToast('不符合原軍令條件');else{updateAllUI();batPanel()}
}
function m02DutyMarkup(p,i){
 if(p.cargo||!['ready','stationed','active'].includes(p.state))return '';
 const src=m02Find(p),options=m02In(src,()=>dutyOptions(p));
 if(!options.length)return '';
 const goods=Object.keys(p.supplies||{}).filter(k=>ITEMS[k]).map(k=>'<option value="'+k+'">'+escapeHtml(ITEMS[k].name)+'</option>').join('');
 return '<p><select id="m02Duty'+i+'">'+options.map((o,j)=>'<option value="'+j+'">'+escapeHtml(o.label)+'</option>').join('')+'</select> <select id="m02Goods'+i+'">'+goods+'</select><input id="m02Num'+i+'" type="number" min="1" value="1"><button onclick="m02Duty(\''+batKey(p)+'\',+document.getElementById(\'m02Duty'+i+'\').value,document.getElementById(\'m02Goods'+i+'\').value,+document.getElementById(\'m02Num'+i+'\').value)">執行軍令</button></p>';
}
function m02ShareGain(t,old,gain){let shares=t.m02Shares??={1:old};const id=m02Seat();shares[id]=(shares[id]||0)+gain}
function m02ShareIncome(t,amount){
 const bag=t.m02Shares||{1:amount},entries=Object.entries(bag).filter(([id,v])=>m02At(+id)&&v>0);
 let remaining=amount,total=entries.reduce((n,[,v])=>n+v,0);
 if(!total){entries.push(['1',1]);total=1}
 for(const [id,v] of entries){const n=Math.round(remaining*v/total);remaining-=n;total-=v;if(n)m02In(m02At(+id),()=>{GameState.caravanStashCopper+=n;cashBook('商棧','佔有度收益',n)})}
}

function m02Investment(t,amount){const bag=t.m02Invest??={};const id=m02Seat();bag[id]=(bag[id]||0)+amount}
function m02Allocate(bag,amount,fn){const entries=Object.entries(bag||{}).filter(([id,n])=>m02At(+id)&&n>0);if(!entries.length)entries.push(['1',1]);let remain=amount,total=entries.reduce((n,[,v])=>n+v,0);
 for(const [id,v] of entries){const n=remain*v/total;remain-=n;total-=v;fn(m02At(+id),n)}}
function m02InvestSettlement(t,gain,refund){const bag=t.m02Invest||{1:1};m02Allocate(bag,gain,(s,n)=>m02In(s,()=>occupationGain(t,'player',n)));let remaining=refund,total=Object.values(bag).reduce((n,v)=>n+v,0);for(const [id,v] of Object.entries(bag)){if(!v)continue;const n=Math.round(remaining*v/total);remaining-=n;total-=v;m02In(m02At(+id),()=>{GameState.caravanStashCopper+=n;cashBook('商棧','投資餘款退回',n)})}delete t.m02Invest}
