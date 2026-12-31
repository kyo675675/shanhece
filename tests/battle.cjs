'use strict';
/* node game/tests/battle.cjs
   依戰役使用的同一個入口重建固定種子的戰場，無需瀏覽器。 */
const assert = require('node:assert/strict');
require('../battle.js');
const {simulate} = globalThis.Battle;
function army(inf,extra={}) {
  return {inf,pike:0,cav:0,bow:0,siege:0,gun:0,tech:0,skill:75,morale:80,...extra};
}
function setup(seed,fort,n=40,m=20) {
  return {seed,mode:fort?'attack':'field',fort,own:army(n),enemy:army(m)};
}
const cmd=(round,cmd)=>({round,cmd});
const copy=x=>JSON.parse(JSON.stringify(x));
function check(cfg,r){
  for(const who of ['own','enemy']){
    let diff=0;
    for(const [k,n] of Object.entries(r[who+'Left'])){
      assert(Number.isInteger(n)&&n>=0&&n<=cfg[who][k]);
      diff+=cfg[who][k]-n;
    }
    assert.equal(diff,r[who+'Loss']);
  }
  assert(r.rounds>=0&&r.rounds<=80);
  assert(['win','loss','draw','retreat'].includes(r.outcome));
  assert(r.wall>=0&&r.wall<=240);
  assert.equal(r.wall,r.gateLeft);
  r.sections.forEach((lanes,i)=>{
    const who=i?'enemy':'own',u=cfg[who];
    assert(r.ammoLeft[i]>=0&&r.ammoLeft[i]<=(u.ammo??u.gun*5));
    if(!lanes.length)return;
    assert.equal(lanes.length,3);
    const total=k=>lanes.reduce((n,l)=>n+l[k],0);
    assert.equal(total('loss'),r[who+'Loss']);
    assert.equal(total('initial'),total('left')+total('loss'));
    assert(lanes.every(l=>l.climb>=0&&l.climb<=10&&l.climb<=l.left));
  });
  assert(r.shotsLeft.every(q=>q>=0&&q<=14));
}

