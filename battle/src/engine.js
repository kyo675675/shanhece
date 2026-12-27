/* DEV-02: deterministic two-dimensional field-combat engine. No world mutation. */
(function(root){
'use strict';
const catalog=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const matrix=root.BATCombatData||(typeof require==='function'?require('./combat-data.js'):null);
const deploy=root.BATDeployment||(typeof require==='function'?require('./deployment.js'):null);
const scenario=root.BATScenario||(typeof require==='function'?require('./scenario.js'):null);
const R=root.BATRules||(typeof require==='function'?require('./rules.js'):null);
const SAFETY_ROUNDS=512, START_GAP=10; // Technical replay bound only; never awards a victory.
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
function damage(a,b,d,dry,rng,participants=usable(a)){
 const k=dry?6:a.k,t=b.k,art=k===5;
 const [atk,,,speed,aoe]=matrix.combat[k];
 const hp=100+matrix.combat[t][1]*2*R.defense(b);
 const resist=(matrix.armor[k]||matrix.armor[0])[armorTier(b)]/100;
 return Math.floor(participants/a.crew)*atk*speed*(1+(aoe-1)*Math.min(1,b.people/5))*(dry?1:quality(a))*rangeFactor(k,d)*R.attack(a,b,k,!a.fired,a.army.behindWall||b.army.behindWall)*(art?1:moraleFactor(a.army.morale))*(.9+rng()*.2)*Math.max(.1,1-resist)/hp*(a.army.training||1);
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
   const p={id:g.id,unit:g.unit,k:kind(g.unit),tier:g.tier,tactic:pos?.tactic||g.tactic,siegeOrder:g.siegeOrder||'auto',crew,initial:g.count*crew,people:g.count*crew,army,side,x:pos?.x??(side==='left'?0:START_GAP),y:pos?.y??0,size:pos?.size??0,move:0,level:g.level??a.unitLevels?.[g.unit]??0,officer:a.officers.find(o=>o.id===g.officerId&&!o.injury&&!o.captured),assignedCrew:0,fired:false,damageCarry:0,damageDealt:0,fortDamage:0,attacksMade:0,arrivalRound:g.arrivalRound||1,pending:(g.arrivalRound||1)>1};
   army.groups.push(p);groups.push(p);army.initialPeople+=p.initial;
  }
 }
 return {armies:armies.sort(stable),groups:groups.sort(stable)};
}
function resolve(prepared){
 const s=prepared.snapshot, mode=prepared.mode;
 const base={schemaVersion:s.schemaVersion,engineVersion:'BAT-FIX-10-R2',battleId:s.battleId,revision:s.revision,seed:s.seed,mode,commitReady:false};
 const pending=[];

 if(s.sides.left.kind==='npc'&&s.sides.right.kind==='player')pending.push('玩家必須位於左側');
 if(pending.length)return {...base,status:'deferred',reasons:pending};
 const plan=mode==='full-background'?deploy.plan(s):null;
 if(plan&&!plan.ok)return {...base,status:'invalid',errors:plan.errors};
 const {armies,groups}=init(s,plan),rng=random(s.seed),events=[],totals=[];
 const forts=scenario.forts(s),fortEvents=[],siegeLog=[];
 const isBattleSiege=['siege','defense'].includes(s.type);
 if(mode==='npc-simulation'&&isBattleSiege)for(const g of groups){g.x=g.side==='left'?4:16;g.y=6;}
 const walls=()=>forts.filter(f=>scenario.boundary(f));
 const openings=()=>walls().filter(scenario.open);
 const intact=()=>walls().filter(f=>!scenario.open(f));
 const byFort=id=>forts.find(f=>f.id===id);
 const outside=g=>walls().some(f=>(g.side==='left'?g.x<f.x:g.x>f.x));
 const melee=g=>[0,1,3,6].includes(g.k)||g.k===4&&!enough(g);
 const orderFort=(g,fs)=>fs.slice().sort((a,b)=>distance(g,a)-distance(g,b)||Math.abs(a.y-g.y)-Math.abs(b.y-g.y)||stable(a,b))[0];
 // Defenders occupy the closest section; each unit is assigned to only one wall/gate.
 const assignedGuards=new Set();
 for(const g of groups.filter(g=>g.army.defending&&isBattleSiege).sort((a,b)=>Number([2,4,5].includes(a.k))-Number([2,4,5].includes(b.k))||stable(a,b))){
  const ws=intact().filter(f=>f.kind==='wall'),uncovered=ws.filter(f=>!assignedGuards.has(f.id)),otherUncovered=intact().filter(f=>!assignedGuards.has(f.id)),choices=uncovered.length?uncovered:otherUncovered.length?otherUncovered:intact();
  const chosen=orderFort(g,choices);
  g.guardId=chosen?.id||null;if(chosen)assignedGuards.add(chosen.id);
 }

 for(const g of groups){g.climbId=null;g.climbStart=null;g.landed=0;g.breachChoice=null;g.wallGuard=false;}
 function ratioFor(f){const gs=groups.filter(g=>g.climbId===f.id&&active(g));return sum(gs,g=>g.people)?sum(gs,g=>g.landed)/sum(gs,g=>g.people):0;}
 function updateWall(f,round){
  const gs=groups.filter(g=>g.climbId===f.id&&active(g));f.landed=sum(gs,g=>g.landed);f.climbRatio=ratioFor(f);
  if(f.kind==='wall'&&!scenario.open(f)&&f.landed>0&&!groups.some(g=>active(g)&&g.army.defending&&g.guardId===f.id&&g.wallGuard)){
   f.controlledBy=s.attacker;siegeLog.push({round,kind:'wall-captured',section:f.id,people:f.landed});
  }
 }
 const fortFrame=()=>forts.map(scenario.sectionState);
 const initialSections=fortFrame();

 const living=side=>groups.filter(g=>g.side===side&&active(g));
 const available=side=>sum(living(side),usable);
 const count=side=>sum(groups.filter(g=>g.side===side),g=>g.people);
 // Test guard only; no gameplay limit is implied.
 if(groups.length>512||armies.some(a=>a.initialPeople>10000000)||!armies.every(a=>Number.isSafeInteger(a.initialPeople)))return {...base,status:'invalid',errors:['DEV-02 測試規模上限：512 兵團、單軍隊 1000 萬人口']};
 let contact=false,turns=0,stop=null,unchanged=0,lastState=null;
 const withdrawalLog=[];
 function retreat(a,reason,r,phase){
  if(a.withdrawal&&phase!=='initial'&&(reason!=='rout'||a.withdrawal==='rout'))return;
  a.withdrawal=reason;
  withdrawalLog.push({armyId:a.id,side:a.side,round:r,phase,reason,morale:a.morale,people:sum(a.groups,g=>g.people),initialPeople:a.initialPeople});
 }
 for(const a of armies)if(a.withdrawal)retreat(a,a.withdrawal,0,'initial');else if(a.morale<40)retreat(a,'rout',0,'initial');
 const fighting=side=>available(side)||(intact().some(f=>f.side===side)&&!openings().length)||groups.some(g=>g.side===side&&g.people>0&&!g.escaped&&(g.army.withdrawal||g.pending));
 const combatReady=side=>available(side)||groups.some(g=>g.side===side&&g.pending&&g.people>0&&!g.army.withdrawal);
 const equipmentFrames=[];
 for(let r=1;r<=SAFETY_ROUNDS&&fighting('left')&&fighting('right');r++){
  turns=r;
  for(const g of groups){g.pending=g.arrivalRound>r;g.assignedCrew=0;if(g.army.withdrawal||g.people<=0){g.landed=0;g.climbId=null;g.climbStart=null;}if(g.guardId&&scenario.open(byFort(g.guardId))){g.guardId=null;g.wallGuard=false;}if(g.climbId&&scenario.open(byFort(g.climbId))){g.climbId=null;g.climbStart=null;g.landed=0;}}

  for(const a of armies)a.behindWall=a.defending&&intact().length>0&&!openings().length;
  // Update guard assignments against actual climbing/breach activity. A defender may
  // redeploy along the inner parapet, rather than remain committed to an empty sector.
  if(isBattleSiege&&!openings().length){
   const threats=new Map();
   for(const e of groups.filter(g=>active(g)&&g.army.sieging)){
    const id=e.climbId||e.targetFortId;
    if(id&&byFort(id)&&!scenario.open(byFort(id)))threats.set(id,(threats.get(id)||0)+e.people);
   }
   const guards=groups.filter(g=>active(g)&&g.army.defending&&melee(g));
   for(const [id,n] of [...threats].sort((a,b)=>b[1]-a[1])){
    if(!scenario.boundary(byFort(id))||guards.some(g=>g.guardId===id))continue;
    const free=guards.filter(g=>!threats.has(g.guardId)).sort((a,b)=>distance(a,byFort(id))-distance(b,byFort(id))||stable(a,b))[0];
    if(free){free.guardId=id;free.wallGuard=false;}
   }
  }
  for(const a of armies){if(!a.withdrawal){const why=a.morale<40?'rout':scenario.stopReason(a,s);if(why)retreat(a,why,r,'before-combat');}}
  const fortHits=[],structureDamage=new Map();
  // Structure damage resolves simultaneously, so the last defenders can contest
  // the breach round even if the attacker's ID sorts first.
  function hitFort(f,raw,from,kind){const hit=Math.min(Math.max(0,f.hp-(structureDamage.get(f.id)||0)),Math.max(0,raw));if(!hit)return 0;const total=(structureDamage.get(f.id)||0)+hit;structureDamage.set(f.id,total);fortHits.push({from,to:f.id,damage:round6(hit),hp:round6(Math.max(0,f.hp-total)),...(kind?{kind}:{})});return hit;}

  const pursuit=[];
  for(const g of groups.filter(g=>g.people>0&&!g.escaped&&!g.pending&&g.army.withdrawal==='rout'&&!g.pursued)){
   const riders=groups.filter(x=>{
    if(x.side===g.side||!active(x)||x.k!==3||R.level(x)<9||distance(x,g)>reach(x)+scenario.movementSpeed(x.k))return false;
    // A single existing high-tier pursuit opportunity, only if cavalry can
    // physically reach the routing formation before it leaves. Probe the real
    // path without moving or cloning any army state; walls/terrain still matter.
    const reachable=p=>distance(p,g)<=reach(x)&&!scenario.blocked(p,g,forts.filter(scenario.boundary));
    if(reachable(x))return true;
    const probe={...x};scenario.move(probe,g,scenario.movementSpeed(x.k),forts,groups.filter(y=>y!==x),s,reachable);
    return reachable(probe);
   });const hits=Math.min(g.people,Math.floor(sum(riders,x=>x.people*.2*(R.level(x)>=10?1:.5))/Math.max(1,groups.filter(x=>x.side===g.side&&x.army.withdrawal==='rout'&&!x.escaped).length)));
   if(hits)pursuit.push({id:g.id,people:hits,from:riders.map(x=>x.id)});g.pursued=true;
  }
  for(const g of groups.filter(g=>g.people>0&&!g.escaped&&g.army.withdrawal)){if(g.pending||mode==='npc-simulation'&&!isBattleSiege)g.escaped=true;else scenario.withdraw(g,forts,groups,s);}
  const front={left:groups.filter(g=>g.side==='left'&&g.people>0&&!g.escaped&&!g.pending),right:groups.filter(g=>g.side==='right'&&g.people>0&&!g.escaped&&!g.pending)};
  const dist=(a,b)=>mode==='npc-simulation'&&!isBattleSiege?Math.max(1,START_GAP-r*2+(a.kind||b.kind?1:0)):distance(a,b);
  // Pure NPC conflict retains virtual closing distance, with no tactical map or replay.
  if(mode==='npc-simulation'&&!isBattleSiege){
   for(const g of groups.filter(active))g.x=g.side==='left'?Math.min(4,r):START_GAP-Math.min(5,r);
  }else{
   for(const g of groups.filter(active)){
    if((!g.guardId||openings().length)&&(g.tactic==='hold'||g.k===5&&!enough(g)))continue;
    const enemies=front[other(g.side)], barriers=forts.filter(f=>f.side!==g.side&&!scenario.open(f));
    const nearer=(a,b)=>dist(g,a)-dist(g,b)||stable(a,b);
    let target=null,limit=null;
    // Guard stays at the inner side of its assigned segment, without crossing the wall.
    const guard=byFort(g.guardId);
    if(guard&&!scenario.open(guard)&&g.army.defending&&!openings().length){
     const threat=front[other(g.side)].filter(e=>active(e)&&(e.climbId===guard.id||e.targetFortId===guard.id)).sort(nearer)[0];
     if(threat){const half=(guard.height??guard.size)/2;const y=Math.max(guard.y-half+g.size/2,Math.min(guard.y+half-g.size/2,threat.y));target={x:guard.x+(g.side==='left'?-1:1)*((guard.width??.65)/2+g.size/2+.12),y,size:0};limit=0;}
     else {target=guard;limit=1;}
    }else if(g.army.sieging&&outside(g)&&openings().length){
     // Move through the available passage; then ordinary engagement takes over.
     const gate=orderFort(g,openings());
     target={x:gate.x+(g.side==='left'?1:-1)*(g.size/2+.5),y:gate.y,size:0};limit=0;
    }else if(g.army.sieging&&outside(g)&&barriers.length){
     const gear=[0,1,6].includes(g.k)?Object.entries(catalog.siegeGear).filter(([k,def])=>(g.army.inventory['gear:'+k]||0)>0&&sum(g.army.groups.filter(h=>active(h)&&[0,1,6].includes(h.k)),usable)>=def[3]).flatMap(([k])=>barriers.filter(f=>scenario.gearTarget(k,f)).map(f=>({f,range:scenario.gearRange(k)}))):[];
     gear.sort((a,b)=>Math.max(0,dist(g,a.f)-a.range)-Math.max(0,dist(g,b.f)-b.range)||nearer(a.f,b.f));
     const k=g.k;
     if(gear.length&&!g.climbId){target=gear[0].f;g.targetFortId=target.id;limit=gear[0].range;g.breachChoice='gear';}
     else if(melee(g)){
      let chosen=byFort(g.climbId)||byFort(g.targetFortId);
      if(!chosen||scenario.open(chosen)){
       const options=barriers.filter(f=>scenario.boundary(f)&&scenario.fortEligible({...g,k},f));
       // Nearest wall segment => climb; nearest gate => break. Counter tactic prioritizes gate, other melee uses nearest.
       const want=g.siegeOrder==='gate'||g.siegeOrder==='auto'&&g.tactic==='counter'?'gate':g.siegeOrder==='wall'||g.siegeOrder==='climb'?'wall':null;
       const candidates=want?options.filter(f=>f.kind===want):options;chosen=orderFort(g,candidates.length?candidates:options);
      }
      if(chosen){g.targetFortId=chosen.id;target=chosen;g.breachChoice=chosen.kind==='wall'&&scenario.canClimb(k)&&g.siegeOrder!=='wall'&&g.siegeOrder!=='gate'&&(g.siegeOrder==='climb'||g.tactic!=='counter')?'climb':'break';limit=g.breachChoice==='climb'?1:reach(g);}
     }else if(g.k===5){target=barriers.filter(f=>scenario.fortEligible(g,f)).sort(nearer)[0];}
    }
    target=target||ordered(g,enemies,dist)[0]||barriers.filter(f=>scenario.fortEligible(g,f)).sort(nearer)[0];
    if(!target)continue;
    const inRange=p=>limit===0?Math.hypot(p.x-target.x,p.y-target.y)<.16:limit!==null?dist(p,target)<=limit:dist(p,target)<=reach(g)&&canFire(g,dist(p,target));
    if(!inRange(g)){
     if(mode==='npc-simulation'){g.x+=Math.sign(target.x-g.x)*Math.min(1,Math.abs(target.x-g.x));g.y+=Math.sign(target.y-g.y)*Math.min(1,Math.abs(target.y-g.y));}
     else scenario.move(g,target,scenario.movementSpeed(g.k),forts,groups,s,inRange);
    }
    if(guard&&target===guard&&inRange(g))g.wallGuard=true;
    if(g.breachChoice==='climb'&&target.kind==='wall'&&!scenario.open(target)&&inRange(g)){
     if(g.climbId!==target.id){g.climbId=target.id;g.climbStart=r;g.landed=0;siegeLog.push({round:r,kind:'climb-prepare',section:target.id,groupId:g.id});}
    }
   }
  }
  // Hold tactics can guard their section if already in reach.
  for(const g of groups.filter(active))if(g.guardId){const f=byFort(g.guardId);g.wallGuard=!!f&&!scenario.open(f)&&dist(g,f)<=1;}
  for(const g of groups.filter(active))if(g.climbId){const f=byFort(g.climbId);if(!f||scenario.open(f)||dist(g,f)>1){g.climbId=null;g.climbStart=null;g.landed=0;continue;}if(r>g.climbStart){const before=g.landed;g.landed=Math.min(g.people,g.landed+Math.max(1,Math.floor(g.people*.1)));if(g.landed>before){contact=true;siegeLog.push({round:r,kind:'climb',section:f.id,groupId:g.id,landed:g.landed,people:g.people,ratio:round6(g.landed/g.people)});}}}
  for(const f of walls())updateWall(f,r);
  const incoming=new Map(pursuit.map(p=>[p.id,p.people])),wallHits=new Map(),attacks=[],ammo=[],gearFrame=[],shocks=new Map();
  // Equipment is carried in army inventory. Staff it from combat infantry each round;
  // these crew cannot fire their ordinary attacks in the same round.
  for(const a of armies.filter(a=>a.sieging&&!a.withdrawal)){
   const barrier=forts.filter(f=>f.side!==a.side&&!scenario.open(f));
   for(const [type,def] of Object.entries(catalog.siegeGear)){
    const key='gear:'+type,n=Math.floor(a.inventory[key]||0);if(!n||!barrier.length)continue;
    const candidates=a.groups.filter(g=>active(g)&&[0,1,6].includes(g.k)&&!g.climbId&&outside(g)&&usable(g)>0);
    const target=barrier.filter(f=>scenario.gearTarget(type,f)).sort((x,y)=>Math.min(...candidates.map(g=>dist(g,x)))-Math.min(...candidates.map(g=>dist(g,y)))||x.hp-y.hp||stable(x,y))[0];
    if(!target)continue;
    const range=scenario.gearRange(type);
    const near=candidates.filter(g=>dist(g,target)<=range).sort((x,y)=>dist(x,target)-dist(y,target)||stable(x,y));
    const staffed=Math.min(n,Math.floor(sum(near,usable)/def[3]));if(!staffed)continue;
    let allocate=staffed*def[3];for(const g of near){const k=Math.min(usable(g),allocate);g.assignedCrew+=k;allocate-=k;if(!allocate)break;}
    const x=near[0].x,y=near[0].y,id=a.id+':'+type,hit=hitFort(target,staffed*def[4],id,'siege-gear');
    let destroyed=0;if(front[other(a.side)].some(g=>g.people>0)&&rng()<.12){a.inventory[key]--;a.gearDestroyed[key]=(a.gearDestroyed[key]||0)+1;destroyed=1;}
    if(mode==='full-background')gearFrame.push({id,armyId:a.id,side:a.side,kind:type,x,y,count:staffed,destroyed,targetId:target.id,damage:hit});
    contact=contact||hit>0;
   }
  }
  equipmentFrames.push(...gearFrame.map(g=>({...g,round:r})));
  for(const a of groups.filter(g=>active(g)&&usable(g)>0)){
   const barriers=forts.filter(f=>f.side!==a.side&&!scenario.open(f));
   const attackKind=a.k===4&&!enough(a)?6:a.k,climbing=byFort(a.climbId),guard=byFort(a.guardId);
   let wallFight=null,wallAction=null,b=null,fort=null,d=0,participants=usable(a),factor=1;
   if(climbing&&!scenario.open(climbing)&&a.landed>0){
    b=ordered(a,front[other(a.side)].filter(t=>active(t)&&t.guardId===climbing.id&&t.wallGuard),dist)[0];
    if(b){wallFight=climbing;d=1;participants=Math.min(participants,a.landed);factor=scenario.siegeMultiplier(climbing,a.landed/Math.max(1,a.people),true);}
    if(!b)continue; // already climbing; cannot also hit structures with this formation
   }else if(guard&&!scenario.open(guard)&&a.wallGuard&&melee(a)){
    b=ordered(a,front[other(a.side)].filter(t=>active(t)&&t.climbId===guard.id&&t.landed>0),dist)[0];
    if(b){wallFight=guard;d=1;factor=scenario.siegeMultiplier(guard,b.landed/Math.max(1,b.people),false);}
    else {
     // A guarded section can contest enemy personnel physically attacking it.
     // Only a frontage rank fights down from the parapet/gate, not the full army;
     // no free attack on distant units and no ordinary melee through walls.
     b=ordered(a,front[other(a.side)].filter(t=>active(t)&&t.targetFortId===guard.id&&!t.climbId&&['break','gear'].includes(t.breachChoice)&&dist(t,guard)<=reach(t)&&dist(a,t)<=reach(a)+1),dist)[0];
     if(b){wallFight=guard;wallAction='assault-repulse';d=1;participants=Math.min(participants,Math.ceil(Math.sqrt(participants)));factor=scenario.siegeMultiplier(guard,0,false);}
    }
   }
   if(!b){
    const targets=ordered(a,front[other(a.side)].filter(t=>dist(a,t)<=reach(a)&&canFire(a,dist(a,t))),dist);
    // Ranged formations may shoot exposed defenders on the parapet; not through the wall at sheltered troops.
    const exposed=t=>!melee(a)&&t.wallGuard&&t.guardId&&dist(a,t)<=reach(a);
    const ownWall=forts.filter(f=>f.side===a.side&&scenario.boundary(f)&&!scenario.open(f));
    const normal=targets.find(t=>(!scenario.blocked(a,t,barriers)||exposed(t))&&(!melee(a)||!scenario.blocked(a,t,ownWall)));
    const preferred=byFort(a.targetFortId);
    if(a.army.sieging&&outside(a)&&!openings().length&&a.breachChoice!=='climb'){
     fort=(preferred&&!scenario.open(preferred)&&scenario.fortEligible(a,preferred)&&dist(a,preferred)<=reach(a)&&canFire(a,dist(a,preferred)))?preferred:barriers.filter(f=>scenario.fortEligible(a,f)&&dist(a,f)<=reach(a)&&canFire(a,dist(a,f))).sort((x,y)=>dist(a,x)-dist(a,y))[0];
    }
    if(a.breachChoice==='climb'&&climbing&&!scenario.open(climbing)&&melee(a))continue;
    b=fort||normal;if(!b)continue;d=dist(a,b);
   }
   let dry=false;
   if(a.k===4||a.k===5){
    if(!enough(a)){if(a.k===5||d>1)continue;dry=true}
    else{
     const raw=ammoUsage(a)+a.army.powder,used=Math.floor(raw+1e-8);
     a.army.powder=round6(Math.max(0,raw-used));
     a.army.inventory.gunpowder=round6(a.army.inventory.gunpowder-used);
     ammo.push({armyId:a.army.id,groupId:a.id,used,carry:a.army.powder});
    }
   }
   if(fort){if(!scenario.fortEligible(a,fort))continue;const hit=hitFort(fort,usable(a)/a.crew*matrix.combat[dry?6:a.k][0]*quality(a)*scenario.fortMultiplier(a.k,fort),a.id);contact=contact||hit>0;a.fired=true;continue;}
   const damageValue=damage(a,b,d,dry,rng,participants)*factor;
   const effective=Math.min(damageValue,Math.max(0,b.people-(incoming.get(b.id)||0)));
   const hit=wallFight&&b.climbId===wallFight.id?Math.min(effective,Math.max(0,b.landed-(wallHits.get(b.id)||0))):effective;
   if(wallFight&&b.climbId===wallFight.id)wallHits.set(b.id,(wallHits.get(b.id)||0)+hit);
   if(!a.fired&&!a.army.groupShock[a.k]&&((a.k===2&&R.level(a)>=7)||(a.k===4&&!dry&&R.level(a)>=10))){a.army.groupShock[a.k]=true;for(const e of armies.filter(e=>e.side!==a.side))shocks.set(e.id,(shocks.get(e.id)||0)+5*(a.k===4?R.scale(a,4):1));}
   a.fired=true;if(hit<=0)continue;
   contact=true;a.attacksMade++;a.damageDealt+=hit;incoming.set(b.id,(incoming.get(b.id)||0)+hit);
   if(mode==='full-background')attacks.push({from:a.id,to:b.id,distance:d,expectedLoss:round6(hit),dry,...(wallFight?{wallSection:wallFight.id,modifier:round6(factor),participants,...(wallAction?{wallAction}:{})}: {})});
  }
  for(const f of forts.filter(f=>f.kind==='tower'&&f.hp>0&&front[f.side].some(g=>g.people>0&&!g.army.withdrawal))){const b=front[other(f.side)].filter(g=>dist(f,g)<=f.range).sort((a,b)=>dist(f,a)-dist(f,b))[0];if(b){incoming.set(b.id,(incoming.get(b.id)||0)+f.attack/100);contact=true;if(mode==='full-background')attacks.push({from:f.id,to:b.id,distance:dist(f,b),expectedLoss:round6(f.attack/100),kind:'tower'});}}
  for(const [id,hit] of structureDamage){const f=byFort(id);f.hp=round6(Math.max(0,f.hp-hit));}
  for(const h of fortHits){const group=groups.find(g=>g.id===h.from);if(group){group.fortDamage+=h.damage;group.attacksMade++;}}
  fortEvents.push(...fortHits.map(h=>({...h,round:r})));
  const losses=[],armyLosses=new Map();
  for(const army of armies){
   let lost=0;
   for(const g of army.groups){
    const accumulated=(incoming.get(g.id)||0)+g.damageCarry;
    const n=Math.min(g.people,Math.floor(accumulated+1e-9));
    g.damageCarry=g.people>n?Math.max(0,accumulated-n):0;
    if(g.landed){const direct=Math.min(n,Math.floor(wallHits.get(g.id)||0)),otherLoss=n-direct;g.landed=Math.max(0,Math.min(g.people-n,g.landed-direct-Math.floor(otherLoss*Math.max(0,g.landed-direct)/Math.max(1,g.people-direct))));}
    g.people-=n;g.size*=Math.sqrt(g.people/Math.max(1,g.people+n));lost+=n;
    if(n)losses.push({groupId:g.id,armyId:army.id,people:n,remaining:g.people});
   }
   armyLosses.set(army.id,lost);
  }
  for(const army of armies){
   army.morale=round6(Math.max(0,army.morale-R.moraleLoss(army,armyLosses.get(army.id),groups.filter(g=>g.side!==army.side))-(shocks.get(army.id)||0)));
   // Check the actual just-resolved casualties and resources immediately, even
   // when this was the final contact round. Collapse overrides a planned retreat.
   if(army.morale<40&&army.withdrawal!=='rout')retreat(army,'rout',r,'after-combat');
   else if(!army.withdrawal){const why=scenario.stopReason(army,s);if(why)retreat(army,why,r,'after-combat');}
  }
  for(const f of walls()){updateWall(f,r);if(f.hp<=0&&!f.breachLogged){f.breachLogged=true;siegeLog.push({round:r,kind:'breach',section:f.id});}}
  const summary={round:r,sections:fortFrame(),pursuit:pursuit.map(p=>({...p})),wallCombat:attacks.filter(x=>x.wallSection).map(({from,to,wallSection,modifier,participants,expectedLoss,wallAction})=>({from,to,wallSection,modifier,participants,expectedLoss,...(wallAction?{wallAction}:{})})),left:count('left'),right:count('right'),leftActive:available('left'),rightActive:available('right'),morale:armies.map(a=>({id:a.id,value:a.morale}))};
  totals.push(summary);
  if(mode==='full-background')events.push({...summary,fortHits,withdrawals:armies.filter(a=>a.withdrawal).map(a=>({id:a.id,reason:a.withdrawal})),forts:fortFrame(),equipment:gearFrame,positions:groups.map(g=>({id:g.id,x:round6(g.x),y:round6(g.y),size:round6(g.size),people:g.people,escaped:!!g.escaped,pending:g.pending,climbId:g.climbId,landed:g.landed,climbRatio:g.people?g.landed/g.people:0,wallGuard:g.wallGuard,guardId:g.guardId})),attacks,losses,ammo});
  // Only stop for a measurable deadlock, never merely because ten rounds elapsed.
  // NPC virtual contact must have closed, and scheduled reinforcements must arrive first.
  const signature=JSON.stringify([groups.map(g=>[g.id,round6(g.x),round6(g.y),g.people,g.escaped,g.pending,g.fired,g.climbId,g.climbStart,g.landed,g.guardId,g.wallGuard,round6(g.damageCarry)]),armies.map(a=>[a.morale,a.withdrawal,a.inventory,a.powder]),forts.map(f=>[f.hp,f.controlledBy,f.landed])]);
  unchanged=signature===lastState?unchanged+1:0;lastState=signature;
  if(fighting('left')&&fighting('right')&&unchanged>=3&&!groups.some(g=>g.pending&&g.people>0)&&(mode!=='npc-simulation'||r>=5)){
   stop=intact().length&&!openings().length?'fortification-holds':'stalemate';break;
  }
 }
 if(!stop&&turns===SAFETY_ROUNDS&&fighting('left')&&fighting('right'))stop='safety-stop';
 // Finish withdrawal at the proper edge; enemies can still pursue during the combat rounds.
 for(const a of armies){if(!a.withdrawal&&a.morale<40)retreat(a,'rout',turns,'after-combat');for(const g of a.groups)if(a.withdrawal&&g.people>0&&!g.escaped){
  if(g.pending||mode==='npc-simulation'&&!isBattleSiege)g.escaped=true;
  else for(let t=0;t<32&&!g.escaped;t++){const x=g.x,y=g.y;scenario.withdraw(g,forts,groups,s);if(x===g.x&&y===g.y&&!g.escaped)break;}
 }}
 if(events.length){const last=events[events.length-1];for(const p of last.positions){const g=groups.find(g=>g.id===p.id);p.x=round6(g.x);p.y=round6(g.y);p.escaped=!!g.escaped;}}
 const left=count('left'),right=count('right');
 let outcome='draw',reason=stop||'stalemate';
 const defender=other(s.attacker),barrier=intact().length>0&&!openings().length;
 const ready={left:!!combatReady('left'),right:!!combatReady('right')};
 if(!ready[s.attacker]&&barrier){outcome=defender+'-win';reason=armies.some(a=>a.withdrawal)?'withdrawal-or-rout':'combat-incapable';}
 else if(ready.left!==ready.right){
  const winner=ready.left?'left':'right';
  if(winner===s.attacker&&barrier){reason='fortification-holds';}
  else{outcome=winner+'-win';reason=armies.some(a=>a.withdrawal)?'withdrawal-or-rout':!left||!right?'elimination':'combat-incapable';}
 }else if(!ready.left&&!ready.right){reason=!left&&!right?'mutual-elimination':'mutual-combat-incapable';}
 else if(barrier&&stop!=='safety-stop')reason='fortification-holds';
 else if(!contact&&!stop)reason='no-contact';
 // Morale below 40 means the army abandons combat, not that all survivors
 // instantly desert. Split escaped personnel using morale deficit; round once
 // per army, distribute the integer remainder by largest fractional share.
 for(const a of armies){
  const fraction=a.withdrawal==='rout'?Math.max(0,Math.min(1,(40-a.morale)/40)):0;
  const escaped=a.groups.filter(g=>g.escaped&&g.people>0),total=sum(escaped,g=>g.people),shares=escaped.map(g=>({g,raw:g.people*fraction}));
  for(const g of a.groups)g.routed=0;
  for(const x of shares)x.g.routed=Math.floor(x.raw);
  let extra=Math.round(total*fraction)-sum(shares,x=>x.g.routed);
  for(const x of shares.sort((x,y)=>(y.raw-Math.floor(y.raw))-(x.raw-Math.floor(x.raw))||stable(x.g,y.g)))if(extra-->0)x.g.routed++;
 }
 const results=armies.map(a=>({
  armyId:a.id,ownerId:a.ownerId,operatorId:a.operatorId,side:a.side,initialPeople:a.initialPeople,remainingPeople:sum(a.groups,g=>g.people),unclassifiedLoss:a.initialPeople-sum(a.groups,g=>g.people),initialMorale:a.initialMorale,remainingMorale:Math.max(0,a.morale-(contact?5:0)),fatigueAfter:Math.min(25,a.fatigue+(contact?5:0)),withdrawal:a.withdrawal,escapedPeople:sum(a.groups.filter(g=>g.escaped),g=>g.people),routedPeople:sum(a.groups,g=>g.routed),gearDestroyed:a.gearDestroyed,
  inventoryBefore:a.initialInventory,inventoryAfter:a.inventory,consumed:{gunpowder:round6((a.initialInventory.gunpowder||0)-(a.inventory.gunpowder||0))},powderCarryBefore:a.initialPowder,powderCarryAfter:a.powder,
  groups:a.groups.map(g=>({groupId:g.id,unit:g.unit,tier:g.tier,crew:g.crew,initialPeople:g.initial,remainingPeople:g.people,unclassifiedLoss:g.initial-g.people,damageDealt:round6(g.damageDealt),fortDamage:round6(g.fortDamage),attacksMade:g.attacksMade,completeCrews:Math.floor(g.people/g.crew),partialCrewPeople:g.people%g.crew,escaped:!!g.escaped,routed:g.routed,stranded:!!a.withdrawal&&!g.escaped,pending:g.pending,climbId:g.climbId,landed:g.landed,climbRatio:g.people?g.landed/g.people:0,wallGuard:g.wallGuard,guardId:g.guardId,canFight:active(g)}))
 }));
 R.classifyBattle(s,results,outcome,random((s.seed^0xBA704)>>>0));
 return {...base,status:'resolved-preview',withdrawalLog,stop,siegeLog,initialSections,sections:fortFrame(),territoryCandidate:!!s.siteId&&['siege','defense'].includes(s.type)&&outcome===s.attacker+'-win'&&!barrier,equipmentEvents:equipmentFrames,...(plan?{deployment:plan}:{}),outcome,reason,forts:s.forts.map(f=>({id:f.id,kind:f.kind,before:f.hp,after:round6(sum(forts.filter(x=>x.parentId===f.id),x=>x.hp)),maxHp:f.maxHp})),fortEvents:mode==='full-background'?fortEvents:[],rounds:turns,contact,armies:results,events,roundSummaries:totals};
}
function distance(a,b){
 const hx=(a.size+(b.width??b.size))/2,hy=(a.size+(b.height??b.size))/2;
 return Math.max(1,Math.ceil(Math.hypot(Math.max(0,Math.abs(a.x-b.x)-hx),Math.max(0,Math.abs(a.y-b.y)-hy))-1e-8));
}
function ordered(a,enemies,dist){
 const priority=b=>a.tactic==='counter'?Number(counter(a.k,b.k)>0):a.tactic==='ranged'?Number([2,4,5].includes(b.k)):0;
 return enemies.slice().sort((x,y)=>priority(y)-priority(x)||dist(a,x)-dist(a,y)||stable(x,y));
}
const api={resolve,random,SAFETY_ROUNDS,counter,moraleFactor,distance,ordered};
root.BATEngine=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
