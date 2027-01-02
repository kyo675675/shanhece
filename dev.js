/* 本機測試台。房間主機不載入此檔，也不接受以下操作。 */
(()=>{
'use strict';
const {check,escape:E}=Core,V=Village,keys=Object.keys,entries=Object.entries;
const stats=People.attrs;
const ranks=['無','初窺','熟練','精通','宗師'];
const num=(n,min=1,max=999999)=>{
 check(Number.isSafeInteger(n)&&n>=min&&n<=max,'請輸入 '+min+' 至 '+max+' 的整數');
 return n
};
const validKey=(dict,k)=>{check(Object.hasOwn(dict,k),'請先選擇有效項目');return k};
const need=x=>Math.ceil(4+x*x/500+Math.max(0,x-89)**2);
const beds=v=>Math.max(0,V.housing(v)-v.pop);
const gateHP=v=>[0,60,120,240][v.buildings.wall];
function fortify(v){v.gateTier=v.buildings.wall;v.gateHP=gateHP(v)}
function grant(v,k,t,n){v.ranks[k][t]+=n;v.troops[k]+=n}
function build(g,v,k,plan){
 validKey(V.buildings,k);
 if(!plan)check(!V.buildPrice(v,k).full,'已達上限，含施工中的數量');
 V.completeBuilding(g,v,plan||{key:k,reclaimed:false});
 if(k==='wall')fortify(v)
}
function readyVillage(g,v,war){
 const supplies=war?{cattle:20,hemp:500,iron:100,ration:3500,gunpowder:120,hemostatic:40}:{rice:1800,silk:100,tea:100,porcelain:100,horse:5,cattle:5};
 const squad={inf:14,pike:10,bow:12,cav:6,siege:5,gun:5};
 const places=war?Core.count(squad):12;
 while(beds(v)<places)build(g,v,'house');
 while(V.free(v)<Object.values(supplies).reduce((x,y)=>x+y,0))build(g,v,'store');
 for(const [k,n] of entries(supplies))V.add(v,k,n);
 v.gold+=100000;v.pop+=places;
 if(war){
  for(const [k,n] of entries(squad))grant(v,k,k==='siege'?1:2,n);
  v.fame=Math.max(100,v.fame);
  while(Core.barracks(v).capacity<Core.barracks(v).used+10)v.military.camps.push(2);
  v.military.kit.ram=(v.military.kit.ram||0)+1;
  return '已增援 52 名帶裝駐軍，補足出征糧餉與火藥'
 }
 if(!v.buildings.post)build(g,v,'post');
 const h=v.econ.post;h.gold+=25000;
 for(const [k,n,q] of [['rice',500,2],['hemp',300,2],['tea',50,3],['silk',35,5],['wood',80,2]])Industry.put(h,k,Math.min(n,Industry.free(v,'post')),q)
 return '已備商棧、12 名人手、牛馬、茶葉、絲綢與瓷器'
}
function modify(g,v,a){
 const {op,k,n}=a;
 switch(op){
 case 'fork':return '已建立測試副本，可收起面板自由試玩';
 case 'army':case 'merchant':return readyVillage(g,v,op==='army');
 case 'gold':v.gold+=num(n,1,100000000);return '銅錢 +'+n.toLocaleString('zh-TW')+' 文';
 case 'all':{
  const list=keys(Data.items);
  let total=0;
  // 倉位不足時輪流分配，避免前幾種貨物吃掉所有空間。
  const each=Math.min(100,Math.floor(V.free(v)/list.length));
  for(const key of list)total+=V.add(v,key,each);
  if(each<100)for(const key of list)total+=V.add(v,key,1);
  check(total,'倉庫已滿，可先增建穀倉');
  return '共入庫 '+total+' 件，'+(each===100?'全商品各加 100 件':'受庫容限制，每種至少 '+each+' 件')
 }
 case 'item':{
  validKey(Data.items,k);num(n);
  let added=n;
  if(a.dest==='post')v.trade.stash[k]=num((v.trade.stash[k]||0)+n,1,1e9);
  else {
   const place=a.dest==='shop'?'post':a.dest==='camp'?'camp':'home';
   added=Math.min(Industry.free(v,place),n);Industry.put(Industry.hold(v,place),k,added,num(a.q??2,1,6))
  }
  check(added,'倉庫已滿，可先增建穀倉');
  return Data.items[k].name+' +'+added+(a.dest==='post'?'，放在商棧待卸':'，已入'+({shop:'商棧',camp:'軍營'}[a.dest]||'村庫'))+(added<n?'（已滿）':'')
 }
 case 'gate':v.gate+=100;return '村口流民 +100 人';
 case 'people':case 'militia':{
  const q=Math.min(num(n),beds(v));
  check(q,'沒有空床，可先增建民房');v.pop+=q;
  if(op==='militia'){grant(v,'inf',0,q);while(Core.barracks(v).capacity<Core.barracks(v).used+2)v.military.camps.push(10)}
  return (op==='militia'?'護村鄉勇':'新村民')+' +'+q+' 人'+(q<n?'，床位已滿':'')
 }
 case 'mood':v.morale=Math.max(0,Math.min(100,v.morale+num(n,-10,10)));return '民心 '+v.morale;
 case 'boundary':{
  const h=v.heroes[num(a.hero,0,v.heroes.length-1)];validKey(stats,k);
  h[k]=num(n,1,People.cap(h,k));if(h.jobXp)h.jobXp[k]=0;return h.name+' · '+stats[k]+' '+h[k]
 }
 case 'detain':{
  const i=num(a.hero,0,v.heroes.length-1),h=v.heroes[i],town=keys(g.towns).find(k=>g.towns[k].owner>1);
  check(!V.busy(v,i)&&town,'請選閒將，並確認仍有敵城');
  h.captive={town,day:g.day,travel:Core.dist(g,v.home,town)};
  return h.name+' 被俘於'+g.towns[town].name+'，可至將領簿贖回'
 }
 case 'history':case 'prisoner':{
  const idx=g.people.pool.indexOf(Number(k));
  if(idx<0){
   const [id,nameEra,name]=Register.roster[Number(k)]||[];
   check(id,'找不到此人物');
   for(const p of g.players)for(const [where,list] of [['麾下',p.heroes],['村口',p.guests],['牢中',p.prison.map(c=>c.h)]]){
    if(list.some(h=>h.hid===id))return name+' 已在'+p.name+where
   }
   const city=keys(g.people.npc).find(t=>g.people.npc[t].hid===id);
   return name+' '+(city?'任職於'+g.towns[city].name:g.people.retired.includes(id)?'已退場':'遊歷中')
  }
  const hero=People.make(g,v,'',Register.roster[g.people.pool.splice(idx,1)[0]]);
  if(op==='history')v.guests.unshift(hero);else v.prison.push({h:hero,origin:v.home,day:g.day});
  People.record(g,v,hero);return hero.name+' 已入測試局'
 }
 case 'guests':for(let i=0;i<10;i++)v.guests.push(People.make(g,v));return '在野將領 +10 人';
 case 'hire':{
  check(v.guests.length,'沒有在野將領');check(beds(v),'沒有空床，可先增建民房');
  const hero=v.guests.shift();v.heroes.push(hero);People.record(g,v,hero,true);v.pop++;return hero.name+' 免費入籍'
 }
 case 'xp':case 'skill':{
  const h=v.heroes[num(a.hero,0,v.heroes.length-1)];
  if(op==='skill'){
   validKey(h.skills,k);h.skills[k]=num(n,1,4);
   return h.name+' · '+k+'調整為'+ranks[n]
  }
  num(n,1,10000);
  if(k==='level'){
   h.xp+=n;const delta=Math.floor(h.xp/100);h.level+=delta;h.xp%=100;People.gain(h,'war',delta,false);
   return h.name+' 等級 '+h.level+'，戰功經驗 '+h.xp+' / 100'
  }
  validKey(stats,k);check(h[k]<People.cap(h,k),'已達能力上限');
  h.jobXp??={};let xp=(h.jobXp[k]||0)+n;
  while(h[k]<People.cap(h,k)&&xp>=need(h[k])){xp-=need(h[k]);h[k]++}
  h.jobXp[k]=h[k]<People.cap(h,k)?xp:0;
  return h.name+' · '+stats[k]+' '+h[k]+(h[k]<People.cap(h,k)?'，餘 '+xp+' / '+need(h[k]):'，已達上限')
 }
 case 'build':build(g,v,k);return V.buildings[k][0]+' +1，現有 '+v.buildings[k];
 case 'finish':{
  const p=v.plans.shift();check(p,'沒有排定的工程');for(let j=0;j<(p.units||1);j++)build(g,v,p.key,p);return V.buildings[p.key][0]+'已竣工'
 }
 case 'repair':fortify(v);return '已修復城牆，耐久 '+v.gateHP;
 case 'study':case 'tech':case 'max':{
  const list=V.projects(v);
  if(op==='study')check(list.length,'沒有進行中的研究');
  const group=op==='max'?keys(V.T):[op==='study'?list[0].key:validKey(V.T,k)];
  const left=list.filter(s=>!group.includes(s.key)),rebate=v.tech.gewu>=5;
  for(const j of group){
   const current=list.find(s=>s.key===j);
   if(current)V.completeStudy(g,v,current,rebate);
   else if(op!=='max'){
    check(v.tech[j]<V.T[j][1].length,'這門科技已滿級');
    V.completeStudy(g,v,{key:j},rebate)
   }
   if(op==='max'&&Estate.specialty[j])v.tech[j]=V.T[j][1].length
  }
  v.study=left.shift()||null;v.studies=left;
  return op==='max'?'十九科全滿，進行中的研究已結算':V.T[group[0]][0]+'升至 '+v.tech[group[0]]+' 級'
 }
 case 'equip':{
  validKey(Core.gear,k);
  const tier=num(a.tier,1,Core.gear[k].length-1),cost=k==='siege'?5:1;
  const q=Math.min(num(n),Math.floor(v.ranks.inf[0]/cost))*cost;
  check(q,'護村鄉勇不足，請先補充'+(cost>1?'至少五人':''));
  v.ranks.inf[0]-=q;v.troops.inf-=q;grant(v,k,tier,q);
  return '鄉勇 '+q+' 人已轉為'+(cost===5?'重砲組 '+q/5+' 隊':Core.units[k][0]+' T'+tier)
 }
 case 'raid':check(!v.raid.arrival,'已有敵襲排定');v.raid.men=num(n,1,250);v.raid.arm=Arsenal.seed(v.raid.men,0);v.raid.arrival=g.day;return '下次日結算有 '+n+' 名山寇來襲，駐軍為零將直接失守';
 case 'fame':v.fame=Math.max(0,v.fame+num(n,-200,200));return '聲望 '+v.fame;
 case 'merit':v.merit+=100;return '測試村軍功增加一百';
 case 'drought':case 'blocked':g.state[op]=!g.state[op];return '測試情境已切換';
 case 'embargo':{const r=Fronts.rel(g,1,3);r.embargo=!r.embargo;return '北境臨時禁運已切換'}
 case 'war':g.testWar=true;return '下次日結算將判定一次國戰，仍依條件決定是否出兵';
 case 'intel':for(const key of keys(g.towns))Core.observe(g,v,key,5);return '已獲全境五階軍報，會照常過期';
 default:throw Error('未知的測試操作')
 }
}
function apply(world,id,a){
 check(!globalThis.Net?.active,'區網會盟中停用開發者工具');
 check(world&&!world.ended&&!world.battles.length,'請先結束會戰或開始新局');
 check(!world.ready[id],'本村已準備，請先取消準備');
 const g=structuredClone(world),v=g.players[id];
 g.testing=true;
 if(a.op==='restart'){
  const fresh=Core.newGame({sites:g.players.map(v=>v.site),names:g.players.map(v=>v.name),seed:num(a.n,1,4294967295),target:g.goal,mode:g.mode,difficulty:g.difficulty});
  fresh.testing=true;return {g:fresh,text:'已依指定種子重開測試局'}
 }
 if(a.op==='next'){
  check(g.players.length===1||a.n===1,'多人接力請每次推進一日');
  const out=Core.apply(g,id,{type:'next',n:a.n}),w=out.g;
  const event=w.halt?w.players[id].logs.find(x=>x.day>=w.day-1&&['event','bad'].includes(x.kind)):null;
  return {g:w,text:out.text||'已過 '+(w.day-world.day)+' 日'+(event?' · '+event.text:'')}
 }
 const text=modify(g,v,a);
 Core.log(g,v,'【測試】'+text,'good');g.revision++;Core.validate(g);
 return {g,text}
}
// 手動試打與連續試算使用同一份編制、相同的第一局種子，不讀寫世界亂數。
function trials(config,n=100){
 num(n,1,100);
 const r={win:0,loss:0,draw:0,ownLoss:0,enemyLoss:0,rounds:0};
 if(config.rules===3){r.breach=0;r.powder=0;r.cannon=0}
 for(let i=0;i<n;i++){
  const b=Battle.simulate({...config,seed:(config.seed+i)>>>0});
  if(config.rules===3){r.breach+=Number(!!b.broken);r.powder+=(config.own.ammo||0)-b.ammoLeft[0];r.cannon+=b.artillery[0]}
  r[b.outcome]++;for(const k of ['ownLoss','enemyLoss','rounds'])r[k]+=b[k]
 }
 for(const k of ['ownLoss','enemyLoss','rounds'])r[k]=Math.round(r[k]*10/n)/10;
 return r
}

const tabs={start:'快速測試',goods:'資源與財庫',people:'人口與民心',heroes:'武將與專長',build:'建築與科技',army:'軍事',time:'回合',world:'世界與除錯',sim:'自訂戰場'};
const modeNames={attack:'攻城',defend:'守城',field:'野戰'};
const buttons=(op,text,n='',k='',style='',disabled=false)=>`<button type="button" data-op="${op}" data-num="${n}" data-key="${k}" class="${style}" ${disabled?'disabled':''}>${text}</button>`;
const group=(label,content,detail='')=>`<section><h3>${label}</h3><div class="dv-row">${content}</div>${detail?'<p>'+detail+'</p>':''}</section>`;
const fmt=x=>x.toLocaleString('zh-TW');
const prefill={mode:'attack',fort:3,seed:12990,own_inf:31,own_pike:10,own_bow:14,own_cav:12,own_siege:10,own_ammo:30,own_ram:1,enemy_ammo:0,enemy_ram:0,enemy_inf:15,enemy_pike:8,enemy_bow:9,own_skill:85,enemy_skill:82,own_morale:85,enemy_morale:85,own_tech:1,enemy_tech:1};
let dialog=null,bridge=null,tab='start',saved={},undo=[],results=[];
function reset(){
 close();tab='start';saved={...prefill};undo=[];results=[]
}
function close(){
 if(dialog){dialog.close();dialog.remove();dialog=null}
 bridge=null
}
const input=(key,title,initial,min=1,max=999999)=>`<label>${title}<input type="number" name="${key}" value="${E(saved[key]??initial)}" min="${min}" max="${max}" step="1"></label>`;
function select(key,title,options){
 if(!options.some(([id])=>String(id)===String(saved[key])))saved[key]=options[0]?.[0]??'';
 return `<label>${title}<select name="${key}">${options.length?options.map(([id,label])=>`<option value="${E(id)}" ${String(saved[key])===String(id)?'selected':''}>${E(label)}</option>`).join(''):'<option value="">無相符項目</option>'}</select></label>`
}
function roster(v){
 const q=(saved.search||'').trim().toLowerCase();
 return entries(Data.items).filter(([k,i])=>(
  (!q||i.name.includes(q)||k.includes(q))&&
  (saved.filter!=='arms'||['weapon','firearm'].includes(i.cat)||['gunpowder','horse'].includes(k))&&
  (saved.filter!=='food'||V.foodKeys.includes(k))
 )).map(([k,x])=>[k,x.name+' · '+(saved.dest==='post'?(v.trade.stash[k]||0):(Industry.hold(v,saved.dest==='shop'?'post':saved.dest==='camp'?'camp':'home').stock[k]||0))])
}
function readNumber(key){const s=saved[key];return s===''?NaN:Number(s)}
function troopsForm(key,label){
 const names={...Object.fromEntries(entries(Core.units).map(([k,x])=>[k,x[0]])),siege:'砲手（五人一門）',ammo:'火藥',ram:'衝車',skill:'主將',morale:'士氣',tech:'科技'};
 return group(label,'<div class="dv-army">'+entries(names).map(([k,s])=>input(key+'_'+k,s,0,k==='morale'?1:0,k==='tech'?5:k==='skill'?115:k==='morale'?120:k==='ammo'?999999:k==='ram'?50:50000)).join('')+'</div>')
}
function config(){
 const mode=validKey(modeNames,saved.mode),fort=mode==='field'?0:num(+saved.fort,1,3);
 const c={exercise:true,rules:3,formation:2,mode,fort,gate:fort?num(readNumber('hp'),0,[0,60,120,240][fort]):0,seed:num(readNumber('seed'),1,4294967295),name:'試陣 · '+modeNames[mode]};
 for(const key of ['own','enemy']){
  const value=(k,min,max)=>num(readNumber(key+'_'+k),min,max);
  const side={name:key==='own'?'陸昭':'賀蘭朔',banner:key==='own'?'漢':'朔',skill:value('skill',0,115),morale:value('morale',1,120),doctrine:{},ammo:value('ammo',0,999999),kit:{ram:value('ram',0,50)},tech:value('tech',0,5)};
  for(const k of keys(Core.units))side[k]=value(k,0,50000);
  side.artillery=Math.floor(side.siege/5);
  check(Core.count(side)>0&&Core.count(side)<=50000,'每方合計須為 1 至 50,000 人');
  c[key]=side
 }
 return c
}
function summary(g,v){
 const data={村名:v.name,日期:g.day,村址:Core.sitePoint(v.site).ref,鄰城:g.towns[v.home].name,初始種子:g.initialSeed,目前種子:g.seed,指令序號:g.revision,
  本機席次:v.id+1,玩家:g.players.length,人口:v.pop,床位:V.housing(v),閒置:V.idle(v),村口流民:v.gate,銅錢:v.gold,欠款:v.debt,
  庫容:V.capacity(v),空位:V.free(v),口糧:V.food(v),商隊:v.trade.teams.length,駐軍:Core.count(v.troops),傷兵:v.hurt,出征:Core.armies(v).length,城門耐久:v.gateHP,
  曆序:[v.admin.season,g.marketSeason,g.economy.season],最近日結:g.state.day,時辰:g.state.hour,中央:g.state.nations[1],公役:v.duty,鄰城底帳:g.towns[v.home].district,權籍:g.state.rights,軍需:g.state.contracts,戰局:g.battles.map(b=>[b.id,b.target,b.hour]),軍團:g.wars,產區商隊:g.state.convoys,
  聲望:v.fame,民心:v.morale,國戰在途:g.wars.length,國戰待判定:!!g.testWar,敵襲日期:v.raid.arrival||'無',研究:V.projects(v).length,施工:v.plans.length,日俸:v.heroes.map(h=>[h.name,People.pay(h)]),資源池:g.deposits[v.site].stock,人物池:g.people.pool.length,科技:v.tech,建築:v.buildings,兵階:v.ranks};
 return E(JSON.stringify(data,null,2))
}
function page(g,v){
 const b=buttons,build=(k,s)=>b('build',s||V.buildings[k][0]+' +1','',k),current=V.projects(v);
 switch(tab){
 case 'start':{
  const last=!g.testing&&bridge.read('dev'),cp=bridge.read('dev-checkpoint');
  return group('進度管理',(!g.testing?b('fork','建立測試副本','','','accent'):'')+b('checkpoint','記錄測試點','','','',!!g.ended)+b('load','回到測試點','','','light',!cp)+(last?b('resume','繼續上次測試','','','light'):'')+b('download','匯出目前進度','','','light'),
    (cp?'測試點在 '+E(cp.g.players[cp.seat].name)+' 第 '+cp.g.day+' 日。':'可在任何時候記錄一個測試點。')+(last?' 新的測試會取代第 '+last.g.day+' 日的測試自動紀錄。':''))
   +group('重現開局',input('campaignSeed','世界種子',g.initialSeed,1,4294967295)+b('restart','依種子另開測試局'),'沿用村址、難度和戰役。正式紀錄不變。')
   +group('一鍵準備',b('army','備戰村')+b('merchant','行商村')+b('max','全科技滿級')+b('intel','全境軍報'),
    '備戰村增援 52 名帶裝駐軍。行商村增加 12 名人手、牛馬和貨物。兩者都會補十萬文，按需增建民房及穀倉。')
   +group('直接試玩',b('goto','自訂戰場與百場試算','','sim','accent')+b('goto','安排山寇來襲','','army','light')+b('goto','推進日期','','time','light'),
    '自訂戰場不消耗兵糧，也不影響戰役。')
 }
 case 'goods':
  return group('補充物資',b('all','全商品各 +100')+build('store')+b('gold','銅錢 +100,000',100000),'倉位不足會平均分配。村庫、商棧、軍營各自記帳。')
   +group('指定商品',select('dest','送往',[['village','村庫'],['shop','商棧'],['camp','軍營'],['post','商棧待卸']])+(saved.dest==='post'?'':select('quality','指定品質',[[2,'普通'],[1,'粗製'],[3,'優良'],[4,'精製'],[5,'極品'],[6,'名產']]))+select('filter','分類',[['any','全部'],['arms','兵械與軍需'],['food','口糧']])+`<label>搜尋<input type="search" name="search" placeholder="名稱或代碼" value="${E(saved.search||'')}"></label><div class="dv-row" id="dv-items">${select('goods','商品與現存',roster(v))}</div>`+input('qty','數量',100)+b('item','加入物資'),'指定品質只補貨，不改變名產歸屬。商棧待卸沿用舊版流程，卸貨後進入村庫。')
   +group('自訂金額',input('cash','銅錢',10000,1,100000000)+b('gold','補入財庫'));
 case 'people':
  return group('戶籍與安置',b('gate','村口流民 +100')+build('house'),'村口 '+v.gate+' 人，空床 '+beds(v)+' 張。')
   +group('直接入籍',input('people','人數',10)+b('people','加入村民'),'無需支付安置費，超出床位時只加入能安置的人數。')
   +group('民心　'+v.morale,b('mood','民心 −10',-10,'','light')+b('mood','民心 +10',10));
 case 'heroes':{
  const pick=select('hero','將領',v.heroes.map((h,i)=>[i,(i+1)+' · '+h.name+' Lv.'+h.level])),h=v.heroes[+saved.hero];
  return group('招賢　·　在野 '+v.guests.length+' 人',b('guests','在野將領 +10')+b('hire','首位免費入籍'+(v.guests.length?' · '+E(v.guests[0].name):''),'','','',!v.guests.length)+build('house'))
   +group('歷史人物測試',select('historic','候選',Register.roster.map((r,j)=>[j,r[1]+' · '+r[2]]))+b('history','加入村口')+b('prisoner','模擬俘獲'),'若已出現，將顯示所在位置。')
   +group('將領與經驗',pick+select('attr','項目',[...entries(stats).map(([k,t])=>[k,t+' '+h[k]+(h[k]>=People.cap(h,k)?' · 已滿':' · '+(h.jobXp?.[k]||0)+'/'+need(h[k]))]),['level','戰功經驗 '+h.xp+'/100']])+input('xp','經驗',100,1,10000)+b('xp','增加經驗')+input('boundary','能力設定',100,1,120)+b('boundary','指定能力值')+b('detain','模擬我方被俘'),
   '職務經驗依 R2 成長公式換算，通常上限100，歷史人物主副項120。')
   +group(E(h.name)+' · 專長',select('skill','專長',entries(h.skills).map(([k,q])=>[k,k+' · '+ranks[q]]))+select('tier','調整為',ranks.map((t,i)=>[i,t]).slice(1))+b('skill','設定階級'))
 }
 case 'build':
  return group('即時營造',select('building','設施與現有數量',entries(V.buildings).map(([k,t])=>[k,t[0]+' '+v.buildings[k]+(['post','wall','school'].includes(k)?' / '+t[6]:'')]))+b('build','免費增建')+b('finish','首項工程竣工','','','light',!v.plans.length),v.plans.length?'下一項工程為'+V.buildings[v.plans[0].key][0]+'。':'目前沒有施工中的工程。')
   +group('城防與格物院',build('school')+build('wall')+b('repair','修復城牆'),'城牆 '+v.buildings.wall+' 級，耐久 '+v.gateHP+' / '+gateHP(v)+'。')
   +group('研究',select('tech','科別',entries(V.T).filter(([k])=>Estate.specialty[k]).map(([k,t])=>[k,t[0]+' '+v.tech[k]+' 級']))+b('tech','升一級')+b('study','首項研究完成','','','light',!current.length)+b('max','全科技滿級','','','light'),current.length?'正在研究 '+current.map(s=>V.T[s.key][1][v.tech[s.key]]).join('、')+'。':'沒有進行中的研究。');
 case 'army':{
  const unit=select('unit','兵種',entries(Core.units).map(([k,u])=>[k,u[0]+' · '+v.troops[k]])),cannon=saved.unit==='siege';
  return group('駐軍 '+Core.count(v.troops)+' 人　·　可轉編鄉勇 '+v.ranks.inf[0]+' 人',input('recruits','人數',10)+b('militia','補充護村鄉勇')+build('house'),'佔用空床，加入未配裝刀盾。現有 '+beds(v)+' 張空床。')
   +group('帶裝編制',unit+select('rank','配備',cannon?[[1,'重砲組']]:[[1,'T1'],[2,'T2'],[3,'T3']])+input('men',cannon?'組數':'人數',cannon?1:5)+b('equip','鄉勇轉編'),
     '免銀錢、兵械和科技條件。每組重砲需要 5 人，其他兵種各需 1 人。依可用鄉勇數量轉編。')
   +group('測試村防',input('raid','敵軍人數',12,1,250)+b('raid','安排山寇來襲','','','',!!v.raid.arrival)+b('goto','前往回合','','time','light'),v.raid.arrival?'已排定第 '+v.raid.arrival+' 日來襲。':'安排後，下一次日結算將觸發實際村防戰。')
 }
 case 'time':
  return group('目前第 '+g.day+' 日',[1,3,5,8,10,24,30].map(n=>b('next','推進 '+n+' 日',n,'','',n!==1&&g.players.length>1)).join(''),
    g.players.length===1?'逐日結算，遇事件、戰鬥或結局時停止。':'同機接力僅能準備一日，等全村同意後結算。')
   +group('最新紀事','<ol>'+v.logs.slice(0,6).map(l=>`<li>第 ${l.day} 日　${E(l.text)}</li>`).join('')+'</ol>');
 case 'world':
  return group('國政與供應',b('merit','軍功 +100')+b('drought',g.state.drought?'解除旱災':'產區旱災')+b('embargo',Fronts.rel(g,1,3).embargo?'解除禁運':'北境禁運')+b('blocked',g.state.blocked?'恢復通行':'阻斷產區貨運'),'只影響本機測試局。可由下方摘要比對各帳。')+group('聲望 '+v.fame+'　·　國戰在途 '+g.wars.length,b('fame','聲望 −200',-200,'','light')+b('fame','聲望 +200',200)+b('war',g.testWar?'已安排國戰判定':'下回合判定國戰','','','',g.testWar)+b('intel','全境軍報'),'國戰仍受條約、守備與補給限制。全境軍報會按日衰減。')
   +group('目前資料摘要',b('copy','複製摘要')+b('download','匯出進度','','','light')+'<pre id="dv-summary" tabindex="0">'+summary(g,v)+'</pre>');
 case 'sim':
  return '<div class="dv-row">'+select('mode','戰場',entries(modeNames))+(saved.mode==='field'?'':select('fort','城防',[[1,'一級'],[2,'二級'],[3,'三級']])+input('hp','城門耐久',[0,60,120,240][saved.fort],0,[0,60,120,240][saved.fort]))+input('seed','起始種子',12990,1,4294967295)+b('copyArmy','複製駐軍')+b('dry','抽空火藥')+b('swap','交換雙方','','','light')+b('defaults','重設','','','light')+'</div>'
   +troopsForm('own','我軍 · '+({defend:'守方',attack:'攻方',field:'左軍'})[saved.mode])+troopsForm('enemy','敵軍 · '+({defend:'攻方',attack:'守方',field:'右軍'})[saved.mode])
   +group('獨立演武',b('launch','進入試打','','','accent')+b('trial','試算一場')+b('batch','試算 100 場')+b('million','百萬會戰')+'<div id="dv-results">'+results.join('')+'</div>','自訂每方上限五萬。「百萬會戰」另用雙方各百萬人的固定編制，種子 27013，不改本局。砲手五人一門，餘員僅操作輕械。試算按種子逐一加 1，使用預設陣形、不加軍令。保留最近兩次結果。')
 }
}

function message(text,error=false){
 if(!dialog)return;
 const status=dialog.querySelector('output');status.textContent=text;status.classList.toggle('dv-error',error)
}
function draw(text='',top=false){
 const {g,seat}=bridge.world(),v=g.players[seat],b=buttons;
 const scroll=top?0:dialog.querySelector('article')?.scrollTop||0;
 dialog.innerHTML=`<div class="dv-layout">
  <div class="dv-header"><h2>開發者測試</h2><span class="dv-badge">${g.testing?'測試中':'正式進度'}</span><button type="button" data-op="close" aria-label="收起測試面板">×</button></div>
  <div class="dv-strip"><b>${E(v.name)} · 第 ${g.day} 日</b><span>人口 ${v.pop} / ${V.housing(v)}</span><span>閒置 ${V.idle(v)}</span><span>銅錢 ${fmt(v.gold)}</span><span>空倉 ${fmt(V.free(v))}</span><span>駐軍 ${Core.count(v.troops)}</span></div>
  <div class="dv-center"><nav>${entries(tabs).map(([k,t])=>`<button type="button" data-op="goto" data-key="${k}" aria-current="${tab===k}">${t}</button>`).join('')}</nav>
  <article>${page(g,v)}</article></div>
  <div class="dv-footer"><output role="status"></output>${b('undo','復原上一步','','','light',!undo.length)}${g.testing?(bridge.read(0)?b('normal','回正式進度','','','light'):b('home','返回標題','','','light')):''}${b('close','收起')}</div>
 </div>`;
 dialog.querySelector('article').scrollTop=scroll;
 dialog.querySelector('[aria-current="true"]').scrollIntoView({block:'nearest',inline:'nearest'});
 message(text||(g.ended?'本局已結束，可讀取測試點或復原。':g.testing?'測試進度獨立保存，正式紀錄不受影響。':'第一次改動會另存測試進度，保留正式存檔。'))
}
function capture(){
 for(const field of dialog.querySelectorAll('[name]'))saved[field.name]=field.value
}
function handle(op,k,q){
 const api=bridge,{g,seat}=api.world();
 if(op==='close')return close();
 check(!globalThis.Net?.active,'區網會盟中停用測試');
 capture();
 switch(op){
 case 'goto':tab=validKey(tabs,k);return draw('',true);
 case 'home':close();api.home();return;
 case 'checkpoint':api.store('dev-checkpoint',{...g,testing:true},seat);return draw('已記錄第 '+g.day+' 日，隨時可回到這個測試點。');
 case 'load':case 'resume':case 'normal':{
  const s=api.read(op==='normal'?0:op==='load'?'dev-checkpoint':'dev');
  check(s,'找不到這份紀錄');
  if(op==='normal'){
   check(!s.g.testing,'找不到正式紀錄');close();api.restore(s);return
  }
  undo=[];api.commit({...s.g,testing:true},s.seat,true);if(dialog)draw('已讀取第 '+s.g.day+' 日的測試進度。');return
 }
 case 'undo':{
  const last=undo.at(-1);check(last,'尚無可復原的測試操作');
  api.commit({...last.g,testing:true},last.seat,true);undo.pop();if(dialog)draw('已復原至「'+last.text+'」之前。');return
 }
 case 'download':api.download();return;
 case 'copy':{
  const pre=dialog.querySelector('#dv-summary');window.getSelection().selectAllChildren(pre);
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(pre.textContent).then(()=>message('已複製資料摘要。'),()=>message('已選取資料，按 Ctrl+C 複製。'));
  else message('已選取資料，按 Ctrl+C 複製。');return
 }
 case 'dry':saved.own_ammo=0;return draw('我軍火藥歸零，村庫不變。');
 case 'copyArmy':{
  const v=g.players[seat];
  for(const k of keys(Core.units))saved['own_'+k]=v.troops[k]+v.corps.reduce((a,c)=>a+c.units[k],0);
  saved.own_siege=v.ranks.siege[1]+v.corps.reduce((a,c)=>a+c.ranks.siege[1],0);
  saved.own_ram=Math.min(50,v.military.kit.ram||0);
  saved.own_ammo=(v.econ.army?v.econ.camp.stock:v.stock).gunpowder||0;
  saved.own_morale=v.morale||1;return draw('已複製後備和駐隊兵數、重砲手、衝車及庫中火藥。')
 }
 case 'swap':
  for(const key of [...keys(Core.units),'morale','skill','tech','ammo','ram']){
   const x='own_'+key,y='enemy_'+key;[saved[x],saved[y]]=[saved[y],saved[x]]
  }
  return draw('已交換雙方編制。');
 case 'defaults':for(const side of ['own','enemy'])for(const k of keys(Core.units))saved[side+'_'+k]=0;
  Object.assign(saved,prefill,{hp:240});return draw('已重設為雁門攻城戰。');
 case 'million':{
  const army={inf:400000,pike:300000,bow:200000,cav:100000,morale:90,skill:80};
  close();api.launch({rules:3,mode:'field',formation:2,seed:27013,name:'百萬會戰 · 演武',
   own:{...army,name:'中原聯軍',banner:'漢'},enemy:{...army,name:'北境聯軍',banner:'朔'}});
  return
 }
 case 'launch':{
  const c=config();close();api.launch(c);return
 }
 case 'trial':case 'batch':{
  const count=op==='trial'?1:100,c=config(),r=trials(c,count);
  results.unshift(`<p><b>${modeNames[c.mode]}${c.fort?' '+c.fort+' 級 · 門 '+c.gate:''} · ${Core.count(c.own)} 對 ${Core.count(c.enemy)} · 種子 ${c.seed}</b>　${r.win} 勝　${r.draw} 平　${r.loss} 敗<br>平均 ${r.rounds} 輪，雙方平均減員 ${r.ownLoss} / ${r.enemyLoss} 人<br>破門 ${r.breach} 場 · 我軍每場開砲 ${r.cannon/count} 發 · 平均耗藥 ${r.powder/count}</p>`);
  results.length=Math.min(2,results.length);draw('試算完成，戰役進度未變。');dialog.querySelector('#dv-results').scrollIntoView({block:'nearest'});return
 }
 }
 const a={op,k,n:q?+q:readNumber(({boundary:'boundary',restart:'campaignSeed',gold:'cash',item:'qty',people:'people',militia:'recruits',equip:'men',xp:'xp',skill:'tier',raid:'raid'})[op])};
 if(op==='item'){a.k=saved.goods;a.dest=saved.dest;a.q=+saved.quality||2}
 if(op==='build'&&!k)a.k=saved.building;
 if(op==='tech')a.k=saved.tech;
 if(op==='history'||op==='prisoner')a.k=saved.historic;
 if(['xp','skill','boundary','detain'].includes(op)){a.hero=+saved.hero;a.k=op==='skill'?saved.skill:saved.attr}
 if(op==='equip'){a.k=saved.unit;a.tier=+saved.rank}
 const out=apply(g,seat,a);
 const nextSeat=out.g.ready[seat]&&!out.g.battles.length?out.g.players.find(p=>!out.g.ready[p.id]).id:seat;
 api.commit(out.g,nextSeat,false);
 undo.push({g,seat,text:out.text});if(undo.length>12)undo.shift();
 if(dialog)draw(out.text)
}
function open(api){
 if(dialog||globalThis.Net?.active)return;
 if(api.world().g.ended)tab='start';
 bridge=api;dialog=document.createElement('dialog');dialog.className='dv';dialog.setAttribute('aria-label','開發者測試');
 dialog.addEventListener('click',e=>{
  const t=e.target.closest('button[data-op]');if(!t)return;
  try{handle(t.dataset.op,t.dataset.key,t.dataset.num)}catch(err){message(err.message,true)}
 });
 dialog.addEventListener('input',e=>{
  if(e.target.name!=='search')return;
  capture();dialog.querySelector('#dv-items').innerHTML=select('goods','商品與現存',roster(bridge.world().g.players[bridge.world().seat]))
 });
 dialog.addEventListener('change',e=>{
  if(['mode','fort','unit','hero','filter','dest'].includes(e.target.name)){
   capture();if(e.target.name==='unit')saved.men=saved.unit==='siege'?1:5;
   if(e.target.name==='fort')delete saved.hp;
   draw()
  }
 });
 dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
 document.body.appendChild(dialog);draw('',true);dialog.showModal();
 dialog.querySelector('[aria-current="true"]').scrollIntoView({block:'nearest',inline:'nearest'})
}
globalThis.DevTools={open,close,reset,apply,trials,get active(){return !!dialog}};
reset()
})();