const sample=setup(420,3);
sample.own=army(20,{bow:7,pike:5,cav:2,siege:1});
const script=[cmd(0,'wing'),cmd(1,'volley'),cmd(6,'guard')];
const before=copy([sample,script]);
const a=simulate(sample,script);
assert.deepEqual(a,simulate(copy(sample),copy(script)));
assert.deepEqual(before,[sample,script]);
check(sample,a);
assert.equal(simulate(sample,[cmd(0,'retreat')]).ownLoss,0);
assert.equal(simulate(sample,[cmd(0,'line'),cmd(2,'retreat')]).outcome,'retreat');
assert.equal(simulate(setup(42,1,0,15)).outcome,'loss');
assert.equal(simulate(setup(42,1,10,0)).outcome,'win');
assert.equal(simulate(setup(42,0,0,0)).outcome,'draw');
for(const bad of [[cmd(1,'rush')],[cmd(1,'line')],[cmd(-1,'drum')],[cmd(1,'toString')],
  [cmd(1,'guard'),cmd(1,'guard')],[cmd(1,'guard'),cmd(2,'volley')],Array(82).fill(cmd(1,'drum'))]){
  assert.throws(()=>simulate(sample,bad));
}
assert.throws(()=>simulate(setup(33,1),[cmd(1,'volley')]));
const bows=setup(56,3,1,40);
bows.own=army(0,{bow:20});
assert.equal(simulate(bows).wall,240,'弓箭不破門');
const last=setup(72,3);
last.own=army(0,{bow:4,morale:100});
last.enemy=army(2,{skill:24,morale:100});
const q=simulate(last,[cmd(14,'retreat')]);
assert.equal(q.shotsLeft[0],1);
assert.throws(()=>simulate(last,[cmd(14,'volley')]),'僅剩一輪箭矢不可加射');
const small=simulate(setup(9,3,1,1));
check(setup(9,3,1,1),small);
for(let seed=1;seed<=400;seed++){
  const cfg=setup(seed,seed%4);
  cfg.own=army(seed%13,{pike:seed%6,cav:seed%17,bow:seed%7,siege:seed%4,tech:seed%6});
  cfg.enemy=army(seed%29,{pike:seed%5,cav:seed%3,bow:seed%11,siege:seed%2});
  if(seed%3===0)cfg.mode='defend';
  const r=simulate(cfg);check(cfg,r);assert.deepEqual(simulate(cfg),r);
}
const N=1000;
function trials(n,fort,def=false,upgrade={},version=1){
  let win=0,loss=0,draw=0,atGate=0;
  for(let seed=1;seed<=N;seed++){
    const cfg=setup(seed,fort,n);
    cfg.formation=version;
    Object.assign(cfg.own,upgrade);
    if(def){cfg.mode='defend';[cfg.own,cfg.enemy]=[cfg.enemy,cfg.own]}
    const r=simulate(cfg);
    check(cfg,r);
    if(r.outcome==='draw')draw++;
    else if((r.outcome==='win')!==def)win++;
    else loss++;
    atGate+=r.lossAtGate;
  }
  return {n,fort,win:win/N,loss:loss/N,draw:draw/N,atGate:atGate/N};
}
const field=trials(20,0);
assert(Math.abs(field.win-field.loss)<.08&&field.draw<.22,'同兵力野戰，雙方勝率應相近');
const matrix=[10,20,25,30,35,40,50,60,80].map(n=>trials(n,3));
for(let i=1;i<matrix.length;i++)assert(matrix[i].win>=matrix[i-1].win,'增加兵力不應使攻方整體勝率下降');
const wall=matrix.find(x=>x.n===40);
assert(wall.win>.35&&wall.win<.65&&wall.atGate>10,'三級城防前的攻城損失與勝率');
assert(Math.abs(wall.win-trials(40,3,true).win)<.08,'鏡像攻守');
const gates=[1,2,3].map(f=>trials(30,f));
assert(gates[0].win>gates[1].win&&gates[1].win>gates[2].win);
assert(trials(40,3,false,{tech:3}).win>wall.win);
assert(trials(37,3,false,{siege:3}).atGate<wall.atGate);
console.log('刀盾兵，雙方統率 75、士氣 80、科技 0，無軍令。每列 1,000 種子，敵方 20 人。');
console.table([field,...gates.slice(0,2),...matrix]);
console.log('戰鬥重播、軍令、兵員帳、射擊、攻守與兵力趨勢檢查通過');

