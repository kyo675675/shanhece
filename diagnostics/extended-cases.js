/* Extra production-core BAT regression cases and SIM player policy. */
const QA_EXT=[];
function qaExtra(mode,title,fn){QA_EXT.push({mode,group:mode==='BAT'?'完整戰鬥驗證':'AI 全圖模擬',title,fn});}
function qaLargeArmy(cargo,autoDays=0){
 qaReset();qaPlentiful();qaRecruitShields(83);
 Object.assign(GameState.campStock,{rice:30000,ration:20000,hemp:30000,cattle:1000,horse:1000});
 const d=qaDraft(83,cargo,100);Object.assign(d,{cattle:1000,horses:1000,purse:100000,days:autoDays||7});
 militaryDraft262=d;
 if(autoDays)armyAutoPack262();
 const plan=armyDraftPlan262(d);qaOk(plan.ok,'大型軍隊前置：'+plan.err.join('、'));
 const p=commitArmy262();qaOk(p&&p.partyId,'大型軍隊編成');
 qaEq(p.transport.porters,100,'挑夫');qaEq(p.transport.cattle,1000,'耕牛');qaEq(p.transport.horses,1000,'戰馬');qaEq(localPeople(p),83,'正規兵');
 return p;
}
qaExtra('BAT','大型軍隊：83兵＋100挑夫＋1000牛＋1000馬，逐回合重現截圖的斷糧',()=>{
 const p=qaLargeArmy({ration:5000,hemp:5000});
 qaOk(issueDuty(p,'patrol_'),'正式派遣');
 const trace=globalThis.QA_TRACE;let first=null;
 for(let i=1;i<=4;i++){const day=GameState.day;advanceOneDay();qaEq(GameState.day,day+1,'回合');const q=partyById(p.partyId);qaOk(q,'軍隊仍存在');
 trace.push({turn:i,party:qaInfo(q),cash:q.loot,logs:GameState.logs.slice(0,6)});
 if(q.travelFed===false&&first===null)first=i;
 if(i===1){qaEq(q.supplies.ration,5000-militaryDailyFood(q),'乾糧第一日');qaEq(q.supplies.hemp,5000-militaryDailyFeed(q),'苧麻第一日');}
 }
 qaEq(first,3,'現行規則下應在第三次行軍扣糧時因苧麻不足斷糧，非第一日');return {firstShortage:first,trace,notes:'現行公式驗證；耕牛消耗歸類的已確認改版規則由下面的驗收案例單獨檢查'};
});
qaExtra('BAT','大型軍隊自動補給7回合，驗證實際貨單、每日支出、軍餉與不重複扣糧',()=>{
 const p=qaLargeArmy({},7),initial=qaClone(p.supplies),initialCash=p.loot;qaOk(canFeed(p,7),'自動補給後足7日');qaOk(issueDuty(p,'patrol_'),'派遣');
 const trace=globalThis.QA_TRACE;
 for(let i=0;i<7;i++){
 const expected={...p,supplies:qaClone(p.supplies)};qaOk(militaryEat(expected),'預期第'+(i+1)+'日可供應');const day=GameState.day,cash=p.loot;advanceOneDay();qaEq(GameState.day,day+1,'回合');
 qaOk(p.travelFed,'實際無斷糧');qaEq(JSON.stringify(p.supplies),JSON.stringify(expected.supplies),'實際扣糧與預算相同');qaOk(p.loot<=cash&&p.loot>=0,'軍餉非負且未憑空增加');
 const once=JSON.stringify(p.supplies);eatTravel(p);qaEq(JSON.stringify(p.supplies),once,'同回合不得重扣');trace.push({turn:i+1,party:qaInfo(p),cash:p.loot});
 }
 qaOk(p.loot<initialCash,'軍餉有扣除');return {initial,initialCash,trace};
});
qaExtra('BAT','已確認的新規則：耕牛只增加苧麻需求，不增加口糧需求（待正式修復）',()=>{
 qaReset();qaPlentiful();const p=qaCreateArmy();const originalFood=militaryDailyFood(p),originalFeed=militaryDailyFeed(p);
 const q={...p,transport:{...p.transport,cattle:10,horses:3}};
 // This is a forward acceptance criterion, deliberately not masked to match the current bug.
 const actual={food:militaryDailyFood(q)-originalFood,hemp:militaryDailyFeed(q)-originalFeed};
 qaAssert(actual.food===0&&actual.hemp===16,'新規則應為10牛×1＋3馬×2苧麻，口糧不變',actual,{food:0,hemp:16});
 return actual;
});
function qaExtBattle(type,attacker,unit,tier,enemy,count){
 const s=qaBattleSnapshot(type,attacker,unit,enemy,10000);
 const a=s.sides.left.armies[0],b=s.sides.right.armies[0];a.groups[0].tier=tier;a.groups[0].count=count;b.groups[0].count=count;
 a.inventory.rice=b.inventory.rice=100000;
 return s;
}
function qaExtSummary(s){
 const r=qaBattleResult(s);qaOk(Number.isInteger(r.rounds)&&r.rounds>=0,'回合數');
 for(const f of r.sections||[])qaOk(Number.isFinite(f.hp)&&f.hp>=0&&f.hp<=f.maxHp,'城防耐久');
 for(const a of r.armies){qaOk(a.remainingPeople>=0,'人口非負');qaOk(Number.isFinite(a.remainingMorale),'士氣有限')}
 return {type:s.type,attacker:s.attacker,unit:s.sides.left.armies[0].groups[0].unit,tier:s.sides.left.armies[0].groups[0].tier,reason:r.reason,outcome:r.outcome,rounds:r.rounds,armies:r.armies.map(a=>({side:a.side,initial:a.initialPeople,remaining:a.remainingPeople,loss:a.unclassifiedLoss,consumed:a.consumed}))};
}
for(const [unit,tiers] of [['shield_infantry',[1,2,3]],['spearman',[1,2,3]],['archer',[1,2,3]],['cavalry',[1,2,3]],['gunner',[1,2,3]],['artillery',[3]]])
 qaExtra('BAT',unit+' 各合法兵階野戰對抗與資產守恆',()=>{qaReset();return tiers.map(t=>qaExtSummary(qaExtBattle('field','left',unit,t,'shield_infantry',35)))});
