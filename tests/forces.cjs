'use strict';
const assert=require('node:assert/strict');
for(const f of ['data','village','trade','battle','core'])require('../'+f+'.js');
function campaign(){
 let g=Core.newGame({mode:'long',seed:872031});
 return {get g(){return g},get v(){return g.players[0]},
  act(type,params={}){
   const snap=JSON.stringify(g);
   const r=Core.apply(g,0,{type,...params});
   assert.equal(JSON.stringify(g),snap);g=JSON.parse(JSON.stringify(r.g));
   Core.validate(g);return r.text
  },
  until(day){while(g.day<day||g.battles.length){
   if(g.battles.length)this.act('result',{battle:g.battles[0].id,orders:[]});
   else this.act('next',{n:1})
  }}
 }
}
{
 const c=campaign(),initial=structuredClone(c.v.stock);
 for(let i=0;i<3;i++){
  c.act('march',{target:'B2',hero:0,units:c.v.troops});c.act('recall');
 }
 assert.deepEqual(c.v.stock,initial);
 assert.equal(c.v.gold,2800);assert.equal(c.g.day,1);
 c.act('march',{target:'B0',hero:0,units:{inf:1}});
 c.act('next',{n:1});
 c.act('result',{battle:c.g.battles[0].id,orders:[{round:0,cmd:'line'},{round:1,cmd:'retreat'}]});
 assert.equal(c.v.heroes[0].xp,0);
 c.until(3);
 assert.equal(c.v.camps[0],4);
}
{
 const c=campaign();c.act('v.hire',{n:4});assert.throws(()=>c.act('recruit',{k:'pike',n:4}));
 c.v.tech.M=1;Industry.put(c.v,'spear_t1',1);Industry.put(c.v,'cloth_armor',2);c.act('recruit',{k:'pike',n:4});
 assert.equal(Village.idle(c.v),0);
 const j=Core.offers(c.g,c.v).find(j=>j.men===0);
 c.act('march',{target:'B0',hero:0,units:{pike:2}});
 assert.throws(()=>c.act('march',{target:'B1',hero:0,units:{pike:1}}));
 c.act('march',{target:j.id,hero:1,units:{pike:2}});
 c.act('march',{target:'B2',hero:2,units:{inf:2}});
 assert.equal(Core.armies(c.v).length,3);
 assert.equal(Village.idle(c.v),0);assert.equal(Village.need(c.v),14);
 assert.throws(()=>c.act('march',{target:'B1',hero:2,units:{inf:1}}));
 c.until(2);assert.equal(c.v.march.back,true);
 assert.equal(c.v.wings[0].hero,1);assert.equal(c.v.wings[0].left,3);
 c.until(10);
 assert.equal(c.v.jobsDone,1);
 assert.equal(Core.armies(c.v).length,0);
 assert.equal(c.v.wounded.filter(w=>w.away).length,0);
 c.until(17);assert.equal(c.v.hurt,0);
 assert.equal(Core.count(c.v.troops)+Village.idle(c.v),c.v.pop-17);
 const campaigns=campaign();campaigns.act('v.hire',{n:4});
 campaigns.act('recruit',{k:'inf',n:4});
 campaigns.act('march',{target:'J0K0',hero:0,units:campaigns.v.troops});
 campaigns.until(10);
 assert.ok(campaigns.v.replays.some(r=>r.config.name.includes('商隊護送')));
}
{
 const c=campaign(),start=structuredClone(c.v.stock);
 c.act('equip',{k:'inf',from:0,n:2});
 assert.deepEqual(c.v.ranks.inf,[0,2,0,0]);
 assert.equal(c.v.stock.shield_t1,0);assert.equal(c.v.stock.cloth_armor,0);
 assert.throws(()=>c.act('equip',{k:'inf',from:1,n:1}));
 c.act('disband',{k:'inf'});c.act('disband',{k:'inf'});
 assert.deepEqual(c.v.stock,start);
}
{
 const c=campaign();
 assert.throws(()=>c.act('levy',{from:'C06',target:'N04',n:15}));
 c.act('v.hire',{n:4});c.act('v.tax',{n:20});c.until(10);c.act('v.tax',{n:15});c.act('works',{target:'C06'});c.until(21);
 assert.equal(c.g.towns.C06.works,1);
 c.act('supply',{target:'C06'});c.until(50);assert.equal(c.v.merit,9);
 c.until(100);assert.ok(c.v.fame>=100);
 const home=c.g.towns.C06;
 // 原守軍也要驗證確實抵達。不預設十八人必能破城。
 let actual=Core.apply(c.g,0,{type:'levy',from:'C06',target:'N04',n:18}).g;
 const id=actual.wars.find(x=>x.legacy&&x.from==='C06').id;
 while(actual.day<107||actual.battles.length){
  const b=actual.battles[0];
  actual=Core.apply(actual,0,b?{type:'result',battle:b.id,orders:[]}:{type:'next',n:1}).g;
  if(actual.day<=106)assert.ok(actual.wars.some(x=>x.id===id))
 }
 assert.ok(!actual.wars.some(x=>x.id===id));Core.validate(actual);
 // 固定守軍數，隔離經濟成長對此抵達日測試的影響。
 const guard=c.g.towns.N04;guard.men=3;guard.arm=Arsenal.seed(3,guard.owner);guard.last=100;
 c.act('levy',{from:'C06',target:'N04',n:18});
 assert.equal(c.g.towns.C06.men,home.men-18);
 assert.equal(c.g.towns.C06.grain,home.grain-126);
 c.until(106);assert.notEqual(c.g.towns.N04.owner,1);
 c.until(107);assert.equal(c.g.towns.N04.owner,1);
}
console.log('三隊遠征、委託、原物退糧、撤退經驗、傷員歸建、裝備回收、驛道及國戰抵達通過。')
