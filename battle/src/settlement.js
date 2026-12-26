/* Pure, deterministic settlement. All equipped items are separate from spare inventory. */
(function(root){'use strict';
const E=root.BATEngine||(typeof require==='function'?require('./engine.js'):null);
const R=root.BATRules||(typeof require==='function'?require('./rules.js'):null);
const clone=x=>JSON.parse(JSON.stringify(x));
const sum=(a,f)=>a.reduce((n,x)=>n+f(x),0);
const qty=n=>Number.isSafeInteger(n)&&n>=0;
const add=(bag,k,n)=>{if(n)bag[k]=(bag[k]||0)+n;};
const addBag=(bag,from)=>{for(const [k,n] of Object.entries(from||{}))add(bag,k,n);return bag};
const size=b=>sum(Object.values(b),n=>Math.max(0,n));
const eq=(a,b)=>Math.abs(a-b)<1e-6;
const clean=b=>Object.fromEntries(Object.entries(b).filter(([,v])=>v>1e-8));
const assert=(c,m)=>{if(!c)throw Error(m)};
const ranges=[[[0,5],[0,5],[0,5],[0,5]],[[5,15],[10,20],[10,20],[5,15]],[[15,25],[25,45],[20,40],[15,25]],[[20,40],[40,60],[30,50],[20,40]],[[5,15],[10,20],[10,20],[5,15]]];
function propose(snapshot,result){
 assert(result.status==='resolved-preview'&&result.battleId===snapshot.battleId&&result.revision===snapshot.revision&&result.seed===snapshot.seed,'戰果與鎖定快照不符');
 const rng=E.random((snapshot.seed^0xBA704)>>>0),winner=result.outcome==='left-win'?'left':result.outcome==='right-win'?'right':null;
 const roll=(lo,hi)=>lo+Math.floor(rng()*(hi-lo+1));
 const armies=[],seen=new Set(),inputGear={},outputGear={},consumption={},captives=[],caches=[];let cashBefore=0,cacheSeq=0;
 function cache(owner,kind,bag){if(size(bag)>0)caches.push({id:snapshot.battleId+':cache:'+(cacheSeq++),ownerId:owner,siteId:snapshot.siteId||null,kind,inventory:clean(bag),expiryRound:kind==='spoils'?null:snapshot.round+3});}
 function damageBag(a,k,n){add(a.destroyed,k,n);}
 function receive(a,k,n){if(!n)return;const cap=R.capacity(a.settledGear||a.next.transport||a.next.capacity!==undefined?a.next:{...a.next,groups:a.originalGroups}),free=Math.max(0,cap-R.cargoMass(a.next.inventory));const got=R.cargoFit(k,free,n);add(a.next.inventory,k,got);add(a.overflow,k,n-got);}
 for(const side of ['left','right'])for(const a of snapshot.sides[side].armies){
  const r=result.armies.find(x=>x.armyId===a.id);assert(r&&!seen.has(a.id)&&r.side===side&&r.ownerId===a.ownerId&&r.operatorId===a.operatorId,'軍隊結果不符');seen.add(a.id);
  const failed=!!winner&&winner!==side,overrun=failed&&r.remainingPeople===0;
  const x={armyId:a.id,ownerId:a.ownerId,operatorId:a.operatorId,reportBaseId:a.homeId,side,totals:{},groups:[],inventoryBefore:clone(a.inventory),inventoryAfter:{},consumed:{},cashBefore:a.cash,cashAfter:a.cash,supportPeople:a.supportPeople,officers:[],moraleAfter:r.remainingMorale,withdrawal:r.withdrawal,annihilationCandidate:false,lootRecipientCandidate:null,originalGroups:clone(a.groups),received:{},destroyed:{},overflow:{},fieldLoot:{},routedGear:{},woundGear:{},equippedAfter:{},equippedBefore:{},released:0,crewAdded:0,officerLosses:[],next:{...clone(a),groups:[],officers:[],inventory:clone(r.inventoryAfter),powderCarry:r.powderCarryAfter,morale:r.remainingMorale,fatigue:r.fatigueAfter??a.fatigue,wounds:clone(a.wounds||[]),prisoners:clone(a.prisoners||[]),supportPeople:a.supportPeople,withdrawRequested:false}};
  addBag(inputGear,a.inventory);cashBefore+=a.cash;
  for(const k of new Set([...Object.keys(a.inventory),...Object.keys(r.inventoryAfter)])){const before=a.inventory[k]||0,after=r.inventoryAfter[k]||0;assert(Number.isFinite(after)&&after>=0&&after<=before,'庫存消耗不符');if(before!==after){add(x.consumed,k,before-after);add(consumption,k,before-after);}}
  const gs=new Set(),defend=['siege','defense'].includes(snapshot.type)&&side!==snapshot.attacker;
  for(const g of a.groups){
   const q=r.groups.find(y=>y.groupId===g.id);assert(q&&!gs.has(g.id)&&q.unit===g.unit&&q.tier===g.tier,'兵團結果不符');gs.add(g.id);
   const crew=g.unit==='artillery'?5:1,initial=g.count*crew,loss=initial-q.remainingPeople;
   assert(q.initialPeople===initial&&qty(q.remainingPeople)&&qty(loss)&&q.unclassifiedLoss===loss,'人口守恆失敗');
   const equipment=R.equipment(g);
   // Exact original recipe; an explicit equipment manifest refers to worn/equipped stock only.
   const equipped=Object.fromEntries(Object.entries(equipment).map(([k,n])=>[k,n*g.count]));
   if(g.equipment!=null){assert(Object.keys({...equipped,...g.equipment}).every(k=>eq(equipped[k]||0,g.equipment[k]||0)),'配備清單不符兵種階級');}
   addBag(x.equippedBefore,equipped);addBag(inputGear,equipped);
   const armor=g.unit==='cavalry'?Math.max(2,g.tier):g.tier,level=g.level??a.unitLevels?.[g.unit]??0;
   const [d,h,l,c]=(failed?[[55,20,10,15],[40,25,15,20],[30,25,25,20],[20,25,35,20]]:[[50,30,20,0],[35,30,35,0],[25,30,45,0],[15,25,60,0]])[armor];
   const counts={dead:0,captured:0,heavy:0,light:0};
   for(let i=0;i<loss;i++){const v=rng()*100;if(v<d&&rng()>=(g.unit==='shield_infantry'&&level>=7?.15:0)&&!(defend&&g.unit!=='artillery'&&R.has(a,'mil_t7')&&rng()<.1))counts.dead++;else if(overrun||v>=100-c)counts.captured++;else if(v<d+h)counts.heavy++;else counts.light++;}
   let routed=q.routed||0,remaining=q.remainingPeople-routed;
   if(failed&&q.stranded){counts.captured+=remaining;remaining=0;}
   assert(qty(routed)&&qty(remaining)&&initial===remaining+routed+sum(Object.values(counts),n=>n),'人員分流不守恆');
   const report={groupId:g.id,unit:g.unit,tier:g.tier,initial,remaining,...counts,routed,escaped:q.escaped?q.remainingPeople:0,released:0,crewAdded:0,completeCrews:0,partialCrewPeople:remaining%crew,gearLost:{},gearRecovered:{},gearReplaced:{},woundedEquipment:{}};
   const rates={};
   for(const k of Object.keys(equipment)){const col=k==='horse'?3:k.includes('shield')?2:k.includes('armor')?1:0;rates[k]=ranges.map(row=>roll(...row[col])/100*(col===3&&g.unit==='cavalry'&&level>=6?.8:col===1&&g.unit==='shield_infantry'&&level>=4?.85:1));}
   // One artillery weapon per crew; distribute armour by individual, cannons separately.
   const personGear=Object.fromEntries(Object.entries(equipment).filter(([k])=>k!=='cannon').map(([k,n])=>[k,n/crew]));
   const injuryBags={light:{},heavy:{}};
   for(const [category,index] of [['light',1],['heavy',2],['dead',3],['captured',4]]){
    for(let i=0;i<counts[category];i++)for(const [k,n] of Object.entries(personGear))for(let j=0;j<n;j++){
     if(rng()<rates[k][index]){damageBag(x,k,1);add(report.gearLost,k,1);}
     else if(category==='light'||category==='heavy'){add(injuryBags[category],k,1);add(x.woundGear,k,1);}
     else if(category==='dead'&&!failed&&rng()<(winner?roll(80,100)/100:.5)){receive(x,k,1);add(report.gearRecovered,k,1);}
     else add(x.fieldLoot,k,1);
    }
   }
   for(const category of ['light','heavy'])if(counts[category]){const wound={id:snapshot.battleId+':'+g.id+':'+category,groupId:g.id,unit:g.unit,tier:g.tier,kind:category,people:counts[category],days:category==='light'?6:14,equipment:injuryBags[category]};x.next.wounds.push(wound);addBag(report.woundedEquipment,wound.equipment);}
   for(const [k,n] of Object.entries(personGear))add(x.routedGear,k,n*routed);
   let availableCannons=crew===5?Math.min(g.count,Math.ceil(remaining/5)):0;
   const routedCannons=crew===5?Math.min(g.count-availableCannons,Math.floor(routed/5)):0;
   add(x.routedGear,'cannon',routedCannons);
   if(crew===5){
    for(let i=0;i<g.count-availableCannons-routedCannons;i++)if(rng()>.1)add(x.fieldLoot,'cannon',1);else damageBag(x,'cannon',1);
    const need=(5-remaining%5)%5;
    if(need&&remaining&&x.next.supportPeople>=need&&(x.next.inventory.iron_armor||0)>=need){x.next.supportPeople-=need;if(x.next.transport){x.next.transport.porters=Math.max(0,(x.next.transport.porters||0)-need);}add(x.next.inventory,'iron_armor',-need);remaining+=need;x.crewAdded+=need;report.crewAdded=need;}
    const partial=remaining%5;if(partial){remaining-=partial;report.released+=partial;x.released+=partial;x.next.supportPeople+=partial;receive(x,'iron_armor',partial);if(availableCannons>Math.floor(remaining/5)){receive(x,'cannon',1);availableCannons--;}}
   }
   let complete=Math.floor(remaining/crew);
   for(let i=0;i<complete;i++){
    const intact={},need={};for(const [k,n] of Object.entries(equipment)){const destroyed=result.contact&&rng()<(k==='cannon'?.1:rates[k][0])?1:0;intact[k]=n-destroyed;if(destroyed){need[k]=destroyed;damageBag(x,k,destroyed);add(report.gearLost,k,destroyed);}}
    const ready=Object.entries(need).every(([k,n])=>(x.next.inventory[k]||0)>=n);
    if(ready){for(const [k,n] of Object.entries(need)){add(x.next.inventory,k,-n);add(report.gearReplaced,k,n);}addBag(x.equippedAfter,equipment);report.completeCrews++;}
    else{report.released+=crew;x.released+=crew;x.next.supportPeople+=crew;for(const [k,n] of Object.entries(intact)){receive(x,k,n);add(report.gearRecovered,k,n);}}
   }
   // No phantom weapons: final troop groups are fully equipped; unarmed people remain in own reserve pool.
   if(report.completeCrews)x.next.groups.push({...clone(g),count:report.completeCrews,position:null,equipment:undefined});
   x.groups.push(report);
   if(counts.captured)captives.push({id:snapshot.battleId+':'+g.id+':captured',originArmyId:a.id,originOwnerId:a.ownerId,people:counts.captured,kind:'soldiers'});
  }
  assert(gs.size===r.groups.length&&sum(x.groups,g=>g.initial)===r.initialPeople&&sum(x.groups,g=>g.initial-g.dead-g.heavy-g.light-g.captured-g.routed)>=0,'軍隊結果不符');
  // Officer casualties and independent morale deductions.
  const fraction=r.unclassifiedLoss/Math.max(1,r.initialPeople),table=r.remainingMorale<40?[30,40,5]:fraction>=1?[40,30,5]:fraction>=.9?[30,10,3]:fraction>=.6?[20,5,1]:fraction>=.3?[10,0,0]:[5,0,0];
  for(const original of a.officers){const o=clone(original);let status='active';const v=rng()*100;
   if(!o.injury&&!o.captured&&result.contact){R.trainOfficer(o,a,winner?(failed?.5:1.25):1,rng);if(v<table[2])status='dead';else if(failed&&(overrun||v<table[2]+table[1]))status='captured';else if(v<table[2]+table[0]+(failed?table[1]:0)){status='injured';o.injury=14;}}
   if(overrun&&status!=='dead')status='captured';
   if(status==='captured'){o.captured=true;o.status='captive';captives.push({id:snapshot.battleId+':officer:'+o.id,originArmyId:a.id,originOwnerId:a.ownerId,people:1,kind:'officer',officer:o});}
   else if(status!=='dead')x.next.officers.push(o);
   if(status!=='active'){x.officerLosses.push({id:o.id,status});x.next.morale=Math.max(0,x.next.morale-(o.id===a.leaderId?(status==='injured'?10:25):5));}
  }
  if(!x.next.officers.some(o=>o.id===a.leaderId&&!o.injury&&!o.captured)){x.next.leaderId=x.next.officers.filter(o=>!o.injury&&!o.captured).sort((p,q)=>R.martial(q)-R.martial(p)||p.id.localeCompare(q.id))[0]?.id||null;}
  x.next.deputies=(a.deputies||[]).filter(id=>id!==x.next.leaderId&&x.next.officers.some(o=>o.id===id&&!o.injury&&!o.captured));
  for(const g of x.next.groups)if(g.officerId!=null&&!x.next.officers.some(o=>o.id===g.officerId))delete g.officerId;
  if(x.next.offlineDefense)x.next.offlineDefense.groups=x.next.offlineDefense.groups.filter(p=>x.next.groups.some(g=>g.id===p.id));
  x.totals=Object.fromEntries(['initial','remaining','dead','captured','heavy','light','escaped','routed','released','crewAdded'].map(k=>[k,sum(x.groups,g=>g[k])]));
  x.annihilationCandidate=failed&&x.totals.remaining===0&&x.totals.routed===0;
  // An annihilated army cannot hold prisoners, supplies, support people or follow-up wounds.
  if(x.annihilationCandidate){
   x.lootRecipientCandidate=winner;
   const support=x.next.supportPeople+sum(x.next.wounds,w=>w.people||0);
   if(support)captives.push({id:snapshot.battleId+':'+a.id+':support',originArmyId:a.id,originOwnerId:a.ownerId,people:support,kind:'support-and-wounded'});
   x.next.supportPeople=0;x.next.wounds=[];
   if(x.next.transport){for(const k of ['cattle','horses']){const n=x.next.transport[k]||0,id=k==='horses'?'horse':'cattle';add(inputGear,id,n);add(x.fieldLoot,id,n);}x.next.transport={porters:0,cattle:0,horses:0};}
   addBag(x.fieldLoot,x.woundGear);x.woundGear={};
   addBag(x.fieldLoot,x.next.inventory);x.next.inventory={};
   for(const p of x.next.prisoners)captives.push({...p,transferredFrom:a.id});x.next.prisoners=[];
  }
  // Existing wounded equipment stays intact, but if unit no longer exists it moves to the spoils ledger.
  if(x.annihilationCandidate)for(const w of a.wounds||[]){addBag(inputGear,w.equipment);addBag(x.fieldLoot,w.equipment);}
  x.settledGear=true;x.next.inventory=clean(x.next.inventory);x.moraleAfter=x.next.morale;x.officers=clone(x.next.officers);armies.push(x);
 }
 assert(seen.size===result.armies.length,'額外軍隊結果');
 const recipients=armies.filter(a=>a.side===winner&&!a.annihilationCandidate).sort((a,b)=>a.armyId.localeCompare(b.armyId));
 const designated=recipients.find(a=>a.armyId===snapshot.lootRecipientArmyId)||recipients[0];
 for(const x of armies){
  const beneficiary=designated||x;
  for(const [k,n] of Object.entries(x.fieldLoot))if(designated){receive(beneficiary,k,n);add(beneficiary.received,k,n);}else cache(x.ownerId,'unclaimed',{[k]:n});
  // Overflow from an annihilated side belongs to the winner, regardless of carrying capacity.
  if(x.annihilationCandidate&&designated){designated.next.cash+=x.next.cash;x.next.cash=0;}
  if(size(x.routedGear)>0)cache(x.ownerId,'routed',x.routedGear);
 }
 for(const x of armies)cache(x.annihilationCandidate&&designated?designated.ownerId:x.ownerId,designated?'spoils':'recovery',x.overflow);
 if(designated)designated.next.prisoners.push(...captives);
 for(const x of armies){delete x.originalGroups;delete x.settledGear;}
 const forts=snapshot.forts.map(f=>{const q=result.forts.find(x=>x.id===f.id);assert(q&&q.before===f.hp&&Number.isFinite(q.after)&&q.after>=0&&q.after<=f.hp,'城防耐久不符');return {id:f.id,kind:f.kind,before:f.hp,after:q.after,maxHp:f.maxHp};});
 for(const x of armies){x.next.inventory=clean(x.next.inventory);x.next.status=x.annihilationCandidate?'destroyed':'returning-or-active';x.next.overCapacity=Math.max(0,R.cargoMass(x.next.inventory)-R.capacity(x.next));x.inventoryAfter=clone(x.next.inventory);x.cashAfter=x.next.cash;x.supportPeople=x.next.supportPeople;addBag(outputGear,x.next.inventory);addBag(outputGear,x.equippedAfter);addBag(outputGear,x.woundGear);addBag(outputGear,x.destroyed);}
 for(const c of caches)addBag(outputGear,c.inventory);
 addBag(outputGear,consumption);
 assert(Object.keys({...inputGear,...outputGear}).every(k=>eq(inputGear[k]||0,outputGear[k]||0)),'軍備與庫存守恆失敗');
 assert(eq(cashBefore,sum(armies,a=>a.cashAfter)),'金錢守恆失敗');
 const totalPeople=a=>sum(a.groups||[],g=>g.count*(g.unit==='artillery'?5:1))+(a.supportPeople||0)+(a.officers||[]).length+sum(a.wounds||[],w=>w.people)+sum(a.prisoners||[],p=>p.people);
 const populationBefore=sum(Object.values(snapshot.sides).flatMap(s=>s.armies),totalPeople);
 const populationAfter=sum(armies,a=>totalPeople(a.next)+a.totals.dead+a.totals.routed+a.officerLosses.filter(o=>o.status==='dead').length)+(designated?0:sum(captives,c=>c.people));
 assert(populationBefore===populationAfter,'全軍人口守恆失敗');
 const populationLedger={before:populationBefore,afterIncludingDeadAndRouted:populationAfter};

 const territory=result.territoryCandidate&&designated?{siteId:snapshot.siteId,ownerId:designated.ownerId,armyId:designated.armyId}:null;
 const report={battleId:snapshot.battleId,round:snapshot.round,type:snapshot.type,outcome:result.outcome,reason:result.reason,armies:armies.map(({next,...x})=>x),forts,caches,captives,territory,populationLedger};
 return {status:'settlement-preview',commitReady:false,battleId:snapshot.battleId,revision:snapshot.revision,armies,forts,report,caches,captives,territory,checks:{combatPopulation:true,totalPopulation:true,inventoryConsumption:true,equipmentConservation:true,cashConservation:true,fortDurability:true},archivePolicy:'返營歸檔只存軍報，不再次扣除資產'};
}
const api={propose};root.BATSettlement=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