// 三段戰線的重播、部署合法性與兵員守恆。
const tactical=(seed,f=3,n=40,m=20)=>({...setup(seed,f,n,m),formation:2});
function arrange(up,down,stop=0,mask=440){
  return cmd(0,['set','line',stop,mask,up,down,...Array(10).fill(0)].join('.'));
}
const battle=tactical(420);
const orders=[arrange(10,10),cmd(1,'move1'),cmd(5,'rush')];
const stacked=simulate(battle,orders);
assert.deepEqual(stacked,simulate(copy(battle),copy(orders)));
assert.equal(stacked.sections[0][1].moved>=5,true);
assert.throws(()=>simulate(battle,[arrange(16,25)]));
assert.throws(()=>simulate(battle,[arrange(10,10,34)]));
assert.throws(()=>simulate(battle,[arrange(0,0,25,4096)]));
assert.throws(()=>simulate(battle,[arrange(0,0,0,65)]));
assert.throws(()=>simulate(battle,[cmd(1,arrange(10,10).cmd)]));
assert.throws(()=>simulate(battle,[arrange(0,0),cmd(1,'move1')]));
assert.throws(()=>simulate(battle,[cmd(1,'move3')]));
const first=simulate(battle,[arrange(30,5),cmd(6,'retreat')]);
assert.deepEqual(first.sections[0].map(l=>l.landed),[3,0,1]);
assert.equal(first.sections[0][1].left+first.sections[0][1].loss,5);
const centered=simulate(battle,[arrange(0,0),cmd(6,'retreat')]);
assert.equal(centered.sections[0][1].contact,20,'中門同時接敵不得超過二十人');
const shifted=simulate(battle,[arrange(0,0),cmd(5,'move0'),cmd(6,'retreat')]);
assert.equal(shifted.sections[0][0].moved,20);
assert.equal(shifted.sections[0][0].contact,0,'當輪調援者不能同時登牆接戰');
const unhurt=simulate({...battle,gate:50},[cmd(0,'retreat')]);
assert.equal(unhurt.gateLeft,50);
const broken=simulate({...battle,gate:1},[cmd(6,'retreat')]);
assert.equal(broken.broken,6);
assert.equal(broken.gateLeft,0);
assert.equal(simulate({...battle,gate:0}).gateLeft,0);
assert.equal(simulate({...bows,formation:2}).gateLeft,240);
assert.equal(simulate(tactical(42,1,0,15)).outcome,'loss');
const routed=simulate(tactical(45,3,30,45),[arrange(6,6,25)]);
assert.equal(routed.outcome,'retreat');
assert(routed.ownLoss>=8);
assert.equal(simulate({...battle,mode:'defend'},[arrange(6,6,25)]).stop,0);
const pursued=tactical(22,0,80,1);
pursued.enemy=army(1,{cav:36,bow:12});
assert(simulate(pursued,[cmd(6,'retreat')]).chaseLoss>0);
const gun=tactical(87,0,40,45);
gun.own.gun=12;gun.own.ammo=15;
assert.deepEqual(simulate(gun,[cmd(3,'retreat')]).ammoLeft,[15,0]);
assert.deepEqual(simulate(gun,[cmd(4,'retreat')]).ammoLeft,[3,0]);
assert.deepEqual(simulate(gun,[cmd(6,'retreat')]).ammoLeft,[0,0]);
gun.own=army(0,{gun:35,ammo:0});
assert(simulate(gun).enemyLoss>0,'火藥用盡仍可近戰');
assert.equal(simulate({...gun,own:{...gun.own,power:{gun:0}}}).enemyLoss,0);
let rearLoss=0,frontLoss=0;
for(let seed=1;seed<=1000;seed++){
  const cfg=tactical(seed,seed%4);
  cfg.own=army(seed%13,{pike:seed%6,cav:seed%17,bow:seed%7,siege:seed%4,gun:seed%5,ammo:seed%30,tech:seed%6});
  cfg.enemy=army(seed%29,{pike:seed%5,cav:seed%3,bow:seed%11,siege:seed%2,gun:seed%7});
  if(seed%3===0)cfg.mode='defend';
  const r=simulate(cfg);check(cfg,r);assert.deepEqual(simulate(cfg),r);
  const mixed=tactical(seed,0,24,40);
  mixed.own.gun=12;mixed.own.ammo=9;
  const gunRank=mask=>cmd(0,['set','line',0,mask,6,6,...Array(8).fill(0),3,3].join('.'));
  for(const mask of [32,1]){
    const trial=simulate(mixed,[gunRank(mask),cmd(2,'move1'),cmd(9,'retreat')]);
    check(mixed,trial);
    assert.equal(trial.ammoLeft[0],0,'每件火藥只能由一人發射一次');
    if(mask===32)rearLoss+=12-trial.ownLeft.gun;
    else frontLoss+=12-trial.ownLeft.gun;
  }
}
assert(frontLoss>rearLoss,'火銃置後排應受掩護');
const test2=(n,f=3,a={},def=false)=>trials(n,f,def,a,2);
const paired=test2(20,0),design=test2(40),mirror=test2(40,3,{},true);
const ranks=[20,30,35,40,45,50,60].map(n=>n===40?design:test2(n));
assert(Math.abs(paired.win-paired.loss)<.08&&paired.draw<.22);
assert(design.win>.35&&design.win<.65&&design.atGate>10);
assert(Math.abs(design.win-mirror.win)<.08);
for(let i=1;i<ranks.length;i++)assert(ranks[i].win>=ranks[i-1].win);
assert(test2(40,3,{power:{inf:1.25}}).win>design.win);
assert(test2(37,3,{siege:3}).atGate<design.atGate);
console.log('三段戰線，方圓陣、預設分兵、每列 1,000 種子。');
console.table([paired,...ranks]);
console.log('前中後排、調援、停損、追擊、火藥、登牆及殘餘城門耐久檢查通過');

