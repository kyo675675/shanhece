'use strict';
const assert=require('node:assert/strict');
for(const k of ['data','village','trade','battle','core','dev'])require('../'+k+'.js');
const copy=x=>JSON.parse(JSON.stringify(x));
let g,v;
function load(world){g=copy(world);Core.validate(g);v=g.players[0]}
function reset(seed=23){load(Core.newGame({mode:'long',seed}))}
function act(type,params={}){const r=Core.apply(g,0,{type,...params});load(r.g);return r.text}
const army=(op,args={})=>act('army',{op,...args});
const next=()=>act('next',{n:1});
function resolve(orders=[]){
 const b=copy(g.battles[0]),r=Battle.simulate(b.config,orders),before=v.pop;
 act('result',{battle:b.id,orders});
 const w=v.replays[0],a=w.ledger;
 assert.deepEqual(Battle.simulate(w.config,w.orders),r);
 if(b.config.rules===3){
  assert.equal(a.dead+a.captured+a.light+a.heavy,r.ownLoss);
  assert.equal(before-v.pop,a.dead+a.captured);
 }
 assert.throws(()=>act('result',{battle:b.id,orders}));
 return r
}
function smoke(){
 reset();
 assert.equal(v.gold,2800);assert.equal(v.econ.camp.gold,300);
 army('muster',{k:'inf',tier:1,groups:2});army('form',{name:'駐軍',hero:0,units:{inf:2}});
 act('march',{target:'B0',cid:1});next();resolve();next();
 assert.equal(v.corps[0].name,'駐軍');assert.equal(v.march,null);
 const cfg={rules:3,formation:2,mode:'attack',fort:3,seed:173,tactics:true,own:{inf:12,bow:12,siege:10,gun:6,artillery:2,ammo:30,reserve:3},enemy:{inf:14,bow:6}};
 const full=Battle.simulate(cfg),dry=Battle.simulate({...cfg,own:{...cfg.own,ammo:0}});
 assert.equal(full.artillery[0],6);assert.equal(dry.artillery[0],0);
 assert.deepEqual(full,Battle.simulate(copy(cfg)));
 reset();load(DevTools.apply(g,0,{op:'army'}).g);
 v.pop+=4;v.buildings.house+=1;
 const start=v.stock.cattle;
 act('march',{hero:0,units:v.troops,cart:3,kit:{ram:1},target:'N04'});
 assert.ok(v.march.ox);act('recall');assert.equal(v.stock.cattle,start);
 assert.equal(v.military.kit.ram,1);
 console.log('首軍出征歸建、重砲彈藥、困難軍令、重車折返通過');
}
if(process.argv.includes('--quick')){smoke();process.exit(0)}
function go(n){
 for(let i=0;i<n;i++){next();while(g.battles.length)resolve()}
}
reset();
const stock=copy(v.stock);
assert.throws(()=>army('form',{hero:0,units:{inf:1}}));
assert.throws(()=>army('muster',{k:'pike',tier:1,groups:1}));
assert.throws(()=>army('muster',{k:'siege',tier:3,groups:1}));
assert.deepEqual(stock,v.stock);
army('muster',{k:'inf',tier:1,groups:2});
army('form',{hero:0,units:{inf:2},name:'雲中軍'});
assert.equal(Village.idle(v),0);assert.equal(v.troops.inf,0);
assert.throws(()=>act('march',{hero:0,units:{inf:1},target:'B0'}));
assert.ok(Village.busy(v,0));assert.throws(()=>act('person',{op:'dismiss',i:0}));
army('drill',{cid:1});go(7);assert.equal(v.corps[0].mood,85);
const gold=v.gold,food=Village.food(v);
act('march',{cid:1,target:'B1'});act('recall');assert.equal(v.corps[0].name,'雲中軍');
act('march',{cid:1,target:'B1'});act('recall');army('unload',{cid:1});
assert.equal(v.gold,gold);assert.equal(Village.food(v),food);
army('release',{cid:1});assert.equal(v.troops.inf,2);
assert.equal(v.ranks.inf[1],2);
assert.equal(Village.busy(v,0),false);
console.log('具名編隊、點兵、操演、重複折返、軍需帳及解編通過');
reset();v.stock.iron=200;v.stock.wood=1700;v.stock.stone=800;
army('camp',{index:0});go(6);assert.equal(Core.barracks(v).capacity,100);
army('camp',{index:-1});go(14);assert.equal(Core.barracks(v).capacity,150);
for(const [k,[,wood,iron,days]] of Object.entries(Battle.machines)){
 const w=v.stock.wood,i=v.stock.iron||0;
 army('make',{k});assert.equal(v.stock.wood,w-wood);
 assert.equal(v.stock.iron||0,i-iron);go(days);
 assert.equal(v.military.kit[k],1);
}
console.log('增建與升級、七種器械扣料與完工通過');
reset();
act('v.hire',{n:4});act('equip',{k:'inf',from:0,n:1});
army('form',{hero:0,units:{inf:1}});army('guard',{cid:1});
v.raid={arrival:1,men:80,cool:100};next();
assert.equal(g.battles[0].guard,1);const first=resolve();
assert.equal(first.outcome,'loss');assert.equal(g.battles[0].guard,0);
assert.equal(g.battles[0].config.gate,first.gateLeft);
assert.equal(Core.count(g.battles[0].config.enemy),80-first.enemyLoss);
resolve();assert.equal(v.ruin,1);
console.log('村防分批接戰、續用城門與敵軍餘兵、只劫一次通過');
const results=[];
for(const ammo of [0,20,30,50]){
 let wins=0,broken=0;
 for(let i=0;i<360;i++){
  const power={inf:1.08,pike:1.08,bow:1.08};
  const cfg={rules:3,mode:'attack',fort:3,seed:173+437*i,own:{inf:8,pike:10,bow:12,siege:10,artillery:2,ammo,skill:70,morale:85,power},enemy:{inf:9,pike:5,bow:6,skill:70,morale:85,power}};
  const r=Battle.simulate(cfg);wins+=r.outcome==='win';broken+=!!r.broken;
  assert.equal(r.artillery[0]*5,ammo-r.ammoLeft[0]);
  assert.equal(r.ownLoss+Core.count(r.ownLeft),40);
  assert.equal(r.enemyLoss+Core.count(r.enemyLeft),20);
  assert.ok(r.ammoLeft[0]>=0);
  if(!ammo)assert.equal(r.artillery[0],0)
 }
 results.push({ammo,wins,broken})
}
console.table(results);assert.equal(results[0].broken,0);assert.ok(results[1].wins<results[2].wins&&results[2].wins<360);assert.equal(results[2].wins,results[3].wins);
const flank={rules:3,mode:'attack',fort:3,seed:89,own:{inf:10,pike:10,siege:5,artillery:1,ammo:20},enemy:{inf:15}};
const formation=[{round:0,cmd:'set.line.0.440.3.3.3.3.0.0.0.0.5.0.0.0'}];
const fire=Battle.simulate(flank,formation),tech=Battle.simulate({...flank,own:{...flank.own,doctrine:{S:10}}},formation);
assert.ok(fire.flanks[0]>tech.flanks[0]);assert.equal(fire.flanks[2],120);
for(const n of [400,4000,30000,50000]){
 const side={inf:n*.45,pike:n*.25,bow:n*.3};
 const r=Battle.simulate({rules:3,mode:'attack',fort:3,seed:173,own:side,enemy:{inf:n/2}});
 assert.equal(r.ownLoss+Core.count(r.ownLeft),n);
 assert.ok(r.sections[0].every((s,j)=>j===1||s.climb<=10));
 console.log('規模',n,r.outcome,r.rounds,r.broken,r.ownLoss,r.enemyLoss);
}
for(let seed=1;seed<=16;seed++){
 reset(seed);load(DevTools.apply(g,0,{op:'army'}).g);
 v.pop+=5;v.buildings.house+=2;v.military.camps=[4];v.stock.cattle=60;v.stock.rice=2000;
 const a={hero:0,units:v.troops,name:'整備軍'};
 army('form',a);
 const cfg={target:'N04',cid:1,kit:{ram:1},cart:3,ammo:45};
 const p=Core.preview(g,v,cfg);
 assert.ok(p.ox>0);const cattle=v.stock.cattle,ammo=v.stock.gunpowder;
 act('march',cfg);assert.equal(v.stock.cattle,cattle-p.ox);assert.equal(v.military.kit.ram,0);
 assert.equal(v.march.ammo,45);
 while(!g.battles.length)next();
 const r=resolve();
 assert.ok(r.artillery[0]>0);
 while(v.march)go(1);
 assert.equal(v.stock.cattle,cattle);
 assert.equal((v.corps[0]?.chest?.stock.gunpowder||0)+v.stock.gunpowder,ammo-45+r.ammoLeft[0]);
 assert.equal(v.military.kit.ram+(r.damaged[0].ram||0),1);
 go(8);assert.equal(v.hurt,0);
 Core.validate(g)
}
console.log('混編砲銃、軍械損耗、傷員、役牛、車夫及多次讀檔通過');
reset();
act('march',{target:'B0',units:v.troops,hero:0});
delete v.march.rules;delete v.military;delete v.corps;
load(g);next();assert.equal(g.battles[0].config.rules,undefined);resolve();go(1);
assert.equal(v.march,null);
console.log('前版在途軍隊可結算並返村');

{
 const army={inf:400000,pike:300000,bow:200000,cav:100000,skill:80,morale:90};
 const battle={rules:3,mode:'field',formation:2,seed:27013,own:{...army},enemy:{...army}};
 const lineup='set.line.0.440.100000.100000.75000.75000.25000.25000.50000.50000.0.0.0.0';
 const battleResult=Battle.simulate(battle);
 assert.deepEqual(Battle.simulate(copy(battle),[{round:0,cmd:lineup}]),battleResult);
 assert.equal(battleResult.ownLoss+Core.count(battleResult.ownLeft),1e6);
 assert.equal(battleResult.enemyLoss+Core.count(battleResult.enemyLeft),1e6);
 assert.throws(()=>Battle.simulate(battle,[{round:0,cmd:lineup.replace('100000','400001')}]),/超過編制/);
 console.log('各百萬人野戰、六位數分翼、超編拒絕與重播通過',battleResult.rounds,battleResult.ownLoss,battleResult.enemyLoss)
}
