/* Standalone authoritative boundary. No dependency on the main game, browser or networking.
   An actual server must serialize this state and authenticate the actor before calling the API. */
(function(root){'use strict';
const C=root.BATContract||(typeof require==='function'?require('./contract.js'):null);
const S=root.BATSettlement||(typeof require==='function'?require('./settlement.js'):null);
const R=root.BATRules||(typeof require==='function'?require('./rules.js'):null);
const I=root.BATIntel||(typeof require==='function'?require('./intel.js'):null);
const D=root.BATDeployment||(typeof require==='function'?require('./deployment.js'):null);
const cp=o=>JSON.parse(JSON.stringify(o));
const check=(x,m)=>{if(!x)throw Error(m)};
const num=n=>Number.isSafeInteger(n)&&n>=0;
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const count=a=>sum(a.groups||[],g=>g.count*(g.unit==='artillery'?5:1));
const add=(o,k,n)=>{const q=(o[k]||0)+n;check(Number.isFinite(q)&&q>=-1e-8,'資產不足：'+k);if(q>1e-8)o[k]=q;else delete o[k];};
const bagAdd=(o,b)=>{for(const [k,n] of Object.entries(b||{}))add(o,k,n)};
const safe=u=>u&&!u.lockedBy&&!['destroyed','engaged'].includes(u.status)&&u.safeNode!==false;
const same=(a,b)=>a.locationId!=null&&a.locationId===b.locationId;
const routeReturn=u=>({destination:u.homeId,reason:u.stopReason||'return',status:'returning'});
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const id=x=>typeof x==='string'&&x.trim().length>0&&!['__proto__','constructor','prototype'].includes(x);
const nfinite=x=>Number.isFinite(x)&&x>=0;
const validStock=x=>plain(x)&&Object.entries(x).every(([k,v])=>id(k)&&nfinite(v)&&Number.isFinite(R.cargoWeight(k))&&(!k.startsWith('gear:')||num(v)));
const validPrices=x=>plain(x)&&Object.entries(x).every(([k,v])=>id(k)&&nfinite(v));
// Commercial value uses fixed, explicitly supplied or observed exchange prices. No invented price or principal repayment.
function valuationAt(s,u){
 const price={};
 for(const site of [s.sites[u.homeId],s.sites[u.locationId]])if(site&&!site.destroyed)for(const [k,v] of Object.entries(site.exchange||{}))if(nfinite(v?.sellPrice))price[k]=v.sellPrice;else if(nfinite(v?.buyPrice))price[k]=v.buyPrice;
 Object.assign(price,s.valuationPrices||{});
 return price;
}
function cargoValue(u,prices){
 if(!validPrices(prices)||!num(u.cash)||!validStock(u.inventory))return null;
 let n=u.cash;
 for(const [k,q] of Object.entries(u.inventory))if(q>0){if(!Object.hasOwn(prices,k))return null;n+=q*prices[k];}
 return Number.isFinite(n)&&n>=0?n:null;
}
// Armies use the existing combat-personnel loss basis. Caravans also count their support/transport staff.
const lossPeople=u=>count(u)+(u.kind==='caravan'?(u.supportPeople||0):0);
function departure(s,u,reason,prices=valuationAt(s,u)){
 const cargo=cp(u.inventory),price=cp(prices);
 return {round:s.round,siteId:u.locationId??null,reason,people:lossPeople(u),supportPeople:u.supportPeople,officers:u.officers.length,cash:u.cash,inventory:cargo,prices:price,assetValue:cargoValue(u,price)};
}
function validDeparture(b){
 if(!plain(b)||!num(b.people)||!num(b.round)||!num(b.cash)||!validStock(b.inventory)||!validPrices(b.prices))return false;
 const v=cargoValue({cash:b.cash,inventory:b.inventory},b.prices);
 return b.assetValue===v; // comparisons use the same values/prices as departure
}
function ensureDeparture(s,u,reason){
 if(!validDeparture(u.departureAssets)){
  // Older independent saves did not have a complete baseline. Never invent losses prior to import.
  u.departureAssets=departure(s,u,reason);
 }
 u.assetValue=cargoValue(u,u.departureAssets.prices);
}
function validateDefense(u,preset,geometry=true){
 if(preset==null)return null;
 check(plain(preset)&&Array.isArray(preset.groups)&&u.kind==='army','離線防禦預設格式無效');
 const ids=new Set();const configured=new Map();
 for(const p of preset.groups){
  check(plain(p)&&id(p.id)&&!ids.has(p.id)&&u.groups.some(g=>g.id===p.id)&&C.tactics.includes(p.tactic),'離線防禦兵團或戰術無效');
  ids.add(p.id);
  check(p.position==null||(plain(p.position)&&['x','y'].every(k=>Number.isFinite(p.position[k])&&p.position[k]>=0&&p.position[k]<=1)),'離線防禦座標無效');
  configured.set(p.id,{id:p.id,tactic:p.tactic,position:p.position==null?null:cp(p.position)});
 }
 // Players defend from the left. Include all this army's groups so the actual footprint and overlap are validated.
 if(geometry&&configured.size&&u.groups.length){
  const army={...u,groups:u.groups.map(g=>({...g,position:configured.get(g.id)?.position??null,tactic:configured.get(g.id)?.tactic??g.tactic}))};
  const plan=D.planSide('left',{armies:[army],deploymentMode:'manual'});
  check(plan.ok,'離線防禦配置不可用：'+(plan.errors||[]).join('；'));
 }
 return {groups:[...configured.values()]};
}
// Validate the entire import boundary. Historical records are immutable; lock relationships must be bijective.
function validateSave(s){
 check(plain(s)&&s.schema==='BAT-HOST/1','需使用完整新制存檔');
 check(id(s.saveId)&&num(s.revision)&&num(s.round)&&s.round>=1&&num(s.worldSeed)&&s.worldSeed<=4294967295&&nfinite(s.openedAt)&&num(s.roundSeconds)&&['immediate','timeout'].includes(s.offlinePolicy),'存檔世界時間或版本無效');
 for(const k of ['players','queue','reports','intel','caches','routed','events','npcFactions','npcReadyIds'])check(Array.isArray(s[k]),'存檔缺少或無效：'+k);
 for(const k of ['units','sites','battles','settled','commands'])check(plain(s[k]),'存檔缺少或無效：'+k);
 check(typeof s.npcReady==='boolean','NPC完成狀態無效');
 check(s.valuationPrices===undefined||validPrices(s.valuationPrices),'商品估價表無效');
 const playerIds=new Set(),orders=new Set();
 for(const p of s.players){check(plain(p)&&id(p.id)&&!playerIds.has(p.id)&&num(p.joinOrder)&&!orders.has(p.joinOrder)&&typeof p.ready==='boolean'&&typeof p.online==='boolean'&&(p.homeId==null||id(p.homeId)),'玩家或入場順位無效');playerIds.add(p.id);orders.add(p.joinOrder);check(p.readyReason===undefined||p.readyReason===null||['manual','offline','timeout'].includes(p.readyReason),'玩家完成狀態無效');}
 const groupIds=new Set(),officerIds=new Set();
 for(const [k,u] of Object.entries(s.units)){
  check(id(k)&&plain(u)&&u.id===k&&['army','caravan'].includes(u.kind)&&id(u.status)&&Array.isArray(u.reports||[])&&(u.locationId==null||id(u.locationId)),'隊伍結構無效：'+k);
  const validation=C.validateArmy(u,{allowEmpty:true});check(validation.ok,'隊伍資料無效：'+k+' '+validation.errors.join('；'));
  check(validStock(u.inventory),'隊伍庫存無效：'+k);
  for(const g of u.groups){check(!groupIds.has(g.id),'兵團重複：'+g.id);groupIds.add(g.id);}
  for(const o of u.officers){check(!officerIds.has(o.id),'將領重複：'+o.id);officerIds.add(o.id);}
  if(u.offlineDefense!=null)validateDefense(u,u.offlineDefense,false);
  if(u.departureAssets?.prices!==undefined)check(validDeparture(u.departureAssets),'出發資產快照無效：'+k);
  if(u.lockedBy!=null)check(id(u.lockedBy)&&s.battles[u.lockedBy]?.status==='locked'&&s.battles[u.lockedBy].unitIds?.includes(k),'隊伍鎖定無效：'+k);
 }
 for(const [k,v] of Object.entries(s.sites)){
  check(id(k)&&plain(v)&&(v.id===undefined||v.id===k)&&(v.ownerId==null||id(v.ownerId)),'場地資料無效：'+k);
  if(v.inventory!==undefined)check(validStock(v.inventory),'場地庫存無效：'+k);
  for(const field of ['cash','idlePeople','capacity','stashCapacity'])if(v[field]!==undefined)check(num(v[field]),'場地欄位無效：'+k+'.'+field);
  if(v.stash!==undefined)check(plain(v.stash)&&Object.values(v.stash).every(validStock),'暫存庫無效：'+k);
  if(v.exchange!==undefined)check(plain(v.exchange)&&Object.values(v.exchange).every(e=>plain(e)&&['sellPrice','buyPrice','sellRemaining','buyRemaining'].every(f=>e[f]===undefined||num(e[f]))),'村口交易資料無效：'+k);
  if(v.forts!==undefined)check(Array.isArray(v.forts)&&new Set(v.forts.map(f=>f?.id)).size===v.forts.length&&v.forts.every(f=>plain(f)&&id(f.id)&&['wall','gate','tower'].includes(f.kind)&&nfinite(f.hp)&&Number.isFinite(f.maxHp)&&f.maxHp>0&&f.hp<=f.maxHp),'城防資料無效：'+k);
  if(v.terrain!==undefined)check(Array.isArray(v.terrain)&&v.terrain.every(t=>plain(t)&&['plain','road','bridge','forest','mountain','river'].includes(t.kind)&&['x','y','width','height'].every(f=>nfinite(t[f]))&&t.width>0&&t.height>0&&t.x+t.width<=D.W&&t.y+t.height<=D.H),'場地地形無效：'+k);
  if(v.lockedBy!=null)check(id(v.lockedBy)&&!v.destroyed&&s.battles[v.lockedBy]?.status==='locked'&&s.battles[v.lockedBy].snapshot?.siteId===k,'戰場鎖定無效：'+k);
 }
 for(const [k,b] of Object.entries(s.battles)){
  check(id(k)&&plain(b)&&['locked','settled','cancelled'].includes(b.status)&&Array.isArray(b.unitIds)&&new Set(b.unitIds).size===b.unitIds.length&&b.snapshot?.battleId===k,'戰局資料無效：'+k);
  const v=C.validate(b.snapshot);check(v.ok,'戰局快照無效：'+k+' '+v.errors.join('；'));
  const armies=['left','right'].flatMap(side=>b.snapshot.sides[side].armies),ids=armies.map(a=>a.id);
  check(ids.length===b.unitIds.length&&ids.every(a=>b.unitIds.includes(a)),'參戰軍隊名冊不符：'+k);
  if(b.status==='locked'){
   const site=s.sites[b.snapshot.siteId];check(id(b.snapshot.siteId)&&site&&!site.destroyed&&site.lockedBy===k&&(site.ownerId||null)===b.siteOwnerId&&!Object.hasOwn(s.settled,k),'鎖定戰局場地不符：'+k);
   for(const a of armies){const u=s.units[a.id];check(u&&u.lockedBy===k&&u.locationId===b.snapshot.siteId,'鎖定軍隊不存在或位置不符：'+a.id);
    for(const f of ['ownerId','operatorId','cash','supportPeople','morale','inventory','officers'])check(JSON.stringify(u[f])===JSON.stringify(a[f]),'鎖定資產與原快照不符：'+a.id+'.'+f);
    check(JSON.stringify(u.groups.map(g=>[g.id,g.unit,g.tier,g.count,g.equipment??null]))===JSON.stringify(a.groups.map(g=>[g.id,g.unit,g.tier,g.count,g.equipment??null])),'鎖定編制與原快照不符：'+a.id);
   }
  }else if(b.status==='settled')check(Object.hasOwn(s.settled,k)&&plain(b.result)&&plain(b.report)&&b.result.battleId===k&&b.report.battleId===k,'已結算記錄不符：'+k);
 }
 for(const [k,v] of Object.entries(s.settled))check(id(k)&&v===k&&s.battles[k]?.status==='settled','已結算識別無效：'+k);
 for(const q of s.queue)check(plain(q)&&id(q.id)&&playerIds.has(q.actor)&&num(q.sequence)&&q.round===s.round&&s.commands[q.actor+':'+q.id]?.status==='queued','指令隊列無效');
 for(const r of s.reports)check(plain(r)&&id(r.id)&&plain(r.report)&&num(r.round),'戰報記錄無效');
 for(const r of s.intel)check(plain(r)&&id(r.missionId)&&id(r.observerId)&&id(r.targetId)&&num(r.round)&&Number.isInteger(r.dice)&&r.dice>=1&&r.dice<=20&&r.level>=1&&r.level<=5,'斥候記錄無效');
 for(const c of s.caches)check(plain(c)&&id(c.id)&&validStock(c.inventory)&&(c.expiryRound==null||num(c.expiryRound)),'戰場暫存無效');
 for(const r of s.routed)check(plain(r)&&id(r.unitId)&&num(r.people)&&num(r.round),'潰散人口記錄無效');
 return true;
}

function makeState(config={}){
 const players=(config.players||[]).map((p,i)=>({...cp(p),joinOrder:i,online:p.online!==false,ready:p.online===false&&(config.offlinePolicy||'immediate')==='immediate',readyReason:p.online===false&&(config.offlinePolicy||'immediate')==='immediate'?'offline':null}));
 check(new Set(players.map(p=>p.id)).size===players.length,'玩家ID重複');
 const units=Object.fromEntries((config.units||[]).map(u=>[u.id,{kind:'army',status:'idle',reports:[],...cp(u)}]));
 check(Object.keys(units).length===(config.units||[]).length,'隊伍ID重複');
 const seconds=config.roundSeconds??180;check(Number.isSafeInteger(seconds)&&seconds>=0,'回合秒數無效');
 const initial={schema:'BAT-HOST/1',saveId:config.saveId||'new-bat-world',revision:0,worldSeed:config.worldSeed??1,round:config.round??1,openedAt:config.openedAt??0,roundSeconds:seconds,offlinePolicy:config.offlinePolicy||'immediate',players,units,sites:cp(config.sites||{}),battles:{},settled:{},commands:{},queue:[],reports:[],intel:[],caches:[],routed:[],events:[],npcFactions:cp(config.npcFactions||[]),npcReady:false,npcReadyIds:[],valuationPrices:cp(config.valuationPrices||{})};
 check(validPrices(initial.valuationPrices),'商品估價表無效');
 for(const u of Object.values(initial.units)){ensureDeparture(initial,u,'standalone-initial');}
 return initial;
}
function create(config={},restored=false){
 let state=restored?cp(config):makeState(config);
 validateSave(state);
 state.valuationPrices??={};
 for(const p of state.players)if(p.readyReason===undefined)p.readyReason=p.ready?(p.online?'manual':'offline'):null;
 for(const u of Object.values(state.units))ensureDeparture(state,u,restored?'legacy-import':'standalone-initial');
 const get=()=>cp(state);
 function transact(fn){const draft=cp(state),value=fn(draft);for(const u of Object.values(draft.units))if(validDeparture(u.departureAssets))u.assetValue=cargoValue(u,u.departureAssets.prices);draft.revision++;state=draft;return cp(value??{ok:true,revision:draft.revision});}
 const player=(s,id)=>s.players.find(p=>p.id===id);
 function friendly(s,a,b){const x=player(s,a),y=player(s,b);return a===b||!!x&&!!y&&x.factionId!=null&&x.factionId===y.factionId;}
 function authority(s,id,u){check(u&&u.operatorId===id,'沒有指揮權');}
 function available(s,id,uid){const u=s.units[uid];authority(s,id,u);check(safe(u),'隊伍非安全操作節點');return u;}
 function record(s,u,event){const r={...event,round:s.round,unitId:u.id,ownerId:u.ownerId,operatorId:u.operatorId};(u.reports??=[]).push(r);s.events.push(r);}
 function transfer(s,id,args,permanent){
  const u=available(s,id,args.unitId);check(u.ownerId===id,'只有所有者可移交');check(player(s,args.to)&&friendly(s,id,args.to),'只能交予同勢力玩家');check(id!==args.to,'無須移交給自己');
  const before=u.ownerId;u.operatorId=args.to;u.profitOwnerId=args.to;if(permanent){u.ownerId=args.to;u.homeId=args.homeId||player(s,args.to).homeId||u.homeId;check(!s.sites[u.homeId]||s.sites[u.homeId].ownerId===args.to,'新歸屬村莊不符');u.baseId=u.homeId;}else u.baseId=player(s,args.to).homeId||u.baseId;
  record(s,u,{kind:permanent?'permanent-transfer':'delegation',from:before,to:args.to});
 }
 function reclaim(s,id,args){const u=s.units[args.unitId];check(safe(u)&&u.ownerId===id,'需等待安全節點或原所有者接管');u.operatorId=id;u.profitOwnerId=id;u.baseId=u.homeId;record(s,u,{kind:'reclaim'});}
 function split(s,id,args){const u=available(s,id,args.unitId);check(u.kind==='army','僅軍隊可分兵團');const g=u.groups.find(g=>g.id===args.groupId);check(g&&num(args.count)&&args.count>0&&args.count<g.count&&typeof args.newId==='string'&&args.newId&&!Object.values(s.units).some(u=>(u.groups||[]).some(g=>g.id===args.newId)),'分兵參數不符');g.count-=args.count;delete g.equipment;u.groups.push({...cp(g),id:args.newId,count:args.count,position:null});record(s,u,{kind:'split-group',from:g.id,to:args.newId,count:args.count});}
 function mergeGroups(s,id,args){const u=available(s,id,args.unitId);check(args.from!==args.to,'必須選擇不同兵團');const a=u.groups.find(g=>g.id===args.from),b=u.groups.find(g=>g.id===args.to);check(a&&b&&a.unit===b.unit&&a.tier===b.tier&&(a.level||0)===(b.level||0)&&(a.officerId||null)===(b.officerId||null),'兵種、階級、軍備、將領或科技不同');b.count+=a.count;delete b.equipment;u.groups=u.groups.filter(g=>g.id!==a.id);if(u.offlineDefense)u.offlineDefense.groups=u.offlineDefense.groups.filter(g=>g.id!==a.id);record(s,u,{kind:'merge-groups',from:a.id,to:b.id});}
 function mergeArmy(s,id,args){
  const a=available(s,id,args.from),b=available(s,id,args.to);check(a!==b&&a.ownerId===id&&b.ownerId===id&&same(a,b)&&a.kind==='army'&&b.kind==='army','需同地、同所有者且非委託軍隊');
  const ap=count(a),bp=count(b);b.morale=(a.morale*ap+b.morale*bp)/Math.max(1,ap+bp);b.fatigue=Math.max(a.fatigue||0,b.fatigue||0);b.groups.push(...a.groups);b.officers.push(...a.officers);b.supportPeople+=a.supportPeople;bagAdd(b.inventory,a.inventory);b.cash+=a.cash;
  const powder=(a.powderCarry||0)+(b.powderCarry||0);b.powderCarry=powder%1; // debt is already backed by stock; consume only the whole accrued unit.
  if(powder>=1){check((b.inventory.gunpowder||0)>=1,'合併火藥零數不足');add(b.inventory,'gunpowder',-1);}
  b.wounds=[...(b.wounds||[]),...(a.wounds||[])];b.prisoners=[...(b.prisoners||[]),...(a.prisoners||[])];b.reports=[...(b.reports||[]),...(a.reports||[])];
  if(!b.leaderId)b.leaderId=a.leaderId||null;else if(a.leaderId)b.deputies=[...(b.deputies||[]),a.leaderId];
  if(a.transport||b.transport){b.transport??={};for(const k of ['porters','cattle','horses'])b.transport[k]=(b.transport[k]||0)+(a.transport?.[k]||0);}
  const prior=[a.departureAssets,b.departureAssets];
  // A new legally merged unit starts one combined reference record. The two original reports remain on the unit.
  b.departureAssets={...departure(s,b,'merge-army'),mergedFrom:[a.id,b.id],previous:prior};delete s.units[a.id];record(s,b,{kind:'merge-army',from:a.id});
 }
 function stopLoss(u){const p=u.stopLoss;if(!p)return null;const base=u.departureAssets||{};if(p.minFood!==undefined&&(u.inventory.rice||0)<=p.minFood)return 'food';if(p.minGunpowder!==undefined&&(u.inventory.gunpowder||0)<=p.minGunpowder)return 'ammunition';if(p.minMorale!==undefined&&(u.morale||0)<=p.minMorale)return 'morale';if(p.minCash!==undefined&&u.cash<=p.minCash)return 'cash';if(base.people>0&&p.lossFraction!==undefined&&(base.people-lossPeople(u))/base.people>=p.lossFraction)return 'personnel-loss';if(p.maxLossFraction!==undefined){if(!(base.assetValue>0))return 'valuation-unavailable';const current=cargoValue(u,base.prices);if(current===null)return 'valuation-unavailable';if((base.assetValue-current)/base.assetValue>=p.maxLossFraction)return 'commercial-loss';}return null;}
 function stash(s,id,args,withdraw){
  const u=available(s,id,args.unitId),v=s.sites[args.siteId];check(v&&!v.destroyed&&u.locationId===args.siteId,'需實際抵達村莊');check(typeof args.item==='string'&&num(args.quantity)&&args.quantity>0,'數量錯誤');
  const who=withdraw?id:args.to;check(who&&friendly(s,id,who)&&friendly(s,id,v.ownerId),'限同勢力互助');
  v.stash??={};v.stash[who]??={};const stock=v.stash[who];
  if(withdraw){check(R.cargoMass(u.inventory)+args.quantity*R.cargoWeight(args.item)<=R.capacity(u),'運力不足');add(stock,args.item,-args.quantity);add(u.inventory,args.item,args.quantity);}
  else{const used=sum(Object.values(v.stash),b=>sum(Object.values(b),n=>n));check(used+args.quantity<=(v.stashCapacity??0),'暫存庫容量不足');add(u.inventory,args.item,-args.quantity);add(stock,args.item,args.quantity);}
  record(s,u,{kind:withdraw?'stash-withdraw':'stash-deposit',siteId:args.siteId,to:who,item:args.item,quantity:args.quantity});
 }
 function trade(s,id,args,buy){
  const u=available(s,id,args.unitId),v=s.sites[args.siteId];check(v&&!v.destroyed&&u.locationId===args.siteId&&u.kind==='caravan','商隊須抵達交易村莊');check(num(args.quantity)&&args.quantity>0,'數量錯誤');
  const listing=v.exchange?.[args.item],q=args.quantity;check(listing,'村口交易所未設定此商品');const price=buy?listing.sellPrice:listing.buyPrice,limit=buy?listing.sellRemaining:listing.buyRemaining;
  check(num(price)&&num(limit)&&q<=limit,'交易所價格或數量不符');const cash=price*q;check(num(cash),'交易金額溢位');v.inventory??={};v.cash??=0;
  if(buy){check(u.cash>=cash&&R.cargoMass(u.inventory)+q*R.cargoWeight(args.item)<=R.capacity(u),'現金或運力不足');add(v.inventory,args.item,-q);add(u.inventory,args.item,q);u.cash-=cash;v.cash+=cash;listing.sellRemaining-=q;}
  else{check(v.cash>=cash,'買方財庫不足');add(u.inventory,args.item,-q);add(v.inventory,args.item,q);u.cash+=cash;v.cash-=cash;listing.buyRemaining-=q;}
  record(s,u,{kind:buy?'buy':'sell',siteId:args.siteId,item:args.item,quantity:q,cash,profitOwnerId:u.operatorId});
 }
 function archive(s,id,args){
  const u=available(s,id,args.unitId);check(u.ownerId===id&&u.locationId===u.homeId,'原所有者村莊才能整備');const v=s.sites[u.homeId];check(v&&!v.destroyed&&v.ownerId===id,'村莊已全滅或歸屬不符');v.archive??=[];const ids=new Set(v.archive.map(r=>r.archiveId));
  for(let i=0;i<(u.reports||[]).length;i++){const r=u.reports[i],archiveId=r.archiveId||u.id+':report:'+i;if(!ids.has(archiveId)){v.archive.push({...cp(r),archiveId});ids.add(archiveId);}}
  // No inventory or population moved merely by reading/archiving a report.
  return {archived:v.archive.length};
 }
 function replenish(s,id,args){
  const u=available(s,id,args.unitId);check(u.ownerId===id&&u.locationId===u.homeId,'須回原村才能整備');const v=s.sites[u.homeId];check(v&&!v.destroyed&&v.ownerId===id,'村莊已全滅或所有權不符');v.inventory??={};v.cash??=0;v.idlePeople??=0;
  const goods=args.goods||{};for(const [k,q] of Object.entries(goods)){check(Number.isSafeInteger(q),'撥補商品須為整數');add(v.inventory,k,-q);add(u.inventory,k,q);}
  const money=args.cash||0,people=args.supportPeople||0;check(Number.isSafeInteger(money)&&Number.isSafeInteger(people)&&v.cash-money>=0&&u.cash+money>=0&&v.idlePeople-people>=0&&u.supportPeople+people>=0,'撥補資產不足');
  const portersBefore=u.transport?.porters??0;
  v.cash-=money;u.cash+=money;v.idlePeople-=people;u.supportPeople+=people;
  if(u.transport)u.transport.porters=Math.min(portersBefore,u.supportPeople);
  check(R.cargoMass(u.inventory)<=R.capacity(u),'撥補後運力不足');
  record(s,u,{kind:'replenish',goods:cp(goods),cash:money,supportPeople:people,portersChange:(u.transport?.porters??0)-portersBefore});
 }
 function execute(s,id,cmd){
  const a=cmd.args||{};
  switch(cmd.type){
   case 'delegate':return transfer(s,id,a,false);
   case 'give':return transfer(s,id,a,true);
   case 'reclaim':return reclaim(s,id,a);
   case 'split-group':return split(s,id,a);
   case 'merge-groups':return mergeGroups(s,id,a);
   case 'merge-armies':return mergeArmy(s,id,a);
   case 'stash-deposit':return stash(s,id,a,false);
   case 'stash-withdraw':return stash(s,id,a,true);
   case 'buy':return trade(s,id,a,true);
   case 'sell':return trade(s,id,a,false);
   case 'operator-cash':{const u=available(s,id,a.unitId),v=s.sites[u.locationId];check(u.kind==='caravan'&&v&&!v.destroyed&&v.ownerId===id&&Number.isSafeInteger(a.cash),'須在指揮者村莊交接商隊現金');v.cash??=0;check(u.cash-a.cash>=0&&v.cash+a.cash>=0,'現金不足');u.cash-=a.cash;v.cash+=a.cash;record(s,u,{kind:'operator-cash',cash:a.cash});break;}
   case 'stash-to-village':{const v=s.sites[a.siteId];check(v&&!v.destroyed&&v.ownerId===id&&num(a.quantity)&&a.quantity>0&&v.stash?.[id],'暫存領取無效');v.inventory??={};check(R.cargoMass(v.inventory)+a.quantity*R.cargoWeight(a.item)<=(v.capacity??Infinity),'村庫容量不足');add(v.stash[id],a.item,-a.quantity);add(v.inventory,a.item,a.quantity);s.events.push({kind:'stash-to-village',ownerId:id,siteId:a.siteId,item:a.item,quantity:a.quantity,round:s.round});break;}
   case 'offer-exchange':{const u=available(s,id,a.from),v=s.units[a.to];check(safe(v)&&same(u,v)&&friendly(s,id,v.operatorId)&&u.id!==v.id&&typeof a.offerId==='string','交換需同地同勢力');s.offers??={};check(!s.offers[a.offerId],'交換識別重複');for(const bag of [a.give||{},a.want||{}])check(Object.values(bag).every(num),'交換商品數量無效');s.offers[a.offerId]={from:u.id,to:v.id,give:cp(a.give||{}),want:cp(a.want||{}),actor:id,recipient:v.operatorId,round:s.round,status:'pending'};break;}
   case 'accept-exchange':{const o=s.offers?.[a.offerId];check(o?.status==='pending'&&o.recipient===id,'交換未授權');const u=s.units[o.from],v=available(s,id,o.to);check(safe(u)&&u.operatorId===o.actor&&same(u,v),'原交換條件已變更');for(const [k,n] of Object.entries(o.give)){add(u.inventory,k,-n);add(v.inventory,k,n);}for(const [k,n] of Object.entries(o.want)){add(v.inventory,k,-n);add(u.inventory,k,n);}check(R.cargoMass(u.inventory)<=R.capacity(u)&&R.cargoMass(v.inventory)<=R.capacity(v),'交換超過運力');o.status='accepted';record(s,u,{kind:'exchange',to:v.id,give:o.give,want:o.want});record(s,v,{kind:'exchange',to:u.id,give:o.want,want:o.give});break;}
   case 'archive':return archive(s,id,a);
   case 'replenish':return replenish(s,id,a);
   case 'offline-policy':{const u=available(s,id,a.unitId);check(plain(a.stopLoss),'停損設定無效');for(const [k,v] of Object.entries(a.stopLoss))check(['minFood','minCash','minGunpowder','minMorale','lossFraction','maxLossFraction'].includes(k)&&Number.isFinite(v)&&v>=0&&(!k.endsWith('Fraction')||v<=1),'停損欄位無效');if(a.defense!==undefined)u.offlineDefense=validateDefense(u,a.defense);
    if(a.stopLoss.lossFraction!==undefined)check(u.departureAssets?.people>0,'缺少有效出發人口基準');
    if(a.stopLoss.maxLossFraction!==undefined)check(u.departureAssets?.assetValue>0,'缺少商品估價或有效出發資產基準，請先設定參考價格並建立出發紀錄');
    u.stopLoss=cp(a.stopLoss);break;}
   case 'set-deployment':{const u=available(s,id,a.unitId);check(Array.isArray(a.groups),'缺少部署');for(const g of u.groups){const p=a.groups.find(p=>p.id===g.id);if(p){check(C.tactics.includes(p.tactic)&&(!p.position||['x','y'].every(k=>Number.isFinite(p.position[k])&&p.position[k]>=0&&p.position[k]<=1)),'部署無效');g.position=cp(p.position||null);g.tactic=p.tactic;}}u.lastDeployment=cp(a.groups);break;}
   case 'withdraw':{const u=available(s,id,a.unitId);u.withdrawRequested=true;break;}
   default:throw Error('未支援的指令');
  }
 }
 function enqueue(actor,cmd){return transact(s=>{const p=player(s,actor);check(p&&p.online&&!p.ready,'玩家不在線或已完成回合');check(cmd&&typeof cmd.id==='string'&&cmd.id&&num(cmd.sequence),'指令識別無效');const key=actor+':'+cmd.id;if(s.commands[key])return s.commands[key];const q={...cp(cmd),actor,joinOrder:p.joinOrder,round:s.round};check(!s.queue.some(x=>x.actor===actor&&x.sequence===q.sequence),'相同序號');s.queue.push(q);s.commands[key]={status:'queued',round:s.round};return s.commands[key];});}
 function flushInto(s){const ordered=s.queue.filter(q=>q.round===s.round).sort((a,b)=>a.joinOrder-b.joinOrder||a.sequence-b.sequence||a.id.localeCompare(b.id));s.queue=[];let working=s;
  for(const q of ordered){const k=q.actor+':'+q.id;try{const trial=cp(working);const value=execute(trial,q.actor,q);trial.commands[k]={status:'applied',round:s.round,value:value??null};working=trial;}catch(e){working.commands[k]={status:'rejected',round:s.round,reason:e.message};}}Object.assign(s,working);
 }
 function flush(){return transact(s=>{flushInto(s);return s.commands;});}
 function online(id,yes){return transact(s=>{const p=player(s,id);check(p,'玩家不存在');p.online=!!yes;if(!p.online&&s.offlinePolicy==='immediate'&&!p.ready){p.ready=true;p.readyReason='offline';}else if(p.online&&p.readyReason==='offline'){p.ready=false;p.readyReason=null;}return p;});}
 function ready(id){return transact(s=>{const p=player(s,id);check(p&&p.online,'玩家不存在或未在線');p.ready=true;p.readyReason='manual';return p;});}
 function npcDone(id){return transact(s=>{const ids=s.npcFactions.map(f=>typeof f==='string'?f:f.id);if(!ids.length){s.npcReady=true;return;}check(ids.includes(id),'未知NPC勢力');s.npcReadyIds??=[];if(!s.npcReadyIds.includes(id))s.npcReadyIds.push(id);s.npcReady=ids.every(x=>s.npcReadyIds.includes(x));});}
 function advance(now){return transact(s=>{
  const expired=s.roundSeconds>0&&now-s.openedAt>=s.roundSeconds*1000;
  if(expired)for(const p of s.players)if(!p.ready){p.ready=true;p.readyReason='timeout';}
  for(const p of s.players)if(!p.online&&s.offlinePolicy==='immediate'&&!p.ready){p.ready=true;p.readyReason='offline';}
  check(s.players.every(p=>p.ready)&&(!s.npcFactions.length||s.npcReady),'尚未全勢力完成');
  check(!Object.values(s.battles).some(b=>b.status==='locked'),'仍有鎖定中戰鬥');flushInto(s);
  for(const u of Object.values(s.units).filter(u=>safe(u))){
   const p=player(s,u.operatorId);u.offline=p?!p.online:false;
   if(u.offline&&['army','caravan'].includes(u.kind)&&!u.villageDefense){const reason=stopLoss(u);if(reason){u.stopReason=reason;u.route=routeReturn(u);record(s,u,{kind:'stop-loss',reason});}}
  }
  s.round++;s.openedAt=now;s.npcReady=false;s.npcReadyIds=[];for(const p of s.players){p.ready=!p.online&&s.offlinePolicy==='immediate';p.readyReason=p.ready?'offline':null;}return {round:s.round};
 });}
 function beginDeparture(unitId,destinationId){return transact(s=>{
  const u=s.units[unitId];check(safe(u)&&id(u.locationId)&&id(destinationId)&&u.locationId!==destinationId&&s.sites[u.locationId]&&!s.sites[u.locationId].destroyed&&s.sites[destinationId]&&!s.sites[destinationId].destroyed,'出發地或目的地無效');
  check(!u.departureInProgress,'本趟出發基準已建立');
  const newCycle=u.locationId===u.homeId&&!u.departureCycleActive;
  const next=newCycle?departure(s,u,'departure'):u.departureAssets;
  if(u.stopLoss?.maxLossFraction!==undefined)check(next.assetValue>0,'缺少有效商品估價，無法使用資產比例停損');
  u.departureAssets=next;u.departureCycleActive=true;u.departureInProgress=true;u.route={destination:destinationId,status:'departed'};record(s,u,{kind:'departure',destinationId,newCycle,assets:cp(next)});return cp(next);
 });}
 function arrive(unitId,siteId){return transact(s=>{
  const u=s.units[unitId];check(safe(u)&&id(siteId)&&s.sites[siteId]&&!s.sites[siteId].destroyed&&(u.departureInProgress||u.route?.status==='returning')&&u.route?.destination===siteId,'未完成有效行程');
  u.locationId=siteId;u.departureInProgress=false;if(siteId===u.homeId)u.departureCycleActive=false;u.route={destination:siteId,status:'arrived'};record(s,u,{kind:'arrival',siteId});return {unitId,siteId};
 });}
 function supplyStep(unitId,foodNeed){return transact(s=>{const u=s.units[unitId];check(safe(u)&&Number.isFinite(foodNeed)&&foodNeed>=0,'補給步進無效');check(u.lastSupplyRound!==s.round,'本回合已消耗');const got=Math.min(foodNeed,u.inventory.rice||0);add(u.inventory,'rice',-got);u.lastSupplyRound=s.round;if(got<foodNeed){u.morale=Math.max(0,u.morale-8);u.stopReason='starvation';if(!u.villageDefense)u.route=routeReturn(u);}record(s,u,{kind:'supply',need:foodNeed,consumed:got});return {need:foodNeed,consumed:got};});}
 // Scout request contains identity only. Host supplies actual target snapshot, mission seed and modifiers.
 function scout(actor,request){return transact(s=>{
  check(player(s,actor),'玩家不存在');const target=s.units[request.targetId];check(target,'目標不存在');const observer=s.units[request.observerUnitId];authority(s,actor,observer);
  const legacyMissionId='SCOUT:'+s.round+':'+observer.id+':'+target.id;
  const missionId='SCOUT:'+JSON.stringify([s.round,observer.id,target.id]);
  const previous=s.intel.find(r=>r.round===s.round&&r.targetId===target.id&&(r.observerUnitId===observer.id||r.missionId===legacyMissionId||r.missionId===missionId));
  if(previous)return previous;
  const leader=(observer.officers||[]).find(o=>o.id===observer.leaderId);
  const modifiers={ability:Math.floor((leader?.stats?.scholar||0)/20),skill:Math.round(R.skill(leader,'識人')*10),technology:R.has(observer,'mil_t1')?1:0,policy:R.policy(observer,'patrol_guard')?1:0,opponent:-Math.floor((target.scoutResistance||0)/20),terrain:-(target.scoutTerrainPenalty||0)};
  const side={armies:[target]};s.intel=I.record(s.intel,{seed:s.worldSeed,missionId,observerId:actor,observerUnitId:observer.id,targetId:target.id,round:s.round,modifiers,target:side,deployment:target.lastDeployment||[]});return s.intel.find(r=>r.missionId===missionId&&r.observerId===actor);
 });}
 function intelligence(actor,targetId){const p=player(state,actor);check(p,'玩家不存在');const shared=state.intel.filter(r=>friendly(state,actor,r.observerId)).map(r=>({...r,observerId:actor}));return I.latest(shared,actor,targetId);}
 function lock(request){return transact(s=>{
  check(typeof request.battleId==='string'&&request.battleId&&!s.battles[request.battleId]&&!s.settled[request.battleId],'戰鬥識別重複');
  check(id(request.siteId)&&Object.hasOwn(s.sites,request.siteId),'戰鬥必須指定已存在的場地');const site=s.sites[request.siteId];check(!site.destroyed&&!site.lockedBy,'該場地已全滅或有鎖定戰鬥');
  flushInto(s);const sideData={},all=[];
  for(const side of ['left','right']){
   const desc=request.sides[side];check(Array.isArray(desc.armyIds)&&desc.armyIds.length,'參戰軍隊不足');
   const armies=desc.armyIds.map(id=>{const u=s.units[id];check(safe(u)&&u.kind==='army'&&u.operatorId===desc.commanderId&&!all.includes(id),'軍隊權限、狀態或重複參戰');check(u.locationId===request.siteId,'軍隊尚未抵達戰場');all.push(id);return cp(u);});
   const p=player(s,desc.commanderId),kind=p?'player':'npc';if(p)for(const a of armies)check(friendly(s,p.id,a.ownerId)||a.ownerId===p.id,'非同勢力軍隊');
   const intel=kind==='player'?Math.max(0,...s.intel.filter(i=>friendly(s,desc.commanderId,i.observerId)&&request.sides[side==='left'?'right':'left'].armyIds.includes(i.targetId)).map(i=>i.level)):0;
   let hasPreset=false;const previousDeployment=[];
   for(const a of armies){
    a.offline=p?!p.online:false;
    const preset=a.offline&&a.offlineDefense?.groups?new Map(a.offlineDefense.groups.map(g=>[g.id,g])):null;
    if(preset?.size)hasPreset=true;
    for(const g of a.groups){
     const saved=preset?.get(g.id),old=a.lastDeployment?.find(q=>q.id===g.id);
     if(saved){g.tactic=saved.tactic;g.position=saved.position??null;}
     const position=saved?saved.position:(old?.position??g.position??null);
     previousDeployment.push({id:g.id,armyId:a.id,unit:g.unit,tier:g.tier,tactic:saved?.tactic??old?.tactic??g.tactic,position});
    }
   }
   sideData[side]={kind,commanderId:desc.commanderId,intel,armies,deploymentMode:hasPreset?'last':(desc.deploymentMode||'auto'),previousDeployment:hasPreset?previousDeployment:armies.flatMap(a=>a.lastDeployment||[])};

  }
  check(!(sideData.left.kind==='npc'&&sideData.right.kind==='player'),'玩家必須在左');check(!(sideData.left.kind==='player'&&sideData.right.kind==='player'),'本版採同國合作PVE，禁止玩家互戰');
  const forts=request.type==='siege'||request.type==='defense'?cp(site?.forts||[]):[];
  const seed=(Math.imul(s.worldSeed,1664525)+Math.imul(s.round,1013904223)+request.battleId.split('').reduce((n,c)=>Math.imul(n^c.charCodeAt(0),16777619),2166136261))>>>0;
  const snapshot={schemaVersion:C.schemaVersion,battleId:request.battleId,revision:s.saveId+':'+(s.revision+1),seed,round:s.round,type:request.type,attacker:request.attacker,siteId:request.siteId||null,forts,terrain:cp(site?.terrain||[]),sides:sideData,playerAssetInvolved:Object.values(sideData).some(side=>side.armies.some(a=>!!player(s,a.ownerId)||!!player(s,a.operatorId)))||!!player(s,site?.ownerId),lootRecipientArmyId:request.lootRecipientArmyId};
  const p=C.prepare(snapshot);check(p.status==='prepared',(p.errors||[]).join('; '));
  if(p.mode==='full-background'){const plan=D.plan(snapshot);check(plan.ok,plan.errors?.join('; '));}
  for(const id of all)s.units[id].lockedBy=snapshot.battleId;if(site)site.lockedBy=snapshot.battleId;
  s.battles[snapshot.battleId]={status:'locked',snapshot,unitIds:all,siteOwnerId:site?.ownerId||null};return {battleId:snapshot.battleId,revision:snapshot.revision};
 });}
 function settle(battleId){return transact(s=>{
  if(s.settled[battleId])return {status:'already-settled',battleId,reportId:s.settled[battleId]};
  const b=s.battles[battleId];check(b?.status==='locked','無鎖定戰鬥');
  for(const id of b.unitIds)check(s.units[id]?.lockedBy===battleId,'軍隊鎖定失效');
  const site=s.sites[b.snapshot.siteId];check(site&&!site.destroyed&&site.lockedBy===battleId&&(site.ownerId||null)===b.siteOwnerId,'戰場歸屬或鎖定已改變');for(const uid of b.unitIds)check(s.units[uid].locationId===b.snapshot.siteId,'鎖定軍隊已離開場地');
  const result=C.resolve(b.snapshot);check(result.status==='resolved-preview',(result.errors||result.reasons||[]).join('; '));
  const p=S.propose(b.snapshot,result);check(p.checks.equipmentConservation&&p.checks.combatPopulation,'結算守恆失敗');
  for(const row of p.armies){const u=row.next;delete u.lockedBy;for(const g of row.groups)if(g.routed)s.routed.push({unitId:u.id,ownerId:u.ownerId,groupId:g.groupId,people:g.routed,round:s.round,siteId:b.snapshot.siteId});u.reports=[...(u.reports||[]),{kind:'battle',archiveId:battleId+':'+u.id,battleId,report:cp(p.report.armies.find(a=>a.armyId===u.id))}];s.units[u.id]=u;
   s.reports.push({id:battleId+':'+u.id,ownerId:u.ownerId,operatorId:u.operatorId,final:row.annihilationCandidate,report:cp(p.report.armies.find(a=>a.armyId===u.id)),outcome:result.outcome,round:s.round});}
  if(site){for(const f of p.forts){const old=site.forts.find(x=>x.id===f.id);check(old&&old.hp===f.before,'城防版本過期');old.hp=f.after;}if(p.territory)site.ownerId=p.territory.ownerId;delete site.lockedBy;}
  s.caches.push(...p.caches);if(!p.armies.some(a=>a.next.prisoners?.some(c=>p.captives.some(x=>x.id===c.id))))s.unassignedCaptives=[...(s.unassignedCaptives||[]),...p.captives];
  b.status='settled';b.result=result;b.report=p.report;s.settled[battleId]=battleId;return {status:'settled',battleId,result,report:p.report};
 });}
 function reports(actor){return cp(state.reports.filter(r=>r.ownerId===actor||r.operatorId===actor));}
 function cancel(battleId){return transact(s=>{const b=s.battles[battleId];check(b?.status==='locked','不可解除已結算戰鬥');for(const id of b.unitIds)if(s.units[id]?.lockedBy===battleId)delete s.units[id].lockedBy;if(s.sites[b.snapshot.siteId]?.lockedBy===battleId)delete s.sites[b.snapshot.siteId].lockedBy;b.status='cancelled';return {status:'cancelled'};});}
 function claimCache(actor,unitId,cacheId){return transact(s=>{const u=available(s,actor,unitId),c=s.caches.find(c=>c.id===cacheId);check(c&&c.ownerId===u.ownerId&&c.siteId===u.locationId,'非己方戰利品或尚未抵達');check(c.expiryRound==null||c.expiryRound>=s.round,'戰場回收期限已過');let free=Math.max(0,R.capacity(u)-R.cargoMass(u.inventory));const goods={};for(const [k,n] of Object.entries(c.inventory)){const q=R.cargoFit(k,free,n);add(c.inventory,k,-q);add(u.inventory,k,q);add(goods,k,q);free-=q*R.cargoWeight(k);}record(s,u,{kind:'cache-claim',goods});return goods;});}
 function npcInteraction(event){return transact(s=>{
  const key=event.id;check(typeof key==='string'&&key,'NPC事件缺識別');s.npcEvents??={};if(s.npcEvents[key])return s.npcEvents[key];
  const a=s.units[event.from]||s.sites[event.from],b=s.units[event.to]||s.sites[event.to];check(a&&b&&!a.destroyed&&!b.destroyed&&a.status!=='destroyed'&&b.status!=='destroyed'&&!a.lockedBy&&!b.lockedBy&&!player(s,a.ownerId)&&!player(s,a.operatorId)&&!player(s,b.ownerId)&&!player(s,b.operatorId),'涉及玩家，不可使用NPC簡化交互');
  const goods=event.goods||{};check(Object.values(goods).every(v=>Number.isFinite(v)&&v>=0)&&num(event.cash??0),'NPC資產變動無效');a.inventory??={};b.inventory??={};a.cash??=0;b.cash??=0;
  for(const [k,n] of Object.entries(goods)){add(a.inventory,k,-n);add(b.inventory,k,n);}const cash=event.cash??0;check(b.cash>=cash,'NPC現金不足');b.cash-=cash;a.cash+=cash;
  if(b.kind==='army'||b.kind==='caravan')check(R.cargoMass(b.inventory)<=R.capacity(b),'NPC運力不足');
  const r={id:key,kind:'npc-simulation',type:event.type||'transfer',from:event.from,to:event.to,goods:cp(goods),cash,round:s.round};s.npcEvents[key]=r;s.events.push(r);return r;
 });}
 function villageDestroyed(siteId){return transact(s=>{const v=s.sites[siteId];check(v&&!v.lockedBy,'村莊不存在或仍在戰鬥中');v.destroyed=true;const p=player(s,v.ownerId);if(p){p.needsNewOrigin=true;p.homeId=null;}return {siteId,destroyed:true};});}
 function newOrigin(actor,siteId){return transact(s=>{const p=player(s,actor),v=s.sites[siteId];check(p?.needsNewOrigin&&v&&!v.ownerId&&!v.destroyed,'出生地不可用');v.ownerId=actor;v.inventory={};v.cash=0;v.idlePeople=0;p.homeId=siteId;p.needsNewOrigin=false;return {round:s.round,siteId};});}
 return {get,enqueue,flush,online,ready,npcDone,advance,beginDeparture,arrive,supplyStep,scout,intelligence,lock,settle,cancel,reports,claimCache,npcInteraction,villageDestroyed,newOrigin};
}
const api={create,restore:s=>create(s,true),makeState};root.BATHost=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
