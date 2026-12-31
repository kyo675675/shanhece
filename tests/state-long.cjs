'use strict';
const assert=require('node:assert/strict');
for(const key of ['data','village','trade','battle','core'])require('../'+key+'.js');
const [seed=27013,limit=120,size=1]=process.argv.slice(2).map(Number);
let g=Core.newGame({seed,sites:[0,1,2,3,4].slice(0,size),mode:'long'});
const sum=key=>Nation.cities(g).reduce((a,t)=>a+key(t,t.district),0);
const initial=sum((t,p)=>p.pop+p.source);
// 世界耐久測試以統一後繼續模式避免無人操作的玩家村民心歸零中止。另由長局腳本測正式勝敗。
g.extended=true;
let wars=0,contacts=0,conquests=0,convoys=0;
const checks=()=>{
 Core.validate(g);
 assert.equal(g.state.day,g.day-1);
 assert.equal(g.marketSeason,Math.floor((g.day-1)/30));
 assert.equal(g.economy.season,g.marketSeason);
 assert.ok(g.players.every(v=>v.admin.season===g.marketSeason));
 assert.equal(initial,sum((t,p)=>p.pop+p.source+p.deaths));
 assert.equal(sum((t,p)=>p.away),g.wars.reduce((a,w)=>a+w.men,0));
 for(const t of Nation.cities(g)){
  const p=t.district;
  assert.equal(p.away,g.wars.filter(w=>w.from===t.id).reduce((a,w)=>a+w.men,0));
  assert.ok(p.pop>=p.away+t.men+p.captured+p.hurt+t.levies+(p.train?.n||0),t.id+' 兵籍超額');
  assert.ok(p.busy>=0&&p.ox>=0&&p.cart>=0);
 }
 for(let i=1;i<=12;i++){
  const towns=Nation.cities(g).filter(t=>t.owner===i);
  assert.equal(towns.filter(t=>t.seat).length,Number(towns.length>0))
 }
};
function report(){
 const n=sum((t,p)=>p.pop),s=g.state;
 console.log(JSON.stringify({seed,size,day:g.day-1,ending:g.ended,pop:n,guard:sum(t=>t.men),trained:sum(t=>t.levies),dead:sum((t,p)=>p.deaths),hurt:sum((t,p)=>p.hurt),captured:sum((t,p)=>p.captured),
 low:sum((t,p)=>+(!!p.short)),central:s.nations[1].gold,cities:sum(t=>+(t.owner===1)),countries:Object.values(s.nations).filter(r=>r.active).length,
 accessions:s.accessions||0,tech:sum((t,p)=>Object.values(p.tech).reduce((a,b)=>a+b,0)),wars,contacts,conquests,convoys,bytes:JSON.stringify(g).length}))
}
checks();report();
while(g.day<=limit&&!g.ended){
 const day=g.day,old=g;
 for(let i=0;i<size;i++)g=Core.apply(g,i,{type:'next',n:1}).g;
 while(g.battles.length){const b=g.battles[0];g=Core.apply(g,b.actor,{type:'result',battle:b.id,orders:[]}).g;contacts++}
 assert.equal(g.day,day+1);
 wars+=g.wars.filter(w=>!old.wars.some(x=>x.id===w.id)).length;
 convoys+=g.state.convoys.filter(w=>!w.back&&w.due-w.days===day).length;
 conquests+=sum(t=>+(old.towns[t.id].owner!==t.owner));
 checks();
 if(day%120===0){g=JSON.parse(JSON.stringify(g));checks()}
 if([120,360,1200,3000,3330,7200,limit].includes(day)||g.ended)report()
}
assert.equal(g.day,limit+1,'戰役提早結束');

// 可選壓力情境。先按正常日結跑完整段，再在獨立副本假定已和平整合鄰近四十六城及獲足額軍功。
if(process.argv.includes('--mobilize')){
 const real=JSON.stringify(g);
 g=JSON.parse(real);
 const towns=Nation.cities(g).sort((a,b)=>+(b.owner===1)-+(a.owner===1)||Core.dist(g,'C02',a.id)-Core.dist(g,'C02',b.id)||a.id.localeCompare(b.id));
 assert.ok(towns.filter(t=>t.owner===1).length<=46);
 const controlled=towns.slice(0,46).map(t=>t.id);
 for(const id of controlled)Fronts.transfer(g,g.towns[id],1,true);
 Fronts.seats(g);
 assert.equal(sum(t=>+(t.owner===1)),46);
 const gold=g.state.nations[1].gold,grain=sum(t=>t.grain),deployed=sum((t,p)=>p.away);
 const orders=[];
 let raw=0,ready=0,steady=0,fund=0,rations=0;
 for(const [i,id] of controlled.entries()){
  const seat=i%size,t=g.towns[id],targets=Fronts.links(id).filter(a=>g.towns[a].owner===1);
  if(!targets.length)continue;
  const dst=targets.sort((a,b)=>Core.dist(g,id,a)-Core.dist(g,id,b))[0];
  const cap=Fronts.capacity(g,t,g.towns[dst]);
  const n=Math.min(cap.steady,Council.quota(g,{kind:'army',city:id}));
  raw+=cap.raw;ready+=cap.ready;steady+=cap.steady;
  if(!n)continue;
  g.players[seat].merit+=10;
  const state=a=>g=Core.apply(g,seat,{type:'state',...a}).g;
  state({op:'right',target:id,k:'army',permanent:false});
  state({op:'command',target:dst,id:g.state.rights.at(-1).id,n,auto:true});
  const w=g.wars.at(-1);orders.push(w.id);
  rations+=w.food;fund+=w.fund;
 }
 const troops=g.wars.filter(w=>orders.includes(w.id)).reduce((a,w)=>a+w.men,0);
 assert.equal(sum((t,p)=>p.away)-deployed,troops);
 assert.equal(grain-sum(t=>t.grain),rations);assert.equal(gold-g.state.nations[1].gold,fund);
 assert.ok(troops<=steady&&steady<=ready&&ready<=raw&&troops>0);
 g=JSON.parse(JSON.stringify(g));checks();
 console.log(JSON.stringify({scenario:'46城分區調援',size,raw,ready,steady,columns:orders.length,troops,fund,rations}));
 for(let i=0;i<60;i++){
  for(let seat=0;seat<size;seat++)g=Core.apply(g,seat,{type:'next',n:1}).g;
  while(g.battles.length){const b=g.battles[0];g=Core.apply(g,b.actor,{type:'result',battle:b.id,orders:[]}).g}
  checks()
 }
 assert.equal(g.wars.filter(w=>orders.includes(w.id)).length,0);
 console.log('四十六城分區調援完成，六十日後所有調援軍令均結清。');
 g=JSON.parse(real);checks()
}
