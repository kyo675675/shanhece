function verify(x,m){if(!x)throw Error(m)}
function reset(){GameState=createInitialState();initialMUpdates();GameState.batSeed=17;ensureTroopTierCounts();GameState.population.totalVillagers=1000;GameState.campStock.gunpowder=100;}
reset();advanceOneDay();verify(GameState.day===2,'turn');migrateSaveState(JSON.parse(JSON.stringify(GameState)));console.log('turn and save OK');
for(const mode of ['site','defense','escort','intercept','expedition','city','ambush','militia']){
 reset();const s=GameState;
 const p={partyId:'test',squadCounts:{shield_infantry:30,archer:10,gunner:5,artillery:2},supplies:{gunpowder:140,'gear:ram':2},tiers:JSON.parse(JSON.stringify(s.troopTierCounts)),formation:{archer:[0,0,0,0,0,0,1,0,1]},spirit:85,position:'B01',state:'active',mission:{kind:'campaign'}};
 for(const [id,n] of Object.entries(p.squadCounts)){let k=id==='artillery'?3:1;s.troopTierCounts[id][k]=p.tiers[id][k]=n;}
 const force=levyForce('山賊',45,2);force.fort={wall:100,maxWall:100};
 const cfg={title:'test',force,mode,party:p,squadCounts:p.squadCounts,tiers:p.tiers,noMobilize:true};
 if(mode==='defense'||mode==='escort'||mode==='site'){cfg.parties=[p];delete cfg.party;}
 if(mode==='militia'){s.unarmedMilitia=50;Object.assign(cfg,{mode:'defense',parties:[],militiaCount:50,useMilitia:true,party:null})}
 if(mode==='intercept')s.raidState.active=true;
 if(mode==='expedition')Object.assign(cfg,{campId:'B01',siege:true});
 if(mode==='city')Object.assign(cfg,{city34:'C02',mode:'expedition',siege:true});
 if(mode==='ambush'){p.orders32=[3];cfg.mode='site'}
 const report=resolveWorldBattle(cfg);s.battleReports.unshift(report);
 const {snapshot,result}=s.batReplays[0],before=JSON.stringify(s);
 verify(result.status==='resolved-preview'&&report.battleId===snapshot.battleId,'battle ID');
 const tape=BATReplay.build(snapshot,result);verify(tape.at(tape.duration).done,'replay');verify(JSON.stringify(s)===before,'write on replay');
 verify(result.armies.every(a=>a.initialPeople===a.unclassifiedLoss+a.remainingPeople),'people');
 console.log(mode,report.outcome,result.rounds,report.deadCount,snapshot.type);
}
reset();
const initial=JSON.parse(JSON.stringify(GameState));initial.version='V2.6.2';
let rejected=false;try{migrateSaveState(initial)}catch{rejected=true}verify(rejected,'legacy');
batScout({id:'B01',partyId:'A1'});batScout({id:'B01',partyId:'A1'});
verify(Object.keys(GameState.batScouts).length===1&&intelLevel('B01')>0,'scout');
console.log('old save rejected and scout deduplication OK');
const original=JSON.stringify(GameState);
const preview=batFight({preview:true,mode:'field',party:{formation:{archer:[0,0,0,0,0,0,1,0,1]}}},[{id:'archer',tier:1,men:30}],[],{},[]);
verify(preview.ok&&preview.groups.length===2&&JSON.stringify(GameState)===original,'preview');
console.log('formation preview OK');
reset();GameState.unarmedMilitia=24;GameState.raidState={active:true,force:levyForce('流寇',15,1),count:15,power:300};
resolveVillageDefenseBattle();verify(GameState.batReplays.length===1&&!GameState.raidState.active,'defense');
const saved=JSON.parse(JSON.stringify(GameState)),loaded=migrateSaveState(saved);
verify(loaded.batReplays[0].snapshot.battleId===loaded.battleReports[0].battleId,'loaded');
console.log('village defense and save roundtrip OK');
reset();
const army=(i)=>({partyId:'A'+i,state:'ready',spirit:80,mission:{kind:'ready'},supplies:{},squadCounts:{gunner:12},tiers:{gunner:{1:12,2:0,3:0}}});
const parties=[army(1),army(2)];
GameState.troopTierCounts.gunner[1]=24;GameState.campStock.gunpowder=13;
resolveWorldBattle({mode:'defense',title:'shared',parties,force:levyForce('流寇',30,2)});
const shared=GameState.batReplays[0],used=shared.result.armies.filter(a=>a.side==='left').reduce((n,a)=>n+a.consumed.gunpowder,0);
verify(used<=13&&GameState.campStock.gunpowder===13-used,'shared powder');
console.log('two defenders share powder once OK');
reset();
const exp={partyId:'E-test',partyName:'先鋒',campId:'B01',enemyPower:100,targetName:'山寨',transport:{capacity:2000,porters:0,cattle:0,horses:0},squadCounts:{archer:30,shield_infantry:20},tiers:JSON.parse(JSON.stringify(GameState.troopTierCounts)),supplies:{rice:500,gunpowder:20,'gear:ram':1},loot:0,spirit:80,siege:{strategy:'gate',round:0,food:0,ammo:0,logs:[]}};
for(const [key,n] of Object.entries(exp.squadCounts))GameState.troopTierCounts[key][1]=exp.tiers[key][1]=n;
ensureEnemyWorld();roster().push(duty(exp,'campaign','B01',1));exp.arrival=GameState.day;
tickCampaigns();verify(GameState.batSequence===1&&GameState.batReplays[0].snapshot.type==='siege','campaign integration');
tickCampaigns();verify(GameState.batSequence===1&&GameState.battleReports.length===1,'duplicate campaign');
console.log('campaign arrival and same-day deduplication OK');

