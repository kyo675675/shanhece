// 日序、里程和事件通知由測試替身控制。商隊、村莊、報價、物品均用正式模組。
'use strict';
const assert=require('node:assert/strict');
require('../data.js');
require('../village.js');
require('../trade.js');
globalThis.Core={
  check(ok,text){if(!ok) throw new Error(text)},
  rand(g){g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0; return g.seed/2**32},
  escape:s=>s.replaceAll('"','&quot;'),
  dist(g,a,b){const A=g.towns[a],B=g.towns[b]; return Math.max(1,Math.ceil(Math.hypot(A.x-B.x,A.y-B.y)/2))},
  log(g,v,text,kind){g.log.push({v:v.id,text,kind})}
};
const setup=(n=1,seed=4321)=>{
  const g={day:1,seed,players:[],towns:structuredClone(Data.towns),log:[]};
  for(let id=0;id<n;id++){
    const v={id,name:'村'+id,home:'C01',pop:19,stock:structuredClone(Data.stock),gold:2800,morale:80,fame:50,traders:0,
      hurt:0,troops:{inf:2,bow:0,pike:0,cav:0,siege:0},heroes:[{name:'陸昭'},{name:'沈衡'},{name:'蘇瑤'}]};
    g.players.push(v);Village.init(g,v);
  }
  Trade.init(g);
  return [g,...g.players];
};
const send=(g,v,a)=>Trade.act(g,v,{...a,type:'t.send'});
const days=(g,n)=>{for(let i=0;i<n;i++){Trade.tick(g);g.day++}};
const buy={mode:'buy',from:'C01',key:'rice',qty:100};
const oldRandom=Core.rand;
{
  const [g,v]=setup();
  const untouched=JSON.stringify(g);
  for(const tPrefs of [{},{tab:'market'},{tab:'ledger'},{mode:'sell'},{mode:'buy'},{mode:'run',from:'C04',to:'A01',qty:12,key:'rice'}]){
    const html=Trade.view(g,v,'trade',{tPrefs});
    assert.ok(!/undefined|NaN|Infinity/.test(html));
    for(const [,code] of html.matchAll(/(?:onclick|onchange)="([^"]+)"/g)){
      // 編譯自產事件程式以查錯，不讀取外部輸入。
      new Function(code.replaceAll('&quot;','"'));
    }
  }
  for(const bad of [{qty:0},{qty:-1},{qty:NaN},{mode:'run',to:'C01'},{key:'__proto__'},{from:'toString'},{guard:12},{ox:6},{trips:-2}]){
    assert.throws(()=>send(g,v,{...buy,...bad}));
  }
  assert.equal(JSON.stringify(g),untouched);
  const d=Trade.openings(g,v)[0];
  assert.ok(d&&!d.error&&d.net>0);
  Core.rand=()=>.99;
  send(g,v,d.p);
  assert.equal(v.traders,1);assert.equal(v.pop,20);assert.equal(Village.idle(v),0);
  assert.equal(v.gold,2800-d.out);
  const mid=Math.ceil(d.days/2);
  days(g,mid);
  const saved=JSON.parse(JSON.stringify(g));
  days(g,d.days-mid);days(saved,d.days-mid);
  assert.deepEqual(g,saved);
  assert.equal(v.traders,0);assert.equal(Village.idle(v),1);assert.equal(v.trade.teams.length,0);
  assert.equal(v.gold,2800+d.net-60);
  assert.equal(v.trade.net,d.net);
  assert.equal(g.markets[d.p.from].out[d.p.key],d.q);
  assert.equal(g.markets[d.p.to].in[d.p.key],d.q);
  console.log('首單',d.p.from,d.p.to,Data.items[d.p.key].name,d.q,'件，往返',d.days,'日，現金差額',d.net,'文，另付安置費 60 文');
}
{
  const orders=[{id:1,seat:0,want:8},{id:2,seat:1,want:8}];
  assert.deepEqual(Trade.allocate(orders,10),[5,5]);
  assert.deepEqual(Trade.allocate(orders,9),[5,4]);
  assert.deepEqual(Trade.allocate([...orders].reverse(),9),[4,5]);
  assert.deepEqual(Trade.allocate(orders,9,1),[4,5]);
  assert.deepEqual(Trade.allocate([{...orders[0],want:2},orders[1]],10),[2,8]);
  assert.deepEqual(Trade.allocate([{...orders[0],required:6},orders[1]],10),[0,8]);
  assert.deepEqual(Trade.allocate([{...orders[0],want:3},orders[1],{id:3,seat:0,want:5}],9),[3,4,2]);
  const [g,a,b]=setup(2);
  g.markets.C01.volume=67;
  for(const v of [a,b]) send(g,v,{...buy,qty:8});
  g.players.reverse();days(g,2);
  assert.equal(g.markets.C01.out.rice,10);
  for(const v of [a,b]){assert.equal(v.stock.rice,425);assert.equal(v.stock.fresh_meat,59);assert.equal(v.stock.hemp,88)}
}
{
  const [g,v]=setup();
  const before=v.stock.rice,d=Trade.plan(g,v,buy);
  send(g,v,buy);
  v.stock.wood+=Village.free(v);
  days(g,d.days);
  assert.equal(v.stock.rice,before);
  assert.equal(v.trade.stash.rice,100);
  v.stock.wood-=30;days(g,1);
  assert.equal(v.trade.stash.rice,70);
  assert.equal(v.stock.rice,before+30);
  v.stock.wood-=500;days(g,1);
  assert.equal(v.trade.stash.rice,undefined);
  assert.equal(v.stock.rice,before+100);
}
{
  const [g,v]=setup();
  const sale={...buy,mode:'sell',key:'hemp',qty:90,ox:5,horse:5};
  const d=Trade.plan(g,v,sale);
  send(g,v,sale);
  const c=v.trade.teams[0];
  assert.equal(c.feed,15*d.days);
  assert.equal(c.cargo.hemp,90);assert.equal(v.stock.hemp,0);
  assert.equal(Village.food(v),540-d.food-d.feed);
  Trade.act(g,v,{type:'t.stop',id:c.id});
  days(g,d.days);
  assert.equal(v.stock.hemp,90);
  assert.equal(v.gold,2800-60-d.cost);
}
{
  const [g,v]=setup();
  const p={...buy,trips:3,qty:8,invest:1};
  send(g,v,p);
  days(g,6);
  assert.equal(v.trade.trips,3);
  assert.equal(v.stock.rice,420+24);assert.equal(v.stock.fresh_meat,57);
  assert.equal(g.markets.C01.capital,3);
  const size=g.markets.C01.volume;
  days(g,25);
  assert.equal(g.markets.C01.volume,size+270);
  assert.equal(g.markets.C01.out.rice,undefined);
  assert.equal(v.trade.links.C01.capital,3);
}
{
  const [g,v]=setup();
  Core.rand=()=>0;
  send(g,v,buy);
  days(g,2);
  assert.ok(v.trade.loss>0);
  assert.equal(v.traders,0);
  assert.ok(v.stock.rice<520&&v.stock.rice>420);
  assert.equal(v.trade.trips,1);
}
Core.rand=oldRandom;
console.log('商行測試通過。');

