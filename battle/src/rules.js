/* Standalone port of V2.6.2 fight32 modifiers. Integer technology levels are snapshot data. */
(function(root){'use strict';
const C=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const M=root.BATCombatData||(typeof require==='function'?require('./combat-data.js'):null);
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const level=g=>clamp(Math.floor(g.level||0),0,10);
const has=(a,k)=>Array.isArray(a.technologies)?a.technologies.includes(k):!!a.technologies?.[k];
const policy=(a,k)=>Array.isArray(a.policies)?a.policies.includes(k):!!a.policies?.[k];
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const skill=(g,n)=>Math.max(0,...(Array.isArray(g?.skills)?g.skills:[]).concat(g?.specialty?[g.specialty]:[]).filter(x=>n&&x&&(x.baseName===n||x.name===n)).map(x=>Number.isFinite(x.bonus)?clamp(x.bonus,0,.4):0));
const martial=g=>clamp(g?.stats?.martial||0,0,100);
const staff=g=>[g.army.leader,g.officer].filter(Boolean);
const best=(g,n)=>Math.max(0,...staff(g).map(o=>skill(o,n)));
const scale=(g,k)=>{const f=g.army.initialPeople?sum(g.army.groups.filter(x=>x.k===k),x=>x.initial)/g.army.initialPeople:0;return f>=.2?1:f>=.1?.5:f>=.05?.25:0};
const techOf=(g,k)=>Math.max(0,...g.army.groups.filter(x=>x.k===k).map(level));
const armor=g=>g.unit==='militia'?g.tier:g.k===3?Math.max(2,g.tier):g.tier;
const quality=g=>g.k===5||g.unit==='militia'?1:C.tierPower[g.tier]||1;
const defending=g=>g.army.defending;
const ranged=k=>[2,4,5].includes(k);
const ammoUsage=g=>g.k===5?Math.floor((g.people-g.assignedCrew)/5)*5:Math.max(0,g.people-g.assignedCrew)*.5*(level(g)>=2?.9:1)*(level(g)>=6?.85:1);
const skillNames=['盾將','槍將','弓將','騎將','火器'];
function attack(a,b,k,first,wall){
 const l=level(a),t=b.k,dl=level(b),def=defending(a),siege=a.army.sieging;
 let counter=M.counter[k]?.[t]??(k===6&&t!==6?-20:0);
 if(counter>0&&has(a.army,'mil_t8'))counter+=10;
 let bonus=counter/100+(k===5?0:martial(a.army.leader)*.002+martial(a.officer||a.army.leader)*.003+best(a,skillNames[k])+(!def?skill(a.army.leader,'陷陣'):0));
 if(siege&&policy(a.army,'battle_ready'))bonus+=.2;
 if(siege&&has(a.army,'mil_t9'))bonus+=.15;
 let extra=1;
 if(k===0)bonus+=(l>=3?.1:0)+(l>=6&&def?.2:0);
 if(k===1)bonus+=(l>=1?.1:0)+(l>=2?.1:0)+(l>=3&&t===3?.25:0)+(l>=6&&armor(b)===3?.2:0)+(l>=7&&def?.15:0)+(l>=9&&t===0?.2:0)+(l>=10&&t===3?.2:0)+(l>=4&&t===0?.15:0);
 if(k===2){bonus+=(l>=1?.1:0)+(l>=2?.1:0)+(l>=4&&def?.2:0)+(l>=5&&armor(b)===3?.15:0)+(l>=8&&[2,4].includes(t)?.2:0)+(l>=10?.15:0);if(first)extra*=1+(l>=10?1:l>=6?.6:l>=3?.4:0);if(l>=9&&def)extra*=1.25;}
 if(k===3){bonus+=(l>=1?.1:0)+(l>=5&&[2,4].includes(t)?.25:0)+(l>=2&&t===0?.1:0);if(first&&!wall){bonus+=(l>=10?.8:l>=7?.5:l>=3?.3:0)*(1-(techOf(b,1)>=10?.6:techOf(b,1)>=8?.3:0)*scale(b,1));if(t===0&&dl>=8||t===1&&dl>=5)extra*=.75;}}
 if(k===4){bonus+=(l>=1?.1:0)+(l>=4&&armor(b)===3?.25:0)+(l>=5?.15:0)+(l>=7&&siege?.25:0)+(l>=10?.2:0)+(l>=10&&siege?.2:0);if(first)bonus+=(l>=9?.5:l>=3?.25:0);}
 if(t===0&&ranged(k)&&dl>=2)extra*=.85;
 if(ranged(k)&&techOf(b,0)>=5)extra*=1-.1*scale(b,0);
 return Math.max(0,1+bonus)*extra;
}
function defense(b){let n=b.k===5?0:martial(b.army.leader)*.002+martial(b.officer||b.army.leader)*.003+best(b,'佈陣');
 if(b.k===0)n+=(level(b)>=1?.1:0)+(level(b)>=10?.2:0);
 if(techOf(b,0)>=10)n+=.1*scale(b,0);
 if(defending(b)){n+=best(b,'固守')+(policy(b.army,'patrol_guard')?.3:0)+(has(b.army,'mil_t7')?.15:0);}
 return Math.max(0,1+n);
}
const casualtyFactor=a=>(has(a,'mil_t8')?.9:1)*(has(a,'mil_t10')?.85:1);
// Preserve the original morale scale (60) and bonuses, but losses pressure the
// remaining combat formation, not the original headcount. The log integral is
// invariant to splitting an identical casualty interval into multiple rounds.
function moraleLoss(a,lost,enemy){
 if(lost<=0)return 0;
 const shield=a.groups.find(g=>g.k===0&&level(g)>=9&&g.people>0),gun=enemy.some(g=>g.k===4&&level(g)>=8&&g.people>0);
 const after=sum(a.groups,g=>g.people),before=after+lost;
 return casualtyFactor(a)*60*Math.log(Math.max(1,before)/Math.max(1,after))*(shield?.75:1)*(1-skill(a.leader,'鼓舞'))*(gun?1.25:1);
}
function equipment(g){
 if(g.unit==='militia')return g.tier===0?{}:{[g.tier===1?'cloth_armor':'leather_armor']:1};
 const u=C.units.find(x=>x.id===g.unit);if(!u)return {};
 const e={...u.req};for(let t=2;t<=g.tier;t++){const upgrade=u['upgradeT'+t];if(!upgrade)continue;for(const k of Object.keys(upgrade.refund||{}))delete e[k];Object.assign(e,upgrade.req);}
 return e;
}
// Original carrier capacity; goods are counted by unit in V2.6.2.
function capacity(a){const t=a.transport;if(!t)return Number.isFinite(a.capacity)?Math.max(0,Math.floor(a.capacity)):Math.floor((a.groups||[]).reduce((n,g)=>n+(g.count||0)*(g.unit==='artillery'?5:1),0)*5+(a.inventory?.cattle||0)*300+(a.inventory?.horse||0)*100);
 const leader=(a.officers||[]).find(o=>o.id===a.leaderId);
 return Math.floor(((t.porters||0)*(has(a,'trade_t1')?30:20)+(t.cattle||0)*(has(a,'trade_t5')?360:300)+(t.horses||0)*(has(a,'trade_t5')?130:100))*(1+skill(leader,'馱運'))+1e-8);
}
function trainOfficer(o,a,n,rng){
 if(o.injury||o.captured||!Number.isFinite(o.stats?.martial))return;
 const v=o.stats.martial;o.xp??={};o.learning??={};o.skills??=[];
 o.xp.martial=(o.xp.martial||0)+n*(has(a,'gewu_t8')?1.15:1);
 const need=Math.ceil(4+v*v/500+Math.max(0,v-89)**2);if(v<100&&o.xp.martial>=need){o.xp.martial-=need;o.stats.martial++;}
 const pool=[...(C.specialtyPool.martial||[]),...(C.extraSpecialtyNames.martial||[]).map(name=>({name,effect:name}))];
 function spec(x,rank){const t=C.specialtyTiers[rank];return {baseName:x.name,stat:'martial',name:t.tier+'・'+x.name,tier:t.tier,effect:x.effect||x.name,detail:x.detail||x.effect||x.name,rank,xp:0,bonus:t.bonus*(['盾將','槍將','弓將','騎將','火器'].includes(x.name)?2:1)};}
 for(const x of o.skills)if(x.stat==='martial'&&Number.isInteger(x.rank)&&x.rank<3){x.xp=(x.xp||0)+n*(has(a,'gewu_t10')?1.25:1);const p=pool.find(p=>p.name===x.baseName);if(p&&x.xp>=30*(x.rank+1)**2)Object.assign(x,spec(p,x.rank+1));}
 o.learning.martial=(o.learning.martial||0)+n;const candidates=pool.filter(x=>!skill(o,x.name));if(candidates.length&&o.skills.length<5&&o.learning.martial>=30*(1+o.skills.length)**2){o.learning.martial=0;o.skills.push(spec(candidates[Math.floor(rng()*candidates.length)],0));}o.specialty=o.skills[0]||o.specialty||null;
}
const cargoWeight=k=>k.startsWith('gear:')?(C.siegeGear[k.slice(5)]?.[1]||Infinity):1;
const cargoMass=b=>Object.entries(b||{}).reduce((n,[k,q])=>n+q*cargoWeight(k),0);
const cargoFit=(k,room,q)=>{const n=Math.max(0,Math.min(q,room/cargoWeight(k)));return k.startsWith('gear:')||C.units.some(u=>[1,2,3].some(t=>Object.hasOwn(equipment({unit:u.id,tier:t}),k)))?Math.floor(n):n;};
// Single casualty classifier. Both the world bridge and isolated settlement consume these exact results.
function classifyBattle(snapshot,results,outcome,rng){
 const winner=outcome==='left-win'?'left':outcome==='right-win'?'right':null;
 for(const a of results){
  const original=snapshot.sides[a.side].armies.find(x=>x.id===a.armyId);
  const failed=!!winner&&winner!==a.side,overrun=failed&&a.remainingPeople===0;
  const defend=['siege','defense'].includes(snapshot.type)&&a.side!==snapshot.attacker;
  for(const q of a.groups){
   const g=original.groups.find(x=>x.id===q.groupId);
   const tier=g.unit==='cavalry'?Math.max(2,g.tier):g.tier,lv=g.level??original.unitLevels?.[g.unit]??0;
   const [d,h,l,c]=(failed?[[55,20,10,15],[40,25,15,20],[30,25,25,20],[20,25,35,20]]:[[50,30,20,0],[35,30,35,0],[25,30,45,0],[15,25,60,0]])[tier];
   const counts={dead:0,captured:0,heavy:0,light:0};
   for(let i=0;i<q.unclassifiedLoss;i++){const v=rng()*100;if(v<d&&rng()>=(g.unit==='shield_infantry'&&lv>=7?.15:0)&&!(defend&&g.unit!=='artillery'&&has(original,'mil_t7')&&rng()<.1))counts.dead++;else if(overrun||v>=100-c)counts.captured++;else if(v<d+h)counts.heavy++;else counts.light++;}
   q.strandedCaptured=failed&&q.stranded?q.remainingPeople-q.routed:0;
   counts.captured+=q.strandedCaptured;q.casualties=counts;
  }
 }
}
const api={classifyBattle,trainOfficer,cargoWeight,cargoMass,cargoFit,clamp,level,has,policy,skill,martial,best,scale,techOf,armor,quality,ranged,ammoUsage,attack,defense,casualtyFactor,moraleLoss,equipment,capacity};
root.BATRules=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
