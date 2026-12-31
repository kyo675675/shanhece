'use strict';
const assert=require('node:assert/strict');
for(const f of ['data','village','trade','battle','core','dev'])require('../'+f+'.js');
const V=Village,I=Industry;
let g,v;
function reset(options={}){g=Core.newGame({seed:51,...options});v=g.players[0]}
function act(type,args={}){g=Core.apply(g,0,{type,...args}).g;v=g.players[0]}
function manage(op,args={}){act('manage',{op,...args})}
function tick(){act('next',{n:1})}
function boost(k,n=1){for(let i=0;i<n;i++)V.completeBuilding(g,v,{key:k})}
reset();
assert.equal(Object.keys(Register.books).length,190);
assert.equal(Register.roster.length,120);
assert.equal(v.heroes.length,3);assert.equal(v.pop,19);
assert.equal(new Set(v.heroes.map(h=>People.keys.find(k=>h[k]===People.top(h)))).size,3);
const prev=g;act('person',{op:'rename',i:0,name:'雲長·甲'});assert.equal(v.heroes[0].name,'雲長·甲');assert.notDeepEqual(prev,g);
act('person',{op:'host',i:0});assert.throws(()=>act('march',{target:'B0',hero:0,units:{inf:1}}));
act('person',{op:'keep',i:1});const id=v.guests[1].id;v.gold=500000;
for(let j=0;j<8;j++)tick();
assert.ok(v.guests.length>=5);assert.equal(v.guests.find(h=>h.id===id).times,1);
reset();
const h=People.make(g,v,'',Register.roster[g.people.pool.shift()]);
for(const k of People.keys)h[k]=55;h.war=105;h.lead=95;h.skills={陷陣:1,盾將:2};
assert.equal(People.price(h),843750);assert.equal(People.pay(h),180);assert.equal(People.price(h,true),4218750);
v.guests.unshift(h);assert.throws(()=>act('employ',{n:0}));v.gold=900000;
act('employ',{n:0});assert.equal(V.food(v),510);assert.equal(v.gold,56250);
assert.throws(()=>act('person',{op:'rename',i:3,name:'張三'}));
act('person',{op:'dismiss',i:3});assert.equal(g.people.wander[0].h.war,105);
assert.equal(v.album[h.hid].joined,true);
const legacy=structuredClone(g);delete legacy.people;delete legacy.players[0].admin;delete legacy.deposits;
for(const h of legacy.players[0].heroes){delete h.craft;delete h.farm}
Core.validate(legacy);assert.ok(legacy.players[0].heroes.every(h=>h.gov===h.farm&&h.craft===h.int));
reset({sites:[6]});assert.equal(Estate.spec({...v,pop:200000},'wood').cap,5358150);
const before=g.deposits[v.site].stock.wood;v.tech.E=2;tick();assert.ok(g.deposits[v.site].stock.wood<=before+Estate.spec(v,'wood').regen);
reset({sites:[4]});assert.equal(Estate.spec({...v,pop:200000},'iron_ore').cap,768000);
v.pop+=12;v.jobs.extract=2;manage('mine',{n:2,by:true});const spec=Estate.spec(v,'iron_ore'),prevPool=Math.min(spec.cap,g.deposits[v.site].stock.iron_ore+spec.regen);tick();
assert.equal((prevPool-g.deposits[v.site].stock.iron_ore)*2,v.stock.iron_ore);
reset();const wood=v.stock.wood;
act('v.build',{key:'house',n:4});assert.equal(v.stock.wood,wood-200);
tick();manage('cancel',{i:0});assert.equal(v.plans[0].units,1);assert.throws(()=>manage('cancel',{i:0}));
reset();boost('shop');v.pop+=6;v.stock.iron_ore=30;v.stock.coal=10;
act('v.product',{i:0,key:'iron'});act('v.job',{i:0,key:'shop',n:6});act('v.order',{i:0,n:5});tick();
assert.equal(v.stock.iron,1);assert.equal(v.shops[0].batch.left,200);assert.equal(v.stock.iron_ore,24);
g=JSON.parse(JSON.stringify(g));tick();assert.equal(v.stock.iron,3);assert.equal(v.stock.iron_ore,21);
reset();boost('store',3);v.gold=5000;v.heroes[0].gov=60;
manage('role',{i:-2,k:'store'});manage('role',{i:-2,k:'store'});manage('role',{i:0,k:'store'});
I.put(v,'iron',1000,4);manage('rule',{k:'iron',q:4,tol:0,weights:[0,100,0],keep:[0,0,0],target:[0,0,0]});
tick();assert.equal(I.count(v.econ.post,'iron',4),980);tick();assert.equal(v.admin.rules[0].moved,0);
reset();boost('school',5);v.gold=1e9;
assert.throws(()=>act('v.study',{key:'O',hero:0}));
const todo=new Set(Object.keys(Register.books));
while(todo.size){
 let prior=todo.size;
 for(const code of todo){
  const row=Register.books[code],k=code[0];if(!row[4].every(x=>Estate.has(v,x)))continue;
  assert.equal(v.tech[k],+code.slice(1)-1);
  V.act(g,v,{type:'v.study',key:k,hero:0});assert.equal(v.study.work,row[5]);assert.ok(Estate.speed(v,v.study)>0);
  V.completeStudy(g,v,v.study);v.study=null;todo.delete(code)
 }
 assert.ok(todo.size<prior,'科技前置不得循環')
}
assert.ok(Object.keys(Estate.specialty).every(k=>v.tech[k]===10));
assert.equal(Trade.porterLoad(v,-1,1,1,1),550);
reset();boost('school');act('v.study',{key:'B',hero:0});v.study.left=1;tick();assert.equal(v.tech.B,1);assert.equal(Estate.fee(v),57);
reset();v.gold=50000;v.pop+=2;I.put(v,'cattle',3);
const plan={auto:true,title:'重載',place:'home',hero:1,guard:1,porters:1,ox:3,horse:0,cart:3,cash:500,days:1,keep:0,stopLoss:0,trips:1,load:[],route:[{to:'C06',list:[],invest:0}]};
act('t.launch',{plan});assert.equal(v.trade.teams[0].cap,900);assert.equal(I.stock(v,'cattle'),0);
for(let i=0;i<10&&v.trade.teams.length;i++)tick();assert.equal(I.stock(v,'cattle'),3);
reset();boost('field',45);v.pop+=60;v.gold=2e4;
manage('role',{i:-2,k:'field'});manage('role',{i:-2,k:'field'});manage('role',{i:0,k:'field'});
manage('farm',{i:1,n:40,k:'rice',work:1,auto:true});
manage('cropping',{rice:3,soybean:1,hemp:0,herb:0,wheat:0,amount:false});tick();
assert.equal(v.fields.filter(f=>f.auto&&f.crop==='soybean').length,10);
assert.equal(v.fields[0].auto,undefined);
manage('cropping',{rice:0,soybean:0,hemp:0,herb:0,wheat:1500,amount:true});tick();
assert.equal(v.fields.filter(f=>f.crop==='wheat'&&f.auto).length,0);
g.day=90;tick();tick();assert.ok(v.fields.every(f=>!f.auto||!f.workers));
g.day=121;tick();assert.ok(v.fields.some(f=>f.auto&&f.workers&&f.crop==='wheat'));
reset();boost('shop');v.pop+=2;
manage('workshops',{i:0,n:1,k:'rope',work:2,high:true,auto:false});
manage('save',{parts:['sundry_workshop'],title:'繩索',staff:true,materials:true});
const w=v.shops[0],kind=V.recipe(w.key).workshop;
if(kind!=='sundry_workshop')manage('save',{parts:[kind],title:'繩索乙',staff:true,materials:true});
w.workers=0;w.high=false;
manage('apply',{i:v.admin.presets.length-1});
assert.equal(v.shops[0].workers,2);assert.equal(v.shops[0].high,true);
reset();act('v.hire',{n:2});I.put(v,'spear_t1',1);I.put(v,'cloth_armor',1);
assert.equal(Core.draft(v,'pike',1).used,0);assert.throws(()=>act('recruit',{k:'cav',n:1}));
v.tech.M=1;assert.equal(Core.draft(v,'pike',1).used,1);
for(const accept of [true,false]){
 reset({sites:[3,4]});
 const send=(id,op,i=-1,to=1)=>{g=Core.apply(g,id,{type:'person',op,i,to}).g;v=g.players[0]};
 assert.throws(()=>send(0,'transfer',0));
 send(1,'accept');
 const id=v.heroes[0].id;
 send(0,'transfer',0);
 assert.equal(v.trade.teams[0].people,4);
 assert.ok(V.busy(v,0)&&V.busy(v,1));
 if(!accept)send(1,'accept');
 g=JSON.parse(JSON.stringify(g));
 for(let j=0;j<60&&v.trade.teams.length;j++){
   tick();g=Core.apply(g,1,{type:'next',n:1}).g;v=g.players[0]
 }
 assert.equal(v.traders,0);assert.equal(v.trade.teams.length,0);
 assert.equal(v.heroes.length,accept?2:3);
 assert.equal(g.players[1].heroes.length,accept?4:3);
 assert.equal(g.players.flatMap(p=>p.heroes).filter(h=>h.id===id).length,1);
}
reset({seed:772});g.towns.N04.men=100;g.towns.N04.arm=Arsenal.seed(100,g.towns.N04.owner);
act('march',{hero:0,target:'N04',units:{inf:1}});
for(let i=0;i<30&&!g.battles.length;i++)tick();
act('result',{battle:g.battles[0].id,orders:[]});
assert.equal(v.heroes[0].captive.town,'N04');assert.equal(People.pay(v.heroes[0]),0);
assert.ok(V.busy(v,0));v.gold=500000;
const ransom=People.price(v.heroes[0],true);
act('person',{op:'rescue',i:0});assert.equal(v.gold,500000-ransom);
assert.throws(()=>act('person',{op:'rescue',i:0}));
g=JSON.parse(JSON.stringify(g));
for(let j=0;j<20&&v.heroes[0].captive;j++)tick();
assert.ok(!V.busy(v,0)&&People.pay(v.heroes[0])>0);
console.log('整合測試通過 · 全190卷前置、七維、人事、舊檔、資源池、批量工程、連續製作、分級倉管與重車返村。')
