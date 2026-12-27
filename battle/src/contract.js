/* DEV-02: validate and isolate snapshots, dispatch to pure engine. */
(function(root){
'use strict';
const data=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const schemaVersion='BAT/1';
const tactics=['advance','hold','counter','ranged'];
const types=['field','ambush','siege','defense'];
const units=Object.fromEntries(data.units.map(u=>[u.id,u]));
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const qty=x=>Number.isSafeInteger(x)&&x>=0;
const id=x=>typeof x==='string'&&x.trim().length>0;
const clone=x=>JSON.parse(JSON.stringify(x));
function validateArmyInto(a,p,{add,keys,groups,officers,allowEmpty=false,sideKind,commanderId}){
   if(!plain(a)){add(p,'格式錯誤');return}
   if(!id(a.id)||keys.has(a.id))add(p+'.id','軍隊識別缺失或重複');keys.add(a.id);
   for(const k of ['ownerId','operatorId','homeId','baseId'])if(!id(a[k]))add(p+'.'+k,'缺少識別');
   if(sideKind==='player'&&a.operatorId!==commanderId)add(p+'.operatorId','未授權由本場統領操作');
   if(!Number.isFinite(a.morale)||a.morale<0||a.morale>120)add(p+'.morale','士氣無效');
   if(a.powderCarry!==undefined&&(!Number.isFinite(a.powderCarry)||a.powderCarry<0||a.powderCarry>=1))add(p+'.powderCarry','須為 0 至小於 1');
   if(!qty(a.cash))add(p+'.cash','現金無效');
   if(!plain(a.inventory)||Object.values(a.inventory).some(v=>!Number.isFinite(v)||v<0)||Object.entries(a.inventory||{}).some(([k,v])=>k.startsWith('gear:')&&(!Object.hasOwn(data.siegeGear,k.slice(5))||!qty(v))))add(p+'.inventory','庫存不得為負或非數值');
   if(plain(a.inventory)&&a.inventory.gunpowder!==undefined&&!qty(a.inventory.gunpowder))add(p+'.inventory.gunpowder','火藥須為非負整數，零數另存 powderCarry');
   if(a.transport!==undefined&&(!plain(a.transport)||['porters','cattle','horses'].some(k=>!qty(a.transport[k]??0))||(a.transport.porters||0)>a.supportPeople))add(p+'.transport','運輸人力須包含於隊伍非戰鬥人口');
   if(a.capacity!==undefined&&!qty(a.capacity))add(p+'.capacity','載重無效');
   if(a.unitLevels!==undefined&&(!plain(a.unitLevels)||Object.entries(a.unitLevels).some(([k,v])=>!(Object.hasOwn(units,k)||k==='militia')||!qty(v)||v>10)))add(p+'.unitLevels','兵種科技等級須為已知兵種及0～10整數');
   if(a.fatigue!==undefined&&(!Number.isFinite(a.fatigue)||a.fatigue<0||a.fatigue>25))add(p+'.fatigue','疲勞無效');
   if(a.stopLoss!==undefined&&(!plain(a.stopLoss)||Object.entries(a.stopLoss).some(([k,v])=>!['lossFraction','minFood','minGunpowder','minMorale','minCash','maxLossFraction'].includes(k)||!Number.isFinite(v)||v<0||(['lossFraction','maxLossFraction'].includes(k)&&v>1))))add(p+'.stopLoss','停損無效');
   if(a.wounds!==undefined&&(!Array.isArray(a.wounds)||a.wounds.some(w=>!plain(w)||!qty(w.people)||w.equipment&&(!plain(w.equipment)||Object.values(w.equipment).some(q=>!qty(q))))))add(p+'.wounds','傷員無效');
   if(a.prisoners!==undefined&&(!Array.isArray(a.prisoners)||a.prisoners.some(w=>!plain(w)||!qty(w.people))))add(p+'.prisoners','俘虜無效');
   if(!qty(a.supportPeople))add(p+'.supportPeople','非戰鬥人口無效');
   if(!Array.isArray(a.officers))add(p+'.officers','須提供將領陣列');
   else for(const g of a.officers){if(!plain(g)||!id(g.id)||officers.has(g.id))add(p+'.officers','將領識別缺失或重複');else {officers.add(g.id);if(g.stats!==undefined&&(!plain(g.stats)||Object.values(g.stats).some(v=>!Number.isFinite(v))))add(p+'.officers.stats','將領數值無效');if(g.skills!==undefined&&(!Array.isArray(g.skills)||g.skills.some(k=>!plain(k))))add(p+'.officers.skills','將領專長無效');}}
   if(a.leaderId!=null&&(!Array.isArray(a.officers)||!a.officers.some(g=>g?.id===a.leaderId)))add(p+'.leaderId','將領必須隸屬於該軍隊');
   if(!Array.isArray(a.groups)||(!allowEmpty&&!a.groups.length)){add(p+'.groups','缺少兵團');return}
   for(const g of a.groups){
    if(!plain(g)){add(p+'.groups','格式錯誤');continue}
    if(!id(g.id)||groups.has(g.id))add(p+'.groups.id','兵團識別缺失或重複');groups.add(g.id);
    const u=Object.hasOwn(units,g.unit)?units[g.unit]:null;
    // militia is special in V2.6.2, not in UNIT_TYPES. Carry separately, never invent stats.
    if(!u&&g.unit!=='militia')add(p+'.groups.unit','未知兵種');
    if(!(g.unit==='militia'?[0,1,2]:[1,2,3]).includes(g.tier)||(u?.fixedTier&&g.tier!==u.fixedTier))add(p+'.groups.tier','階級不合法');
    if(!qty(g.count)||g.count===0||!Number.isSafeInteger(g.count*(u?.manpower||1)))add(p+'.groups.count','編制數須為正整數');
    if(g.level!==undefined&&(!qty(g.level)||g.level>10))add(p+'.groups.level','科技等級須為0～10');
    if(g.arrivalRound!==undefined&&(!qty(g.arrivalRound)||g.arrivalRound<1||g.arrivalRound>10))add(p+'.groups.arrivalRound','預備波次須為1～10回合');
    if(g.equipment!==undefined&&g.equipment!==null&&(!plain(g.equipment)||Object.values(g.equipment).some(n=>!qty(n))))add(p+'.groups.equipment','裝備清冊無效');
    if(g.officerId!=null&&(!Array.isArray(a.officers)||!a.officers.some(o=>o?.id===g.officerId)))add(p+'.groups.officerId','將領非本軍隊');
    if(g.siegeOrder!==undefined&&!['auto','climb','gate','wall'].includes(g.siegeOrder))add(p+'.groups.siegeOrder','未知攻城方式');
    if(!tactics.includes(g.tactic))add(p+'.groups.tactic','未知戰術');
    if(g.position!==null&&(!plain(g.position)||!Number.isFinite(g.position.x)||!Number.isFinite(g.position.y)||g.position.x<0||g.position.x>1||g.position.y<0||g.position.y>1))add(p+'.groups.position','座標須為 0～1 或 null');
   }
}
function validateArmy(a,{allowEmpty=false}={}){
 const errors=[];validateArmyInto(a,'army',{add:(p,m)=>errors.push(p+': '+m),keys:new Set(),groups:new Set(),officers:new Set(),allowEmpty});return {ok:!errors.length,errors};
}
function validate(input){
 const errors=[], add=(p,m)=>errors.push(p+': '+m);
 const keys=new Set(), groups=new Set(), officers=new Set();
 if(!plain(input))return {ok:false,errors:['必須提供物件']};
 if(input.schemaVersion!==schemaVersion)add('schemaVersion','版本不符');
 if(!id(input.battleId))add('battleId','缺少唯一識別');
 if(!id(input.revision))add('revision','缺少主機快照版本');
 if(!qty(input.seed)||input.seed>4294967295)add('seed','需為 32 位非負整數');
 if(!types.includes(input.type))add('type','戰場類型無效');
 if(!qty(input.round))add('round','回合不合法');
 if(!['left','right'].includes(input.attacker))add('attacker','需指定攻方');
 if(!plain(input.sides))add('sides','缺少雙方');
 for(const side of ['left','right']){
  const s=input.sides?.[side];
  if(!plain(s)){add(side,'缺少資料');continue}
  if(!['player','npc'].includes(s.kind))add(side+'.kind','陣營無效');
  if(s.kind==='player'&&!id(s.commanderId))add(side+'.commanderId','缺少戰場指揮者');
  if(s.deploymentMode!==undefined&&!['auto','manual','last'].includes(s.deploymentMode))add(side+'.deploymentMode','部署方式無效');
  if(s.previousDeployment!==undefined&&!Array.isArray(s.previousDeployment))add(side+'.previousDeployment','上次部署需為陣列');
  if(!qty(s.intel)||s.intel>5)add(side+'.intel','情報階級須為 0～5');
  if(!Array.isArray(s.armies)||!s.armies.length){add(side+'.armies','須有參戰單位');continue}
  for(const [i,a] of s.armies.entries()){
   const p=side+'.armies['+i+']';
   validateArmyInto(a,p,{add,keys,groups,officers,allowEmpty:side!==input.attacker&&['siege','defense'].includes(input.type)&&Array.isArray(input.forts)&&input.forts.some(f=>f.hp>0),sideKind:s.kind,commanderId:s.commanderId});
  }
 }
 if(['siege','defense'].includes(input.type)&&(!Array.isArray(input.forts)||!input.forts.length))add('forts','需要城防資料');
 if(!Array.isArray(input.forts))add('forts','須為陣列');
 else {const seen=new Set();for(const f of input.forts){
  if(!plain(f)||!id(f.id)||seen.has(f.id)||!['wall','gate','tower'].includes(f.kind)||!Number.isFinite(f.maxHp)||f.maxHp<=0||!Number.isFinite(f.hp)||f.hp<0||f.hp>f.maxHp)add('forts','城防識別或耐久無效');
  else {seen.add(f.id);if(f.sectionHp!==undefined&&(!Array.isArray(f.sectionHp)||![2,3].includes(f.sectionHp.length)||f.sectionHp.some(n=>!Number.isFinite(n)||n<0)))add('forts','城牆區段耐久無效');}
 }}
 if(Array.isArray(input.forts)&&input.forts.some(f=>f&&(f.x!==undefined&&(!Number.isFinite(f.x)||f.x<0||f.x>20)||f.y!==undefined&&(!Number.isFinite(f.y)||f.y<0||f.y>12)||f.size!==undefined&&(!Number.isFinite(f.size)||f.size<=0||f.size>12)||f.attack!==undefined&&(!Number.isFinite(f.attack)||f.attack<0)||f.range!==undefined&&(!Number.isFinite(f.range)||f.range<0))))add('forts','城防幾何或攻擊參數無效');
 if(input.terrain!==undefined&&(!Array.isArray(input.terrain)||input.terrain.some(t=>!plain(t)||!['plain','road','bridge','forest','mountain','river'].includes(t.kind)||!['x','y','width','height'].every(k=>Number.isFinite(t[k])&&t[k]>=0)||!t.width||!t.height||t.x+t.width>20||t.y+t.height>12)))add('terrain','地形區域無效');
 return {ok:!errors.length,errors};
}
function prepare(input){
 const v=validate(input);if(!v.ok)return {status:'invalid',errors:v.errors};
 const snapshot=clone(input);
 const sides={};
 for(const side of ['left','right']){
  sides[side]=snapshot.sides[side].armies.map(a=>({
    id:a.id, combatPeople:a.groups.reduce((n,g)=>n+g.count*(units[g.unit]?.manpower||1),0),
    supportPeople:a.supportPeople,officers:a.officers.length,groups:a.groups.length
  }));
 }
 const mode=!snapshot.playerAssetInvolved&&['left','right'].every(side=>snapshot.sides[side].kind==='npc'&&snapshot.sides[side].armies.every(a=>!a.playerOwned))?'npc-simulation':'full-background';
 return {status:'prepared',snapshot,mode,sides};
}
function resolve(input){
 const p=prepare(input);
 const engine=root.BATEngine||(typeof require==='function'?require('./engine.js'):null);
 return p.status==='invalid'?p:engine.resolve(p);
}
const api={schemaVersion,tactics,types,validate,validateArmy,prepare,resolve};
root.BATContract=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
