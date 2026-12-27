'use strict';
/* 山河策 Battle QA R2: runs the installed game's actual BATContract; no game writeback. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const pth=process.argv.find(x=>x.startsWith('--game='))?.slice(7);
const choices=[pth,process.cwd(),__dirname,path.dirname(__dirname),path.dirname(path.dirname(__dirname))].filter(Boolean).map(p=>path.resolve(p));
const root=choices.find(p=>fs.existsSync(path.join(p,'index.html'))&&fs.existsSync(path.join(p,'battle','src','contract.js')));
if(!root){console.error('找不到遊戲根目錄。請將此檔案及 BAT 放在含有 index.html 和 battle 資料夾的遊戲目錄。');process.exit(2);}
const src=path.join(root,'battle','src'),out=path.join(root,'Battle_QA_R2_Results');fs.mkdirSync(out,{recursive:true});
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
function result(c,i,mirror=false,orderFlip=false,background=false) {
 const {s,map}=snap(c,i,mirror,orderFlip,background),before=JSON.stringify(s);
 const r=Contract.resolve(s);
 if(r.status!=='resolved-preview')return {i,seed:s.seed,mirror,invalid:r.status,errors:r.errors||r.reasons};
 const errors=[];
 if(JSON.stringify(s)!==before)errors.push('原快照被改寫');
 const a={};
 for(const x of r.armies){
  let f=map[x.side],dead=0,heavy=0,light=0,captured=0,stranded=0;
  for(const g of x.groups){const k=g.casualties||{};dead+=k.dead||0;heavy+=k.heavy||0;light+=k.light||0;captured+=k.captured||0;stranded+=g.strandedCaptured||0;}
  if(x.initialPeople!==x.remainingPeople+x.unclassifiedLoss)errors.push(f+'人口守恆');
  if(dead+heavy+light+captured!==x.unclassifiedLoss+stranded)errors.push(f+'傷亡分類不符');
  if(x.consumed.gunpowder<0||x.consumed.gunpowder>s.sides[x.side].armies[0].inventory.gunpowder)errors.push(f+'火藥帳不符');
  const damage=sum(x.groups,g=>g.damageDealt||0);
  const wd=(r.withdrawalLog||[]).find(w=>w.armyId===x.armyId);
  const withdrawAtLoss=wd?Math.max(0,(wd.initialPeople||x.initialPeople)-wd.people):null;
  a[f]={people:x.initialPeople,remaining:x.remainingPeople,loss:x.unclassifiedLoss,dead,heavy,light,captured,stranded,damage,fortDamage:sum(x.groups,g=>g.fortDamage||0),attacks:sum(x.groups,g=>g.attacksMade||0),ammo:x.consumed.gunpowder,ammoValue:x.consumed.gunpowder*(items.gunpowder?.basePrice||0),morale:x.remainingMorale,withdraw:x.withdrawal||null,withdrawRound:wd?.round??null,withdrawPhase:wd?.phase??null,withdrawAtLoss,lossAfterWithdrawal:withdrawAtLoss==null?null:Math.max(0,x.unclassifiedLoss-withdrawAtLoss),escaped:x.escapedPeople,routed:x.routedPeople};
 }
 const w=r.outcome==='draw'?'D':map[r.outcome.split('-')[0]]||'?';
 const climbed=r.siegeLog.filter(e=>e.kind==='climb').length;
 const contested=sum(r.roundSummaries||[],z=>(z.wallCombat||[]).length);
 const firstAttack=r.events?.find(e=>e.attacks?.length)?.round||null;
 const firstFortHit=r.events?.find(e=>e.fortHits?.length)?.round||null;
 return {i,seed:s.seed,mirror,orderFlip,background,win:w,rounds:r.rounds,reason:r.reason,stop:r.stop,firstAttack,firstFortHit,climbed,contested,fortStart:sum(r.forts,f=>f.before),fortEnd:sum(r.forts,f=>f.after),openings:r.sections.filter(f=>f.hp<=0||f.controlledBy!==f.side).length,A:a.A,B:a.B,errors};
}
function binomialP(k,n){if(!n)return null;k=Math.min(k,n-k);let t=Math.pow(.5,n),z=t;for(let j=1;j<=k;j++){t*= (n-j+1)/j;z+=t;}return Math.min(1,2*z);}
function pct(n,d){return d?Math.round(n/d*10000)/100:null;}
const data=[],summary=[],paired=[];
function summarize(name,c,rows,N,category){
 const ok=rows.filter(x=>!x.invalid),win={A:0,B:0,D:0};for(const r of ok)win[r.win]=(win[r.win]||0)+1;
 const normal=ok.filter(x=>!x.mirror),mirror=ok.filter(x=>x.mirror);
 const mBy=new Map(mirror.map(r=>[r.i,r]));
 const mismatches=normal.filter(a=>{const b=mBy.get(a.i);return b&&(a.win!==b.win||a.A.loss!==b.A.loss||a.B.loss!==b.B.loss);});
 const P=(key,attr)=>sum(ok,r=>r[key][attr]);
 const pA=P('A','people'),pB=P('B','people');
 const row={category,name,independentSeeds:N,battles:rows.length,valid:ok.length,invalid:rows.length-ok.length,Awin:pct(win.A,ok.length),Bwin:pct(win.B,ok.length),draw:pct(win.D,ok.length),Apeople:humans(c.A),Bpeople:humans(c.B),AEquipment:equipmentValue(c.A),BEquipment:equipmentValue(c.B),equipmentGapPct:pct(Math.abs(equipmentValue(c.A)-equipmentValue(c.B)),Math.max(equipmentValue(c.A),equipmentValue(c.B))),AProvisionedValue:equipmentValue(c.A)+(c.knobsA?.ammo??ammo(c.A))*(items.gunpowder?.basePrice||0),BProvisionedValue:equipmentValue(c.B)+(c.knobsB?.ammo??ammo(c.B))*(items.gunpowder?.basePrice||0),Aloss:pct(P('A','loss'),pA),Bloss:pct(P('B','loss'),pB),Adead:pct(P('A','dead'),pA),Bdead:pct(P('B','dead'),pB),Aheavy:pct(P('A','heavy'),pA),Bheavy:pct(P('B','heavy'),pB),Alight:pct(P('A','light'),pA),Blight:pct(P('B','light'),pB),Acaptured:pct(P('A','captured'),pA),Bcaptured:pct(P('B','captured'),pB),Aescaped:pct(P('A','escaped'),pA),Bescaped:pct(P('B','escaped'),pB),AmeanAmmo:ok.length?P('A','ammo')/ok.length:null,BmeanAmmo:ok.length?P('B','ammo')/ok.length:null,AmeanAmmoValue:ok.length?P('A','ammoValue')/ok.length:null,BmeanAmmoValue:ok.length?P('B','ammoValue')/ok.length:null,meanRounds:ok.length?sum(ok,r=>r.rounds)/ok.length:null,Aretreat:ok.filter(r=>r.A.withdraw).length,Bretreat:ok.filter(r=>r.B.withdraw).length,AwithdrawAtLossMean:ok.filter(r=>r.A.withdrawAtLoss!=null).length?sum(ok.filter(r=>r.A.withdrawAtLoss!=null),r=>100*r.A.withdrawAtLoss/r.A.people)/ok.filter(r=>r.A.withdrawAtLoss!=null).length:null,ApostWithdrawLossMean:ok.filter(r=>r.A.withdrawAtLoss!=null).length?sum(ok.filter(r=>r.A.withdrawAtLoss!=null),r=>100*r.A.lossAfterWithdrawal/r.A.people)/ok.filter(r=>r.A.withdrawAtLoss!=null).length:null,BwithdrawAtLossMean:ok.filter(r=>r.B.withdrawAtLoss!=null).length?sum(ok.filter(r=>r.B.withdrawAtLoss!=null),r=>100*r.B.withdrawAtLoss/r.B.people)/ok.filter(r=>r.B.withdrawAtLoss!=null).length:null,BpostWithdrawLossMean:ok.filter(r=>r.B.withdrawAtLoss!=null).length?sum(ok.filter(r=>r.B.withdrawAtLoss!=null),r=>100*r.B.lossAfterWithdrawal/r.B.people)/ok.filter(r=>r.B.withdrawAtLoss!=null).length:null,AZeroDamage:ok.filter(r=>!r.A.damage).length,BZeroDamage:ok.filter(r=>!r.B.damage).length,fortStart:c.fortHP,fortRemainingMean:ok.length?sum(ok,r=>r.fortEnd)/ok.length:null,fortBreached:ok.filter(r=>r.openings>0).length,climbBattles:ok.filter(r=>r.climbed>0).length,wallFightBattles:ok.filter(r=>r.contested>0).length,safetyStops:ok.filter(r=>r.stop==='safety-stop').length,integrityErrors:sum(ok,r=>r.errors.length),mirrorCompared:normal.length,mirrorMismatch:mismatches.length,normalA:normal.filter(r=>r.win==='A').length,normalB:normal.filter(r=>r.win==='B').length,normalD:normal.filter(r=>r.win==='D').length};
 // Baseline equality uses one orientation only (mirrors are correlated, not additional samples).
 if(category==='公平性')row.equalDecisiveBinomialP=binomialP(row.normalA,row.normalA+row.normalB);
 summary.push(row);paired.push(...mismatches.slice(0,10).map(x=>({name,seed:x.seed,normal:x,mirror:mBy.get(x.i)})));
 data.push({name,category,config:c,rows});
 console.log('['+summary.length+'] '+name+'｜'+row.valid+'/'+row.battles+'｜A '+row.Awin+'% B '+row.Bwin+'% 平 '+row.draw+'%');
 return row;
}
function test(name,c,N,category='其他',options={}){const rows=[];for(let i=0;i<N;i++){rows.push(result(c,i,false,!!options.orderFlip,!!options.background));rows.push(result(c,i,true,!!options.orderFlip,!!options.background));}return summarize(name,c,rows,N,category);}
const n=(full,sm)=>quick?sm:full;
const same=cfg(shield(20),shield(20));
// 256 unique seeds, paired real physical swaps with identical force IDs.
test('等兵力刀盾 20對20',same,n(512,32),'公平性');
test('等兵力刀盾 80對80',cfg(shield(80),shield(80)),n(256,16),'公平性');
test('等兵力弓兵 30對30',cfg([G('archer',30)],[G('archer',30)]),n(256,16),'公平性');
test('等兵力刀盾：改變識別排序',same,n(512,32),'公平性',{orderFlip:true});
test('半數兵力10對20',cfg(shield(10),shield(20)),n(32,6),'兵力');
test('雙倍兵力40對20',cfg(shield(40),shield(20)),n(32,6),'兵力');
// Fort comparisons use actual village wall tiers and same seeds as matched field scenarios.
const fortSeeds=n(32,6),fortBase=cfg(shield(20),shield(20));
test('野戰基準：刀盾20對20',fortBase,fortSeeds,'城防');
for(const lv of [1,2,3]){const max=wallPrices[lv];test('實際城牆Lv'+lv+'・守城',cfg(shield(20),shield(20),{mode:'defense',fortHP:max,fortMax:max}),fortSeeds,'城防');}
test('實際城牆Lv2・半耐久',cfg(shield(20),shield(20),{mode:'siege',fortHP:Math.floor(wallPrices[2]/2),fortMax:wallPrices[2]}),fortSeeds,'城防');
for(const order of ['gate','climb','wall']){
 const A=[G('shield_infantry',20,1,{siegeOrder:order})];
 test('攻城命令 '+order,cfg(A,shield(20),{mode:'siege',fortHP:wallPrices[1],fortMax:wallPrices[1]}),fortSeeds,'城防');
}
test('混編野戰基準：刀盾10＋弓兵10',cfg(mix(10),mix(10)),n(16,3),'城防');
test('混編守城：刀盾10＋弓兵10',cfg(mix(10),mix(10),{mode:'defense',fortHP:wallPrices[1],fortMax:wallPrices[1]}),n(16,3),'城防');
test('持攻城槌（ram）',cfg(shield(20),shield(20),{mode:'siege',fortHP:wallPrices[1],fortMax:wallPrices[1],knobsA:{inventory:{'gear:ram':2}}}),n(16,3),'城防');
// Detect damage and losses separately, preserving the game's real base values.
for(const morale of [50,65,85,100])test('同士氣 '+morale,cfg(shield(20),shield(20),{moraleA:morale,moraleB:morale}),n(32,6),'傷亡');
test('低士氣50對85',cfg(shield(20),shield(20),{moraleA:50,moraleB:85}),n(24,4),'傷亡');
test('A離線停損25%',cfg(shield(20),shield(20),{knobsA:{stopLoss:{lossFraction:.25}}}),n(24,4),'傷亡');
// Equipment at the current game-rebuilt market base price; not equal total war budget.
// Ammunition is ample and actually consumed, with its cost reported separately.
const units=['shield_infantry','spearman','archer','cavalry','gunner','artillery'];
const humanGroup=(u,N,t=U[u].fixedTier||1)=>G(u,Math.max(1,Math.floor(N/(U[u].manpower||1))),t);
for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){
 const u=units[i],v=units[j],a=humanGroup(u,30),b=humanGroup(v,30);
 test('同人數 '+label(u)+' vs '+label(v),cfg([a],[b]),n(16,3),'等人口');
 const cA=equipCost(a),cB=equipCost(b),budget=Math.max(cA,cB)*12;
 const a2=G(u,Math.max(1,Math.floor(budget/cA))),b2=G(v,Math.max(1,Math.floor(budget/cB)));
 if(humans([a2])>1000||humans([b2])>1000){console.log('略過超大兵力差：'+u+' vs '+v);continue;}
 test('近似等裝備價 '+label(u)+' vs '+label(v),cfg([a2],[b2]),n(12,3),'等裝備價');
}
// A separate cash-comparable scenario funds a fixed eight-shot-round initial ammo reserve.
const ammoCost=items.gunpowder.basePrice;
const fixedPowder=(u,n)=>u==='gunner'?4*n:u==='artillery'?40*n:0;
for(let i=0;i<units.length;i++)for(let j=i+1;j<units.length;j++){
 const u=units[i],v=units[j];if(!['gunner','artillery'].includes(u)&&!['gunner','artillery'].includes(v))continue;
 const a=equipCost(G(u,1))+fixedPowder(u,1)*ammoCost,b=equipCost(G(v,1))+fixedPowder(v,1)*ammoCost,budget=Math.max(a,b)*8;
 const ca=Math.floor(budget/a),cb=Math.floor(budget/b);
 if(ca*(U[u].manpower||1)>2000||cb*(U[v].manpower||1)>2000){console.log('略過超出本版測試上限：'+u+' vs '+v);continue;}
 test('等裝備加8輪火藥預算 '+label(u)+' vs '+label(v),cfg([G(u,ca)],[G(v,cb)],{knobsA:{ammo:fixedPowder(u,ca)},knobsB:{ammo:fixedPowder(v,cb)}}),n(12,3),'裝備與火藥預算');
}
for(const u of units.filter(x=>!U[x].fixedTier)){
 for(const tier of [2,3]){
  const a=G(u,20,tier),b=G(u,20,1);
  test(label(u)+' T'+tier+'對T1',cfg([a],[b]),n(16,3),'兵階');
 }
}
test('弓兵與刀盾：混編 A 對純刀盾',cfg(mix(15),shield(30)),n(16,3),'編隊');
test('同隊形：武將武略90對40',cfg(shield(20),shield(20),{knobsA:{martial:90},knobsB:{martial:40}}),n(24,4),'將領');
test('同隊形：盾兵科技Lv10對Lv1',cfg([G('shield_infantry',20,1,{level:10})],shield(20)),n(24,4),'科技');
test('火銃無火藥對火藥充足',cfg([G('gunner',20)],[G('gunner',20)],{knobsA:{ammo:0}}),n(16,3),'補給');
const hash=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const metadata={version:'BAT-QA-R2',created:new Date().toISOString(),quick,node:process.version,gamePath:root,gameVersion:html.match(/const GAME_VERSION\s*=\s*['"]([^'"]+)/)?.[1],hashes:Object.fromEntries(['catalog.js','combat-data.js','contract.js','deployment.js','engine.js','scenario.js','rules.js'].map(f=>[f,hash(path.join(src,f))])),wallHP:wallPrices,priceMethod:'讀取 index.html 中 ITEMS 及 PRICE_REBUILD；等裝備價比較時火藥用充分庫存且實耗另記；裝備與火藥預算案例以每組8輪火藥初始儲備加裝備計價，餘額不購買裝備；未包含工時、薪俸、運輸或人口成本。',priceTable:Object.fromEntries(units.map(u=>[u,[1,2,3].filter(t=>!U[u].fixedTier||t===U[u].fixedTier).map(t=>({tier:t,equipment:R.equipment({unit:u,tier:t}),value:equipCost({unit:u,tier:t})}))])),scope:'正式 BATContract 純戰鬥結算；不執行村落結算、畫面播放或存檔寫入。A 是原編組，B 是另一編組；鏡像時移到另一側，攻守角色始終保留。'};
const totals={testConditions:summary.length,executed:sum(summary,x=>x.battles),valid:sum(summary,x=>x.valid),invalid:sum(summary,x=>x.invalid),integrityErrors:sum(summary,x=>x.integrityErrors),mirrorMismatches:sum(summary,x=>x.mirrorMismatch),safetyStops:sum(summary,x=>x.safetyStops)};
const issues=[];
const stoploss=summary.find(r=>r.name==='A離線停損25%');if(stoploss&&stoploss.ApostWithdrawLossMean>20)issues.push('離線停損25%：撤退後平均再損失 '+stoploss.ApostWithdrawLossMean.toFixed(1)+' 個百分點，應檢討撤離與追擊規則（停損門檻不是保證上限）。');
for(const x of summary){
 if(x.invalid||x.integrityErrors||x.safetyStops)issues.push(x.name+'：無效或安全上限 '+(x.invalid+x.integrityErrors+x.safetyStops)+' 項，需追查');
 if(x.mirrorMismatch)issues.push(x.name+'：同種子鏡像差異 '+x.mirrorMismatch+'/'+x.mirrorCompared+'，需追查移動、部署、隨機順序');
 if(x.category==='公平性'&&x.equalDecisiveBinomialP!=null&&x.equalDecisiveBinomialP<.05)issues.push(x.name+'：等量決勝樣本 A/B 勝率差異值得調查（p<0.05，未做多重比較校正）');
}
const op=summary.find(x=>x.category==='公平性');
if(op&&Math.max(op.Aloss,op.Bloss)>=70)issues.push('等量刀盾接敵損失達70%觀察門檻（非陣亡率；門檻是檢視用，非正式平衡規格）');
const base=summary.find(x=>x.name==='野戰基準：刀盾20對20');
for(const r of summary.filter(x=>x.name.includes('實際城牆Lv')&&x.name.includes('守城')))if(base&&r.Bwin<=base.Bwin)issues.push(r.name+'：守方勝率未超過匹配野戰基準；須同時核對城防剩餘、交戰時間與接敵損失。');
const report={metadata,totals,issues,summary,pairedMismatchExamples:paired,cases:data};
const json=path.join(out,'battle_result_r2.json');fs.writeFileSync(json,JSON.stringify(report));
const headings=Object.keys(summary[0]);const esc=v=>'"'+String(v??'').replace(/"/g,'""')+'"';
fs.writeFileSync(path.join(out,'battle_summary_r2.csv'),'\ufeff'+headings.map(esc).join(',')+'\r\n'+summary.map(r=>headings.map(k=>esc(r[k])).join(',')).join('\r\n'));
const readable=['山河策 戰鬥公平性檢測 R2','====================================','遊戲版本：'+metadata.gameVersion,'執行條件數 '+totals.testConditions+'，戰鬥 '+totals.executed+'，有效 '+totals.valid+'；鏡像不同 '+totals.mirrorMismatches,'注意：同一種子的鏡像對戰不是獨立樣本。此報告不代表平衡驗收通過。','','異常／觀察：',...(issues.length?issues.map((s,i)=>(i+1)+'. '+s):['未觸發本次觀察門檻；不代表所有玩法通過。']),'','各條件：',...summary.map(r=>r.name+'｜A勝 '+r.Awin+'%、B勝 '+r.Bwin+'%、平 '+r.draw+'%｜接敵損失 A '+r.Aloss+'%、B '+r.Bloss+'%｜陣亡 A '+r.Adead+'%、B '+r.Bdead+'%｜鏡像不一致 '+r.mirrorMismatch+'/'+r.mirrorCompared+'｜平均回合 '+(r.meanRounds?.toFixed(1)??'N/A')),'','A/B 為固定原始編組，不是物理左右。城防案例 A攻 B守。等裝備價不含人口、薪餉、火藥、運輸，火藥實耗另有紀錄。另設等裝備＋8輪火藥預算測試。'].join('\r\n');
fs.writeFileSync(path.join(out,'battle_report_r2.txt'),'\ufeff'+readable);
console.log('\n完成：'+totals.executed+' 場，'+totals.valid+' 有效。\n'+json+'\n請上傳 battle_result_r2.json；異常不會被自動視為通過。');
if(totals.invalid||totals.integrityErrors)process.exitCode=1;
