/* 山河策　第三代 · 世界與指令。伺服器和單機共用，日期表示正要結算的日子。 */
(()=>{
'use strict';
if(typeof require==='function')for(const key of ['arsenal','nation','council','fronts','league'])require('./'+key+'.js');
const {floor,ceil,min,max,round}=Math,vals=Object.values,keys=Object.keys;
const clone=x=>structuredClone(x),check=(p,msg)=>{if(!p)throw Error(msg)};
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clip=(x,l,h)=>min(h,max(l,x));
const rand=g=>{g.seed=(Math.imul(g.seed,1664525)+1013904223)>>>0;return g.seed/4294967296};
const int=(g,l,h)=>floor(rand(g)*(h-l+1))+l;
// 軍功按實收累積，未滿一功的折算餘額跨季保留。
function earn(g,v,key,value,enemy=0){
 if(key==='grain')League.stat(g,v,'grain',value);
 const rates={contract:500,market:250,grain:125,aid:500,donation:500};
 const unit=rates[key]||1,season=floor((g.day-1)/30);
 const book=v.meritBook??={carry:{},earned:{}};
 if(book.season!==season){book.season=season;book.earned={}}
 const total=(book.carry[key]||0)+value;
 const whole=floor((total+1e-8)/unit),used=book.earned[key]||0;
 const cap=({aid:10,donation:5,market:20,contract:20,grain:20})[key]??Infinity;
 const points=min(whole,max(0,cap-used));
 book.carry[key]=max(0,total-whole*unit);
 book.earned[key]=used+points;
 if(points){
  v.merit+=points;League.stat(g,v,'points',points,enemy);
  const label={contract:'國家採購',market:'城池供貨',grain:'軍糧',aid:'盟村淨援助',donation:'國庫核銷',road:'驛道完工'};
  if(label[key]&&v.logs)log(g,v,label[key]+'，軍功 +'+points+'。','good')
 }
 return points
}
function donationRoom(g,v){
 const b=v.meritBook;
 return 5-(b?.season===floor((g.day-1)/30)?b.earned.donation||0:0)
}
const date=day=>({year:floor((day-1)/120)+1,season:'春夏秋冬'[floor((day-1)%120/30)],d:(day-1)%30+1});
function log(g,v,text,kind='info'){
 for(const p of v?[v]:g.players){
  p.logs.unshift({day:g.day,text,kind});p.logs.length=min(90,p.logs.length);
 }
 if(kind==='event'||kind==='bad')g.halt=true;
}
const edges=[...Data.roads,['S02','S06',6],['W01','A11',4]], ids=keys(Data.towns);
const costs={},next={};
for(const i of ids){costs[i]={[i]:0};next[i]={};for(const j of ids)if(j!==i)costs[i][j]=Infinity}
for(const [a,b,n] of edges){costs[a][b]=costs[b][a]=n;next[a][b]=b;next[b][a]=a}
for(const k of ids)for(const i of ids)for(const j of ids){
 const n=costs[i][k]+costs[k][j];if(n<costs[i][j]){costs[i][j]=n;next[i][j]=next[i][k]}
}
const dist=(g,a,b)=>costs[a]?.[b]??Infinity;
function path(a,b){const list=[a];while(a!==b&&list.length<70){a=next[a]?.[b];if(!a)return [];list.push(a)}return list}
const units={
 inf:['刀盾',95,'sword_t1',1,'前排承傷，堅守城門'],
 pike:['長槍',90,'spear_t1',1,'列陣迎擊騎兵'],
 bow:['弓手',125,'bow_t1',1,'後排齊射，需前軍掩護'],
 cav:['輕騎',390,'horse',3,'衝擊側翼，日耗含馬料'],
 siege:['攻城',520,'cannon',2,'操作手，五人可換裝重砲'],
 gun:['火銃',310,'musket_t1',1,'兵法軍制五階，須有火銃與布甲']
};
const army=()=>({inf:0,pike:0,bow:0,cav:0,siege:0,gun:0});
const count=t=>keys(units).reduce((s,k)=>s+(t[k]||0),0);
const names=['陸昭','沈衡','蘇瑤','韓烈','顧言之','秦雪','裴璟','柳清和','周瓊','燕靖','魏詢','蕭月'];
const talents=[['疾行','佈陣','槍將','弓將','騎將','陷陣','威壓'],['識人','科研','醫術','藥理'],['精耕','馴獸','築城','巧匠'],['佈陣','疾行','弓將','騎將','槍將'],['議價','商路','威壓','裝載']];
const skill=(hero,name)=>(hero?.skills?.[name]||(name==='裝載'?hero?.skills?.馱運:0)||0)*(['科研','槍將','弓將','盾將','騎將','火器'].includes(name)?.1:.05);
function general(n,g,owner=0){
 const stats=[[87,65,56,86,42],[43,93,91,70,68],[59,79,77,62,96],[94,63,58,81,52],[45,97,85,74,71],[89,81,70,92,56]][n%6];
 const [war,intel,gov,lead,trade]=stats.map(k=>n<3?k:clip(k+int(g,-6,6),25,99));
 const pool=[...talents[[war,intel,gov,lead,trade].indexOf(max(war,intel,gov,lead,trade))]];
 const roll={seed:(g.initialSeed+owner*3571+n*173)>>>0},skills={};
 const size=min(pool.length,int(roll,2,5));
 for(let i=0;i<size;i++)skills[pool.splice(int(roll,0,pool.length-1),1)[0]]=((r)=>1+[.70,.95,.995].filter(x=>x<=r).length)(rand(roll));
 return {id:owner+'-'+n,name:names[n%names.length],art:n%6,war,int:intel,gov,lead,trade,level:1,xp:0,skills}
}
// R2 輿圖用鄰城的經緯度差校準村址，城鎮路網仍只負責城際行程。
// v.site 保存村址索引，v.home 保存接入城鎮。兩者在舊版 V3 存檔中皆已存在。
const references={
 C01:[111.5,36.1],C02:[112.45,34.62],C03:[108.9,34.25],
 C04:[114.3,34.8],C05:[114.5,36.6],C06:[112.55,37.9],
 C07:[112.1,32],C08:[115.25,34.35],C09:[117,36.7]
};
const sitePoints=Data.sites.map(([ref,anchor,lon,lat],i)=>{
 const town=Data.towns[anchor],[east,north]=references[anchor];
 return Object.freeze({id:'AS-V'+String(i+1).padStart(3,'0'),ref,anchor,lon,lat,
  x:round((town.x+lon-east)*10000)/10000,y:round((town.y-(lat-north)*1.8)*10000)/10000});
});
const sitePoint=i=>Number.isInteger(i)?sitePoints[i]:undefined;
function siteBlocked(g,v,i){
 const q=sitePoint(i);
 if(!q)return '找不到這處村址';
 if(g.towns[q.anchor]?.owner!==1)return '鄰城不屬本國';
 const other=g.players.find(p=>p!==v&&p.home===q.anchor);
 return other?'鄰城已接入'+other.name:''
}
function moveBlocked(g,v){
 if(g.ready[v.id])return '請先取消本日準備';
 if(g.players.some(p=>p.trade.teams.some(c=>c.p?.route?.some(s=>s.to==='P'+v.id)||c.p?.to==='P'+v.id)))return '有交易商隊正在前往本村';
 if(v.trade.teams.length)return '請先讓在途或停靠的商隊返村';
 if(armies(v).length||v.spy)return '請先等部隊與斥候返村';
 if(v.raid.arrival)return '請先處理本村敵襲';
 if(g.aid.some(a=>a.to===v.id))return '請先等盟村援助抵達';
 return ''
}
function newGame(o={}){
 const sites=o.sites||[0],seed=(o.seed??872031)>>>0;
 check(Array.isArray(sites)&&sites.length>=1&&sites.length<=5,'請選擇一至五座村落');
 const g={version:3,day:1,seed,initialSeed:seed,revision:0,players:[],towns:clone(Data.towns),difficulty:['ease','hard'].includes(o.difficulty)?o.difficulty:'normal',mode:o.mode==='long'?'long':'short',goal:o.target||'N04',battles:[],wars:[],ready:{},ended:null,halt:false,events:[],aid:[],serial:0};
 check(g.towns[g.goal]?.owner>1,'戰役目標必須是外國城池');
 for(const t of vals(g.towns)){
  t.fort=t.seat?3:t.dev>=50000?2:1;
  t.men=t.owner?(t.seat?35:t.dev>=50000?20:t.dev>=20000?12:7):0;
  if(t.owner>1)t.men=max(3,round(t.men*(g.difficulty==='ease'?.7:g.difficulty==='hard'?1.3:1)));
  t.works=0;t.project=null;t.gate=[0,60,120,240][t.fort];t.grain=t.men*50;t.cap=t.men;t.treasury=550;t.levies=6;t.last=0;
 }
 sites.forEach((s,id)=>{
  const site=Data.sites[s],name=String(o.names?.[id]||'').trim().replace(/[^\p{L}\p{N} ·]/gu,'').slice(0,10)||['清溪村','雲安村','松澗村','懷遠村','臨江村'][id];
  const blocked=siteBlocked(g,null,s);check(!blocked,blocked);
  const v={id,name,home:site[1],site:s,pop:19,gold:2800,morale:80,fame:50,stock:clone(Data.stock),troops:{...army(),inf:2},march:null,hurt:0,wounded:[],traders:0,wings:[],taken:[],jobsDone:0,ranks:ranks({inf:2}),muster:army(),presets:[],heroes:[0,1,2].map(n=>general(n,g,id)),guests:[3,4,5].map(n=>general(n,g,id)),visits:6,gateHP:60,gateTier:1,campGates:[0,60,120],merit:0,logs:[],intel:{},spy:null,raid:{cool:18,arrival:0,first:0},camps:[4,9,17],victories:0,replays:[],patrol:false,ruin:0,expeditions:0,officer:0};
  g.players.push(v);Village.init(g,v);
  log(g,v,'村口有四名流民。招募後可派遣商隊，或入營練兵。','good');
  log(g,v,g.mode==='short'?'奉詔出師，攻下'+g.towns[g.goal].name+'。先到近郊肅清山賊。':'從一村起家，協助中原王朝一統六十二城。');
 });
 Trade.init(g);Economy.init(g);Estate.init(g,true);
 for(const v of g.players)v.econ.camp.gold=300;
 Nation.init(g,true);validate(g);return g;
}
// 兵部名冊。後備、駐隊、遠征與傷員各自持有兵階，一份人員只在一處。
const capTable=[0,50,100,150,200,300,400,500,650,800,1000];
function military(v){
 v.corps??=[];
 if(!v.military){
  // 舊局已養成的隊伍仍有編制空間。
  let n=count(v.troops)+v.hurt+armies(v).reduce((s,m)=>s+m.count+1,0);
  const camps=[];
  while(n>1000&&camps.length<10000){camps.push(10);n-=1000}
  camps.push(max(1,capTable.findIndex(x=>x>=n)));
  v.military={camps,work:[],kit:{},captives:[],serial:0};
 }
 return v.military;
}
function barracks(v){
 const levels=v.military?.camps||[1];
 const teams=[...v.corps||[],...armies(v)];
 return {levels,limit:levels.length,capacity:levels.reduce((a,i)=>a+capTable[i],0),
 used:count(v.troops)+v.hurt+teams.reduce((n,m)=>n+m.count+1+(m.drivers||0),0),
 available:levels.length-teams.filter(m=>m.cid).length};
}
function payroll(rank){
 let wage=0;
 for(const k in units){
  const [zero,one,two,three]=rank[k];
  wage+=zero+(k==='siege'?Math.ceil(one/5)*4:one)+two*2+three*4;
 }
 return wage;
}
function campCost(v){
 const here=(v.corps||[]).reduce((s,p)=>s+payroll(p.ranks),0);
 return here+payroll(v.ranks)+(v.military?.camps||[1]).reduce((n,x)=>n+10*x,0)
   +armies(v).reduce((s,m)=>s+(m.rules===3?-People.pay(v.heroes[m.hero]):3*m.count),0);
}
function campPlan(v,index){
 const lv=index===-1?0:v.military?.camps[index];
 check(Number.isInteger(index)&&Number.isInteger(lv)&&lv<10,'軍營已滿級或不存在');
 return {wood:lv?lv*200:800,stone:lv?lv*100:400,days:lv?5+lv:14,result:lv+1};
}
function onDuty(v,id){
 const c=v.corps.find(c=>c.cid===id);check(c,'部隊不在營內');return c
}
function selectForce(v,a){
 const u=army(),rank=ranks(),pool=clone(v.ranks);
 for(const k in u){
  const n=a.units?.[k]??0;
  check(Number.isSafeInteger(n)&&n>=0&&n<=v.troops[k],'可用兵員不足');
  u[k]=n;rank[k]=takeRank(pool,k,n);
 }
 check(count(u),'請先選擇兵員');
 return {units:u,ranks:rank,count:count(u)};
}
function releaseTeam(v,c){
 for(const k in units)v.troops[k]+=c.units[k];
 joinRank(v.ranks,c.ranks);
 if(c.chest)unload(v,c.chest);
 v.corps.splice(v.corps.indexOf(c),1);
}
function unload(v,chest){
 v.gold+=chest.gold;chest.gold=0;
 for(const [k,n] of Object.entries(chest.stock))if(n){
  const q=min(n,v.inCamp?max(0,Industry.capacity(v,'camp')-Industry.sum(vals(v.stock))):Village.free(v));
  Industry.move(chest,v,k,q);
  if(n>q)Industry.move(chest,Industry.buffer(v),k,n-q);
 }
 if(chest.rationLeft){v.rationLeft++;if(v.rationLeft>=2){v.rationLeft-=2;stash(v,'fresh_meat',1)}chest.rationLeft=0}
}
// 折衝府可由刀盾鄉勇或閒人直接編成指定階級，不經由低階換裝。
function muster(v,k,tier,groups){
 check(Object.hasOwn(gear,k)&&Number.isInteger(tier)&&tier>=1&&tier<=3&&Number.isSafeInteger(groups)&&groups>0&&groups<=50000,'請確認兵種、階級及組數');
 const gun=k==='siege',lv=gun?1:tier;
 const tech=gun?9:k==='gun'?[5,7,9][lv-1]:[k==='cav'?2:['bow','pike'].includes(k)?1:0,k==='cav'?2:1,4][lv-1];
 const num=gun?groups*5:groups,req=gear[k][lv];
 const from=min(num,v.ranks.inf[0]),idle=num-from;
 const missing=[];
 if(v.tech.M<tech)missing.push('兵法軍制 '+tech+' 階');
 if(idle>Village.idle(v))missing.push('閒人 '+(idle-Village.idle(v)));
 const barrack=barracks(v);
 if(idle+barrack.used>barrack.capacity)missing.push('營額 '+(idle+barrack.used-barrack.capacity));
 const cost=idle*(gun?3:tier)*40;
 if(v.gold<cost)missing.push('銀錢 '+(cost-v.gold)+' 文');
 const parts={};
 for(const item in req){
  const n=round(req[item]*num);parts[item]=n;
  if(n>(v.stock[item]||0))missing.push(Data.items[item].name+' '+(n-(v.stock[item]||0)));
 }
 return {num,from,idle,lv,tech,cost,parts,missing};
}
function manageArmy(g,v,a){
 const d=military(v),{op,k,hero}=a;
 if(op==='demote'){
  const {tier,n}=a;
  check(Object.hasOwn(gear,k)&&Number.isInteger(tier)&&tier>=0&&gear[k][tier]&&Number.isSafeInteger(n)&&n>0&&n<=v.ranks[k][tier],'退編人數或兵階不符');
  check(!tier||k!=='siege'||n%5===0,'砲組須整組退編');
  const kit=gear[k][tier];
  const need=vals(kit).reduce((s,q)=>s+round(q*n),0);
  check(!need||need<=(v.inCamp?Industry.capacity(v,'camp')-Industry.sum(vals(v.stock)):Village.free(v)),'退裝倉位不足');
  for(const [key,q] of Object.entries(kit))recoverGear(v,key,round(q*n));
  v.ranks[k][tier]-=n;v.troops[k]-=n;
  if(!tier)return n+' 人解役歸田';
  v.ranks.inf[0]+=n;v.troops.inf+=n;
  return n+' 人退為鄉勇，實物已繳回'
 }
 if(op==='muster'){
  const p=muster(v,k,a.tier,a.groups);
  check(!p.missing.length,'不足 · '+p.missing.join('、'));
  v.gold-=p.cost;
  for(const item in p.parts)drawGear(v,item,p.parts[item]);
  v.ranks.inf[0]-=p.from;v.troops.inf-=p.from;
  v.troops[k]+=p.num;v.ranks[k][p.lv]+=p.num;
  return '折衝府整編 '+p.num+' 人'
 }
 if(op==='camp'||op==='make'){
  check(d.work.length<3,'軍工同時最多三件');
  let item;
  if(op==='camp'){
   check(a.index===-1||!d.work.some(w=>w.index===a.index),'此營正在擴建');
   item={...campPlan(v,a.index),index:a.index,name:'軍營'};
  }else{
   check(Object.hasOwn(Battle.machines,k),'器械種類無效');
   const [name,wood,iron,days]=Battle.machines[k];
   item={k,name,wood,iron,days:ceil(days*(v.tech.M>=3?.85:1))};
  }
  for(const id of ['wood','iron','stone'])if(item[id])Industry.take(v,id,item[id]);
  d.work.push(item);return item.name+'動工，已扣建材'
 }
 if(op==='ransom'){
  const p=d.captives.find(x=>x.id===a.id);check(p,'已無此批俘虜');
  const free=!!g.towns[p.where]&&g.towns[p.where].owner===1||bandit(p.where)&&!v.camps[+p.where[1]];
  const price=free?0:p.n*60;
  check(v.gold>=price&&v.pop+p.n<=Village.housing(v),'需有空床及足夠贖金');
  v.gold-=price;v.pop+=p.n;v.troops.inf+=p.n;v.ranks.inf[0]+=p.n;
  d.captives.splice(d.captives.indexOf(p),1);return p.n+' 人返村，歸入鄉勇'
 }
 if(op==='form'){
  const barrack=barracks(v);check(barrack.available>0&&barrack.used+1<=barrack.capacity,'軍營隊額或容額不足');
  check(Number.isInteger(hero)&&!Village.busy(v,hero),'請選可用主將');
  const c=selectForce(v,a);
  check(keys(c.ranks).some(k=>c.ranks[k].slice(1).some(Boolean)),'具名部隊至少需要一組正規兵，請先換裝');
  check(!((c.ranks.siege[1]||0)%5),'重砲需五人一組');
  for(const k in c.units){takeRank(v.ranks,k,c.units[k]);v.troops[k]-=c.units[k]}
  const cid=++d.serial,name=a.name||'第'+cid+'軍';
  check(typeof name==='string'&&/^[\p{L}\p{N} ·_-]{1,16}$/u.test(name),'隊名限十六字');
  v.corps.push({...c,cid,name,hero,mode:'ready',drill:0,mood:v.morale,fatigue:0});
  return name+'成軍'
 }
 const c=onDuty(v,a.cid);
 if(op==='release'){releaseTeam(v,c);return '已解編，兵員歸入後備'}
 if(op==='unload'){check(c.chest,'無隨隊物資');unload(v,c.chest);return '餘糧、餘餉與火藥已繳庫'}
 if(op==='change'){check(Number.isInteger(hero)&&!Village.busy(v,hero),'主將尚有職務');c.hero=hero;return '已換將'}
 if(op==='reinforce'){
  const r=selectForce(v,a);
  check(!((r.ranks.siege[1]||0)%5),'重砲需五人一組');
  for(const k in units){takeRank(v.ranks,k,r.units[k]);v.troops[k]-=r.units[k];c.units[k]+=r.units[k]}
  joinRank(c.ranks,r.ranks);c.count+=r.count;return '兵員已調入'
 }
 check(['ready','guard','drill'].includes(op),'無此軍令');
 if(op!=='drill')c.drill=0;
 c.mode=op;return '駐隊軍令已更改'
}
function campDay(g,v){
 const d=military(v);
 for(const h of v.heroes)if(h.injury)h.injury--;
 for(const c of v.corps){
  c.fatigue=max(0,c.fatigue-5);
  if(c.mode==='ready'&&c.mood<v.morale&&!v.debt)c.mood++;
  if(c.mode==='drill'&&c.count&&!v.heroes[c.hero].injury&&!v.heroes[c.hero].captive&&++c.drill>=7){
   c.drill=0;c.mood=min(120,c.mood+5);
  }
  if(v.debt)c.mood=max(0,c.mood-2);
 }
 for(const w of d.work.slice(0,v.jobs.builders)){
  if(--w.days>0)continue;
  if(w.k)d.kit[w.k]=(d.kit[w.k]||0)+1;
  else if(w.index===-1)d.camps.push(1);
  else d.camps[w.index]=w.result;
  d.work.splice(d.work.indexOf(w),1);log(g,v,w.name+'完工。','good');
 }
}
function validate(g){
 check(g?.version===3&&Number.isSafeInteger(g.day)&&g.day>0&&g.players.length>=1&&g.players.length<=5&&ids.every(i=>g.towns[i]?.id===i),'存檔版本或城鎮資料不符');
 if(!g.economy)Economy.init(g);
 Estate.init(g);Nation.init(g);Nation.validate(g);League.validate(g);People.validate(g);Economy.validate(g);
 check(new Set(g.players.map(v=>v.home)).size===g.players.length,'多村共用同一鄰城，請確認存檔');
 for(const v of g.players){
  const mil=military(v);
  check(mil.camps.every(l=>capTable[l]>0)&&vals(mil.kit).every(n=>Number.isSafeInteger(n)&&n>=0),'軍營或器械帳目不符');
  check(sitePoint(v.site)&&sitePoint(v.site).anchor===v.home,'村址與鄰城不符');
  check([v.gold,v.traders,v.hurt,v.pop,Village.idle(v),...vals(v.stock),...vals(v.troops)].every(n=>Number.isSafeInteger(n)&&n>=0),'村落帳目異常，已保留操作前的進度');
  const groups=armies(v);
  check(groups.length<=max(3,mil.camps.length+3)&&new Set(groups.map(m=>m.hero)).size===groups.length,'遠征將領重複');
  const list=[...v.corps,...groups.filter(m=>m.cid)];
  check(list.length<=mil.camps.length&&groups.filter(m=>!m.cid).length<=3,'軍營隊額不符');
  for(const m of groups)if(m.rules===3){
   check(m.ox===m.drivers*m.cart&&m.ox===(m.train.stock.cattle||0)&&m.feed===(m.train.stock.hemp||0)+(m.train.stock.rice||0),'牛車或畜料帳目不符');
   check([m.ox,m.drivers,m.ammo,m.cost,m.pay,m.feed,...vals(m.kit)].every(n=>Number.isSafeInteger(n)&&n>=0),'軍需清冊異常')
  }
  for(const c of list)if(c.chest)check([c.chest.gold,...vals(c.chest.stock)].every(n=>Number.isSafeInteger(n)&&n>=0),'隨隊庫存不符');
  check(new Set(list.map(c=>c.cid)).size===list.length&&list.every(c=>c.count===count(c.units)),'兵部隊號或人數不符');
  syncIssued(v);
  for(const m of groups)check(count(m.units)===m.count&&Village.food(m.provisions)===m.food&&m.pay>=0,'行軍名冊或軍需不符');
  check(v.wounded.reduce((s,w)=>s+w.n,0)===v.hurt,'傷兵名冊不符');
  for(const k in units){
   for(const team of [v,...v.corps,...groups,...v.wounded].filter(Boolean)){
    const xs=team.ranks[k];
    check(xs.every(n=>Number.isSafeInteger(n)&&n>=0)&&xs.reduce((s,n)=>s+n,0)===(team===v?v.troops:team.units)[k],'兵階與名冊不符')
   }
  }
  check(v.morale>=0&&v.morale<=100,'民心超出範圍');
 }
 return true
}
function sight(g,v,id){
 const t=g.towns[id]; if(!t)return {rank:0};
 if(t.owner===1||!t.owner)return {rank:5,men:t.men,fort:t.fort,gate:t.gate,grain:t.grain,day:g.day};
 let rank=0,rep;
 for(const r of v.intel[id]||[]){const n=r.rank-floor((g.day-r.day)/10);if(n>rank){rank=n;rep=r}}
 return rep?{...rep,rank,latest:v.intel[id][0].day,brief:v.intel[id][0].men}:{rank:0}
}
function observe(g,v,id,rank){
 const t=g.towns[id],list=v.intel[id]||[];
 v.intel[id]=[{day:g.day,rank,men:t.men,fort:t.fort,gate:t.gate,grain:t.grain},...list.filter(x=>x.rank>rank&&x.day>g.day-50)];
}
const gear={
 inf:[{}, {sword_t1:1,shield_t1:1,cloth_armor:1},{jian_t2:1,shield_t2:1,leather_armor:1},{jian_t3:1,shield_t3:1,iron_armor:1}],
 pike:[{}, {spear_t1:1,cloth_armor:1},{spear_t2:1,leather_armor:1},{spear_t3:1,iron_armor:1}],
 bow:[{}, {bow_t1:1,cloth_armor:1},{bow_t2:1,leather_armor:1},{crossbow_t3:1,iron_armor:1}],
 cav:[{}, {sword_t1:1,horse:1,leather_armor:1},{jian_t2:1,horse:1,leather_armor:1},{jian_t3:1,horse:1,iron_armor:1}],
 gun:[{}, {musket_t1:1,cloth_armor:1},{musket_t2:1,leather_armor:1},{musket_t3:1,iron_armor:1}],
 siege:[{}, {cannon:.2,iron_armor:1}]
};
const ranks=(u={})=>Object.fromEntries(keys(units).map(k=>[k,[u[k]||0,0,0,0]]));
function takeRank(src,k,n,best=true){
 const out=[0,0,0,0];
 for(const i of best?[3,2,1,0]:[0,1,2,3]){
  const q=min(src[k][i],n);src[k][i]-=q;out[i]=q;n-=q
 }
 check(n===0,'編制階數不符');return out
}
function joinRank(dst,src){for(const k in units)src[k].forEach((q,i)=>dst[k][i]+=q)}
function stash(v,k,n){
 if(n<=0)return;
 if(v.inCamp){
  const z=min(n,max(0,Industry.capacity(v,'camp')-Industry.sum(vals(v.stock))));if(z)Industry.put(v,k,z);
  if(n>z)v.buffer[k]=(v.buffer[k]||0)+n-z;return
 }
 const back=Village.add(v,k,n);
 if(back<n)v.buffer[k]=(v.buffer[k]||0)+n-back
}
// 軍械按品級入帳。傷兵及遠征未歸隊時仍持有裝備，解甲、升階只退回實有品質。
function syncIssued(v){
 const h=v.econ.issued;if(!h)return;
 const worn={};
 for(const unit of [v,...v.corps||[],...armies(v),...v.wounded]){
  for(const k in gear)unit.ranks[k].forEach((n,i)=>{
   if(n)for(const [key,z] of Object.entries(gear[k][i]))worn[key]=(worn[key]||0)+n*z
  })
 }
 worn.cannon=(worn.cannon||0)+(v.cannonParts||0)/5;
 for(const k of keys(h.stock))h.stock[k]=round(worn[k]||0);
 Industry.sync(h)
}
function drawGear(v,k,n){
 const h=v.econ.issued??={stock:{},lots:{}};
 Industry.move(v,h,k,n)
}
function recoverGear(v,k,n){
 if(n<=0)return;
 const h=v.econ.issued,q=min(n,h?.stock[k]||0);
 if(q){
  const z=min(q,v.inCamp?max(0,Industry.capacity(v,'camp')-Industry.sum(vals(v.stock))):Village.free(v));
  Industry.move(h,v,k,z);if(q>z)Industry.move(h,Industry.buffer(v),k,q-z)
 }
 stash(v,k,n-q)
}
function issue(v,k,from,n){
 check(Object.hasOwn(gear,k)&&Number.isInteger(from)&&gear[k][from+1]&&Number.isInteger(n)&&n>0&&n<=v.ranks[k][from],'整編人數不符');
 check(k!=='siege'||n%5===0,'重砲需五名操作員整組換裝');
 const level=from+1,req=gear[k][level],old=gear[k][from];
 const tech=k==='siege'?3:k==='gun'?max(2,from*2):from*2;
 const modern=k==='gun'?[5,7,9][from]:k==='siege'?9:[k==='cav'?2:['bow','pike'].includes(k)?1:0,1,4][from];
 check(v.tech.war>=Math.max(1,tech)||v.tech.M>=modern,'需要兵法軍制 '+modern+' 階');
 const cost=from?n*level*40:0;
 check(v.gold>=cost,'訓練費不足');
 for(const [key,q] of Object.entries(req)){
  const need=max(0,q-(old[key]||0))*n;
  check(need<=(v.stock[key]||0),'缺少'+Data.items[key].name+'，需 '+need+' 件');
  if(need)drawGear(v,key,need)
 }
 for(const [key,q] of Object.entries(old))recoverGear(v,key,(q-(req[key]||0))*n);
 v.ranks[k][from]-=n;v.ranks[k][level]+=n;v.gold-=cost;
 return '完成整編 '+n+' 名，舊裝已回收'
}
function draft(v,k,n){
 check(Object.hasOwn(units,k)&&Number.isSafeInteger(n)&&n>=1&&n<=50000,'編制數量錯誤');
 const [,price,item]=units[k],req=gear[k][1];
 const locked=k==='gun'&&v.tech.M<5&&v.tech.war<2||!v.tech.war&&((k==='cav'&&v.tech.M<2)||(['pike','bow'].includes(k)&&!v.tech.M));
 const used=k==='siege'||locked?0:min(n,...keys(req).map(key=>floor((v.stock[key]||0)/req[key])));
 const missing=!['inf','siege'].includes(k)&&used<n?(locked?'兵法軍制未達門檻':keys(req).filter(x=>n*req[x]>(v.stock[x]||0)).map(x=>Data.items[x].name+' 缺 '+(n*req[x]-(v.stock[x]||0))).join('、')):'';
 return {gear:item,used,missing,cost:missing?Infinity:n*price-used*floor(price*.55)-(k==='siege'&&v.tech.M>=3?floor(n*price*.15):0)}
}
function pack(v,n){
 // 只攜帶實際從倉庫領出的物品。成對的鮮肉優先整件出庫。
 const p={stock:{},lots:{},rationLeft:0};
 for(const k of Village.foodKeys||['fresh_meat','rice','cured_meat','ration','fish','noodles','tofu','pickles','wheat','soybean']){
  const weight=k==='fresh_meat'?2:1,q=min(v.stock[k]||0,floor(n/weight));
  if(q){Industry.move(v,p,k,q);n-=q*weight}
 }
 if(n){p.rationLeft=Village.eat(v,n);check(p.rationLeft===n,'實際糧草不足')}
 return p
}
function replenish(v,w,n){
 if(v.econ.army&&!v.inCamp)return campLedger(v,()=>replenish(v,w,n));
 const returning=ranks(),c=v.corps?.find(c=>c.cid===w.cid);
 for(const k in units){
  const q=min(n,w.units[k]);if(!q)continue;
  returning[k]=takeRank(w.ranks,k,q);
  if(w.refit){
   const old=gear[k][w.refit.lv],num=min(q,...keys(old).map(item=>v.stock[item]||0));
   if(num){for(const item in old)drawGear(v,item,num);returning[k][0]-=num;returning[k][w.refit.lv]+=num}
  }
  const out=c?c.units:v.troops;
  out[k]+=q;if(c)c.count+=q;
  if(k!=='inf'&&k!=='siege'&&returning[k][0]){
   const foot=returning[k][0];out[k]-=foot;out.inf+=foot;returning.inf[0]+=foot;returning[k][0]=0;
  }
  w.units[k]-=q;n-=q;w.n-=q;v.hurt-=q
 }
 joinRank(c?c.ranks:v.ranks,returning);
 if(!w.n)v.wounded.splice(v.wounded.indexOf(w),1)
}
function gaps(v,k){
 const now=v.troops[k]+(v.corps||[]).reduce((n,c)=>n+c.units[k],0),away=armies(v).reduce((s,m)=>s+m.units[k],0),recover=v.wounded.reduce((s,w)=>s+(w.units[k]||0),0);
 const goal=v.muster[k]||0;
 return {now,away,recover,goal,short:max(0,goal-now),lost:max(0,goal-now-away-recover)}
}
function power(v,h,def,rank,force){
 const out={},base=1+skill(h,def?'佈陣':'陷陣')+(def&&v.tech.war>=7?.1:0)+(Village.effective?.(v,'battle_ready')?.1:0);
 for(const k in units){
  const bonus=rank[k].reduce((s,q,i)=>s+q*(k==='siege'?(i?i*.8:-.25):[-.25,.08,.23,.43][i]),0)/max(1,force[k]);
  out[k]=base+bonus+skill(h,({inf:'盾將',gun:'火器',pike:'槍將',bow:'弓將',cav:'騎將'})[k])
 }
 return out
}
const postings=[["商隊護送","商會","escort",6,"貨物",2,1800],["糧草押運","邊境守軍","escort",7,"軍糧",3,3200],["重要人物護送","縣衙","escort",5,"人物",2,2000],["搜捕逃犯","縣衙","search",6,"追蹤",2,1500],["人質救援","地方村落","search",5,"人質",3,4000],["失蹤人口搜尋","地方村落","search",7,"搜尋",1,800],["村落巡防","地方村落","guard",6,"治安",2,1600],["據點戍守","地方官府","guard",8,"控制",3,4500],["馳援友軍","邊境守軍","relief",5,"友軍",3,4200],["軍隊斷後","戰區統帥","relief",6,"撤離",4,7500],["戰場偵察","邊境守軍","search",5,"情報",1,700],["敵軍追擊","地方官府","search",5,"追擊",3,3500],["圍困敵軍","地方軍事勢力","siege",8,"封鎖",4,7000],["糧道保護","邊境守軍","guard",8,"運輸",3,3800],["敵方糧道截擊","戰區統帥","siege",6,"截擊",4,8000],["渡口爭奪","地方官府","siege",7,"渡口",4,9000],["城寨攻堅","地方軍事勢力","siege",9,"工事",5,12000],["城池解圍","戰區統帥","relief",7,"解圍",5,11000],["城池守衛","國家軍事機構","guard",9,"城防",5,13000],["軍事威懾","地方官府","siege",5,"威懾",1,1000],["地方平亂","地方官府","siege",9,"據點",4,8500],["災區維安","縣衙","guard",7,"救災",1,900],["聯軍會戰","戰區統帥","relief",9,"戰役",5,15000]];
const armies=v=>[v.march,...(v.wings||[])].filter(Boolean);
const armyById=(v,id)=>armies(v).find(m=>m.id===id);
const mission=id=>/^J[0-9]+K[0-9]+$/.test(id);
function offers(g,v){
 const week=floor((g.day-1)/7),base=(week*3)%23;
 const choices=[5,10,19,21];
 const list=[choices[week%4],base,(base+3)%23,(base+7)%23,(base+12)%23];
 return [...new Set(list)].map(i=>{
  const [name,issuer,kind,duration,goal,star,award]=postings[i],merit=[0,1,2,4,8,12][star],id='J'+week+'K'+i;
  const men=choices.includes(i)?0:[0,4,7,13,24,39][star]+(week+i)%star;
  return {id,name,issuer,kind,duration,goal,star,award,merit,men,expires:(week+1)*7}
 }).filter(j=>!v.taken.includes(j.id))
}
const bandit=id=>/^B[012]$/.test(id);
const targetName=(g,id)=>mission(id)?postings[Number(id.split('K')[1])]?.[0]:bandit(id)?['松林盜寨','山口營盤','野狼嶺'][+id[1]]:g.towns[id]?.name;

const bag=()=>({stock:{},lots:{},gold:0,rationLeft:0});
function marchNeeds(v,u,art,drivers,ox){
 const soldiers=(u.inf+u.pike+u.bow+u.siege)*14+u.gun*16+u.cav*22+art*2;
 const rate=v.tech.war>=6?.9:v.tech.M>=6?.92:1;
 return {daily:1+drivers+ceil(soldiers*rate/10-1e-8),fodder:ox+ceil(u.cav*(v.tech.Q>=8?1.9:2))};
}
function course(g,v,target,start,via){
 const coords=x=>({x:x.x,y:x.y});
 const route=[coords(sitePoint(v.site)),...path(v.home,start).map(k=>coords(g.towns[k]))];
 const legs=path(start,target);
 const stages=legs.slice(1).map(k=>coords(g.towns[k]));
 let extra=0;
 if(via){
  check(typeof via==='string'&&/^(?:[0-9]{1,5}_[0-9]{1,5})(?:-[0-9]{1,5}_[0-9]{1,5}){0,3}$/.test(via),'行軍座標格式錯誤');
  const points=via.split('-').map(s=>{const [x,y]=s.split('_').map(n=>Number(n)/100);return {x,y}});
  const dist=(a,b)=>Math.hypot(1.8*(a.x-b.x),a.y-b.y);
  for(const point of points){
   check(point.x<=100&&point.y<=100,'超出輿圖');
   let cost=Infinity,index=0;
   const list=[route.at(-1),...stages];
   for(let i=1;i<list.length;i++){
    const n=dist(list[i-1],point)+dist(point,list[i])-dist(list[i-1],list[i]);
    if(n<cost){cost=n;index=i-1}
   }
   check(cost<=12,'偏離陸路過遠，請選擇沿途集結點');
   extra+=cost;stages.splice(index,0,point)
  }
 }
 return {route:route.concat(stages),extra:ceil(extra)}
}
function position(m){
 const trail=m.route,weight=(a,b)=>Math.hypot((a.x-b.x)*1.8,a.y-b.y);
 let left=trail.slice(1).reduce((n,b,i)=>n+weight(trail[i],b),0)*clip(m.progress/(m.days*12),0,1);
 for(let i=1;i<trail.length;i++){
  const a=trail[i-1],b=trail[i],distance=weight(a,b);
  if(left<=distance||i===trail.length-1){
   const f=distance?left/distance:1;
   m.x=a.x+f*(b.x-a.x);m.y=a.y+f*(b.y-a.y);return
  }
  left-=distance
 }
}
function preview(g,v,a){
 const target=a.target,c=a.cid?onDuty(v,a.cid):null,hero=c?c.hero:a.hero;
 const job=mission(target)?offers(g,v).find(j=>j.id===target):null;
 check(typeof target==='string'&&(job|| (bandit(target)?v.camps[+target[1]]>0:g.towns[target]?.owner>1)),'此處已平定或不可征討');
 check(c||armies(v).filter(m=>!m.cid).length<3,'臨時遠征隊已滿，可另編具名部隊');
 check(!armies(v).some(m=>!m.back&&m.target===target),'已有部隊前往此地');
 if(!job&&!bandit(target))check(Fronts.legal(g,g.towns[target]),"尚無交戰詔令，請查國戰軍報");
 const h=v.heroes[hero];
 check(Number.isInteger(hero)&&h&&!h.captive&&!h.injury&&(c||!Village.busy(v,hero)),'請選擇健在且可領軍的將領');
 const selection=c||selectForce(v,a),troops=clone(selection.units),rank=clone(selection.ranks);
 const n=count(troops);check(n>0,'請先選擇出征兵員');
 if(job)check(n>=job.star+1,'委託至少需 '+(job.star+1)+' 人');
 const art=floor(rank.siege[1]/5);
 check(rank.siege[1]%5===0,'重砲需五人整組，請先補員或解甲');
 let start=v.home,d=job?ceil(job.duration/2):bandit(target)?Number(target[1])+1:dist(g,start,target);
 if(!job&&!bandit(target)){
  for(const town of vals(g.towns))if(town.owner===1){
   const relay=ceil(dist(g,v.home,town.id)*(.22-.05*town.works))+dist(g,town.id,target);
   if(relay<d){d=relay;start=town.id}
  }
 }
 const road=job||bandit(target)?null:course(g,v,target,start,a.via);
 if(road)d+=road.extra;
 const kit={};let hands=0;
 for(const k of keys(Battle.machines)){
  const qty=a.kit?.[k]??0;
  check(Number.isSafeInteger(qty)&&qty>=0&&qty<=(v.military?.kit[k]||0),'庫中器械不足');
  if(qty){kit[k]=qty;hands+=qty*Battle.machines[k][3]}
 }
 const heavy=troops.siege||hands;
 const cart=a.cart??1;
 check([1,2,3].includes(cart),'車型不符');
 const slow=heavy&&v.tech.war<9?(v.tech.S>=9?1:v.tech.S>=6?1.05:v.tech.S>=2?1.1:1.15):1;
 const stash=c?.chest||bag(),stock=k=>(v.stock[k]||0)+(stash.stock[k]||0);
 const reserve=a.reserve??0;
 check([0,1,2,3].includes(reserve),'預留砲彈輪數無效');
 const maxAmmo=min(stock('gunpowder'),troops.gun*5+art*25),ammo=a.ammo??maxAmmo;
 check(Number.isSafeInteger(ammo)&&ammo>=0&&ammo<=stock('gunpowder'),'請核對火藥數量');
 const ride=troops.cav===n&&!heavy;
 function plan(mounted){
  const days=job?d:max(1,ceil(d*slow*(mounted?.8/(v.tech.Q>=8?1.2:v.tech.Q>=4?1.1:1):1)/(1+skill(h,'疾行'))));
  const duration=2*days,base=marchNeeds(v,troops,art*5,0,0);
  // 短程自帶背糧，大軍及長程需派實際車夫和役牛。車隊也需吃糧。
  const packs=min(1000,(n+1)*40),load=duration*(base.daily+base.fodder)+ammo+hands*5;
  const usable=cart*300-duration*(cart+1);
  check(load<=packs||usable>0,'單車自耗過高，請改用重車或近程據點');
  const drivers=load<=packs?0:ceil((load-packs)/usable),ox=drivers*cart;
  const {daily,fodder}=marchNeeds(v,troops,art*5,drivers,ox);
  return {days,drivers,ox,daily,fodder,food:daily*duration,feed:fodder*duration,load:load+duration*(drivers+ox),capacity:packs+drivers*cart*300}
 }
 let planData=plan(ride);if(ride&&planData.drivers)planData=plan(false);
 const {days,drivers,ox,food,feed}=planData;
 const reward=Village.effective?.(v,'reward');
 if(job&&reward)job.award=floor(job.award*1.25);
 const stipend=People.pay(h),wage=ceil(payroll(rank)*1.5)+stipend+drivers*2;
 const pay=wage*days*2,fee=(reward?2*n:0)+(start===v.home?0:ceil(dist(g,v.home,start)*n*(1.5-.25*g.towns[start].works)));
 const riceFeed=max(0,feed-stock('hemp')),cost=pay+fee;
 const missing=[];
 const tools=keys(rank).reduce((s,k)=>s+rank[k][0],0);
 const availableWood=stock('wood')+(v.inCamp?v.econ.camp.stock.wood||0:0);
  if(tools>availableWood)missing.push('鄉勇及操作手隨身木械缺 '+(tools-availableWood));
 if(cost>v.gold+stash.gold)missing.push('銀錢 '+(cost-v.gold-stash.gold)+' 文');
 if(stock('rice')<riceFeed)missing.push('草料 '+(riceFeed-stock('rice'))+' 份（麻或稻米）');
 if(food>Village.food(v)+Village.food(stash)-riceFeed)missing.push('口糧不足');
 if(ox>stock('cattle'))missing.push('役牛 '+(ox-stock('cattle'))+' 頭');
 if(drivers>Village.idle(v))missing.push('車夫 '+(drivers-Village.idle(v))+' 人');
 const camp=barracks(v);
 if(camp.used+drivers+(c?0:1)>camp.capacity)missing.push('軍營容額不足');
 return {rules:3,target,hero,job,...(road?{route:road.route,progress:0,extra:road.extra}:{}),trained:!c&&v.drill===7&&Village.effective(v,'drill_troops'),units:troops,ranks:rank,count:n,...planData,
  left:days,tools,ammo,reserve,art,kit,hands,cart,wage,stipend,cost,pay,fee,start,back:false,commander:v.id,loot:0,missing,
  ...(c?{cid:c.cid,name:c.name,mode:c.mode,drill:0,powderCredit:c.powderCredit||0,mood:c.mood,fatigue:c.fatigue}:{})};
}
function depart(g,v,a){
 const m=preview(g,v,a),c=m.cid?onDuty(v,m.cid):null;
 check(!m.missing.length,m.missing.join('、'));
 check(!v.trade.teams.some(x=>x.p?.to===m.target||x.p?.from===m.target),'往目的地的商隊尚未返村');
 if(g.towns[m.target])Fronts.authorize(g,g.towns[m.target]);
 const chest=m.chest=c?.chest||bag();
 // 原隊庫存先領，缺額從玩家選定的庫房調出。
 const cash=min(chest.gold,m.cost);chest.gold-=cash;v.gold-=m.cost-cash;
 const draw=(dst,k,n)=>{
  const q=min(n,chest.stock[k]||0);
  if(q)Industry.move(chest,dst,k,q);
  if(n>q)Industry.move(v,dst,k,n-q);
 };
 m.fromCamp=!!v.inCamp;m.train=bag();
 draw(m.train,'cattle',m.ox);
  if(m.tools){const q=min(m.tools,(v.stock.wood||0)+(m.chest.stock.wood||0));if(q)draw(m.train,'wood',q);if(q<m.tools)Industry.move(v.econ.camp,m.train,'wood',m.tools-q)}
 const hemp=min(m.feed,(chest.stock.hemp||0)+(v.stock.hemp||0));
 draw(m.train,'hemp',hemp);draw(m.train,'rice',m.feed-hemp);
 const powder=bag();draw(powder,'gunpowder',m.ammo);m.powder=Industry.distribution(powder,'gunpowder');
 const first=min(m.food,Village.food(chest));
 m.provisions=pack(chest,first);
 const rest=pack(v,m.food-first);
 for(const [k,n] of Object.entries(rest.stock))Industry.move(rest,m.provisions,k,n);
 m.provisions.rationLeft+=rest.rationLeft;
 if(m.provisions.rationLeft===2){m.provisions.rationLeft=0;Industry.put(m.provisions,'fresh_meat',1)}
 for(const k in m.kit)v.military.kit[k]-=m.kit[k];
 m.starting=clone(m.units);
 if(c)v.corps.splice(v.corps.indexOf(c),1);
 else for(const k in m.units){
  takeRank(v.ranks,k,m.units[k]);v.troops[k]-=m.units[k]
 }
 m.id=++g.serial;if(m.route)position(m);
 if(m.job){v.taken=v.taken.filter(id=>id.split('K')[0]===m.target.split('K')[0]);v.taken.push(m.target)}
 if(v.march)v.wings.push(m);else v.march=m;
 v.expeditions++;return '軍隊出村，預計 '+m.days+' 日後抵達'+targetName(g,m.target)
}

function side(n,lv=0){
 const bow=floor(n*.22),pike=floor(n*.23),cav=lv>1?floor(n*.15):0;
 return {inf:n-bow-pike-cav,bow,pike,cav,siege:0}
}
function enemy(g,target,defense,v){
 if(defense)return {name:'山寇首領',banner:'寇',skill:57,morale:73,tech:0,...Arsenal.battle(v.raid.arm??=Arsenal.seed(v.raid.men,0))};
 if(bandit(target))return {name:['杜狼','方豹','丁魁'][+target[1]],banner:'寇',skill:48+8*(+target[1]),morale:70,tech:0,...Arsenal.battle(v.campArms[+target[1]])};
 const t=g.towns[target];
 const officer=g.people.npc[t.id];
 if(officer)return {name:officer.name,banner:Data.realms[t.owner][0],skill:round((People.val(officer.war)+People.val(officer.lead))/2),morale:76,tech:t.fort-1,doctrine:{...t.district.tech},...Arsenal.battle(t.arm,t.district.stock.gunpowder||0)};
 return {name:['賀蘭朔','阮巍','石元','蕭遠','高敬','賀泰'][t.id.charCodeAt(0)%6],banner:Data.realms[t.owner][0],skill:55+t.fort*7,morale:76,tech:t.fort-1,doctrine:{...t.district.tech},...Arsenal.battle(t.arm,t.district.stock.gunpowder||0)}
}
function begin(g,v,target,def=false,m=null,wave=null){
 if(def&&!wave){
  const available=v.corps.filter(c=>c.count>0);
  const order=[...available.filter(c=>c.mode==='guard'),null,...available.filter(c=>c.mode!=='guard')].filter(c=>c||count(v.troops));
  m=order.shift()||null;wave={next:order.map(c=>c?.cid||0)};
 }
 const job=m?.job;
 const force={...(m?m.units:v.troops)},rank=clone(m?m.ranks:v.ranks),standby={};
 // 守村木械就地借用，缺械者不進場也不計戰損。
 if(def){
  let wood=(v.econ.army?v.econ.camp:v).stock.wood||0;
  for(const k in rank){
   const q=min(wood,rank[k][0]),out=rank[k][0]-q;wood-=q;
   if(out){standby[k]=out;force[k]-=out;rank[k][0]=q}
  }
 }
 if(!count(force)){
  if(def&&wave.next.length){
   const [id,...next]=wave.next;return begin(g,v,target,true,id?onDuty(v,id):null,{...wave,next})
  }
  if(def){plunder(g,v);v.raid.arrival=0;delete v.raid.arm}return
 }
 const hero=m?(v.heroes[m.hero].injury||v.heroes[m.hero].captive?-1:m.hero):v.heroes.findIndex((h,i)=>!Village.busy(v,i)&&v.march?.hero!==i);
 const h=v.heroes[hero]||{name:'鄉勇隊正',war:40,lead:45,level:1};
 const fort=job?(['guard','siege'].includes(job.kind)?min(3,max(1,job.star-2)):0):def?Village.bonus(v,'wall'):bandit(target)?+target[1]:g.towns[target].fort;
 const gate=job?[0,60,120,240][fort]:def?v.gateHP:bandit(target)?v.campGates[+target[1]]:g.towns[target].gate;
 const hostile=job?{name:'敵將',banner:'寇',skill:53+job.star*5,morale:75,tech:max(0,job.star-3),...Arsenal.battle(job.arm??=Arsenal.seed(job.men,0))}:enemy(g,target,def,v);
 const config={rules:3,formation:2,gate,name:def?v.name+'保衛戰':targetName(g,target)+'之戰',mode:def||job?.kind==='guard'?'defend':fort?'attack':'field',fort,seed:int(g,1,2147483646),own:{...force,artillery:floor(rank.siege[1]/5),reserve:m?.reserve||0,kit:!def?m?.kit||{}:{},cannonPower:1.8+skill(h,'火器'),name:h.name,banner:'漢',morale:clip((m?.mood??v.morale)-floor((m?.fatigue||0)/5)+(m?.trained?5:0)+(v.tech.war>=10?10:v.tech.M>=10?8:v.tech.M>=2?3:0),m?.cid?1:45,fort?100:120),powder:v.admin.powder||0,doctrine:{...v.tech},skill:min(115,round((People.val(h.war)+People.val(h.lead))/2)+(v.tech.war>=8||v.tech.M>=8?5:0)),tech:Village.bonus(v,'war'),power:power(v,h,def,rank,force),ammo:def?(v.econ.army?v.econ.camp.stock:v.stock).gunpowder||0:m.ammo},enemy:hostile};
 const issued={wood:0};
 for(const k in rank)rank[k].forEach((n,i)=>{
  if(!i)issued.wood+=n;
  else if(n)for(const [key,q] of Object.entries(gear[k][i]))issued[key]=(issued[key]||0)+round(q*n)
 });
 config.own.issued=issued;
 if(!def&&m.rules!==3)delete config.rules;
 if(m?.cid)config.own.powder=m.powderCredit||0;
 if(g.difficulty==='hard'&&config.rules===3)config.tactics=true;
 if(fort&&!job)config.flanks=def?v.flanks:bandit(target)?v.campFlanks?.[+target[1]]:g.towns[target].flanks;
 if(wave?.enemy)config.enemy=wave.enemy;
 if(wave?.shots!=null)config.enemy.arrows=wave.shots;
 const request={hour:g.state.hour||12,id:++g.serial,player:v.id,actor:def?v.id:m.commander,armyId:m?.id??0,target,def,hero,config,
  standby,guard:def?m?.cid||0:0,next:wave?.next||[]};
 if(wave?.enemy)g.battles.unshift(request);else g.battles.push(request);
 log(g,v,config.name+'，請下達軍令。','event')
}
function plunder(g,v){
 const money=floor(v.gold*.18),food=Village.eat(v,ceil(Village.food(v)*.12));
 v.gold-=money;v.morale=max(0,v.morale-12);v.ruin++;
 log(g,v,'村防失守，損失 '+money+' 文、'+food+' 份糧，民心 −12。','bad');
}
function campLedger(v,fn){
 const bank=v.econ.camp;
 const swap=()=>{for(const key of ['stock','lots','gold','rationLeft'])[v[key],bank[key]]=[bank[key],v[key]]};
 swap();v.inCamp=true;
 try{return fn()}finally{delete v.inCamp;swap()}
}
function returnHome(g,v,m){
 if(m.fromCamp&&!v.inCamp)return campLedger(v,()=>returnHome(g,v,m));
 if(m.spoils){m.spoils.gold=0;unload(v,m.spoils);delete m.spoils}
 if(m.job){
  if(m.success){
   m.loot=m.job.award;earn(g,v,"job",m.job.merit);v.fame+=[0,5,10,20,40,80][m.job.star];v.jobsDone++;
   log(g,v,m.job.name+'覆命，領賞 '+m.loot+' 文，軍功 +'+m.job.merit+'。','good')
  }else{v.fame=max(0,v.fame-2*m.job.star);log(g,v,m.job.name+'未完成，無賞金。','bad')}
 }
 if(m.rules===3){
  for(const [k,n] of Object.entries(m.repair||{})){
   const [,w,i]=Battle.machines[k];
   const qty=min(n,floor((v.stock.wood||0)/ceil(w/2)),i?floor((v.stock.iron||0)/ceil(i/2)):Infinity);
   if(qty){Industry.take(v,'wood',qty*ceil(w/2));if(i)Industry.take(v,'iron',qty*ceil(i/2));m.kit[k]+=qty}
  }
  const chest=m.chest;
  chest.gold+=m.loot+m.pay;
  for(const k in m.kit)v.military.kit[k]=(v.military.kit[k]||0)+m.kit[k];
  for(const [k,n] of Object.entries(m.provisions.stock))if(n)Industry.move(m.provisions,chest,k,n);
  chest.rationLeft+=m.provisions.rationLeft;
  if(chest.rationLeft>=2){chest.rationLeft-=2;Industry.put(chest,'fresh_meat',1)}
  if(m.ammo)Industry.move({stock:{gunpowder:m.ammo},lots:{gunpowder:m.powder}},chest,'gunpowder',m.ammo);
  unload(v,m.train);
  if(m.cid&&!m.fallen){
   const {name,cid,hero,ranks,units,count,mode,drill,mood,fatigue}=m;
   v.corps.push({name,cid,hero,ranks,units,count,mode,drill,mood,fatigue,chest,powderCredit:m.powderCredit||0});
  }else{
   for(const k in m.units)v.troops[k]+=m.units[k];
   joinRank(v.ranks,m.ranks);unload(v,chest)
  }
 }else{
 for(const k in m.units)v.troops[k]+=m.units[k];
 v.gold+=m.loot+m.pay;
 joinRank(v.ranks,m.ranks);
 for(const [k,n] of Object.entries(m.provisions.stock))if(n){
  const z=min(n,v.inCamp?max(0,Industry.capacity(v,'camp')-Industry.sum(vals(v.stock))):Village.free(v));
  Industry.move(m.provisions,v,k,z);
  if(n>z)Industry.move(m.provisions,Industry.buffer(v),k,n-z)
 }
 if(m.provisions.rationLeft){v.rationLeft++;if(v.rationLeft>=2){v.rationLeft-=2;stash(v,'fresh_meat',1)}}
 if(m.ammo){
  const parcel={stock:{gunpowder:m.ammo},lots:m.powder?{gunpowder:m.powder}:{}};
  const z=min(m.ammo,v.inCamp?max(0,Industry.capacity(v,'camp')-Industry.sum(vals(v.stock))):Village.free(v));
  Industry.move(parcel,v,'gunpowder',z);
  if(z<m.ammo)Industry.move(parcel,Industry.buffer(v),'gunpowder',m.ammo-z)
 }
 }
 for(const w of v.wounded)if(w.away===m.id)w.away=false;
 if(m===v.march)v.march=v.wings.shift()||null;else v.wings.splice(v.wings.indexOf(m),1);
 if(m.fallen){
  const officer=People.remove(v,m.hero);v.pop--;
  if(officer.hid)g.people.retired.push(officer.hid);
 }
 log(g,v,(m.name||'遠征隊')+'返抵，'+m.count+' 名健兵歸營，帶回 '+(m.loot+m.pay)+' 文。','event')
}
// 分類使用戰號的獨立亂數流，讀取戰報不消耗世界亂數。
const lossTables=[
 [[50,30,20],[35,30,35],[25,30,45],[15,25,60]],
 [[55,20,10],[40,25,15],[30,25,25],[20,25,35]]
];
const wear=[[[0,5],[0,5],[0,5],[0,5]],[[5,15],[10,20],[10,20],[5,15]],[[15,25],[25,45],[20,40],[15,25]],[[20,40],[40,60],[30,50],[20,40]]];
function battleLedger(g,v,b,r,team){
 const force=team?.units||v.troops,rank=team?.ranks||v.ranks;
 const rng={seed:b.config.seed^0x5a71e};
 const lost=r.ownLoss,failed=r.outcome==='loss',m=b.def?null:team;
 const total={dead:0,heavy:0,light:0,captured:0,broken:{},rescued:0};
 const damaged=(key,n,state)=>{
  if(!lost&&!r.enemyLoss)return 0;
  const category=key==='horse'?3:key.endsWith('_armor')?1:key.startsWith('shield')?2:0;
  const [lo,hi]=wear[state][category],factor=category===3&&v.tech.Q>=6?.88:category===1&&v.tech.N>=4?.90:1;
  const q=floor(n*int(rng,lo,hi)*factor/100+rand(rng));
  if(q)total.broken[key]=(total.broken[key]||0)+q;
  return q
 };
 const ward=(k,lv,n,heavy,refit=false)=>{
  if(!n)return;
  const w={n,days:heavy?5:3,heavy,units:army(),ranks:ranks(),away:m?.id||false,cid:team?.cid||0,refit:refit?{k,lv}:null};
  w.units[k]=n;w.ranks[k][refit?0:lv]=n;v.wounded.push(w);v.hurt+=n
 };
 for(const [k,n] of Object.entries(b.standby||{})){rank[k][0]-=n;force[k]-=n}
 check(count(force)===count(r.ownLeft)+lost,'戰報兵力不符');
 for(const k in units){
  const diff=force[k]-r.ownLeft[k];check(diff>=0,'兵種減員異常');
  const gone=takeRank(rank,k,diff,false);force[k]=r.ownLeft[k];
  for(let lv=0;lv<4;lv++){
   const n=gone[lv],left=rank[k][lv];if(!n&&!left)continue;
   const armour=k==='siege'&&lv?3:k==='cav'&&lv?max(2,lv):lv;
   const [d,h,l]=lossTables[Number(failed)][armour];
   let dead=0,heavy=0,light=0;
   for(let i=0;i<n;i++){
    const roll=rand(rng)*100;
    if(roll<d)dead++;else if(roll<d+h)heavy++;else if(roll<d+h+l)light++;
   }
   if(v.tech.B>=8&&v.stock.hemostatic&&dead){
    const credit=(v.admin.rescue||0)+dead,save=min(dead,v.stock.hemostatic,floor(credit/20));
    v.admin.rescue=credit%20;
    if(save){Industry.take(v,'hemostatic',save);dead-=save;heavy+=save;total.rescued+=save}
   }
   const captured=n-dead-heavy-light;
   total.dead+=dead;total.heavy+=heavy;total.light+=light;total.captured+=captured;
   if(!lv){
     if(b.def&&b.standby&&dead+captured){
      Industry.take(v,'wood',dead+captured);
      total.broken.wood=(total.broken.wood||0)+dead+captured
     }
     if(m?.tools&&dead+captured){
      const z=min(dead+captured,m.tools,m.train.stock.wood||0);
      if(z){Industry.take(m.train,'wood',z);m.tools-=z;total.broken.wood=(total.broken.wood||0)+z}
     }
     ward(k,lv,heavy,true);ward(k,lv,light,false);continue}
   if(k==='siege'){
    // 整門退回，不把傷員當作擁有五分之一門可發射的砲。
    const spare=left%5,pieces=floor((spare+n)/5);
    if(pieces)recoverGear(v,'cannon',pieces-damaged('cannon',pieces,3));
    rank[k][lv]-=spare;rank[k][0]+=spare;
    const returned=spare+dead+light+heavy;
    recoverGear(v,'iron_armor',returned-damaged('iron_armor',dead,3)-damaged('iron_armor',light,1)-damaged('iron_armor',heavy,2));
    ward(k,0,heavy,true);ward(k,0,light,false);continue
   }
   const req=keys(gear[k][lv]);
   for(const item of req)if(dead)recoverGear(v,item,dead-damaged(item,dead,3));
   for(const [state,q] of [[0,left],[1,light],[2,heavy]]){
    if(!q)continue;
    const misses=req.map(item=>damaged(item,q,state));
    const strip=max(...misses);
    for(const [i,item] of req.entries())recoverGear(v,item,strip-misses[i]);
    if(!state){
     rank[k][lv]-=strip;
     if(k!=='inf'){force[k]-=strip;force.inf+=strip;rank.inf[0]+=strip}
     else rank[k][0]+=strip;
    }
    else {ward(k,lv,q-strip,state===2);ward(k,lv,strip,state===2,true)}
   }
  }
 }
 for(const [k,n] of Object.entries(b.standby||{})){rank[k][0]+=n;force[k]+=n}
 total.wounded=total.light+total.heavy;
 check(total.dead+total.wounded+total.captured===lost,'減員分類不符');
 v.pop-=total.dead+total.captured;
 if(total.captured)v.military.captives.push({where:b.target,id:b.id,n:total.captured});
 if(team){
  team.count=count(force);
  if(team.cid)team.mood=clip(team.mood+r.morale[0]-b.config.own.morale,1,120);
 }
 if(m){
  v.muster=clone(m.starting);
  const req=marchNeeds(v,force,rank.siege[1],m.drivers,m.ox);
  m.daily=min(m.daily,req.daily+total.wounded);
  m.fodder=min(m.fodder,req.fodder);
  m.wage=min(m.wage,ceil(payroll(rank)*1.5)+m.stipend+2*m.drivers);
  for(const [k,n] of Object.entries(r.damaged[0])){
   m.kit[k]-=n;
   if(v.tech.S>=7){
    const credit=(v.military.repair||0)+n*15;v.military.repair=credit%100;
    if(credit>=100){m.repair??={};m.repair[k]=floor(credit/100)}
   }
  }
 }
 return total;
}
function hurtOfficer(g,v,b,r,team){
 const h=v.heroes[b.hero];
 if(!h||h.captive||h.injury||(!r.ownLoss&&!r.enemyLoss))return '';
 const ratio=r.ownLoss/max(1,count(b.config.own));
 const [inj,cap,die]=r.morale[0]<40?[30,40,5]:ratio===1?[40,30,5]:ratio>=.9?[30,10,3]:ratio>=.6?[20,5,1]:ratio>=.3?[10,0,0]:[5,0,0];
 const chance=rand({seed:b.config.seed^0xe1a93})*100;
 const capture=g.towns[b.target]&&r.outcome==='loss'&&(!team?.count||chance<cap);
 let text='';
 if(capture){h.captive={town:b.target,day:g.day,travel:team.days};text='被俘'}
 else if(chance>=cap&&chance<cap+die&&team?.cid&&!b.def&&v.heroes.filter(h=>!h.fallen).length>1){
  h.fallen=true;team.fallen=true;text='陣亡';
 }else if(chance>=cap+die&&chance<cap+die+inj){
  h.injury=14;text='負傷休養十四日'
 }
 if((capture||h.fallen)&&team?.wage)team.wage=max(0,team.wage-team.stipend);
 if(text&&team?.cid)team.mood=max(1,team.mood-(h.injury?10:25));
 return text?'主將'+h.name+text+'。':''
}

function casualties(g,v,b,r){
 const m=b.def?null:armyById(v,b.armyId),force=m?m.units:v.troops,rank=m?m.ranks:v.ranks;
 const losses=clip(round(r.ownLoss),0,count(force));let wounded=round(losses*.62);
 if(v.tech.B>=8&&v.stock.hemostatic){
  const credit=(v.admin.rescue||0)+losses-wounded,n=min(floor(credit/20),v.stock.hemostatic,losses-wounded);
  v.admin.rescue=credit%20;if(n){Industry.take(v,'hemostatic',n);wounded+=n}
 }
 check(r.ownLeft&&count(r.ownLeft)===count(force)-losses,'戰報兵力不符');
 const w={n:wounded,days:8,units:army(),ranks:ranks(),away:m?.id||false};
 let allocated=0,累計=0;
 for(const k in force){
  const end=r.ownLeft[k]||0,lost=force[k]-end;
  check(lost>=0,'戰報異常');累計+=lost;
  const q=losses?round(累計*wounded/losses)-allocated:0;allocated+=q;
  const broken=takeRank(rank,k,lost-q,false);
  for(const [lv,qty] of broken.entries())if(qty&&lv){
    for(const [item,cost] of Object.entries(gear[k][lv])){
     const p=item==='horse'&&v.tech.Q>=6?.12:item.endsWith('_armor')&&v.tech.N>=4?.1:0;
     if(p){
      const credit=(v.admin.rem['salvage/'+item]||0)+p*qty*cost;
      v.admin.rem['salvage/'+item]=credit%1;
      if(credit>=1)recoverGear(v,item,floor(credit))
     }
     if(item==='cannon'&&v.tech.S>=7){
      const credit=(v.admin.repairs||0)+qty*cost*.15;v.admin.repairs=credit%1;
      for(let j=0;j<floor(credit);j++){
       const req=Object.entries(Data.items.cannon.req||{}).map(([id,n])=>[id,ceil(n/2)]);
       if(req.length&&req.every(([id,n])=>v.stock[id]>=n)){for(const [id,n] of req)Industry.take(v,id,n);recoverGear(v,'cannon',1)}
      }
     }
    }
  }
  w.units[k]=q;w.ranks[k]=takeRank(rank,k,q,false);
  force[k]=end
 }
 if(wounded){v.hurt+=wounded;v.wounded.push(w)}
 v.pop-=losses-wounded;
 if(m){
  v.muster=clone(m.starting);
  m.count=count(force);
  const daily=1+keys(force).reduce((s,k)=>s+force[k]*units[k][3],0)+wounded;
  m.daily=min(m.daily,v.tech.war>=6?ceil(daily*.9):daily-floor((v.tech.M>=6?.08*m.count:0)+(v.tech.Q>=8?.1*force.cav:0)));
 }
 return {dead:losses-wounded,wounded}
}
function settle(g,a){
 const b=g.battles.shift(),v=g.players[b.player],m=b.def?null:armyById(v,b.armyId);
 check(a.battle===b.id&&Array.isArray(a.orders)&&a.orders.length<=81,'戰局已更動');
 if(b.national){
  const w=g.wars.find(w=>w.id===b.armyId&&w.lock);check(w,'國軍已移交');
  const msg=b.field?Fronts.field(g,w,b.field,b.config,clone(a.orders)):Fronts.resolve(g,w,b.config,clone(a.orders));resumeDay(g);return msg
 }
 const r=Battle.simulate(clone(b.config),clone(a.orders));
 g.state.reports[v.id]={day:g.day,start:b.hour||12,rounds:r.rounds,hours:ceil(r.rounds/20),target:b.target};
 const ledgerTeam=b.guard?onDuty(v,b.guard):m;
 if(ledgerTeam?.cid)ledgerTeam.powderCredit=r.powder||0;
 else v.admin.powder=r.powder||0;
 const gate=r.gateLeft??r.wall??b.config.gate;
 if(r.flanks&&b.config.fort&&!m?.job){
  if(b.def)v.flanks=r.flanks;
  else if(bandit(b.target))(v.campFlanks??={})[+b.target[1]]=r.flanks;
  else g.towns[b.target].flanks=r.flanks;
 }
 const used=max(0,b.config.own.ammo-(r.ammoLeft?.[0]??b.config.own.ammo));
 if(b.def){
  v.gateHP=gate;
  if(used)Industry.take(b.config.rules===3&&v.econ.army?v.econ.camp:v,'gunpowder',used)
 }else{
  m.ammo-=used;
  if(bandit(b.target))v.campGates[+b.target[1]]=gate;
  else if(!m.job)g.towns[b.target].gate=gate
 }
 const team=ledgerTeam;
 const modern=b.config.rules===3;
 const advanceOK=!modern||b.config.mode!=='attack'||r.entered||!count(r.enemyLeft);
 const won=r.outcome==='win'&&advanceOK;
 const ledger=modern?(v.econ.army&&b.def||m?.fromCamp?campLedger(v,()=>battleLedger(g,v,b,r,team)):battleLedger(g,v,b,r,team)):casualties(g,v,b,r);
 const {dead,wounded}=ledger;
 let desc=(won?'勝利':r.outcome==='retreat'?'退兵':r.outcome==='draw'?'平手':'落敗')+'，陣亡 '+dead+'、負傷 '+wounded+'，敵方減員 '+r.enemyLoss+'。';
 if(modern){
  if(!advanceOK&&r.outcome==='win')desc='守軍退入城內，尚未取得入口。'+desc.replace('落敗','撤圍');
  desc+='重傷 '+ledger.heavy+'、輕傷 '+ledger.light+'、被俘 '+ledger.captured+'。';
  desc+=hurtOfficer(g,v,b,r,team);
  if(keys(ledger.broken).length)desc+='損失 '+Object.entries(ledger.broken).map(([k,q])=>Data.items[k].name+' × '+q).join('、')+'。';
  if(keys(r.damaged[0]).length)desc+='損壞 '+Object.entries(r.damaged[0]).map(([k,q])=>Battle.machines[k][0]+' × '+q).join('、')+'。';
 }
 if(b.standby&&vals(b.standby).length)desc+='缺木械，未參戰 '+vals(b.standby).reduce((a,b)=>a+b,0)+' 人。';
 if(used)desc+='耗火藥 '+used+' 件。';
 if(b.config.fort)desc+='門耐久 '+gate+'。';
 if(m)desc+='出師預付 '+m.cost+' 文，餘餉及糧草'+(m.cid?'隨隊保留。':'返村繳回。');
 if(b.def){
  if(v.raid.arm)Arsenal.casualties(v.raid.arm,r.enemyLeft,won?Industry.buffer(v):{stock:{}},v.raid.arm);
  if(!won&&r.outcome!=='draw'){
   if(b.next?.length&&count(r.enemyLeft)){
    const [id,...next]=b.next;
    const enemy={...b.config.enemy,...r.enemyLeft,morale:r.morale[1],ammo:r.ammoLeft[1]};
    begin(g,v,'raid',true,id?onDuty(v,id):null,{next,enemy,shots:r.shotsLeft[1]});
    desc+='援軍接防。'
   }else plunder(g,v)
  }
  if(!g.battles.some(x=>x.def&&x.player===v.id))delete v.raid.arm;v.raid.arrival=0
 }
 else{
  const id=b.target;
  if(m.job){m.success=won&&m.count>0;if(m.job.arm)Arsenal.casualties(m.job.arm,r.enemyLeft,won?(m.spoils??={stock:{}}):{stock:{}},m.job.arm)}
  else if(bandit(id)){
   const i=+id[1],arm=v.campArms[i];
   Arsenal.casualties(arm,r.enemyLeft,won?(m.spoils??={stock:{}}):{stock:{}},arm);
   v.camps[i]=won?0:count(r.enemyLeft);if(won){Arsenal.deposit(m.spoils,Arsenal.bag(arm));v.campArms[i]=Arsenal.empty()}
  }
  else{
   const t=g.towns[id],lost=min(t.men,r.enemyLoss);const usedPowder=(b.config.enemy.ammo||0)-(r.ammoLeft?.[1]||0);
   if(usedPowder>0)Industry.take(t.district,'gunpowder',usedPowder);
   const fatal=Arsenal.casualties(t.arm,r.enemyLeft,won?(m.spoils??={stock:{}}):t.district,t.district,g.day,won);
   League.stat(g,v,'loss',lost,t.owner);if(won)League.stat(g,v,'city',1,t.owner);League.log(g,v.name+'攻擊'+t.name+'，敵軍減員 '+lost,t.owner);t.men-=lost;Fronts.casualties(t,lost,fatal);
   if(won&&g.people.npc[id]){
     const h=g.people.npc[id];delete g.people.npc[id];v.prison.push({h,origin:id,day:g.day});People.record(g,v,h);desc+='俘獲 '+h.name+'。'
   }else if(!modern&&r.outcome==='loss'&&!m.count&&v.heroes[m.hero]){
    const officer=v.heroes[m.hero];
    officer.captive={town:id,day:g.day,travel:m.days};
    desc+=officer.name+' 被俘，可在將領簿贖回或攻下該城救出。'
   }t.last=g.day;
   if(won){Core.earn(g,v,"battle",10*t.fort,t.owner);Fronts.transfer(g,t,1);log(g,null,v.name+'攻下'+t.name+'，商路與驛站已通。','good')}
   observe(g,v,id,5)
  }
  m.back=true;m.left=m.days;
  if(won&&m.job)desc+='返村後覆命。';
  else if(won){m.loot=bandit(id)?[480,960,1850][+id[1]]:min(g.towns[id].treasury,1600+b.config.fort*650);if(!bandit(id))g.towns[id].treasury-=m.loot;desc+='返村可領 '+m.loot+' 文。'}
 }
 const hero=v.heroes[b.hero];if(hero&&(won||r.enemyLoss>0||r.ownLoss>0)){hero.xp+=won?55:20;if(hero.xp>=100){hero.level++;hero.xp-=100;}}
 if(hero&&(won||r.enemyLoss>0||r.ownLoss>0)){
  People.gain(hero,'war',won?1.25:r.outcome==='draw'?1:.5);
 }
 if(won){v.victories++;if(!m?.job)v.fame+=bandit(b.target)?15:25;v.morale=min(100,v.morale+4)}
 else v.morale=max(0,v.morale-3);
 v.replays.unshift({day:g.day,battle:b.id,ledger,config:b.config,orders:clone(a.orders),desc});v.replays.length=min(v.replays.length,8);
 log(g,v,b.config.name+' · '+desc,won?'good':'bad');
 while(g.battles[0]&&!g.battles[0].national&&!g.battles[0].def&&g.towns[g.battles[0].target]){
  const qb=g.battles[0],qt=g.towns[qb.target];
  if(qt.owner!==1){qb.config.enemy=enemy(g,qb.target,false,g.players[qb.player]);qb.config.gate=qt.gate;if(qb.config.rules===3)qb.config.flanks=qt.flanks;break}
  const qm=armyById(g.players[qb.player],qb.armyId);qm.back=true;qm.left=qm.days;g.battles.shift()
 }
 resumeDay(g);
 return desc
}
function villageWar(g,v){
 campDay(g,v);
 for(const w of [...v.wounded]){
  if(w.away)continue;
  w.days-=1+(!w.away&&v.tech.B>=6?.15:0);
  const pharmacy=v.econ.army?v.econ.camp:v;
  if(Village.effective?.(v,'medicine')&&pharmacy.gold>=w.n*10&&pharmacy.stock.herb>=w.n){pharmacy.gold-=w.n*10;Industry.take(pharmacy,'herb',w.n);w.days--}
  if(w.days<=0&&w.heavy){w.heavy=false;w.days=3;continue}
  if(w.days<=0){const n=w.n;replenish(v,w,n);log(g,v,n+' 名傷兵康復，已核對配裝歸營。','good')}
 }
 if(v.spy&&--v.spy.left===0){const {target,rank}=v.spy;observe(g,v,target,rank);log(g,v,g.towns[target].name+'的第 '+rank+' 階軍報送達。','event');v.spy=null}
 const patrol=v.patrol||Village.effective?.(v,'patrol_guard');
 if(patrol&&g.day%5===0&&v.gold>=45){
  const near=ids.filter(k=>g.towns[k].owner>1&&dist(g,v.home,k)<=20).sort((a,b)=>sight(g,v,a).rank-sight(g,v,b).rank);
  if(near.length){observe(g,v,near[0],2);v.gold-=45}
 }
 if(v.gateTier!==v.buildings.wall){v.gateTier=v.buildings.wall;delete v.flanks;v.gateHP=[0,60,120,240][v.gateTier]}
 const repair=min([0,60,120,240][v.gateTier]-v.gateHP,v.tech.F>=7?6:5,v.stock.wood||0);
 if(repair>0&&v.jobs.builders>0){v.gateHP+=repair;v.stock.wood-=repair}
 if(v.flanks&&v.jobs.builders>0)for(const j of [0,2]){
  const n=max(0,min([0,30,60,120][v.gateTier]-v.flanks[j],2,v.stock.wood||0));
  v.flanks[j]+=n;if(n)Industry.take(v,'wood',n)
 }
 for(const m of armies(v)){
  if(m.rules===3){
   const meal=Village.eat(m.provisions,m.daily);m.food-=meal;
   const hemp=min(m.train.stock.hemp||0,m.fodder);
   if(hemp)Industry.take(m.train,'hemp',hemp);
   const rice=min(m.train.stock.rice||0,m.fodder-hemp);
   if(rice)Industry.take(m.train,'rice',rice);
   m.feed-=rice+hemp;
   const short=1-meal/m.daily,poor=m.pay<m.wage;
   const paid=min(m.pay,m.wage);m.pay-=paid;v.debt+=m.wage-paid;
   m.fatigue=min(100,(m.fatigue||0)+1);
   m.mood=max(0,(m.mood??v.morale)-ceil(short*12)-(poor?2:0));
   m.hungry=meal?0:(m.hungry||0)+1;
   if(m.hungry===2&&!m.back){m.left=m.days-m.left+1;m.back=true;log(g,v,'缺糧兩日，部隊回撤。','bad')}
   m.slow=(m.slow||0)+.3*max(short,m.fodder?1-(rice+hemp)/m.fodder:0);
   if(m.slow>=1){m.slow--;continue}
  }else{check(Village.eat(m.provisions,m.daily)===m.daily,'行軍補給不足');m.food-=m.daily;m.pay-=m.count*5;}
  if(m.route){m.moving=g.day;continue}
  m.left--;
  if(m.left<=0){
   if(m.back){returnHome(g,v,m)}
   else if(m.job){
    if(m.job.men)begin(g,v,m.target,false,m);
    else{m.success=true;m.back=true;m.left=m.days;log(g,v,m.job.name+'達成，部隊返村覆命。','event')}
   }
   else if(!bandit(m.target)&&(g.towns[m.target].owner===1||!m.legacyOrder&&!Fronts.war(g,1,g.towns[m.target].owner))){m.back=true;m.left=m.days;log(g,v,'友軍已取目的城，部隊折返。','event')}
   else begin(g,v,m.target,false,m)
  }
 }
 const r=v.raid;
 if(r.arrival){
  if(g.day>=r.arrival){r.arrival=0;begin(g,v,'raid',true)}
 }else if(g.day>=90&&v.fame>=100&&v.camps.some(n=>n>0)){
  r.cool=max(0,r.cool-1);
  if(!r.cool&&rand(g)<.6){
   if(!r.first)r.first=g.day;
   const limit=[20,50,100,200][min(3,floor((g.day-r.first)/120))];
   r.men=int(g,5,limit);r.arm=Arsenal.seed(r.men,0);r.arrival=g.day+4+(patrol?1:0)+(v.tech.war>=3||v.tech.M>=3?1:0);r.cool=16+(!v.camps[0]?7:0)+(!v.camps[1]?7:0)-(v.camps[2]?1:0);
   log(g,v,'烽火告急！'+r.men+' 人將於第 '+r.arrival+' 日來襲，請整備留守兵力。','event')
  }
 }
}
const worksCost=t=>3500*(t.works+1)**2;
function frontier(g){
 for(const t of vals(g.towns))if(t.owner){
  if(t.project&&g.day>=t.project.day){
   if(g.players[t.project.player])Council.credit(t,g.players[t.project.player],t.project.cost);
   if(t.project.award&&g.players[t.project.player])earn(g,g.players[t.project.player],"road",t.project.award);
   t.project=null;t.works++;t.cap+=5;
   log(g,null,t.name+'驛道完工，守備上限增加五人，遠征接駁加快。','good')
  }
  const maxGate=[0,60,120,240][t.fort],repair=min(4,maxGate-t.gate,floor(t.treasury/2));
  if(t.flanks&&g.day-t.last>2)for(const j of [0,2]){
    const n=max(0,min(2,maxGate/2-t.flanks[j],floor(t.treasury/2)-repair));
    t.flanks[j]+=n;t.treasury-=n*2
  }
  if(repair>0&&g.day-t.last>2){t.treasury-=repair*2;t.gate+=repair}
 }
 Fronts.close(g)
}
function columnHour(g,h){
 for(const v of g.players)for(const m of armies(v)){
  if(m.moving!==g.day)continue;
  m.progress+=m.back?-1:m.left===1&&h<=8?1.5:1;
  position(m);
  if(h===12)m.left--;
  if(m.back&&m.progress<=0){delete m.moving;returnHome(g,v,m);continue}
  if(m.back||m.progress<m.days*12)continue;
  delete m.moving;m.left=0;
  const t=g.towns[m.target];
  if(t.owner===1||!m.legacyOrder&&!Fronts.war(g,1,t.owner)){
   m.back=true;m.left=m.days;
   log(g,v,'城權或外交已變，部隊原路折返。','event')
  }else begin(g,v,m.target,false,m)
 }
}
function resumeDay(g){
 if(g.battles.length)return;
 while(g.state.hour<12){
  g.state.hour++;columnHour(g,g.state.hour);Fronts.hour(g,g.state.hour);
  if(g.battles.length)return
 }
 finishDay(g)
}
function finishDay(g){
 // 當日接戰及城權已定才能交付，舊版停在戰場的存檔早已交付。
 if(g.state.deliver){
  Trade.tick(g);
  for(const v of g.players){Estate.journal(g,v);Estate.distribute(g,v)}
  delete g.state.deliver
 }
 frontier(g);
 if(g.day%30===0)for(const v of g.players){if(v.aidNet>0)earn(g,v,"aid",v.aidNet);delete v.aidNet}
 const holdings=vals(g.towns).filter(t=>t.owner===1).length;
 if(!g.extended){
  if(!holdings||g.players.every(v=>v.morale===0))g.ended='loss';
  else if(g.mode==='long'?holdings===62:g.towns[g.goal].owner===1){g.ended='win';if(g.mode==='long')League.log(g,'天下一統')}
 }
 for(const v of g.players){for(const k of v.pendingTech||[])v.tech[k]++;delete v.pendingTech}
 g.resolving=false;g.ready={};g.day++;Nation.open(g);
}
function advance(g,n){
 check([1,3,5,8,10,24,30].includes(n),'無效日數');
 for(let j=0;j<n;j++){
  g.halt=false;
  if((g.day-1)%30===0&&g.day>1)log(g,null,date(g.day).season+'季開市，各地行情已更新。','good');
  g.resolving=true;g.state.hour=0;Nation.tick(g);
  for(const v of g.players)Village.tick(g,v);
  g.state.deliver=true;People.day(g);People.payroll(g);
  for(const v of g.players)villageWar(g,v);
  for(const a of [...g.aid])if(a.day<=g.day){
   if(a.town){
    const t=g.towns[a.town],v=g.players[a.from];
    if(t.owner===1){t.grain+=a.n;earn(g,v,'grain',a.n)}
    else log(g,v,t.name+'已失守，軍糧被敵軍截取。','bad');
    g.aid.splice(g.aid.indexOf(a),1);continue
   }
   const v=g.players[a.to];if(a.k==='gold')v.gold+=a.n;else{const put=min(Village.free(v),a.n),cargo={stock:{[a.k]:a.n},lots:a.grades?{[a.k]:a.grades}:{}};Industry.move(cargo,v,a.k,put);if(put<a.n)Industry.move(cargo,Industry.buffer(v),a.k,a.n-put)}g.aid.splice(g.aid.indexOf(a),1);log(g,v,'盟村援助抵達，收到 '+(Data.items[a.k]?.name||'銅錢')+' × '+a.n,'event')}
  resumeDay(g);
  if(g.battles.length)break;
  if(g.halt||g.ended)break
 }
}
function command(g,id,a){
 check(Number.isInteger(id)&&g.players[id]&&a&&typeof a.type==='string','指令無效');
 const v=g.players[id],k=a.k,n=a.n,t=g.towns[a.target];
 if(v.econ?.army&&!v.inCamp&&['recruit','disband','equip','march','heal','army'].includes(a.type))return campLedger(v,()=>command(g,id,a));
 if(g.ended){check(a.type==='continue'&&g.ended==='win','戰役已結束');g.ended=null;if(g.mode==='short')g.mode='long';else g.extended=true;return '繼續治理天下'}
 if(g.battles.length){check(a.type==='result'&&g.battles[0].actor===id,'請等候統兵將領完成會戰');return settle(g,a)}
 if(a.type==='cancel'){delete g.ready[id];return '已取消準備'}
 check(!g.ready[id],'此村已完成本日決策，請先取消準備');
 if(a.type==='state')return Council.act(g,v,a);
 if(a.type==='league')return League.act(g,v,a);
 if(a.type==='front')return Fronts.order(g,v,a);
 if(a.type==='person')return People.act(g,v,a);
 if(a.type==='manage')return Estate.act(g,v,a);
 if(a.type.startsWith('v.'))return Village.act(g,v,a);
 if(a.type.startsWith('t.'))return Trade.act(g,v,a);
 switch(a.type){
 case 'relocate':{
  const reason=siteBlocked(g,v,a.site)||moveBlocked(g,v);
  check(!reason,reason);check(v.site!==a.site,'目前已在此地');
  const old=sitePoint(v.site),next=sitePoint(a.site);
  v.site=a.site;v.home=next.anchor;Estate.connect(g,v);
  Economy.record(g,v,v.home);
  const message=v.name+'由'+old.ref+'遷至'+next.ref+'，驛路接往'+g.towns[v.home].name+'。';
  log(g,null,message,'good');return message
 }
 case 'next':{
  check([1,3,5,8,10,24,30].includes(n),'無效日數');g.ready[id]=n;
  if(g.players.every(p=>g.ready[p.id]))advance(g,min(...vals(g.ready)));
  else return '已準備，等候盟村';
  return ''
 }
 case 'army':return manageArmy(g,v,a);
 case 'recruit':{
  const barrack=barracks(v);
  check(barrack.used+n<=barrack.capacity,'軍營容額不足，請擴建');
  const {used,cost,missing}=draft(v,k,n);check(!missing,missing);check(Village.idle(v)>=n,'人手不足，請先招募流民或調回人力');
  check(k!=='cav'||v.tech.M>=2||v.tech.war>0,'騎兵需兵法軍制二階');
  check(k!=='gun'||((v.tech.war>=2||v.tech.M>=5)&&used===n),'火銃須兵法軍制五階，並備齊火銃與布甲');
  check(v.gold>=cost,'銀錢不足');v.gold-=cost;
  if(used)for(const [key,q] of Object.entries(gear[k][1]))drawGear(v,key,used*q);
  v.ranks[k][1]+=used;v.ranks[k][0]+=n-used;v.troops[k]+=n;
  return '已編入 '+n+' 名'+units[k][0]+'兵，支出 '+cost+' 文'
 }
 case 'equip':return issue(v,k,a.from,n);
 case 'formation':{
  check(Number.isInteger(n)&&n>=0&&n<3&&a.units&&count(a.units)>0,'請先選擇兵力');
  const preset=army();
  for(const key in preset){
   const q=a.units[key]||0;check(Number.isInteger(q)&&q>=0&&q<=v.troops[key],'無法存入超額編制');preset[key]=q
  }
  v.presets[n]=preset;return '編制已存入第 '+(n+1)+' 隊'
 }
 case 'talents':{
  check(v.gold>=800&&(!v.nextVisit||g.day>=v.nextVisit),'需 800 文，且距上次招賢至少八日');
  v.gold-=800;v.nextVisit=g.day+8;
  const h=v.heroes.find((x,i)=>!Village.busy(v,i)&&v.march?.hero!==i&&skill(x,'識人'));
  const n=3+round(skill(h,'識人')*20);
  for(let i=0;i<n;i++)v.guests.push(People.make(g,v));return '招賢榜已更新'
 }
 case 'disband':{
  check(Object.hasOwn(units,k)&&v.troops[k]>0,'沒有此兵種');
  if(k==='siege'&&!v.ranks.siege[0]&&v.ranks.siege[1]>=5){
   v.ranks.siege[1]-=5;v.troops.siege-=5;recoverGear(v,'cannon',1);recoverGear(v,'iron_armor',5);
   return '砲組五人解甲，一門重砲與五副鐵甲繳庫'
  }
  const lv=takeRank(v.ranks,k,1,false).indexOf(1);
  for(const [key,q] of Object.entries(gear[k][lv])){
   if(key==='cannon'){v.cannonParts=(v.cannonParts||0)+1;if(v.cannonParts===5){recoverGear(v,key,1);v.cannonParts=0}}
   else recoverGear(v,key,q)
  }
  v.troops[k]--;return '一人解甲歸田，配備已繳庫'
 }
 case 'march':return depart(g,v,a);
 case 'recall':{
  const m=a.armyId?armyById(v,a.armyId):v.march;check(m&&!m.back,'未在出征路上');m.back=true;m.left=m.days-m.left;
  if(!m.left){m.pay+=m.fee;returnHome(g,v,m)}return '已傳令折返'
 }
 case 'spy':{
  check(t?.owner>1&&!v.spy&&Number.isInteger(n)&&n>=1&&n<=5,'只能同時派遣一隊斥候');
  const cost=40*n;check(v.gold>=cost,'探報經費不足');v.gold-=cost;v.spy={target:t.id,rank:n,left:max(1,ceil(dist(g,v.home,t.id)/5)+floor(n/2))};return '斥候將在 '+v.spy.left+' 日後回報'
 }
 case 'patrol':v.patrol=!v.patrol;return v.patrol?'每五日巡查一處近境':'巡防已停';
 case 'heal':{const w=v.wounded.find(x=>!x.away);check(w&&v.stock.hemostatic>0,'需有在村傷兵與止血散');v.stock.hemostatic--;replenish(v,w,1);return '一名傷兵攜裝歸營'}
 case 'employ':{
  return People.act(g,v,{op:'employ',i:n})
 }
 case 'works':{
  check(t?.owner===1&&t.works<3&&!t.project,'僅可在己方城鎮逐級修建，最高三級');
  const cost=worksCost(t);check(v.gold>=cost,'銀錢不足');
  v.gold-=cost;t.project={player:id,cost,day:g.day+10*(t.works+1),award:5*(t.works+1)};
  return '驛道動工，預計第 '+t.project.day+' 日完工'
 }
 case 'supply':{
  check(t?.owner===1&&Village.food(v)>=500,'需有五百份口糧');
  return Voyages.help(g,v,t.id,'rice',500,0,true,a.team)
 }
 case 'levy':{
  check(v.fame>=100,'本村聲望達 100 後才能奉調城兵');
  const s=g.towns[a.from];
  check(s?.owner===1&&t?.owner>1&&edges.some(([x,y])=>(x===s.id&&y===t.id)||(x===t.id&&y===s.id)),'只能從相鄰己城出兵');
  check(Number.isInteger(n)&&n>=1&&s.men>=n+2,'調軍後至少留守二人');
  const d=dist(g,s.id,t.id),food=d*n,fee=200+n*(60+d*5);
  check(s.grain>=food&&v.gold>=fee,'軍糧或軍費不足');
  Fronts.authorize(g,t);
  check(!g.wars.some(w=>w.from===s.id&&!w.legacy),'已有國軍整備');
  const arm=Arsenal.take(s.arm,n);s.men-=n;s.grain-=food;v.gold-=fee;s.district.away+=n;
  g.wars.push({id:++g.state.serial,legacy:true,arm,departTech:{...s.district.tech},ammo:Arsenal.rounds(s,arm),kit:Fronts.equip(s,n),from:s.id,to:t.id,owner:1,men:n,player:id,food,arrival:g.day+d-1});
  log(g,null,s.name+'奉調 '+n+' 人，將於第 '+(g.day+d-1)+' 日進攻'+t.name+'。','good');return '援軍已出發'
 }
 case 'support':check(t?.owner===1&&v.gold>=500,'需 500 文及己方城池');v.gold-=500;t.treasury+=500;{
  const sent=min(5,t.levies,t.cap+10-t.men);check(sent>0,'此城尚無可用後備軍或已滿編');Arsenal.join(t.arm,Arsenal.take(t.reserveArm,sent));t.men+=sent;t.levies-=sent;t.treasury-=sent*70;return t.name+'增援 '+sent+' 名守軍'}
 case 'delegate':{const m=a.armyId?armyById(v,a.armyId):v.march;check(m&&Number.isInteger(n)&&g.players[n],'無可移交的隊伍');m.commander=n;return '已委任戰場指揮權'}
 case 'aid':{
  const other=g.players[a.to];check(other&&Number.isInteger(a.to)&&other!==v&&Number.isSafeInteger(n)&&n>0,'請選擇盟村和數量');
  return Voyages.help(g,v,'P'+other.id,k,n,a.q||0,false,a.team)
 }
 default:throw Error('未知命令')
 }
}
function apply(g,id,a){
 const next=clone(g);if(!next.economy)Economy.init(next);Estate.init(next);Nation.init(next);for(const v of next.players)military(v);const text=command(next,id,a);next.revision++;validate(next);
 return {g:next,text}
}
globalThis.Core={earn,donationRoom,lossTables,marchNeeds,muster,campPlan,capTable,barracks,campCost,sitePoint,siteBlocked,moveBlocked,offers,armies,mission,worksCost,skill,gear,gaps,newGame,validate,rand,check,escape,log,date,dist,edges,path,count,draft,preview,units,army,apply,sight,bandit,targetName,general,observe};
})();

