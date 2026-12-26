/* DEV-02: deterministic two-dimensional field-combat engine. No world mutation. */
(function(root){
'use strict';
const catalog=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const matrix=root.BATCombatData||(typeof require==='function'?require('./combat-data.js'):null);
const deploy=root.BATDeployment||(typeof require==='function'?require('./deployment.js'):null);
const scenario=root.BATScenario||(typeof require==='function'?require('./scenario.js'):null);
const R=root.BATRules||(typeof require==='function'?require('./rules.js'):null);
const MAX_ROUNDS=10, START_GAP=10;
const sides=['left','right'], other=s=>s==='left'?'right':'left';
const kind=id=>{const i=matrix.order.indexOf(id);return i<0?6:i};
const unit=id=>catalog.units.find(x=>x.id===id);
const sum=(xs,f)=>xs.reduce((n,x)=>n+f(x),0);
const stable=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const copy=x=>JSON.parse(JSON.stringify(x));
const round6=n=>Math.round(n*1000000)/1000000;
// uint32 state, including seed 0. Never touches Math.random().
function random(seed){let a=seed>>>0;return ()=>{a=(a+0x6D2B79F5)>>>0;let t=a;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296}}
function moraleFactor(m){return m>=110?1.25:m>=100?1.2:m>=90?1.1:m>=70?1:m>=60?.9:m>=50?.8:m>=40?.7:0}
function rangeFactor(k,d){return k===2?(d>=7?.8:d>=3?1:d===2?.5:.25):k===4?(d>=5?.75:d>=3?1:d===2?.75:.5):k===5?(d>=5?1:.75):1}
function skill(g,n){return Math.max(0,...(Array.isArray(g?.skills)?g.skills:[]).concat(g?.specialty?[g.specialty]:[]).filter(x=>n&&x&&(x.baseName===n||x.name===n)).map(x=>Number.isFinite(x.bonus)?Math.min(1,x.bonus):0))}
function martial(g){return Number.isFinite(g?.stats?.martial)?Math.max(0,Math.min(100,g.stats.martial)):0}
const active=g=>!g.pending&&g.people>0&&(g.k!==5||g.people>=5)&&g.army.morale>=40&&!g.army.withdrawal&&!g.escaped;
const usable=g=>g.k===5?Math.floor(Math.max(0,g.people-g.assignedCrew)/5)*5:Math.max(0,g.people-g.assignedCrew);
const armorTier=g=>g.unit==='militia'?g.tier:g.k===3?Math.max(2,g.tier):g.tier;
const quality=g=>g.k===5||g.unit==='militia'?1:catalog.tierPower[g.tier]||1;
function ammoUsage(g){return R.ammoUsage(g)}
function enough(g){const need=ammoUsage(g);return need>0&&(g.army.inventory.gunpowder||0)>0&&(g.army.inventory.gunpowder||0)>=Math.floor(need+g.army.powder+1e-8)}
function reach(g){return g.k===4&&!enough(g)?1:matrix.combat[g.k][2]+(g.army.behindWall?[0,0,2,0,1,2,0][g.k]:0)}
function canFire(g,d){if(g.k===5)return d>2&&enough(g);return d<=reach(g)}
function counter(k,t){return matrix.counter[k]?.[t]??(k===6&&t!==6?-20:0)}
function damage(a,b,d,dry,rng){
 const k=dry?6:a.k,t=b.k,art=k===5;
 const [atk,,,speed,aoe]=matrix.combat[k];
 const hp=100+matrix.combat[t][1]*2*R.defense(b);
 const resist=(matrix.armor[k]||matrix.armor[0])[armorTier(b)]/100;
 return Math.floor(usable(a)/a.crew)*atk*speed*(1+(aoe-1)*Math.min(1,b.people/5))*(dry?1:quality(a))*rangeFactor(k,d)*R.attack(a,b,k,!a.fired,a.army.behindWall||b.army.behindWall)*(art?1:moraleFactor(a.army.morale))*(.9+rng()*.2)*Math.max(.1,1-resist)/hp*(a.army.training||1);
}
function init(snapshot,plan){
 const armies=[], groups=[],positions=new Map(plan?Object.values(plan.sides).flat().map(p=>[p.id,p]):[]);
 for(const side of sides)for(const a of snapshot.sides[side].armies){
  const army={id:a.id,ownerId:a.ownerId,operatorId:a.operatorId,side,initialMorale:a.morale,morale:a.morale,initialInventory:copy(a.inventory),inventory:copy(a.inventory),powder:a.powderCarry||0,initialPowder:a.powderCarry||0,leader:a.officers.find(g=>g.id===a.leaderId)||(!a.leaderId?a.officers[0]:null),groups:[],initialPeople:0,offline:a.offline===true,stopLoss:a.stopLoss,departureAssets:a.departureAssets,cash:a.cash,withdrawal:a.withdrawRequested?'ordered':null,technologies:a.technologies||{},policies:a.policies||{},defending:['siege','defense'].includes(snapshot.type)&&side!==snapshot.attacker,sieging:['siege','defense'].includes(snapshot.type)&&side===snapshot.attacker,villageDefense:a.villageDefense,gearDestroyed:{},groupShock:{},fatigue:a.fatigue||0,training:a.training??a.escortBonus??1};
  if(army.leader?.injury||army.leader?.captured)army.leader=null;
  armies.push(army);
  for(const g of a.groups){
   const crew=unit(g.unit)?.manpower||1;
   const pos=positions.get(g.id);
   const p={id:g.id,unit:g.unit,k:kind(g.unit),tier:g.tier,tactic:pos?.tactic||g.tactic,crew,initial:g.count*crew,people:g.count*crew,army,side,x:pos?.x??(side==='left'?0:START_GAP),y:pos?.y??0,size:pos?.size??0,move:0,level:g.level??a.unitLevels?.[g.unit]??0,officer:a.officers.find(o=>o.id===g.officerId&&!o.injury&&!o.captured),assignedCrew:0,fired:false,arrivalRound:g.arrivalRound||1,pending:(g.arrivalRound||1)>1};
   army.groups.push(p);groups.push(p);army.initialPeople+=p.initial;
  }
 }
 return {armies:armies.sort(stable),groups:groups.sort(stable)};
}
function resolve(prepared){
 const s=prepared.snapshot, mode=prepared.mode;
 const base={schemaVersion:s.schemaVersion,engineVersion:'BAT-DEV-FIX-01',battleId:s.battleId,revision:s.revision,seed:s.seed,mode,commitReady:false};
 const pending=[];

 if(s.sides.left.kind==='npc'&&s.sides.right.kind==='player')pending.push('玩家必須位於左側');
 if(pending.length)return {...base,status:'deferred',reasons:pending};
 const plan=mode==='full-background'?deploy.plan(s):null;
 if(plan&&!plan.ok)return {...base,status:'invalid',errors:plan.errors};
 const {armies,groups}=init(s,plan),rng=random(s.seed),events=[],totals=[];
 const forts=scenario.forts(s),fortEvents=[];
 const living=side=>groups.filter(g=>g.side===side&&active(g));
 const available=side=>sum(living(side),usable);
 const count=side=>sum(groups.filter(g=>g.side===side),g=>g.people);
 // Test guard only; no gameplay limit is implied.
 if(groups.length>512||armies.some(a=>a.initialPeople>10000000)||!armies.every(a=>Number.isSafeInteger(a.initialPeople)))return {...base,status:'invalid',errors:['DEV-02 測試規模上限：512 兵團、單軍隊 1000 萬人口']};
 let contact=false,turns=0;
 for(const a of armies)if(!a.withdrawal&&a.morale<40)a.withdrawal='rout';
 const fighting=side=>available(side)||forts.some(f=>f.side===side&&f.hp>0)||groups.some(g=>g.side===side&&g.people>0&&!g.escaped&&(g.army.withdrawal||g.pending));
 const combatReady=side=>available(side)||groups.some(g=>g.side===side&&g.pending&&g.people>0&&!g.army.withdrawal);
 const equipmentFrames=[];
 for(let r=1;r<=MAX_ROUNDS&&fighting('left')&&fighting('right');r++){
  turns=r;
  for(const g of groups){g.pending=g.arrivalRound>r;g.assignedCrew=0;}
  for(const a of armies)a.behindWall=a.defending&&forts.some(f=>f.side===a.side&&['wall','gate'].includes(f.kind)&&f.hp>0);
  for(const a of armies){if(!a.withdrawal){a.withdrawal=a.morale<40?'rout':scenario.stopReason(a,s);}}
  const fortHits=[];
  const pursuit=[];
  for(const g of groups.filter(g=>g.people>0&&!g.escaped&&!g.pending&&g.army.withdrawal==='rout'&&!g.pursued)){
   const riders=groups.filter(x=>x.side!==g.side&&active(x)&&x.k===3&&R.level(x)>=9);const hits=Math.min(g.people,Math.floor(sum(riders,x=>x.people*.2*(R.level(x)>=10?1:.5))/Math.max(1,groups.filter(x=>x.side===g.side&&x.army.withdrawal==='rout'&&!x.escaped).length)));
   if(hits)pursuit.push({id:g.id,people:hits});g.pursued=true;
  }
  for(const g of groups.filter(g=>g.people>0&&!g.escaped&&!g.pending&&g.army.withdrawal)){if(mode==='npc-simulation')g.escaped=true;else scenario.withdraw(g,forts,groups,s);}
  const front={left:groups.filter(g=>g.side==='left'&&g.people>0&&!g.escaped&&!g.pending),right:groups.filter(g=>g.side==='right'&&g.people>0&&!g.escaped&&!g.pending)};
  const dist=(a,b)=>mode==='npc-simulation'?Math.max(1,START_GAP-r*2+(a.kind||b.kind?1:0)):distance(a,b);
  // Pure NPC conflict retains virtual closing distance, with no tactical map or replay.
  if(mode==='npc-simulation'){
   for(const g of groups.filter(active))g.x=g.side==='left'?Math.min(4,r):START_GAP-Math.min(5,r);
  }else{
   for(const g of groups.filter(active)){
    if(g.tactic==='hold'||g.k===5&&!enough(g))continue;
    const enemies=front[other(g.side)];
    const target=forts.filter(f=>f.side!==g.side&&f.hp>0).sort((a,b)=>dist(g,a)-dist(g,b))[0]||ordered(g,enemies,dist)[0];
    if(!target||dist(g,target)<=reach(g)&&canFire(g,dist(g,target)))continue;
    // Small deterministic steps avoid walking through the occupied square of another group.
    scenario.move(g,target,[1,1,1,2,1,.5,1][g.k],forts,groups,s,p=>dist(p,target)<=reach(g));

   }
  }
  const incoming=new Map(pursuit.map(p=>[p.id,p.people])),attacks=[],ammo=[],gearFrame=[],shocks=new Map();
  // Equipment is carried in army inventory. Staff it from combat infantry each round;
  // these crew cannot fire their ordinary attacks in the same round.
  for(const a of armies.filter(a=>a.sieging&&!a.withdrawal)){
   const barrier=forts.filter(f=>f.side!==a.side&&f.hp>0);
   for(const [type,def] of Object.entries(catalog.siegeGear)){
    const key='gear:'+type,n=Math.floor(a.inventory[key]||0);if(!n||!barrier.length)continue;
    const candidates=a.groups.filter(g=>active(g)&&[0,1,6].includes(g.k)&&usable(g)>0);
    const target=barrier.filter(f=>['ram','engineer'].includes(type)?f.kind==='gate':['ladder','tower'].includes(type)?f.kind==='wall'&&f.hp/f.maxHp<.3:true).sort((x,y)=>x.hp-y.hp||stable(x,y))[0];
    if(!target)continue;
    const range=['catapult','ballista','trebuchet'].includes(type)?8:2;
    const near=candidates.filter(g=>dist(g,target)<=range).sort((x,y)=>dist(x,target)-dist(y,target)||stable(x,y));
    const staffed=Math.min(n,Math.floor(sum(near,usable)/def[3]));if(!staffed)continue;
    let allocate=staffed*def[3];for(const g of near){const k=Math.min(usable(g),allocate);g.assignedCrew+=k;allocate-=k;if(!allocate)break;}
    const x=near[0].x,y=near[0].y,id=a.id+':'+type,hit=Math.min(target.hp,staffed*def[4]);target.hp-=hit;
    fortHits.push({from:id,to:target.id,damage:hit,hp:target.hp,kind:'siege-gear'});
    let destroyed=0;if(front[other(a.side)].some(g=>g.people>0)&&rng()<.12){a.inventory[key]--;a.gearDestroyed[key]=(a.gearDestroyed[key]||0)+1;destroyed=1;}
    if(mode==='full-background')gearFrame.push({id,armyId:a.id,side:a.side,kind:type,x,y,count:staffed,destroyed,targetId:target.id,damage:hit});
    contact=contact||hit>0;
   }
  }
  equipmentFrames.push(...gearFrame.map(g=>({...g,round:r})));
  for(const a of groups.filter(g=>active(g)&&usable(g)>0)){
   const targets=ordered(a,front[other(a.side)].filter(b=>dist(a,b)<=reach(a)&&canFire(a,dist(a,b))),dist);
   const barriers=forts.filter(f=>f.side!==a.side&&f.hp>0);
   const attackKind=a.k===4&&!enough(a)?6:a.k; // INT-02: dry gunner attacks as melee, including against walls.
   const fort=barriers.filter(f=>scenario.fortEligible({...a,k:attackKind},f)&&dist(a,f)<=reach(a)&&canFire(a,dist(a,f))).sort((x,y)=>dist(a,x)-dist(a,y))[0];
   const b=fort||targets.find(t=>!scenario.blocked(a,t,barriers));if(!b)continue;
   const d=dist(a,b);let dry=false;
   if(a.k===4||a.k===5){
    if(!enough(a)){if(a.k===5||d>1)continue;dry=true}
    else{
     const raw=ammoUsage(a)+a.army.powder,used=Math.floor(raw+1e-8);
     a.army.powder=round6(Math.max(0,raw-used));
     a.army.inventory.gunpowder=round6(a.army.inventory.gunpowder-used);
     ammo.push({armyId:a.army.id,groupId:a.id,used,carry:a.army.powder});
    }
   }
   if(fort){if(!scenario.fortEligible({...a,k:dry?6:a.k},fort))continue;const hit=Math.min(fort.hp,Math.max(0,Math.floor(usable(a)/a.crew*matrix.combat[dry?6:a.k][0]*quality(a)*[.25,.15,.05,.1,.3,2,.1][dry?6:a.k])));fort.hp-=hit;fortHits.push({from:a.id,to:fort.id,damage:hit,hp:fort.hp});contact=contact||hit>0;a.fired=true;continue;}
   const hit=damage(a,b,d,dry,rng);
   if(!a.fired&&!a.army.groupShock[a.k]&&((a.k===2&&R.level(a)>=7)||(a.k===4&&!dry&&R.level(a)>=10))){a.army.groupShock[a.k]=true;for(const e of armies.filter(e=>e.side!==a.side))shocks.set(e.id,(shocks.get(e.id)||0)+5*(a.k===4?R.scale(a,4):1));}
   a.fired=true;if(hit<=0)continue;
   contact=true;incoming.set(b.id,(incoming.get(b.id)||0)+hit);
   if(mode==='full-background')attacks.push({from:a.id,to:b.id,distance:d,expectedLoss:round6(hit),dry});
  }
  for(const f of forts.filter(f=>f.kind==='tower'&&f.hp>0&&front[f.side].some(g=>g.people>0&&!g.army.withdrawal))){const b=front[other(f.side)].filter(g=>dist(f,g)<=f.range).sort((a,b)=>dist(f,a)-dist(f,b))[0];if(b){incoming.set(b.id,(incoming.get(b.id)||0)+f.attack/100);contact=true;if(mode==='full-background')attacks.push({from:f.id,to:b.id,distance:dist(f,b),expectedLoss:round6(f.attack/100),kind:'tower'});}}
  fortEvents.push(...fortHits.map(h=>({...h,round:r})));
  const losses=[];
  for(const army of armies){
   let lost=0;
   for(const g of army.groups){
    const n=Math.min(g.people,Math.floor(incoming.get(g.id)||0));
    g.people-=n;g.size*=Math.sqrt(g.people/Math.max(1,g.people+n));lost+=n;
    if(n)losses.push({groupId:g.id,armyId:army.id,people:n,remaining:g.people});
   }
   // Army-independent morale, original general loss coefficient. No rout or flee mutation yet.
   army.morale=round6(Math.max(0,army.morale-R.moraleLoss(army,lost,groups.filter(g=>g.side!==army.side))-(shocks.get(army.id)||0)));
  }
  const summary={round:r,left:count('left'),right:count('right'),leftActive:available('left'),rightActive:available('right'),morale:armies.map(a=>({id:a.id,value:a.morale}))};
  totals.push(summary);
  if(mode==='full-background')events.push({...summary,fortHits,withdrawals:armies.filter(a=>a.withdrawal).map(a=>({id:a.id,reason:a.withdrawal})),forts:forts.map(f=>({id:f.id,hp:f.hp})),equipment:gearFrame,positions:groups.map(g=>({id:g.id,x:round6(g.x),y:round6(g.y),size:round6(g.size),people:g.people,escaped:!!g.escaped,pending:g.pending})),attacks,losses,ammo});
 }
 // Finish withdrawal at the proper edge; enemies can still pursue during the combat rounds.
 for(const a of armies){if(!a.withdrawal&&a.morale<40)a.withdrawal='rout';for(const g of a.groups)if(a.withdrawal&&g.people>0&&!g.escaped){
  if(mode==='npc-simulation')g.escaped=true;
  else for(let t=0;t<32&&!g.escaped;t++){const x=g.x,y=g.y;scenario.withdraw(g,forts,groups,s);if(x===g.x&&y===g.y&&!g.escaped)break;}
 }}
 if(events.length){const last=events[events.length-1];for(const p of last.positions){const g=groups.find(g=>g.id===p.id);p.x=round6(g.x);p.y=round6(g.y);p.escaped=!!g.escaped;}}
 const left=count('left'),right=count('right');
 let outcome='draw',reason='round-limit';
 if(!left||!right){outcome=left?'left-win':right?'right-win':'draw';reason=!left&&!right?'mutual-elimination':'elimination'}
 else if(!fighting('left')||!fighting('right')){outcome=fighting('left')?'left-win':fighting('right')?'right-win':'draw';reason=armies.some(a=>a.withdrawal)?'withdrawal-or-rout':'combat-incapable'}
 else if(!combatReady('left')||!combatReady('right')){
  const defender=other(s.attacker),standing=forts.some(f=>f.side===defender&&f.hp>0);
  if(standing&&combatReady(s.attacker)){outcome='draw';reason='fortification-holds';}
  else if(!!combatReady('left')!==!!combatReady('right')){outcome=combatReady('left')?'left-win':'right-win';reason='withdrawal-or-rout';}
 }else if(!contact)reason='no-contact';
 else{
  const lRatio=left/sum(armies.filter(a=>a.side==='left'),a=>a.initialPeople),rRatio=right/sum(armies.filter(a=>a.side==='right'),a=>a.initialPeople);
  if(!forts.some(f=>f.hp>0)&&!armies.some(a=>a.withdrawal)&&Math.abs(lRatio-rRatio)>.05)outcome=lRatio>rRatio?'left-win':'right-win';
 }
 if(forts.some(f=>f.side!==s.attacker&&['wall','gate'].includes(f.kind)&&f.hp>0)&&outcome===s.attacker+'-win'){outcome='draw';reason='fortification-holds';}
 const results=armies.map(a=>({
  armyId:a.id,ownerId:a.ownerId,operatorId:a.operatorId,side:a.side,initialPeople:a.initialPeople,remainingPeople:sum(a.groups,g=>g.people),unclassifiedLoss:a.initialPeople-sum(a.groups,g=>g.people),initialMorale:a.initialMorale,remainingMorale:Math.max(0,a.morale-(contact?5:0)),fatigueAfter:Math.min(25,a.fatigue+(contact?5:0)),withdrawal:a.withdrawal,escapedPeople:sum(a.groups.filter(g=>g.escaped),g=>g.people),routedPeople:sum(a.groups.filter(g=>g.escaped&&a.withdrawal==='rout'),g=>g.people),gearDestroyed:a.gearDestroyed,
  inventoryBefore:a.initialInventory,inventoryAfter:a.inventory,consumed:{gunpowder:round6((a.initialInventory.gunpowder||0)-(a.inventory.gunpowder||0))},powderCarryBefore:a.initialPowder,powderCarryAfter:a.powder,
  groups:a.groups.map(g=>({groupId:g.id,unit:g.unit,tier:g.tier,crew:g.crew,initialPeople:g.initial,remainingPeople:g.people,unclassifiedLoss:g.initial-g.people,completeCrews:Math.floor(g.people/g.crew),partialCrewPeople:g.people%g.crew,escaped:!!g.escaped,routed:g.escaped&&a.withdrawal==='rout'?g.people:0,stranded:!!a.withdrawal&&!g.escaped,pending:g.pending,canFight:active(g)}))
 }));
 return {...base,status:'resolved-preview',territoryCandidate:!!s.siteId&&['siege','defense'].includes(s.type)&&outcome===s.attacker+'-win'&&!forts.some(f=>['wall','gate'].includes(f.kind)&&f.hp>0),equipmentEvents:equipmentFrames,...(plan?{deployment:plan}:{}),outcome,reason,forts:forts.map(f=>({id:f.id,kind:f.kind,before:f.initialHp,after:f.hp,maxHp:f.maxHp})),fortEvents:mode==='full-background'?fortEvents:[],rounds:turns,contact,armies:results,events,roundSummaries:totals};
}
function distance(a,b){
 const hx=(a.size+(b.width??b.size))/2,hy=(a.size+(b.height??b.size))/2;
 return Math.max(1,Math.ceil(Math.hypot(Math.max(0,Math.abs(a.x-b.x)-hx),Math.max(0,Math.abs(a.y-b.y)-hy))-1e-8));
}
function ordered(a,enemies,dist){
 const priority=b=>a.tactic==='counter'?Number(counter(a.k,b.k)>0):a.tactic==='ranged'?Number([2,4,5].includes(b.k)):0;
 return enemies.slice().sort((x,y)=>priority(y)-priority(x)||dist(a,x)-dist(a,y)||stable(x,y));
}
const api={resolve,random,MAX_ROUNDS,counter,moraleFactor,distance,ordered};
root.BATEngine=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
