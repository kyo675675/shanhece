/* 村址、資源池與產業管理。實物放在原有庫房，池量只表示可採餘量。 */
(()=>{
'use strict';
const {min,max,ceil,floor,round}=Math,entries=Object.entries,keys=Object.keys;
const check=(ok,msg)=>Core.check(ok,msg),has=(v,c)=>v.tech?.[c[0]]>=+c.slice(1),num=(x,lo=0,hi=1e8)=>Number.isSafeInteger(x)&&x>=lo&&x<=hi;
const groups=['中牟 平原 封丘','新野 上黨 東平','鄴 祁縣 藍田','咸陽 河東 宛','新安 睢陽 武安','安邑 偃師 定陶'];
const names=['農耕','林業','礦冶','牧養','石硝','綜合'];
const ratios=[[120,100,85,95,85,85,100,85,85],[100,105,195,85,75,75,85,85,85],[95,95,85,125,185,160,85,165,165],[105,130,90,90,85,85,85,85,85],[95,95,90,165,90,100,190,105,105],Array(9).fill(105)];
const minerals=['iron_ore','coal','saltpeter','copper_ore','zinc_ore'],types=['grain','breed','wood','stone',...minerals];
const fixed={wood:[70,13500,90],stone:[24,2800,120],iron_ore:[3,1600,120],coal:[4,2000,120],saltpeter:[3,1650,120],copper_ore:[1,75,120],zinc_ore:[1,25,120],wild:[100,1000,30]};
function site(i){
 const [name,home]=Data.sites[i],j=groups.findIndex(x=>x.split(' ').includes(name)),r=ratios[j].slice();
 const extras={中牟:[0],平原:[3],封丘:[2],新野:[2],上黨:[5],東平:[1],鄴:[4],祁縣:[5],藍田:[7,8],咸陽:[1],河東:[6],宛:[2],新安:[3],睢陽:[6],武安:[4],安邑:[2],偃師:[3],定陶:[6]};
 for(const x of extras[name])r[x]+=(name==='中牟'||name==='東平'||name==='咸陽')?5:15;
 return {name,home,style:names[j],wild:j===1?1.5:1,...Object.fromEntries(types.map((k,i)=>[k,r[i]/100]))}
}
const sites=Data.sites.map((_,i)=>site(i));
function spec(v,k){
 const s=v.terrain||sites[v.site],f=s[k]??(Data.towns[v.home].goods.includes(k)?1.25:1);
 const mineral=minerals.includes(k)||Data.items[k]?.cat==='ore',wood=k==='wood',stone=k==='stone',wild=k==='wild';
 const l=fixed[k]?1:Industry.labor(v,k),[b,d,h]=fixed[k]||[36/l,1800/l,mineral?120:60];
 const base=b+(d*f-b)*min(1,v.pop/200000);
 const size=100+20*((wood?+has(v,'E2'):mineral||stone?+has(v,'E6'):0)+((wood||stone||mineral)&&has(v,'E10')?1:0));
 const rate=(wild&&has(v,'D8')||wood&&has(v,'E5')||['stone','iron_ore','coal','saltpeter'].includes(k)&&has(v,'E7')?15:0)+
 (['iron_ore','copper_ore','zinc_ore'].includes(k)&&has(v,'E9')||['coal','saltpeter'].includes(k)&&has(v,'E10')?15:0);
 return {cap:ceil(base*h*f*size/100-1e-8),regen:base*(1+rate/100),factor:1+.3*(f-1)}
}
function connect(g,v,old=false){
 const map=g.deposits??={},land=map[v.site]??={last:g.day-1,stock:{}};
 const dt=max(0,g.day-1-land.last);
 for(const k of new Set([...keys(fixed),'clay',...Industry.materials.filter(x=>x!=='fish')])){
  const r=spec({...v,pop:19,tech:{}},k);
  land.stock[k]??=old&&k==='wood'?v.forest:r.cap;
  if(dt)land.stock[k]=max(land.stock[k],min(r.cap,land.stock[k]+r.regen*dt))
 }
 land.last=g.day-1;v.forest=floor(land.stock.wood)
}
function recover(g,v){
 const l=g.deposits[v.site];if(l.last>=g.day)return;
 for(const k of keys(l.stock)){const r=spec(v,k);l.stock[k]=max(l.stock[k],min(r.cap,l.stock[k]+r.regen*(g.day-l.last)))}
 l.last=g.day
}
function available(g,v,k){return min(spec(v,k).cap,g.deposits[v.site].stock[k])}
const managed=(v,key)=>v.admin?.roles[key]?.hero>=0;
const roleStat=key=>['field','wood','ranch'].includes(key)?'farm':['build','store'].includes(key)?'gov':'craft';
function loss(v,key){return managed(v,key)?min(.05,max(0,(100-v.heroes[v.admin.roles[key].hero][roleStat(key)])*.0005)):0}
function waste(v,id,n,rate,commit=true){
 const a=v.admin;if(!a||!rate)return 0;
 const exact=(a.rem[id]||0)+n*rate,q=floor(exact+1e-9);
 if(commit){a.rem[id]=exact-q;a.losses[id]=(a.losses[id]||0)+q}
 return q
}
function mine(g,v){
 const e=v.econ,k=e.extract,a=v.admin;if(!v.jobs.extract)return;
 const pool=k==='fish'?'wild':k,unit=Industry.labor(v,k),rate=minerals.includes(k)?a.ratio:1;
 const gain=v.jobs.extract*36*(1+.15*has(v,'E3')+.2*has(v,'E8')+.08*!!v.tools.craft+v.tech.craft/12)*spec(v,pool).factor;
 const left=g.deposits[v.site].stock;
 e.effort=min(e.effort+gain,gain+unit);
 const second=a.by&&(k==='iron_ore'?'copper_ore':k==='copper_ore'?'zinc_ore':'');
 const per=k==='iron_ore'?2:3,sideCost=second?Industry.labor(v,second)*(has(v,'E4')?.35:.5):0;
 const cost=(rate-1)*1.5;
 const goal=managed(v,'mine')&&a.goals?.[k]||floor(Village.capacity(v)*.12);
 let q=min(floor(e.effort/unit),Village.free(v),max(0,goal-Industry.stock(v,k)),floor(available(g,v,pool)*rate+1e-8));
 if(cost)q=min(q,floor(Village.idle(v)*25/(rate-1)),floor(v.gold/cost));
 if(!q){e.effort=min(unit-1,e.effort);return}
 const rem=a.byRem[k]||0;
 let sub=0;
 if(second&&available(g,v,second)>=1){
  const limit=min(floor(available(g,v,second)),Village.free(v)-q);
  if(limit>0){
   const supply=min(limit,floor((rem+q*per)/100));
   const z=min(q,floor((e.effort-supply*sideCost)/unit));
   sub=min(supply,floor((rem+max(0,z)*per)/100));if(sub)q=min(q,floor((e.effort-sub*sideCost)/unit))
  }
  a.byRem[k]=(rem+q*per)%100
 }
 if(managed(v,'mine'))a.roles.mine.work=g.day;
 if(sub){left[second]-=sub;Industry.add(v,second,Industry.grades(g,v,second,sub))}
 e.effort=max(0,e.effort-q*unit-sub*sideCost);left[pool]=max(0,left[pool]-q/rate);
 const bill=q*cost+(a.processing||0);v.gold-=floor(bill);a.processing=bill%1;
 Industry.add(v,k,Industry.grades(g,v,k,q-waste(v,'mine/'+k,q,loss(v,'mine'))))
}
function quota(v){
 const [limit,base,r]=[[200,9,8],[2000,10,7],[10000,120,6],[50000,600,5],[120000,2200,3],[200000,3000,2],[Infinity,3000,2]].find(([l])=>v.pop<l);
 return min(limit-v.pop,floor((base+v.pop*r/100)*(1+.05*has(v,'B4')+.05*has(v,'B9'))))
}
const fee=v=>60-3*has(v,'B1')-3*has(v,'B9');
function init(g,fresh=false){
 People.init(g,fresh);
 for(const v of g.players){
  if(v.admin)continue;
  v.admin={roles:{},rem:{},losses:{},rules:[],byRem:{},ratio:1,by:false,quota:quota(v),used:0,season:floor((g.day-1)/30),target:0,reserve:0,backup:['wood','stone'],presets:[],lines:[],news:[],stations:{},rate:{},chain:null,shipping:{ports:[],vessels:[],canal:false}};
  v.admin.quota=max(v.gate,v.admin.quota);
  for(const k of 'ABCDEFGHIJKLMNOPQRS')v.tech[k]??=0;
  connect(g,v,!fresh)
 }
}
function seasonOpen(g,v){
 const a=v.admin,season=floor((g.day-1)/30);
 if(season!==a.season){a.season=season;a.used=0;a.quota=quota(v);a.fast={};
  // 季末第六日的到達批次記在新季，不能一到村口就被清空。
  v.gate=v.short||v.morale<35?0:min(a.quota,ceil(a.quota/5)+(v.morale>=80?1:0)+Number(Village.effective(v,'enlist'))+Number(Village.effective(v,'welcome')))
 }
}
function arrivals(g,v){
 seasonOpen(g,v);const a=v.admin;
 if(v.short||v.morale<35)return;
 if(g.day%30!==0&&(g.day%6===0||Village.effective(v,'welcome')&&g.day%5===0)){
  const n=(g.day%6===0?ceil(a.quota/5)+(v.morale>=80?1:0)+Number(Village.effective(v,'enlist')):0)+Number(Village.effective(v,'welcome'));
  v.gate=max(v.gate,min(a.quota-a.used,v.gate+n))
 }
 if(v.debt||!a.target||!v.gate)return;
 const horizon=max(30,(90-g.day%120+120)%120||120);
 const cash=v.gold-a.reserve-10*max(0,(v.balance[0]?.charges||0)-v.tax*Village.local(v));
 const n=min(v.gate,Village.avail(v),a.target-v.pop,Math.floor(Village.housing(v)/1.1)-v.pop,floor(cash/fee(v)),floor(Village.food(v)/horizon)-Village.need(v)-(v.stock.horse||0));
 if(n>0)Village.act(g,v,{type:'v.hire',n})
}
const specialty={A:'int',B:'gov',C:'farm',D:'farm',E:'craft',F:'gov',G:'craft',H:'trade',I:'trade',J:'trade',K:'trade',L:'trade',M:'lead',N:'war',O:'war',P:'war',Q:'war',R:'war',S:'craft'};
const book=(v,k,i=v.tech[k])=>Register.books[k+(+i+1)];
function research(v,k,i){
 const row=book(v,k,i);if(!row)return {};
 const [,label,,school,pre,work,base]=row;
 return {label,price:ceil(base*(100-5*has(v,'A4')-5*has(v,'A9'))/100),work,school,pre,base}
}
function speed(v,s){
 const k=s.key,p=specialty[k],team=s.hero<0?[]:[s.hero,...s.aides||[]],fast=has(v,'A7');
 const scores=team.map(i=>v.heroes[i]).map(h=>(40+.6*People.val(h.int)+.4*People.val(h[p]))*(1+Core.skill(h,'科研'))).sort((a,b)=>b-a);
 const rate=scores.reduce((n,r,i)=>n+r*(i===0?1:i<3?fast?.65:.5:fast?.4:.25),0);
 return floor(rate*(100+5*has(v,'A1')+10*has(v,'A10')+5*!!v.admin.supplied+15*!!s.copy+40*Village.effective(v,'research_fast'))/100)
}
function practice(g,v){
 const a=v.admin;
 for(const s of Village.projects(v))if(s.hero>=0&&specialty[s.key]){
  for(const i of [s.hero,...s.aides||[]]){
   const h=v.heroes[i];People.gain(h,'int',has(v,'A3')?.625:.5);People.gain(h,specialty[s.key],has(v,'A6')?.625:.5)
  }
  s.copy=has(v,'A8')&&g.players.some(w=>w!==v&&w.admin.share&&w.tech[s.key]>v.tech[s.key])
 }
 for(const e of [v.edict,...v.otherEdicts||[]])if(e&&Village.effective(v,e.key))People.gain(v.heroes[e.hero],({till:'farm',herding:'farm',guard:'farm',reclaim:'farm',craft:'craft',smelt:'craft',craft_bonus:'craft',patrol_guard:'int',research_fast:'int',medicine:'int',battle_ready:'lead',drill_troops:'lead',routes:'trade',free_trade:'trade',invest:'trade',closed_border:'trade'})[e.key]||'gov',1);
 for(const t of v.trade.teams)if(t.hero>=0)People.gain(v.heroes[t.hero],'trade',.5);
 for(const m of Core.armies(v))if(!v.heroes[m.hero].captive&&(m.left!==1||m.back))People.gain(v.heroes[m.hero],'lead',.5);
 for(const [key,r] of entries(a.roles))if(managed(v,key)&&r.work===g.day)People.gain(v.heroes[r.hero],roleStat(key),1);
 a.supplied=false;
 if(a.supply&&has(v,'A2')&&Village.projects(v).some(s=>s.hero>=0)&&v.stock[a.supply]){Industry.take(v,a.supply,1);a.supplied=true}
}
const labels={field:'田務',ranch:'牧場',wood:'林場',mine:'礦場',store:'倉管',build:'營造',food_workshop:'膳作',medical_workshop:'藥坊',sundry_workshop:'百工',textile_workshop:'織造',smelting_workshop:'冶煉',weapon_workshop:'軍械',art_workshop:'工藝'};
function scale(v,key){
 const [n,first,last]=({field:[v.fields.length,20,50],ranch:[v.buildings.ranch,5,15],wood:[v.jobs.wood,2,5],mine:[v.jobs.extract,2,5],store:[v.buildings.store,2,3],build:[v.jobs.builders,2,5]})[key]||[v.shops.filter(w=>Village.recipe(w.key).workshop===key).length,5,10];
 return {n,first,last}
}
function chain(v,k,n,restock,trace){
 const lines={},left={...v.stock},raw={},missing={};let time=0,weighted=0;
 for(const w of v.shops)for(const [key,q] of entries(w.batch?.out||{}))left[key]=(left[key]||0)+q;
 function visit(key,q,depth=0){
  if(depth||restock){
   const used=min(q,left[key]||0);left[key]=(left[key]||0)-used;q-=used
   if(trace&&used)trace[key]=(trace[key]||0)+used;
  }
  if(!q)return;
  const r=Village.recipe(key);
  if(!r||depth>12){missing[key]=(missing[key]||0)+q;return}
  const batches=ceil(q/(r.out[key]||1)),work=batches*r.days;
  time+=work;weighted+=work*loss(v,r.workshop);
  const l=lines[key]??={n:0,role:r.workshop,work:0};l.n+=batches;l.work+=work;
  for(const [part,count] of entries(r.req)){
   if(!Village.recipe(part))raw[part]=(raw[part]||0)+count*batches;
   visit(part,count*batches,depth+1)
  }
 }
 visit(k,n);
 return {lines,missing,raw,time,rate:time?weighted/time:0}
}
function retrofit(v,p){
 const changes=[],assign=[];let wood=0,stone=0,days=0,conflicts=0,staff=0;
 for(const t of p.parts){
  const list=v.shops.map((w,i)=>[w,i]).filter(([w])=>Village.recipe(w.key).workshop===t);
  const lines=entries(p.lines).filter(([k])=>Village.recipe(k).workshop===t);
  let left=list.length,sum=Industry.sum(lines.map(x=>x[1]));
  const counts={};
  for(const [key,count] of lines){const q=round(left*count/sum);counts[key]=q;left-=q;sum-=count}
  if(!sum&&lines.length){
   const spare=list.filter(([w])=>{if(counts[w.key]){counts[w.key]--;return false}return true});
   for(const [key,n] of entries(counts))for(let j=0;j<n;j++){
    const [w,i]=spare.pop();changes.push({key,i});if(w.refit||w.batch||w.restock||w.target)conflicts++;
    if(!w.fresh){const c=Village.remodelPrice(v,w);wood+=c.wood;stone+=c.stone;days=max(c.days,days)}
   }
  }
 }
 if(p.staff||p.materials){
  const swaps=new Map(changes.map(t=>[t.i,t.key])),next={};
  v.shops.forEach((w,i)=>{
   const k=swaps.get(i)||w.key;if(!p.parts.includes(Village.recipe(k).workshop))return;
   const list=p.options?.[k];if(!list?.length)return;
   const j=next[k]||0,parameters=list[j%list.length];next[k]=j+1;
   if(p.staff)staff+=parameters.workers-w.workers;
   assign.push({i,parameters})
  })
 }
 return {changes,wood,stone,days,conflicts,assign,staff}
}
function schedule(v){
 const a=v.admin,c=a.chain;if(!c)return;
 for(const w of v.shops)if(w.authorized&&w.autoRate!==undefined)w.target=Number(!!w.batch);
 const remaining=c.restock?c.n:max(0,c.n-v.shops.filter(w=>w.authorized).reduce((s,w)=>s+(w.batch?.out[c.k]||0),0));
 const plan=chain(v,c.k,remaining,c.restock);c.pending=[];
 for(const [k,t] of entries(plan.lines).reverse()){
  if(!managed(v,t.role)){c.pending.push(labels[t.role]+'未託管');continue}
  const lines=v.shops.filter(w=>w.key===k&&w.authorized&&!w.paused&&!w.refit);
  if(!lines.length){c.pending.push(Data.items[k].name+'缺授權產線');continue}
  let remaining=t.n;
  for(const [i,w] of lines.entries()){
   const n=ceil(remaining/(lines.length-i));remaining-=n;
   w.target=n+Number(!!w.batch);w.restock=false;w.autoRate=plan.rate
  }
 }
}
function distribute(g,v){
 const a=v.admin,I=Industry;if(!managed(v,'store'))return;
 const places=['home','post','camp'],banks=places.map(x=>I.hold(v,x));
 for(const r of a.rules){
  const {k,q,keep,target,weights,tol}=r,stock=banks.map(b=>I.count(b,k,q)),total=I.sum(stock);
  const minimum=keep.slice();
  if(Village.foodKeys.includes(k))minimum[0]=max(minimum[0],min(stock[0],ceil((v.reserve*Village.need(v)-Village.food(v))/(k==='fresh_meat'?2:1))+stock[0]));
  const desired=minimum.slice();let rest=total-I.sum(desired);
  r.moved=0;r.short=max(0,-rest);
  if(rest<0)continue;
  for(let i=0;i<3;i++){const add=max(0,target[i]-desired[i]);desired[i]+=min(add,rest);r.short+=max(0,add-rest);rest-=min(add,rest)}
  let remain=rest;
  for(let i=0;i<3;i++){const n=floor(rest*weights[i]/I.sum(weights));desired[i]+=n;remain-=n}
  desired[weights.findIndex(n=>n>0)]+=remain;
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const n=min(stock[i]-desired[i],desired[j]-stock[j],I.free(v,places[j]));
   if(n<=tol)continue;
   const lots=I.take(banks[i],k,n,q,false,false);
   const delivered=lots.map((count,z)=>count-waste(v,'store/'+k+'/'+z,count,loss(v,'store')));
   I.add(banks[j],k,delivered,'調撥');
   const lost=n-I.sum(delivered);
   Core.movement(banks[i].stock,k,lost-n,'調撥');
   if(lost)Core.movement(banks[i].stock,k,-lost,'倉管耗損')
   stock[i]-=n;stock[j]+=n;r.moved+=n;a.roles.store.work=g.day
  }
 }
}
function planFields(g,v){
 const a=v.admin,p=a.cropping;
 if(!p||!managed(v,'field'))return;
 const day=(g.day-1)%120+1,plots=v.fields.filter(f=>f.auto);
 if(day>90){for(const f of plots)if(!f.days)f.workers=0;return}
 // 僅重排本季未出勤的授權田。保留原有田作的實際進度。
 const empty=plots.filter(f=>!f.days);
 if(!empty.length)return;
 const totals={},names=Village.crops;
 for(const k of names){
  const per=Village.nextYield(g,v,{crop:k,workers:1,days:0,mult:0,bonus:0});
  const fixed=plots.filter(f=>f.days&&f.crop===k);
  totals[k]=p.amount?ceil(max(0,p[k]-fixed.reduce((s,f)=>s+Village.nextYield(g,v,f),0))/max(1,per)):
    max(0,(p[k]/p.sum)*plots.length-fixed.length)
 }
 let left=empty.length,weight=Industry.sum(Object.values(totals));
 const goal=ceil(weight);
 if(p.amount)left=min(left,weight);
 let staff=Village.idle(v)+empty.reduce((s,f)=>s+f.workers,0),i=0;
 for(const k of names){
  const count=weight>0?min(left,round(left*totals[k]/weight)):0;
  weight-=totals[k];left-=count;
  for(let j=0;j<count;j++){
   const f=empty[i++];f.crop=k;f.workers=Number(staff>0);staff-=f.workers
  }
 }
 p.short=max(0,goal-i)+empty.slice(0,i).filter(f=>!f.workers).length;
 for(;i<empty.length;i++)empty[i].workers=0
}
function before(g,v){
 const a=v.admin;recover(g,v);planFields(g,v);
 if(a.chain)schedule(v);
 if(managed(v,'ranch')&&a.breed){
  const {k,n}=a.breed;
  let want=n-(v.stock[k]||0)-v.barn.filter(b=>b.key===k).reduce((s,b)=>s+b.count+2,0);
  while(want>0&&v.barn.length<v.buildings.ranch){
   try{Village.act(g,v,{type:'v.breed',key:k,auto:true});a.roles.ranch.work=g.day;want-=v.barn.at(-1).count}catch(e){a.breed.reason=e.message;break}
  }
 }
 if(managed(v,'build')&&!v.debt&&v.plans.length<5){
  for(const k of ['store','field','house','ranch','shop']){
   const n=(a.rate[k]||0)-v.buildings[k]-v.plans.filter(p=>p.key===k).reduce((s,p)=>s+(p.units||1),0);
   if(n<=0)continue;
   try{Village.act(g,v,{type:'v.build',key:k,n,auto:true});a.roles.build.work=g.day;a.block=''}catch(e){a.block=e.message}
   break
  }
 }
}
function stationLimit(v){return +has(v,'L4')+has(v,'K6')+has(v,'K10')+has(v,'L10')}
function enabled(g,v,id){
 const t=g.towns[id];return t&&!Trade.forbidden(v,id,g,v.home)&&!['block','war'].includes(g.markets[id].mood)&&(t.owner===1||t.owner&&has(v,'L8'))
}
function journal(g,v){
 const a=v.admin,j=v.tech.J;
 for(const id of keys(v.econ.intel))v.econ.intel[id]=v.econ.intel[id].filter(r=>g.day-r.day<(j>=1?60:30));
 for(const [city,h] of entries(a.stations)){
  if(!enabled(g,v,city))continue;
  const m=g.markets[city],I=Industry;
  for(const o of h.orders){
   const {k,q,buy}=o,unit=Trade.gradeQuote(g,v,city,k,buy,-1,q);
   if(!o.n||(buy?unit>o.limit:unit<o.limit))continue;
   const room=(v.tech.L>=9?6000:3000)-I.sum(Object.values(h.stock));
   const n=min(o.n,buy?min(room,Economy.cityLots(m,k)[q-1],floor(h.gold/unit)):min(I.count(h,k,q),Trade.quota(m,k,v),floor(m.money/unit)));
   if(n<=0)continue;
   Economy.cityMove(g,city,h,k,n,q,buy);o.n-=n;if(!buy&&g.state)Fronts.sale(g,v,city,k,n);
   const delta=(buy?-1:1)*n*unit;h.gold+=delta;m.money-=delta;
   Economy.notify(g,v,g.towns[city].name+'貨棧成交 '+Data.items[k].name+' × '+n+'，收支 '+delta+' 文。','quiet')
  }
  h.orders=h.orders.filter(o=>o.n)
 }
 if(!j)return;
 const sources=[];
 if(j>=2)for(const c of v.econ.visitors)if(c.depart===g.day+2)sources.push([c.origin,'來訪商人'+c.id]);
 for(const t of v.trade.teams)if(t.city)sources.push([t.city,'第'+t.id+'商隊']);
 if(j>=3&&g.day%3===0)for(const city of a.lines)sources.push([city,'常駐線'+city]);
 for(const [id,source] of sources){
  const city=g.towns[id];if(!city||Trade.forbidden(v,id,g,v.home))continue;
  const trail=Core.path(v.home,id),m=g.markets[id],delay=max(1,ceil(Core.dist(g,v.home,id)*(j>=5&&city.works?.75:1)));
  const add=note=>{
   const reports=a.news;
   const other=reports.find(r=>r.source!==source&&r.city===id&&g.day-r.day<=3);
   reports.unshift({city:id,source,note,day:g.day,arrive:g.day+delay,mark:j>=7&&other?(other.note===note?'互證':'見聞有異'):'',corridor:j>=9&&other&&other.note.includes('輜重')&&note.includes('輜重')?g.day+delay+2:0});
   reports.length=min(80,reports.length)
  };
  if(['war','block','arms','disaster'].includes(m.mood))add(Economy.marketNames[m.mood]);
  for(const w of g.wars)if(trail.includes(w.from)||trail.includes(w.to)){
   const size=j<6?'':w.men<10?'小隊（不足10）':w.men<50?'軍團（10～49）':'大軍（50以上）';
   add(size+'朝'+g.towns[w.to].name+'行軍'+(j>=8&&w.food?'，輜重過境':''))
  }
  if(j>=4){
   const amount=entries(m.in).reduce((s,[k,n])=>s+(['weapon','firearm'].includes(Data.items[k]?.cat)?n:0),0);
   const last=(a.vol??={})[id];if(last!==undefined&&last!==amount)add('軍需收貨量較前報'+(amount>last?'上升':'下降'));a.vol[id]=amount
  }
 }
}
// 同一份報價供操作頁與送單時使用。整批若有衝突，先列出再停止。
function shopQuote(v,b){
 const {selection:ids,mode,n,k}=b;
 if(!Array.isArray(ids)||!ids.length||ids.length>20||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!v.shops[i]))return {error:'請勾選本頁工坊'};
 if(!['staff','refit','stock','order','pause','resume'].includes(mode))return {error:'工坊操作無效'};
 const refit=mode==='refit',recipe=refit&&(Object.hasOwn(Data.items,k)||Object.hasOwn(Village.slaughter,k))&&Village.recipe(k);
 if(refit&&!recipe)return {error:'請選擇配方'};
 if(['stock','order','staff'].includes(mode)&&(!Number.isSafeInteger(n)||n<(mode==='stock'?1:0)||n>(mode==='staff'?6:1e8)))return {error:mode==='staff'?'每坊可派 0 至 6 人':'請確認批次或補貨目標'};
 let wood=0,stone=0,days=0,labor=0;
 const conflicts=[],notes=[],animals=new Map();
 for(const i of ids){
  const w=v.shops[i],label='第 '+(i+1)+' 坊';
  if(refit&&w.key===k){conflicts.push(label+' 已是此配方');continue}
  if(w.refit&&!['pause','resume'].includes(mode)){conflicts.push(label+' 改裝中');continue}
  if(refit&&(w.target||w.batch||w.restock)){conflicts.push(label+' 尚有工單');continue}
  if(refit&&!w.fresh){const c=Village.remodelPrice(v,w);wood+=c.wood;stone+=c.stone;days=max(days,c.days)}
  if(mode==='staff'){
   labor+=n-w.workers;
   if(!n&&w.workers&&(w.target||w.restock||w.batch))notes.push(label+' 調離全部工匠，生產將中斷')
  }
  if((mode==='stock'||mode==='order')&&w.key.startsWith('butcher_')){
   const key=w.key.slice(8);
   animals.set(key,(animals.get(key)||0)+max(0,n-Number(!!w.batch)))
  }
  const order=w.restock?'補至 '+v.targets?.[w.key]:w.target+' 批';
  notes.push(label+' '+Village.recipe(w.key).label+' · '+w.workers+' 人 · '+order+(w.authorized?' · 已委任':''))
 }
 for(const [key,need] of animals){
  const have=v.stock[key]||0;
  if(mode==='stock'||need&&have-need<2)notes.unshift(Data.items[key].name+' 現有 '+have+' 隻，'+(mode==='stock'?'持續補貨可能用盡種畜':'另需 '+need+' 隻')+'，育種至少留 2 隻。')
 }
 if(refit&&ids.length>1&&!v.admin.roles[recipe.workshop]?.level&&!ids.every(i=>v.shops[i].fresh))conflicts.push('多坊改裝須先升級同類工坊或選擇新建空坊');
 if(labor>Village.idle(v))conflicts.push('缺工匠 '+(labor-Village.idle(v))+' 人');
 if(wood>(v.stock.wood||0)||stone>(v.stock.stone||0))conflicts.push('改裝材料不足');
 if(conflicts.length)return {error:conflicts.join('、')+'，整批未變更'};
 const summary={staff:'每坊配置 '+n+' 人 · 人力增減 '+labor,stock:'同配方共用補貨目標 '+n+' 件，改為手動管理',order:'每坊排 '+n+' 批，改為手動管理，開工批次保留',pause:'暫停並保留進度',resume:'恢復排程',refit:'改裝為 '+(recipe?.label||'')+' · 木 '+wood+' · 石 '+stone+' · 最長 '+days+' 日'};
 return {text:summary[mode]+'\n'+notes.join('\n')}
}
function act(g,v,b){
 const a=v.admin,{op,k,n,i}=b;
 switch(op){
 case 'line':{
  check(has(v,'J3')&&Object.hasOwn(g.towns,k)&&v.econ.intel[k]?.length,'需商業情報三階及已接觸的市場');
  if(a.lines.includes(k))a.lines=a.lines.filter(x=>x!==k);
  else{check(a.lines.length<(v.tech.J>=10?6:v.tech.J>=8?4:2),'常駐線已滿');a.lines.push(k)}
  break
 }
 case 'share':{
  const r=a.news[i];check(has(v,'J10')&&num(i)&&r&&r.arrive<=g.day&&!r.shared,'尚無可分享情報');
  for(const ally of g.players)if(ally!==v)ally.admin.news.unshift({...r,source:'盟村轉報',shared:true});
  r.shared=true;break
 }
 case 'invite':check(has(v,'L5')&&Object.hasOwn(g.towns,k)&&!(a.invited>g.day),'邀請尚在冷卻');a.invite=k;a.invited=g.day+30;break;
 case 'rent':case 'goods':{
  const c=v.trade.teams.find(t=>t.id===i);
  check(c?.modern&&!c.auto&&c.city===k&&!c.orders.length&&enabled(g,v,k),'須由自主商隊停靠開放城鎮並先清空本站貨單');
  if(op==='rent'){
   check(has(v,'L4')&&v.trade.links[k]?.capital&&c.cash>=500&&keys(a.stations).length<stationLimit(v)&&!a.stations[k],'須投資、貨棧名額與500文隨隊現銀');
   c.cash-=500;a.stations[k]={gold:0,stock:{},lots:{},orders:[]};break
  }
  const h=a.stations[k],item=b.item;check(h&&num(n,1)&&num(b.q,0,6),'確認貨棧物資數量');
  if(item==='gold'){
   const z=b.deposit?n:-n;check(h.gold+z>=0&&c.cash-z>=0,'現銀不足');h.gold+=z;c.cash-=z
  }else{
   check(Industry.valid(item)&&!c.locked[item],'物資受保護');
   if(b.deposit){check(Industry.sum(Object.values(h.stock))+n<=(v.tech.L>=9?6000:3000),'貨棧已滿');Industry.move(c,h,item,n,b.q)}
   else{check(Trade.freight(c)+n*Trade.weight(item)<=c.cap,'運力不足');Industry.move(h,c,item,n,b.q)}
  }break
 }
 case 'localOrder':{
  const h=a.stations[k];check(Object.hasOwn(a.stations,k)&&has(v,'L6')&&enabled(g,v,k),'無可用貨棧');
  if(i!=null){check(num(i)&&h.orders[i],'掛單不存在');h.orders.splice(i,1);break}
  check(Industry.valid(b.item)&&num(b.q,1,6)&&num(n,1)&&num(b.limit,1)&&h.orders.length<(v.tech.L>=10?8:4),'確認掛單欄位、品質與單價');
  h.orders.push({k:b.item,n,q:b.q,limit:b.limit,buy:!!b.buy});break
 }
 case 'ox':a.cows=!a.cows;break;
 case 'config':
  check(num(n)&&num(b.reserve)&&b.backup?.length===2&&b.backup.every(t=>['stone','wood','builders','extract'].includes(t)),'請確認安置與替補');
  a.target=n;a.reserve=b.reserve;a.backup=b.backup;break;
 case 'cropping':{
  const crops=Village.crops;check(crops.every(k=>num(b[k])),'作物排程請填非負整數');
  const sum=Industry.sum(crops.map(k=>b[k]));
  a.cropping=sum?{sum,amount:!!b.amount,...Object.fromEntries(crops.map(k=>[k,b[k]]))}:null;
  break
 }
 case 'resourceGoal':{
  check(['wood','stone','clay',v.econ.extract].includes(k)&&num(n),'請選擇採集項目與目標');
  (a.goals??={})[k]=n;break
 }
 case 'mine':check([1,1.5,2,2.5,3].includes(n)&&typeof b.by==='boolean','請確認採集設定');a.ratio=n;a.by=b.by;break;
 case 'supply':check(['','books','stationery'].includes(k),'耗材有誤');a.supply=k;a.share=!!b.share;break;
 case 'experiment':{
  const s=Village.projects(v).find(s=>s.key===k);
  check(s&&specialty[k]&&has(v,'A5')&&!s.sample&&Industry.valid(b.item),'課題或物資不符');
  const q=ceil(research(v,k).base*.05/Data.items[b.item].basePrice);
  Industry.take(v,b.item,q);s.sample=true;s.left=max(1,s.left-floor(s.work*.08));break
 }
 case 'cancel':{
  const p=v.plans[i];check(num(i)&&p&&p.cost&&(b.recordId==null||b.recordId===p.recordId),'工程已變更或無法撤回，請重新確認');
  const count=(p.units||1)-Number(p.left<p.work);
  check(count>0,'本單位已投入');
  check(Village.free(v)>=count*Industry.sum(Object.values(p.cost)),'須預留退料空間');
  for(const [key,list] of entries(p.lots))Industry.add(v,key,list);
  v.gold+=p.fee*count;
  if(p.left===p.work)v.plans.splice(i,1);else{p.units=1;p.lots={}}
  break
 }
 case 'role':{
  check(Object.hasOwn(labels,k),'請選產業');
  const r=a.roles[k]??={level:0,hero:-1},{n:size,first,last}=scale(v,k);
  if(i===-2){
   const t=r.level+1;check(t<=2&&size>=(t===1?first:last)&&v.gold>=t*500&&v.stock.wood>=50*t&&v.stock.stone>=25*t,'未達規模或建材、經費不足');
   v.gold-=t*500;Industry.take(v,'wood',50*t);Industry.take(v,'stone',25*t);r.level=t
  }else{
   check(i===-1||r.level===2&&num(i)&&!Village.busy(v,i),'需完成託管升級並選空閒將領');r.hero=i
  }break
 }
 case 'rule':{
  check(Industry.valid(k)&&num(b.q,0,6)&&num(b.tol)&&[b.keep,b.target,b.weights].every(l=>Array.isArray(l)&&l.length===3&&l.every(n=>num(n)))&&Industry.sum(b.weights)>0,'請檢查庫房配置');
  check(!a.rules.some(r=>r.k===k&&(!r.q||!b.q||r.q===b.q))&&!v.econ.rules.some(r=>r.k===k&&(!r.q||!b.q||r.q===b.q)),'此商品已有重疊的調撥規則');
  a.rules.push({k,q:b.q,tol:b.tol,keep:b.keep,target:b.target,weights:b.weights});break
 }
 case 'remove':check(num(i)&&a.rules[i],'規則已移除');a.rules.splice(i,1);break;
 case 'plan':check(['house','field','store','shop','ranch'].includes(k)&&num(n,0,200000),'工程目標無效');a.rate[k]=n;break;
 case 'breed':check(Object.hasOwn(Village.feeds,k)&&num(n),'畜種無效');a.breed={k,n};break;
 case 'shopBatch':{
  const quote=shopQuote(v,b);check(!quote.error,quote.error);
  for(const index of b.selection){
   const w=v.shops[index];
   if(b.mode==='staff')w.workers=n;
   else if(b.mode==='refit')Village.act(g,v,{type:'v.product',key:k,i:index});
   else if(b.mode==='order'||b.mode==='stock')Village.act(g,v,{type:b.mode==='stock'?'v.restock':'v.order',i:index,n});
   else Village.act(g,v,{type:'v.pauseShop',i:index,paused:b.mode==='pause'})
  }
  check(Village.idle(v)>=0,'可派工匠不足');
  return '已更新 '+b.selection.length+' 座工坊'
 }
 case 'workshops':{
  check(num(i)&&num(n,1)&&i+n<=v.shops.length&&num(b.work,0,6)&&Village.recipe(k)&&typeof k==='string'&&Object.hasOwn(Data.items,k),'請確認工坊範圍與配方');
  const role=Village.recipe(k).workshop;
  check(n===1||a.roles[role]?.level||v.shops.slice(i,i+n).every(w=>w.fresh),'須先升級同類工坊或選擇新建空坊');
  for(let j=i;j<i+n;j++){
   const w=v.shops[j];
   if(k!==w.key){check(!w.target&&!w.restock&&!w.batch&&!w.refit,'既有工單未結');Village.act(g,v,{type:'v.product',key:k,i:j})}
   w.workers=b.work;w.authorized=!!b.auto;w.high=!!b.high
  }
  check(Village.idle(v)>=0,'可派工匠不足');break
 }
 case 'allow':{
  const w=v.shops[i];check(num(i)&&w,'工坊無效');w.authorized=!w.authorized;if(!w.authorized){w.autoRate=0;w.target=Number(!!w.batch)}break
 }
 case 'chain':{
  check(Industry.valid(k)&&Village.recipe(k)&&num(n),'請確認產品與數量');
  for(const w of v.shops)if(w.authorized){w.autoRate=0;w.target=Number(!!w.batch)}
  a.chain=n?{k,n,restock:!!b.restock}:null;schedule(v);break
 }
 case 'rotation':{
  const {scope,first,last}=b;
  check(Village.crops.includes(k)&&(['range','idle','absent'].includes(scope)||Village.crops.includes(scope)),'作物或範圍錯誤');
  if(scope==='range')check(num(first,1,v.fields.length)&&num(last,first,v.fields.length),'請確認起訖田號');
  const rows=v.fields.filter((f,j)=>scope==='range'?j+1>=first&&j+1<=last:scope==='absent'?(g.day-1)%120<90&&f.days<(g.day-1)%120:scope==='idle'?!f.workers:f.crop===scope);
  check(rows.length,'沒有符合的田畝');
  for(const f of rows){if(f.days)f.next=k;else f.crop=k;f.auto=false}
  break
 }
 case 'farm':{
  check(Village.crops.includes(k)&&num(n,1,v.fields.length)&&num(i,0,v.fields.length-n)&&num(b.work,0,1),'請確認田地編號、面積及人力');
  for(const f of v.fields.slice(i,i+n)){if(f.days)f.next=k;else f.crop=k;f.workers=b.work;f.auto=!!b.auto}
  check(Village.idle(v)>=0,'閒人不足');break
 }
 case 'page':check(['field','shop','barn'].includes(k)&&num(n),'頁數有誤');a[k+'Page']=n;break;
 case 'save':{
  check(a.presets.length<32&&typeof b.title==='string'&&b.title.trim()&&b.title.length<=24&&b.parts.length&&b.parts.every(t=>Object.hasOwn(labels,t)),'請命名並選擇產業，至多32份');
  const lines={};for(const w of v.shops)if(b.parts.includes(Village.recipe(w.key).workshop))lines[w.key]=(lines[w.key]||0)+1;
  const options={};
  if(b.staff||b.materials)for(const w of v.shops)if(Object.hasOwn(lines,w.key)){
   (options[w.key]??=[]).push({workers:w.workers,high:!!w.high,minQ:w.minQ||1,maxQ:w.maxQ||6})
  }
  a.presets.push({title:b.title,lines,parts:b.parts,staff:!!b.staff,materials:!!b.materials,options,settings:b.settings?structuredClone({fields:v.fields.map(f=>f.next||f.crop),cropping:a.cropping,breed:a.breed,rules:a.rules,targets:v.targets}):null});break
 }
 case 'copy':check(num(i)&&a.presets[i]&&a.presets.length<32,'配置無效或已滿');a.presets.push({...structuredClone(a.presets[i]),title:a.presets[i].title.slice(0,21)+' 副本'});break;
 case 'drop':check(num(i)&&a.presets[i],'配置無效');a.presets.splice(i,1);break;
 case 'apply':{
  const saved=a.presets[i];check(num(i)&&saved,'配置無效');
  const parts=b.parts??saved.parts;
  check(Array.isArray(parts)&&parts.length&&new Set(parts).size===parts.length&&parts.every(t=>saved.parts.includes(t)),'請選擇已保存的產業');
  const p={...saved,parts};
  const quote=retrofit(v,p);
  check(!quote.conflicts,'有工單衝突，請先結單');
  check(quote.staff<=Village.idle(v),'調派人手不足');
  for(const task of quote.changes)Village.act(g,v,{type:'v.product',...task});
  for(const {i,parameters:o} of quote.assign){
   const w=v.shops[i];if(p.staff)w.workers=o.workers;
   if(p.materials)Object.assign(w,{high:o.high,minQ:o.minQ,maxQ:o.maxQ})
  }
  if(p.settings){
   if(p.parts.includes('field'))a.cropping=structuredClone(p.settings.cropping);
   if(p.parts.includes('field'))v.fields.forEach((f,j)=>{const x=p.settings.fields[j%p.settings.fields.length];if(x)f[f.days?'next':'crop']=x});
   if(p.parts.includes('store')){
    check(!p.settings.rules.some(x=>v.econ.rules.some(r=>r.k===x.k&&(!x.q||!r.q||x.q===r.q))),'倉庫已有調撥設定衝突');a.rules=structuredClone(p.settings.rules)
   }
   if(p.parts.includes('ranch'))a.breed=structuredClone(p.settings.breed);
   for(const [key,n] of entries(p.settings.targets))if(p.parts.includes(Village.recipe(key)?.workshop))v.targets[key]=n
  }break
 }
 default:check(false,'未知村務')
 }
 return '已更新村務安排'
}
globalThis.Estate={shopQuote,names,ratios,types,seasonOpen,has,init,labels,managed,loss,waste,roleStat,scale,specialty,sites,fixed,spec,connect,available,mine,quota,fee,arrivals,research,journal,enabled,stationLimit,speed,practice,retrofit,chain,distribute,before,act};
})();
