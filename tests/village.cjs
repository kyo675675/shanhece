'use strict';
const assert = require('node:assert/strict');
require('../data.js');
require('../village.js');
global.Core={
  check(ok,msg){if(!ok) throw new Error(msg);},
  escape(s){return String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');},
  log(g,v,text,kind){g.events.push({day:g.day,text,kind});},
  rand(g){g.seed=(Math.imul(1664525,g.seed)+1013904223)>>>0;return g.seed/4294967296;}
};
const V=Village;
function world(seed=7){
  const g={day:1,seed,events:[]};
  const v={pop:19,gold:2800,morale:80,fame:50,stock:{...Data.stock},hurt:0,traders:0,march:null,
    troops:{inf:2,bow:0,pike:0,cav:0,siege:0},heroes:[{name:'徐子明',int:75},{name:'江越',int:90},{name:'阿錦',int:63}]};
  V.init(g,v);
  function day(n=1){
    while(n--){
      V.tick(g,v);
      assert.ok(V.idle(v)>=0 && v.pop<=V.housing(v),'人口必須對帳');
      assert.ok(Object.values(v.stock).every(q=>Number.isInteger(q)&&q>=0),'庫存為非負整數');
      assert.ok(Object.values(v.stock).reduce((x,y)=>x+y,0)<=V.capacity(v),'庫存不得溢出');
      assert.ok(v.gold>=0&&Number.isFinite(v.gold));
      g.day++;
    }
  }
  const action=(type,p={})=>V.act(g,v,{type:'v.'+type,...p});
  return {g,v,day,action};
}
{
  const {g,v,day}=world();
  g.day=91;
  v.stock={rice:V.capacity(v)};v.buffer.rice=1500;
  day(10);
  assert.equal(v.cold,0,'滿倉時當日樵薪仍可直接送戶');
  assert.equal(v.balance[0].hearth,5);
  v.jobs.wood=0;
  day();
  assert.equal(v.cold,5,'無樵夫且無柴炭時不能無中生有');
}
{
  const {v,action}=world();
  assert.equal(V.idle(v),0);
  assert.equal(V.food(v),540);
  for(let i=0;i<28;i++)assert.equal(V.eat(v,19),19);
  assert.equal(V.food(v),8);
  assert.equal(V.eat(v,19),8);
  action('hire',{n:4});assert.equal(V.idle(v),4);
  v.traders=1;v.march={hero:0,count:1};v.troops.inf--;v.hurt++;
  assert.equal(V.idle(v),2);
  assert.equal(V.need(v),20);
  const before=JSON.stringify(v);
  for(const [cmd,p] of [['hire',{n:-1}],['crop',{i:99,key:'rice'}],['tax',{n:1}],['job',{key:'__proto__',n:1}],['release',{key:'wood',n:0}],['edict',{hero:0,key:'works'}],['build',{key:'constructor'}]]){
    assert.throws(()=>action(cmd,p));
    assert.equal(JSON.stringify(v),before);
  }
}
{
  const {g,v,day,action}=world();
  action('job',{key:'hunters',n:-1});
  day(2);assert.equal(v.jobs.hunters,4);
  assert.equal(V.idle(v),1);
  action('job',{key:'hunters',n:1});
  action('limit',{n:0});
  const old=Core.rand;let draws=[.2,.5,0,.6];
  Core.rand=()=>draws.shift();day();
  assert.equal(v.jobs.hunters,4);assert.equal(v.missing,1);assert.equal(v.sick.length,1);
  action('hire',{n:1});Core.rand=()=>.5;
  day();assert.equal(v.jobs.hunters,5);assert.equal(v.missing,0);
  day(5);assert.equal(v.sick.length,0);assert.equal(V.idle(v),1);
  const copy=JSON.stringify(v);V.tick({...g,day:g.day-1},v);
  assert.equal(JSON.stringify(v),copy);
  Core.rand=old;
}
{
  const {v,action,day}=world();
  v.pop=100;v.buildings.house=25;v.stock={rice:1300};
  for(const n of [20,20,15,20,20,15]){
    action('tax',{n});day();
    v.taxBook=JSON.parse(JSON.stringify(v.taxBook));
  }
  assert.equal(v.balance.reduce((n,t)=>n+t.tax,0),11000);
  assert.equal(v.balance.reduce((n,t)=>n+t.levy,0),-2);
  assert.equal(v.taxBook[20],1);
  action('tax',{n:10});day();
  assert.equal(v.taxBook[20],1);
}
{
  const {v,day}=world();
  v.buildings.store=3;v.stock={rice:1800};v.jobs.hunters=0;v.fields[3].workers=0;
  for(let i=1;i<=90;i++){v.morale=i<90?89:90;day();}
  assert.equal(v.lastHarvest.goods.rice,3*880);
  assert.equal(v.lastHarvest.goods.hemp,0);
  assert.equal(v.lastHarvest.day,90);
  day(30);assert.equal(v.fields[0].days,0);
  day();assert.equal(v.fields[0].days,1);
}
{
  const {v,g,day,action}=world();
  action('hire',{n:2});
  action('build',{key:'shop'});
  action('build',{key:'school'});
  action('job',{key:'builders',n:1});day(7);
  assert.equal(v.buildings.school,1);
  action('study',{key:'farm',hero:0});
  assert.throws(()=>action('edict',{key:'till',hero:0}));
  action('edict',{key:'till',hero:1});
  action('product',{key:'oil',i:0});
  action('job',{key:'shop',i:0,n:1});
  action('order',{i:0,n:1});
  v.stock={rice:500,hemp:1600,wood:1400};
  day();
  assert.equal(v.stock.hemp,1597);
  assert.ok(v.shops[0].batch);
  assert.throws(()=>action('product',{i:0,key:'rope'}));
  day();assert.equal(v.stock.oil,1);
  day(5);assert.equal(v.tech.farm,1);assert.equal(V.busy(v,0),false);
  const before=JSON.stringify(v);
  for(const tab of ['stock','farm','policy','build']){
    const html=V.view(g,v,tab,{});
    assert.ok(html.length>500 && !/undefined|NaN|\[object Object\]/.test(html));
  }
  assert.equal(JSON.stringify(v),before);
}
{
  const {v,day,action}=world();
  action('build',{key:'ranch'});day(7);
  v.stock.cattle=2;action('hire',{n:3});
  assert.throws(()=>action('breed',{key:'cattle'}),/保留口糧/);
  action('reserve',{n:5});action('breed',{key:'cattle'});
  assert.equal(v.stock.cattle,0);day(24);assert.equal(v.stock.cattle,3);
  assert.equal(v.barn.length,0);
}
{
  const {g,v,day,action}=world();
  v.stock={wood:200,rice:V.capacity(v)-200};
  v.buffer={rice:120,herb:5};
  delete v.bufferPaused; // 既有存檔仍自動補入
  assert.match(action('release',{key:'wood',n:50}),/暫存補入 50 件，空位增加 0，現餘 0 位/);
  assert.equal(v.buffer.rice,70);
  assert.equal(V.free(v),0);
  action('bufferMode',{paused:true});
  assert.match(action('release',{key:'wood',n:50}),/暫存補入 0 件，空位增加 50，現餘 50 位/);
  assert.equal(V.free(v),50);
  assert.equal(JSON.parse(JSON.stringify(v)).bufferPaused,true);
  day();
  assert.deepEqual(v.buffer,{rice:70,herb:5});
  const html=V.view(g,v,'stock');
  assert.match(html,/恢復補入/);
  const code=html.match(/onclick="(if\(confirm\([^"]+v\.discardBuffer[^"]+)"/)[1].replaceAll('&quot;','"');
  const click=new Function('confirm','UI',code);
  const ui={act:cmd=>V.act(g,v,cmd)};
  const before=JSON.stringify(v);
  click(()=>false,ui);
  assert.equal(JSON.stringify(v),before,'取消丟棄不應送出命令');
  for(const p of [{key:'rice',n:1},{key:'rice',n:71,confirmed:true},{key:'herb',n:-1,confirmed:true},{key:'__proto__',n:1,confirmed:true}]){
    assert.throws(()=>action('discardBuffer',p));
  }
  assert.throws(()=>action('bufferMode',{paused:1}));
  assert.equal(JSON.stringify(v),before);
  const stock=structuredClone(v.stock);
  click(()=>true,ui);
  assert.equal(v.buffer.rice,20);
  assert.deepEqual(v.stock,stock,'只丟棄暫存，倉內物品保持原樣');
  action('discardBuffer',{key:'herb',n:5,confirmed:true});
  assert.deepEqual(v.buffer,{rice:20});
  const free=V.free(v),moved=Math.min(free,20);
  assert.match(action('bufferMode',{paused:false}),new RegExp('本次入庫 '+moved+' 件'));
  assert.equal(v.stock.rice,stock.rice+moved);
  assert.equal(V.free(v),free-moved);
  assert.equal(v.buffer.rice||0,20-moved);
  assert.match(V.view(g,v,'stock'),/暫停補入/);
}
console.log('村落測試通過。人口、口糧、獵隊、課稅、出勤、倉儲暫存、工坊、政令、科技、畜牧與四頁渲染。');
{
  const {g,v,day,action}=world();
  assert.match(V.view(g,v,'farm'),/獵戶 5 → 4，出勤隊數 1 → 0/);
  assert.match(action('job',{key:'hunters',n:-1}),/出勤隊數 1 → 0/);
  action('job',{key:'hunters',n:1});action('rotate',{i:0,key:'herb'});
  day(90);
  assert.equal(v.lastHarvest.fields[0].crop,'rice');
  assert.equal(v.lastHarvest.fields[0].days,90);
  assert.equal(v.fields[0].crop,'herb');
  assert.match(V.view(g,v,'farm'),/逐田收成/);
  assert.throws(()=>action('rotate',{i:0,key:'hemp'}));
  action('repeat');assert.equal(v.fields[0].crop,'rice');
}
{
  const {g,v,day,action}=world();
  v.buildings.school=2;v.gold=20000;
  action('study',{key:'gewu',hero:1});
  const after=v.gold;
  action('study',{key:'gewu',hero:0});assert.equal(v.gold,after);
  assert.throws(()=>action('study',{key:'farm',hero:2}));
  assert.equal(V.unavailable(v,1),true);
  day();const progress=v.study.left;
  action('dismissStudy',{key:'gewu',hero:0});
  action('dismissStudy',{key:'gewu',hero:1});
  day();assert.equal(v.study.left,progress);
  const gold=v.gold;
  action('study',{key:'gewu',hero:2});assert.equal(v.gold,gold);
  action('study',{key:'craft',hero:1});
  assert.equal(v.studies.length,1);
  assert.match(V.view(g,v,'policy'),/合研/);
  day(9);assert.equal(v.study,null);assert.equal(v.tech.gewu,1);assert.equal(v.tech.craft,1);
  v.tech.craft=5;
  assert.throws(()=>action('study',{key:'craft',hero:1}),/格物院等級/);
}
{
  const {v,day,action}=world();
  action('edict',{key:'craft',hero:0});
  action('edict',{key:'herding',hero:1});
  action('edict',{key:'routes',hero:2});
  assert.equal(V.busy(v,2),true);assert.equal(V.unavailable(v,2),false);
  assert.throws(()=>action('edict',{key:'research_fast',hero:2}));
  day();assert.equal(v.balance[0].policyCost,95);assert.equal(V.effective(v,'herding'),true);
  v.trade={teams:[{hero:1}]};
  assert.equal(V.unavailable(v,1),true);assert.equal(V.effective(v,'herding'),false);
  day();assert.equal(v.balance[0].policyCost,75);assert.equal(v.balance[0].tax,(v.pop-1)*15);
  v.trade.teams=[];day();assert.equal(V.effective(v,'herding'),true);
  action('edict',{key:'off',previous:'herding'});
  assert.equal(V.effective(v,'herding'),false);assert.equal(V.effective(v,'routes'),true);
  action('edict',{key:'medicine',hero:1});
  assert.equal(V.effective(v,'medicine'),false);day();assert.equal(V.effective(v,'medicine'),true);
}
{
  const {v,day,action}=world();
  action('hire',{n:2});
  v.shops=[0,1].map(()=>({key:'rope',workers:1,target:0,batch:null,fresh:true}));
  for(const i of [0,1])action('restock',{i,n:1});
  const hemp=v.stock.hemp;
  day(3);assert.equal(v.stock.rope,1);assert.equal(v.stock.hemp,hemp-1);
  action('release',{key:'rope',n:1});day();assert.equal(v.stock.rope,1);
  assert.equal(v.stock.hemp,hemp-2);
  const w=v.shops[0],wood=v.stock.wood;
  action('product',{i:0,key:'oil'});assert.equal(w.refit.days,14);assert.equal(v.stock.wood,wood-35);
  assert.throws(()=>action('product',{i:0,key:'iron'}));
  action('pauseShop',{i:0,paused:true});day(3);assert.equal(w.refit.days,14);
  action('pauseShop',{i:0,paused:false});
  action('edict',{key:'craft',hero:2});day(7);assert.equal(w.key,'oil');assert.equal(w.refit,null);
  action('order',{i:0,n:1});day(2);assert.equal(v.stock.oil,1);
  assert.equal(v.stock.hemp,hemp-5);
}
{
  const {g,v,day,action}=world();
  v.buildings.school=5;v.gold=10000000;
  // 高階測試固定院級與預算，以正式指令逐卷研發。世界戰役另測。
  for(const key of ['farm','craft','gewu','trade','war']){
    for(let rank=1;rank<=10;rank++){
      action('study',{key,hero:1});
      let n=0;while(v.study&&n++<60)day();
      assert.equal(v.tech[key],rank);
    }
    assert.throws(()=>action('study',{key,hero:1}));
  }
  assert.equal(V.bonus(v,'war'),5);
  assert.equal(V.bonus(v,'trade'),10);
  for(const tab of ['stock','farm','policy','build']){
    const html=V.view(g,v,tab);
    assert.ok(!/NaN|undefined|Infinity/.test(html));
    for(const [,src] of html.matchAll(/(?:onclick|onchange)="([^"]+)"/g))new Function(src.replaceAll('&quot;','"'));
  }
}
console.log('輪作、獵戶警示、合研、政令離村、工坊庫存與改裝、五十卷科技測試通過。');
{
  // 兩路出征、一名外傷兵、一支商隊各自占用人員，主將不得重複扣除。
  const {g,v,day,action}=world();
  action('hire',{n:4});
  action('edict',{key:'till',hero:1});
  v.troops.inf=0;
  v.march={hero:0,count:1,id:1};
  v.wings=[{hero:1,count:2,id:2}];
  v.hurt=1;v.wounded=[{away:2,n:1,days:6}];
  v.traders=1;v.trade={teams:[{hero:2}]};
  assert.equal(V.idle(v),1);
  assert.equal(V.need(v),15);
  for (const i of [0,1,2])assert.ok(V.unavailable(v,i));
  assert.match(V.view(g,v,'farm'),/行軍士卒<\/span><b>3<\/b>/);
  assert.match(V.view(g,v,'farm'),/出征將領<\/span><b>2<\/b>/);
  assert.throws(()=>action('edict',{key:'craft',hero:1}));
  day();
  assert.equal(v.balance[0].tax,15*15);assert.equal(v.balance[0].meal,15);
  assert.equal(V.effective(v,'till'),false);
  v.march=null;v.troops.inf++;
  assert.equal(V.need(v),17);assert.equal(V.idle(v),1);
  assert.equal(V.unavailable(v,0),false);
  assert.equal(V.unavailable(v,1),true);
  v.wings=[];v.troops.inf+=2;v.wounded[0].away=false;
  assert.equal(V.need(v),21);assert.equal(V.idle(v),1);
  assert.equal(V.unavailable(v,1),false);
  assert.equal(V.busy(v,1),true);
  day();assert.equal(V.effective(v,'till'),true);
  assert.equal(v.balance[0].tax,21*15);
}
console.log('多路行軍、帶隊將領、在外傷員、商隊、返村與政令暫離核算通過。');
