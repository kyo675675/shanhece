/* 常設商路與自主商隊共用貨艙、封存補給、逐日移動、交割及返村程序。 */
(()=>{
'use strict';
const I=Industry,E=Economy,{min,max,ceil,floor,round}=Math,{entries,keys,values}=Object;
const {valid,integer,hold,move,put,take,count,base}=I;
const check=(p,m)=>Core.check(p,m),label=k=>Data.items[k].name;
const place=(g,v,id)=>typeof id==='string'&&(Object.hasOwn(g.towns,id)||(E.isVillage(g,id)&&id!=='P'+v.id));
const cashValue=c=>I.sum(entries(c.cargo).map(([k])=>I.sum(I.distribution(c,k).map((n,j)=>round(n*base(k,j+1))))));
const provisions=c=>cashValue({cargo:c.meals,lots:c.mealLots})+cashValue({cargo:c.forage,lots:c.feedLots})+(c.leftover?round(base('fresh_meat')/2):0);
function checked(g,v,p){
 check(p&&typeof p==='object'&&[true,false].includes(p.auto)&&['home','post'].includes(p.place),'請選擇商隊模式和庫房');
 check(typeof p.title==='string'&&/^[\p{L}\p{N} ·_-]{1,16}$/u.test(p.title),'隊名限十六字，請使用文字及數字');
 check(integer(p.porters,1,5000)&&integer(p.ox,0,15000)&&integer(p.horse,0,5000)&&integer(p.guard,0,3)&&integer(p.hero,-1,v.heroes.length-1),'商隊人員或牲畜編制不符');
 check(integer(p.trips,0,99)&&integer(p.stopLoss,0,9)&&integer(p.cash,0,1e7)&&integer(p.keep,0,p.cash)&&integer(p.days,0,90),'請檢查趟數、旅資、停損與保留金');
 check(Array.isArray(p.load)&&p.load.length<=32&&p.load.every(x=>x&&valid(x.k)&&integer(x.q,0,6)&&integer(x.n,1,99999)),'裝載清冊有誤');
 check(Array.isArray(p.route)&&p.route.length&&p.route.length<=12+2*(v.tech.K>=5)+2*(v.tech.K>=9),'超過可用站數');
 let last;
 for(const s of p.route){
  check(s&&place(g,v,s.to)&&s.to!==last&&integer(s.invest,0,3)&&!(s.invest&&E.isVillage(g,s.to)),'站點重複或投資設定不符');last=s.to;
  const seen=new Set();
  check(Array.isArray(s.list)&&s.list.length<=20,'每站最多二十項貨品');
  for(const l of s.list){
   check(l&&valid(l.k)&&!seen.has(l.k)&&integer(l.q,0,6)&&integer(l.n,1,99999)&&integer(l.pct,1,500)&&typeof l.buy==='boolean','同站同品請合併為一列，並檢查限價');
   seen.add(l.k)
  }
 }
 return structuredClone(p)
}
function preview(g,v,draft,passenger=-1){
 const p=checked(g,v,draft),{porters,guard,hero,ox,horse}=p;
 check(!Village.effective(v,'closed_border'),'閉關抑商期間不派遣');
 check(Trade.leaderOK(v,hero),'將領已離村或任職中');
 check(v.trade.teams.length<2+v.buildings.post+(v.tech.K>=3)+(v.tech.K>=9),'商隊數量已滿');
 const staff=porters+guard,people=staff+Number(hero>=0)+Number(passenger>=0),hire=max(0,staff-Village.idle(v));
 check(hire<=Village.avail(v),'還缺 '+Math.max(0,hire-Village.avail(v))+' 人，請核對安置額度、空床、民心與安置費或調出人手');
 const b=hold(v,p.place),store={stock:{...b.stock},lots:structuredClone(b.lots||{})};
 const c={manual:true,modern:true,seat:v.id,title:p.title,p:{...p,to:p.route[0].to,trips:p.trips},guard,hero,people,tech:v.tech.trade,deterrence:Core.skill(v.heroes[hero],'威壓'),
  cash:p.cash,cargo:{},lots:{},cap:Trade.porterLoad(v,hero,porters,ox,horse),food:0,feed:0,meals:{},forage:{},roadFund:0,endurance:0,locked:{},orders:[],robbed:0,bought:0,sold:0,city:null,homeward:false,outbound:true,i:0,
  cartTech:v.tech.I,auto:p.auto,phase:0,born:g.day,buyCost:0,sales:0,invested:0,history:[]};
 for(const {k,q,n} of p.load)move(store,c,k,n,q);
 c.openValue=cashValue(c);
 c.ownOx=min(ox,count(store,'cattle'));c.ownHorse=min(horse,count(store,'horse'));
 c.tackle={stock:{},lots:{}};
 for(const [k,n] of [['cattle',c.ownOx],['horse',c.ownHorse]])if(n)move(store,c.tackle,k,n);
 const cart=p.cart??1;
 check([1,2,3].includes(cart),'車型有誤');
 if(cart>1){
  check(ox>0&&c.ownOx===ox&&ox%cart===0&&porters>=ox/cart,'重車需自備足額役牛，每車一名挑夫');
  c.cap=Trade.porterLoad(v,hero,porters-ox/cart,0,horse)+ox*300
 }
 c.wage=Trade.dailyCost(v,porters,guard,ox-c.ownOx,horse-c.ownHorse)+ceil(ox/cart*((cart===1?4:cart===2?6.4:9.6)*(v.tech.I>=6?.9:1)+3*(cart-1)));
 c.pace=Trade.speed(v,hero)*(horse>=people?1.15:1);
 const stops=[v.home,...(p.auto?p.route:[p.route[0]]).map(s=>s.to),v.home];
 let days=0;
 const legs=stops.slice(1).map((to,i)=>{
  check(!Trade.forbidden(v,to,g,stops[i]),'目的地正在交戰');
  if(cart===3)check(road(g,stops[i],to)&&road(g,to,v.home),'三牛重車須走幹道，含回程');
  const n=Trade.travelDays(g,c,stops[i],to);days+=n;return {from:stops[i],to,days:n}
 });
 // 裝卸累計節省滿一日才兌現，交割仍在獨立回合內處理。
 const wait=p.auto?p.route.length:max(1,p.days);
 const credit=(v.admin?.handling||0)+(v.tech.K>=8?30:v.tech.K>=4?15:0)*(p.auto?p.route.length:1)+(v.tech.F>=5&&stops.every(id=>g.towns[E.anchor(g,id)]?.owner===1)?50:0);
 const saved=min(floor(credit/100),legs[0].days-1);
 c.handling=credit%100;days-=saved;legs[0].days-=saved;
 c.left=legs[0].days;c.legs=[legs[0]];
 Trade.earmark(c,store.stock,days+wait,{},store);
 c.startFood=provisions(c);
 const load=Trade.freight(c);
 check(load<=c.cap,'運力少 '+(load-c.cap)+'，請加派牛馬或減少貨物');
 c.out=c.cash+c.roadFund;
 check(b.gold>=c.out+(b===v?hire*Estate.fee(v):0)&&v.gold>=hire*Estate.fee(v),'派出庫需 '+c.out+' 文，安置另需村庫 '+hire*Estate.fee(v)+' 文');
 return {p,c,store,hire,staff,legs,days,load}
}
function start(g,v,draft,fleet=null,repeat=false,passenger=-1){
 const {p,c,store,hire,staff}=preview(g,v,draft,passenger);
 check(!repeat||!hire,'續行缺少原班人手');
 check(!fleet||!v.trade.teams.some(x=>x.fleet===fleet.id),'此商隊仍在外');
 const b=hold(v,p.place);b.stock=store.stock;b.lots=store.lots;b.gold-=c.out;
 if(hire)Village.act(g,v,{type:'v.hire',n:hire});
 v.admin.handling=c.handling;c.id=++g.caravanId;if(repeat)c.born++;v.traders+=staff;
 if(fleet){c.fleet=fleet.id;fleet.status='在途';if(!repeat)fleet.losses=0}
 v.trade.teams.push(c);
 E.notify(g,v,c.title+'啟程，首站'+E.name(g,c.p.to)+'，已封存 '+c.endurance+' 日補給。');
 return '商隊已啟程'
}
function save(g,v,p,id){
 const e=v.econ;
 let f=id?e.fleet.find(x=>x.id===id):null;
 check(!id||f,'找不到此編制');
 if(!f){
  check(e.fleet.length<16,'最多儲存十六份常設編制');
  f={id:++e.seq,net:0,trips:0,losses:0};e.fleet.push(f)
 }
 check(!v.trade.teams.some(c=>c.fleet===f.id),'返村後才可更換該編制');
 f.plan=checked(g,v,p);f.status='待命';return f
}
function invest(g,v,c,n){
 const t=g.towns[c.city],m=g.markets[c.city],link=v.trade.links[c.city];
 check(!Trade.forbidden(v,c.city,g)&&t&&m&&link&&integer(n,1,3)&&m.capital+n<=12&&c.cash>=n*500,'投資額度或現銀不足');
 const step=c.history.at(-1);if(step)step.invest=min(3,step.invest+n);
 m.capital+=n;m.development+=n*(1+(Village.effective(v,'invest')?.25:0)+(v.tech.trade>=7?.15:0)+(v.tech.L>=7?.2:v.tech.L>=2?.1:0));
 link.influence=(link.influence??link.capital)+n*((Village.effective(v,'routes')?1.25:1)+(v.tech.L>=9?.2:v.tech.L>=3?.1:0));
 c.cash-=500*n;c.invested+=500*n;link.capital+=n;Council.credit(t,v,n*500);
 E.notify(g,v,c.title+'在'+t.name+'投資 '+n*500+' 文。','good')
}
function act(g,v,a){
 const fleet=v.econ.fleet.find(x=>x.id===a.id);
 switch(a.type){
 case 't.savePlan':save(g,v,a.plan,a.id);return '已儲存編制和各站貨單';
 case 't.launch':{
  const f=a.id?(fleet&&a.plan?save(g,v,a.plan,a.id):fleet):a.plan?.auto?save(g,v,a.plan):null;
  check(!a.id||f,'找不到此編制');
  return start(g,v,f?f.plan:a.plan,f)
 }
 case 't.deletePlan':check(fleet&&!v.trade.teams.some(x=>x.fleet===a.id),'商隊仍在外或已解編');v.econ.fleet.splice(v.econ.fleet.indexOf(fleet),1);return '已解散常設編制'
 }
 const c=v.trade.teams.find(x=>x.id===a.id&&x.modern);check(c,'商隊已結束行程');
 switch(a.type){
 case 't.pauseRoute':check(c.auto&&!c.homeward,'已接手或返村途中');c.takeover=true;c.p.trips=1;
  if(c.city){c.auto=false;return '已接手本站交易'}return '將於下一站交回指揮';
 case 't.endLoop':c.p.trips=1;return '本趟返村後停止';
 case 't.turnBack':check(c.auto&&!c.homeward,'請於停靠時選擇返村');c.turnBack=true;c.p.trips=1;
  if(c.city){Trade.travel(g,v,c,v.home,true);return '已折返'}return '抵達下一站後原貨返村';
 case 't.invest':check(c.city&&!c.auto&&!c.orders.length,'請先停靠並完成交割');invest(g,v,c,a.n);return '投資完成';
 case 't.remember':{
  check(c.history.length,'請先抵達一座城鎮');
  const p={...c.p,auto:true,route:c.history.slice(-(12+2*(v.tech.K>=5)+2*(v.tech.K>=9))),trips:1};
  delete p.to;save(g,v,p);return '已存為常設商路，可在返村後調整貨單'
 }
 default:throw Error('商務指令無效')
 }
}
function road(g,from,to){
 const path=Core.path(E.anchor(g,from),E.anchor(g,to));
 return path.length>0&&path.every((id,i)=>!i||Core.dist(g,path[i-1],id)<=5||g.towns[id].works||g.towns[path[i-1]].works)
}
function bargain(g,v,c,k,q,buy,n){
 const p=Trade.gradeQuote(g,v,c.city,k,buy,c.hero,q),h=v.tech.H;
 if(c.auto||!h)return p;
 const bonus=Number(h>=10)+Number(n*Trade.weight(k)*2>=c.cap&&h>=(buy?5:9))+(buy?1:Number(h>=4)+Number(q>=4&&h>=3));
 return buy?ceil(p*(1-min(2,bonus)/100)):min(max(1,floor(p*(1+bonus/100))),max(1,ceil(Trade.gradeQuote(g,v,c.city,k,true,c.hero,q)*.98)-1))
}
function purchaseRoom(g,v,c,k,q){
 const m=g.markets[c.city],link=v.trade.links[c.city];
 const quota=E.cityLots(m,k)[q-1];
 if(!v.tech.H||!link)return quota;
 // 只解鎖城鎮的季初備貨，不可重複釋出，也不改變其他商人的實體庫存。
 return quota+extraRoom(g,v,c,k,q)
}
function extraRoom(g,v,c,k,q){
 if(q!==2||v.tech.H<2)return 0;
 const m=g.markets[c.city],season=floor((g.day-1)/30),link=v.trade.links[c.city];
 const repeat=v.tech.H>=8&&link?.days?.filter(d=>floor((d-1)/30)===season-1).length>=3;
 return max(0,floor((m.domestic?.[k]||0)*(repeat?1:.5))-(m.released?.[k]||0))
}
function quote(g,v,c,k,q,buy){
 const host=E.isVillage(g,c.city);
 if(host){
  const orders=E.book(host,k,q,buy);
  const o=orders.find(x=>E.wanted(host,x,q)&&!Village.effective(host,'closed_border'));
  if(!o)return {unit:0,room:0};
  return {unit:o.any?max(1,round(base(k,q))):E.limit(k,q,!buy,o.pct),room:E.wanted(host,o,q)}
 }
 const m=g.markets[c.city],unit=bargain(g,v,c,k,q,buy,0);
 return {unit,room:buy?purchaseRoom(g,v,c,k,q):min(demand(g,m,k,v,c,q),floor(m.money/unit))}
}
function addOrder(g,v,c,a){
 const {key:k,n,buy,q,limit}=a;
 check(!c.auto&&valid(k)&&integer(q,1,6)&&integer(n,1,99999)&&typeof buy==='boolean'&&!c.orders.some(x=>x.k===k&&x.q===q),'貨單重複或數量無效');
 const x=quote(g,v,c,k,q,buy);
 check(x.unit===limit&&x.room>=n&&x.unit,'數量不足或牌價已變動');
 if(buy){
  const buys=c.orders.filter(o=>o.buy);
  check(c.cash>=n*limit+I.sum(buys.map(o=>o.n*o.limit)),'隨隊現銀不足，請先完成售貨');
  check(Trade.freight(c)+I.sum(buys.map(o=>o.n*Trade.weight(o.k)))+n*Trade.weight(k)<=c.cap,'貨艙空間不足')
 }else check(!c.locked[k]&&count(c,k,q)>=n,'存量不足或已保貨');
 c.orders.push({k,q,n,buy,limit});return '已列入本站貨單'
}
function helpPlan(g,v,to,k,n,q=0,grain=false,custom={}){
 check(integer(n,1,99999)&&integer(q,0,6)&&(k==='gold'||valid(k)),'物資數量無效');
 const load=[];
 if(grain){
  let left=n;
  for(const key of Village.foodKeys){
   const w=key==='fresh_meat'?2:1,z=min(floor(left/w),v.stock[key]||0);
   if(z)load.push({k:key,q:0,n:z});left-=z*w
  }
  check(!left,'整份口糧不足')
 }else if(k!=='gold')load.push({k,q,n});
 const weight=load.reduce((s,r)=>s+Trade.weight(r.k)*r.n,0);
 const hero=custom.hero??v.heroes.findIndex((h,i)=>!Village.busy(v,i));
 check(hero>=0,'請空出一名領隊');
 const plan={auto:true,title:grain?'城糧補給':'盟村援助',place:'home',hero,guard:custom.guard??1,porters:custom.porters??1,ox:custom.ox??max(1,ceil(weight/250)),horse:custom.horse??0,cart:custom.cart??1,cash:k==='gold'?n:0,days:1,keep:0,stopLoss:0,trips:1,load,route:[{to,list:[],invest:0}]};
 check(plan.guard>0,'援助需護衛');
 return plan
}
function help(g,v,to,k,n,q=0,grain=false,custom={}){
 const plan=helpPlan(g,v,to,k,n,q,grain,custom);
 start(g,v,plan);const c=v.trade.teams.at(-1);c.aid={grain,k,n};return '商隊已出發，抵達後按實到量交付，原隊返村'
}
function transfer(g,v,to,i){
 const dest=g.players[to],hero=v.heroes.findIndex((h,j)=>j!==i&&!Village.busy(v,j));
 check(Number.isInteger(to)&&dest&&dest!==v&&dest.receiveHero&&dest.pop<Village.housing(dest),'接收村須開放調任且有空床');
 check(hero>=0&&!Village.busy(v,i),'須另有一位閒將領隊');
 const plan={auto:true,title:'護送調任',place:'home',hero,guard:1,porters:1,ox:1,horse:0,cart:1,cash:0,days:1,keep:0,stopLoss:0,trips:1,load:[],route:[{to:'P'+to,list:[],invest:0}]};
 start(g,v,plan,null,false,i);
 const c=v.trade.teams.at(-1);c.passenger=i;c.aid={transfer:true};
 return '護送商隊啟程，抵村時確認床位與接收意願'
}
function deliver(g,v,c){
 const h=E.isVillage(g,c.city),t=g.towns[c.city];let n=0;
 if(c.aid.contract){
  Council.receive(g,v,c);delete c.aid;Trade.travel(g,v,c,v.home,true);return
 }
 if(c.aid.transfer){
  if(h&&h.receiveHero&&h.pop<Village.housing(h)&&!c.turnBack){
   const officer=People.remove(v,c.passenger);
   delete c.passenger;c.people--;v.pop--;h.pop++;h.heroes.push(officer);People.record(g,h,officer,true);
   Core.log(g,h,officer.name+' 從'+v.name+'抵村就任。','event');
   Core.log(g,v,officer.name+' 已調任'+h.name+'。','event')
  }else Core.log(g,v,'調任未完成，將領隨原隊返村。','event');
  delete c.aid;Trade.travel(g,v,c,v.home,true);return
 }
 if(h){
  n=c.cash;h.gold+=n;c.cash=0;
  for(const [k,x] of entries(c.cargo)){const q=min(x,I.free(h,'home'));move(c,h,k,q);n+=q;if(q){const value=q*Data.items[k].basePrice;v.aidNet=(v.aidNet||0)+value;h.aidNet=(h.aidNet||0)-value}}
  if(c.aid.request)League.delivered(g,v,c.aid.request,n);else if(n){League.stat(g,v,'help',1);League.log(g,v.name+'支援'+h.name+' · '+n)}
  Core.log(g,h,v.name+'商隊送抵 '+n+(c.aid.k==='gold'?' 文':' 件'),'event')
 }else if(t?.owner===1){
  for(const [k,x] of entries(c.cargo)){n+=x*(k==='fresh_meat'?2:1);take(c,k,x)}
  t.grain+=n;const points=Core.earn(g,v,'grain',n);
  Council.record(g,v,'軍糧',c.id,t.name+' 實交 '+n+' 份，軍功 +'+points)
 }
 E.notify(g,v,c.title+'實交 '+n+'，未交貨物隨隊返村。','event');
 delete c.aid;Trade.travel(g,v,c,v.home,true)
}
function arrived(g,v,c){
 if(Trade.forbidden(v,c.city,g)||c.turnBack){
  c.turnBack=true;c.orders=[];c.p.trips=1;
  if(c.aid?.contract)Council.receive(g,v,c);
  delete c.aid;Trade.travel(g,v,c,v.home,true);E.notify(g,v,'前路封關或已召回，原貨返村。','event');return
 }
 if(c.aid)return deliver(g,v,c);
 const host=E.isVillage(g,c.city);
 c.history.push({to:c.city,invest:0,list:[]});if(c.history.length>12+2*(v.tech.K>=5)+2*(v.tech.K>=9))c.history.shift();
 if(!host){
  const link=v.trade.links[c.city]??={capital:0,gross:0,visits:0};
  link.day=g.day;link.visits++;E.record(g,v,c.city)
 }
 if(c.turnBack){c.orders=[];Trade.travel(g,v,c,v.home,true);return}
 if(c.takeover||Trade.forbidden(v,c.city,g)||host&&Village.effective(host,'closed_border')){c.auto=false;c.p.trips=1}
 if(!c.auto)E.notify(g,v,c.title+'抵達'+E.name(g,c.city)+'，可買賣、改道或返村。','event')
}
function booked(g,v,c,k,q,buy,n,amount){
 if(buy){c.bought+=n;c.buyCost+=amount}else{c.sold+=n;c.sales+=amount}
 const link=v.trade.links[c.city];if(link){const days=link.days??=[];if(!days.includes(g.day))days.push(g.day);link.days=days.filter(d=>g.day-d<=60)}
 const h=c.history.at(-1);
 const pct=min(500,max(1,(buy?ceil:floor)(amount*100/n/base(k,q))));
 if(h){
  const x=h.list.find(r=>r.k===k);
  if(x&&x.buy===buy){x.n=min(99999,x.n+n);x.pct=buy?max(x.pct,pct):min(x.pct,pct);if(x.q!==q)x.q=0}
  else if(!x&&h.list.length<20)h.list.push({k,q,buy,n,pct})
 }
 E.notify(g,v,c.title+' · '+E.name(g,c.city)+(buy?'買入':'出售')+I.names[q]+label(k)+' × '+n+'，共 '+amount+' 文。','quiet')
}

// 先出售，再依玩家在貨單上的順序採買。同日同品同階按村分攤，再按隊號交貨。
function demand(g,m,k,v,c,q){
 const h=v.tech.H,season=floor((g.day-1)/30),repeat=h>=8&&v.trade.links[c.city]?.days?.filter(d=>floor((d-1)/30)===season-1).length>=3;
 const extra=(!c.auto&&h>=6&&m.high.includes(k)?.15:0)+(q>=4&&h>=7?.1:0)+(repeat?.1:0);
 const used=m.in[k]||0,quota=Trade.quota({...m,in:{}},k,v);
 return max(0,quota+floor(quota*extra)-used)
}
function clear(g,stops){
 for(const [v,c] of stops)if(c.auto){
  const s=c.p.route[c.phase];c.orders=s.list.map(l=>({...l,left:l.n}));
  const m=g.markets[c.city];
  if(m&&!Trade.forbidden(v,c.city,g)&&s.invest&&m.capital+s.invest<=12&&c.cash>=s.invest*500+c.p.keep)invest(g,v,c,s.invest)
 }
 const receipts=new Map();
 for(const [,c] of stops)for(const o of c.orders)receipts.set(o,{k:o.k,q:o.q,buy:o.buy,wanted:o.n,filled:0,cash:0,why:[]});
 function issue(o,text){const row=receipts.get(o);if(!row.why.includes(text))row.why.push(text)}
 function fill(o,n,amount){const r=receipts.get(o);r.filled+=n;r.cash+=amount}
 // 同日同站鎖定各品質牌價。首列交割後才調價會讓同張貨單的第二列被自己擠出限價。
 const quoted={...g,markets:{}};
 for(const [,c] of stops){
  const m=g.markets[c.city];
  if(m&&!quoted.markets[c.city])quoted.markets[c.city]={...m,in:{...m.in},out:{...m.out}};
 }
 for(const buy of [false,true]){
  const groups=new Map();
  for(const [v,c] of stops){
   const city=c.city,host=E.isVillage(g,city),m=g.markets[city];
   if(Trade.forbidden(v,city,g)){for(const o of c.orders)issue(o,'商路受限');continue}
   const keep=c.auto?c.p.keep:0;
   let budget=max(0,c.cash-keep),space=c.cap-Trade.freight(c);
   // 按自己的貨單次序預分配現銀與載量。不同村的同品同階仍一起競買。
   for(const o of c.orders){
    if(o.buy!==buy)continue;
    if(!buy&&c.locked[o.k]){issue(o,'保留貨物');continue}
    const {k}=o;
    let left=c.auto?o.left:o.n;
    for(let q=o.q||1;q<=(o.q||6)&&left;q++){
     const limit=c.auto?E.limit(k,q,buy,o.pct):o.limit;
     const amount=buy?floor(space/Trade.weight(k)):count(c,k,q);
     if(amount<left)issue(o,buy?'剩餘載重不足':'該品質貨物不足');
     if(amount<=0)continue;
     if(host){
      const cash=c.cash;if(buy)c.cash=budget;
      const n=E.match(g,host,c,k,q,buy,min(left,amount),limit);
      if(buy)c.cash+=cash-budget;
      if(n<min(left,amount))issue(o,'盟村掛單未足額撮合');
      fill(o,n,Math.abs(cash-c.cash));
      if(n){booked(g,v,c,k,q,buy,n,Math.abs(cash-c.cash));if(c.auto)o.left-=n;left-=n}
      budget=max(0,c.cash-keep);space=c.cap-Trade.freight(c);
      continue
     }
     const unit=bargain(quoted,v,c,k,q,buy,o.n);
     if(buy?unit>limit:unit<limit){issue(o,'交割價 '+unit+' 文不符限價 '+limit+' 文');continue}
     const room=buy?purchaseRoom(g,v,c,k,q):min(demand(g,m,k,v,c,q),floor(m.money/unit));
     const want=min(left,amount,room,buy?floor(budget/unit):Infinity);
     if(room<min(left,amount))issue(o,buy?'供貨或配額不足':'收購量或城款不足');
     if(buy&&floor(budget/unit)<min(left,amount,room))issue(o,'可用現銀不足');
     if(!want)continue;
     left-=want;
     if(buy){budget-=want*unit;space-=want*Trade.weight(k)}
     const id=city+'-'+k+'-'+q;
     if(!groups.has(id))groups.set(id,[]);
     groups.get(id).push({id:c.id,seat:v.id,v,c,k,q,o,want,unit})
    }
   }
  }
  for(const list of groups.values()){
   const {k,q,c:{city}}=list[0],m=g.markets[city],slot=(buy?'b':'s')+k;
   if(!buy)for(const x of list)x.want=min(x.want,demand(g,m,k,x.v,x.c,q),floor(m.money/x.unit));
   const room=buy?max(...list.map(x=>purchaseRoom(g,x.v,x.c,k,q))):min(max(...list.map(x=>demand(g,m,k,x.v,x.c,q))),floor(m.money/max(...list.map(x=>x.unit))));
   const share=Trade.allocate(list,room,m.turn[slot]||0);
   if(share.some(Boolean))m.turn[slot]=((m.turn[slot]||0)+1)%g.players.length;
   list.forEach(({v,c,o,unit},j)=>{
    const n=share[j];if(n<list[j].want)issue(o,'同站分配後餘額不足');if(!n)return;
    const amount=n*unit;
    if(buy&&q===2){
     const add=max(0,n-E.cityLots(m,k)[1]);
     if(add){m.carry??={};m.carry[k]=(m.carry[k]||0)+add;m.released??={};m.released[k]=(m.released[k]||0)+add}
    }
    E.cityMove(g,city,c,k,n,q,buy);
    m.money+=buy?amount:-amount;c.cash+=buy?-amount:amount;
    const l=v.trade.links[city];if(!l.gross)v.fame=min(10000,v.fame+3);l.gross+=amount;
    if(!buy)Fronts.sale(g,v,city,k,n);
    booked(g,v,c,k,q,buy,n,amount);
    fill(o,n,amount);
    if(c.auto)o.left-=n
   })
  }
 }
 for(const [v,c] of stops){
  if(c.orders.length){
   const rows=c.orders.map(o=>receipts.get(o));
   for(const r of rows)if(r.filled===r.wanted)r.why=[];else if(!r.why.length)r.why.push('交割時可用額度不足');
   (c.settlements??=[]).push({day:g.day,city:c.city,cash:c.cash,rows})
  }
  if(g.markets[c.city])E.record(g,v,c.city);
  if(!c.auto&&c.orders.length){g.halt=true;E.notify(g,v,c.title+'本站交割完成，未符合限價或配額的餘單取消。')}
  if(c.auto&&c.orders.some(o=>o.left))E.notify(g,v,c.title+' · '+E.name(g,c.city)+'未全數成交，餘單略過。','quiet');
  c.orders=[];
  if(c.auto){
   const next=c.p.route[++c.phase];
   if(next&&Trade.forbidden(v,next.to,g,c.city)){c.auto=false;E.notify(g,v,c.title+'前路交戰，請接手。','event')}
   else Trade.travel(g,v,c,next?next.to:v.home,!next)
  }
 }
}
function finish(g,v,c){
 const e=v.econ,t=v.trade,h=hold(v,c.p.place),f=e.fleet.find(x=>x.id===c.fleet);
 v.traders-=c.people-Number(c.hero>=0)-Number(c.passenger>=0);
 const net=c.cash+c.roadFund-c.out,margin=net+cashValue(c)-c.openValue+c.invested+provisions(c)-(c.startFood||0);
 t.net+=net;t.trips++;t.loss+=c.robbed;h.gold+=c.cash+c.roadFund;
 if(c.leftover){if(h.rationLeft){h.rationLeft=0;put(c,'fresh_meat',1)}else h.rationLeft=1}
 let waiting=false;
 for(const parcel of [c,c.tackle,{stock:c.meals,lots:c.mealLots},{stock:c.forage,lots:c.feedLots}]){
  for(const [k,n] of entries(parcel.stock||parcel.cargo))if(n){
   const z=min(n,I.free(v,c.p.place));if(z)move(parcel,h,k,z);
   if(n>z){
    const hold=e.waiting??={home:{stock:{},lots:{}},post:{stock:{},lots:{}}};
    move(parcel,hold[c.p.place],k,n-z);waiting=true
   }
  }
 }
 t.teams.splice(t.teams.indexOf(c),1);
 e.results.unshift({day:g.day,settlements:c.settlements||[],team:c.id,contract:c.contractId||0,request:c.requestId||0,trip:t.trips,fleet:c.fleet||0,title:c.title,days:g.day-c.born+1,buy:c.buyCost,sales:c.sales,fee:c.travelExpense||0,loss:c.robbed,capital:c.invested,net,margin,plan:{...c.p,auto:true,trips:1,route:c.p.auto||!c.history.length?c.p.route:c.history}});
 if(e.results.length>16)e.results.pop();
 if(f){
  f.trips++;f.net+=margin;f.losses=margin<0?f.losses+1:0;f.status='待命';
  if(c.auto&&c.p.trips!==1){
   if(waiting)f.status='等候卸貨';
   else if(c.p.stopLoss&&f.losses>=c.p.stopLoss)f.status='已達停損';
   else try{
    start(g,v,{...f.plan,trips:c.p.trips?c.p.trips-1:0},f,true);
   }catch(err){f.status=err.message}
  }
 }
 const running=f?.status==='在途';
 E.notify(g,v,c.title+'返村，現金收支 '+net+' 文。'+(waiting?'尚有貨物待卸。':'')+(running?'已續行。':f?.status&&f.status!=='待命'?'暫停 · '+f.status:''),running?'quiet':'event')
}
function unload(v){
 for(const [place,b] of entries(v.econ.waiting||{}))for(const [k,n] of entries(b.stock)){
  const z=min(I.free(v,place),n);if(z)move(b,hold(v,place),k,z)
 }
}
globalThis.Voyages={helpPlan,start,transfer,help,road,preview,act,arrived,finish,clear,addOrder,quote,unload};
})();
