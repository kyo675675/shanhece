(()=>{
seed(431);qaReset();let s=GameState;const p=SIM_PROFILES[3];simCtx={objective:'land',startDay:1,attempts:{},success:{},rejections:{},rejectionSamples:[],events:[],eventCounts:{},freight:{},visits:{}};const milestones={},rows=[];function mark(key,ok){if(ok&&!milestones[key])milestones[key]=s.day;}
for(let i=0;i<240;i++){
 // Defence-first and workshop supply, legal game operations, no seeded resources.
 simGrowth(p);simCaravans(p);simMobilize(p);
 if(s.population.totalVillagers>=25&&!s.workshops.some(w=>w.type==='sundry_workshop'))simBuild('sundry_workshop');
 const ws=s.workshops.filter(w=>w.type==='sundry_workshop');
 if(ws.length>=3)for(let j=0;j<3;j++){const w=ws[j],idx=s.workshops.indexOf(w);if(!w.recipeId)setWorkshopRecipe(idx,['charcoal','brick_tile','lime'][j]);const target=j===0?6:1;if(w.workers<target&&getIdleVillagers()>1)adjustWorkshopWorkers(idx,1);}
 for(const [i,bag] of [[1,s.caravanStash],[2,s.campStock]]){
  const reserve=Math.max(10,Math.ceil(away32(i)+(bag.cattle||0)+(bag.horse||0)));
  if((bag.rice||0)<reserve*6)simMove(0,i,'rice',Math.max(0,reserve*7-(bag.rice||0)));
  if((bag.hemp||0)<((bag.horse||0)*2+bag.cattle||0)*3)simMove(0,i,'hemp',Math.max(0,((bag.horse||0)*2+(bag.cattle||0))*5-(bag.hemp||0)));
  if(s[bank32[i]]<1000)simMove(0,i,'cash',Math.max(0,1500-s[bank32[i]]));
 }
 mark('sundry',ws.length>=3);mark('charcoal',s.stock.charcoal>0);mark('brick',s.stock.brick_tile>0);mark('lime',s.stock.lime>0);mark('craft_t1',hasTech('craft_t1'));mark('mil_t1',hasTech('mil_t1'));mark('mil_t2',hasTech('mil_t2'));mark('mil_t3',hasTech('mil_t3'));mark('mil_t4',hasTech('mil_t4'));mark('house2',s.sites.house.includes(2));mark('20_defenders',s.unarmedMilitia+simSum(REGULARS,u=>getHomeUnitCount(u)*u.manpower)>=20);
 if(s.raidState.active){mark('first_warning',true);}
 if(hasTech('craft_t1')&&s.stock.brick_tile>=10&&s.stock.lime>=5&&!s.sites.house.includes(2))simBuild('house',2);
 const old=s.day;advanceOneDay();qaEq(s.day,old+1,'回合前進');qaInvariant();if((s.day-1)%30===0)rows.push({day:s.day,morale:s.morale,food:getAvailableFoodUnits(),cash:s.copper,pop:s.population.totalVillagers,clay:s.stock.clay,brick:s.stock.brick_tile,lime:s.stock.lime,charcoal:s.stock.charcoal,tech:Object.keys(s.techs).filter(k=>s.techs[k]).length,deptShortage:s.moraleAudit?.changes.filter(x=>x.requested<0),workshops:ws.slice(0,3).map(w=>({recipe:w.recipeId,workers:w.workers,progress:w.progress}))});
}
return {milestones,rows,actions:simCtx.success,qa:GameState.battleReports?.slice(0,5).map(x=>({title:x.title,outcome:x.outcome}))};
})()