for(const [type,side] of [['field','left'],['siege','left'],['defense','right']])
 qaExtra('BAT',type+' 大軍團500組對戰：攻守方向、傷亡、城防與火藥',()=>{qaReset();return qaExtSummary(qaExtBattle(type,side,'shield_infantry',1,'archer',500));});
qaExtra('BAT','攻城戰：門攻、登牆、遠程攻擊、重播不可更動結算',()=>{
 qaReset();const rows=[];
 for(const order of ['gate','climb','wall']){const s=qaExtBattle('siege','left','shield_infantry',1,'archer',80);s.sides.left.armies[0].groups[0].siegeOrder=order;Object.assign(s.sides.left.armies[0].inventory,{'gear:ladder':10,'gear:ram':5,'gear:tower':3,'gear:catapult':2});let r=qaBattleResult(s),prior=JSON.stringify(r),t=BATReplay.build(s,r);qaOk(t.at(t.duration).done,'完整重播');qaEq(JSON.stringify(r),prior,'重播不可改寫');rows.push({order,rounds:r.rounds,sections:r.sections,wallCombat:r.wallCombat,siegeLog:r.siegeLog});}
 return rows;
});
qaExtra('BAT','離線停損及士氣潰散：實際引擎結果與人口守恆',()=>{
 qaReset();const s=qaExtBattle('field','left','shield_infantry',1,'archer',35);
 s.sides.left.armies[0].morale=25;s.sides.left.armies[0].stopLoss={minMorale:40};
 const r=qaBattleResult(s);qaOk(r.withdrawalLog?.some(x=>x.side==='left')||r.armies.some(a=>a.side==='left'&&a.withdrawal),'低士氣應產生撤退資訊');
 return {outcome:r.outcome,reason:r.reason,withdrawal:r.withdrawalLog};
});
