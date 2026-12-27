/* Local test scenarios. Actual game functions loaded by core-check-runner.html. */
const QA_CASES=[];
function qa(group,title,fn){QA_CASES.push({group,title,fn});}
function qaAssert(ok,msg,actual,expected){if(!ok){let e=new Error(msg);e.qaAssertion=true;e.actual=actual;e.expected=expected;throw e;}}
function qaEq(a,b,msg){qaAssert(typeof a==='number'&&typeof b==='number'?Math.abs(a-b)<.021:Object.is(a,b),msg,a,b);}
function qaOk(x,msg){qaAssert(!!x,msg,x,true);}
function qaClone(v){return JSON.parse(JSON.stringify(v))}
function qaReset(n=1){GameState=createInitialState();GameState.atlas.chosen=true;initialMUpdates();ensureTroopTierCounts();GameState.batSeed=173;batConfigure(n,0);return GameState;}
/* Positive-path resource fixture, never used by the production game. The original
   qaReset is retained for opening, locked, shortage and legacy regression tests. */
function qaPlentiful(s=GameState){return m02In(s,()=>{
 if(s.qaFixture==='complete-village')return s;
 s.qaFixture='complete-village';
 s.population.totalVillagers=600;
 s.sites.house=Array(30).fill(3);s.houses=s.sites.house.length;
 s.sites.granary=Array(6).fill(3);s.granaries=s.sites.granary.length;
 s.sites.farm=[3,3,3];s.farms=30;
 s.barracks=[5,5,5];s.tradePostLevels=[5,5,5];s.tradePosts=3;s.academies=5;
 s.walls=5;s.hp32=wall32[5];s.forestStock=800;
 const allStock=(n,rice)=>({...Object.fromEntries(Object.keys(ITEMS).map(k=>[k,n])),rice});
 s.stock=allStock(150,30000);s.campStock=allStock(100,5000);s.caravanStash=allStock(100,5000);
 // Preserve the existing item catalog, including materials, equipment, medicine and livestock.
 s.stock.wood=8000;s.stock.stone=8000;s.stock.hemp=3000;
 s.campStock.hemp=1000;s.caravanStash.hemp=1000;
 s.copper=5000000;s.campCash=1000000;s.caravanStashCopper=1000000;
 const dims=['martial','scholar','agri','craft','trade'];
 for(let i=0;i<10;i++){
  const stats=Object.fromEntries(dims.map(k=>[k,k===dims[i%5]?80:55]));
  const g=createGeneralObj('驗證將領'+(i+1),stats,null,dims[i%5]);g.id='QA_G_'+(i+1);s.generals.push(g);
 }
 // Existing workshop schema: each level-one facility has three lines, initially idle.
 for(const w of WORKSHOP_TYPES){const b=++s.nextBuilding;
  for(let i=1;i<=lines32[1];i++)s.workshops.push({type:w.id,lv:1,building:b,slot:i,name:w.name,id:'QA_W'+b+'_'+i,workers:0,recipeId:null,remodelDays:0,inProgress:false,progress:0});
 }
 const siege=siegeWorks();for(const k of Object.keys(SIEGE_GEAR))siege.gear[k]=20;
 s.cashOpening=treasuryValues();localMilitary();ensurePopulation();
 return s;
 });}
function qaAdvanced(s=GameState){qaPlentiful(s);for(const b of TECH_BRANCHES)for(const t of b.items)s.techs[t.id]=true;return s;}

