'use strict';
// 模組結算用固定種子，會改動世界的正式指令另以 Core.apply 測試。
const assert=require('node:assert/strict');
for(const f of ['data','village','trade','battle','core','dev']) require('../'+f+'.js');
const T=Trade,I=Industry,E=Economy,clone=structuredClone,all=Object.values;
let g,v;
function reset(o={}){g=Core.newGame(o);v=g.players[0]}
function act(type,args={},id=0){const out=Core.apply(g,id,{type,...args});g=out.g;v=g.players[0];return out.text}
function tradeDays(n=1){for(let j=0;j<n;j++){T.tick(g);Core.validate(g);g.day++}}
function safeFail(fn,pattern){const s=JSON.stringify(g);assert.throws(fn,pattern);assert.equal(JSON.stringify(g),s)}
function shut(){for(const p of g.players)p.econ.nextDispatch=1e8}
function transfer(from,to,k,n,q=0){act('t.transfer',{from,to,lines:[{k,n,q}]})}
function post(k,buy,n,pct=100,q=2,opts={}){act('t.post',{k,buy,n,pct,q,...opts})}
function at(to,list=[],invest=0){return {to,list,invest}}
function line(k,n,buy,pct,q=0){return {k,n,buy,pct,q}}
function route(stops,extra={}){
 return {title:'千帆',auto:true,place:'home',hero:-1,guard:0,porters:1,ox:1,horse:0,cash:850,days:8,keep:0,stopLoss:2,trips:1,load:[],route:stops,...extra}
}
function convoy(){return v.trade.teams[0]}
function launch(p,id=0){act('t.launch',{plan:p},id)}
function checkStock(b,k,n,q=0){assert.equal(I.count(b,k,q),n,k+' 品質 '+q);assert.equal(I.sum(I.distribution(b,k)),I.stock(b,k))}
function remain(){return v.econ.post}
function buyer(n=10000){return {seat:1,cargo:{},cash:n,cap:50000,food:0,feed:0,lots:{}}}
reset();
// 舊檔不改動貨物和將領名冊，缺少品質者為二階。
const before=clone(v.stock),money=v.gold,seed=g.seed;
delete g.economy;delete v.econ;delete v.lots;delete v.jobs.extract;
Core.validate(g);Core.validate(g);assert.equal(g.seed,seed);assert.equal(v.gold,money);assert.deepEqual(v.stock,before);
for(const k of Object.keys(before))checkStock(v,k,before[k],2);
assert.equal(Object.keys(g.economy.fame).length,10);
assert.equal(I.materials.includes('iron_ore'),true);
assert.deepEqual(I.rates.slice(1),[70,100,130,170,220,300]);
for(const k of Object.keys(Data.items))assert.ok(all(g.towns).some(t=>t.owner&&t.mills[k]),k+' 缺少 NPC 產地');
console.log('舊存檔銜接、經濟亂數隔離、139 種商品均有競爭產地。');

reset();
I.put(v,'wood',6,5);
transfer('home','post','gold',800);transfer('home','post','wood',6,5);
checkStock(remain(),'wood',6,5);checkStock(v,'wood',260,2);
safeFail(()=>act('t.transfer',{from:'home',to:'post',lines:[{k:'gold',n:50},{k:'wood',n:1,q:5}]}),/不足/);
safeFail(()=>transfer('home','home','wood',10),/不符/);
act('t.rule',{from:'home',to:'post',k:'wood',q:2,low:20,target:40,keep:235});
act('t.rule',{from:'post',to:'camp',k:'wood',q:2,low:10,target:15,keep:0});
safeFail(()=>act('t.rule',{from:'camp',to:'home',k:'wood',q:0,low:10,target:20,keep:0}),/循環/);
tradeDays();checkStock(remain(),'wood',25,2);checkStock(v.econ.camp,'wood',0);
tradeDays();checkStock(v.econ.camp,'wood',15,2);
const rule=v.econ.rules[0].id;act('t.ruleAction',{op:'toggle',id:rule});
I.put(v,'wood',100);tradeDays();checkStock(remain(),'wood',10,2);
act('t.ruleAction',{op:'toggle',id:rule});tradeDays();checkStock(remain(),'wood',40,2);
reset({sites:[0,1]});shut();
transfer('home','post','gold',1000);transfer('home','post','wood',60);
const room=I.free(v,'post');
post('wood',false,10,150);post('wood',false,15,100);post('wood',false,10,100);
assert.equal(I.free(v,'post'),room);checkStock(remain(),'wood',25);
safeFail(()=>post('wood',true,10,110),/交叉/);
const c=buyer();assert.equal(E.match(g,v,c,'wood',2,true,18,6),18);assert.equal(c.cash,10000-18*4);
assert.deepEqual(v.econ.orders.map(x=>x.left),[10,7]);
for(const o of v.econ.orders)act('t.withdraw',{id:o.id});
checkStock(remain(),'wood',42);
const total=remain().gold;post('wood',true,20,125);
assert.equal(remain().gold,total-100);
assert.equal(E.match(g,v,c,'wood',2,false,7,4),7);assert.equal(c.cash,10000-72+35);
act('t.withdraw',{id:v.econ.orders[0].id});assert.equal(remain().gold,total-35);
post('wood',false,30,0,0,{auto:true,trigger:45});
assert.equal(E.match(g,v,c,'wood',2,true,8,5),8);
assert.equal(E.match(g,v,c,'wood',2,true,50,5),11);
checkStock(remain(),'wood',30);assert.equal(v.econ.orders[0].active,false);
post('wood',true,25,0,0,{auto:true,trigger:15});transfer('post','home','wood',20);
assert.equal(E.match(g,v,c,'wood',2,false,40,3),15);checkStock(remain(),'wood',25);
safeFail(()=>post('wood',true,40,0,0,{auto:true,trigger:5}),/保留量/);
console.log('多行調撥原子性、跨庫循環阻擋、來源保留、價時順序、部分交割撤單與持續補庫通過。');

