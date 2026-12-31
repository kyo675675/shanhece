/* 國戰案牘。介面只送正式指令，區網房主會重新驗證每一筆。 */
(()=>{
'use strict';
const {min,max,floor}=Math,E=s=>Core.escape(s),fmt=n=>Number(n).toLocaleString('zh-TW');
const named={home:'城務',district:'村落',funds:'國庫與軍需',rights:'權籍',front:'軍團',realm:'邦交'};
const orders={attack:'進軍',scout:'偵察',ambush:'設伏',intercept:'截擊',pursue:'追擊',cordon:'圍城',retreat:'撤回'};
function view(g,v,t,ui,tools){
 const {row,box,btn,actbtn,opt}=tools,s=g.state,p=t.district,r=s.nations[1],page=ui.statePage||'home';
 const names={inf:'刀盾',pike:'長槍',bow:'弓弩',cav:'騎兵',gun:'火銃',siege:'砲手'};
 const troops=a=>Object.entries(a?.groups||{}).map(([id,n])=>names[id.slice(0,-1)]+id.slice(-1)+'階 × '+fmt(n)).join('、')||'無';
 const stock=a=>Object.entries(a||{}).filter(([,n])=>n>0).map(([k,n])=>Data.items[k].name+' × '+fmt(n)).join('、')||'無';
 const money=fmt(v.gold),choice=(id,items)=>'<select aria-label="選擇'+id+'" id="'+id+'">'+items.map(([k,n])=>opt(k,n,null)).join('')+'</select>';
 const input=(id,n,cap=1e7)=>'<input aria-label="數量'+id+'" id="'+id+'" type="number" min="1" max="'+cap+'" value="'+n+'">';
 const state=(text,a,off=false)=>actbtn(text,{type:'state',...a},'gold',off);
 const send=(text,a,id,fields={},off=false)=>btn(text,'StateView.submit('+JSON.stringify(a)+','+JSON.stringify({n:id,...fields})+')','gold',off);
 const nav='<nav class="govtabs">'+Object.entries(named).map(([k,name])=>btn(name,"UI.set('statePage','"+k+"')",k===page?'gold':'ghost')).join('')+'</nav>';
 const town=g.towns[r.seat],bar='<div class="govbar"><b>'+E(t.name)+'</b>　'+fmt(p.pop)+' 戶籍　·　軍功餘額 '+v.merit+'　·　累計 '+(v.merit+(v.meritSpent||0))+'　·　我方村款 '+money+' 文</div>';
 const shell=html=>nav+'<div class="gov">'+bar+html+'</div>';
 if(page==='home')return nav;
 if(page==='district'){
  const parts=p.parts.map(b=>row(E(b.name)+'<small>'+b.id+'　'+(b.hours?'支線 '+b.hours+' 時辰':'本城')+'</small>',fmt(b.pop)+' 人'+(b.staff==null?'':'<small>耕作 '+b.farm+' / '+b.fields+'　工坊 '+b.shop+' / '+b.slots+(b.harvest!=null?'　上次收糧 '+fmt(b.harvest):'')+'</small>'))).join('');
  const pools=Nation.minerals.map(k=>row(Data.items[k].name,fmt(floor(p.pools[k]))+' / '+fmt(Estate.spec(p,k).cap))).join('');
  const jobs=p.project,j=p.jobs;
  const needs=Arsenal.demand(t),incoming={};
  for(const c of s.convoys)if(!c.back&&c.to===t.id)incoming[c.k]=(incoming[c.k]||0)+c.n;
  for(const k in needs)needs[k]-=(p.stock[k]||0)+(incoming[k]||0);
  const arms=box('軍械與補充',row('駐守',troops(t.arm))+row('隨軍裝備',stock(Arsenal.kit(t.arm)))+row('後備',troops(t.reserveArm))+row('在訓',troops(p.train?.arm))+row('休養中',fmt(p.hurt)+' 人')+row('累計損毀',stock(p.broken))+row('平時備裝缺額',stock(needs))+row('商隊運入中',stock(incoming))+'<small>缺額已扣庫存與在途貨物。戰時邊城可追加採購。新兵領齊軍械後受訓七日。</small>');
  const shifts=j?box('第 '+j.day+' 日分工',row('田作 / 狩獵 / 牧養',[j.farm,j.hunt,j.breed].join(' / '))+row('採集 / 工坊 / 可租工時',[j.gather,j.shop,j.lease].join(' / '))+row('餘力 / 可派工人數',j.idle+' / '+j.staff)+row('庫房餘位',fmt(max(0,Nation.space(p))))+row('秋收稻米入庫 / 農產溢倉',fmt(p.harvest||0)+' / '+fmt(p.spoiled||0))+row('產區公款 / 每人日稅',fmt(p.gold)+' 文 / '+p.rate+' 文')):'';
  return shell('<div class="cols"><div>'+box('城鄉戶籍',parts+row('主業及副業',Estate.names[p.main]+' · '+Estate.names[p.sub])+row('可住 / 民心',fmt(p.beds)+' / '+p.mood)+row('外派 / 俘虜',p.away+' / '+p.captured)+row('在訓 / 後備',(p.train?.n||0)+' / '+t.levies)+row('戰後負擔 / 補兵效率',(p.strain||0)+' / '+Math.round(100-.8*(p.strain||0))+'%')+row('村務存糧 / 備糧線',fmt(p.food)+' / '+fmt(Nation.reserve(g,t))))+
  shifts+arms+box('產區工程',row('田地 / 工位',p.fields+' / '+p.slots)+row('格物院',p.school+' 階')+row('研發',p.research?Estate.research(p,p.research.key).label+' · 餘 '+p.research.left+' 工點':'無')+row('在建',jobs?(jobs.building?Village.buildings[jobs.building][0]+' × '+jobs.n:jobs.beds?'擴建民居':jobs.key?Estate.research(p,jobs.key).label:'格物院')+' · 餘 '+jobs.left+(jobs.key||jobs.building?' 工點':' 日'):'無')+row('車 / 役牛 / 在外人手',p.cart+' / '+p.ox+' / '+p.busy))+'</div><div>'+box('共用資源池',pools+'<small>各分戶與異地開採共用，新增容量按日恢復。</small>')+
  box('產區存量',Object.entries(p.stock).filter(([,n])=>n>0).map(([k,n])=>row(Data.items[k].name,fmt(n))).join('')+row('木材',fmt(p.wood)))+'</div></div>')
 }
 if(page==='funds'){
  const d=v.duty;
  const roomMerit=Core.donationRoom(g,v),debt=s.loans.filter(x=>x.owner===v.id&&x.left).map(x=>row('第 '+x.day+' 日起償還 · 餘 '+fmt(x.left)+' 文',state('轉 '+Math.min(roomMerit,floor(x.left / 500))+' 軍功',{op:'convert',id:x.id,n:Math.min(roomMerit,floor(x.left / 500))*500},!roomMerit||x.left<500))).join('');
  const bids=['rice','iron_ore','stone'].map(k=>{
   const bid=Council.contract(g,t,k);
   return row(Data.items[k].name+' · 每件 '+bid.price+' 文<small>可承攬 '+fmt(bid.n)+' 件</small>',bid.n?input(k,min(50,bid.n),bid.n)+send('簽約',{op:'sign',target:t.id,k},k):'暫無缺口')
  }).join('');
  const deliveries=s.contracts.filter(c=>c.owner===v.id).map(c=>{
   const left=c.left-c.sent,key='ship'+c.id;
   return row(g.towns[c.city].name+' · '+Data.items[c.k].name+' × '+c.left+'<small>第 '+c.until+' 日截止，已發 '+c.sent+'，專款 '+fmt(c.escrow)+'</small>',left?input(key,min(50,left),left)+send('發車',{op:'ship',id:c.id},key):'運送中')
  }).join('');
  return shell('<div class="cols"><div>'+box('三本帳',row('中央國庫',fmt(r.gold)+' 文')+row('地方府庫',fmt(t.treasury)+' 文')+row('產區村款',fmt(p.gold)+' 文')+row('我村累計公役',fmt(d.paid)+' 文')+row('維護 / 地方 / 中央',[d.maintenance,d.local,d.central].map(fmt).join(' / '))+row('尚欠公役',fmt(d.due)+' 文'))+
   box('借予國家',row('借款文數',input('loan',500)+send('交付',{op:'loan'},'loan'))+'<small>三十日後依國庫餘額依次償還。每五百文未償本金可轉一軍功，每季最多五功，轉換後核銷本金。</small>'+debt)+'</div><div>'+
   box(t.name+' · 九十日長約',bids+'<small>簽約即預留國款。發車需空閒領隊、護衛、挑夫與旅資。按實到件數付村款，逾期、失城退回未用預算。</small>')+box('本村履約',deliveries||'尚無待交貨單。')+'</div></div>')
 }
 if(page==='rights'){
  const peers=g.players.filter(x=>x!==v).map(x=>[x.id,x.name]);
  const grants=Object.entries(Council.types).map(([k,[name,price,cap]])=>row(name+'權 · 季額 '+Council.quota(g,{kind:k,city:t.id}),state('90日 '+price+' 功',{op:'right',target:t.id,k,permanent:false},v.merit<price)+state('永久 '+4*price+' 功',{op:'right',target:t.id,k,permanent:true},v.merit<4*price))).join('');
  const mine=s.rights.filter(h=>h.owner===v.id||h.offer?.to===v.id).map(h=>{
   const a=g.towns[h.city],key='right'+h.id,remaining=Council.remaining(g,h),stock=Object.entries(h.lot?.stock||{}).filter(([,n])=>n);
   const teams=v.trade.teams.filter(c=>c.city===a.id&&c.modern&&!c.auto);
   let html=row(h.until?'至第 '+h.until+' 日':'永久','本季餘 '+remaining);
   if(h.owner!==v.id)return box(a.name+Council.types[h.kind][0]+'權',html+state('受讓 · '+fmt(h.offer.price)+' 文',{op:'accept',id:h.id,n:h.offer.price}));
   if(h.offer)return box(a.name+Council.types[h.kind][0]+'權',html+state('撤回轉讓',{op:'withdraw',id:h.id}));
   if(!Council.available(g,h))html+='<p>已到期或暫停使用。</p>';
   else if(h.kind==='army')html+=btn('前往軍團',"UI.set('source','"+h.city+"');UI.set('statePage','front')");
   else{
    const opts=Council.options(a,h.kind).map(k=>[k,Data.items[k].name]);
    html+=row(h.kind==='buy'?'依市價買入':'可用工時 '+a.district.shifts,choice(key+'item',opts)+input(key,1,remaining)+send('辦理',{op:'produce',id:h.id},key,{k:key+'item'},!remaining));
    html+='<small>開採與工坊每件工資為基價四分之一，原料扣當地存量。成品寄存當地，以自主商隊到站提領。</small>'
   }
   for(const [k,n] of stock){
    const code=key+k;
    html+=row(Data.items[k].name+' × '+n,teams.length?choice(code+'team',teams.map(c=>[c.id,c.title]))+input(code,n,n)+send('提貨',{op:'collect',id:h.id,k},code,{team:code+'team'}):'等候商隊')
   }
   if(peers.length&&!stock.length&&Council.available(g,h))html+=row('受讓村 / 文',choice(key+'peer',peers)+input(key+'price',500)+send('轉讓',{op:'offer',id:h.id},key+'price',{to:key+'peer'}));
   return box(a.name+Council.types[h.kind][0]+'權',html)
  }).join('');
  return shell(box(t.name+' · 軍功授權',grants+'<small>季額按世界曆重置。轉讓永久或限期權利保留既用額度，既發軍令不變。</small>')+(mine||'<p>本村尚未取得權利。</p>'))
 }
 if(page==='front'){
  const h=s.rights.find(x=>x.owner===v.id&&x.city===t.id&&x.kind==='army'&&Council.available(g,x)&&!x.offer);
  const targets=Fronts.links(t.id).map(k=>g.towns[k]).filter(x=>x.owner);
  const dest=targets.find(x=>x.id===ui.frontTarget)||targets[0];
  const n=max(1,floor(ui.frontN||1)),q=dest&&Fronts.plan(g,t,dest,n);
  const last=s.reports[v.id];
  const history=last?row('最近接戰 · 第 '+last.day+' 日',last.rounds+' 回合 · '+last.hours+' 時辰'):'';
  const report=g.wars.filter(w=>w.player===v.id&&!w.legacy).map(w=>{
   const text=w.back?'撤返':w.cordon?'圍城':g.day<w.start?'整備':orders[w.stance]||'增援';
   const listed=(s.relief||[]).filter(x=>x.army===w.id).map(c=>row(c.back?'商隊折返 · '+fmt(c.goods)+' 糧':'在途 '+fmt(c.goods)+' 糧 · '+fmt(c.fund)+' 文','第 '+c.due+' 日'+(c.back?'回籍':'會合'))).join('');
   const load=!w.back&&['ambush','intercept','cordon'].includes(w.stance)?Fronts.resupply(g,w):null;
   const pay=!load?'':load.why.length?'<small>'+load.why.join('、')+'</small>':row('續送 '+fmt(load.goods)+' 糧、'+fmt(load.fund)+' 文<small>另耗 '+fmt(load.travel)+' 糧與 '+fmt(load.fee)+' 文，'+load.people+' 人、'+load.carts+' 車、'+load.ox+' 牛。第 '+load.due+' 日會合，失約折返。</small>',actbtn('派軍需商隊',{type:'front',op:'supply',id:w.id},'gold'));
   return box(g.towns[w.from].name+' → '+g.towns[w.to].name,row(text+' · '+w.men+' 兵',w.auto?'武將託管':'親自指揮')+row('隨軍兵種',troops(w.arm))+row('砲 / 火藥',(w.battery?.stock.cannon||0)+' / '+(w.ammo||0))+row('行程 '+w.progress+' / '+w.duration+' 時辰','軍糧 '+fmt(w.food)+' · '+floor(w.food/w.daily)+' 日')+row('餘餉 '+fmt(w.fund)+' 文','可支 '+floor(w.fund/w.wage)+' 日')+listed+pay+(w.back?'':Object.entries({...orders,control:w.auto?'接管':'託管'}).map(([op,label])=>actbtn(label,{type:'front',op,id:w.id},'ghost')).join('')))
  }).join('');
  if(!dest)return shell('附近沒有可用軍令。'+report);
  const allowed=dest.owner===1||Fronts.legal(g,dest),reason=[...q.why];
  if(!allowed)reason.push('未奉詔且非交戰國');
  if(!h)reason.push('請先到權籍取得本城兵權');else if(n>Council.remaining(g,h))reason.push('本季兵權不足');
  const field='<select aria-label="軍團目標" onchange="UI.set(\'frontTarget\',this.value)">'+targets.map(x=>opt(x.id,x.name+(x.owner===1?' · 增援':' · '+Data.realms[x.owner]),dest.id)).join('')+'</select>';
  const cap=Fronts.capacity(g,t,dest),extra=Fronts.logistics(g,t,dest,q.d,q.daily,q.cost/(2*q.d+7),30,{...q,n});
  const purchase=Council.provision(g,v,t);
  const stock=box('就地備糧',row('城糧 / 合約待交',fmt(t.grain)+' / '+fmt(purchase.booked))+row('產區可售 / 每份文數',fmt(purchase.spare)+' / '+purchase.price)+
   (h&&purchase.n?row('自費上限 '+fmt(purchase.n)+' 份',input('reserveRice',min(100,purchase.n),purchase.n)+send('自費備糧',{op:'provision',id:h.id},'reserveRice')):'')+
   '<small>持兵權可用村款向當地產區買糧，直接存入國家城倉。保留至秋收後三十日的民糧和已簽合約空間，最多備足城防編額一百二十日。無軍功回饋。</small>');
  const limit=row('留守後可徵 / 可出發 / 可續供', [cap.raw,cap.ready,cap.steady].map(fmt).join(' / '))+
   row('本季剩餘兵權',h?fmt(Council.remaining(g,h))+' 人':'未授權')+
   '<small>依本城現有糧餉和車牛估算，未扣個人兵權。續供按城外駐紮再支應三十日，車隊往返 '+extra.cycle+' 日，未計未來產出。</small>';
  const deficit=extra.why.length?extra.why.join('、'):'現存可支應';
  const feed=extra.cost?row('三十日續供另需 '+fmt(extra.food)+' 糧、'+fmt(extra.cost)+' 文',deficit):deficit;
  return shell(box('國軍整備',history+row('常備 / 必留 / 後備',t.men+' / '+q.save+' / '+t.levies)+row('目的地',field)+limit+row('出動兵數','<input aria-label="出動兵數" type="number" min="1" max="50000" value="'+n+'" onchange="UI.set(\'frontN\',Math.max(1,Math.min(50000,Math.floor(+this.value))))">')+row('去程 '+q.d+' 日 · 車 '+q.carts+' / 牛 '+q.ox,'城糧 '+fmt(q.food)+' · 國款 '+fmt(q.cost))+feed+ '<small>出發含七日備戰與撤返糧餉。圍城、截擊或設伏時可按批派軍需商隊。動用後備需整備七日。出發後可在此變更軍令。伏擊僅限有遮蔽且未帶重車的軍團。</small>'+
  (reason.length?'<p>'+reason.join('、')+'</p>':[false,true].map(auto=>state(auto?'全程託管':'親自指揮',{op:'command',id:h.id,target:dest.id,n,auto})).join('')))+stock+report)
 }
 const relations=Data.realms.slice(2).map((name,index)=>{
  const i=index+2,q=Fronts.rel(g,1,i),a=s.nations[i];
  const status=!a.active?'已亡':q.war?'交戰 · 禁運':q.truce>=g.day?'休戰至 '+q.truce+' 日':q.alliance>=g.day?'共同防禦':q.pact>=g.day?'互不侵犯':q.trade>=g.day?'通商協定':'正常往來';
  const health=Fronts.condition(g,i),identity=Fronts.policies[i];
  return row(name+' · '+(g.towns[a.seat]?.name||'失都')+'<small>'+identity.name+' · '+identity.aim+'</small><small>'+health.cities+' 城 · 戰後負擔 '+health.strain+' · 互信 '+q.trust.join(' / ')+'</small>',status)
 }).join('');
 const influence=Nation.cities(g).filter(c=>c.district.bid||Object.keys(c.district.influence).some(k=>k[0]==='P')).map(c=>row(c.name+(c.district.bid?' · 第 '+c.district.bid+' 日複核':''),'我村 '+(c.district.influence['P'+v.id]||0).toFixed(1)+'% · 本國 '+(Fronts.shares(c.district)[1]||0).toFixed(1)+'%')).join('');
 return shell('<div class="cols"><div>'+box('國都 · '+(town?.name||'待遷'),row(Fronts.policies[1].name,Fronts.policies[1].aim)+row('本國城數 / 戰後負擔',Fronts.condition(g,1).cities+' / '+Fronts.condition(g,1).strain)+relations)+'</div><div>'+box('列國動向',s.events.slice(0,10).map(x=>row('第 '+x.day+' 日',E(x.text))).join('')||'暫無新報。')+box('地方商業佔有',influence||'尚無本村經營紀錄。')+'<small>每季依實際投資與消費供應重估。連續兩季達 75% 才評估地方歸附。外交由國家決定。</small></div></div>')
}
function submit(a,fields){
 for(const [k,id] of Object.entries(fields)){const val=document.getElementById(id).value;a[k]=k==='k'?val:Number(val)}
 UI.act({type:'state',...a})
}
globalThis.StateView={view,submit}
})();
