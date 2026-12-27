/* R5: local competition policy, no official state writes except legal UI drafts.
   All profiles use the same public action functions and fixed 3000-turn ceiling. */
const SIM_LIMIT=3000;
const SIM_PROFILES=[
 {id:'adaptive',name:'自適應',mil:0.78,trade:0.85,growth:0.85,aggression:1.5,invest:0.80,reserve:0.14},
 {id:'military',name:'軍事型',mil:0.95,trade:0.45,growth:0.70,aggression:1.2,invest:0.35,reserve:0.18},
 {id:'merchant',name:'商業型',mil:0.25,trade:1.00,growth:0.85,aggression:2.0,invest:0.90,reserve:0.12},
 {id:'economic',name:'內政型',mil:0.45,trade:0.70,growth:1.00,aggression:1.8,invest:0.60,reserve:0.25},
 {id:'balanced',name:'均衡型',mil:0.65,trade:0.70,growth:0.80,aggression:1.6,invest:0.65,reserve:0.20},
 {id:'rush',name:'激進型',mil:1.00,trade:0.60,growth:0.55,aggression:1.0,invest:0.85,reserve:0.10}
];
const simFloor=n=>Math.max(0,Math.floor(Number(n)||0));
const simSum=(xs,fn=x=>x)=>xs.reduce((n,x)=>n+(Number(fn(x))||0),0);
let simCtx=null;
function simInputs(obj){
 const box=document.getElementById('qa-fixtures');box.replaceChildren();
 for(const [id,v] of Object.entries(obj)){
  const e=document.createElement(id.startsWith('fast')?'select':'input');e.id=id;
  if(e.tagName==='SELECT'){e.add(new Option('平均施工','0'));e.add(new Option('集中趕工','1'))}
  e.value=String(v);box.append(e);
 }
}
function simNote(key,reason){
 if(!simCtx)return;const c=simCtx,tag=key+'：'+reason;c.rejections[tag]=(c.rejections[tag]||0)+1;
 if(c.rejectionSamples.length<250)c.rejectionSamples.push({day:GameState.day,action:key,reason:String(reason)});
}
function simAction(key,fn,success){
 const c=simCtx,before=qaModalCalls.length;c.attempts[key]=(c.attempts[key]||0)+1;
 const ret=fn(),ok=success?!!success(ret):ret!==false;
 if(ok)c.success[key]=(c.success[key]||0)+1;
 else {const m=qaModalCalls.slice(before).filter(x=>x.name==='showToast').map(x=>x.text).join('；');simNote(key,m||'條件未成立／沒有實際狀態變化')}
 return ok;
}
function simMove(a,b,k,q){
 const s=GameState,bin=bins32(),avail=k==='cash'?s[bank32[a]]:a?bin[a][k]||0:exportable(k);
 const room=k==='cash'?Infinity:b===0?getWarehouseCapacity()-getWarehouseUsed():capacity32(b)*200-simSum(Object.values(bin[b]));
 q=simFloor(Math.min(avail,room,q));if(!q)return false;
 const before=k==='cash'?s[bank32[b]]:bin[b][k]||0;
 simInputs({from32:a,to32:b,what32:k,qty32:q});
 return simAction('調撥 '+offices32[b]+' '+k,()=>transfer32(),()=> (k==='cash'?s[bank32[b]]:bin[b][k]||0)>before);
}
function simBuild(k,goal=1){
 const s=GameState;if(s.buildQueue.some(j=>j.k===k)||s.buildQueue.length>=3||!s.jobs.builders)return false;
 const i=buildOptions32(k).findIndex(j=>j.t===goal&&(!j.gate||hasTech('craft_t'+j.gate))&&Object.entries(j.cost).every(([m,n])=>(s.stock[m]||0)>=n));
 if(i<0){simNote('營造 '+k,'材料或科技不足');return false}
 const before=s.buildQueue.length;
 simInputs({['count'+k]:1,['crew'+k]:s.jobs.builders,['fast'+k]:1,seed32:'rice'});
 return simAction('營造 '+k,()=>order32(k,i),()=>s.buildQueue.length>before);
}
function simFree(stat){return GameState.generals.filter(free32).sort((a,b)=>(b.stats?.[stat]||0)-(a.stats?.[stat]||0))}
function simStockNeed(p){
 const s=GameState,n=s.population.totalVillagers,needs={rice:Math.max(0,n*22-getAvailableFoodUnits()),wood:Math.max(0,600-(s.stock.wood||0)),stone:Math.max(0,350-(s.stock.stone||0)),hemp:Math.max(0,n*4-(s.stock.hemp||0)),hemp_cloth:Math.max(0,n*2-(s.stock.hemp_cloth||0)),iron:Math.max(0,60-(s.stock.iron||0)),coal:Math.max(0,40-(s.stock.coal||0)),iron_ore:Math.max(0,60-(s.stock.iron_ore||0)),cattle:Math.max(0,Math.ceil(n/10)-(s.stock.cattle||0)-(s.campStock.cattle||0)-(s.caravanStash.cattle||0)-simSum(militaryParties(),x=>x.transport.cattle)-simSum(s.caravans,x=>x.cattle))};
 for(const u of REGULARS.filter(x=>allowUnit32(x.id)&&['shield_infantry','spearman','archer'].includes(x.id)))for(const [k,v] of Object.entries(getUnitTierRequirements(u,1)))needs[k]=Math.max(needs[k]||0,Math.max(0,v*Math.ceil(n*p.mil*.30)-(s.stock[k]||0)-(s.campStock[k]||0)));
 return needs;
}
function simTrade(mode,t,cv,p){
 const s=GameState,vm=mode==='merchant'?s.visitingMerchant:null,stock=cv?cv.cargo:s.stock;
 if(!t||tradeBanned(t)||(!cv&&!vm))return false;
 const ldr=cv?officer32(cv.leaderId):officer32(s.edicts.trade.generalId);
 const lock=getOrCreateHaggleLock(mode,t,vm,cv,ldr),pct=lock?.success?lock.pct:0;
 const price=k=>getItemTradePricing(t,k,vm,pct),their=vm?vm.stock:t.monthlyStock,need=simStockNeed(p);
 let cash=cv?cv.copper:s.copper,other=getManifestTheirCopper(mode,vm,t),room=cv?getCaravanCapacity(cv.porters,cv.cattle,cv.horses,cv.leaderId)-cargoMass(stock):getWarehouseCapacity()-getWarehouseUsed();
 const buy={},sell={},keep={wood:650,stone:400,fur:40,herb:20,hemp:s.population.totalVillagers*4,hemp_cloth:s.population.totalVillagers*2,iron:80,coal:40,iron_ore:60};
 const foods=new Set(['rice','fresh_meat','ration','cured_meat',...EXTRA_FOOD]);
 const sellList=Object.keys(stock).filter(k=>ITEMS[k]&&!foods.has(k)&&!['horse','cattle'].includes(k)&&(!need[k]||cv&&simCtx.freight[cv.id]?.includes(k))).map(k=>({k,price:price(k).sellPrice}));
 sellList.sort((a,b)=>b.price-a.price);
 for(const {k,price:v} of sellList){
  if(v<=0)continue;
  const n=simFloor(Math.min(cv?(simCtx.freight[cv.id]?.includes(k)?stock[k]:0):Math.max(0,exportable(k)-(keep[k]??(ITEMS[k].cat==='weapon'?30:10))),getManifestSellRoom(mode,vm,t,k),other/v,cv?10000:250));
  if(n){sell[k]=n;other-=v*n;cash+=v*n;room+=n}
 }
 const budgetReserve=cv?Math.ceil((m02HomeDays(t)+4)*payroll32([ldr].filter(Boolean)))+100:s.population.totalVillagers*25+1000;
 let budget=Math.max(0,cash-budgetReserve)*(cv&&simCtx.objective==='land'&&t.realm!==1?.35:1);
 const choices=Object.keys(their||{}).filter(k=>ITEMS[k]&&!sell[k]&&getItemSupplyStatus(t,k)!=='high').map(k=>{
  const v=price(k).buyPrice,homeNeed=need[k]||0,ratio=(ITEMS[k].basePrice||1)/Math.max(1,v);
  // Surplus goods for future real trade, not unlimited purchases at a loss.
  return {k,v,n:homeNeed,score:homeNeed>0?1000+Math.min(homeNeed,200)*ratio:cv&&ratio>1.3&&!foods.has(k)?ratio:0};
 }).filter(x=>x.score>0&&x.v>0).sort((a,b)=>b.score-a.score);
 for(const {k,v,n} of choices){
  const qty=simFloor(Math.min(n||20,their[k],budget/v,room));if(!qty)continue;
  buy[k]=qty;budget-=qty*v;room-=qty;
 }
 if(!Object.keys(buy).length&&!Object.keys(sell).length)return false;
 const before=JSON.stringify([cv?cv.copper:s.copper,stock]);activeManifestDraft={mode,townId:t.id,caravanId:cv?.id||'',buy,sell,haggle:lock};
 return simAction(cv?'遠行交易':'村口交易',()=>confirmDualManifestTrade(),()=>JSON.stringify([cv?cv.copper:s.copper,stock])!==before);
}
function simUnload(){
 const s=GameState;if(Object.values(s.waitingCargo||{}).some(x=>x>0)&&getCaravanStashUsed()<capacity32(1)*200)unloadWaiting();for(const [k,n] of Object.entries(s.caravanStash)){
  if(k==='rice'&&n<300||k==='cattle'||!ITEMS[k])continue;
  const q=k==='rice'?n-300:n;simMove(1,0,k,q);
 }
 if(s.caravanStashCopper>Math.max(6000,s.copper*.5)&&s.copper<Math.max(10000,s.population.totalVillagers*100))simMove(1,0,'cash',s.caravanStashCopper*.45);
}
function simSupplyCamp(p){
 const s=GameState,n=s.population.totalVillagers,head=away32(2),need=simSum(REGULARS,u=>getHomeUnitCount(u)*u.food)+simSum(ready34(),militaryDailyFood);
 const riceTarget=Math.max(300,need*20,head*18);if(s.stock.cattle>0&&(s.campStock.cattle||0)<Math.max(2,Math.floor(n/20)))simMove(0,2,'cattle',Math.max(2,Math.floor(n/20))-(s.campStock.cattle||0));
 if((s.campStock.rice||0)<riceTarget*.7)for(const k of ['rice','ration','cured_meat']){const gap=riceTarget-(s.campStock.rice||0)-(s.campStock.ration||0)-(s.campStock.cured_meat||0);if(gap<=0)break;simMove(0,2,k,gap)}
 if(s.campCash<Math.max(1000,head*60))simMove(0,2,'cash',Math.max(0,Math.min(s.copper-n*30-1200,Math.max(3000,head*100)-s.campCash)));
}
function simGrowth(p){
 const s=GameState,n=s.population.totalVillagers,food=getAvailableFoodUnits();
 for(let i=0;i<100&&s.pendingHarvestQueue.length;i++){const x=s.pendingHarvestQueue[0];const hempFields=s.fields.filter(f=>f.crop==='hemp'&&f.id!==x.fieldId).length;const crop=food>n*20&&(s.stock.hemp||0)<n*5&&hempFields<Math.max(1,Math.floor(s.fields.length/4))?'hemp':'rice';simInputs({nextFieldCropSel:crop});const count=s.pendingHarvestQueue.length;if(!simAction('收割改種',()=>confirmNextFieldCrop(x.fieldId),()=>s.pendingHarvestQueue.length<count))break}
 // Reserve labour; no permanent occupation of all idle people by low-value jobs.
 const reserve=Math.max(4,Math.ceil(n*.12));
 const goals={builders:Math.min(24,Math.max(5,Math.floor(n*.10))),woodcutters:Math.min(40,Math.max(3,Math.floor(n*.12))),quarrymen:Math.min(30,Math.max(2,Math.floor(n*.09))),hunters:Math.min(40,Math.max(5,Math.floor(n*(food<n*15?.24:.13))))};
 for(const k of Object.keys(goals)){
  if(k==='woodcutters'&&(s.stock.wood||0)>2000)goals[k]=2;
  if(k==='quarrymen'&&(s.stock.stone||0)>1200)goals[k]=1;
  if(s.jobs[k]>goals[k])adjustJob(k,goals[k]-s.jobs[k]);
 }
 for(const k of ['hunters','woodcutters','quarrymen','builders'])if(s.jobs[k]<goals[k])adjustJob(k,Math.max(0,Math.min(goals[k]-s.jobs[k],getIdleVillagers()-Math.min(reserve,3))));
 for(const f of s.fields)if(f.workers===0&&getIdleVillagers()>reserve)adjustFieldWorkers(f.id,1);
 if(vagrantMax262()>0&&food>n*10)simAction('招募流民',()=>recruitVagrants(Math.min(30,vagrantMax262())),()=>s.population.totalVillagers>n);
 const officerGoal=Math.min(18,Math.max(4,Math.floor(n/22)+3));
 if(s.generals.length<officerGoal&&food>n*12&&s.copper>4000&&s.gateCandidates.length){
  const c=[...s.gateCandidates].filter(x=>value32(x)<Math.max(1200,s.copper*.12)).sort((a,b)=>Math.max(b.stats.trade,b.stats.martial,b.stats.scholar)-Math.max(a.stats.trade,a.stats.martial,a.stats.scholar))[0];
  if(c){const old=s.generals.length;simAction('招募武將',()=>recruitWildGeneral(c.id),()=>s.generals.length>old)}
 }
 if(s.morale<55&&food<n*10)return;
 const avail=getWarehouseCapacity()-getWarehouseUsed();
 if(capacity32(0)-away32(0)<Math.max(12,n*.08))simBuild('house',hasTech('craft_t1')?2:1)||simBuild('house',1);
 if(avail<Math.max(800,n*8)||getBureauUsage().agriUsed>=getBureauCaps().agriCap-3)simBuild('granary',hasTech('craft_t1')?2:1)||simBuild('granary',1);
 if(s.fields.length<Math.max(2,Math.ceil(n/8)))simBuild('reclaim_field');
 if(s.academies<Math.min(5,Math.max(1,Math.floor(n/55)+1))&&s.copper>5000)simBuild('academy',s.academies+1);
 if(s.tradePostLevels.length<Math.min(10,Math.max(1,Math.floor(n*p.trade/48)))&&n>=23)simBuild('trading_post');
 if(capacity32(2)<Math.max(50,n*p.mil*.65)&&s.barracks.length<10)simBuild('camp');
 if(n>25&&food>n*7){
  const types=['weapon_workshop','textile_workshop','smelting_workshop','food_workshop'];
  for(const type of types)if(!s.workshops.some(x=>x.type===type)){simBuild(type);break}
 }
 if(s.academies&&s.studies.reduce((n,x)=>n+x.people.length,0)<s.academies){
  const g=simFree('scholar')[0];
  if(g&&simFree('scholar').length>1){
   const branches=p.mil>.7?['mil','craft','agri','trade','archer','spearman']:['trade','agri','craft','mil','archer','spearman'];
   let chosen=null;
   for(let tier=1;tier<=10&&!chosen;tier++)for(const branch of branches){const t=findTechById(branch+'_t'+tier);if(t&&!hasTech(t.id)&&eligible32(t)&&s.copper>t.reqCopper+3000){chosen=t;break}}
   if(chosen){const old=s.studies.length;simAction('科技 '+chosen.id,()=>assign32(chosen.id,g.id),()=>s.studies.length>old||s.studies.some(x=>x.people.includes(g.id)))}
  }
 }
 const plan={weapon_workshop:['sword_t1','shield_t1','cloth_armor','bow_t1','spear_t1','leather_armor'],textile_workshop:['hemp_cloth'],smelting_workshop:['iron'],food_workshop:['ration','cured_meat']};
 for(let i=0;i<s.workshops.length;i++){
  const w=s.workshops[i],items=plan[w.type]||[];
  if(!w.recipeId){const id=items.find(k=>ITEMS[k]?.workshop===w.type&&allowed32(k)&&!s.workshops.some(x=>x.recipeId===k));if(id)setWorkshopRecipe(i,id)}
  const rec=ITEMS[w.recipeId];if(!rec)continue;
  const hasMat=(rec.alts||[rec.req||{}]).some(req=>Object.entries(req).every(([k,v])=>(s.stock[k]||0)>=v));
  const goal=hasMat&&((s.stock[w.recipeId]||0)<Math.max(30,n*.6))?Math.min(5,Math.ceil(n/50)):0;
  if(w.workers>goal)adjustWorkshopWorkers(i,-1);else if(w.workers<goal&&getIdleVillagers()>reserve)adjustWorkshopWorkers(i,1);
 }
}
function simMobilize(p){
 const s=GameState,n=s.population.totalVillagers;
 simSupplyCamp(p);
 const target=Math.min(Math.floor(capacity32(2)*.72),Math.floor(n*p.mil*.50));
 if(target<4||getAvailableFoodUnits()<n*7)return;
 const total=()=>simSum(REGULARS,u=>(s.troops[u.id]||0)*u.manpower);
 const reserve=Math.max(3,Math.floor(n*.07));
 const needed=Math.max(0,target-total());
 const available=Math.max(0,getIdleVillagers()-reserve);
 if(needed>0&&available>0&&s.unarmedMilitia<Math.min(needed,12))militiaChange(Math.min(available,Math.min(needed,12)-s.unarmedMilitia));
 const units=REGULARS.filter(u=>['shield_infantry','spearman','archer'].includes(u.id)&&allowUnit32(u.id));
 for(const u of units){
  const req=getUnitTierRequirements(u,1);
  for(const [k,q] of Object.entries(req))if((s.campStock[k]||0)<q*8)simMove(0,2,k,q*Math.min(needed,12)-(s.campStock[k]||0));
 }
 for(let i=0;i<Math.min(needed,12);i++){
  const u=[...units].sort((a,b)=>(s.troops[a.id]||0)/(a.id==='shield_infantry'?2:1)-(s.troops[b.id]||0)/(b.id==='shield_infantry'?2:1)).find(u=>source34(u.manpower)&&Object.entries(getUnitTierRequirements(u,1)).every(([k,q])=>(s.campStock[k]||0)>=q));
  if(!u){simNote('正規軍整編','缺裝備、鄉勇或軍營容量');break}
  const old=s.troops[u.id];if(!simAction('正規軍整編 '+u.id,()=>recruitUnit(u.id),()=>s.troops[u.id]>old))break;
 }
}
function simPartyDraft(p,old=null,days=20){
 const s=GameState,g=old?officer32(old.leaderId):simFree('martial')[0];if(!g)return null;
 const tiers=escortFrom().tiers,cap=Math.max(0,capacity32(2)-away32(2)),num=simSum(REGULARS,u=>getHomeUnitCount(u)*u.manpower);
 const desired=Math.min(num,Math.max(8,Math.floor(s.population.totalVillagers*p.mil*.35)),Math.max(8,cap*3));
 let left=desired;
 for(const u of REGULARS)for(const t of [3,2,1]){
  const n=Math.min(getHomeTierCounts(u)[t],Math.floor(left/u.manpower));tiers[u.id][t]=n+(old?.tiers?.[u.id]?.[t]||0);left-=n*u.manpower;
 }
 if(!old&&desired-left<4)return null;
 const d={id:old?.partyId||'',name:old?.partyName||'競賽軍 '+(militaryParties().length+1),leaderId:g.id,tiers,porters:old?.transport.porters||0,cattle:old?.transport.cattle||0,horses:0,purse:0,cargo:{},days};
 const q=armyDraftParty262(d,old),maxP=Math.max(0,Math.min(getIdleVillagers()-2,cap-(old?0:1),Math.floor(s.population.totalVillagers*.12)));
 const cattle=simFloor((s.campStock.cattle||0)+(old?.transport.cattle||0));
 while(d.cattle<cattle&&getCaravanCapacity(d.porters,d.cattle,0)<(militaryDailyFood(q)+d.porters+d.cattle+2*(d.horses||0))*days)d.cattle++;
 while(d.porters<(old?.transport.porters||0)+maxP&&getCaravanCapacity(d.porters,d.cattle,0)<(militaryDailyFood(q)+d.porters+d.cattle+2*(d.horses||0))*days)d.porters++;
 const a=armyDraftParty262(d,old),fund=Math.ceil((wages32(a)*1.5+payroll32([g]))*(days+6));
 d.purse=Math.min(s.campCash+(old?.loot||0),Math.max(fund,old?.loot||0));
 const need=Math.ceil(militaryDailyFood(a)*days),cargoCap=a.transport.capacity;let room=Math.min(need,cargoCap);
 for(const k of ['ration','rice','cured_meat','fresh_meat']){const n=simFloor(Math.min(room,(s.campStock[k]||0)+(old?.supplies?.[k]||0)));if(n)d.cargo[k]=n;room-=n}
 if(!canFeed({...a,supplies:d.cargo},Math.min(days,8)))return null;
 if(simCtx.objective==='land'){
  let spare=Math.max(0,a.transport.capacity-partyCargoUsed({...a,supplies:d.cargo}));
  for(const k of ['ladder','ram','tower']){const code='gear:'+k,weight=cargoWeight(code);if(!Number.isFinite(weight)||weight<=0)continue;const n=simFloor(Math.min(2,spare/weight,(siegeWorks().gear[k]||0)+(old?.supplies?.[code]||0)));if(n){d.cargo[code]=n;spare-=n*weight}}
 }
 const plan=armyDraftPlan262(d);if(!plan.ok){simNote('部隊編成',plan.err.join('；'));return null}
 return d;
}
function simArmies(p){
 const s=GameState,w=nationState();
 for(const a of [...militaryParties()]){
  if(a.state==='decision')siteChoice(a.partyId,false);
  if(a.engaged32){const i=parties32().indexOf(a);if(i>=0)continue32(i,canFeed(a,Math.max(3,returnDistance(a)+3))&&a.spirit>=45?1:0)}
  if(a.state==='ready'&&!localPeople(a))partyAction(a.partyId,'home');
 }
 for(const id of Object.keys(siegeWorks().pending))simAction('占領據點',()=>occupySite(id,true),()=>!siegeWorks().pending[id]);
 const maxArmies=Math.min(s.barracks.length,Math.max(1,Math.floor(s.population.totalVillagers*p.mil/100)+1));
 if(militaryParties().length<maxArmies&&simFree('martial').length>1){
  const d=simPartyDraft(p,null,Math.min(40,w.active?2*royalRoad(w.active)+6:22));
  if(d){militaryDraft262=d;simAction('建立軍隊',()=>commitArmy262(),r=>!!r?.partyId)}
  else simNote('建立軍隊','後備軍、閒置運力、糧餉或名額未達規劃');
 }
 for(const a of [...ready34()]){
  const national=w.active&&!m02Support(w.active)&&s.day<=w.active.deadline;
  commissionOffers();const opts=dutyOptions(a),war=opts.find(x=>x.kind==='war'&&x.id==='front');
  const men=localPeople(a),power=simSum(REGULARS,u=>simSum([1,2,3],t=>(a.tiers?.[u.id]?.[t]||0)*u.manpower*(1+(t-1)*.45)));
  const target=targets34().filter(t=>power>=Math.max(5,warMen(t)*p.aggression)).sort((a,b)=>(a.dist+warMen(a)*.04)-(b.dist+warMen(b)*.04))[0];
  const offers=commissionState().offers,missions=opts.filter(x=>x.kind==='commission').map(x=>({x,o:offers.find(o=>o.id===x.id)})).filter(x=>x.o).map(({x,o})=>({code:'commission_'+x.id,days:x.d+4,rank:COMMISSION_BOUNTIES[o.type][0],merit:COMMISSION_BOUNTIES[o.type][2],reward:COMMISSION_BOUNTIES[o.type][1]})).filter(x=>men>=Math.max(4,x.rank*6)).sort((a,b)=>simCtx.objective==='merit'?b.merit-a.merit||b.reward/b.days-a.reward/a.days:b.reward/b.days-a.reward/a.days);
  const commission=missions[0];
  const opt=national&&war?{code:'war_front',days:war.d+5}:simCtx.objective==='merit'&&commission?.merit?commission:target?{code:'city_'+target.id,days:2*target.dist+10}:commission||null;
  if(!opt)continue;
  const days=Math.min(100,Math.ceil(opt.days));
  if(!canFeed(a,days)||a.loot<(wages32(a)*1.5+payroll32([officer32(a.leaderId)].filter(Boolean)))*Math.min(days,30)){
   const d=simPartyDraft(p,a,days);if(d){militaryDraft262=d;simAction('軍隊撥補',()=>commitArmy262(),r=>!!r?.partyId)}
  }
  const q=partyById(a.partyId);
  if(q&&canFeed(q,days)&&q.loot>=(wages32(q)*1.5+payroll32([officer32(q.leaderId)].filter(Boolean)))*Math.min(days,30)){
   simAction(opt.code.startsWith('war')?'國戰派軍':opt.code.startsWith('commission')?'軍事委託':'城鎮出征',()=>send34(opt.code,q.partyId),()=>q.state!=='ready');
  }else simNote('軍令 '+opt.code,'往返糧餉不足');
 }
 // Reserve the single support choice for troops until the deadline. No need to block deploy by early donation.
 if(w.active&&!m02Support(w.active)&&s.day>=w.active.deadline&&s.copper>1500)simAction('國戰捐款',()=>nationRespond('fund'),r=>r===true);
}
function simCaravans(p){
 const s=GameState;simUnload();
 if(s.visitingMerchant)simTrade('merchant',s.towns[s.visitingMerchant.townId],null,p);
 for(const cv of [...s.caravans])if(cv.status==='arrived'){
  const t=s.towns[cv.townId];simTrade('caravan',t,cv,p);
  if(t&&!tradeBanned(t)&&!t.playerControl){
   const back=m02HomeDays(t),salary=(back+4)*payroll32([officer32(cv.leaderId)].filter(Boolean)),spare=Math.max(0,cv.copper-salary-100);
   let budget=simFloor(spare*p.invest*(simCtx.objective==='cash'?(t.realm===1?.55:.2):1));
   if(simCtx.objective==='land'&&t.realm!==1)budget=simFloor(spare*.95);
   budget=Math.floor(budget/500)*500;
   if(budget>=500){simInputs({investment:budget,investPreview:''});const old=cv.copper;simAction('興市投資',()=>placeInvest(cv.id),()=>cv.copper<old)}
  }
  simAction('商隊返航',()=>caravanDepartReturn(cv.id),()=>cv.status==='returning');
 }
 for(let i=s.moored.length-1;i>=0;i--){const old=s.moored.length;simAction('商隊整備',()=>unmoor32(i,false),()=>s.moored.length<old)}
 if(!s.tradePostLevels.length||s.caravans.length>=Math.min(s.tradePostLevels.length,Math.max(1,Math.floor(s.population.totalVillagers*p.trade/60)))||simFree('trade').length<2||getAvailableFoodUnits()<s.population.totalVillagers*10)return;
 const n=s.population.totalVillagers,leader=simFree('trade')[0],porters=Math.max(1,Math.min(20,Math.floor(n*.10),getIdleVillagers()-2,capacity32(1)-away32(1)-1));
 if(getIdleVillagers()<porters||capacity32(1)-away32(1)<porters+1)return;
 const objective=simCtx.objective,budget=Math.max(0,s.copper-Math.max(2000,n*45));
 if(budget>0)simMove(0,1,'cash',Math.floor(budget*(objective==='cash'?.25:p.trade*.75)));
 const pool=s.caravanStashCopper;
 // Only public town identity, distance and occupation information; actual goods inspected on arrival.
 const towns=domain().filter(t=>!t.hidden&&!tradeBanned(t)&&!t.playerControl&&!occupationWar(t)&&!s.caravans.some(c=>c.townId===t.id)&&m02HomeDays(t)<=Math.min(35,Math.max(7,Math.floor(n/9))));
 const candidates=(towns.length?towns:domain().filter(t=>!t.hidden&&!tradeBanned(t)&&m02HomeDays(t)<=10)).map(t=>{
  const d=m02HomeDays(t),known=readMarket(t),cost=Math.max(0,(t.devPoints*(t.realm===1?.75:1)-totalInfluence(t))*500);
  const score=(objective==='land'&&t.realm!==1?250:0)+(objective==='cash'&&t.realm===1?100:0)+occupationPct(t,'player')*.8+(known?10:0)-d*3-Math.log10(1+cost)*6+Math.min(30,pool/Math.max(1,cost)*80)-(simCtx.visits[t.id]||0)*1.2;
  return {t,d,score};
 }).sort((a,b)=>b.score-a.score);
 const maxCattle=Math.min(8,(s.caravanStash.cattle||0)+(s.stock.cattle||0));
 const row=candidates.find(x=>pool>Math.max(600,(2*x.d+5)*payroll32([leader])+300)&&Array.from({length:maxCattle+1},(_,i)=>i).some(i=>getCaravanCapacity(porters,i,0,leader.id)>=(porters+1+i)*(2*x.d+6)));if(!row){simNote('遠行商隊','資金或可通行城鎮不足');return}
 const {t,d}=row;let cattle=0;
 if(s.stock.cattle>0&&(s.caravanStash.cattle||0)<3)simMove(0,1,'cattle',3-(s.caravanStash.cattle||0));
 while(cattle<Math.min(8,s.caravanStash.cattle||0)&&getCaravanCapacity(porters,cattle,0,leader.id)<(porters+1+cattle)*(2*d+6)+30)cattle++;
 const food=Math.ceil((porters+1+cattle)*(2*d+6)),cap=getCaravanCapacity(porters,cattle,0,leader.id);
 if(food>cap){simNote('遠行商隊','往返口糧超出載重');return}
 if(s.caravanStash.rice<food)simMove(0,1,'rice',food-s.caravanStash.rice);
 if(s.caravanStash.rice<food)return simNote('遠行商隊','商棧口糧不足');
 const cargo={rice:food};let room=cap-food;const goods=[];
 const known=readMarket(t),needs=simStockNeed(p);
 const exportKeys=Object.keys(s.stock).filter(k=>ITEMS[k]&&!['rice','ration','fresh_meat','cured_meat','cattle','horse',...EXTRA_FOOD].includes(k)&&!needs[k]).sort((a,b)=>(known?.items?.[b]?.sell||ITEMS[b].basePrice)-(known?.items?.[a]?.sell||ITEMS[a].basePrice));
 for(const k of exportKeys.slice(0,12)){
  const minimum=({fur:30,herb:20,hemp_cloth:n*2,wood:800,stone:500,iron:80,hemp:n*4}[k]??(ITEMS[k].cat==='weapon'?40:10));
  const q=simFloor(Math.min(room,Math.max(0,(s.stock[k]||0)-minimum),known?.items?.[k]?.quota??100,100));if(!q)continue;
  simMove(0,1,k,q);const a=simFloor(Math.min(q,s.caravanStash[k]||0));if(a){cargo[k]=a;goods.push(k);room-=a}
 }
 activeCaravanSetupDraft={townId:t.id,leaderId:leader.id,porters,guards:0,cattle,horses:0,copper:simFloor(pool*(objective==='land'?.90:.70)),escort:escortFrom()};activeCaravanCargoDraft=cargo;cargoLocks={};
 const before=s.caravans.length;if(simAction('遠行商隊',()=>dispatchCaravan(true),()=>s.caravans.length>before)){const cv=s.caravans.at(-1);simCtx.freight[cv.id]=goods;simCtx.visits[t.id]=(simCtx.visits[t.id]||0)+1}
}
function simWealth(){
 const s=GameState,ps=militaryParties(),cs=[...s.caravans,...s.moored];
 const gross=s.copper+s.campCash+s.caravanStashCopper+simSum(ps,p=>p.loot)+simSum(cs,c=>c.copper);
 const debt=simSum(Object.values(s.arrears||{}),v=>v.due)+simSum(ps,p=>p.owed)+simSum(cs,p=>p.owed);
 const inv=simSum([...bins32(),...ps.map(p=>p.supplies),...cs.map(c=>c.cargo)],bag=>simSum(Object.entries(bag||{}),([k,n])=>(ITEMS[k]?.basePrice||0)*n));
 return {gross:Math.round(gross),debt:Math.round(debt),net:Math.round(gross-debt),inventoryReference:Math.round(inv)};
}
function simSnapshot(){
 const s=GameState,w=nationState();
 return {day:s.day,turn:s.day-simCtx.startDay,realm1:domain(1).length,playerCities:domain(1).filter(t=>t.playerControl).length,unified:w.unified||null,fallen:!!w.fallen,population:s.population.totalVillagers,wealth:simWealth(),merit:w.merit||0,trust:w.trust,food:getAvailableFoodUnits(),tech:Object.keys(s.techs).filter(k=>s.techs[k]).length,homeTroops:simSum(REGULARS,u=>getHomeUnitCount(u)*u.manpower),armies:militaryParties().map(qaInfo),caravans:s.caravans.map(c=>({id:c.id,status:c.status,town:c.townId,copper:c.copper,cargo:{...c.cargo}})),national:w.active?{id:w.active.id,phase:w.active.phase,round:w.active.round,target:w.active.target,support:m02Support(w.active)}:null,stock:{wood:s.stock.wood,stone:s.stock.stone,rice:s.stock.rice},campStock:{rice:s.campStock.rice||0},idle:getIdleVillagers(),recentLogs:s.logs.slice(0,5)};
}
function simPolicy(base){
 const s=GameState,p={...base};
 if(base.id==='adaptive'){const n=s.population.totalVillagers,cities=domain(1).length;if(n<60){p.mil=.40;p.trade=.80}else if(cities>=30){p.mil=.95;p.invest=.95}else if(s.copper>50000){p.mil=.85;p.invest=.95}}
 if(simCtx.objective==='cash'){p.mil*=.45;p.invest*=.45}
 if(simCtx.objective==='merit'){p.mil=Math.max(.72,p.mil);p.trade*=.65;p.invest*=.35}
 for(const t of domain())if(occupationCan(t,'player'))simAction('和平接管',()=>occupationTake(t.id,'player'),r=>r===true);
 // Returned caravans must be released before village recruitment consumes remaining beds.
 for(let i=s.moored.length-1;i>=0;i--){const old=s.moored.length;simAction('商隊整備',()=>unmoor32(i,false),()=>s.moored.length<old)}
 simGrowth(p);simCaravans(p);simMobilize(p);
 if(simCtx.objective==='land'&&p.mil>.5&&s.population.totalVillagers>50&&s.stock.wood>350&&siegeWorks().jobs.length<2){
  for(const k of ['ladder','ram'])if((siegeWorks().gear[k]||0)<3&&!siegeWorks().jobs.some(j=>j.id===k)){simAction('造攻城器 '+k,()=>buildSiegeGear(k),r=>r!==false);break}
 }
 simArmies(p);
}
async function simContest(profile){
 const seed=173;let rng=seed;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
 qaReset();const trace=globalThis.QA_TRACE;
 simCtx={objective:['land','cash','merit'].includes(globalThis.QA_OBJECTIVE)?globalThis.QA_OBJECTIVE:'land',startDay:GameState.day,attempts:{},success:{},rejections:{},rejectionSamples:[],events:[],eventCounts:{},freight:{},visits:{}};
 const c=simCtx,initial=simSnapshot();trace.push(initial);
 const originalLog=window.addLog;
 window.addLog=function(msg,...args){const r=originalLog(msg,...args);const tag=String(msg).match(/^【([^】]+)】/)?.[1];
  if(tag&&/國家徵召|天下戰報|國家戰事|和平接管|出征|商隊出航|商隊抵埠|商隊返航|興市結算|部隊斷糧|部隊潰散|整編成軍|編成待命|軍餉/.test(tag)){c.eventCounts[tag]=(c.eventCounts[tag]||0)+1;if(c.events.length<4000)c.events.push({day:GameState.day,tag,text:String(msg)})}return r};
 let cityDays=0,peak=initial.realm1,firstAt={[initial.realm1]:0},lastCity=initial.realm1,changes=[],turns=0;
 function end(reason,completed){
  const final=simSnapshot();return {qaStatus:completed?'PASS':'BLOCKED',reason,profile:profile.id,profileName:profile.name,objective:c.objective,seed,limit:SIM_LIMIT,completed,turns,initial,final,score:{cities:final.realm1,peak,cityDays,unified:final.unified===1&&final.realm1===62,netCash:final.wealth.net,netCashGain:final.wealth.net-initial.wealth.net,merit:final.merit-initial.merit},firstAt,changes,actions:c.success,attempts:c.attempts,rejections:c.rejections,rejectionSamples:c.rejectionSamples,events:c.events,eventCounts:c.eventCounts,towns:domain().map(t=>({id:t.id,name:t.name,realm:t.realm,playerControl:!!t.playerControl}))};
 }
 try{
  for(let i=0;i<SIM_LIMIT;i++){
   const w=nationState();
   if(w.unified===1&&domain(1).length===62)return end('已統一62城，提前結束',true);
   if(w.fallen||w.unified&&w.unified!==1)return end('正式規則判定本國敗北／他國統一',true);
   simPolicy(profile);
   const d=GameState.day;advanceOneDay();
   if(GameState.day!==d+1){if(nationState().unified||nationState().fallen)return end('遊戲已結束',true);return end('回合未正確前進',false)}
   turns++;qaInvariant();
   const n=domain(1).length;cityDays+=n;peak=Math.max(peak,n);
   if(firstAt[n]===undefined)firstAt[n]=turns;
   if(n!==lastCity){changes.push({turn:turns,day:GameState.day,from:lastCity,to:n});lastCity=n;}
   if(turns%20===0||n===62){const row=simSnapshot();trace.push(row);qaPost({qa:'progress',day:row.day,owned:n,limit:SIM_LIMIT,population:row.population,snapshot:row,profile:profile.name,objective:c.objective,turn:turns});await new Promise(r=>setTimeout(r,0))}
   // Existing modal stubs would otherwise retain thousands of unneeded UI requests.
   if(qaModalCalls.length>200)qaModalCalls.splice(0,qaModalCalls.length-100);
  }
  return end('已完成3000回合競賽；未統一仍按實際城池計分',true);
 }catch(e){try{trace.push({failureDay:GameState.day,snapshot:simSnapshot(),actions:c.success,attempts:c.attempts,rejections:c.rejections,rejectionSamples:c.rejectionSamples,eventCounts:c.eventCounts,events:c.events.slice(-250)});}catch{}throw e}finally{window.addLog=originalLog}
}
for(const p of SIM_PROFILES)qaExtra('SIM','AI競賽・'+p.name+'（正常開局，最多3000回合）',()=>simContest(p));
