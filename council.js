/* 權籍、國債、軍需。合約貨仍隨商隊，預算在簽約時從國庫轉入履約專戶。 */
(()=>{
'use strict';
const {floor,ceil,min,max}=Math,valid=(n,limit=1e7)=>Number.isSafeInteger(n)&&n>0&&n<=limit;
const types={mine:['開採',6,60],shop:['工坊',5,40],buy:['優先採購',4,60],army:['國軍兵權',10,100]};
const available=(g,r)=>r&&(!r.until||r.until>=g.day)&&g.towns[r.city].owner===1;
const quota=(g,r)=>r.kind==='army'?min(50000,max(100,g.towns[r.city].cap)):types[r.kind][2];
const remaining=(g,r)=>max(0,quota(g,r)-(r.season===g.state.season?r.used:0));
function use(g,r,n){
 Core.check(available(g,r)&&n<=remaining(g,r)&&!r.offer,'權利被占用、已過期或季額不足');
 r.used=quota(g,r)-remaining(g,r)+n;r.season=g.state.season
}
function credit(t,v,amount,delivered=0){
 const p=t?.district;if(!p)return;
 const key='P'+v.id;
 p.sales[key]=(p.sales[key]||0)+amount;
 if(delivered)p.used[key]=(p.used[key]||0)+delivered
}
function placeOrder(g,v,t,c,n){
 const x=Data.items[c.k];
 const ox=max(1,ceil(Trade.weight(c.k)*n/200));
 const hero=v.heroes.findIndex((h,i)=>Trade.leaderOK(v,i));
 Core.check(hero>=0,'需一名可用領隊');
 const plan={auto:true,title:'軍需承包',place:'home',hero,guard:1,porters:1,ox,horse:0,cart:1,cash:0,days:1,keep:0,stopLoss:0,trips:1,
  load:[{k:c.k,q:0,n}],route:[{to:t.id,list:[],invest:0}]};
 Voyages.start(g,v,plan);
 const team=v.trade.teams.at(-1);
 team.contractId=c.id;team.aid={contract:c.id,k:c.k,n};c.sent+=n;
 record(g,v,'採購',c.id,t.name+' · '+x.name+' 發車 '+n+' 件，商隊 '+team.id);
 return x.name+'商隊出發，抵達時按實收數量驗收'
}
function record(g,v,kind,id,text){
 const rows=v.publicLedger??=[];
 rows.unshift({day:g.day,kind,id,text});
 if(rows.length>240)rows.length=240
}
function receive(g,v,team){
 const a=team.aid,s=g.state,c=s.contracts.find(x=>x.id===a.contract),t=g.towns[team.city];
 if(!c)return;
 c.sent-=a.n;
 if(c.owner!==v.id||c.city!==team.city||t.owner!==1||g.day>c.until||team.turnBack)return record(g,v,'採購',c.id,'本批未驗收 · '+(team.turnBack?'中途折返':g.day>c.until?'逾期':'交付條件變動'));
 const n=min(Industry.count(team,c.k),c.left,a.n);
 if(!n)record(g,v,'採購',c.id,t.name+' · 本批未收到貨物，未付款');
 if(n){
  Industry.take(team,c.k,n);
  if(c.k==='rice'){t.grain+=n;League.stat(g,v,'grain',n)}else t.district.stock[c.k]=(t.district.stock[c.k]||0)+n;
  c.left-=n;c.escrow-=n*c.price;v.gold+=n*c.price;
  const value=n*Data.items[c.k].basePrice;
  credit(t,v,value,value);const points=Core.earn(g,v,'contract',value);
  record(g,v,'採購',c.id,t.name+' · '+Data.items[c.k].name+' 發出 '+a.n+' 件，實收 '+n+' 件，付款 '+n*c.price+' 文，軍功 +'+points);
  Core.log(g,v,t.name+'驗收 '+Data.items[c.k].name+' '+n+'，村庫收到 '+n*c.price+' 文。','good')
 }
}
function contract(g,t,k){
 const p=t.district;
 if(!p||t.owner!==1||!['rice','iron_ore','stone'].includes(k))return null;
 const demand=k==='rice'?max(0,t.cap*90-t.grain):max(0,ceil(p.pop*(k==='stone'?.8:.4))-(p.stock[k]||0));
 const price=ceil(Data.items[k].basePrice*1.15);
 return {price,n:max(0,min(3000,demand-g.state.contracts.filter(c=>c.city===t.id&&c.k===k).reduce((n,c)=>n+c.left,0),floor(max(0,g.state.nations[1].gold-g.state.loans.reduce((n,l)=>n+l.left,0))/price)))}
}
function options(t,kind){
 if(kind==='mine')return Nation.minerals;
 if(kind==='shop')return [...new Set(['ration','iron',...Object.keys(t.mills)])].filter(k=>Data.items[k]?.req);
 return t.goods
}
function produce(g,v,r,k,n){
 const t=g.towns[r.city],p=t.district,x=Data.items[k];
 Core.check(options(t,r.kind).includes(k),'此產區無該項產線');
 use(g,r,n);
 const lot=r.lot??={stock:{},lots:{}};
 Core.check(Object.values(lot.stock).reduce((a,b)=>a+b,0)+n<=types[r.kind][2]*2,'寄存已滿，請先提貨');
 if(r.kind==='buy'){
  const m=g.markets[t.id],unit=Trade.ask(g,t.id,k);
  Core.check(v.gold>=unit*n&&Trade.supply(m,k)>=n,'購款或城貨不足');
  v.gold-=unit*n;m.money+=unit*n;Economy.cityMove(g,t.id,lot,k,n,0,true);
  return '已按現貨買入，交由當地寄存'
 }
 const work=r.kind==='mine'?ceil(n/3):n*x.days;
 const fee=max(1,ceil(x.basePrice*.25))*n;
 Core.check(p.shifts>=work&&v.gold>=fee,'可租工時或村庫工資不足');
 if(r.kind==='mine'){
  const cost=n/(['stone','wood'].includes(k)?1:p.tech.E>=9?3:p.tech.E>=6?2.5:p.tech.E>=3?1.5:1);
  Core.check(p.pools[k]>=cost,'當地資源池不足');p.pools[k]-=cost
 }else{
  for(const [id,q] of Object.entries(x.req))Nation.draw(p,id,q*n)
 }
 p.shifts-=work;v.gold-=fee;p.gold+=fee;
 t.mills[k]??={...Industry.newSkill(),level:25,secondary:true};
 Industry.add(lot,k,Industry.grades(g,t,k,n,r.kind==='shop'?2:0,true));
 return '當地完工 '+n+' 件，已付 '+fee+' 文，請派商隊取貨'
}
// 由持權村自費籌備，與城內產區就地交割，預留既有軍需合約。
function provision(g,v,t){
 const p=t.district,price=Data.items.rice.basePrice;
 const booked=g.state.contracts.filter(c=>c.city===t.id&&c.k==='rice').reduce((n,c)=>n+c.left,0);
 const spare=max(0,p.food-Nation.reserve(g,t));
 const space=max(0,t.cap*120-t.grain-booked);
 return {price,spare,booked,space,n:min(spare,space,floor(v.gold/price))}
}
function act(g,v,a){
 const s=g.state,r=s.nations[1],t=g.towns[a.target],n=a.n,k=a.k;
 const h=s.rights.find(x=>x.id===a.id),c=s.contracts.find(x=>x.id===a.id),check=Core.check;
 switch(a.op){
 case 'loan':
  check(valid(n)&&v.gold>=n&&n>=100,'借款至少一百文且不得超過村款');
  v.gold-=n;r.gold+=n;s.loans.push({id:++s.serial,owner:v.id,left:n,day:g.day+30});
  record(g,v,'借款',s.serial,'交付國庫 '+n+' 文，第 '+(g.day+30)+' 日起還款');
  return '國庫實收 '+n+' 文，三十日後按餘額償還';
 case 'convert':{
  const l=s.loans.find(x=>x.id===a.id&&x.owner===v.id);
  check(l&&valid(n)&&n%500===0&&n<=l.left,'每五百文未償本金可轉一軍功');
  check(n/500<=Core.donationRoom(g,v),'每季最多核銷 2500 文換 5 軍功');l.left-=n;Core.earn(g,v,'donation',n);record(g,v,'借款',l.id,'核銷 '+n+' 文，軍功 +'+n/500+'，尚餘 '+l.left+' 文');return '已核銷本金 '+n+' 文，軍功增加 '+n/500
 }
 case 'right':{
  check(t?.owner===1&&Object.hasOwn(types,k)&&typeof a.permanent==='boolean','無效權利');
  const price=types[k][1]*(a.permanent?4:1);
  check(v.merit>=price,'軍功不足');
  check(!s.rights.some(x=>x.owner===v.id&&x.city===t.id&&x.kind===k&&available(g,x)),'已有同城同類權利');
  v.meritSpent=(v.meritSpent||0)+price;v.merit-=price;s.rights.push({id:++s.serial,owner:v.id,city:t.id,kind:k,season:s.season,used:0,until:a.permanent?0:g.day+89});
  return '取得'+t.name+types[k][0]+'權'
 }
 case 'offer':
  check(h?.owner===v.id&&available(g,h)&&valid(n)&&Number.isInteger(a.to)&&g.players[a.to]&&a.to!==v.id,'請確認受讓方及價格');
  check(!h.lot||!Object.values(h.lot.stock).some(Boolean),'寄存貨物須先提走');
  h.offer={to:a.to,price:n};return '已提出轉讓，成交前暫停使用';
 case 'withdraw':
  check(h?.owner===v.id&&h.offer,'沒有轉讓單');delete h.offer;return '已撤回轉讓';
 case 'accept':{
  check(h?.offer?.to===v.id&&available(g,h)&&h.offer.price===n&&v.gold>=n,'報價已變動或村款不足');
  const seller=g.players[h.owner];seller.gold+=n;v.gold-=n;h.owner=v.id;delete h.offer;
  Core.log(g,seller,'權利轉讓成交，實收 '+n+' 文。','good');return '已承接剩餘期限和季額'
 }
 case 'produce':
  check(h?.owner===v.id&&h.kind!=='army'&&valid(n,60),'無效生產數量或權利');
  return produce(g,v,h,k,n);
 case 'collect':{
  const team=v.trade.teams.find(x=>x.id===a.team);
  check(h?.owner===v.id&&h.lot&&Industry.valid(k)&&valid(n)&&team?.modern&&team.city===h.city&&!team.auto&&!team.orders.length&&Fronts.open(g,h.city),'請以自主商隊停靠產地並清空貨單');
  check(team.cap-Trade.freight(team)>=n*Trade.weight(k),'剩餘載重不足');
  Industry.move(h.lot,team,k,n);return '已提貨裝車'
 }
 case 'sign':{
  const bid=t&&contract(g,t,k);check(bid&&valid(n,bid.n),'本期採購額已變動');
  const escrow=bid.price*n;r.gold-=escrow;
  s.contracts.push({id:++s.serial,owner:v.id,city:t.id,k,price:bid.price,escrow,left:n,sent:0,until:g.day+90});
  record(g,v,'採購',s.serial,t.name+' · '+Data.items[k].name+' 簽約 '+n+' 件，單價 '+bid.price+' 文，預留 '+escrow+' 文');
  return '已鎖定九十日軍需預算，可分批履約'
 }
 case 'ship':
  check(c?.owner===v.id&&valid(n,c.left-c.sent)&&g.towns[c.city].owner===1&&g.day<=c.until,'承包餘額不足或城池已失');
  return placeOrder(g,v,g.towns[c.city],c,n);
 case 'provision':{
  check(h?.owner===v.id&&h.kind==='army'&&available(g,h)&&!h.offer,'請確認本城兵權');
  const city=g.towns[h.city],p=city.district,q=provision(g,v,city);
  check(valid(n,q.n),'請重新核對民糧、已簽約數量及村款');
  const cost=n*q.price;
  v.gold-=cost;p.gold+=cost;p.food-=n;city.grain+=n;League.stat(g,v,'grain',n);
  record(g,v,'軍糧',h.id,city.name+' 就地備糧 '+n+' 份，支付 '+cost+' 文');
  Core.log(g,v,city.name+'就地備糧 '+n+' 份，村款支出 '+cost+' 文。','event');
  return '已交付本城軍糧，支出 '+cost+' 文'
 }
 case 'command':
  check(h?.owner===v.id&&h.kind==='army'&&valid(n)&&t,'無效兵權');
  use(g,h,n);return Fronts.mobilize(g,v,g.towns[h.city],t,n,a.auto===true,0,a.fleet,Fronts.returnOrders(a),a.light===true);
 default:throw Error('無效國政命令')
 }
}
function close(g){
 const s=g.state,r=s.nations[1];
 for(const l of s.loans)if(l.left&&g.day>=l.day){
  const n=min(l.left,max(0,r.gold-1000));
  if(n){r.gold-=n;l.left-=n;g.players[l.owner].gold+=n;record(g,g.players[l.owner],'借款',l.id,'償還 '+n+' 文，未償 '+l.left+' 文');Core.log(g,g.players[l.owner],'國庫歸還本金 '+n+' 文。','good')}
 }
 s.loans=s.loans.filter(l=>l.left);
 s.contracts=s.contracts.filter(c=>{
  if(g.day<c.until&&g.towns[c.city].owner===1&&c.left)return true;
  record(g,g.players[c.owner],'採購',c.id,g.towns[c.city].name+' · '+(!c.left?'全數交付':g.towns[c.city].owner!==1?'失城結案':'期滿結案')+'，未交 '+c.left+' 件，退回國庫 '+c.escrow+' 文');
  r.gold+=c.escrow;Core.log(g,g.players[c.owner],g.towns[c.city].name+'軍需結案，退回國庫 '+c.escrow+' 文。','info');return false
 });
 s.rights=s.rights.filter(x=>!x.until||x.until>g.day||x.lot&&Object.values(x.lot.stock).some(Boolean))
}
function validate(g){
 const s=g.state,ids=new Set();
 for(const x of [...s.loans,...s.rights,...s.contracts]){
  Core.check(g.players[x.owner]&&valid(x.id,Number.MAX_SAFE_INTEGER)&&!ids.has(x.id),'權籍重複或無主');ids.add(x.id)
 }
 for(const c of s.contracts)Core.check(c.left>=c.sent&&c.sent>=0&&c.escrow===c.left*c.price,'國庫預留款不符');
 for(const h of s.rights)Core.check(Object.hasOwn(types,h.kind)&&h.used>=0&&h.used<=(h.kind==='army'?50000:types[h.kind][2]),'權利額度不符')
}
globalThis.Council={record,provision,quota,act,close,validate,remaining,types,credit,available,contract,receive,options};
})();