// 產線按開工時的品質扣料，粗製材料不會直接變成高階產品。
reset();act('v.hire',{n:4});act('v.extract',{key:'iron_ore'});act('v.job',{key:'extract',n:1});
v.shops.push({key:'charcoal',workers:1,target:1,fresh:false,batch:null});v.buildings.shop++;
const low=I.grades(g,v,'charcoal',100,1);assert.equal(I.sum(low),100);assert.equal(I.sum(low.slice(2)),0);
const high=I.grades(g,v,'charcoal',100,5);assert.equal(I.sum(high.slice(0,3)),0);
I.put(v,'wood',6,5);act('v.quality',{i:0,field:'high',n:1});act('v.quality',{i:0,field:'minQ',n:5});
safeFail(()=>act('v.quality',{i:0,field:'maxQ',n:2}),/最低階/);
act('next',{n:1});assert.ok(v.stock.iron_ore>0);assert.equal(v.shops[0].batch.source,5);
act('v.quality',{i:0,field:'high',n:0});act('v.quality',{i:0,field:'minQ',n:1});
act('next',{n:1});assert.equal(v.shops[0].batch,null);assert.equal(I.sum(I.distribution(v,'charcoal').slice(3)),1);
assert.ok(v.econ.skills.iron_ore&&v.econ.skills.wood&&v.econ.skills.stone&&v.econ.skills.clay);
const filters=I.planInput(v,{key:'iron',minQ:3},{coal:1,iron_ore:3});assert.ok(filters.shortages.length>0);
reset();v.buildings.store=3;
for(let i=0;i<90;i++){Village.tick(g,v);g.day++}
assert.ok(v.econ.skills.rice.made>0&&v.econ.skills.fresh_meat.made>0);assert.ok(I.distribution(v,'rice').filter(Boolean).length>=2);
for(const k of Object.keys(v.stock))checkStock(v,k,v.stock[k]);
reset({sites:[0,1]});shut();
for(const key of ['clay','iron_ore']){
 const a=v.econ.skills[key]={...I.newSkill(),level:100,work:14000,days:3,first:1,five:I.needFive(key)};
 g.day=30;I.honor(g,v,key,a);assert.ok(!g.economy.fame[key]);
 g.day=31;I.honor(g,v,key,a);I.honor(g,g.players[1],key,a);
 assert.equal(g.economy.fame[key].owner,'P0');
 assert.ok(I.grades(g,v,key,1000)[5]>0);assert.equal(I.grades(g,g.players[1],key,1000)[5],0)
}
const crowns=clone(g.economy.fame);
for(g.day=31;g.day<=960;g.day+=30)T.tick(g);
assert.ok(Object.keys(g.economy.fame).length>20);
for(const k in crowns)assert.deepEqual(g.economy.fame[k],crowns[k]);
console.log('農田、獵戶、採礦、工坊上下限與換料、NPC 成長、同村多名產與跨季唯一性通過。');

