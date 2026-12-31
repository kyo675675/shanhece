'use strict';
const assert=require('node:assert/strict');
for(const name of ['data','village','trade','battle','core'])require('../'+name+'.js');
let g=Core.newGame({seed:27013,sites:[0,1],mode:'long'});
const cmd=(i,a)=>{g=Core.apply(g,i,{type:'league',...a}).g};
function days(n){
 const end=g.day+n;
 while(g.day<end){
  if(g.battles.length){const b=g.battles[0];cmd(b.actor,{type:'result',battle:b.id,orders:[]});continue}
  const step=[5,3,1].find(q=>q<=end-g.day);
  for(const p of g.players)cmd(p.id,{type:'next',n:step})
 }
}
assert.deepEqual([0,9,10,29,30,59,60,99,100,199,200].map(merit=>League.rank({merit})),[1,1,2,2,3,3,4,4,5,5,6]);
const bill={op:'bill',kind:'make',target:'C06',k:'iron',power:5};
assert.throws(()=>cmd(0,bill));
g.players[1].merit=99;Core.earn(g,g.players[1],'job',1);
cmd(1,{type:'state',op:'right',target:'C02',k:'army',permanent:false});
assert.equal(League.total(g.players[1]),100);
cmd(0,{op:'ask',k:'rice',n:50});
cmd(1,{op:'send',id:1,n:50});
assert.equal(League.gap(g,g.league.calls[0]),0);
assert.throws(()=>cmd(1,{op:'send',id:1,n:1}));
cmd(0,{op:'ask',k:'troops',n:4,target:'C01'});
assert.throws(()=>cmd(1,{op:'send',id:2,n:4,right:77}));
cmd(1,{op:'send',id:2,n:4,right:1});
assert.equal(League.gap(g,g.league.calls[1]),0);
cmd(1,{op:'plan',target:'N04',from:'C06',day:15,role:'主攻'});
assert.match(League.view(g,g.players[0],(h,b)=>h+b),/主攻/);
g=JSON.parse(JSON.stringify(g));
days(20);
assert.deepEqual(g.league.calls.map(r=>r.done),[50,4]);
assert.equal(g.league.stats[1].grain,50);
assert.equal(g.league.stats[1].help,2);
g.players[0].merit=100;
cmd(0,bill);const id=g.league.bills[0].id;
cmd(1,{...bill,k:'coal'});cmd(0,{op:'vote',kind:'make',id});
cmd(1,{op:'bill',kind:'trade',target:'C06',from:'C01',k:'rice',power:4});
cmd(1,{op:'bill',kind:'war',target:'N04',power:4});
assert.equal(g.league.active.length,0);days(10);
assert.equal(g.league.active.find(x=>x.kind==='make').k,'iron');
assert.ok(League.priority(g,'make',g.towns.C06,'iron'));
assert.ok(League.priority(g,'trade',g.towns.C06,'rice','C01'));
assert.ok(League.priority(g,'war',g.towns.N04));
assert.equal(g.league.bills.length,0);
const snap=JSON.parse(JSON.stringify(g)),v=g.players[1];
for(const t of Object.values(g.towns).filter(x=>x.owner===snap.towns.N04.owner))Fronts.transfer(g,t,1,true);
const report=g.league.history.at(-1).report;
assert.equal(report[1].grain,50);assert.equal(v.merit,snap.players[1].merit);
assert.match(League.view(g,v,(h,b)=>h+b),/聯合作戰紀錄/);
g=snap;g.players[1].merit=200;cmd(0,bill);cmd(1,{...bill,power:6,k:'coal'});
cmd(0,{op:'bill',kind:'make',target:'A01',k:'coal',power:0});
League.resolve(g);assert.equal(g.league.active.find(b=>b.kind==='make').k,'coal');assert.ok(g.league.decisions.some(x=>x.result.includes('沒有對應')));
// 同級逆序案，先投票的議案不能被後送覆蓋。
g=Core.newGame({sites:[0,1,2]});for(const p of g.players)p.merit=100;
const attack={op:'bill',kind:'war',target:'A01',second:'A02',power:5};
cmd(0,attack);cmd(2,{op:'vote',id:1,kind:'war'});
cmd(1,{...attack,target:'A02',second:'A01'});
League.resolve(g);assert.equal(g.league.active[0].target,'A01');
assert.ok(League.priority(g,'war',g.towns.A01)>League.priority(g,'war',g.towns.A02));
g.towns.A01.owner=1;assert.ok(League.priority(g,'war',g.towns.A02)>0);
console.log('五村地位、供糧與援軍實到、存讀、跨季議決、製造商路與戰史測試通過');