function qaInfo(p){return {id:p.partyId,state:p.state,mission:p.mission,people:localPeople(p),militia:p.unarmedMilitia||0,supplies:{...p.supplies},loot:p.loot,transport:p.transport,food:militaryDailyFood(p),feed:militaryDailyFeed(p),lastTravelFood:p.lastTravelFood,travelFed:p.travelFed,spirit:p.spirit}}
function qaEquip(u,t=1,n=1,stock=GameState.campStock){for(const [k,v] of Object.entries(getUnitTierRequirements(u,t)))stock[k]=(stock[k]||0)+v*n;}
function qaRecruitShields(n=4){const u=UNIT_TYPES.find(u=>u.id==='shield_infantry');militiaChange(n*u.manpower);qaEquip(u,1,n);GameState.recruitSelectedTier[u.id]=1;for(let i=0;i<n;i++)recruitUnit(u.id);qaEq(GameState.troops[u.id],n,'正式整編未建立預期兵力');return u;}
function qaDraft(n=4,cargo={rice:40},porters=3){let t=escortFrom().tiers;t.shield_infantry[1]=n;return {id:'',tab:'crew',leaderId:GameState.generals.find(free32)?.id,name:'QA部隊',tiers:t,porters,cattle:0,horses:0,purse:1000,cargo:{...cargo},days:5};}
function qaCreateArmy(n=4,cargo={rice:100}){qaPlentiful();qaRecruitShields(n);militaryDraft262=qaDraft(n,cargo,5);const plan=armyDraftPlan262(militaryDraft262);qaOk(plan.ok,'成立軍隊前置條件：'+plan.err.join('、'));const p=commitArmy262();qaOk(p&&p.partyId,'成立軍隊無回傳');return p;}
function qaSetInputs(bag){const box=document.getElementById('qa-fixtures');box.replaceChildren();for(const [id,v] of Object.entries(bag)){let e=document.createElement('input');e.id=id;e.value=v;box.append(e)}}
function qaFiniteStock(o,msg){for(const [k,v] of Object.entries(o||{}))qaAssert(typeof v==='number'&&Number.isFinite(v)&&v>=-1e-6,msg+' '+k,v,'非負有限數');}
function qaInvariant(s=GameState){return m02In(s,()=>{
 qaFiniteStock(s.stock,'村庫');qaFiniteStock(s.campStock,'庫部');qaFiniteStock(s.caravanStash,'商棧');
 const used=getAllocatedVillagers();qaOk(used<=s.population.totalVillagers,'人口重複分配 '+used+'/'+s.population.totalVillagers);qaOk(away32(2)<=capacity32(2),'軍營超容量');
 for(const p of militaryParties()){qaFiniteStock(p.supplies,'軍隊 '+p.partyId);qaOk(partyCargoUsed(p)<=p.transport.capacity+1e-6,'軍隊超載 '+p.partyId);for(const u of UNIT_TYPES)if(p.tiers?.[u.id])qaEq(sum32([1,2,3],t=>p.tiers[u.id][t]||0),p.squadCounts[u.id]||0,'兵階總數 '+u.id);}
 for(const u of UNIT_TYPES){const row=s.troopTierCounts[u.id];qaEq(sum32([1,2,3],t=>row[t]||0),s.troops[u.id]||0,'全村兵階總數 '+u.id);qaOk(Object.values(getHomeTierCounts(u)).every(x=>x>=0),'後備軍負數 '+u.id);}
 for(const c of [...s.caravans,...s.moored])qaFiniteStock(c.cargo,'商隊 '+c.id);
 return {population:s.population.totalVillagers,allocated:used,idle:getIdleVillagers(),camp:away32(2),campCap:capacity32(2)};
});}
qa('人口與軍營','開局人口、10座民房、各部門帳平衡',()=>{qaReset();qaEq(GameState.sites.house.length,10,'初始房屋');qaEq(getAllocatedVillagers()+getIdleVillagers(),GameState.population.totalVillagers,'人口加總');return qaInvariant()});
qa('人口與軍營','119鄉勇重現：編制增119、未入伍軍營不增',()=>{qaReset();qaPlentiful();const before={n:GameState.unarmedMilitia,idle:getIdleVillagers(),camp:away32(2),used:getBureauUsage().militaryUsed,total:GameState.population.totalVillagers};militiaChange(119);qaEq(GameState.unarmedMilitia,before.n+119,'鄉勇');qaEq(getIdleVillagers(),before.idle-119,'閒置');qaEq(away32(2),before.camp,'未入伍的鄉勇仍在村');qaEq(getBureauUsage().militaryUsed,before.used+119,'軍事編制');qaEq(GameState.population.totalVillagers,before.total,'人口守恆');return {before,after:qaInvariant()}});
qa('人口與軍營','正規盾兵由鄉勇整編、兵庫扣裝、不扣閒置',()=>{qaReset();qaPlentiful();const u=UNIT_TYPES.find(u=>u.id==='shield_infantry');militiaChange(8);qaEquip(u);let b={idle:getIdleVillagers(),m:GameState.unarmedMilitia,camp:away32(2),stock:qaClone(GameState.campStock),n:GameState.troops[u.id]};recruitUnit(u.id);qaEq(GameState.unarmedMilitia,b.m-u.manpower,'鄉勇扣除');qaEq(getIdleVillagers(),b.idle,'不可扣閒置');qaEq(away32(2),b.camp+u.manpower,'軍營應增加');qaEq(GameState.troops[u.id],b.n+1,'兵力增加');for(const [k,n] of Object.entries(getUnitTierRequirements(u,1)))qaEq(GameState.campStock[k],b.stock[k]-n,'兵庫扣 '+k);return {before:b,after:qaInvariant()}});
qa('人口與軍營','沒有鄉勇時，即使閒置及裝備足夠也不能入伍',()=>{qaReset();qaPlentiful();GameState.unarmedMilitia=0;const u=UNIT_TYPES.find(u=>u.id==='shield_infantry');qaEquip(u);const before=JSON.stringify([GameState.troops,GameState.campStock,GameState.population]);recruitUnit(u.id);qaEq(JSON.stringify([GameState.troops,GameState.campStock,GameState.population]),before,'不合法整編不得扣資產');return qaInvariant()});
qa('人口與軍營','退伍返回鄉勇並全額退裝',()=>{qaReset();qaPlentiful();const u=qaRecruitShields(1),b={m:GameState.unarmedMilitia,stock:qaClone(GameState.campStock),idle:getIdleVillagers(),camp:away32(2)};disbandUnit(u.id);qaEq(GameState.unarmedMilitia,b.m+u.manpower,'退伍鄉勇');qaEq(getIdleVillagers(),b.idle,'退伍不能直接回閒置');qaEq(away32(2),b.camp-u.manpower,'軍營減少');for(const [k,n] of Object.entries(getUnitTierRequirements(u,1)))qaEq(GameState.campStock[k],(b.stock[k]||0)+n,'退裝 '+k);return qaInvariant()});
qa('人口與軍營','軍營已滿阻擋整編、不扣裝',()=>{qaReset();qaPlentiful();GameState.unarmedMilitia=10;const u=UNIT_TYPES.find(u=>u.id==='shield_infantry');GameState.troops[u.id]=capacity32(2);GameState.troopTierCounts[u.id][1]=capacity32(2);qaEquip(u);let before=JSON.stringify([GameState.unarmedMilitia,GameState.campStock,GameState.troops]);recruitUnit(u.id);qaEq(JSON.stringify([GameState.unarmedMilitia,GameState.campStock,GameState.troops]),before,'超容量不得整編')});
qa('人口與軍營','流民入籍耗糧、人口與村口存量守恆',()=>{qaReset();GameState.vagrantsAtGate=5;GameState.stock.fresh_meat=0;GameState.stock.rice=200;const a=GameState.population.totalVillagers,b=getAvailableFoodUnits();recruitVagrants(3);qaEq(GameState.population.totalVillagers,a+3,'村民');qaEq(GameState.vagrantsAtGate,2,'流民');qaEq(getAvailableFoodUnits(),b-30,'口糧');return qaInvariant()});
qa('庫存財庫','庫部／村庫調撥守恆與拒絕超量',()=>{qaReset();GameState.stock.rice=1000;GameState.campStock.rice=0;const b=GameState.stock.rice;qaSetInputs({from32:0,to32:2,what32:'rice',qty32:10});transfer32();qaEq(GameState.stock.rice,b-10,'村庫扣');qaEq(GameState.campStock.rice,10,'庫部收');qaSetInputs({from32:2,to32:0,what32:'rice',qty32:11});transfer32();qaEq(GameState.campStock.rice,10,'不足不得扣');return qaInvariant()});
qa('庫存財庫','財庫調撥守恆、帳簿記錄不算收入',()=>{qaReset();const a=GameState.copper,b=GameState.campCash;qaSetInputs({from32:0,to32:2,what32:'cash',qty32:50});transfer32();qaEq(GameState.copper,a-50,'村落');qaEq(GameState.campCash,b+50,'軍營');qaOk(cashEntries().some(x=>x.to==='軍營'&&x.amount===50),'帳簿調撥');return {before:{a,b},after:treasuryValues()}});
qa('庫存財庫','倉庫滿載拒絕超容量',()=>{qaReset();GameState.stock={rice:getWarehouseCapacity()-5};qaEq(addStockSafe('rice',10),5,'可存入上限');qaEq(getWarehouseUsed(),getWarehouseCapacity(),'容量');qaEq(addStockSafe('rice',1),0,'滿倉拒絕')});
qa('庫存財庫','物資載重與貨單搬移守恆',()=>{qaReset();const src={rice:30},dst={rice:2};const moved=transferStock(src,dst,'rice',15,8);qaEq(moved,8,'載重限制');qaEq(src.rice+dst.rice,32,'移轉守恆');qaOk(src.rice>=0,'負庫存')});
qa('軍隊補給','建隊與貨單：兵力、挑夫、軍費、軍糧實際撥補',()=>{qaReset();const p=qaCreateArmy();qaEq(GameState.campStock.rice,4900,'庫部糧');qaEq(p.supplies.rice,100,'隨隊糧');qaEq(GameState.campCash,999000,'庫部軍費');qaEq(p.loot,1000,'隨隊軍費');qaEq(localPeople(p),4,'軍隊兵力');return {party:qaInfo(p),invariants:qaInvariant()}});
qa('軍隊補給','編成待命改貨單：增加扣庫部、卸貨返庫、不複製兵力',()=>{qaReset();const p=qaCreateArmy(),men=GameState.troops.shield_infantry,b=GameState.campStock.rice;militaryDraft262={...qaDraft(),id:p.partyId,leaderId:p.leaderId,tiers:qaClone(p.tiers),porters:p.transport.porters,purse:p.loot,cargo:{rice:70}};qaOk(armyDraftPlan262(militaryDraft262).ok,'改編條件');commitArmy262();qaEq(p.supplies.rice,70,'軍隊剩糧');qaEq(GameState.campStock.rice,b+30,'庫部退還');qaEq(GameState.troops.shield_infantry,men,'不得增加兵力');return qaInfo(p)});
qa('軍隊補給','負貨量或庫存不足的改編不能成交',()=>{qaReset();const p=qaCreateArmy();militaryDraft262={...qaDraft(),id:p.partyId,leaderId:p.leaderId,tiers:qaClone(p.tiers),porters:p.transport.porters,purse:p.loot,cargo:{rice:999999}};let b=JSON.stringify([GameState.campStock,p.supplies,p.loot]);qaOk(!armyDraftPlan262(militaryDraft262).ok,'超額不允許');qaOk(!commitArmy262(),'拒絕成交');qaEq(JSON.stringify([GameState.campStock,p.supplies,p.loot]),b,'拒絕時不改資產')});
qa('軍隊補給','待命軍每日扣庫部糧、不扣隨軍貨單',()=>{
 qaReset();const p=qaCreateArmy(),store=GameState.campStock;
 // Isolate the food sources, not the animals: all cattle and horses remain in the rich fixture.
 store.fresh_meat=0;for(const k of EXTRA_FOOD)store[k]=0;store.cured_meat=store.ration=0;
 const before=qaClone(store),bag=qaClone(p.supplies);
 const personnelFood=partyCount32(p)+localPeople(p)*(UNIT_TYPES.find(u=>u.id==='shield_infantry').food-1);
 const cattleFeed=before.cattle||0,horseFeed=2*(before.horse||0);
 const hempNeed=Math.min(before.hemp||0,cattleFeed+horseFeed);
 const riceNeed=personnelFood+cattleFeed+horseFeed-hempNeed;
 finance32();
 qaEq(before.rice-store.rice,riceNeed,'待命軍部門每日耗糧（人員口糧、庫部牛馬草料不足折米）');
 qaEq(before.hemp-store.hemp,hempNeed,'庫部牛馬草料');
 qaEq(store.cattle,before.cattle,'牲畜數量不可減少');qaEq(store.horse,before.horse,'戰馬數量不可減少');
 qaEq(JSON.stringify(p.supplies),JSON.stringify(bag),'待命不動任何隨隊物資');
 return {personnelFood,cattleFeed,horseFeed,riceNeed,hempNeed,party:qaInfo(p),campBefore:before.rice,campAfter:store.rice};
});
qa('軍隊補給','出發後每日扣隨軍糧，第二次呼叫不得重複扣除',()=>{qaReset();const p=qaCreateArmy();duty(p,'patrol','B01',5);GameState.day++;const b=p.supplies.rice,n=militaryDailyFood(p),camp=GameState.campStock.rice;qaOk(eatTravel(p),'應有足糧');qaEq(p.supplies.rice,b-n,'實際扣糧');qaOk(eatTravel(p),'同日應回傳已供應');qaEq(p.supplies.rice,b-n,'同日只扣一次');qaEq(GameState.campStock.rice,camp,'外派不可扣庫部');return {before:b,need:n,after:qaInfo(p)}});
qa('軍隊補給','完整推進回合：外派巡防確實扣一次糧',()=>{qaReset();const p=qaCreateArmy();qaOk(issueDuty(p,'patrol_'),'正式巡防派遣');const b=p.supplies.rice,day=GameState.day,need=militaryDailyFood(p);advanceOneDay();qaEq(GameState.day,day+1,'回合推進');qaEq(p.lastTravelFood,GameState.day,'每日記錄');qaEq(p.supplies.rice,b-need,'正式回合外派扣糧');return {before:b,after:qaInfo(p),need,invariants:qaInvariant()}});
qa('軍隊補給','返程每日扣糧，返村後保留編隊及剩餘物資',()=>{qaReset();const p=qaCreateArmy();duty(p,'patrol','B01',5);startReturn(p,2,'返程中');let b=p.supplies.rice,n=militaryDailyFood(p);GameState.day++;tickReturns();qaEq(p.supplies.rice,b-n,'返程第一日');tickReturns();qaEq(p.supplies.rice,b-n,'同日不重扣');GameState.day++;tickReturns();let q=partyById(p.partyId);qaOk(q&&q.state==='ready','返村仍為待命軍');qaEq(q.supplies.rice,b-n*2,'返村保留剩餘貨單');return qaInfo(q)});
qa('軍隊補給','缺糧扣士氣，不能憑空增加糧',()=>{qaReset();const p=qaCreateArmy();duty(p,'patrol','B01',5);p.supplies={rice:0};p.spirit=90;GameState.day++;qaOk(!eatTravel(p),'缺糧應失敗');qaEq(p.spirit,75,'士氣下降');eatTravel(p);qaEq(p.spirit,75,'同日只扣一次');qaEq(p.supplies.rice,0,'不得產生糧');return qaInfo(p)});
qa('軍隊補給','馬料先苧麻再米、人員鮮肉折糧',()=>{qaReset();const p=qaCreateArmy();p.transport.horses=2;p.supplies={hemp:3,rice:100,fresh_meat:2};const n=militaryDailyFood(p),feed=militaryDailyFeed(p);qaOk(militaryEat(p),'供食成功');qaEq(p.supplies.hemp,0,'苧麻');qaEq(p.supplies.fresh_meat,0,'鮮肉');qaEq(p.supplies.rice,100-(feed-3)-(n-4),'共享米量');return qaInfo(p)});
qa('軍隊補給','預估 canFeed 不得真的扣糧',()=>{qaReset();const p=qaCreateArmy();const b=JSON.stringify(p.supplies);qaOk(canFeed(p,2),'夠兩天');qaEq(JSON.stringify(p.supplies),b,'預覽不可寫回貨單')});
qa('軍隊補給','解編入庫含糧火藥與器械、重複結算不可複製',()=>{qaReset();const p=qaCreateArmy(4,{rice:40});p.supplies.gunpowder=5;p.supplies['gear:ram']=1;siegeWorks().gear.ram=0;const a=GameState.campStock.rice,b=GameState.campStock.gunpowder||0;settleCargo(p);qaEq(GameState.campStock.rice,a+40,'糧回庫');qaEq(GameState.campStock.gunpowder,b+5,'火藥回庫');qaEq(siegeWorks().gear.ram,1,'器械回庫');settleCargo(p);qaEq(GameState.campStock.rice,a+40,'不能重複入庫');qaEq(siegeWorks().gear.ram,1,'器械不能重複')});
qa('商業與商隊','商隊口糧扣除及商品專用保留',()=>{qaReset();const c={cargo:{rice:30,fresh_meat:5,hemp:2},goodsOnly:{fresh_meat:true}};qaEq(consumeCaravanFood(c,4),0,'供糧');qaEq(c.cargo.rice,26,'米扣');qaEq(c.cargo.fresh_meat,5,'商品不扣');qaEq(consumeHorseFeedCaravan(c,4),0,'馬料');qaEq(c.cargo.hemp,0,'苧麻');qaEq(c.cargo.rice,24,'米補馬料');return c});
qa('商業與商隊','城鎮價格、限額與市場存量皆有效',()=>{qaReset();const t=GameState.towns.C02,price=getItemTradePricing(t,'rice');qaOk(price.buyPrice>0&&price.sellPrice>0,'價格有效');qaOk(getSupplyQuota(t,'rice','buy')>=0,'供應上限');qaFiniteStock(t.monthlyStock,'城鎮庫存');return price});
qa('商業與商隊','NPC 市場運行後貨幣與物資不為負',()=>{qaReset();npcMarkets();for(const t of Object.values(GameState.towns)){if(t.monthlyStock)qaFiniteStock(t.monthlyStock,'市場 '+t.id);qaOk(!Number.isFinite(t.copperPool)||t.copperPool>=0,'市場資金 '+t.id)}return {towns:Object.keys(GameState.towns).length}});
qa('商業與商隊','商報開始、交易事件及回歸紀錄',()=>{qaReset();const cv={id:'QA-CV',cargo:{rice:20},copper:100,porters:2,cattle:0,horses:0,guards:0,townId:'C02'};reportStart(cv);reportEvent(cv,'買入',-10,{item:'rice',qty:2});reportEnd(cv,'返村');const rows=tradeReports();qaOk(rows.length>0,'商報存在');return rows.slice(0,1)});
qa('村莊經營','農田預估同一公式、無負產量',()=>{qaReset();const f={crop:'rice',workers:3,effectiveDays:90,extraWorkerDays:5,firstHarvest:false};const a=cropYield262(f),b=cropYield262({...f,effectiveDays:20});qaOk(a.amount>b.amount&&b.amount>=0,'成熟度產量遞增');return {mature:a,early:b}});
qa('村莊經營','建築升級實際扣木石，資源不足不升級',()=>{qaReset();qaPlentiful();GameState.stock.wood=1300;GameState.stock.stone=700;const old=GameState.barracks[0];upgrade32('camp',0);qaEq(GameState.barracks[0],old+1,'升級');qaEq(GameState.stock.wood,100,'木材');qaEq(GameState.stock.stone,100,'石材');upgrade32('camp',0);qaEq(GameState.barracks[0],old+1,'不足不升級')});
qa('村莊經營','工坊工人調配受閒置人口限制',()=>{qaReset();qaPlentiful();GameState.workshops.push({name:'QA工坊',workers:0,slot:1,lv:1,recipeId:null});const i=GameState.workshops.length-1,b=getIdleVillagers();adjustWorkshopWorkers(i,1);qaEq(GameState.workshops[i].workers,1,'增加工人');qaEq(getIdleVillagers(),b-1,'閒置減少');adjustWorkshopWorkers(i,-1);qaEq(getIdleVillagers(),b,'回到閒置')});
qa('村莊經營','村落日常食物、馬料、庫存資源優先順序',()=>{qaReset();GameState.stock.fresh_meat=3;GameState.stock.rice=20;GameState.stock.hemp=2;qaEq(consumeVillageFood(10),0,'口糧');qaEq(GameState.stock.rice,16,'肉折抵後扣米');qaEq(consumeHorseFeedVillage(5),0,'馬料');qaEq(GameState.stock.hemp,0,'先苧麻');qaEq(GameState.stock.rice,13,'再米')});
qa('村莊經營','多回合真實推進與人口／各類庫存不為負',()=>{qaReset();qaPlentiful();let rows=[];for(let i=0;i<12;i++){const b=GameState.day;advanceOneDay();if(GameState.day===b){let e=new Error('遊戲遇到選擇／收成，需確認停點；第 '+b+' 日');e.qaBlocked=true;throw e}qaEq(GameState.day,b+1,'不可跳回合');rows.push(qaInvariant())}return rows});
qa('武將與研究','武將專長上限、五維範圍與經驗成長資料',()=>{qaReset();for(const g of GameState.generals){qaOk(Object.values(g.stats).every(x=>Number.isFinite(x)&&x>=0&&x<=100),'五維範圍');qaOk(skillsOf32(g).length<=5,'專長上限');const peak=peakM02(g.stats);qaOk(Object.hasOwn(g.stats,peak),'最高維度存在');qaOk(Number.isFinite(xpNeed32(g.stats[peak]))&&xpNeed32(g.stats[peak])>0,'升級門檻')};return GameState.generals.map(g=>({stats:g.stats,skills:skillsOf32(g)}))});
qa('武將與研究','將領五維經驗累積不使其他武將改變',()=>{qaReset();let [g,h]=GameState.generals;const b=JSON.stringify(h);train32(g,'martial',5,5);qaEq(JSON.stringify(h),b,'其他武將不變');return {stats:g.stats,skills:skillsOf32(g)}});
qa('地圖與存檔','世界座標、城鎮與新局出生點有效',()=>{qaReset();const snap=SHAtlas.snapshot();qaOk(snap.towns.length>0,'城鎮存在');qaOk(snap.towns.every(x=>Number.isFinite(x.x)&&Number.isFinite(x.y)),'城鎮座標');qaOk(SHAtlas.sites.every(x=>Number.isFinite(x.lat)&&Number.isFinite(x.lon)),'出生點');const route=SHAtlas.route('C01','C02');qaEq(route[0],'C01','路線起點');qaEq(route.at(-1),'C02','終點');return {towns:snap.towns.length,sites:SHAtlas.sites.length,route}});
qa('地圖與存檔','本版本存檔讀回人口、資產、軍隊與地圖',()=>{qaReset();const p=qaCreateArmy();const b={n:GameState.population.totalVillagers,stock:qaClone(GameState.campStock),bag:qaClone(p.supplies),site:GameState.atlas.site};GameState=migrateSaveState(qaClone(GameState));qaEq(GameState.population.totalVillagers,b.n,'人口');qaEq(JSON.stringify(GameState.campStock),JSON.stringify(b.stock),'軍營貨物');qaEq(JSON.stringify(partyById(p.partyId).supplies),JSON.stringify(b.bag),'隨軍貨物');qaEq(GameState.atlas.site,b.site,'村址');return qaInvariant()});
qa('地圖與存檔','拒絕不相容版本及不合法地圖',()=>{qaReset();let a=qaClone(GameState);a.version='V2.4.0';let rejected=false;try{migrateSaveState(a)}catch{rejected=true}qaOk(rejected,'舊版必須拒絕');a=qaClone(GameState);a.atlas.site='INVALID';rejected=false;try{migrateSaveState(a)}catch{rejected=true}qaOk(rejected,'不合法地圖拒絕')});
qa('地圖與存檔','5人出生點不同、世界同一、村庫分離',()=>{qaReset(5);const states=m02States(),anchors=states.map(s=>SHAtlas.home(s).anchor);qaEq(new Set(anchors).size,5,'村址不可重疊');qaOk(states.every(s=>s.towns===states[0].towns),'共享城鎮');qaOk(new Set(states.map(s=>s.stock)).size===5,'獨立村庫');return anchors});
for(let n=1;n<=5;n++)qa('同步回合','同步 '+n+' 人完成後只推進一次',()=>{qaReset(n);for(let i=1;i<=n;i++){qaEq(m02Seat(),i,'席位');qaEq(GameState.day,1,'未全員完成前不得推進');advanceOneDay()}qaOk(m02States().every(s=>s.day===2),'全員進入下回合');qaEq(m02Seat(),1,'回到第一席')});
qa('同步回合','單人模式不得受時間上限自動推進',()=>{qaReset();batWorld().opened-=100000;batComplete(true);qaEq(GameState.day,1,'單人等待玩家完成')});
qa('同步回合','同步多人離線席位可自動完成且世界同日',()=>{qaReset(3);batPresence(2,false);advanceOneDay();advanceOneDay();qaOk(m02States().every(s=>s.day===2),'離線席位不阻塞');return batWorld().players});
function qaBattleSnapshot(type='field',attacker='left',unit='shield_infantry',enemy='archer',ammo=30){
 const sides={};for(const side of ['left','right']){const id=side,u=side==='left'?unit:enemy,oid=id+'-officer';const data=BATData.units?.find?.(x=>x.id===u)||UNIT_TYPES.find(x=>x.id===u);sides[side]={kind:side==='left'?'player':'npc',commanderId:id,intel:5,deploymentMode:'auto',armies:[{id,ownerId:id,operatorId:id,homeId:id,baseId:id,morale:85,fatigue:0,cash:0,supportPeople:0,offline:false,villageDefense:false,stopLoss:{},technologies:[],policies:[],inventory:{rice:500,gunpowder:ammo},officers:[{id:oid,name:id,stats:{martial:70},skills:[]}],leaderId:oid,groups:[{id:id+'-1',unit:u,tier:u==='artillery'?3:1,count:Math.max(1,Math.floor(40/(data?.manpower||1))),level:1,tactic:'advance',siegeOrder:'auto',position:null,officerId:oid}]}]}}
 return {schemaVersion:'BAT/1',battleId:'QA-'+type,revision:GAME_VERSION,fortArt:'city',siteId:'B01',seed:173,type,round:1,attacker,playerAssetInvolved:true,forts:type==='field'?[]:[{id:'wall',kind:'wall',hp:100,maxHp:100},{id:'gate',kind:'gate',hp:60,maxHp:60}],sides,terrain:[]};
}
function qaBattleResult(s){const prior=JSON.stringify(s),r=BATContract.resolve(s);qaOk(r.status==='resolved-preview','戰鬥引擎：'+JSON.stringify(r.errors||r.reasons||r.status));qaEq(JSON.stringify(s),prior,'引擎不可修改原快照');for(const a of r.armies){qaEq(a.initialPeople,a.remainingPeople+a.unclassifiedLoss,'戰鬥人口守恆 '+a.armyId);qaOk(a.consumed.gunpowder>=0&&a.consumed.gunpowder<=s.sides[a.side].armies[0].inventory.gunpowder,'火藥不能超扣或負數');}return r}
for(const [type,attacker] of [['field','left'],['siege','left'],['defense','right']])qa('戰鬥與結算',type+' '+attacker+' 戰鬥人口、耐久、重播一致',()=>{qaReset();const s=qaBattleSnapshot(type,attacker),r=qaBattleResult(s),prior=JSON.stringify(r),t=BATReplay.build(s,r);qaOk(t,'重播可建立');qaOk(t.at(t.duration).done,'有最終畫面');qaEq(JSON.stringify(r),prior,'重播不能修改結算');for(const f of r.sections||[]){qaOk(f.hp>=0&&f.hp<=f.maxHp,'城防耐久');qaOk((f.climbRatio||0)<=1,'登牆比例')};return {outcome:r.outcome,rounds:r.rounds,sections:r.sections,armies:r.armies.map(a=>({side:a.side,initial:a.initialPeople,remain:a.remainingPeople,consumed:a.consumed}))}});
qa('戰鬥與結算','火銃有火藥與無火藥均可戰、不得超扣',()=>{qaReset();const a=qaBattleResult(qaBattleSnapshot('field','left','gunner','archer',20)),b=qaBattleResult(qaBattleSnapshot('field','left','gunner','archer',0));qaEq(b.armies.find(x=>x.side==='left').consumed.gunpowder,0,'零火藥');return {withAmmo:a.armies[0].consumed,withoutAmmo:b.armies[0].consumed}});
qa('戰鬥與結算','同種子相同配置結果可重現、不依演示畫面',()=>{qaReset();const s=qaBattleSnapshot('siege');qaEq(JSON.stringify(qaBattleResult(s)),JSON.stringify(qaBattleResult(s)),'確定性結算')});
qa('戰鬥與結算','城防分段不增加最大耐久、門可獨立破壞',()=>{qaReset();const fs=BATScenario.forts(qaBattleSnapshot('siege'));qaEq(fs.reduce((n,f)=>n+f.maxHp,0),160,'城牆與門總耐久');qaEq(fs.filter(f=>f.kind==='wall').length,2,'兩段城牆');qaEq(fs.filter(f=>f.kind==='gate').length,1,'一城門');return fs});
qa('戰鬥與結算','正式世界遭遇戰結算、同一事件不得重複寫回',()=>{qaReset();const p=qaCreateArmy(8,{rice:100});duty(p,'campaign','B01',2);p.position='B01';p.state='active';const force=levyForce('山賊',5,1),cfg={title:'QA遭遇',mode:'site',party:p,parties:[p],force,noMobilize:true,encounterKey:'qa-same-battle'};const r=resolveWorldBattle(cfg),b=GameState.batSequence;qaOk(r.battleId,'戰報 ID');const same=resolveWorldBattle(cfg);qaEq(same.battleId,r.battleId,'重複事件');qaEq(GameState.batSequence,b,'不可二次寫回');return {report:r.battleId,sequence:b,party:qaInfo(p)}});
qa('戰鬥與結算','斥候同一出發事件不重複抽取',()=>{qaReset();batScout({id:'B01',partyId:'A1'});batScout({id:'B01',partyId:'A1'});qaEq(Object.keys(GameState.batScouts).length,1,'一次情報記錄');qaOk(intelLevel('B01')>0,'情報有結果')});
qa('戰鬥與結算','無玩家接觸的 NPC 國戰使用背景模擬',()=>{qaReset();const s=nationState(),col=r=>({r,id:domain(r)[0].id,n:100,left:100,power:20,arrival:1,days:1,units:[{id:'shield_infantry',tier:3,men:100}]});const w={id:42,target:domain(2)[0].id,direction:'QA',atk:3,def:2,first:1,deadline:0,columns:[col(3),col(2)],grain:{2:100,3:100},round:0,homeLoss:0,enemyLoss:0};s.active=w;fieldRound(s,w,1);qaEq(GameState.batSequence,0,'不得生成玩家戰鬥重播');return {round:w.round}});
qa('美術與介面','正式渲染器載入城防、攻城塔、衝車及兵種；攻守兩向重播',async()=>{qaReset();const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=900;document.body.append(canvas);const v=BATBattlefieldView.mount(canvas);for(let i=0;i<60;i++){const a=v.status();if(a.siegeBackground&&a.ramR1&&a.towerR1&&a.units&&a.background&&a.gear)break;await new Promise(r=>setTimeout(r,100));}const status=v.status();for(const k of ['siegeBackground','ramR1','towerR1','units','background','gear'])qaOk(status[k],'素材未載入 '+k);for(const [type,attacker] of [['siege','left'],['defense','right']]){const s=qaBattleSnapshot(type,attacker),r=qaBattleResult(s),t=BATReplay.build(s,r);let b=JSON.stringify(r);v.setScene(t.at(0));v.setScene(t.at(t.duration/2));v.setScene(t.at(t.duration));qaEq(JSON.stringify(r),b,'畫面不改寫結果')}return status});
qa('網路接口','目前同步網路協定與保留功能狀態一致',()=>{const p=SHNetProtocol;qaEq(p.currentGameMaxPlayers,5,'五人上限');qaEq(p.gameSchema,GAME_VERSION,'版本一致');qaOk(p.features.accounts&&p.features.lobby,'帳號與大廳');return {protocol:p.protocol,features:p.features,note:'不代表已完成跨機連線測試；世界同步與命令接口尚未啟用'}});
qa('玩家存檔','匯入存檔複本，追蹤三個實際回合的人口與資產',()=>{
 if(!globalThis.QA_INPUT?.trim())return {qaStatus:'SKIP',reason:'未提供存檔碼，此項為選用'};
 const raw=globalThis.QA_INPUT.trim(),parsed=JSON.parse(raw.startsWith('{')?raw:new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0))));
 qaOk(parsed&&Number.isFinite(parsed.day)&&parsed.population&&parsed.stock,'存檔格式');
 GameState=migrateSaveState(parsed);GameState.atlas.chosen=true;
 const evidence=globalThis.QA_TRACE=[];
 function snapshot(){return m02States().map(s=>m02In(s,()=>({seat:m02Seat(s),day:s.day,stock:qaClone(s.stock),campStock:qaClone(s.campStock),cash:s.copper,campCash:s.campCash,population:qaClone(s.population),militia:s.unarmedMilitia,armies:militaryParties().map(qaInfo),caravans:qaClone(s.caravans)})))}
 evidence.push({phase:'before',state:snapshot()});
 for(let i=0;i<3;i++){let prev=GameState.day;for(let j=0;j<5&&GameState.day===prev;j++)advanceOneDay();evidence.push({phase:'turn '+(i+1),state:snapshot()});if(GameState.day===prev)return {qaStatus:'BLOCKED',reason:'回合尚未推進，可能等待玩家決策或席位操作，已保留前後紀錄'};for(const s of m02States())qaInvariant(s);}
 return {turns:3,trace:evidence};
});
qa('商業與商隊','正式派遣扣商棧庫存與金錢，實際下一回合扣隨隊糧',()=>{
 qaReset();qaPlentiful();GameState.caravanStash.rice=200;GameState.caravanStashCopper=1000;
 const town=Object.values(GameState.towns).filter(t=>!t.hidden&&!tradeBanned(t)).sort((a,b)=>b.dist-a.dist)[0];qaOk(town,'可交易城鎮');
 activeCaravanSetupDraft={townId:town.id,leaderId:GameState.generals.find(free32)?.id,porters:4,guards:0,cattle:0,horses:0,copper:300,escort:escortFrom()};
 activeCaravanCargoDraft={rice:60};cargoLocks={};
 dispatchCaravan(true);const cv=GameState.caravans.at(-1);qaOk(cv,'派遣成功');
 qaEq(GameState.caravanStash.rice,140,'商棧糧');qaEq(GameState.caravanStashCopper,700,'商棧資金');qaEq(cv.cargo.rice,60,'商隊糧');qaEq(cv.copper,300,'商隊資金');
 const day=GameState.day,food=militaryDailyFood({...cv.escort,transport:cv,leaderId:cv.leaderId});advanceOneDay();
 qaEq(GameState.day,day+1,'實際回合');qaEq(cv.cargo.rice,60-food,'隨隊實際耗糧');return {day:GameState.day,caravan:qaClone(cv),need:food};
});
qa('庫存財庫','正式貨單雙向調撥，不重複複製物資',()=>{
 qaReset();qaPlentiful();GameState.stock.wood=100;GameState.campStock.stone=40;GameState.campStock.wood=0;GameState.stock.stone=0;
 activeStashTransferDraft={camp:true,toVillage:{stone:10},toStash:{wood:10}};confirmStashTransfer();
 qaEq(GameState.stock.wood,90,'村庫木材');qaEq(GameState.campStock.wood,10,'庫部木材');qaEq(GameState.stock.stone,10,'村庫石材');qaEq(GameState.campStock.stone,30,'庫部石材');
 const b=JSON.stringify([GameState.stock,GameState.campStock]);confirmStashTransfer();qaEq(JSON.stringify([GameState.stock,GameState.campStock]),b,'不可重複成交');
});

