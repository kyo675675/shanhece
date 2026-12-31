'use strict';
const assert=require('node:assert/strict');
for(const n of ['data','core','village','trade','battle'])require('../'+n+'.js');
const cs=Core;
function expedition(seed, diff='normal', trace=false){
 let g=cs.newGame({seed,difficulty:diff}),v=g.players[0],actions=0,losses=0;
 function cmd(type,args={}){
   const a={type,...args};
   const old=g,r=cs.apply(g,0,a);
   assert.equal(old.revision+1,r.g.revision);
   if(g.day===18)assert.deepEqual(JSON.parse(JSON.stringify(r.g)),JSON.parse(JSON.stringify(cs.apply(JSON.parse(JSON.stringify(g)),0,a).g)));
   g=r.g;v=g.players[0];actions++;
 }
 const hire=()=>{const n=Math.min(Village.housing(v)-v.pop,v.gate,Math.floor(v.gold/60));if(n>0)cmd('v.hire',{n})};
 const step=(n=1)=>{
   cmd('next',{n});
   if(g.battles.length){
    const b=g.battles[0],orders=[{round:0,cmd:'line'},{round:5,cmd:'rush'}];
    const r=Battle.simulate(b.config,orders);
    cmd('result',{battle:b.id,orders});
    if(trace)console.log('戰報',g.day,b.config.name,r.outcome,r.ownLoss,r.enemyLoss);
    if(r.outcome!=='win')losses++;
    const record=v.replays[0];assert.deepEqual(Battle.simulate(record.config,record.orders),r);
    assert.throws(()=>cs.apply(g,0,{type:'result',battle:b.id,orders}));
   }
 };
 hire();cmd('recruit',{k:'inf',n:2});cmd('recruit',{k:'inf',n:2});
 cmd('march',{target:'B0',hero:0,units:v.troops});
 step();step();assert.equal(v.march,null);
 cmd('v.build',{key:'school'});
 while(g.day<156&&!g.ended){
   hire();
   if(v.jobs.hunters<5&&Village.idle(v)>0)cmd('v.job',{key:'hunters',n:1});
   if(!v.trade.teams.length&&!v.trade.trips&&Village.idle(v)>0){
    const plan={title:'布帛行',auto:true,place:'home',hero:-1,guard:0,porters:1,ox:1,horse:0,cash:850,days:8,keep:0,stopLoss:0,trips:1,load:[],route:[
        {to:'C01',invest:0,list:[{k:'cotton_cloth',q:0,n:10,buy:true,pct:100}]},
        {to:'C05',invest:0,list:[{k:'cotton_cloth',q:0,n:10,buy:false,pct:110}]}
       ]};
    let ready=true;try{Voyages.preview(g,v,plan)}catch{ready=false}
    if(ready)cmd('t.launch',{plan})
   }
   if(g.day>=13&&!v.spy&&!v.intel[g.goal])cmd('spy',{target:g.goal,n:5});
   if(!v.study&&v.buildings.school&&v.tech.M===0&&v.gold>2150)cmd('v.study',{key:'M',hero:1});
   if(!v.march&&g.day>=25&&v.gold>2700){
     const target=diff==='hard'?22:19;
     for(const [k,q] of [['siege',1],['bow',5],['inf',9],['pike',6],['inf',12],['inf',target]]){
       const n=Math.min(q-v.troops[k],Village.idle(v)-1,target-cs.count(v.troops));
       if(n>0&&cs.draft(v,k,n).cost<=v.gold-900)cmd('recruit',{k,n})
     }
     if(cs.count(v.troops)>=target&&v.trade.trips>0){
       const hero=v.heroes.findIndex((h,i)=>!Village.busy(v,i));
       if(hero<0){step();continue}
       const a={units:v.troops,hero,target:g.goal},m=cs.preview(g,v,a);
       if(!m.missing.length&&Village.food(v)>m.food+120&&v.gold>=m.cost)cmd('march',a);
     }
   }
   step();
 }
 if(trace) console.log({day:g.day,gold:v.gold,pop:v.pop,food:Village.food(v),trips:v.trade.trips,victories:v.victories,losses,actions,ended:g.ended});
 return {seed,day:g.day,win:g.ended==='win',losses,trips:v.trade.trips,gold:v.gold,pop:v.pop,food:Village.food(v),army:cs.count(v.troops)}
}
const rows=Array.from({length:24},(_,i)=>expedition(i+1,'normal',!i));
console.log('合法普通開局 · 24 組種子',rows.filter(x=>x.win).length,'次攻克雲中，日數',rows.map(x=>x.day).join('、'));
console.log(rows.filter(x=>!x.win).slice(0,3));
assert.ok(rows.some(x=>x.win&&x.trips));
{
 let g=cs.newGame({sites:[0,1,2,3,4]});
 const hit=(id,a)=>{g=cs.apply(g,id,a).g};
 const snap=JSON.stringify(g);
 assert.throws(()=>hit(0,{type:'recruit',k:'inf',n:10}));
 assert.equal(JSON.stringify(g),snap);
 hit(0,{type:'aid',n:25,k:'wood',to:2});
 for(let i=0;i<4;i++)hit(i,{type:'next',n:5});
 assert.equal(g.day,1);
 assert.throws(()=>hit(0,{type:'next',n:1}));
 hit(4,{type:'next',n:3});assert.equal(g.day,4);
 assert.equal(g.players[0].trade.teams.length,1);assert.equal(g.players[0].trade.teams[0].aid.k,'wood');
 for(let i=0;i<5;i++)hit(i,{type:'next',n:5});
 assert.equal(g.players[0].trade.teams[0].homeward,true);assert.ok(g.players[2].logs.some(l=>l.text.includes('商隊送抵')));
 const shortage=cs.newGame();let x=shortage;for(let i=0;i<5;i++)x=cs.apply(x,0,{type:'v.job',key:'hunters',n:-1}).g;
 while(!x.ended&&x.day<90)x=cs.apply(x,0,{type:'next',n:5}).g;
 assert.equal(x.ended,'loss');
 console.log('五村共同推進、援助抵達、失敗結局、重播與重送檢查通過。');
}