// 來訪車隊實際帶出城貨，已在交易所交割的部分不得再次手動結算。
reset();transfer('home','post','wood',30);transfer('home','post','gold',1200);
post('wood',false,10,1);post('cotton',true,5,250);
tradeDays();
const incoming=v.econ.transit[0],arrival=incoming.arrive,origin=incoming.origin;
assert.ok(incoming.cargo.cotton>5);const listed=incoming.cargo.cotton;
tradeDays(arrival-g.day+1);
const merchant=v.econ.visitors[0];assert.equal(merchant.depart-merchant.arrive,2);
assert.equal(v.econ.orders.length,0);checkStock(remain(),'cotton',5,2);
checkStock(merchant,'cotton',listed-5);checkStock(merchant.back,'wood',10);
const unit=E.merchantQuote(merchant,'cotton',2,true),bill={id:merchant.id,place:'home',lines:[{k:'cotton',q:2,n:1,buy:true,unit}]};
safeFail(()=>act('t.visit',{...bill,lines:[...bill.lines,...bill.lines]}),/合併/);
act('t.visit',bill);checkStock(v,'cotton',1,2);checkStock(v.econ.visitors[0],'cotton',listed-6);
tradeDays(2);safeFail(()=>act('t.visit',bill),/離開/);tradeDays(3);
assert.equal(g.markets[origin].out.cotton,6);assert.equal(g.markets[origin].in.wood,10);
const watch={};let together=0;
for(let day=0;day<120;day++){
 tradeDays();const a=v.econ.visitors;if(a.length>1)together++;
 for(const c of a)if(c.arrive===g.day-1){if(watch[c.origin])assert.ok(c.arrive-watch[c.origin]>=10);watch[c.origin]=c.arrive}
}
assert.ok(together&&Object.keys(watch).length>=3);
console.log('來訪先撮合後手動、重複列單回滾、離村與原城回補、同村多隊及來訪間隔通過。');

reset();shut();
const stops=[at('C01',[line('cotton_cloth',7,true,130)]),at('C05',[line('cotton_cloth',7,false,55)])];
launch(route(stops,{trips:2,stopLoss:0}));const duration=convoy().endurance;
assert.equal(v.econ.fleet.length,1);assert.equal(v.trade.trips,0);
tradeDays(1);safeFail(()=>act('t.sail',{id:convoy().id,home:true}),/接手/);
tradeDays(duration-1);assert.equal(g.halt,false,'委任正常續派不因預留回程補給打斷推進');assert.equal(v.trade.trips,1);assert.equal(convoy().p.trips,1);
tradeDays(duration);assert.equal(v.trade.teams.length,0);assert.equal(v.trade.trips,2);assert.equal(v.traders,0);
for(const bill of v.econ.results){
 assert.ok(bill.buy&&bill.sales);
 assert.equal(bill.net,bill.sales-bill.buy-bill.fee-bill.capital-bill.loss);
 assert.equal(bill.fee,bill.days*(4+4));
 assert.ok(bill.margin<=bill.net)
}
const fleet=v.econ.fleet[0];act('t.launch',{id:fleet.id});tradeDays();act('t.pauseRoute',{id:convoy().id});
assert.equal(convoy().auto,false);
const x=Voyages.quote(g,v,convoy(),'rice',2,true),id=convoy().id;
act('t.order',{id,key:'rice',q:2,buy:true,n:9,limit:x.unit});
tradeDays();checkStock(convoy(),'rice',9,2);act('t.lock',{id,key:'rice'});
safeFail(()=>act('t.restock',{id,n:1}),/不夠|不足/);
act('t.lock',{id,key:'rice'});act('t.restock',{id,n:2});checkStock(convoy(),'rice',5,2);
act('t.remember',{id});assert.equal(v.econ.fleet.at(-1).plan.route[0].list[0].k,'rice');
act('t.sail',{id,home:true});tradeDays();assert.equal(v.trade.trips,3);
reset();shut();launch(route([at(v.home,[line('wood',12,true,1)])],{stopLoss:2,trips:0}));
tradeDays(6);assert.equal(v.trade.trips,2);assert.equal(v.econ.fleet[0].status,'已達停損');
reset();shut();launch(route(stops));act('t.turnBack',{id:convoy().id});tradeDays(2);assert.equal(v.trade.trips,1);assert.equal(v.econ.results[0].buy,0);
reset();shut();const m=g.markets[v.home],bank=buyer();
const b=T.bid(g,v,v.home,'wood');I.put(bank,'wood',420);E.cityMove(g,v.home,bank,'wood',420,2,false);
assert.ok(T.bid(g,v,v.home,'wood')<b);assert.equal(E.state(m,'wood'),'飽和');
for(const k in Data.items)for(let q=1;q<7;q++)assert.ok(T.gradeQuote(g,v,v.home,k,true,-1,q)>=T.gradeQuote(g,v,v.home,k,false,-1,q));
launch(route([at(v.home,[],2)],{cash:1100}));tradeDays(3);assert.equal(v.trade.links[v.home].capital,2);
assert.equal(v.econ.results[0].capital,1000);
console.log('委任首發、兩城循環、保留價與停損、接手與折返、補給與保貨、記錄商路、入股及飽和通過。');