qa('完整資源測試村','全品項三庫、三財庫、全類工坊及合法人口容量',()=>{
 qaReset();qaPlentiful();
 for(const [name,bag] of [['村庫',GameState.stock],['商棧',GameState.caravanStash],['庫部',GameState.campStock]])for(const k of Object.keys(ITEMS))qaOk(bag[k]>0,name+' 缺少 '+k);
 qaOk(getWarehouseUsed()<=getWarehouseCapacity(),'村庫容量');qaOk(getExchangeWarehouseUsed()<=getExchangeWarehouseCap(),'商棧容量');qaOk(campUsed34()<=capacity32(2)*200,'庫部容量');
 qaOk(away32(0)<=capacity32(0),'村莊床位');qaOk(away32(1)<=capacity32(1),'商棧人員容量');
 qaOk(WORKSHOP_TYPES.every(w=>GameState.workshops.some(x=>x.type===w.id)),'各工坊均建成');
 qaOk(Object.keys(SIEGE_GEAR).every(k=>siegeWorks().gear[k]>0),'全器械');
 qaOk(GameState.generals.filter(free32).length>=10,'可任命之將領');
 return {catalogItems:Object.keys(ITEMS).length,stock:qaClone(GameState.stock),campStock:qaClone(GameState.campStock),caravanStash:qaClone(GameState.caravanStash),cash:treasuryValues(),capacities:[capacity32(0),capacity32(1),capacity32(2)],workshops:GameState.workshops.length,gear:qaClone(siegeWorks().gear),population:qaInvariant()};
});
qa('完整資源測試村','全科技專用場景：全正規兵種與可用兵階實際整編扣裝',()=>{
 qaReset();qaAdvanced();qaOk(militiaChange(200),'編入200鄉勇');
 const result=[];
 for(const u of UNIT_TYPES.filter(u=>u.id!=='footman'))for(const tier of u.fixedTier?[u.fixedTier]:[1,2,3]){
  const req=getUnitTierRequirements(u,tier),before=qaClone(GameState.campStock),n=GameState.troopTierCounts[u.id][tier],m=GameState.unarmedMilitia;
  GameState.recruitSelectedTier[u.id]=tier;recruitUnit(u.id);
  qaEq(GameState.troopTierCounts[u.id][tier],n+1,u.id+' T'+tier+' 整編');
  qaEq(GameState.unarmedMilitia,m-u.manpower,u.id+' 鄉勇扣除');
  for(const [k,v] of Object.entries(req))qaEq(GameState.campStock[k],before[k]-v,u.id+' T'+tier+' 裝備 '+k);
  result.push({unit:u.id,tier,requirements:req});
 }
 return {units:result,remaining:qaInvariant()};
});
qa('完整資源測試村','未解鎖科技仍拒絕高階兵種（富裕不代表可跳過研究）',()=>{
 qaReset();qaPlentiful();qaOk(militiaChange(50),'鄉勇');
 const u=UNIT_TYPES.find(x=>x.id==='artillery'),b=JSON.stringify([GameState.troops,GameState.campStock,GameState.unarmedMilitia]);recruitUnit(u.id);qaEq(JSON.stringify([GameState.troops,GameState.campStock,GameState.unarmedMilitia]),b,'未研究不得整編火炮');
});
