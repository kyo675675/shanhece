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
  const records=v.publicLedger||[],kind=ui.accountKind||'全部';
  const toggle=(k,key,current)=>btn(k,'UI.set('+JSON.stringify(key)+','+JSON.stringify(k)+')',k===current?'gold':'ghost');
  const account=ui.account||'本村',tabs='<div class="flow-links">'+['本村','地方','中央'].map(x=>toggle(x,'account',account)).join('')+'</div>';
  const accounts=account==='中央'?row('中央國庫',fmt(r.gold)+' 文')+row('採購已預留',fmt(s.contracts.reduce((n,c)=>n+c.escrow,0))+' 文')+row('尚欠各村',fmt(s.loans.reduce((n,l)=>n+l.left,0))+' 文'):
   account==='地方'?row(E(t.name)+' · 地方府庫',fmt(t.treasury)+' 文')+row('產區村款',fmt(p.gold)+' 文')+row('城內軍糧',fmt(t.grain)+' 份'):
   row('村庫現銀',money+' 文')+row('本村公役累計',fmt(d.paid)+' 文')+row('維護 / 地方 / 中央',[d.maintenance,d.local,d.central].map(fmt).join(' / '))+row('尚欠公役',fmt(d.due)+' 文')+btn('村庫收支','UI.page("stock","ledger")');
  const log=box('交付與核銷 · 最近 240 筆','<div class="flow-links">'+['全部','採購','借款','軍糧','驛道'].map(x=>toggle(x,'accountKind',kind)).join('')+'</div>'+
   '<input type="search" aria-label="搜尋履約紀錄" placeholder="案號、城名、物資" oninput="UI.filter(this,&quot;.public-entry&quot;)">'+
   (records.filter(x=>kind==='全部'||x.kind===kind).map(x=>'<div class="public-entry">'+row(E(x.kind)+' #'+E(x.id)+'<small>'+E(x.text)+'</small>',btn('第 '+Number(x.day)+' 日','UI.day('+Number(x.day)+')','ghost'))+'</div>').join('')||'尚無此類紀錄'));
  const projects=Object.values(g.towns).filter(a=>a.project?.player===v.id).sort((a,b)=>a.project.day-b.project.day).map(a=>row(E(a.name)+' · 第 '+a.project.day+' 日竣工',btn('定位','UI.locate('+JSON.stringify(a.id)+')'))).join('');
  const roomMerit=Core.donationRoom(g,v),debt=s.loans.filter(x=>x.owner===v.id&&x.left).map(x=>row('第 '+x.day+' 日起償還 · 餘 '+fmt(x.left)+' 文',state('轉 '+Math.min(roomMerit,floor(x.left / 500))+' 軍功',{op:'convert',id:x.id,n:Math.min(roomMerit,floor(x.left / 500))*500},!roomMerit||x.left<500))).join('');
  const bids=['rice','iron_ore','stone'].map(k=>{
   const bid=Council.contract(g,t,k);
   return row(Data.items[k].name+' · 每件 '+bid.price+' 文<small>可承攬 '+fmt(bid.n)+' 件</small>',bid.n?input(k,min(50,bid.n),bid.n)+send('簽約',{op:'sign',target:t.id,k},k):'暫無缺口')
  }).join('');
  const deliveries=s.contracts.filter(c=>c.owner===v.id).sort((a,b)=>a.until-b.until).map(c=>{
   const left=c.left-c.sent,key='ship'+c.id;
   const trips=v.trade.teams.filter(a=>a.aid?.contract===c.id&&!a.homeward&&!a.turnBack);
   const trail=records.filter(x=>x.kind==='採購'&&x.id===c.id).map(x=>'第 '+Number(x.day)+' 日 · '+E(x.text)).join('<br>');
   return row('#'+c.id+' '+g.towns[c.city].name+' · '+Data.items[c.k].name+' × '+c.left+'<small>第 '+c.until+' 日截止 · 待發 '+left+' · 在途 '+c.sent+'，專款 '+fmt(c.escrow)+'</small>',left?input(key,min(50,left),left)+send('發車',{op:'ship',id:c.id},key):'運送中')+'<details><summary>交貨明細 · '+trips.length+' 隊</summary>'+trips.map(a=>btn('第 '+a.id+' 隊 · 尚餘 '+a.left+' 日','UI.team('+Number(a.id)+')')).join('')+(trail||'先前批次未記錄')+'</details>'
  }).join('');
  return shell('<div class="cols"><div>'+box('三本帳',tabs+accounts)+
   box('借予國家',row('借款文數',input('loan',500)+send('交付',{op:'loan'},'loan'))+'<small>三十日後依國庫餘額依次償還。每五百文未償本金可轉一軍功，每季最多五功，轉換後核銷本金。</small>'+debt)+'</div><div>'+
   box(t.name+' · 九十日長約',bids+'<small>簽約即預留國款。發車需空閒領隊、護衛、挑夫與旅資。按實到件數付村款，逾期、失城退回未用預算。</small>')+box('本村履約',deliveries||'尚無待交貨單。')+(projects?box('驛道工程',projects):'')+'</div></div>'+log)
 }
 if(page==='rights'){
  const peers=g.players.filter(x=>x!==v).map(x=>[x.id,x.name]);
  const grants=Object.entries(Council.types).map(([k,[name,price,cap]])=>row(name+'權 · 季額 '+Council.quota(g,{kind:k,city:t.id}),state('90日 '+price+' 功',{op:'right',target:t.id,k,permanent:false},v.merit<price)+state('永久 '+4*price+' 功',{op:'right',target:t.id,k,permanent:true},v.merit<4*price))).join('');
  const mine=s.rights.filter(h=>h.owner===v.id||h.offer?.to===v.id).map(h=>{
   const a=g.towns[h.city],key='right'+h.id,remaining=Council.remaining(g,h),stock=Object.entries(h.lot?.stock||{}).filter(([,n])=>n);
   const teams=v.trade.teams.filter(c=>c.city===a.id&&c.modern&&!c.auto);
   let html=row('權利人',E(g.players[h.owner]?.name||'無'))+row(h.until?'至第 '+h.until+' 日':'永久','本季餘 '+remaining);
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
  const aid=Fronts.aidRoutes(g,t);
  for(const id of aid.keys())if(!targets.some(z=>z.id===id))targets.push(g.towns[id]);
  const dest=targets.find(x=>x.id===ui.frontTarget)||targets[0];
  const n=max(1,min(50000,floor(ui.frontN||1))),draftKey=dest?'send'+t.id+dest.id:'';
  const custom=ui[draftKey]?.fleet,light=!!ui[draftKey]?.light;
  const q=dest&&Fronts.plan(g,t,dest,n,custom,light);
  function routePanel(w,key,launch=false){
   const plan={...w.withdraw,...ui[key]};delete plan.fleet;delete plan.light;
   const categories=Fronts.categories(w);
   if(plan.engine==='discard'&&w.battery?.stock.cannon&&!categories.some(([k])=>k==='foot'))categories.unshift(['foot','棄械後砲手歸步軍']);
   const defaults={};
   const controls=categories.map(([kind,label])=>{
    const routes=Fronts.routesOut(g,w,kind);
    if(kind==='engine')routes.splice(routes.length-1,0,{k:'discard',label:'棄置器械，砲手歸步軍'});
    const picker=(suffix,caption,fallback)=>{
     if(suffix&&kind==='engine')routes.splice(routes.findIndex(p=>p.k==='discard'),1);
     const field=kind+suffix,current=routes.some(x=>x.k===plan[field])?plan[field]:fallback;
     const value=defaults[field]=routes.some(x=>x.k===current)?current:routes.at(-1).k;
     return `<label>${caption}<select aria-label="${label} ${caption}" onchange="StateView.change('${key}','${field}',this.value)">${routes.map(x=>opt(x.k,x.label,value)).join('')}</select></label>`
    };
    return '<p>'+E(label)+'</p><div class="formgrid">'+picker('','主退路','home')+picker('Alt','備選','hold')+'</div>'
   }).join('');
   const preview=(column,p)=>{try{
    const parts=Fronts.withdrawal(g,column,p);
    return {body:(p.engine==='discard'?'<p class="warn">撤離時將原地留下火砲、砲甲與工程器械，其他軍團可取得。</p>':'')+parts.map(z=>row(E(z.route.label)+'<small>'+troops(z.arm)+(z.wounded?' · 傷員 '+z.wounded:'')+'</small>',z.carts+' 車 '+z.ox+' 牛 · '+fmt(z.food)+' 糧 · '+fmt(z.fund)+' 文<small>火藥 '+z.ammo+' · 載重 '+(z.food+z.ammo)+' / '+z.load+'</small>')).join('')}
   }catch(e){return {error:e.message,body:'<p class="warn">'+E(e.message)+'</p>'}}};
   const now=preview(w,defaults),next=launch||w.back?now:preview(Fronts.arrivalColumn(w),defaults);
   const summary=launch?'出發前預設退路':w.exit?.hold||w.pausedReturn?'留守中 · 重選撤離路線':'分路撤離與預案';
   const command=(op,label,off)=>actbtn(label,{type:'front',id:w.id,op,...defaults},'ghost',off);
   const actions=launch?'':command('withdraw','按此分路撤離',!!now.error)+(w.back?'':command('prepareExit','記為撤退預案',!!next.error))+(w.withdraw?command('clearExit','清除預案',false):'');
   const active=Object.keys(plan).length>0;
   return {orders:active?defaults:{},error:active&&next.error,
    body:'<details data-memory="'+key+'"><summary>'+summary+'</summary><small>相同出口合隊。車輛各配一名車夫。獨行車隊另留實兵護衛。備選也受阻會留守。山徑需下馬，車輛及重械不能通行。未核實路段仍可能遇敵。</small>'+controls+
     row('隨隊 · '+w.men+' 兵',w.carts+' 車 '+w.ox+' 牛')+now.body+
     (next.error&&next.error!==now.error?'<p>到達後預案 · '+E(next.error)+'</p>':'')+
     actions+'</details>'}
  }
  const last=s.reports[v.id];
  const history=last?row('最近接戰 · 第 '+last.day+' 日',last.rounds+' 回合 · '+last.hours+' 時辰'):'';
  const own=g.wars.filter(w=>w.player===v.id&&!w.legacy);
  const status=w=>w.lock?'接戰':g.day<w.start?'後備':w.ready||w.entryAt!=null||w.standoff||w.progress===w.duration?'已到':'在途';
  const sustain=w=>min(floor(w.food/w.daily),floor(w.fund/w.wage));
  const supplyGap=w=>{
   const c=s.relief?.find(x=>x.army===w.id&&!x.back);
   return max(0,(c?c.due-g.day:Math.ceil(w.progress/12))-sustain(w))
  };
  const urgent=own.slice().sort((a,b)=>supplyGap(b)-supplyGap(a)||sustain(a)-sustain(b))[0];
  const zones=[...new Set(own.map(w=>w.to))].map(id=>{
   const list=own.filter(w=>w.to===id),risk=list.some(w=>w.blockedBy||supplyGap(w))?'危急':list.some(w=>w.lock||w.standoff||sustain(w)<=2)?'警戒':'正常';
   return '<details '+(risk==='危急'?'open':'')+'><summary>'+risk+' · '+g.towns[id].name+' · '+list.length+' 軍 · '+list.reduce((n,w)=>n+w.men,0)+' 人</summary>'+
    list.map(w=>row('第 '+w.id+' 軍 · '+status(w),w.blockedBy?'退路受阻':supplyGap(w)?'缺 '+supplyGap(w)+' 日糧餉':Fronts.concealed(g,w)?'已隱蔽':'可支 '+sustain(w)+' 日')).join('')+'</details>'
  }).join('');
  const summary=own.length?box('軍團總覽',row('已到 / 在途 / 接戰 / 後備',['已到','在途','接戰','後備'].map(k=>own.filter(w=>status(w)===k).reduce((s,w)=>s+w.men,0)).join(' / ')+' 人')+
   row('最短糧餉 · '+min(...own.map(sustain))+' 日',supplyGap(urgent)?'第 '+urgent.id+' 軍缺 '+supplyGap(urgent)+' 日':'無緊急缺口')+'<small>在途軍需未計入現有糧餉。缺口按下次會合或原路回程估算。</small>'+zones):'';
  const report=own.map(w=>{
   const text=w.marchGroup?.arrived?'等候會合':w.standoff?'兩軍相持':w.pausedReturn||w.exit?.hold?'原地留守':w.blockedBy?'退路受阻':w.back?'撤返':w.entryAt!=null?'已抵達 · 待入城':w.cordon?'圍城':g.day<w.start?'整備':orders[w.stance]||'增援';
   const listed=(s.relief||[]).filter(x=>x.army===w.id).map(c=>row((c.id?(c.lock?'護衛接戰 · ':'護衛 '+c.guards+' · '):'')+(c.wood?'木 '+c.wood+' · ':'')+(c.back?'商隊折返 · '+fmt(c.goods)+' 糧':'在途 '+fmt(c.goods)+' 糧 · '+fmt(c.fund)+' 文'),'第 '+c.due+' 日'+(c.back?'回籍':'會合'))).join('');
   const load=w.back&&(w.pausedReturn||w.exit?.hold)||!w.back&&['ambush','intercept','cordon'].includes(w.stance)?Fronts.resupply(g,w):null;
   const pay=!load?'':load.why.length?'<small>'+load.why.join('、')+'</small>':row('續送 '+fmt(load.goods)+' 糧、'+fmt(load.fund)+' 文<small>另耗 '+fmt(load.travel)+' 糧與 '+fmt(load.fee)+' 文，'+load.people+' 人、'+load.carts+' 車、'+load.ox+' 牛。第 '+load.due+' 日會合，失約折返。</small>',actbtn('派軍需商隊',{type:'front',op:'supply',id:w.id},'gold'));
   const timber=load&&(w.back||['intercept','cordon'].includes(w.stance))&&w.ready>=2&&!w.worksite&&w.palisade==null?Fronts.resupply(g,w,true):null;
   const lanes=['左翼','中路','右翼'];
   const fort=w.worksite?row('加固'+lanes[w.worksite.lane],w.worksite.hours+' 時辰 · '+floor(w.worksite.work/12)+' / 50 工日'):
    w.palisade!=null?row('加固行營',lanes[w.palisade]+'木柵 · 拔營不退料'):
    w.ready>=2?row('行營','原地 '+w.ready+' 時辰 · 每日耗糧餉'):'';
   const build=!timber?'':timber.why.length?'<small>加固行營 · '+timber.why.join('、')+'</small>':
    '<details><summary>運木加固 · 選擇入口</summary><p>軍需商隊另載木 100，需 '+timber.carts+' 車、'+timber.ox+' 牛、'+timber.people+' 人。共扣 '+fmt(timber.food)+' 糧、'+fmt(timber.cost)+' 文。第 '+timber.due+' 日會合後投入 50 工日，至少 '+max(4,Math.ceil(600/w.men))+' 時辰。接戰或拔營中止工程，投入的木材不退。</p>'+
    lanes.map((label,lane)=>actbtn('築'+label+'木柵',{type:'front',op:'supply',id:w.id,lane},'ghost',w.lock)).join('')+'</details>';
   const blocked=w.back&&w.blockedBy&&Fronts.roadGuard(g,w);
   const exit=blocked?box('撤軍受阻',row(w.escapeOrder==='breakout'?'準備突圍':'等候退路重開',w.men+' 兵 · '+w.carts+' 車')+
    '<small>原路遭敵軍扼守。待援仍消耗糧餉，託管或不足一日補給時將嘗試突圍。改道須有本國接應且糧餉足夠。</small>'+
    actbtn('突圍',{type:'front',op:'breakout',id:w.id},'gold',w.lock)+
    actbtn('原地待援',{type:'front',op:'hold',id:w.id},'ghost',w.lock||w.auto)+
    (!w.exit&&g.towns[w.to].owner===w.owner?actbtn('改道 '+g.towns[w.to].name,{type:'front',op:'divert',id:w.id},'ghost',w.lock):'')):'';
   const continuing=w.lock&&s.engagements?.find(b=>b.national&&b.armyId===w.id&&b.actor===v.id);
   const command=continuing?row('會戰 · 第 '+(continuing.round||0)+' 輪',actbtn(w.auto?'下時辰接手':'下時辰託管',{type:'front',op:'control',id:w.id},'gold')):'';
   const handover=g.wars.filter(b=>Fronts.samePost(w,b)).map(b=>{
    const free=Fronts.campSpace(b),days=max(1,Math.ceil(w.progress/12));
    const cargo=Object.entries({food:'糧',ammo:'火藥',fund:'軍餉'}).map(([item,name])=>{
     const n=min(item==='fund'?Infinity:free,(w[item]||0)-days*(item==='food'?w.daily:item==='fund'?w.wage:0));
     if(n<=0)return '';
     const id='hand'+w.id+'-'+b.id+'-'+item;
     return row(name+' · 可交 '+n,'<input type="number" min="1" max="'+n+'" value="'+n+'" id="'+id+'" aria-label="交接'+name+'">'+
      btn('交接',`UI.act({type:'front',op:'handover',id:${w.id},to:${b.id},item:'${item}',n:+document.getElementById('${id}').value})`))
    }).join('');
    const fence=w.palisade!=null&&b.palisade==null&&!b.worksite?actbtn('移交木柵',{type:'front',op:'handover',id:w.id,to:b.id,item:'fence'},'ghost'):'';
    return '<details><summary>交予 '+E(g.towns[b.from].name)+' 第 '+b.id+' 軍 · 空載 '+free+'</summary>'+(cargo+fence||'無可移交的物資或營防')+'</details>'
   }).join('');
   const route=w.lock?'':routePanel(w,'return'+w.id).body;
   const signal=w.signal?row('軍令傳遞中',E(orders[w.signal]||({normal:'普通行軍',guard:'警戒行軍',search:'原地搜索'})[w.signal]||'改令')+' · '+(w.departTech?.M>=10?'0.9':'1')+' 時辰'):'';
   const path=w.back?g.towns[Fronts.roadStart(w)].name+' → '+g.towns[Fronts.roadEnd(w)].name:(w.routeIds||[w.from,w.to]).map(id=>g.towns[id].name).join(' → ');
   const stockInfo=row('一牛／二牛／三牛車',Fronts.fleetOf(w).join(' ／ '))+
    row(w.exit?.trail?'下馬走山徑':'官道行程',w.exit?.hold||w.pausedReturn?'待命':Math.ceil(Fronts.remaining(w))+' 時辰');
   const partners=own.filter(z=>z.id!==w.id&&!z.back&&!z.lock&&z.to===w.to&&['support','attack'].includes(z.stance));
   const march=w.back||w.lock||!['attack','support'].includes(w.stance)||!partners.length&&!w.marchGroup?'':'<details><summary>同行與會合 · '+(w.marchGroup?(w.marchGroup.mode==='together'?'同步同行':'分路會合')+' · 最多等 '+w.marchGroup.hours+' 時辰':'先到先部署')+'</summary>'+
     (partners.length?row('同往'+g.towns[w.to].name,'<select id="with'+w.id+'">'+partners.map(z=>opt(z.id,'第 '+z.id+' 軍 · '+g.towns[z.from].name,null)).join('')+'</select>')+
     row('會合座標（可留空）','<input id="meet'+w.id+'" placeholder="X,Y"><input id="alt'+w.id+'" placeholder="備選 X,Y">')+
     row('到達後最多等候（時辰）','<input type="number" min="0" value="'+(w.marchGroup?.hours??0)+'" id="wait'+w.id+'">')+
     ['同步同行','分路會合'].map((label,i)=>btn(label,`StateView.coordinate({type:'front',op:'coordinate',mode:'${i?'split':'together'}',id:${w.id},to:+document.getElementById('with${w.id}').value,hours:+document.getElementById('wait${w.id}').value})`)).join(''):'')+
     actbtn('先到先部署',{type:'front',op:'coordinate',mode:'ahead',id:w.id},'ghost')+'<small>同步同行依最慢隊伍調整，分路各按本隊速度。糧餉、車牛和兵籍仍分隊計算。</small></details>';
   const post=w.pendingPost||w.post||{};
   const ambushOK=!w.carts&&!Fronts.heavyKit(w)&&Fronts.trailOpen(g,w.from,w.to);
   const postMenu=(name,title,items,current)=>row(title,'<select id="'+name+w.id+'">'+Object.entries(items).map(([k,v])=>opt(k,v,current)).join('')+'</select>');
   const trap=w.routeIds||w.back||w.lock?'':'<details><summary>設伏與截擊 · '+(post.at?Math.ceil(post.at)+'% 路段':'選擇路段')+'</summary>'+
    row('距出發城（全程百分比）','<input type="number" min="1" max="100" id="at'+w.id+'" value="'+Math.ceil(post.at??max(50,Math.ceil(w.progress/w.duration*100)))+'">')+
    postMenu('filter','接敵目標',{any:'任何敵軍',supply:'帶車部隊',relief:'增援隊伍',heavy:'重車或器械',rout:'撤退部隊'},post.filter)+
    row('放行前哨','<input type="checkbox" id="pass'+w.id+'" '+(post.pass?'checked':'')+'>')+
    row('最多等待（0 依軍糧）','<input type="number" min="0" id="hours'+w.id+'" value="'+(post.hours||0)+'"> 時辰')+
    postMenu('fail','識破或逾時',{hold:'原地固守',intercept:'普通截擊',scout:'前出偵察',retreat:'撤回'},post.fail)+
    ['設伏','截擊'].map((label,i)=>btn(label,`StateView.post(${w.id},'${i?'intercept':'ambush'}')`,'ghost',!i&&!ambushOK)).join('')+
    '<small>到達指定路段後，設伏需連續隱蔽兩時辰。敵軍主動接戰仍須應戰。'+(ambushOK?'':'設伏需有遮蔽、無車無重械。')+'</small></details>';
   const watch=!w.lock&&!w.back?'<details><summary>行軍警戒與追擊</summary><small>警戒增加 15% 行軍時間。原地搜索一時辰後生效，恢復普通行軍才會繼續前進。</small>'+
    Object.entries({normal:'普通行軍',guard:'警戒行軍',search:'原地搜索'}).map(([op,label])=>actbtn(label,{type:'front',op,id:w.id},(w.watch||'normal')===op?'gold':'ghost')).join('')+
    row('戰後追擊 · 時辰','<input aria-label="追擊時辰" type="number" min="0" max="'+floor(w.food/w.daily)*12+'" value="'+(w.chasePlan??2)+'" id="chase'+w.id+'">'+btn('設定',`UI.act({type:'front',id:${w.id},op:'chasePlan',hours:+document.getElementById('chase${w.id}').value})`))+'</details>':'';
   return box('第 '+w.id+' 軍 · '+path,row(text+' · '+w.men+' 兵',w.auto?'武將託管':'親自指揮')+row('隨軍兵種',troops(w.arm)+(w.wounded?' · 隨軍傷員 '+w.wounded:''))+'<small>'+(w.lock?'已接戰，暫停改令。':'')+'伏擊須有遮蔽且無車隊、器械。快速設伏與截擊預設在半程待敵，追擊可接觸撤退中的敵軍。</small>'+row('砲 / 火藥',(w.battery?.stock.cannon||0)+' / '+(w.ammo||0))+row('行程 '+Math.floor(w.progress)+' / '+Math.ceil(w.duration)+' 時辰','軍糧 '+fmt(w.food)+' · '+floor(w.food/w.daily)+' 日')+row('餘餉 '+fmt(w.fund)+' 文','可支 '+floor(w.fund/w.wage)+' 日')+command+stockInfo+signal+march+trap+watch+fort+handover+listed+pay+build+exit+route+(w.back?'':Object.entries({...(w.routeIds?{retreat:'撤回'}:orders),...(g.towns[w.to].owner===1?{support:'增援'}:{}),control:w.auto?'接管':'託管'}).map(([op,label])=>actbtn(label,{type:'front',op,id:w.id},'ghost',w.lock||op==='ambush'&&(!!w.carts||Fronts.heavyKit(w)||!Fronts.trailOpen(g,w.from,w.to)))).join('')))
  }).join('');
  if(!dest)return shell(summary+'附近沒有可用軍令。'+report);
  const allowed=dest.owner===1||Fronts.legal(g,dest),reason=[...q.why];
  if(!allowed)reason.push('未奉詔且非交戰國');
  if(!h)reason.push('請先到權籍取得本城兵權');else if(n>Council.remaining(g,h))reason.push('本季兵權不足');
  const field='<select aria-label="軍團目標" onchange="UI.set(\'frontTarget\',this.value)">'+targets.map(x=>opt(x.id,x.name+(x.owner===1?(aid.get(x.id)?.length>2?' · 遠援':' · 增援'):' · '+Data.realms[x.owner]),dest.id)).join('')+'</select>';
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
  const travelMode=dest.owner===1?'':row('隨行重械',btn(light?'不帶重械 · 改回自動':'自動配發 · 改為輕裝',`StateView.change('${draftKey}','light',${!light})`,'ghost'));
  const transport='<details data-memory="fleet"><summary>牛車編組</summary><div class="formgrid">'+q.fleet.map((count,i)=>
   `<label>${i+1} 牛車 · ${300*(i+1)} 載<input type="number" min="0" max="999999" value="${count}" onchange="StateView.fleet('${draftKey}','${q.fleet.join(',')}',${i},this.value)"></label>`).join('')+'</div>'+
   row('每輛車需要一名車夫。三牛車限幹道。',btn('自動配車',`StateView.change('${draftKey}','fleet','')`,'ghost'))+'</details>';
  const fallback=q.arm&&!q.why.length?routePanel({routeIds:q.routeIds.slice(-2),owner:t.owner,from:t.id,to:dest.id,progress:q.stages.at(-1),duration:q.stages.at(-1),men:n,arm:q.arm,departTech:t.district.tech,
   kit:q.engineer?{engineer:1}:{},battery:q.pieces?{stock:{cannon:q.pieces}}:null,fleet:q.fleet,carts:q.carts,ox:q.ox,food:q.food,fund:q.cost,ammo:q.ammo},draftKey,true):{orders:{},body:''};
  if(fallback.error)reason.push(fallback.error);
  return shell(summary+box('國軍整備',history+row('常備 / 必留 / 後備',t.men+' / '+q.save+' / '+t.levies)+row('目的地',field)+(q.routeIds.length>2?row('遠援路線',q.routeIds.map(id=>g.towns[id].name).join(' → '))+'<small>逐段確認城權，途中撤回由上一座本國城池接應。</small>':'')+limit+row('出動兵數','<input aria-label="出動兵數" type="number" min="1" max="50000" value="'+n+'" onchange="UI.set(\'frontN\',Math.max(1,Math.min(50000,Math.floor(+this.value))))">')+row('所選兵力出發後駐軍',Math.max(0,t.men-n+q.reserve)+' 人 · 動用後備 '+q.reserve+' 人 · 必留 '+q.save+' 人')+travelMode+transport+fallback.body+row('預計抵達 · '+Math.ceil(q.hours)+' 時辰','第 '+(g.day+(q.reserve?7:1)+q.d-1)+' 日')+row('去程 '+q.d+' 日 · 車 '+q.carts+' / 牛 '+q.ox,'城糧 '+fmt(q.food)+' · 國款 '+fmt(q.cost))+feed+ '<small>出發含七日備戰與撤返糧餉。圍城、截擊或設伏時可按批派軍需商隊。動用後備需整備七日。出發後可在此變更軍令。伏擊僅限有遮蔽且未帶重車的軍團。</small>'+
  (reason.length?'<p>'+reason.join('、')+'</p>':[false,true].map(auto=>state(auto?'全程託管':'親自指揮',{op:'command',id:h.id,target:dest.id,n,auto,light,...(custom?{fleet:custom}:{}),...fallback.orders})).join('')))+stock+report)
 }
 const relations=Data.realms.slice(2).map((name,index)=>{
  const i=index+2,q=Fronts.rel(g,1,i),a=s.nations[i];
  const status=!a.active?'已亡':q.war?'交戰 · 禁運':q.truce>=g.day?'休戰至 '+q.truce+' 日':q.alliance>=g.day?'共同防禦':q.pact>=g.day?'互不侵犯':q.trade>=g.day?'通商協定':'正常往來';
  const health=Fronts.condition(g,i),identity=Fronts.policies[i];
  const agreements=[['truce','停戰'],['alliance','共同防禦'],['pact','互不侵犯'],['trade','通商協定']].filter(([k])=>a.active&&q[k]>=g.day);
  const detail='<details><summary>條約與期限</summary>'+agreements.map(([k,title])=>'<p>'+title+' · 至第 '+q[k]+' 日，含今日尚餘 '+(q[k]-g.day+1)+' 日</p>').join('')+
   '<small>'+(q.war?'交戰期間禁運。':agreements.length?'各約分別計期。':'未公布有效條約。')+'締約與停戰由國家決定。村軍出兵須有交戰依據或詔令。</small></details>';
  return row(name+' · '+(g.towns[a.seat]?.name||'失都')+'<small>'+identity.name+' · '+identity.aim+'</small><small>'+health.cities+' 城 · 戰後負擔 '+health.strain+' · 互信 '+q.trust.join(' / ')+'</small>',status+detail+(a.active&&g.towns[a.seat]?btn('定位國都','UI.locate('+JSON.stringify(a.seat)+')','ghost'):''))
 }).join('');
 const influence=Nation.cities(g).filter(c=>c.district.bid||Object.keys(c.district.influence).some(k=>k[0]==='P')).map(c=>row(c.name+(c.district.bid?' · 第 '+c.district.bid+' 日複核':''),'我村 '+(c.district.influence['P'+v.id]||0).toFixed(1)+'% · 本國 '+(Fronts.shares(c.district)[1]||0).toFixed(1)+'%')).join('');
 return shell('<div class="cols"><div>'+box('國都 · '+(town?.name||'待遷'),row(Fronts.policies[1].name,Fronts.policies[1].aim)+row('本國城數 / 戰後負擔',Fronts.condition(g,1).cities+' / '+Fronts.condition(g,1).strain)+relations)+'</div><div>'+box('列國動向',s.events.map(x=>row('第 '+x.day+' 日',E(x.text))).join('')||'暫無新報。')+box('地方商業佔有',influence||'尚無本村經營紀錄。')+'<small>每季依實際投資與消費供應重估。連續兩季達 75% 才評估地方歸附。外交由國家決定。</small></div></div>')
}
function submit(a,fields){
 for(const [k,id] of Object.entries(fields)){const val=document.getElementById(id).value;a[k]=k==='k'?val:Number(val)}

 UI.act({type:'state',...a})
}
function change(key,field,value){
 (UI.ui[key]??={})[field]=value;UI.refresh()
}
function fleet(key,current,i,value){
 const a=current.split(',');a[i]=Math.max(0,Math.min(999999,Math.floor(+value||0)));change(key,'fleet',a.join(','))
}
function post(id,op){
 const read=k=>document.getElementById(k+id);
 UI.act({type:'front',op,id,at:+read('at').value,hours:+read('hours').value,filter:read('filter').value,pass:read('pass').checked,fail:read('fail').value})
}
function coordinate(a){
 const read=k=>document.getElementById(k+a.id).value.trim();
 const encode=s=>{
  if(!/^\d{1,3}(?:\.\d{1,2})?\s*[,，]\s*\d{1,3}(?:\.\d{1,2})?$/.test(s))return '';
  return s.split(/[,，]/).map(n=>Math.round(Number(n)*100)).join('_')
 };
 const first=read('meet'),alt=read('alt');
 if(first&&!encode(first)||alt&&(!first||!encode(alt)))return UI.toast('請填入 X,Y 座標，最多兩位小數');
 if(first)a.points=[encode(first),encode(alt)].filter(Boolean).join('-');
 UI.act(a)
}
globalThis.StateView={coordinate,post,view,submit,change,fleet}
})();
