/* DEV-02: seeded D20 reports, explicit observation time, append-only history. */
(function(root){
'use strict';
const catalog=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const copy=x=>JSON.parse(JSON.stringify(x));
const stable=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const count=g=>g.count*(catalog.units.find(u=>u.id===g.unit)?.manpower||1);
function roll(seed,key){
 let h=(2166136261^seed)>>>0;
 for(const c of key){h=Math.imul(h^c.codePointAt(0),16777619)>>>0}
 h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);h^=h>>>16;
 return (h>>>0)%20+1;
}
function grade(n){return Math.ceil(Math.max(1,Math.min(20,n))/4)}
function band(n){const step=Math.max(10,10**Math.floor(Math.log10(Math.max(1,n)))/2);const low=Math.max(0,Math.floor(n/step)*step);return {min:low,max:low+step}}
function observe({seed,missionId,observerId,observerUnitId,targetId,round,modifiers={},target,deployment=[],history=[]}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||![missionId,observerId,targetId].every(i=>typeof i==='string'&&i.trim())||!Number.isSafeInteger(round)||round<0)throw Error('斥候任務識別、seed 或回合無效');
 const old=history.find(x=>x.missionId===missionId&&(observerUnitId?x.observerUnitId===observerUnitId:x.observerId===observerId));
 if(old){if(old.targetId!==targetId)throw Error('相同斥候任務不得改換目標');return copy(old)}
 const allowed=['ability','skill','technology','policy','opponent','terrain'];
 if(!modifiers||Object.keys(modifiers).some(k=>!allowed.includes(k)||!Number.isSafeInteger(modifiers[k])||Math.abs(modifiers[k])>100))throw Error('斥候修正需為已定義的整數項目');
 const dice=roll(seed,JSON.stringify([missionId,observerUnitId||observerId,targetId])),adjusted=Math.max(1,Math.min(20,dice+Object.values(modifiers).reduce((a,b)=>a+b,0))),level=grade(adjusted);
 const groups=target.armies.flatMap(a=>a.groups).sort(stable),types={};
 for(const g of groups)types[g.unit]=(types[g.unit]||0)+count(g);
 const total=groups.reduce((n,g)=>n+count(g),0),report={missionId,observerId,...(observerUnitId?{observerUnitId}:{}),targetId,round,dice,adjusted,level,modifiers:copy(modifiers),total:level>=3?total:band(total)};
 if(level>=2)report.types=Object.entries(types).sort().map(([unit,n])=>({unit,people:level>=3?n:band(n)}));
 if(level>=3)report.officers=target.armies.flatMap(a=>a.officers.map(o=>({id:o.id,name:o.name||o.id}))).sort(stable);
 if(level>=4){
  const positions=new Map(deployment.map(p=>[p.id,p]));
  report.groups=groups.map(g=>({id:g.id,unit:g.unit,tier:g.tier,people:count(g),equipment:g.equipment===undefined?null:copy(g.equipment),position:positions.get(g.id)?.position?copy(positions.get(g.id).position):null,...(level===5?{tactic:positions.get(g.id)?.tactic||g.tactic}: {})}));
 }
 if(level===5){report.officerDetails=target.armies.flatMap(a=>a.officers.map(o=>({id:o.id,stats:copy(o.stats||{}),skills:copy(o.skills||[]),specialty:copy(o.specialty||null)}))).sort(stable);report.morale=target.armies.map(a=>({armyId:a.id,morale:a.morale}));}
 return report;
}
function record(history,request){
 const report=observe({...request,history});
 return history.some(x=>x.missionId===report.missionId&&(report.observerUnitId?x.observerUnitId===report.observerUnitId:x.observerId===report.observerId))?copy(history):[...copy(history),report];
}
// Each field keeps its own observed round. No newer low grade erases an older higher grade.
function latest(history,observerId,targetId){
 const fields={};for(const r of history.filter(r=>r.observerId===observerId&&r.targetId===targetId).sort((a,b)=>a.round-b.round))for(const key of ['total','types','officers','groups','officerDetails','morale'])if(Object.hasOwn(r,key))fields[key]={round:r.round,level:r.level,value:copy(r[key])};
 return fields;
}
const api={roll,grade,observe,record,latest};root.BATIntel=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