function battalion(id,n=10){
 const p={state:'ready',position:'村落',partyId:id,mission:{kind:'ready'},transport:{capacity:getCaravanCapacity(2,0,0),porters:2,horses:0,cattle:0},supplies:{rice:10},loot:0,wasArmed:true,tiers:JSON.parse(JSON.stringify(GameState.troopTierCounts)),squadCounts:{archer:n},spirit:80};
 for(const row of Object.values(p.tiers))for(const t of [1,2,3])row[t]=0;
 p.tiers.archer[1]=n;GameState.troopTierCounts.archer[1]+=n;roster().push(p);batDepart(p);return p;
}
reset();batConfigure(2,0);advanceOneDay();verify(GameState.day===1&&batWorld().actor===2,'wait second');
advanceOneDay();verify(GameState.day===2&&batWorld().actor===1,'shared tick');
batPresence(2,false);advanceOneDay();verify(GameState.day===3,'offline tick');
migrateSaveState(JSON.parse(JSON.stringify(GameState)));
console.log('shared ready, offline and save OK');
reset();batConfigure(2,30);batWorld().opened-=31000;batComplete(true);batComplete(true);verify(GameState.day===2,'deadline');
console.log('turn deadline once OK');
reset();batConfigure(2,0);
{
 const a=battalion('M01'),b=battalion('M02',15);
 batQueue(a,'delegate',2);batFlush();verify(batOperator(a)===2&&batOwner(a)===1,'delegate');
 batQueue(a,'reclaim',1);batFlush();verify(batOperator(a)===1,'reclaim');
 batQueue(a,'give',2);batQueue(b,'give',2);batFlush();batWorld().actor=2;
 batMerge(a,b);verify(roster().length===1&&localPeople(b)===25&&b.supplies.rice===20&&batOwner(b)===2,'merge');
 batWorld().actor=1;batPresence(2,false);b.state='active';b.batPolicy={food:21};verify(batLoss(b)==='糧食','military stop');
 const c={id:'C1',cargo:{rice:20},copper:100,porters:2,guards:0,status:'outbound',ownerSeat:1};
 GameState.caravans.push(c);batDepart(c);batQueue(c,'delegate',2);batFlush();
 c.batPolicy={assets:50};c.copper=0;c.cargo.rice=0;batPrepare();
 verify(c.status==='returning'&&c.batStop==='資產損失'&&batOwner(c)===1&&c.profitSeat===2,'trade stop');
 console.log('delegation, reclaim, gift, merge, offline stop and caravan ownership OK');
}
reset();
{
 const a=battalion('loot');a.supplies={};a.transport.capacity=2;
 const f={stock:{rice:100,copper:85},equipment:{},units:[]},cache={},l={transfers:[]};
 for(let i=0;i<2;i++)batCaptureAll({party:a,mode:'site'},f,cache,l);
 verify(a.loot===85&&f.stock.rice===0&&cache.rice+(a.supplies.rice||0)===100,'loot');
 console.log('full capture, cache conservation and duplicate protection OK');
}
for(const atk of [1,2,3]){
 reset();const s=nationState(),def=atk===1?2:1,player=atk!==3;
 const col=r=>({r,id:domain(r)[0].id,n:100,left:100,power:20,arrival:1,days:1,units:[{id:'shield_infantry',tier:3,men:100}]});
 const A=col(atk),D=col(def);
 const w={id:42,target:D.id,direction:'試驗',atk,def,first:1,deadline:0,support:'troops',columns:[A,D],grain:{1:100,2:100,3:100},round:0,homeLoss:0,enemyLoss:0};
 s.active=w;s.home.stock.rice=999;
 if(player){const a=battalion('M1');GameState.nextMilitaryPartyId=1;Object.assign(a,{returnDays:1,position:D.id,state:'active',mission:{kind:'war',target:D.id,started:1,duration:1},warId:42,role:'front',suppliedToday:true});}
 fieldRound(s,w,1);fieldRound(s,w,1);
 verify(w.round===1&&A.left<=100&&D.left<=100,'national single tick');
 if(player){
  verify(GameState.battleReports[0]?.nation&&GameState.batSequence===1&&GameState.batReplays[0].snapshot.attacker===(atk===1?'left':'right'),'national report');
  verify([A,D].every(c=>fieldMen([c])===sum32(c.units,u=>u.men)),'national conservation');
  migrateSaveState(JSON.parse(JSON.stringify(GameState)));
 }else verify(!GameState.batSequence,'simulation only');
 console.log('national',atk,'OK');
}
reset();
{
 let markup='';
 openModal=(title,body)=>{markup=title+body;};
 batPanel();verify(markup.includes('確定開局'),'setup UI');
 batConfigure(2,0);battalion('M1');batPanel();verify(markup.includes('M1')&&markup.includes('停損'),'command UI');
 const report=resolveWorldBattle({mode:'defense',title:'modal',parties:roster(),force:levyForce('流寇',12,1)});
 verify(batLedgerHTML(report.ledger).includes('統領 P1'),'ledger UI');
 console.log('command panel and ledger markup OK');
}
