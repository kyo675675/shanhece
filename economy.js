/* 四方市集。市場事件和生產品質使用獨立種子，避免影響會戰、狩獵及國戰擲骰。 */
(()=>{
'use strict';
const I=Industry,{min,max,ceil,floor,round}=Math,keys=Object.keys,values=Object.values,entries=Object.entries;
const {valid,integer,put,move,take,hold,free,sum,count,names,base}=I;
const check=(p,msg)=>Core.check(p,msg),label=k=>Data.items[k].name;
const rand=g=>Core.rand(g.economy),pick=(g,a)=>a[floor(rand(g)*a.length)];
const places={home:'村庫',post:'商棧',camp:'軍營'};
const items=keys(Data.items),value=k=>Data.items[k].basePrice;
const isVillage=(g,id)=>typeof id==='string'&&/^P[0-4]$/.test(id)&&g.players[+id[1]];
const anchor=(g,id)=>isVillage(g,id)?.home||id;
const name=(g,id)=>isVillage(g,id)?.name||g.towns[id]?.name||'未選定';
const marketNames={normal:'平穩',fashion:'流行',surge:'暴漲',slump:'暴跌',recession:'不景氣',boom:'好景氣',war:'戰爭',plague:'疫病',bumper:'豐收',famine:'歉收',weather:'異常氣候',disaster:'天災',rebuild:'重建',block:'商路中斷',arms:'軍備擴張',industry:'產業興盛',festival:'節慶'};
const groups={surge:'spice condiment_spice gem artwork craftwork textile',slump:'alcohol textile industrial luxury_food',war:'weapon firearm food',plague:'medicine food',bumper:'food fiber',famine:'food',weather:'food textile seasoning',disaster:'food medicine industrial',rebuild:'industrial sundry',block:'spice textile livestock',arms:'weapon firearm ore',industry:'ore dye fiber',festival:'luxury_food alcohol artwork spice'};
function affects(m,k){
 const code=m.mood;
 if(!code||code==='normal')return false;
 return code==='fashion'?m.trend===k:!groups[code]||groups[code].split(' ').includes(Data.items[k].cat)
}
function pressure(m,k){
 const sales=(m.in[k]||0)-(m.out[k]||0);
 return min(1,max(-1,sales*value(k)/max(1,m.volume)))
}
function state(m,k){
 const p=pressure(m,k);
 if(p>=.44)return '飽和';
 if(p<=-.66)return '貨源緊張';
 if(affects(m,k)&&['famine','war','plague','disaster','rebuild','arms','block'].includes(m.mood))return '緊缺';
 if(affects(m,k)&&m.mood==='bumper')return '盛產';
 return m.low.includes(k)?'盛產':m.high.includes(k)?'緊缺':'一般'
}
// 當日所有同階委託共用結算牌價。累計買盤抬高後續買價，賣盤降低收價。
// 限制再售價，避免同日自行抬價倒貨。
function factor(m,k){
 if(!affects(m,k))return 1;
 return ({fashion:1.55,surge:1.4,slump:.68,recession:.8,boom:1.18,war:1.52,plague:1.48,bumper:.67,famine:1.55,weather:1.32,disaster:1.55,rebuild:1.38,block:1.35,arms:1.3,industry:1.18,festival:1.35})[m.mood]||1
}
function roll(g){
 const mood=rand(g)<.55?pick(g,['fashion','surge','slump','recession','boom','plague','bumper','famine','weather','disaster']):'normal';
 return {mood,trend:mood==='fashion'?pick(g,items):''}
}
function notify(g,v,text,kind='info'){
 v.trade.reports.unshift({day:g.day,s:text,kind});v.trade.reports.length=min(70,v.trade.reports.length);
 if(kind!=='quiet')Core.log(g,v,text,kind)
}
function init(g){
 if(g.economy)return;
 g.economy={seed:((g.initialSeed??g.seed)^2941261)>>>0,fame:{},season:-1};
 for(const v of g.players)I.init(v);
 const options=[];
 for(const t of values(g.towns)){
  t.mills={};
  const specialties=t.goods.filter(valid);
  for(const k of specialties){
   t.mills[k]={...I.newSkill(),level:32+min(26,floor(t.dev/2600))+floor(rand(g)*24)};
   if(t.owner)options.push([t,k])
  }
 }
 // 稀有起始名產，僅從已有產地中抽出，玩家村莊及其餘城市共享剩下名額。
 while(options.length&&keys(g.economy.fame).length<10){
  const [t,k]=options.splice(floor(rand(g)*options.length),1)[0];
  if(!g.economy.fame[k]){g.economy.fame[k]={owner:t.id,day:0};t.mills[k].level=100}
 }
 // 原有產地之外，將尚無對手的商品分配給有原料或同業的城市，視為當地副業。
 // 副業只供少量，不享受盛產折價。讓各種原料與工藝在單人局都有競爭者。
 const cities=values(g.towns).filter(t=>t.owner),score=(t,k)=>{
  const x=Data.items[k],goods=t.goods;
  return (goods.some(y=>x.req?.[y])?6:0)+(goods.some(y=>Data.items[y].cat===x.cat)?3:0)+
   (x.workshop&&goods.some(y=>Data.items[y].workshop===x.workshop)?2:0)+min(1,t.dev/60000)-4*(keys(t.mills).length-goods.length)
 };
 for(const k of items){
  if(cities.some(t=>t.mills[k]))continue;
  const t=cities.filter(t=>!t.shortage?.includes(k)).sort((a,b)=>score(b,k)-score(a,k))[0];
  t.mills[k]={...I.newSkill(),level:22+min(24,floor(t.dev/2900)),secondary:true}
 }
 season(g,true);
 for(const v of g.players)record(g,v,v.home)
}
function season(g,initial=false){
 const now=floor((g.day-1)/30);if(g.economy.season===now)return;
 g.economy.season=now;
 for(const t of values(g.towns)){
  const m=g.markets[t.id],old=t.forecast||roll(g);
  t.forecast=roll(g);m.mood=m.seasonMood=old.mood;m.trend=old.trend;m.batches={};
  const producers=keys(t.mills);
  m.domestic=Object.fromEntries(producers.map(k=>[k,floor(Trade.supply(m,k)*.2)]));m.released={};
  m.secondary=producers.filter(k=>t.mills[k].secondary);
  const demand=t.sales||{};
  const focus=producers.slice().sort((a,b)=>(demand[b]||0)-(demand[a]||0)).slice(0,t.seat?4:t.dev>=50000?3:t.dev>=20000?2:1);
  for(const k of producers){
   const s=t.mills[k],q=Trade.supply(m,k);
   if(!initial&&q>0&&(!m.physical||s.last>=g.day-30||q>sum(m.kept?.[k]||[]))&&t.owner>0&&!(t.last&&g.day-t.last<30)&&!['plague','disaster'].includes(m.mood)){
    const growth=focus.includes(k)?(1.8+rand(g)*2.3+min(2,(demand[k]||0)/m.volume*4)+min(2,m.development*.22)):1.05+rand(g)*.6;
    s.level=min(100,s.level+growth*(s.level>=86?.58:1));
    I.honor(g,t,k,s)
   }
   if(q){
    const keep=m.kept?.[k]||I.empty(),fresh=q-sum(keep);
    const a=I.grades(g,t,k,fresh,0,true).map((x,i)=>x+keep[i]);
    if(!initial&&t.owner>0)I.honor(g,t,k,s);
    if(fresh&&g.economy.fame[k]?.owner===t.id&&!a[5]){a[a.findIndex(x=>x>0)]--;a[5]++}
    m.batches[k]=a
   }
  }
  if(m.kept){
   for(const k in m.kept)if(!m.batches[k])m.batches[k]=m.kept[k];
   delete m.kept
  }
  t.sales={};
 }
}
function events(g){
 const war=new Set(),blocked=new Set(),arms=new Set();
 for(const w of g.wars){war.add(w.to);arms.add(w.from)}
 for(const v of g.players)for(const c of Core.armies(v))if(!c.back&&g.towns[c.target])war.add(c.target);
 for(const [a,b] of Core.edges){if(war.has(a))blocked.add(b);if(war.has(b))blocked.add(a)}
 for(const t of values(g.towns)){
  const m=g.markets[t.id],id=t.id;
  m.mood=war.has(id)?'war':t.last&&g.day-t.last<=12?'rebuild':arms.has(id)?'arms':blocked.has(id)?'block':
   g.day%120>=115?'festival':m.development>=3&&g.day%30<8?'industry':m.seasonMood
 }
}
function record(g,v,id){
 const m=g.markets[id];if(!m)return;
 const list=v.econ.intel[id]??=[];
 const goods=[...new Set([...m.low,...m.high,...keys(m.in),...keys(m.out)])].filter(valid);
 const row={day:g.day,mood:m.mood,trend:m.trend,prices:{}};
 for(const k of goods.slice(0,32)){
  row.prices[k]=[Trade.ask(g,id,k),Trade.bid(g,v,id,k),Trade.supply(m,k),Trade.quota(m,k,v),state(m,k)]
 }
 if(list[0]?.day===g.day)list.shift();list.unshift(row);list.length=min(v.tech.J>=1?61:31,list.length)
}
function cityLots(m,k){
 const a=m.batches?.[k]?.slice()||I.empty();
 const diff=Trade.supply(m,k)-sum(a);
 if(diff>0)a[1]+=diff;
 else if(diff<0)for(let i=0,n=-diff;i<6&&n;i++){const q=min(a[i],n);a[i]-=q;n-=q}
 return a
}
function cityMove(g,id,o,k,n,q,buy,dispatch=false){
 const m=g.markets[id],a=cityLots(m,k);
 if(buy){
  let left=n;
  for(let j=0;j<6&&left;j++){
   const i=q?j:[1,0,2,3,4,5][j];if(q&&q!==i+1)continue;
   const x=min(left,a[i]);if(x)put(o,k,x,i+1);a[i]-=x;left-=x
  }
  check(!left,'貨源不足');m.out[k]=(m.out[k]||0)+n;
  const t=g.towns[id];if(!dispatch)t.sales[k]=(t.sales[k]||0)+n*value(k)
 }else{
  const lots=take(o,k,n,q);
  for(let i=0;i<6;i++)a[i]+=lots[i];
  m.in[k]=(m.in[k]||0)+n
 }
 m.batches[k]=a
}
function transfer(v,a,n=a.n){
 const {from,to,k,q=0}=a,x=hold(v,from),y=hold(v,to);
 check(x&&y&&from!==to&&integer(n,1,1e8)&&integer(q,0,6),'調撥對象或數量不符');
 if(k==='gold'){
  check(x.gold>=n,'可用銅錢不足');x.gold-=n;y.gold+=n
 }else{
  check(valid(k)&&count(x,k,q)>=n,'調出庫存不足');check(free(v,to)>=n,'目的地空位不足');move(x,y,k,n,q,'調撥')
 }
}
function auto(g,v){
 const e=v.econ,allowed={};
 for(const id of keys(places)){
  const h=hold(v,id);allowed[id]={stock:{...h.stock},lots:structuredClone(h.lots),gold:h.gold}
 }
 for(const r of e.rules){
  if(!r.on)continue;
  const {from,to,k,q}=r,x=hold(v,from),y=hold(v,to),start=allowed[from];
  const amount=b=>k==='gold'?b.gold:count(b,k,q);
  if(amount(y)>=r.target)r.filling=false;
  if(amount(y)<r.low)r.filling=true;
  if(!r.filling)continue;
  const n=min(amount(x)-r.keep,amount(start),r.target-amount(y),k==='gold'?1e8:free(v,to));
  if(n<=0)continue;
  // 只動用本日開始時已有的貨，禁止跨規則重複轉送。
  if(k==='gold'){transfer(v,r,n);start.gold-=n}
  else{
   let left=n;
   for(let i=1;i<=6&&left;i++){
    if(q&&q!==i)continue;
    const lot=min(left,count(x,k,i),count(start,k,i));if(!lot)continue;
    transfer(v,{...r,q:i},lot);take(start,k,lot,i);left-=lot
   }
   if(left===n)continue;
   r.total=(r.total||0)-left
  }
  r.total=(r.total||0)+n;r.last=g.day;
  if(amount(y)>=r.target)r.filling=false
 }
}
function rule(v,a){
 const {from,to,k,low,target,keep,q=0}=a;
 check(hold(v,from)&&hold(v,to)&&from!==to&&(valid(k)||k==='gold')&&integer(q,0,6),'請選擇不同來源及目的地');
 check(integer(low,1,1e8)&&integer(target,low,1e8)&&integer(keep,0,1e8),'須先指定觸發量、補至量及保留量');
 const e=v.econ;check(!v.admin?.rules.some(r=>r.k===k&&(!q||!r.q||q===r.q)),'倉管已有同品項配置');check(e.rules.length<40,'規則已滿');
 const seen=new Set([to]);
 for(let j=0;j<3;j++)for(const r of e.rules)if(r.k===k&&seen.has(r.from)&&(!q||!r.q||q===r.q))seen.add(r.to);
 check(!seen.has(from),'這條規則會造成同商品循環，請先調整反向規則');
 e.rules.push({id:++e.seq,from,to,k,low,target,keep,q,on:true,total:0});return '已加入每日調撥，依列表順序執行'
}

// 村口掛單。固定單從商棧移出保證金或實貨，留下同數量倉位；補庫規則只在成交時動支。
const closed=v=>Village.effective(v,'closed_border');
function limit(k,q,buy,pct){
 const cost=value(k)*I.rates[q]*pct;
 return buy?floor(cost/10000):ceil(cost/10000)
}
const maxOrders=v=>8+v.buildings.post*5+min(5,v.tech.trade)+4*(v.tech.K>=1)+6*(v.tech.K>=5)+10*(v.tech.K>=10);
function post(v,a){
 const e=v.econ,h=e.post,{k,q,buy,pct,n,auto=false,trigger}=a;
 check(!closed(v),'閉關期間暫停交易');
 check(valid(k)&&integer(q,auto?0:1,6)&&typeof buy==='boolean'&&typeof auto==='boolean'&&integer(n,auto&&!buy?0:1,99999)&&integer(pct,0,500),'貨單格式不符');
 check(e.orders.length<maxOrders(v),'掛單欄位已滿，請升級商棧');
 check(!auto||(integer(trigger,1,99999)&&(buy?trigger<n:trigger>n)),'買入請設低於目標的觸發量，賣出請設高於保留量的觸發量');
 const p=pct||(buy?500:0);
 check(auto||pct>0,'定量掛單需要指定價格');
 const unit=limit(k,q||2,buy,p);
 check(!buy||unit>0,'該限價未達一文，請提高比例');
 for(const o of e.orders)if(o.k===k&&(!o.q||!q||o.q===q)&&o.buy!==buy){
  if(auto&&o.auto){
   const lower=buy?a:o,upper=buy?o:a;
   check(lower.n<=upper.n,'買入補至量不可超過賣出保留量');
   continue
  }
  check((buy?p:o.pct)<(buy?o.pct:p),'同品買價須低於賣價，避免交叉掛單')
 }
 const o={id:++e.seq,k,q,buy,pct:p,any:!pct,n,auto,trigger:auto?trigger:0,left:auto?0:n,reserve:0,done:0,active:false};
 if(!auto){
  if(buy){
   check(free(v,'post')>=n,'商棧沒有足夠空位預留');
   check(h.gold>=n*unit,'商棧銅錢不足，請先調撥');
   o.reserve=n*unit;h.gold-=o.reserve
  }else take(h,k,n,q)
 }
 e.orders.push(o);return '已公開掛單，來訪商隊與盟村可成交'
}
function cancel(v,o){
 const h=v.econ.post;
 if(!o.auto){if(o.buy)h.gold+=o.reserve;else put(h,o.k,o.left,o.q)}
 v.econ.orders.splice(v.econ.orders.indexOf(o),1)
}
function wanted(v,o,q){
 if(!o.auto)return o.left;
 const h=v.econ.post,have=count(h,o.k,o.q),diff=o.buy?o.n-have:have-o.n;
 if(!(o.active||(o.buy?have<o.trigger:have>o.trigger)))return 0;
 return max(0,min(diff,o.buy?free(v,'post'):count(h,o.k,q)))
}
function book(v,k,q,buy){
 // buy 是來客向村莊購貨，對面須是賣單。
 return v.econ.orders.filter(o=>o.k===k&&(!o.q||o.q===q)&&o.buy!==buy)
  .sort((a,b)=>(buy?1:-1)*((a.any?100:a.pct)-(b.any?100:b.pct))||a.id-b.id)
}
function match(g,v,c,k,q,buy,n,ceiling,visitor=false){
 if(closed(v))return 0;
 const h=v.econ.post;let done=0;
 for(const o of book(v,k,q,buy)){
  const target=limit(k,q,o.buy,o.pct);
  if(o.auto&&o.active&&(o.buy?count(h,k,o.q)>=o.n:count(h,k,o.q)<=o.n))o.active=false;
  // 無限價的庫存單對盟村使用基價；來訪城商採到村報價。
  const unit=visitor?ceiling:o.any?max(1,round(base(k,q))):target;
  if(!unit||(!o.any&&(buy?unit<target:unit>target))||(buy?unit>ceiling:unit<ceiling))continue;
  const quantity=wanted(v,o,q);
  if(!quantity)continue;
  const room=buy?floor((c.cap-Trade.freight(c))/Trade.weight(k)):count(c,k,q);
  const funds=buy?c.cash:o.auto?h.gold:o.reserve;
  const z=min(n-done,quantity,room,floor(funds/unit));if(z<=0)continue;
  const amount=z*unit;
  if(buy){
   if(o.auto)take(h,k,z,q);
   put(c,k,z,q);c.cash-=amount;h.gold+=amount
  }else{
   move(c,h,k,z,q);c.cash+=amount;
   if(o.auto)h.gold-=amount;
   else{
    const held=target*z;o.reserve-=held;h.gold+=held-amount
   }
  }
  done+=z;o.done+=z;o.last=g.day;
  if(!o.auto){o.left-=z;if(!o.left)cancel(v,o)}
  else o.active=o.buy?count(h,k,o.q)<o.n:count(h,k,o.q)>o.n;
  c.deal=(c.deal||0)+amount;
  v.econ.exchange=(v.econ.exchange||0)+(buy?amount:-amount);
  notify(g,v,'村口 '+(buy?'賣出':'買入')+names[q]+label(k)+' × '+z+'，每件 '+unit+' 文 · '+(visitor?g.towns[c.origin].name:g.players[c.seat].name),'quiet');
  if(done===n)break
 }
 return done
}
const visitWeight=c=>sum(entries(c.cargo).map(([k,n])=>Trade.weight(k)*n));
function merchantQuote(c,k,q,buy){
 const quote=c.prices[k];if(!quote)return 0;
 const n=quote[buy?0:1];return !n?0:max(1,(buy?ceil:floor)(n*I.rates[q]/100))
}
function visitorRoom(c,k,q,buy){
 const unit=merchantQuote(c,k,q,buy);if(!unit)return 0;
 return buy?count(c,k,q):max(0,min(floor(c.cash/unit),c.want[k]||0,floor((c.cap-visitWeight(c)-c.packed)/Trade.weight(k))))
}
function packBack(c,k,q,n){
 // 已向村里購進的貨物封箱，不能原價在同一車上倒手。
 take(c,k,n,q);put(c.back,k,n,q);c.packed+=Trade.weight(k)*n;c.want[k]-=n
}
function matchVisitor(g,v,c){
 for(const buy of [false,true]){
  for(const k of [...new Set(v.econ.orders.filter(o=>o.buy!==buy).map(o=>o.k))]){
   for(let q=1;q<=6;q++){
    const unit=merchantQuote(c,k,q,!buy);
    const n=visitorRoom(c,k,q,!buy);
    if(!n||!unit)continue;
    const z=match(g,v,c,k,q,buy,n,unit,true);
    if(buy&&z)packBack(c,k,q,z)
   }
  }
 }
}
// 按列單順序核對雙方餘額。此處只讀貨物，實際交割仍由 visitDeal 處理。
function visitPreview(g,v,a){
 const c=v.econ.visitors.find(x=>x.id===a.id),h=hold(v,a.place);
 if(!c||!h||closed(v)||Trade.forbidden(v,c.origin,g,v.home))return {error:'行商已離開或暫停交易',rows:[]};
 let cash=h.gold,funds=c.cash,room=free(v,a.place),capacity=c.cap-visitWeight(c)-c.packed;
 const want={...c.want},used=new Set(),rows=[];
 function quote(k,q,buy){
  const unit=merchantQuote(c,k,q,buy),stock=count(buy?c:h,k,q);
  const limits=buy?[[stock,'行商餘貨'],[room,'我方倉位'],[floor(cash/unit),'我方現銀']]:
   [[stock,'我方存貨'],[want[k]||0,'行商配額'],[floor(funds/unit),'行商現銀'],[floor(capacity/Trade.weight(k)),'行商載重']];
  const [limit,reason]=limits.sort((a,b)=>a[0]-b[0])[0];
  return {unit,stock,limit:unit?max(0,limit):0,reason:unit?reason:'行商未報價',listed:used.has(k+':'+q),quota:want[k]||0}
 }
 let error=a.lines.length>32?'每張貨單最多 32 項':'';
 for(const [i,l] of a.lines.entries()){
  const {k,q,n,buy}=l,b=quote(k,q,buy);
  const issue=b.listed?'同品質已列單':l.unit!==b.unit?'單價已變為 '+b.unit+' 文':!integer(n,1)?'件數無效':n>b.limit?b.reason+'不足，差 '+(n-b.limit)+' 件':'';
  const title=(i+1)+'. '+(buy?'買':'售')+names[q]+label(k);
  rows.push(title+' · 列 '+n+' / 可 '+b.limit+' 件'+(issue?' · ! '+issue:'')+(error?'（前項未通過）':''));
  used.add(k+':'+q);
  if(issue&&!error)error=title+' · '+issue;
  if(error)continue;
  const delta=buy?n:-n;
  cash-=delta*b.unit;funds+=delta*b.unit;room-=delta;capacity+=delta*Trade.weight(k);
  if(!buy)want[k]-=n
 }
 return {error,rows,quote,summary:'我方 '+h.gold+' → '+cash+' 文 · 倉位 '+free(v,a.place)+' → '+room+' · 行商 '+c.cash+' → '+funds+' 文 · 餘載 '+(c.cap-visitWeight(c)-c.packed)+' → '+capacity}
}
function visitDeal(g,v,a){
 const c=v.econ.visitors.find(x=>x.id===a.id),h=hold(v,a.place);
 check(c&&h&&!closed(v)&&!Trade.forbidden(v,c.origin,g,v.home),'行商已離開或暫停交易');
 check(Array.isArray(a.lines)&&a.lines.length&&a.lines.length<=32,'請先填貨單');
 const used=new Set();let total=0;
 for(const line of a.lines){
  const {k,q,n,buy,unit}=line;
  check(valid(k)&&integer(q,1,6)&&integer(n,1)&&typeof buy==='boolean'&&unit>0&&merchantQuote(c,k,q,buy)===unit,'貨價已變動');
  check(!used.has(k+q),'同批商品請合併為一筆');used.add(k+q);
  check(n<=visitorRoom(c,k,q,buy),'行商餘貨、財力、配額或載重不足');
  if(buy){
   check(free(v,a.place)>=n&&h.gold>=n*unit,'可用倉位或銅錢不足');move(c,h,k,n,q)
  }else{
   move(h,c,k,n,q);packBack(c,k,q,n)
  }
  const cash=(buy?-1:1)*unit*n;h.gold+=cash;c.cash-=cash;total+=cash;
  notify(g,v,g.towns[c.origin].name+'來訪 · '+(buy?'買':'售')+names[q]+label(k)+' × '+n+'，收支 '+cash+' 文','quiet')
 }
 v.econ.exchange=(v.econ.exchange||0)+total;
 return '已交割 '+a.lines.length+' 筆，收支 '+total+' 文'
}
function dispatchVisitor(g,v,t,days){
 const id=t.id,m=g.markets[id],e=v.econ;
 const want=t.district?min(2400,300*max(1,ceil(t.district.pop/150))):min(1300,220+floor(t.dev/95));
 const fleet=t.district&&Nation.freight(g,t,v.home,days,want,2);
 if(t.district&&!fleet)return false;
 const cap=fleet?.cap??want,cash=min(floor(m.money*.14),cap*10);
 const c={id:++e.seq,origin:id,arrive:g.day+days,days,cash,cap,cargo:{},lots:{},back:{stock:{},lots:{}},packed:0,prices:{},want:{},food:0,feed:0};
 const sellMult=1.06+rand(g)*.14,buyMult=.82+rand(g)*.16;
 const goods=[...new Set([...m.low,...keys(m.batches),...items.filter(k=>Trade.supply(m,k)>0).map(k=>[k,rand(g)]).sort((a,b)=>a[1]-b[1]).slice(0,5).map(x=>x[0])])].slice(0,v.tech.L>=1?11:10);
 for(const k of goods){
  const quantity=min(floor((cap*.65-visitWeight(c))/Trade.weight(k)),max(1,floor(cap*.24/Trade.weight(k))),ceil(Trade.supply(m,k)*.22));
  if(quantity<1||m.high.includes(k))continue;
  c.prices[k]=[Trade.ask(g,id,k)*sellMult,0];
  cityMove(g,id,c,k,quantity,0,true,true);
  (c.sent??={})[k]=quantity;c.marketDay=m.day
 }
 const needs=t.district?Fronts.targets(g,t):{};
 for(const k of [...new Set([...keys(needs),...m.high,...items.filter(k=>affects(m,k)&&!['boom','recession'].includes(m.mood)),...keys(v.stock),...keys(e.post.stock),...e.orders.map(x=>x.k)])]){
  if(m.low.includes(k)||c.prices[k]||!valid(k))continue;
  const bid=Trade.bid(g,v,id,k);
  c.prices[k]=[0,bid*buyMult*(m.high.includes(k)||affects(m,k)?1:.83)];
  c.want[k]=max(0,(needs[k]||0)-(t.district?.stock[k]||0),min(floor(Trade.quota(m,k,v)*.6),max(1,floor(m.volume/value(k)))))
 }
 if(!keys(c.cargo).length&&!cash)return;
 if(fleet){Nation.depart(t.district,fleet);c.fleet=fleet}
 m.money-=cash;e.transit.push(c);
 e.visits[id]=g.day+2*days+2+max(2,ceil(days*(.8+rand(g)*.3)));
 e.nextDispatch=g.day+2+floor(rand(g)*4);return true;
}
function guests(g,v){
 const e=v.econ;
 for(const c of e.visitors.slice())if(g.day>=c.depart||closed(v)||Trade.forbidden(v,c.origin,g,v.home)){
  e.visitors.splice(e.visitors.indexOf(c),1);c.returning=true;c.arrive=g.day+c.days;e.transit.push(c)
 }
 for(const c of e.transit.slice())if(g.day>=c.arrive){
  e.transit.splice(e.transit.indexOf(c),1);
  if(c.returning){
   const m=g.markets[c.origin];m.money+=c.cash;
   if(c.fleet)Nation.home(g.towns[c.origin].district,c.fleet);
   // 原封帶回的本城貨回補同季貨量，不占收購限額。跨季後在外貨物另行入庫。
   for(const [k,sent] of entries(c.sent||{})){
    const n=count(c,k),t=g.towns[c.origin];
    if(c.marketDay===m.day){
     if(n){
      const a=cityLots(m,k),back=take(c,k,n);m.out[k]-=n;
      m.batches[k]=a.map((z,i)=>z+back[i])
     }
     t.sales[k]=(t.sales[k]||0)+(sent-n)*value(k)
    }else if(n){
     const a=cityLots(m,k),back=take(c,k,n);m.carry??={};m.carry[k]=(m.carry[k]||0)+n;
     m.batches[k]=a.map((z,i)=>z+back[i])
    }
   }
   for(const [k,n] of entries(c.back.stock))if(n)cityMove(g,c.origin,c.back,k,n,0,false);
   continue
  }
  if(Trade.forbidden(v,c.origin,g,v.home)||closed(v)||e.visitors.length>=3){c.arrive=g.day+c.days;c.returning=true;e.transit.push(c);continue}
  c.depart=g.day+2;e.visitors.push(c);matchVisitor(g,v,c);
  notify(g,v,g.towns[c.origin].name+'商隊抵村，停留兩日。'+(c.deal?'已撮合 '+c.deal+' 文。':''),e.notify?'event':'info')
 }
 if(closed(v)||(e.nextDispatch||0)>g.day||e.transit.length+e.visitors.length>=5)return;
 const options=[];
 for(const t of values(g.towns)){
  if((e.visits[t.id]||0)>g.day||Trade.forbidden(v,t.id,g,v.home)||g.markets[t.id].mood==='war'||[...e.visitors,...e.transit].some(c=>c.origin===t.id))continue;
  const d=max(3,Core.dist(g,v.home,t.id));
  if(d>min(50,12+floor(v.fame/30))&&t.owner!==1)continue;
  const strength=t.id===v.home?50:t.owner===1?2:1;
  options.push({t,d,score:rand(g)*d/strength})
 }
 options.sort((a,b)=>a.score-b.score);if(v.admin?.invite){const i=options.findIndex(x=>x.t.id===v.admin.invite);if(i>=0){options.unshift(...options.splice(i,1));delete v.admin.invite}}
 for(const {t,d} of options)if(dispatchVisitor(g,v,t,d))break;
}

function exchangeStock(v,a){
  check(Array.isArray(a.lines)&&a.lines.length<=32&&a.lines.length,'請先選擇貨品或銅錢');
  // 先從原庫扣齊，再核對雙向交換後的空位。Core.apply 僅提交成功的副本。
  const banks=[a.from,a.to];
  check(a.from!==a.to&&banks.every(id=>hold(v,id)),'調撥對象不符');
  const pending=a.lines.map(({k,q=0,n,reverse=false})=>{
   check(typeof reverse==='boolean'&&integer(n,1,1e8)&&integer(q,0,6),'調撥方向或數量不符');
   const from=reverse?a.to:a.from,to=reverse?a.from:a.to,src=hold(v,from);
   let lots;
   if(k==='gold'){
    check(src.gold>=n,places[from]+'可用銅錢不足，缺 '+(n-src.gold)+' 文');src.gold-=n
   }else{
    check(valid(k),'調出庫存不足');
    const available=count(src,k,q);
    check(available>=n,places[from]+'調出庫存不足，'+label(k)+(q?'（'+I.names[q]+'）':'')+'缺 '+(n-available)+' 件');lots=take(src,k,n,q)
   }
   return {from,to,k,n,lots}
  });
  for(const id of banks){
   const need=pending.reduce((s,l)=>s+(l.to===id&&l.k!=='gold'?l.n:0),0);
   const room=free(v,id);
   check(room>=need,places[id]+'目的地空位不足，整單尚缺 '+(need-room)+' 格')
  }
  for(const {to,k,n,lots} of pending){
   const dst=hold(v,to);
   if(k==='gold')dst.gold+=n;
   else I.add(dst,k,lots)
  }
  return pending
}
function transferPreview(v,a){
 const copy=h=>({...h,stock:{...h.stock},lots:structuredClone(h.lots)});
 const draft={...copy(v),econ:{...v.econ,camp:copy(v.econ.camp),post:copy(v.econ.post)}};
 exchangeStock(draft,a);
 return [a.from,a.to].map(id=>places[id]+' 餘位 '+free(v,id)+' → '+free(draft,id)+' · '+hold(v,id).gold+' → '+hold(draft,id).gold+' 文').join('　')
}
function act(g,v,a){
 const e=v.econ;
 switch(a.type){
 case 't.transfer':{
  const pending=exchangeStock(v,a);
  notify(g,v,pending.map(l=>places[l.from]+'調至'+places[l.to]+' · '+(l.k==='gold'?'銅錢':label(l.k))+' × '+l.n).join('、'),'quiet');
  return '調撥完成'
 }
 case 't.rule':return rule(v,a);
 case 't.ruleAction':{
  const i=e.rules.findIndex(r=>r.id===a.id);check(i>=0,'規則已移除');
  if(a.op==='up'&&i>0)[e.rules[i-1],e.rules[i]]=[e.rules[i],e.rules[i-1]];
  else if(a.op==='remove')e.rules.splice(i,1);
  else if(a.op==='toggle')e.rules[i].on=!e.rules[i].on;
  return '調撥規則已調整'
 }
 case 't.post':return post(v,a);
 case 't.withdraw':{
  const order=e.orders.find(o=>o.id===a.id);check(order,'掛單已結束');cancel(v,order);
  return '未成交部分已退回商棧'
 }
 case 't.visit':return visitDeal(g,v,a);
 case 't.notice':e.notify=!e.notify;return e.notify?'抵村時暫停':'抵村時只記錄';
 case 't.armyBank':e.army=!e.army;return '募兵、整編及出征改用'+(e.army?'軍營':'村庫');
 default:return Voyages.act(g,v,a)
 }
}
function before(g){
 if(!g.economy)return;
 season(g);events(g);
 for(const v of g.players){
  I.sync(v);
  for(const h of [v.econ.camp,v.econ.post])I.sync(h);
  if(v.econ.rules.length)auto(g,v);
  for(const o of v.econ.orders)if(o.auto){
   const n=count(v.econ.post,o.k,o.q);
   if(o.buy?n<o.trigger:n>o.trigger)o.active=true;
   if(o.buy?n>=o.n:n<=o.n)o.active=false
  }
  if(g.day%30===1)record(g,v,v.home)
 }
}
function validate(g){
 if(!g.economy)return;
 for(const v of g.players){
  const e=v.econ;
  for(const h of [v,e.post,e.camp,...v.trade.teams,...e.visitors,...e.transit]){
   check(integer(h.cash??h.gold,0,Number.MAX_SAFE_INTEGER)&&entries(h.cargo||h.stock).every(([k,z])=>valid(k)&&integer(z,0,1e9)),'財貨帳目異常');
   I.sync(h);
   for(const a of values(h.lots||{}))check(a.length===6&&a.every(x=>integer(x,0,1e9)),'品質數量異常')
  }
  check(sum(values(e.post.stock))+I.locked(v)<=I.capacity(v,'post')&&sum(values(e.camp.stock))<=I.capacity(v,'camp'),'專庫容量不足');
  check(e.orders.every(o=>valid(o.k)&&integer(o.reserve,0,Number.MAX_SAFE_INTEGER)&&integer(o.left)),'預留款不符')
 }
}
globalThis.Economy={visitPreview,transferPreview,season,events,places,marketNames,valid,isVillage,anchor,name,state,affects,factor,pressure,init,record,cityLots,cityMove,notify,limit,match,book,wanted,maxOrders,merchantQuote,visitorRoom,act,before,guests,validate};
})();

