// National detachments remain independent of the village roster. Only arrived columns participate.
function batColumns(cols){
 const map=new Map(),parts=[];
 for(const c of cols){
  const units=c.units.filter(u=>u.men>0);
  let total=sum32(units,u=>u.men),remaining=c.left;
  if(total<remaining)throw Error('國戰名冊不足 '+c.id);
  for(const u of units){
   const n=Math.round(u.men*remaining/total);
   remaining-=n;total-=u.men;
   const extra=u.id==='artillery'?n%5:0;
   for(const [unit,men] of [[u,n-extra],[{id:'footman',tier:1},extra]]){
    if(!men)continue;
    put(unit,men);
   }
   function put(u,n){
   const key=u.id+':'+u.tier;
   if(!map.has(key))map.set(key,{id:u.id,tier:u.tier,men:0,initial:0});
   const sq=map.get(key);
   sq.initial+=n;sq.men+=n;parts.push({c,u,n,key});
   }
  }
 }
 return {units:[...map.values()],commit(after){
  const counts=new Map(after.map(u=>[u.id+':'+u.tier,u.men]));
  const totals=new Map([...map].map(([k,s])=>[k,s.initial]));
  const survivors=new Map(cols.map(c=>[c,[]]));
  for(const {c,u,n,key} of parts){
   const left=counts.get(key)||0,total=totals.get(key);
   const men=Math.round(n*left/total);
   if(men<0||men>n)throw Error('國戰編制錯誤');
   totals.set(key,total-n);counts.set(key,left-men);
   if(men)survivors.get(c).push({...u,men});
  }
  for(const [c,units] of survivors){c.units=units;c.left=sum32(units,u=>u.men);}
 }};
}
function batNationalRound(s,w,d,localCols,enemyCols,food,enemyFood,players){
 players=Array.isArray(players)?players:[players];
 const p=players[0];
 const friendly=batColumns(localCols),hostile=batColumns(enemyCols);
 const role=NATION_ROLES[p.role]||NATION_ROLES.center;
 const initial=new Map(players.map(p=>[p,localPeople(p)])),round=w.round+1;
 const stock=s.home.stock;
 const reserve=w.frontStock??={gunpowder:0,copper:0};
 // Country columns carry the powder in their recruitment manifest. Add each arriving column once.
 for(const c of [...localCols,...enemyCols]){
  if(c.issuedAmmo)continue;
  const pool=c.r===1?stock:reserve;
  pool.gunpowder=(pool.gunpowder||0)+(c.ammunition||0);c.issuedAmmo=true;
 }
 const ally={national:true,supplies:stock,spirit:w.homeSpirit??70,training:food,powder32:w.homePowder||0};
 const force={type:'國戰守備軍',units:hostile.units,stock:reserve,training:enemyFood,morale:w.enemySpirit??70,powder32:w.enemyPowder||0,held32:w.held32??=[]};
 const cfg={title:'國戰 · '+w.direction+' 第 '+round+' 輪',mode:'nation',party:p,...(players.length>1?{parties:players}:{}),tiers:p.tiers,squadCounts:p.squadCounts,leaderId:p.leaderId,force,noMobilize:true,
  national:{ally,squads:friendly.units,site:w.target,defending:w.def===1,role:p.role,training:role[1]*(p.suppliedToday?1:.4)},encounterKey:'nation/'+w.id+'/'+d};
 const report=resolveWorldBattle(cfg);
 if(!report.battleId)throw Error('國戰未完成交戰');
 const rec=GameState.batReplays.find(x=>x.snapshot.battleId===report.battleId);
 friendly.commit(friendly.units);hostile.commit(force.units);
 w.homeSpirit=ally.spirit;w.enemySpirit=force.morale;
 w.homePowder=ally.powder32;w.enemyPowder=force.powder32;
 const participants=[];
 for(const p of players)m02In(m02Find(p)||GameState,()=>{
  const role=NATION_ROLES[p.role]||NATION_ROLES.center;
  const id=rec.snapshot.sides.left.armies.find(a=>a.worldPartyId===p.partyId)?.id;
  const unit=rec.result.armies.find(a=>a.armyId===id);
  const effort=unit&&rec.result.contact?unit.initialPeople*role[1]*(p.suppliedToday?1:.4):0;
  if(effort){w.fought=true;(w.foughtByVillage??={})[m02Seat()]=true;}
  p.contribution=(p.contribution||0)+Math.round(effort);
  const loss=Math.max(0,initial.get(p)-localPeople(p));
  p.loss=(p.loss||0)+loss;w.playerLoss=(w.playerLoss||0)+loss;
  if(p.role==='supply'&&localPeople(p)){
   const extra=Math.min(p.supplies.rice||0,Math.floor(localPeople(p)/2));
   if(extra){p.supplies.rice-=extra;stock.rice=(stock.rice||0)+extra;occupationReward(GameState.towns[w.target],extra*ITEMS.rice.basePrice);}
  }
  participants.push({id:p.partyId,owner:m02Seat(),people:localPeople(p),loss,contribution:p.contribution});
 });
 report.logs.push('本國援軍剩餘 '+fieldMen(localCols)+'，敵軍剩餘 '+fieldMen(enemyCols)+'，玩家編制剩餘 '+sum32(participants,p=>p.people)+'。');
 report.nation={warId:w.id,round,home:fieldMen(localCols),enemy:fieldMen(enemyCols),player:sum32(participants,p=>p.people),players:participants};
 GameState.battleReports.unshift(report);
 queueModal('battle',()=>openBattleReportModal(GameState.battleReports.indexOf(report)));
 for(const p of players)if(wiped(p))m02In(m02Find(p)||GameState,()=>loseParty(p));
 return report;
}

