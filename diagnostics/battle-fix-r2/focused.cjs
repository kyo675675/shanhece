'use strict';
/* 山河策 Battle QA R2: runs the installed game's actual BATContract; no game writeback. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const pth=process.argv.find(x=>x.startsWith('--game='))?.slice(7);
const choices=[pth,process.cwd(),__dirname,path.dirname(__dirname),path.dirname(path.dirname(__dirname))].filter(Boolean).map(p=>path.resolve(p));
const root=choices.find(p=>fs.existsSync(path.join(p,'index.html'))&&fs.existsSync(path.join(p,'battle','src','contract.js')));
if(!root){console.error('找不到遊戲根目錄。請將此檔案及 BAT 放在含有 index.html 和 battle 資料夾的遊戲目錄。');process.exit(2);}
const src=path.join(root,'battle','src'),out=path.join(root,'Battle_QA_R2_Focused');fs.mkdirSync(out,{recursive:true});
const quick=process.argv.includes('--quick');
const C=require(path.join(src,'catalog.js')),R=require(path.join(src,'rules.js'));
require(path.join(src,'deployment.js'));require(path.join(src,'scenario.js'));
const Contract=require(path.join(src,'contract.js'));
const clone=x=>JSON.parse(JSON.stringify(x)),sum=(a,f=x=>x)=>a.reduce((n,v)=>n+f(v),0);
const U=Object.fromEntries(C.units.map(u=>[u.id,u]));
const label=id=>U[id]?.name.replace(/^\d+\.\s*/,'')||(id==='militia'?'護村鄉勇':id);
const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const priceStart=html.indexOf('const ITEMS = {'),priceEnd=html.indexOf('const EXTRA_FOOD=',priceStart);
if(priceStart<0||priceEnd<0)throw Error('未找到遊戲物價定義，停止同成本測試，不能假設價格。');
const items=vm.runInNewContext(html.slice(priceStart,priceEnd)+'\nITEMS;');
function equipCost(g){const eq=R.equipment(g);return sum(Object.entries(eq),([id,n])=>{const p=items[id]?.basePrice;if(!Number.isFinite(p)||p<=0)throw Error('未找到裝備價格：'+id);return p*n;});}
const wallPrices=JSON.parse(html.match(/const wall32\s*=\s*(\[[\d,\s]+\])/)[1]);
const G=(unit,count,tier=U[unit]?.fixedTier||1,extra={})=>({unit,count,tier,level:1,tactic:'advance',siegeOrder:'auto',...extra});
const cfg=(A,B,options={})=>({A,B,moraleA:85,moraleB:85,fortHP:0,fortMax:0,mode:'field',...options});
const shield=n=>[G('shield_infantry',n)],mix=n=>[G('shield_infantry',n),G('archer',n)];
const humans=gs=>sum(gs,g=>g.count*(U[g.unit]?.manpower||1));
const equipmentValue=gs=>sum(gs,g=>g.count*equipCost(g));
const ammo=gs=>Math.max(0,sum(gs,g=>g.unit==='gunner'?g.count*128:g.unit==='artillery'?g.count*640:0));
function seed(i){let v=(0x621f85ca+Math.imul(i+1,0x9e3779b9))>>>0;v=Math.imul(v^(v>>>16),0x85ebca6b);v=Math.imul(v^(v>>>13),0xc2b2ae35);return (v^(v>>>16))>>>0;}
function snap(c,i,mirror=false,orderFlip=false,background=false) {
 const sides={},attacker=mirror?'right':'left';
 for(const side of ['left','right']){
  const f=(side==='left')!==mirror?'A':'B',prefix=orderFlip?(f==='A'?'Z':'Y'):f,oid=prefix+'_off',groups=c[f].map((g,j)=>({...g,id:prefix+'_g'+j,position:null,officerId:oid}));
  const knobs=c['knobs'+f]||{},manual=knobs.manual;
  if(manual)groups.forEach((g,j)=>{const pos=manual[j];g.position={x:side==='left'?pos.x:1-pos.x,y:pos.y};});
  sides[side]={kind:'npc',commanderId:prefix,intel:5,deploymentMode:manual?'manual':'auto',armies:[{id:prefix,ownerId:prefix,operatorId:prefix,homeId:prefix,baseId:prefix,morale:c['morale'+f],fatigue:knobs.fatigue||0,cash:100000,supportPeople:0,offline:!!knobs.stopLoss,stopLoss:knobs.stopLoss||{},technologies:knobs.technologies||[],policies:knobs.policies||[],inventory:{rice:10000,gunpowder:knobs.ammo??ammo(c[f]),...(knobs.inventory||{})},officers:[{id:oid,stats:{martial:knobs.martial??70},skills:knobs.skills||[]}],leaderId:oid,groups}]};
 }
 const map=Object.fromEntries(['left','right'].map(side=>[side,(side==='left')!==mirror?'A':'B']));
 return {s:{schemaVersion:'BAT/1',battleId:'QA-R2-'+i,revision:'QA-R2',seed:seed(i),type:c.mode,round:1,attacker,siteId:'QA_R2',fortArt:'city',playerAssetInvolved:!background,forts:c.fortMax?[{id:'wall',kind:'wall',hp:c.fortHP,maxHp:c.fortMax}]:[],sides,terrain:c.terrain||[]},map};
}
const S=require(path.join(src,'settlement.js'));
const tests=[], add=(name,c,custom=()=>{},check=null,N=24)=>tests.push({name,c,custom,check,N});
const V=(u,n,lv=1)=>G(u,n,U[u]?.fixedTier||1,{level:lv});
const check=(cond,msg)=>{if(!cond)throw Error(msg);};
const h=(lv)=>({mode:'siege',fortHP:wallPrices[lv],fortMax:wallPrices[lv]});
const threshold=(lossFraction)=>({knobsA:{stopLoss:{lossFraction}}});
for(const [n,m] of [[20,20],[80,80],[20,40],[40,20]])for(const frac of [.15,.25,.4])add(`停損 ${n}對${m} ${frac*100}%`,cfg(shield(n),shield(m),threshold(frac)));
for(const u of ['archer','cavalry','gunner','spearman'])add('停損・追擊者 '+u,cfg(shield(40),[V(u,40,10)],threshold(.25)));
add('騎兵撤離・同裝騎兵追擊',cfg([V('cavalry',40,10)],[V('cavalry',40,10)],threshold(.25)));
add('砲兵撤離・刀盾追擊',cfg([V('artillery',8) ],shield(40),threshold(.25)));
add('無火藥砲兵・主動撤退',cfg([V('artillery',8)],shield(40),{knobsA:{ammo:0}}),(s,a)=>a.withdrawRequested=true);
add('遠程壓制下主動撤退',cfg(shield(40),[V('archer',40,10)]),(s,a)=>a.withdrawRequested=true);
add('起戰前停損：既有出發損失',cfg(shield(20),shield(20),threshold(.25)),(s,a)=>{a.departureAssets={people:30};});
add('離線糧食停損',cfg(shield(20),shield(20),{knobsA:{stopLoss:{minFood:10000}}}));
add('離線火藥停損',cfg([V('gunner',20)],shield(20),{knobsA:{stopLoss:{minGunpowder:20},ammo:30}}));
add('離線士氣停損',cfg(shield(20),shield(20),{knobsA:{stopLoss:{minMorale:70}}}));
add('起戰前主動撤退',cfg(shield(20),shield(20)),(s,a)=>a.withdrawRequested=true);
add('雙方主動撤退',cfg(shield(20),shield(20)),(s,a,b)=>{a.withdrawRequested=b.withdrawRequested=true});
add('村防不得離線主動停損',cfg(shield(20),shield(20),{...h(1),knobsB:{stopLoss:{lossFraction:0}}}));
add('非村防援軍可離線撤離',cfg(shield(20),shield(20),{...h(1),knobsB:{stopLoss:{lossFraction:0}}}),(s,a,b)=>b.villageDefense=false);
for(const morale of [0,25,39,40,50,65,85,100,120])add(`初始士氣 ${morale}`,cfg(shield(40),shield(40),{moraleA:morale,moraleB:85}));
add('分編潰散：初始士氣25',cfg([G('shield_infantry',10),G('shield_infantry',10),G('shield_infantry',20)],shield(40),{moraleA:25}));
for(const lv of [1,2,3])for(const n of [10,20,25,30,40,80])add(`攻城Lv${lv} ${n}攻20守`,cfg(shield(n),shield(20),h(lv)));
for(const lv of [1,3]){
 add(`攻城Lv${lv} 衝車20攻20守`,cfg(shield(20),shield(20),{...h(lv),knobsA:{inventory:{'gear:ram':2}}}));
 add(`攻城Lv${lv} 衝車40攻20守`,cfg(shield(40),shield(20),{...h(lv),knobsA:{inventory:{'gear:ram':2}}}));
 add(`攻城Lv${lv} 弓兵守城對刀盾`,cfg(shield(40),[V('archer',20)],h(lv)));
 add(`攻城Lv${lv} 純弓兵對純刀盾守城`,cfg([V('archer',40)],shield(20),h(lv)));
 add(`攻城Lv${lv} 無守軍`,cfg(shield(40),[],h(lv)),(s,a,b)=>{b.officers=[];b.leaderId=null});
 add(`攻城Lv${lv} 城牆半耐久`,cfg(shield(20),shield(20),{...h(lv),fortHP:wallPrices[lv]/2}));
}
add('NPC簡化：停損25%',cfg(shield(40),shield(40),threshold(.25)),s=>s.playerAssetInvolved=false);
add('NPC簡化：攻城Lv1 40攻20守',cfg(shield(40),shield(20),h(1)),s=>s.playerAssetInvolved=false);
const saved=[],fail=[];
for(const t of tests){const rows=[];
 for(let i=0;i<t.N;i++)for(const mirror of [false,true]){
  const {s,map}=snap(t.c,i,mirror),A=Object.keys(map).find(k=>map[k]==='A'),B=A==='left'?'right':'left';const a=s.sides[A].armies[0],b=s.sides[B].armies[0];t.custom(s,a,b);const initial=JSON.stringify(s);
  try{
   const r=Contract.resolve(s);check(r.status==='resolved-preview',JSON.stringify(r.errors||r.reasons));check(JSON.stringify(s)===initial,'snapshot modified');
   const team={};for(const ar of r.armies){const w=(r.withdrawalLog||[]).find(x=>x.armyId===ar.armyId),loss=ar.unclassifiedLoss,cas=sum(ar.groups,g=>sum(Object.values(g.casualties||{}),n=>n)),stranded=sum(ar.groups,g=>g.strandedCaptured||0);check(ar.initialPeople===ar.remainingPeople+loss,'combat population');check(cas===loss+stranded,'casualty classification');check(ar.escapedPeople>=ar.routedPeople&&ar.remainingPeople>=ar.escapedPeople,'escape/rout');check(ar.initialPeople===ar.remainingPeople-ar.routedPeople-stranded+ar.routedPeople+cas,'final personnel');
    team[map[ar.side]]={loss,dead:sum(ar.groups,g=>g.casualties.dead),routed:ar.routedPeople,stranded,returned:ar.remainingPeople-ar.routedPeople-stranded,escaped:ar.escapedPeople,initial:ar.initialPeople,withdraw:ar.withdrawal,trigger:w?.initialPeople-w?.people||0,post:w?loss-(w.initialPeople-w.people):null,triggerRound:w?.round??null,triggerPhase:w?.phase??null,morale:ar.remainingMorale};
   }
   // One actual ledger per orientation/condition (not just population math in test).
   let ledger=null;if(i===0){const q=S.propose(s,r);check(q.status==='settlement-preview'&&Object.values(q.checks).every(Boolean),'settlement checks');ledger=q.checks;}
   const wallCombat=sum(r.roundSummaries,z=>(z.wallCombat||[]).filter(a=>a.wallAction==='assault-repulse').length);
   rows.push({i,mirror,seed:s.seed,win:r.outcome==='draw'?'D':map[r.outcome.split('-')[0]],stop:r.stop,reason:r.reason,rounds:r.rounds,A:team.A,B:team.B,wallCombat,pursuit:sum(r.roundSummaries,z=>sum(z.pursuit||[],p=>p.people)),fortEnd:sum(r.forts,f=>f.after),openings:r.sections.filter(f=>f.hp<=0||f.controlledBy!==f.side).length,ledger});
  }catch(e){fail.push({name:t.name,i,mirror,error:e.message});}
 }
 const a=rows.filter(x=>!x.mirror),b=rows.filter(x=>x.mirror),by=new Map(b.map(x=>[x.i,x]));const mismatch=a.filter(x=>{const z=by.get(x.i);return !z||JSON.stringify([x.win,x.A.loss,x.B.loss,x.A.routed,x.B.routed,x.A.stranded,x.B.stranded])!==JSON.stringify([z.win,z.A.loss,z.B.loss,z.A.routed,z.B.routed,z.A.stranded,z.B.stranded]);}).length;
 const mean=(f)=>rows.length?sum(rows,f)/rows.length:0;const pct=(k,f)=>mean(r=>r[k].initial?100*r[k][f]/r[k].initial:0);
 const summary={name:t.name,battles:rows.length,mirrorMismatch:mismatch,Awin:mean(r=>r.win==='A'?100:0),Bwin:mean(r=>r.win==='B'?100:0),draw:mean(r=>r.win==='D'?100:0),Acontact:pct('A','loss'),Bcontact:pct('B','loss'),Aretained:pct('A','returned'),Bretained:pct('B','returned'),Arouted:pct('A','routed'),Brouted:pct('B','routed'),Apost:mean(r=>r.A.initial?100*(r.A.post||0)/r.A.initial:0),Atrigger:mean(r=>r.A.initial?100*r.A.trigger/r.A.initial:0),Awithdraw:mean(r=>r.A.withdraw?100:0),AfortMean:mean(r=>r.fortEnd),wallCombat:sum(rows,r=>r.wallCombat),pursuit:sum(rows,r=>r.pursuit),safety:rows.filter(r=>r.stop==='safety-stop').length,settlements:rows.filter(r=>r.ledger).length};
 console.log(JSON.stringify(summary));saved.push({summary,rows});
}
const totals={conditions:tests.length,battles:sum(saved,x=>x.summary.battles),failed:fail.length,mirrorMismatch:sum(saved,x=>x.summary.mirrorMismatch),safety:sum(saved,x=>x.summary.safety),settlements:sum(saved,x=>x.summary.settlements)};
const dest=path.join(out,'focused.json');fs.writeFileSync(dest,JSON.stringify({totals,fail,cases:saved},null,0));console.log('TOTAL',JSON.stringify(totals));if(fail.length)process.exitCode=1;
