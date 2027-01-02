/* 商貿司。頁面只保留未提交的貨單，不把試算或草稿寫回世界。 */
(()=>{
'use strict';
const I=Industry,E=Economy,T=Trade,esc=x=>Core.escape(String(x)),json=x=>JSON.stringify(x);
const {keys,values,entries}=Object,{min,max,floor,round}=Math;
const item=k=>Data.items[k]?.name||'銅錢',grade=q=>I.names[q],town=id=>E.name(g,id);
let g,v,d,e;
const places=entries(E.places),qualities=I.names.map((s,q)=>[q,s]),goods=keys(Data.items).map(k=>[k,Data.cats[Data.items[k].cat]+' · '+item(k)]);
const money=n=>Number(n).toLocaleString('zh-TW');
const button=(text,js,style='ghost',off=false)=>`<button type="button" class="${style}" onclick="${esc(js)}" ${off?'disabled':''}>${text}</button>`;
const cmd=(text,op,arg='',style='ghost',off=false)=>button(text,`Commerce.run(${json(op)},${json(arg)})`,style,off);
const act=(text,a,style='ghost',off=false)=>button(text,'UI.act('+json(a)+')',style,off);
const tile=(title,s,side='')=>`<div class="tr-sheet ec-tile"><header><h3>${title}</h3>${side}</header>${s}</div>`;
const row=(text,right)=>`<div class="ec-row"><div>${text}</div><div>${right}</div></div>`;
const grid=s=>'<div class="ec-grid">'+s+'</div>';
const duo=(left,right)=>'<div class="ec-duo"><div>'+left+'</div><div>'+right+'</div></div>';
const note=(s,bad=false)=>`<div class="tr-note ${bad?'tr-red':''}">${s}</div>`;
const tags=(arr,kind='')=>arr.map(k=>`<span class="ec-tag ${kind}">${item(k)}</span>`).join(' ');
const tabs=(x,dict,key='page')=>`<div class="ec-tabs">${entries(dict).map(([k,t])=>cmd(t,'switch',[key,k],x===k?'ec-chosen':'ghost')).join('')}</div>`;
const get=path=>path.split('.').reduce((o,k)=>o?.[k],d);
function assign(path,val){
 const a=path.split('.'),key=a.pop();a.reduce((o,k)=>o[k],d)[key]=val
}
function select(path,title,choices){
 if(choices.length&&!choices.some(([x])=>String(x)===String(get(path))))assign(path,choices[0][0]);
 const curr=get(path);
 return `<label>${title}<select aria-label="${title}" onchange="Commerce.set('${path}',${typeof choices[0]?.[0]==='number'?'+':''}this.value)">${choices.map(([x,t])=>`<option value="${esc(x)}" ${String(curr)===String(x)?'selected':''}>${esc(t)}</option>`).join('')||'<option>無可選項</option>'}</select></label>`
}
function num(path,title,start=1,lo=0,hi=99999){
 if(get(path)==null)assign(path,start);
 return `<label>${title}<input aria-label="${title}" type="number" min="${lo}" max="${hi}" step="1" value="${get(path)}" oninput="Commerce.set('${path}',this.value===''?null:+this.value,false)"></label>`
}
function syncCart(){
 const cartKey=JSON.stringify([d.page,...(d.page==='banks'?[d.from,d.to].sort():d.page==='visitors'?[d.person,d.place]:[])]);
 if(d.cartKey!==cartKey){
  const saved=d.savedCarts??={};
  if(d.cartKey){if(d.cart.length)saved[d.cartKey]={lines:d.cart,from:d.cartFrom};else delete saved[d.cartKey]}
  d.cart=saved[cartKey]?.lines||[];d.cartFrom=saved[cartKey]?.from;d.cartKey=cartKey;
  delete saved[cartKey]
 }
 if(d.page==='banks'){
  if(d.cartFrom&&d.cartFrom!==d.from)for(const l of new Set([...d.cart,...(undoLists.get(d.cart)||[])]))l.reverse=!l.reverse;
  d.cartFrom=d.from
 }
}
function chooseOrder(path,value){
 const key=()=>[d.mode,d.side,d.postKey].join('/');
 const orders=d.orderDrafts??={};
 if(d.postKey)orders[key()]={piece:d.piece,ask:d.ask,trigger:d.trigger,postQ:d.postQ};
 d[path]=value;
 Object.assign(d,orders[key()]||{piece:null,ask:null,trigger:null,postQ:2})
}
function set(path,val,refresh=true){
 if(d.page==='exchange'&&['postKey','mode','side'].includes(path))chooseOrder(path,val);
 else assign(path,val);
 if(path==='plan.place')d.packKey=null;
 if(path==='from'&&val===d.to)d.to=val==='post'?'home':'post';
 if(['from','to','person','place'].includes(path))syncCart();


 if(path.startsWith('plan.route.'))routeEdits.delete(d.plan);
 if(path.startsWith('plan.route.')&&path.endsWith('.to')&&E.isVillage(g,val))d.plan.route[d.stop].invest=0;
 if(refresh)UI.refresh();
 else{
  const el=document.getElementById('ec-preview');if(el)el.innerHTML=quote();
  const tip=document.getElementById('ec-price');if(tip)tip.innerHTML=limitNote()
 }
}
function stockList(h,includeCash=false){
 const list=keys(h.cargo||h.stock).filter(k=>I.stock(h,k)>0).map(k=>[k,item(k)+' · '+I.stock(h,k)]);
 if(includeCash)list.unshift(['gold','銅錢 · '+money(h.gold)]);return list
}
const packLine=(x,j,type)=>row(`${type==='cart'&&d.page==='banks'?E.places[x.reverse?d.to:d.from]+' → '+E.places[x.reverse?d.from:d.to]+'　':''}${esc(item(x.k))} · ${x.k==='gold'?'文':grade(x.q)} × <b>${money(x.n)}</b>${x.unit?'　'+(x.buy?'買入':'賣出')+' '+x.unit+' 文／件':''}`,cmd('移除','remove',[type,j]));
function routeOptions(from,avoid=false){
 return [...g.players.filter(x=>x!==v).map(x=>['P'+x.id,'盟村 · '+x.name]),...keys(g.towns).sort((a,b)=>Core.dist(g,from,a)-Core.dist(g,from,b)).map(id=>[id,town(id)+' · '+max(1,Core.dist(g,from,id))+' 日'])].filter(([id])=>id!==avoid)
}
function blank(auto){
 return {title:auto?'四方商隊':'行旅',auto,place:'home',hero:-1,guard:0,porters:1,ox:1,horse:0,cash:700,days:8,keep:0,stopLoss:2,trips:1,load:[],route:[{to:v.home,invest:0,list:[]}]}
}
function quote(){
 try{
  const {c,hire,legs,load,days}=Voyages.preview(g,v,d.plan);
  return `<div class="ec-road">出村 ${legs.map((l,i)=>' → '+(i===legs.length-1?'返村':esc(town(l.to)))+' '+l.days+' 日').join('')}</div>
    <b>總載重 ${load} / ${c.cap}　·　可裝 ${c.cap-load}　·　全程 ${c.endurance} 日</b>
    <small>行路 ${days} 日，留市 ${c.endurance-days} 日。封存 ${c.food} 糧、${c.feed} 草與 ${c.roadFund} 文旅費。${E.places[d.plan.place]}共撥 ${c.out} 文。${hire?'另從村庫安置 '+hire+' 人，共 '+hire*Estate.fee(v)+' 文。':''}</small>
    <small>自備牛 ${c.ownOx}、馬 ${c.ownHorse}。不足部分租用，每日費用含租金共 ${c.wage} 文。出發日遇襲率 ${(T.chance(c)*100).toFixed(2)}%。</small>`
 }catch(err){return note(esc(err.message),true)}
}
// 與下拉選單共用草稿，滑桿設定同方向、同品、同階的總量。
function freight(place,mode,reverse=false,owner=v){
 const h=I.hold(owner,place),march=mode==='march',load=march||mode==='load',lines=march?UI.ui.marchLines:load?d.plan.load:d.cart;
 function control(k,q,available){
  const match=l=>l.k===k&&l.q===q&&(load||!!l.reverse===reverse);
  const n=I.sum(lines.filter(match).map(l=>l.n));
  const cap=min(available,load?99999:1e8);
  const title=item(k)+(q?' · '+grade(q):'');
  const set=value=>"Commerce.run('freight',['"+mode+"','"+k+"',"+q+","+reverse+","+value+","+cap+"])";
  return `<div class="ec-freight" data-memory="freight-${mode}-${place}-${k}-${q}"><b>${title}</b>　庫存 ${money(available)}${q?' · 基價 '+Data.items[k].basePrice+' 文 · 重 '+T.weight(k):''}
   <input aria-label="${title}數量滑桿" type="range" min="0" max="${cap}" value="${n}" oninput="this.nextElementSibling.querySelector('input').value=this.value" onchange="${set('+this.value')}">
   <div>${[-5,-1,0,1,5].map(x=>x?button((x>0?'+':'')+x,set(n+x)):`<input aria-label="${title}數量" type="number" min="0" max="${cap}" value="${n}" onclick="this.select()" oninput="this.closest('.ec-freight').querySelector('input[type=range]').value=this.value" onchange="${set('+this.value')}">`).join('')+button('全部',set(cap))}</div></div>`
 }
 const rows=stockList(h).map(([k])=>I.distribution(h,k).map((n,i)=>n?control(k,i+1,n):'').join('')).join('');
 return `<div><input type="search" aria-label="搜尋貨物" placeholder="搜尋貨物或品級" oninput="UI.filter(this,'.ec-freight')">`+('<div class="ec-freight-list">'+(!load&&h.gold?control('gold',0,h.gold):'')+(rows||note('暫無可選貨物'))+'</div>')+'</div>'
}
function shipment(){
 const p=d.plan,h=I.hold(v,p.place),list=stockList(h);
 const pick=select('packKey','庫存商品',list);
 const k=d.packKey,more=k&&I.valid(k)?note(I.qualityText(h,k)+' · 每件載重 '+T.weight(k)):'';
 return tile('隨隊貨單',duo('<b>'+E.places[p.place]+'　→</b>'+freight(p.place,'load')+grid(pick+select('packQ','指定品質',qualities)+num('packN','裝載件數',10,1))+more+cmd('加入貨艙','load','','',!list.length),
  '<b>貨艙 · '+p.load.length+' 項</b>'+(p.load.map((x,j)=>packLine(x,j,'load')).join('')||note('可空車出發，到站再採購。'))),undoButton('load',p.load)+cmd('清空','clear','load'))
}
function routePanel(){
 const p=d.plan,stops=p.route;
 d.stop=min(d.stop||0,stops.length-1);
 const s=stops[d.stop],prefix='plan.route.'+d.stop+'.';
 const head=`<div class="ec-tabs ec-steps">${stops.map((t,j)=>cmd((j+1)+' '+esc(town(t.to)),'stop',j,j===d.stop?'ec-chosen':'ghost')).join('')}${cmd('＋ 新增一站','addStop','','ghost',stops.length>=12+2*(v.tech.K>=5)+2*(v.tech.K>=9))}${cmd('↑ 提前','shiftStop',-1,'ghost',d.stop===0)+cmd('↓ 延後','shiftStop',1,'ghost',d.stop===stops.length-1)}</div>`;
 const host=E.isVillage(g,s.to);
 const picks=grid(select(prefix+'to','交易地點',routeOptions(v.home))+(host?'':num(prefix+'invest','入股份數',0,0,3)));
 const list=s.list.map((l,j)=>row(`${l.buy?'買入':'賣出'}　<b>${item(l.k)}</b> · ${grade(l.q)} × ${l.n}　${l.buy?'≤':'≥'} ${l.pct}%`,cmd('優先','up',j,'ghost',!j)+cmd('移除','remove',['stop',j]))).join('');
 return tile('逐站委任',head+picks+note(host?'依盟村公開的掛單價格交割。':'每份投資 500 文，僅在該城仍有額度時入股。')+
  list+grid(select('action','動作',[[1,'買入'],[0,'賣出']])+select('routeGood','指定商品',goods)+select('routeQ','品質',qualities)+num('amount','每趟上限',10,1)+num('percent',d.action?'最高買價 %':'最低賣價 %',100,1,500))+
  row('基價 100% · 不符限價略過',undoButton('stop',s.list)+cmd('加入本站貨單','line','',''))+
  note('到站先賣後買。同方向依列序執行，不限品質時從低階開始。每站留市一日，最後自動返村。可空白通過，最多 '+(12+2*(v.tech.K>=5)+2*(v.tech.K>=9))+' 站。'),cmd('復原站序','undoRoute','','ghost',!routeEdits.has(p))+cmd('刪除此站','delStop','','ghost',stops.length===1))
}
function make(){
 const p=d.plan;
 const lead=[[-1,'交由伙計帶隊'],...v.heroes.map((h,j)=>[j,h.name+' · 商才 '+h.trade+(T.leaderOK(v,j)?'':' · 忙碌')])];
 return tile(p.auto?'編排委任商路':'自主經商',grid(`<label>隊名<input maxlength="16" value="${esc(p.title)}" oninput="Commerce.set('plan.title',this.value,false)"></label>`+
  select('plan.place','出發與回收庫房',places.slice(0,2))+select('plan.hero','領隊將領',lead)+num('plan.cash','隨隊現銀',700,0,1e7))+
  grid(num('plan.porters','挑夫',1,1,5000)+num('plan.guard','護衛',0,0,3)+num('plan.ox','役牛',1,0,15000)+num('plan.horse','運輸馬',0,0,5000))+
  grid(select('plan.cart','車型',[[1,'普通 · 1 牛'],[2,'雙牛 · 600'],[3,'幹道三牛 · 900']]))+note('重車須自備役牛，每車一名挑夫。幹道限每段路程不超過五日或已建驛站。未派將由首名伙計領隊。')+
  (p.auto?grid(num('plan.trips','總趟數 · 0 循環',1,0,99)+num('plan.keep','保留現金',0,0,1e7)+num('plan.stopLoss','連虧停損 · 0 關閉',2,0,9)):
   grid(select('plan.route.0.to','第一站',routeOptions(v.home))+num('plan.days','額外停留日數',8,1,90)))+
  note('村庫與商棧分帳。貨物、現銀和補給取自選定庫房，安置費由村庫支付。'),cmd('重設','new',p.auto)+cmd('還原被取代的編組','undoPlan',p.auto,'ghost',!replacedPlans.get(d)?.[p.auto]))+
  shipment()+(p.auto?routePanel():'')+
  tile('啟程前核對','<div id="ec-preview">'+quote()+'</div>'+row(cmd('儲存編制','save')+(d.edit?cmd('另存新編制','copy'):''),cmd(p.auto?'派出委任商隊':'帶隊啟程','launch','','gold')))
}
function fleet(){
 const teams=v.trade.teams,limit=2+v.buildings.post+(v.tech.K>=3)+(v.tech.K>=9);
 const arrived=teams.filter(c=>c.city).length;
 const now=teams.map(c=>{
  const leader=c.hero>=0?v.heroes[c.hero]?.name:'伙計領隊';
  const position=c.city?'停靠 '+town(c.city):'行進中'+(c.left!=null?' · 餘 '+c.left+' 日':'');
  const task=c.auto?'委任執行':!c.city?'在途':c.orders?.length?'待交割 '+c.orders.length+' 項':'等候指示';
  return row('<b>'+esc(c.title||'商隊 '+c.id)+' · '+esc(leader||'未指派')+'</b><small>'+esc(position)+' · '+task+(c.endurance!=null?' · 續航 '+c.endurance+' 日':'')+'</small>',cmd('查看商隊','track',c.id,''))
 }).join('');
 return tile('在外 '+teams.length+' 隊 · 停靠 '+arrived+' · 可再派 '+max(0,limit-teams.length)+' 隊',now||note('尚無在外商隊。'),cmd('另組商隊','compose',false,''))+
 tile('常設商隊',e.fleet.map(f=>{
  const p=f.plan,active=v.trade.teams.find(c=>c.fleet===f.id),busy=!!active;
  return row(`<b>${esc(p.title)} · ${esc(f.status)}</b><small>${p.route.map(s=>esc(town(s.to))).join(' → ')} ｜ ${p.auto?(p.trips||'循環')+' 趟':'自主'}<br>已行 ${f.trips} 趟 · 估計損益 ${money(f.net)} 文</small>`,busy?cmd('查看商隊','track',active.id,''):cmd('編輯','edit',f.id,'ghost',busy)+act('啟程',{type:'t.launch',id:f.id},'',busy)+act('解散',{type:'t.deletePlan',id:f.id},'ghost',busy))
 }).join('')||note('尚未保存。可直接設定委任，或親跑後記錄曾經走過的商路。'),cmd('新增委任','new',true,''))+
 tile('歷次行程',e.results.slice(0,8).map((r,j)=>row(esc(r.title)+' · 第 '+r.day+' 日返村<small>'+r.plan.route.map(s=>esc(town(s.to))).join(' → ')+'</small>',cmd('套用商路','past',j))).join('')||note('商隊返村後可取用這裡的貨單。'))
}

function deals(c,h,buy,guest,review){
 const host=guest?null:E.isVillage(g,c.city),m=guest?null:g.markets[c.city];
 const offer=guest?keys(c.cargo):host?[...new Set(host.econ.orders.filter(o=>!o.buy).map(o=>o.k))]:keys(Data.items).filter(k=>T.supply(m,k)>0);
 const list=[];
 for(const k of buy?offer:keys(h.stock||h.cargo)){
  if(!buy&&c.locked?.[k])continue;
  for(let q=1;q<=6;q++){
   const {unit,room}=guest?{unit:E.merchantQuote(c,k,q,buy),room:buy?I.count(c,k,q):c.want[k]||0}:Voyages.quote(g,v,c,k,q,buy);
   const n=min(room,buy?Infinity:I.count(h,k,q));if(!n||!unit)continue;
   const tag=m?E.state(m,k):'';
   list.push({k,q,n,unit,detail:guest?review?.quote?.(k,q,buy):null,tag:tag==='一般'?'':tag})
  }
 }
 return list
}
function tradePanel(c,h,buy,guest=false,review){
 const list=deals(c,h,buy,guest,review),side=buy?'買入':'賣出';
 if(!list.length)return note(buy?'目前無可購現貨。':'對方目前不收這批貨，或已無配額。');
 const lines=guest?d.cart:c.orders;
 const spent=I.sum(lines.filter(l=>l.buy).map(l=>l.n*(l.unit||l.limit)));
 const loaded=I.sum(lines.filter(l=>l.buy).map(l=>l.n*(guest?1:T.weight(l.k))));
 return `<div><b>${side} · ${list.length} 項</b><input type="search" aria-label="搜尋${side}" placeholder="商品、品級、特產" oninput="UI.filter(this,'.flow-deal')"><div class="flow-list">`+list.map(x=>{
  const n=guest?(review?.error||!x.detail||x.detail.listed?0:x.detail.limit):max(0,min(guest?99999:Infinity,x.n,buy?floor(((guest?h.gold:c.cash)-spent)/x.unit):Infinity,buy?(guest?I.free(v,d.place)-loaded:floor((c.cap-T.freight(c)-loaded)/T.weight(x.k))):Infinity));
  const reason=guest?(review?.error||(!x.detail?"未報價":x.detail.listed?"已列單":x.detail.reason+"不足")):!x.n?'無庫存':buy&&((guest?h.gold:c.cash)-spent)<x.unit?'可用現銀不足':guest?'庫位不足':'剩餘運力不足';
 const change=value=>`Commerce.adjust(this,${value})`;
 const op=guest?'visitorLine':'order',arg={id:c.id,k:x.k,q:x.q,buy,unit:x.unit};
 const add=button(side+'列單',`Commerce.add(this,${json(op)},${json(arg)})`,'gold',!n);
 return `<div class="flow-deal" data-memory="deal-${c.id}-${buy}-${x.k}-${x.q}"><strong>${esc(item(x.k))} · ${grade(x.q)} ${esc(x.tag||'')}</strong>　${x.unit} 文
 <small>基價 ${I.base(x.k,x.q)} 文 · 現價為基價 ${round(x.unit/I.base(x.k,x.q)*100)}% · 重 ${T.weight(x.k)} · 現有 ${x.detail?.stock??x.n}${guest&&!buy?' · 配額 '+(x.detail?.quota??0):''} · 可${side} ${n}${!n?' · ! '+esc(reason):''}</small>
 <input aria-label="${side}件數滑桿" type="range" min="${n?1:0}" max="${n}" value="${n?1:0}" oninput="${change('this.value')}">
 <div class="flow-qty">${[-5,-1,0,1,5].map(i=>i?button((i>0?'+':'')+i,change('null,'+i),'ghost',!n):`<input aria-label="${side}${esc(item(x.k))}" type="number" min="${n?1:0}" max="${n}" value="${n?1:0}" onclick="this.select()" oninput="if(this.value)this.closest('.flow-deal').querySelector('input').value=this.value" onchange="${change('this.value')}">`).join('')+button('全部',change(n),'ghost',!n)+add}</div></div>`
 }).join('')+'</div></div>'
}
const next=(t,n=1)=>act(t,{type:'next',n},'gold',!!g.ready?.[v.id]);
function settlementLog(c){
 return (c.settlements||[]).slice().reverse().map(s=>'<details class="ec-receipt"><summary>第 '+Number(s.day)+' 日 · '+esc(town(s.city))+' · 交割後 '+money(s.cash)+' 文 · 餘單 '+s.rows.filter(r=>r.filled<r.wanted).length+' 項</summary>'+
  s.rows.map(r=>row((r.buy?'買入':'賣出')+' · '+item(r.k)+' · '+(r.q?grade(r.q):'不限品質')+' · 成交 '+Number(r.filled)+' / '+Number(r.wanted),
   (r.buy?'支出 ':'收入 ')+money(r.cash)+' 文'+(r.filled<r.wanted?'<small>未成交 '+(r.wanted-r.filled)+' · '+esc(r.why.join('、'))+'</small>':''))).join('')+'</details>').join('')
}
function dealColumns(c,h,guest=false,review){
 const id=(guest?'guest':'team')+c.id,which=d.dealTabs?.[id]||'buy',lines=guest?d.cart:c.orders;
 const net=I.sum(lines.map(o=>(o.buy?-1:1)*o.n*(o.unit??o.limit)));
 const summary=lines.length+' 項 · '+(guest?'當面交割':'次日估計')+' '+money(net)+' 文';
 return '<div class="deal-columns" data-side="'+which+'"><div class="deal-side">'+
  ['buy','sell'].map((side,i)=>cmd(i?'賣出':'買入','dealTab',[id,side],side===which?'gold':'ghost')).join('')+'<span>'+summary+'</span></div>'+
  duo(tradePanel(c,h,true,guest,review),tradePanel(c,h,false,guest,review))+'</div>'
}
function pier(c){
 const id=c.id,host=E.isVillage(g,c.city),m=g.markets[c.city],pending=!!c.orders.length;
 const home=T.travelDays(g,c,c.city,v.home),room=c.endurance-home;
 const order=c.orders.map(o=>row((o.buy?'買入':'賣出')+' · '+grade(o.q)+item(o.k)+' × '+o.n,o.limit+' 文／件 · '+money(o.limit*o.n)+' 文')).join('');
 const dest=select('dest','下一站',routeOptions(E.anchor(g,c.city),c.city)),days=T.travelDays(g,c,c.city,d.dest),reserve=T.travelDays(g,c,d.dest,v.home)+1;
 return tile(esc(town(c.city))+' · '+(host?'村口交易所':E.marketNames[m.mood]),(host?note('依對方商棧公開的條件成交。'):note('盛產 '+tags(m.low,'green')+'　緊缺 '+tags(m.high,'red')))+
 (room>0?dealColumns(c,c):note('只夠回程，請補給或返村。',true))+
 (pending?order+row(act('撤回貨單',{type:'t.cancel',id}),next('下一日交割')):note('列單後次日交割，依當時行情與配額結算。可在出發前撤回。')),
 act('記錄為商路',{type:'t.remember',id}))+
 tile('整備與轉進',duo(dest+note('前往需 '+days+' 日，另留 '+reserve+' 日停靠及返程。')+
 act('轉往下一站',{type:'t.sail',id,to:d.dest},'',pending||days+reserve>c.endurance)+act('返村 · '+home+' 日',{type:'t.sail',id,home:true},'gold',pending),
 grid(num('more','追加補給日數',1,1,90)+cmd('封存補給','restock',id,'ghost',pending))+note('每日從貨艙取 '+c.people+' 糧、'+(c.p.ox+c.p.horse*2)+' 草，另留 '+c.wage+' 文旅費。')+(host?'':row('持有 '+(v.trade.links[c.city]?.capital||0)+' 份 · 可投 '+(12-m.capital)+' 份',act('入股 500 文',{type:'t.invest',id,n:1},'ghost',pending||m.capital>=12||c.cash<500)))))
}
function team(c){
 const id=c.id,leg=c.legs[0],status=c.city?esc(town(c.city))+'停靠中':(c.homeward?'返村':'前往'+esc(town(leg.to)))+' · '+c.left+' 日';
 const cargo=entries(c.cargo).filter(([,n])=>n>0).map(([k])=>{
  const s=(c.locked[k]?'已保 · ':'')+item(k)+'　'+I.qualityText(c,k);
  return c.city&&!c.auto?act(s,{type:'t.lock',id,key:k},c.locked[k]?'':'ghost',c.orders.some(o=>o.k===k)):'<span class="ec-tag">'+s+'</span>'
 }).join('');
 return settlementLog(c)+tile(esc(c.title)+' · '+status,(c.city?'':`<div class="tr-progress"><b style="width:${round((1-c.left/leg.days)*100)}%"></b></div>`)+
  button('追蹤／取消', 'UI.watch('+json('t'+id)+')')+row('<b>負重 '+T.freight(c)+' / '+c.cap+'　·　補給 '+c.endurance+' 日</b><small>封存 '+c.food+' 糧、'+c.feed+' 草、'+c.roadFund+' 文</small>','<b>現銀 '+money(c.cash)+' 文</b>')+
  note((c.hero>=0?esc(v.heroes[c.hero].name)+' · ':'')+c.people+' 人 · 牛 '+c.p.ox+' · 馬 '+c.p.horse+' · 護衛 '+c.guard+' · 每日遇襲率 '+(T.chance(c)*(Village.effective(v,'closed_border')?50:100)).toFixed(2)+'%')+
  (cargo||note('貨艙空置'))+(c.auto?row('委任 · '+(c.p.trips||'循環')+' 趟　'+c.p.route.map((s,j)=>j===c.phase?'<b>'+esc(town(s.to))+'</b>':esc(town(s.to))).join(' → '),
   act(c.takeover?'待接手':'接手經商',{type:'t.pauseRoute',id},'ghost',c.takeover||c.homeward||c.turnBack)+act('本趟後停止',{type:'t.endLoop',id},'ghost',c.p.trips===1)+act('提早返村',{type:'t.turnBack',id},'ghost',c.homeward||c.turnBack)):c.city&&cargo?note('點選貨物可保貨或解除。保貨後禁止出售與轉作補給，仍可能遇劫。'):''),
  c.city&&!c.auto?'':next('行至事件',30))+(c.city&&!c.auto?pier(c):'')
}
function manual(){
 const list=v.trade.teams.filter(c=>c.manual);
 if(d.mid==null)d.mid=(list.find(c=>c.city&&!c.auto)||list[0])?.id??0;
 const active=list.find(c=>c.id===d.mid);
 const buttons=list.length?'<div class="ec-tabs">'+list.map(c=>cmd(esc(c.title||'第 '+c.id+' 隊')+(c.auto?' · 委任':c.city?' · 到站':''),'mid',c.id,c===active?'ec-chosen':'ghost')).join('')+cmd('＋ 另組商隊','mid',0,!active?'ec-chosen':'ghost')+'</div>':'';
 if(d.mid&&!active){
  const r=e.results.find(x=>x.team===d.mid);
  return buttons+tile('商隊 #'+Number(d.mid)+' · 已結束',note(r?esc(r.title)+' · 第 '+r.day+' 日返村，現金收支 '+money(r.net)+' 文。':'原隊已不在外，請重新選隊。')+cmd('查看帳簿','switch',['page','ledger'])+cmd('另組商隊','mid',0))
 }
 return buttons+(active?active.modern?team(active):T.manualTeam(g,v,active,UI.ui.tPrefs||{}):make())
}
function cart(title,op,disabled=false){
 const bill=I.sum(d.cart.map(x=>x.unit?x.n*x.unit*(x.buy?-1:1):0));
 let preview='';
 if(op==='visit'&&d.cart.length){
  const review=E.visitPreview(g,v,{id:d.person,place:d.place,lines:d.cart});
  disabled=disabled||!!review.error;
  preview=note(esc(review.error||review.summary),!!review.error)+review.rows.map((s,i)=>row(esc(s),cmd('↑','moveLine',[i,-1],'ghost',!i)+cmd('↓','moveLine',[i,1],'ghost',i===d.cart.length-1))).join('')
 }
 if(op==='transfer'&&d.cart.length){
  try{preview=note('調撥後　'+E.transferPreview(v,{from:d.from,to:d.to,lines:d.cart}))}
  catch(err){preview=note(esc(err.message),true);disabled=true}
 }
 return '<div class="deal-cart">'+tile(title+' · '+d.cart.length+' 項',preview+d.cart.map((x,j)=>packLine(x,j,'cart')).join('')||note('逐項列單，再一次確認。'),
  (op==='visit'?'收支 '+money(bill)+' 文　':'')+undoButton('cart',d.cart)+cmd('清空','clear','cart')+cmd('確認'+(op==='visit'?'交易':'調撥'),op,'','gold',!d.cart.length||disabled))+'</div>'
}
function visitors(){
 const list=e.visitors;
 if(d.person!=null&&!list.some(x=>x.id===d.person)){
  const old=d.cart.map(x=>row((x.buy?'買入':'賣出')+' · '+item(x.k)+' '+grade(x.q),x.n+' 件 × '+money(x.unit)+' 文')).join('');
  return tile('來訪商隊 #'+Number(d.person)+' 已離村',note('原貨單僅供查閱，不能轉交其他商隊。')+old+
   list.map(c=>cmd('切換至 '+town(c.origin)+' #'+c.id,'switch',['person',c.id])).join('')+
   cmd('返回來訪清單','switch',['person',null]))
 }
 const head=tile('來訪商隊',note('到村先撮合掛單，再開放現貨交易兩日。各隊的現金、載重與貨量獨立。')+
  (list.length?grid(select('person','來訪商號',list.map(c=>[c.id,town(c.origin)+' · 第 '+c.depart+' 日離開']))+select('place','收付款庫房',places.slice(0,2))):note('今日沒有行商駐村。'))+
  e.transit.filter(c=>!c.returning).map(c=>'<span class="ec-tag">'+esc(town(c.origin))+' · 第 '+c.arrive+' 日抵村</span>').join(''),
  act(e.notify?'抵村暫停 · 開':'抵村暫停 · 關',{type:'t.notice'}));
 const c=list.find(x=>x.id===d.person);if(!c)return head;
 const h=I.hold(v,d.place);
 const review=E.visitPreview(g,v,{id:c.id,place:d.place,lines:d.cart});
 return head+tile(esc(town(c.origin))+' · 當面交割',row('我方 '+money(h.gold)+' 文 · 餘位 '+I.free(v,d.place),'行商 '+money(c.cash)+' 文 · 空載 '+(c.cap-T.freight(c)-c.packed))+
 (c.fleet?note('出發時調用 '+c.fleet.carts+' 車、'+c.fleet.ox+' 牛、'+c.fleet.people+' 人。扣除往返糧草 '+c.fleet.food+' 後，可載貨 '+c.cap+'。'):'')+
 dealColumns(c,h,true,review)+note('收購 '+tags(keys(c.want),'red')))+cart('往來貨單','visit')
}
function inventory(which){
 const h=I.hold(v,which),wait=e.waiting?.[which];
 const list=bag=>keys(bag.stock).filter(k=>bag.stock[k]).map(k=>row(item(k)+' × '+bag.stock[k],I.qualityText(bag,k))).join('');
 const pending=wait&&list(wait);
 return '<details><summary>'+E.places[which]+'清冊</summary>'+(list(h)||note('庫中無貨'))+(pending?'<b>待卸</b>'+pending:'')+'</details>'
}
function bankText(which){
 const h=I.hold(v,which);
 return '<b>'+E.places[which]+' · '+money(h.gold)+' 文</b><small>餘位 '+I.free(v,which)+' / '+I.capacity(v,which)+(which==='post'?'　掛單占位 '+I.locked(v):'')+'</small>'
}
function banks(){
 const {from,to}=d,h=I.hold(v,from),t=I.hold(v,to);
 const a=grid(select('from','調出庫房',places)+cmd('互換','swap')+select('to','調入庫房',places.filter(([k])=>k!==from)));
 const mode=d.bankMode||'manual';
 const header=tabs(mode,{manual:'手動調撥',rules:'每日補庫 · '+e.rules.length},'bankMode')+a;
 const choose=select('moveKey','調撥項目',stockList(h,true));
 const k=d.moveKey,q=k==='gold'?'':select('moveQ','調撥品質',qualities);
 const selectRule=select('ruleKey','補貨項目',[['gold','銅錢'],...goods]);
 const show=b=>k==='gold'?'':note(item(k)+' · '+I.qualityText(b,k));
 if(mode==='manual')return header+tile('分庫管理',duo(bankText(from)+freight(from,'cart')+show(h)+inventory(from),bankText(to)+freight(to,'cart',true)+show(t)+inventory(to))+grid(choose+q+num('moveN','調撥數量',1,1,1e8)+cmd('加入貨單','move','',''))+
  note('村庫供民生與工坊，商棧供交易所。啟用軍營專庫後，招兵、換裝、治療和遠征改用軍營，日常軍餉仍由村庫出。'),
  act(e.army?'已用軍營 · 切回村庫':'啟用軍營專庫',{type:'t.armyBank'}))+
  cart('調撥貨單','transfer');
 return header+tile('每日補庫 · '+E.places[from]+' → '+E.places[to],grid(selectRule+(d.ruleKey==='gold'?'':select('ruleQ','補貨品質',qualities))+num('low','調入庫低於',10,1,1e8)+num('goal','補至',30,1,1e8)+num('keep','調出庫保留',10,0,1e8))+
  note('每日依順序執行，缺貨會分次補足。當日調入的商品不再轉送。')+e.rules.map((r,i)=>{
   const btn=(s,op,off=false)=>act(s,{type:'t.ruleAction',id:r.id,op},'ghost',off);
   return row('<b>'+E.places[r.from]+' → '+E.places[r.to]+'　'+item(r.k)+(r.k==='gold'?'':' · '+grade(r.q))+'</b><small>低於 '+r.low+' 補至 '+r.target+' · 留 '+r.keep+' · 已調 '+r.total+(r.last?' · 第 '+r.last+' 日':'')+'</small>',btn('上移','up',!i)+btn(r.on?'暫停':'恢復','toggle')+btn('移除','remove'))
  }).join(''),cmd('新增規則','rule','',''))
}

function limitNote(){
 const {ask:p,side:buy,piece:n,postKey:k,postQ:q}=d;
 if(!k)return '';
 const x=E.limit(k,q||2,!!buy,p);
 return note('商棧現貨 '+I.count(e.post,k,q)+' 件 · '+(q?grade(q):'普通')+'基價 '+(+I.base(k,q||2).toFixed(2))+' 文　'+(!p?'不設限價':(q?'':'普通品')+(buy?'最高收購 ':'最低出售 ')+x+' 文／件')+
 (d.mode==='fixed'?' · 預留 '+(buy?money(n*x)+' 文與 '+n+' 個倉位':n+' 件實貨'):' · 來訪時依實際庫存執行'))
}
function exchange(){
 const fixed=d.mode==='fixed',buy=!!d.side;
 const pick=select('postKey','掛單商品',goods)+select('postQ','掛單品質',qualities.slice(fixed?1:0));
 const amount=(fixed?'':num('trigger',buy?'低於此量買入':'高於此量賣出',buy?10:100,1))+num('piece',fixed?'掛單件數':buy?'補至數量':'保留數量',fixed?10:50,fixed||buy?1:0)+num('ask',buy?'最高買價 %':'最低賣價 %',fixed?100:0,fixed?1:0,500);
 const panel=tile('村口交易所',bankText('post')+tabs(d.mode,{fixed:'定量掛單',auto:'庫存條件'},'mode')+
 grid(select('side','方向',[[1,'掛買'],[0,'掛賣']])+pick)+grid(amount)+
 '<div id="ec-price">'+limitNote()+'</div>'+row(fixed?'同一商品可分價、分量掛單，撤單退回餘額。':'庫存單可設 0% 隨市，盟村依品質基價成交。',cmd('公開掛單','post','','gold')),
 cmd('調撥錢貨','switch',['page','banks']));
 const book=tile('公開貨單 · '+e.orders.length+' / '+E.maxOrders(v),e.orders.map(o=>row('<b>'+(o.buy?'收購':'出售')+' · '+grade(o.q)+item(o.k)+'</b>　'+(o.any?'隨市':o.pct+'%')+'<small>'+(o.auto?(o.buy?'低於 '+o.trigger+' 補至 ':'高於 '+o.trigger+' 留 ')+o.n+(o.active?' · 執行中':''):'待成交 '+o.left+' / '+o.n+(o.reserve?' · 預留 '+money(o.reserve)+' 文':''))+' · 已成交 '+o.done+(o.auto?' · 自動單未預扣':o.buy?' · 撤單退 '+money(o.reserve)+' 文':' · 已扣貨，撤單退 '+o.left+' 件')+'</small>',act('撤單',{type:'t.withdraw',id:o.id}))).join('')||note('來訪商隊抵村會自動撮合。盟村玩家可派商隊前來交割。'));
 return panel+book+g.players.filter(h=>v!==h).map(h=>tile(esc(h.name)+' · 盟村掛單',h.econ.orders.map(o=>row((o.buy?'收購':'出售')+' · '+grade(o.q)+item(o.k),(o.any?'隨市':o.pct+'%')+' · '+(o.auto?'依庫存':'餘 '+o.left))).join('')||note('暫無掛單'))).join('')
}
function overview(){
 const pick=select('scan','查找盛產、緊缺與名產',[['all','全部商品'],...goods]);
 const rows=routeOptions(v.home).filter(([id])=>g.towns[id]).map(([id])=>{
  const m=g.markets[id],owned=keys(g.economy.fame).filter(k=>g.economy.fame[k].owner===id);
  const local=id===v.home||v.trade.teams.some(c=>c.city===id),k=d.scan;
  const demand=local?m.high:g.towns[id].shortage||[];
  const intel=e.intel[id]?.[0],prices=k==='all'?null:local?[T.ask(g,id,k),T.bid(g,v,id,k),T.supply(m,k),T.quota(m,k,v)]:intel?.prices?.[k];
  if(k!=='all'&&!prices&&!m.low.includes(k)&&!demand.includes(k)&&!owned.includes(k))return '';
  const quote=k==='all'?'':prices?'<small>'+item(k)+' · '+(local?'當地現報':'第 '+intel.day+' 日')+' · 買 '+(prices[2]?prices[0]+' 文':'無貨')+' / 售 '+(prices[3]?prices[1]+' 文':'無額度')+' · 供貨 '+prices[2]+' · 收購 '+prices[3]+'</small>':'<small>尚無此品報價</small>';
  const report=e.intel[id]?.[0],state=local?E.marketNames[m.mood]:report?E.marketNames[report.mood]+' · 第 '+report.day+' 日':'未查探';
  return row('<b>'+esc(town(id))+'</b> · '+state+'<small>盛產 '+tags(m.low,'green')+'　緊缺 '+tags(demand,'red')+(owned.length?'　名產 '+tags(owned):'')+'</small>'+quote,cmd('查閱','look',id)+(k==='all'?'':cmd('帶入商路','routeQuote',[id,k])))
 }).join('');
 return '<details class="ec-index" '+(d.compare?'open':'')+' ontoggle="Commerce.compare(this.open)"><summary>各城產銷一覽</summary>'+pick+'<div class="ec-scroll">'+(rows||note('各地暫無紀錄。'))+'</div></details>'
}
function market(){
 const city=select('city','查閱城鎮',routeOptions(v.home).filter(([id])=>g.towns[id]));
 const id=d.city,t=g.towns[id],m=g.markets[id],link=v.trade.links[id],records=e.intel[id]||[],r=records[0];
 const local=id===v.home||v.trade.teams.some(c=>c.city===id),mood=local?m:r,trend=mood?.trend;
 const status=mood?(E.marketNames[mood.mood]||'平穩')+(mood.mood==='fashion'&&trend?' · '+item(trend):''):'尚無消息';
 const forecast=link?.capital||local?'下季風聲 · '+E.marketNames[t.forecast.mood]+(t.forecast.trend?' · '+item(t.forecast.trend):''):'入股或親訪後可聽聞下季行情。';
 const list=local?[...new Set([...m.low,...m.high,...keys(m.secondary?m.batches:{}),...keys(m.in),...keys(m.out),...T.offers(g,v,id)])]:keys(r?.prices||{});
 const rows=list.map(k=>{
  const [a,b,s,n,state]=local?[T.ask(g,id,k),T.bid(g,v,id,k),T.supply(m,k),T.quota(m,k,v),E.state(m,k)]:r.prices[k];
  const old=records.find(x=>x.day<(local?g.day:r.day)&&x.prices[k])?.prices[k];
  const arrow=old&&old[0]!==a?(old[0]<a?' ↑':' ↓'):'';
  return `<tr><td>${cmd(esc(item(k)),'draftGood',k)}</td><td class="${state==='盛產'?'ec-green':state==='一般'?'':'ec-red'}">${state}</td><td>${s?a+arrow:'—'}</td><td>${n?b:'—'}</td><td>${s}</td><td>${n}</td></tr>`
 }).join('');
 return tile('四方商報',duo(city,'<b>'+status+'</b><small>'+forecast+'</small>')+row('盛產',tags(m.low,'green'))+row('緊缺',tags(local?m.high:t.shortage||[],'red'))+overview()+
 note('持股 '+(link?.capital||0)+' 份 · 影響力 '+round(T.share(v,id)*100)+'% · '+(local?'當地現報':r?'第 '+r.day+' 日留存，距今 '+(g.day-r.day)+' 日':'到站後記錄行情。')))+
 (rows?tile('普通品參考價 · 文／件',note('點商品帶入委任草稿。箭頭為與上回進貨價比較。市況、戰事、大宗買賣與入股會改變實際報價。')+
 '<div class="ec-scroll"><table><thead><tr><th>商品</th><th>市況</th><th>買入</th><th>售出</th><th>貨量</th><th>收購額度</th></tr></thead><tbody>'+rows+'</tbody></table></div>'):'')
}
function quality(){
 const owners=[...new Set(values(g.economy.fame).map(x=>x.owner))];
 const filters=grid(select('filter','範圍',[['all','全部商品'],['local','本村生產過'],['crown','已定名產'],['open','尚可角逐']])+select('cat','分類',[['all','全部類別'],...entries(Data.cats)])+select('origin','名產地',[['all','全部產地'],...owners.map(id=>[id,town(id)])]));
 const rows=keys(Data.items).filter(k=>(d.origin==='all'||g.economy.fame[k]?.owner===d.origin)&&(d.cat==='all'||Data.items[k].cat===d.cat)&&(d.filter==='all'||(d.filter==='local'?e.skills[k]:d.filter==='crown'?g.economy.fame[k]:!g.economy.fame[k]))).sort((a,b)=>(e.skills[b]?.level||0)-(e.skills[a]?.level||0)).map(k=>{
  const s=e.skills[k]||I.newSkill(),lord=g.economy.fame[k],days=s.first?min(g.day-s.first,30):0;
  const best=values(g.towns).filter(t=>t.mills[k]).sort((a,b)=>b.mills[k].level-a.mills[k].level)[0];
  return `<tr><td><b>${item(k)}</b><small>${I.base(k)} 文</small></td><td>${s.level} 級<small>${s.made} 件</small></td><td>${s.five} / ${I.needFive(k)}<small>${min(3,s.days)} 次 · ${days} 日</small></td><td>${lord?'<b class="ec-red">'+esc(town(lord.owner))+'</b><small>'+(lord.day?'第 '+lord.day+' 日':'開局名產')+'</small>':'未定'+(best?'<small>'+esc(best.name)+' '+floor(best.mills[k].level)+' 級</small>':'')}</td></tr>`
 }).join('');
 return tile('天下名產 · '+keys(g.economy.fame).length+' / '+goods.length,qualities.slice(1).map(([q,t])=>'<span class="ec-tag">'+t+' '+I.rates[q]+'%</span>').join('')+
 note('品質影響基價與加工原料。持續生產提升熟練，達 100 級、累積足量極品、至少三個生產日且首產滿三十日，即可競得名產。一品一地，本局永久獨占。')+
 note('生產看技術、工具與熟練度。工坊依投入原料平均階級上下浮動一階，名產作五階計，燃料不列入。')+filters+
 '<div class="ec-scroll"><table><thead><tr><th>品名與基價</th><th>本村熟練</th><th>極品進度</th><th>名產歸屬</th></tr></thead><tbody>'+rows+'</tbody></table></div>')
}
function ledger(){
 const names=[...new Set(e.results.map(r=>r.title))],days=[...new Set(e.results.map(r=>r.day))];
 const ref=r=>r.contract?'採購 #'+r.contract:r.request?'求援 #'+r.request:r.fleet?'商路 #'+r.fleet:'';
 const references=[...new Set(e.results.map(ref).filter(Boolean))],trips=[...new Set(e.results.map(r=>r.trip).filter(Boolean))];
 const filters=grid(select('tripTeam','商隊',[['','全部商隊'],...names.map(n=>[n,n])])+select('tripDay','返村日',[['','全部日期'],...days.map(n=>[String(n),'第 '+n+' 日'])])+select('tripRef','案號或商路',[['','全部案號'],...references.map(n=>[n,n])])+select('tripNumber','趟次',[['','全部趟次'],...trips.map(n=>[String(n),'第 '+n+' 趟'])]));
 const recent=e.results.map((r,i)=>({r,i})).filter(({r})=>(!d.tripRef||ref(r)===d.tripRef)&&(!d.tripNumber||r.trip===+d.tripNumber)&&(!d.tripTeam||d.tripTeam===r.title)&&(!d.tripDay||+d.tripDay===r.day));
 return tile('商旅損益',filters+row('商隊累計現金 '+money(v.trade.net)+' 文','村口與行商收支 '+money(e.exchange||0)+' 文')+
 note('估計損益按品質基價計入貨物和糧草變化，加回入股本金。現金收支另列，安置費由村庫負擔。')+
 (recent.map(({r,i})=>row('<b>'+esc(r.title)+(r.team?' #'+Number(r.team):'')+(ref(r)?' · '+esc(ref(r)):'')+(r.trip?' · 第 '+r.trip+' 趟':'')+' · 第 '+r.day+' 日返村</b>'+settlementLog(r)+'<small>'+r.days+' 日 · 進貨 '+r.buy+' · 銷貨 '+r.sales+' · 旅費 '+r.fee+' · 入股 '+r.capital+' · 遇襲 '+r.loss+'</small>','估計 '+money(r.margin)+' 文<small>現金 '+money(r.net)+' 文</small>'+cmd('帶回此趟商路','past',i))).join('')||'沒有符合的返村紀錄'))+tile('國家採購與常設商路',note('國家採購依城池驗收，常設商路由商隊自行往返。')+button('查看採購與核銷','UI.funds()')+cmd('常設商路','switch',['page','fleet']))+T.journal(g,v)
}

const replacedPlans=new WeakMap(),routeEdits=new WeakMap();
function saveRoute(){
 routeEdits.set(d.plan,{route:structuredClone(d.plan.route),stop:d.stop})
}
function switchPlan(p,edit=null){
 const prev=d[p.auto?'commission':'personal'];
 if(prev)replacedPlans.set(d,{...(replacedPlans.get(d)||{}),[p.auto]:prev});
 d.plan=structuredClone(p);d.stop=0;d.edit=edit;d.mid=0;
 d.page=p.auto?'auto':'manual';d[p.auto?'commission':'personal']={plan:d.plan,edit};
}
// 只移除本次送出的原列。等候主機期間，換頁、改量或重建的草稿仍屬於玩家。
const submitted=new WeakMap();
const undoLists=new WeakMap();
function checkpoint(lines){undoLists.set(lines,lines.slice())}
function undoButton(kind,lines){return cmd('復原上次編輯','undo',kind,'ghost',!undoLists.has(lines))}
function submitCart(type,params){
 syncCart();
 const a={type,...params,lines:d.cart.map(l=>({...l}))};
 submitted.set(a,{cart:d.cart,rows:new Set(d.cart)});
 return UI.act(a)
}
function run(op,x){
 if(op==='undo'){
  const lines=x==='march'?UI.ui.marchLines:x==='load'?d.plan.load:x==='stop'?d.plan.route[d.stop||0].list:d.cart;
  const saved=undoLists.get(lines);
  if(saved){if(x==='stop')routeEdits.delete(d.plan);lines.splice(0,lines.length,...saved);undoLists.delete(lines);UI.refresh()}
  return
 }
 if(op==='freight'){
  const [mode,k,q,reverse,value,cap]=x,n=max(0,min(cap,floor(value)));
  if(!Number.isInteger(value)||value>cap||value<0)UI.toast('可用 '+cap+'，已調整為 '+n);
  const lines=mode==='march'?UI.ui.marchLines:mode==='load'?d.plan.load:d.cart;
  const next=lines.filter(l=>l.k!==k||l.q!==q||!!l.reverse!==reverse);
  if(n)next.push(reverse?{k,q,n,reverse}:{k,q,n});
  if(next.length>32)return UI.toast('每張貨單最多 32 項');
  checkpoint(lines);
  lines.splice(0,lines.length,...next);
  return UI.refresh()
 }
 const p=d.plan,s=p.route[d.stop||0],act=a=>UI.act({type:'t.'+op,...a});
 const quantity=val=>I.integer(val,1,99999);
 if(['up','line'].includes(op)||op==='remove'&&x[0]==='stop')routeEdits.delete(p);
 switch(op){
  case 'switch':{
   const [key,k]=x;
   if(key==='page'){

    const auto=k==='auto',b=d[auto?'commission':'personal'];
    if(k==='manual'||auto){d.plan=b?.plan||blank(auto);d.edit=b?.edit;d.stop=b?.stop||0}
    if(k==='manual')d.mid=null;
    d.page=k;UI.refresh(true);return
   }
   return set(key,k)
  }
  case 'routeQuote':d.city=x[0];return run('draftGood',x[1]);
  case 'draftGood':{
    d.routeGood=x;
    const plan=d.plan.auto?d.plan:d.commission?.plan;
    const j=plan?.route.findIndex(t=>t.to===d.city)??-1;
    run('switch',['page','auto']);if(j<0&&d.plan.route.length===1&&!d.plan.route[0].list.length&&!d.edit&&d.plan.route[0].to===v.home){d.plan.route[0].to=d.city;d.stop=0}
    else d.stop=j>=0?j:0;UI.refresh(true);
    return UI.toast(j>=0?'已帶入該站，請設定限價及數量':'已帶入商品，請選擇交易站。尚未列單')
   }
  case 'look':d.city=x;return UI.refresh(true);
  case 'compose':d.mid=0;d.page='manual';return UI.refresh(true);
  case 'track':d.page='manual';d.mid=x;return UI.refresh(true);
  case 'mid':d.mid=x;break;
  case 'shiftStop':{
   const j=d.stop+x;if(!p.route[j])return;
   saveRoute();
   [p.route[d.stop],p.route[j]]=[p.route[j],p.route[d.stop]];
   d.stop=j;break
  }
  case 'stop':d.stop=x;break;
  case 'addStop':saveRoute();p.route.push({to:routeOptions(v.home,p.route.at(-1).to)[0][0],list:[],invest:0});d.stop=p.route.length-1;break;
  case 'delStop':saveRoute();p.route.splice(d.stop,1);d.stop=max(0,d.stop-1);break;
  case 'load':
   if(p.load.length>=32)return UI.toast('每張貨單最多 32 項');
   if(!quantity(d.packN))return UI.toast('請輸入裝載件數');
   checkpoint(p.load);p.load.push({k:d.packKey,q:d.packQ,n:d.packN});break;
  case 'clear':{const lines=x==='load'?p.load:d.cart;if(lines.length){checkpoint(lines);lines.length=0}break}
  case 'remove':{const lines=x[0]==='stop'?s.list:x[0]==='load'?p.load:d.cart;checkpoint(lines);lines.splice(x[1],1);break}
  case 'up':checkpoint(s.list);[s.list[x],s.list[x-1]]=[s.list[x-1],s.list[x]];break;
  case 'line':
   if(s.list.some(l=>l.k===d.routeGood))return UI.toast('本站此商品已有貨單，請先移除舊項');
   if(!quantity(d.amount)||!I.integer(d.percent,1,500))return UI.toast('請檢查數量及限價');
   checkpoint(s.list);
   s.list.push({k:d.routeGood,q:d.routeQ,n:d.amount,pct:d.percent,buy:!!d.action});break;
  case 'undoPlan':{
   const old=replacedPlans.get(d)?.[x];if(!old)return;
   delete replacedPlans.get(d)[x];
   d.plan=old.plan;d.edit=old.edit;d.stop=old.stop||0;return UI.refresh(true)
  }
  case 'undoRoute':{
   const old=routeEdits.get(p);if(!old)return;
   p.route=old.route;d.stop=old.stop;routeEdits.delete(p);break
  }
  case 'new':switchPlan(blank(x));return UI.refresh(true);
  case 'edit':switchPlan(e.fleet.find(f=>f.id===x).plan,x);return UI.refresh(true);
  case 'past':if(d.commission?.plan&&!confirm('套用此趟商路會取代目前未送出的委任草稿。繼續？'))return;switchPlan(e.results[x].plan);return UI.refresh(true);
  case 'save':case 'copy':return UI.act({type:'t.savePlan',plan:structuredClone(p),...(d.edit&&op==='save'?{id:d.edit}:{})});
  case 'launch':return act({plan:structuredClone(p),...(d.edit?{id:d.edit}:{})});
  case 'amount':return set(x[0],x[1]);
  case 'order':return act({id:x.id,key:x.k,buy:x.buy,q:x.q,n:x.n??(x.buy?d.takeN:d.sellN),limit:x.unit});
  case 'visitorLine':{
   const n=x.n??(x.buy?d.takeN:d.sellN);
   if(!quantity(n))return UI.toast('請輸入件數');
   if(d.cart.some(l=>x.k===l.k&&x.q===l.q))return UI.toast('此貨已列單，請先移除舊項');
   checkpoint(d.cart);
   d.cart.push({k:x.k,q:x.q,n,buy:x.buy,unit:x.unit});break
  }
  case 'restock':return act({id:x,n:d.more});
  case 'dealTab':(d.dealTabs??={})[x[0]]=x[1];break;
  case 'moveLine':{
   const [i,step]=x,j=i+step;if(!d.cart[j])return;
   checkpoint(d.cart);[d.cart[i],d.cart[j]]=[d.cart[j],d.cart[i]];break
  }
  case 'visit':return submitCart('t.visit',{id:d.person,place:d.place});
  case 'swap':[d.from,d.to]=[d.to,d.from];syncCart();break;
  case 'move':
   if(d.cart.length>=32)return UI.toast('每張貨單最多 32 項');
   if(!I.integer(d.moveN,1,1e8))return UI.toast('請輸入調撥數量');
   checkpoint(d.cart);
   d.cart.push({k:d.moveKey,q:d.moveKey==='gold'?0:d.moveQ,n:d.moveN});break;
  case 'transfer':return submitCart('t.transfer',{from:d.from,to:d.to});
  case 'rule':return act({from:d.from,to:d.to,k:d.ruleKey,q:d.ruleKey==='gold'?0:d.ruleQ,low:d.low,target:d.goal,keep:d.keep});
  case 'post':return act({k:d.postKey,q:d.postQ,buy:!!d.side,pct:d.ask,n:d.piece,auto:d.mode!=='fixed',trigger:d.trigger??0})
 }
 UI.refresh()
}
function done(a,world){
 const ui=UI.ui,desk=ui.desk;
 if(!desk)return;
 const sent=submitted.get(a);
 if(sent){
  const {cart,rows}=sent;
  undoLists.delete(cart);
  for(let i=cart.length-1;i>=0;i--)if(rows.has(cart[i]))cart.splice(i,1);
  submitted.delete(a)
 }
 if(a.type==='t.launch'||a.type==='t.savePlan'){
  const auto=!!a.plan?.auto;
  if(replacedPlans.has(desk))delete replacedPlans.get(desk)[auto];
  const editing=desk[auto?'commission':'personal'];
  if(editing&&JSON.stringify(editing.plan)!==JSON.stringify(a.plan))return;
  routeEdits.delete(desk[auto?'commission':'personal']?.plan);
  desk.page=a.type==='t.launch'?'manual':'fleet';desk.mid=a.type==='t.launch'?world?.caravanId:null;
  if(a.plan?.auto??desk.plan?.auto){desk.commission=null;desk.edit=desk.personal?.edit;desk.plan=desk.personal?.plan||blank(false);desk.stop=0}
  const pane=document.getElementById('paper');if(pane)pane.scrollTop=0
 }
}
function view(world,owner,ui){
 g=world;v=owner;e=v.econ;
 d=ui.desk??={page:'manual',from:'home',to:'post',place:'home',cart:[],mode:'fixed',side:1,stop:0,postQ:2,city:v.home,plan:blank(false)};
 const pref=ui.tPrefs;
 if(pref?.tab==='direct'){d.page=pref.page;if(pref.postKey&&Object.hasOwn(Data.items,pref.postKey))chooseOrder('postKey',pref.postKey);if(pref.scan){d.scan=pref.scan;d.compare=true}if(pref.from||pref.moveKey)d.bankMode='manual';if(pref.moveKey)d.moveKey=pref.moveKey;if(pref.from&&Object.hasOwn(E.places,pref.from)){d.from=pref.from;if(d.to===d.from)d.to=d.from==='home'?'post':'home'}if(pref.to&&Object.hasOwn(E.places,pref.to)&&pref.to!==d.from)d.to=pref.to;if(pref.person!=null)d.person=pref.person;delete ui.tPrefs}
 else if(pref?.tab==='market'){d.page='market';d.city=pref.place||d.city;delete ui.tPrefs}
 else if(pref){d.page='manual';d.mid=pref.mid??null;delete pref.tab;delete pref.mid;if(!keys(pref).length)delete ui.tPrefs}
 if(d.page==='manual'&&d.plan.auto){d.plan=d.personal?.plan||blank(false);d.edit=d.personal?.edit;d.stop=0}
 if(d.page==='auto'&&!d.plan.auto){d.plan=d.commission?.plan||blank(true);d.edit=d.commission?.edit;d.stop=d.commission?.stop||0}
 if(d.page==='auto'||d.page==='manual')d[d.plan.auto?'commission':'personal']={plan:d.plan,edit:d.edit,stop:d.stop};
 if(d.page==='visitors'&&d.person==null)d.person=e.visitors[0]?.id;
 syncCart()
 const stash=entries(v.trade.stash).filter(([,n])=>n>0).map(([k,n])=>item(k)+' '+n).join('、');
 const pending=entries(e.waiting||{}).map(([k,h])=>{const n=I.sum(values(h.stock));return n?note(E.places[k]+'待卸 '+n+' 件，清出空間後次日入庫。',true):''}).join('');
 const pages={manual:'自主經商',auto:'委任商隊',fleet:'商隊與常設商路',visitors:'來訪商隊'+(e.visitors.length?' '+e.visitors.length:''),exchange:'村口交易所',banks:'庫房調撥',market:'四方商報',quality:'名產圖鑑',ledger:'帳簿'};
 const content={manual,auto:make,fleet,visitors,exchange,banks,market,quality,ledger}[d.page];
 return `<section class="tr ec"><div class="tr-cover"><small>第 ${g.day} 日　／　鄰近 ${esc(town(v.home))}</small><h3>四方商棧</h3><p>在途 ${v.trade.teams.length} / ${2+v.buildings.post+(v.tech.K>=3)+(v.tech.K>=9)}　·　村庫 ${money(v.gold)} 文　·　商棧 ${money(e.post.gold)} 文</p></div>
 ${tabs(d.page,pages)}${Village.effective(v,'closed_border')?note('閉關抑商中，暫停派遣與村口交易，在途遇襲率減半。',true):''}
 ${stash?row('待卸 '+stash,act('卸貨',{type:'t.unload'})):''}${pending}${globalThis.Desk?Desk.merchant(g,v):''}${content()}</section>`
}
// 按住只調整畫面數量，放開才把這次編輯記入草稿。
if(typeof document!=='undefined'&&document.addEventListener){
 let stop=null;
 document.addEventListener('pointerdown',e=>{
  const b=e.target.closest?.('.ec-freight button,.flow-qty button');
  if(!b||e.button!==0||b.disabled||!e.isPrimary||!/^[+-][15]$/.test(b.textContent.trim()))return;
  const row=b.closest('.ec-freight,.flow-deal'),field=row.querySelector('input[type=number]'),slider=row.querySelector('input[type=range]');
  if(!field||!slider)return;
  stop?.(false);
  const step=Number(b.textContent),start=field.value,id=e.pointerId;
  let active=false,timer;
  function move(){
   if(!b.isConnected)return stop?.(false);
   active=true;
   slider.value=+field.value+step;field.value=slider.value;
   timer=setTimeout(move,110)
  }
  function finish(commit){
   clearTimeout(timer);stop=null;
   if(!active||!b.isConnected)return;
   const block=ev=>{ev.preventDefault();ev.stopImmediatePropagation()};
   b.addEventListener('click',block,{capture:true,once:true});
   setTimeout(()=>b.removeEventListener('click',block,true),350);
   if(!commit){field.value=slider.value=start;return}
   if(field.value!==start){field.dataset.edited='yes';field.onchange?.()}
  }
  timer=setTimeout(move,430);
  stop=commit=>{finish(commit);window.removeEventListener('pointerup',up,true);window.removeEventListener('pointercancel',cancel,true);window.removeEventListener('blur',cancel)};
  const up=ev=>{if(ev.pointerId===id)stop?.(true)},cancel=()=>stop?.(false);
  window.addEventListener('pointerup',up,true);window.addEventListener('pointercancel',cancel,true);window.addEventListener('blur',cancel)
 })
}
globalThis.Commerce={view,set,run,done,compare(open){if(d?.page==='market')d.compare=open},
 adjust(el,value,step=0){
  const [slider,field]=el.closest('.flow-deal').querySelectorAll('input');
  slider.value=value??(+field.value+step);field.value=slider.value;field.dataset.edited='yes';
  if(value!=null&&+value>+slider.max)UI.toast('最多可列 '+slider.max+' 件，已依現有庫存、現銀和容量調整')
 },
 add(el,op,arg){
  const field=el.closest('.flow-deal').querySelector('input[type=number]');
  if(!field.value||!field.reportValidity())return UI.toast('請填寫可交易的整數件數');
  run(op,{...arg,n:+field.value})
 },
 march(owner){
 const lines=UI.ui.marchLines??=[];
 return '<details class="ec"><summary>隨軍貨單 · '+lines.length+' 項 · 額外載重 '+I.sum(lines.map(l=>T.weight(l.k)*l.n))+'</summary>'+
 note('另帶貨物與往返軍需分列，班師時卸回原庫。')+
 duo('<b>'+(owner.econ.army?'軍營專庫':'村庫')+'</b>'+freight('home','march',false,owner),
 '<b>隨軍貨物</b>'+undoButton('march',lines)+lines.map(l=>row(item(l.k)+' · '+grade(l.q)+' × '+l.n,cmd('移除','freight',['march',l.k,l.q,false,0,0]))).join(''))+'</details>'
}};
})();
