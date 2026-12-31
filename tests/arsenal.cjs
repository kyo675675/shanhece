'use strict';
const assert=require('node:assert/strict');
for(const f of ['data','village','trade','battle','core'])require('../'+f+'.js');
const world=()=>Core.newGame({mode:'long',seed:27013});
{
 let g=world();const before=structuredClone(g.players[0]);
 const army=a=>g=Core.apply(g,0,{type:'army',k:'inf',tier:1,...a}).g;
 army({op:'muster',groups:2});assert.equal(g.players[0].gold,before.gold);
 assert.throws(()=>army({op:'demote',n:3}));
 army({op:'demote',n:2});assert.deepEqual(g.players[0].stock,before.stock);
 assert.deepEqual(g.players[0].ranks,before.ranks);
 army({op:'demote',tier:0,n:2});assert.equal(Village.idle(g.players[0]),Village.idle(before)+2)
}
{
 let g=world(),v=g.players[0];v.jobs.wood=0;v.stock.wood=1;v.raid.arrival=1;v.raid.men=5;
 g=Core.apply(g,0,{type:'next',n:1}).g;
 const b=g.battles[0];
 assert.equal(b.config.own.issued.wood,1);assert.equal(b.standby.inf,1);assert.equal(b.config.own.inf,1);
 g=Core.apply(g,0,{type:'result',battle:b.id,orders:[]}).g;
 assert.ok(g.players[0].troops.inf>=1);Core.validate(g)
}
{
 const g=world(),t=g.towns.C02,p=t.district;
 p.tech.M=0;p.train=0;p.wood=500;p.stock={iron_ore:500};p.lots={};
 Arsenal.train(g,t,3);assert.equal(p.train,0);
 Industry.put(p,'sword_t1',3,4);Industry.put(p,'shield_t1',3);
 Arsenal.train(g,t,3);assert.equal(p.train,0);
 Industry.put(p,'cloth_armor',1);const money=t.treasury;
 Arsenal.train(g,t,3);assert.equal(t.treasury,money-95);
 assert.equal(p.train.n,1);assert.equal(p.train.day,g.day+7);
 assert.deepEqual(Arsenal.kit(p.train.arm),Core.gear.inf[1]);
 assert.equal(p.stock.sword_t1,2);assert.equal(p.train.arm.lots.sword_t1[3],1);
 const a=Arsenal.empty();Arsenal.join(a,p.train.arm);const b=Arsenal.take(a,1);
 assert.deepEqual(Arsenal.kit(a),{});assert.equal(b.lots.sword_t1[3],1);
 assert.throws(()=>Arsenal.take(a,1));assert.ok(Arsenal.battle({groups:{inf3:1}}).power.inf>Arsenal.battle(b).power.inf);
}
{
 const g=world(),t=g.towns.C02,p=t.district;
 const a={groups:{inf1:100}},left=Core.army(),spare={stock:{}};
 const fatal=Arsenal.casualties(a,left,spare,p,6,true);
 assert.deepEqual([fatal,p.hurt,p.captured],[40,40,20]);
 const reserve=t.levies;
 Arsenal.recover(t,8);assert.equal(p.hurt,40);
 Arsenal.recover(t,9);assert.equal(p.hurt,25);
 Arsenal.recover(t,11);assert.equal(p.hurt,25);Arsenal.recover(t,14);Arsenal.recover(t,15);
 assert.equal(p.hurt,0);assert.equal(t.levies-reserve,40);
 for(const k in Core.gear.inf[1])assert.equal(p.broken[k]+spare.stock[k]+40,100);
}
{
 const g=world(),t=g.towns.C02,p=t.district,w={arm:Arsenal.seed(40,1)},loot={stock:{}};
 p.tech.M=9;p.stock={};p.lots={};
 for(const [k,n] of Object.entries({cannon:1,iron_armor:5,gunpowder:14}))Industry.put(p,k,n);
 Arsenal.battery(t,w);w.ammo=Arsenal.rounds(t,w.arm,1);
 assert.equal(w.ammo,14);assert.equal(p.stock.gunpowder||0,0);
 const f=Arsenal.field(w);assert.equal(f.siege,5);assert.equal(f.artillery,1);
 f.siege--;Arsenal.fieldLoss(w,f,loot,p);
 assert.equal(loot.stock.cannon,1);assert.equal(loot.stock.iron_armor,5);
 assert.equal(Arsenal.field(w).siege,0);assert.equal(Core.count(Arsenal.units(w.arm)),39)
}
{
 const g=Core.newGame({mode:'long',seed:27013}),t=g.towns.C02,p=t.district;
g.day=84;for(const a of Nation.cities(g)){const d=a.district;d.cart=d.food=d.wood=0;d.stock={};d.lots={}}
p.food=100*p.pop;p.cart=3;p.ox=5;const before=p.food,keep=Nation.reserve(g,t);Fronts.close(g);const c=g.state.convoys[0];
 assert.ok(c);assert.equal(c.k,'rice');assert.ok(before<p.pop*150);
 assert.equal(before-p.food,c.n+c.fleet.food);assert.ok(p.food>=keep);
 const d=g.towns[c.to].district,n=c.n,paid=n*c.price,cash=d.gold;
 g.day=c.due;Fronts.close(g);assert.equal(d.food,n);assert.equal(d.gold,cash-paid);
 g.day=c.due;Fronts.close(g);assert.equal(p.busy,0);assert.equal(p.cart,3);assert.equal(p.ox,5);
}
{
 const g=world(),t=g.towns.C02;
 delete g.state.arsenal;delete t.arm;Core.validate(g);
 const snapshot=structuredClone(t.arm);Core.validate(g);assert.deepEqual(t.arm,snapshot);
 t.arm.groups.inf1++;assert.throws(()=>Core.validate(g),/軍械/);
}
console.log('缺裝、部分領裝、品質、砲組、傷亡回補、保糧線、往返及舊檔檢查通過。');