// Same national war, separate village merit and original reward formula.
function m02NationFinish(result){
 const s=nationState(),w=s.active;if(!w)return false;
 const supported=['food','fund','gear'].includes(w.support);
 const awards={},parties=m02WarParties(w);let total=0,lootTotal=0,supportReward=false;
 for(const village of m02States())m02In(village,()=>{
  const seat=m02Seat(),p=parties.find(p=>m02Find(p)===village);
  const aid=['food','fund','gear'].includes(w.supportByVillage?.[seat])||!w.supportByVillage&&supported&&seat===(w.supportSeat||1);
  const delivered=w.deliveredBy?.[seat]||{};
  let merit=aid?meritPay(result==='戰略勝利'?12:8):0;
  royalFame({...w,delivered:{rice:delivered.rice||0,gunpowder:delivered.gunpowder||0},fought:!!p?.contribution||!!w.foughtByVillage?.[seat]},result,aid);
  if(p){
   merit+=meritPay(p.contribution>0?Math.min(40,Math.floor(p.contribution/100)+Math.floor(localPeople(p)/5)):0);
   const enemy=w.target?GameState.towns[w.atk===1?w.target:w.columns.find(c=>c.r===w.atk)?.id]:ensureEnemyWorld().N01;
   if(enemy){
    if(w.target)enemy.treasury??=enemy.devPoints*3;
    const loot=result==='戰略勝利'?Math.min(enemy.treasury||0,Math.floor((p.contribution||0)/10)):0;
    enemy.treasury=(enemy.treasury||0)-loot;p.loot=(p.loot||0)+loot;lootTotal+=loot;
    if(loot)cashBook("軍隊","國戰戰利品",loot);
   }
   marchHome(p);
  }
  s.merit+=merit;awards[seat]=merit;total+=merit;supportReward||=aid;
  if(merit)addLog('【國家戰事】'+result+'，地方軍功 +'+merit,'good');
 });
 w.playerMerit=total;w.meritByVillage=awards;w.loot=lootTotal;
 if(supportReward||total)s.trust=Math.min(100,s.trust+4);
 s.history.unshift({...w,result,merit:total,ended:GameState.day});s.history=s.history.slice(0,30);
 s.active=null;
 if(!w.target){s.home={stock:s.home.stock,treasury:s.home.treasury};s.nextWar=GameState.day+30;}
 return true;
}