// 親營商隊與委任共用當日市集。以只在測試內取消劫掠的方式核對每一筆錢貨。
const pack=(g,v,p={})=>Trade.act(g,v,{type:'t.pack',to:'C01',cash:900,days:10,...p});
const go=(g,v,c,action)=>Trade.act(g,v,{id:c.id,...action});
const manualHTML=(g,v,prefs={})=>{
  const html=Trade.view(g,v,'trade',{tPrefs:{tab:'manual',...prefs}});
  assert.ok(!/undefined|NaN|Infinity/.test(html));
  for(const [,code] of html.matchAll(/(?:onclick|onchange)="([^"]+)"/g))new Function(code.replaceAll('&quot;','"'));
  return html;
};
function book(g,v,c,k,n,buy){
  const html=manualHTML(g,v,{mBuy:k,mSell:k,mBuyQty:n,mSellQty:n}).replaceAll('&quot;','"');
  const a=Array.from(html.matchAll(/UI\.act\((\{"type":"t\.order"[^}]+\})\)/g),m=>JSON.parse(m[1])).find(a=>a.buy===buy&&a.key===k);
  assert.ok(a,'畫面應有可操作限價貨單 '+k);
  assert.equal(a.n,n);
  go(g,v,c,a);return a.limit;
}
Core.rand=()=>.99;
{
  const [g,v]=setup();
  const before=JSON.stringify(g);
  assert.ok(manualHTML(g,v).includes('帶隊啟程'));
  for(const opts of [{k0:'__proto__',n0:5},{k0:'rice',n0:280,k1:'rice',n1:280},{hero:7},{cash:0,ox:0,days:90},{cash:-1},{porters:1.2},{to:'unknown'}]){
    assert.throws(()=>pack(g,v,opts));
    assert.equal(JSON.stringify(g),before);
  }
  pack(g,v,{k0:'wood',n0:40,k1:'stone',n1:15,hero:0});
  const c=v.trade.teams[0];
  assert.equal(v.traders,1);assert.equal(c.people,2);
  assert.equal(c.cargo.wood,40);assert.equal(v.stock.wood,220);
  assert.equal(v.stock.stone,125);
  assert.equal(c.endurance,12);
  assert.ok(manualHTML(g,v).includes('前往'));
  assert.throws(()=>pack(g,v,{hero:0}));
  days(g,1);
  assert.equal(c.city,'C01');
  assert.equal(c.endurance,11);
  go(g,v,c,{type:'t.lock',key:'wood'});
  assert.throws(()=>book(g,v,c,'wood',10,false));
  go(g,v,c,{type:'t.lock',key:'wood'});
  const sale=book(g,v,c,'wood',10,false);
  const purchase=book(g,v,c,'rice',18,true);
  assert.throws(()=>book(g,v,c,'rice',18,true));
  assert.throws(()=>go(g,v,c,{type:'t.sail',home:true}));
  const saved=JSON.parse(JSON.stringify(g));
  days(g,1);days(saved,1);assert.deepEqual(g,saved);
  assert.equal(c.cargo.wood,30);assert.equal(c.cargo.rice,18);
  assert.equal(c.cash,900+10*sale-18*purchase);
  const oldCash=c.cash;
  go(g,v,c,{type:'t.lock',key:'rice'});
  assert.throws(()=>go(g,v,c,{type:'t.restock',n:3}));
  assert.equal(c.cash,oldCash);assert.equal(c.cargo.rice,18);
  go(g,v,c,{type:'t.lock',key:'rice'});
  go(g,v,c,{type:'t.restock',n:3});
  assert.equal(c.cargo.rice,9);
  assert.equal(c.cash,oldCash-3*c.wage);
  assert.equal(c.endurance,13);
  const to='C02';
  go(g,v,c,{type:'t.sail',to});
  assert.equal(c.city,null);
  days(g,c.left);
  assert.equal(c.city,to);
  assert.ok(manualHTML(g,v).includes('停靠中'));
  go(g,v,c,{type:'t.sail',home:true});
  const arrival=g.day+c.left-1;
  days(g,c.left);
  assert.equal(v.traders,0);assert.equal(Village.idle(v),1);assert.equal(v.trade.teams.length,0);
  assert.equal(v.stock.wood,250);assert.equal(v.stock.stone,140);
  assert.equal(v.gold,2800-60-900+oldCash-c.wage*arrival);
  console.log('親營商隊混載、保貨、兩種貨品交割、補給、改道、返村、存讀及將領人力核算通過。');
}
{
  const [g,a,b]=setup(2);
  g.markets.C01.volume=67;
  pack(g,a,{days:2});days(g,1);
  const c=a.trade.teams[0],unit=book(g,a,c,'rice',8,true);
  send(g,b,{...buy,qty:8});
  g.players.reverse();days(g,1);
  assert.equal(c.cargo.rice,5);assert.equal(b.trade.teams[0].cargo.rice,5);
  assert.equal(g.markets.C01.out.rice,10);
  days(g,2);
  assert.equal(a.trade.teams.length,0);
  assert.equal(a.traders,0);
  assert.equal(a.gold,2800-60-4*c.wage-5*unit);
}
{
  const [g,v]=setup();
  pack(g,v,{days:5});
  days(g,1);
  const c=v.trade.teams[0];
  const buy=book(g,v,c,'rice',160,true);days(g,1);
  const sell=book(g,v,c,'rice',160,false);days(g,1);
  assert.ok(buy>=sell);assert.ok(c.cash<=900);
  go(g,v,c,{type:'t.sail',home:true});days(g,1);
  assert.ok(v.trade.net<=0);
  console.log('親營／委任同城分配、補給底線自動折返及同城當季買回防套利通過。');
}
Core.rand=oldRandom;
// 交易前核對未交割買單的預留錢、貨位；賣單不能臨時充作備用金。
{
  const [g,v]=setup();
  Core.rand=()=>.99;
  pack(g,v,{cash:30,k0:'wood',n0:10,days:3});
  const c=v.trade.teams[0];
  days(g,1);
  book(g,v,c,'wood',8,false);
  book(g,v,c,'rice',8,true);
  const copy=JSON.stringify(c);
  assert.throws(()=>go(g,v,c,{type:'t.order',key:'stone',n:10,buy:true,limit:7}));
  assert.equal(JSON.stringify(c),copy);
  go(g,v,c,{type:'t.cancel'});
  assert.equal(c.cargo.wood,10);assert.equal(c.cash,30);
  days(g,1);
  assert.equal(c.cash,30);
  assert.equal(c.cargo.rice,undefined);
  assert.throws(()=>go(g,v,c,{type:'t.sail',to:'__proto__'}));
}
{
  const [g,v]=setup();
  Core.rand=()=>.99;
  v.tech.trade=10;
  v.edict={key:'routes',hero:1,paid:true};
  v.otherEdicts=[{key:'invest',hero:2,paid:true}];
  const d=Trade.plan(g,v,{...buy,invest:1,hero:0});
  assert.equal(d.cap,390);
  send(g,v,d.p);
  assert.equal(v.traders,1);
  assert.equal(Village.busy(v,0),true);
  assert.equal(Village.need(v),18);
  assert.throws(()=>send(g,v,d.p));
  days(g,2);
  assert.equal(Village.busy(v,0),false);
  assert.equal(v.traders,0);
  assert.equal(g.markets.C01.development,1.4);
  assert.equal(v.trade.links.C01.influence,1.25);
}
Core.rand=oldRandom;
console.log('商隊與政令、研究、將領派遣及保留款對帳通過。');