// 盟村委任和親營走同一份村口訂單，品質隨貨，錢貨不重複發放。
for(const auto of [true,false]){
 reset({sites:[0,1]});shut();I.put(v,'wood',15,4);transfer('home','post','wood',15,4);
 post('wood',false,10,105,4);
 const trip=route([at('P0',[line('wood',7,true,150,4)])],{auto,days:3,cash:600});
 launch(trip,1);const days=g.players[1].trade.teams[0].left;tradeDays(days);
 if(!auto){
  const guest=g.players[1],team=guest.trade.teams[0];
  const q=Voyages.quote(g,guest,team,'wood',4,true);assert.equal(q.room,10);
  act('t.order',{id:team.id,key:'wood',q:4,n:7,buy:true,limit:q.unit},1)
 }
 tradeDays();const a=g.players[1].trade.teams[0];assert.equal(v.econ.orders[0].left,3);
 checkStock(a,'wood',7,4);assert.equal(remain().gold+a.cash,600);
 if(!auto)act('t.sail',{id:a.id,home:true},1);tradeDays(days);checkStock(g.players[1],'wood',7,4);
 act('t.withdraw',{id:v.econ.orders[0].id});checkStock(remain(),'wood',8,4)
}
reset();shut();
act('v.hire',{n:4});I.put(v,'spear_t1',1,4);I.put(v,'cloth_armor',1,4);
transfer('home','camp','gold',1000);transfer('home','camp','spear_t1',1,4);transfer('home','camp','cloth_armor',1,4);transfer('home','camp','rice',200);
v.tech.M=1;const villageMoney=v.gold;act('t.armyBank');act('recruit',{k:'pike',n:1});
assert.equal(v.gold,villageMoney);assert.equal(v.econ.camp.stock.spear_t1,0);
act('disband',{k:'pike'});checkStock(v.econ.camp,'spear_t1',1,4);
act('march',{hero:0,target:'B0',units:{inf:2}});assert.equal(v.march.fromCamp,true);assert.equal(v.gold,villageMoney);
act('t.armyBank');act('recall');assert.equal(v.gold,villageMoney);assert.equal(v.econ.camp.stock.rice,200);
const orig=JSON.stringify(g);const test=DevTools.apply(g,0,{op:'item',k:'tea',dest:'shop',q:5,n:8}).g;
assert.equal(JSON.stringify(g),orig);checkStock(test.players[0].econ.post,'tea',8,5);
console.log('盟村手動與委任、軍營收支、兵械品質、返程原庫、開發者獨立測試通過。');

// 同一張貨單兩種品質不能因第一筆推高價格而拒絕第二筆。
reset();shut();
launch(route([at(v.home)],{auto:false,cash:2200}));tradeDays();
const clothing=g.markets[v.home],good='cotton_cloth';
const goods=E.cityLots(clothing,good);
assert.ok(goods[0]&&goods[1]);
for(const q of [1,2]){
 const price=Voyages.quote(g,v,convoy(),good,q,true);
 act('t.order',{id:convoy().id,key:good,q,n:3,buy:true,limit:price.unit})
}
tradeDays();for(const q of [1,2])checkStock(convoy(),good,3,q);

// 貨單列序不同也必須合併競買，同日兩村各得一半。
reset({sites:[0,1]});shut();
for(let j=0;j<2;j++){
 const p=g.players[j],a=route([at('C01')],{auto:false,cash:1200,days:25});
 launch(a,j)
}
tradeDays(Math.max(...g.players.map(p=>p.trade.teams[0].left)));
const market=g.markets.C01;market.out.wood=T.supply(market,'wood')-10;
for(const j of [0,1]){
 const p=g.players[j],a=p.trade.teams[0];
 for(const k of j?['wood']:['rice','wood'])act('t.order',{id:a.id,key:k,q:2,n:10,buy:true,limit:Voyages.quote(g,p,a,k,2,true).unit},j)
}
tradeDays();for(const p of g.players)checkStock(p.trade.teams[0],'wood',5,2);
reset();act('v.grainDays',{n:180});v.buildings.store=6;I.put(v,'rice',6400);
act('next',{n:1});assert.equal(v.fields[0].days,0);assert.equal(v.fields[3].days,1);
act('v.grainDays',{n:0});act('next',{n:1});assert.equal(v.fields[0].days,1);
console.log('同日多階鎖價、跨村不同列序競買、秋收控產與復耕通過。');


