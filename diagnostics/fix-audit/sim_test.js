(()=>{
const result=[];
for(const [profile,randomSeed,duration] of [[SIM_PROFILES[1],173,360],[SIM_PROFILES[3],431,360],[SIM_PROFILES[2],271,360]]){
 seed(randomSeed);qaReset();simCtx={objective:'land',startDay:GameState.day,attempts:{},success:{},rejections:{},rejectionSamples:[],events:[],eventCounts:{},freight:{},visits:{}};
 const s=GameState,initial=Object.fromEntries(domain().map(t=>[t.id,{name:t.name,dev:t.devPoints}])),rows=[],raids=[],errors=[],moraleReasons={},reportTotals={};let firstArrival=null,visitors=0,capPeak=0,maxCargo=0,lastRaid=false,previousDay=s.day;
 function row(){const snap=simSnapshot();return {day:s.day,pop:snap.population,food:snap.food,net:snap.wealth.net,tech:snap.tech,homeTroops:snap.homeTroops,militia:s.unarmedMilitia,army:snap.armies.reduce((n,a)=>n+a.people,0),morale:s.morale,clay:s.stock.clay||0,brick:s.stock.brick||0,wall:s.walls,rep:s.reputation,visitors:s.merchants?.length||0,dev:Object.fromEntries(['C02','N03','N06'].map(k=>[k,s.towns[k]?.devPoints])),maxGrowth:Math.max(...domain().map(t=>t.devPoints/initial[t.id].dev))}}
 rows.push(row());
 try{
 for(let i=0;i<duration;i++){
  simPolicy(profile);previousDay=s.day;advanceOneDay();if(s.day!==previousDay+1){errors.push('回合停止 '+s.day);break;}qaInvariant();
  if(s.raidState.active&&!lastRaid)raids.push({day:s.day,arrival:s.raidState.arrivalDay??s.day+s.raidState.daysLeft,count:s.raidState.count,playerMilitia:s.unarmedMilitia,playerRegular:simSum(REGULARS,u=>getHomeUnitCount(u)*u.manpower),campPeople:away32(2),walls:s.walls,pop:s.population.totalVillagers,food:getAvailableFoodUnits()});
  lastRaid=s.raidState.active;for(const c of s.moraleAudit?.changes||[])moraleReasons[c.reason]=(moraleReasons[c.reason]||0)+c.actual;
  const mm=s.merchants||[];if(mm.length&&!firstArrival)firstArrival=s.day;visitors+=mm.length;
  for(const m of [...mm,...(s.npcVisitorTrips||[])]){if(m.capacity!==undefined){const mass=npcCargo32(m);capPeak=Math.max(capPeak,m.capacity);maxCargo=Math.max(maxCargo,mass);if(mass>m.capacity+1e-6)throw Error('容量超限 '+m.townId+' '+mass+'/'+m.capacity)}}
  if((s.day-1)%30===0)rows.push(row());if(qaModalCalls.length>300)qaModalCalls.splice(0,200);
 }
 }catch(e){errors.push(s.day+': '+e.stack)}
 result.push({profile:profile.name,seed:randomSeed,initial,rows,raids,firstArrival,visitors,capPeak,maxCargo,errors,moraleReasons,reportTotals,actions:simCtx.success,rejections:simCtx.rejectionSamples.slice(0,15),townGrowth:domain().map(t=>({id:t.id,name:t.name,initial:initial[t.id].dev,final:t.devPoints}))});
}
return result;
})()
