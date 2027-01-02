/* 同國五村。所有軍令、交易與議決均在主機的遊戲副本執行。 */
(()=>{
'use strict';
const vals=Object.values, ranks=['村正','議事','參議','參政','督辦','輔國'],limits=[0,10,30,60,100,200];
const topics={war:'征討',trade:'商路',make:'製造'},roles=['主攻','牽制','補給'];
const total=v=>v.merit+(v.meritSpent||0),rank=v=>limits.filter(n=>total(v)>=n).length;
const init=g=>g.league??={serial:0,bills:[],votes:{},active:[],decisions:[],calls:[],plans:[],notes:[],history:[],stats:{}};
const valid=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
const check=(ok,msg)=>Core.check(ok,msg);
function stat(g,v,key,n,enemy=0){
 if(!n||!v||!Number.isInteger(v.id)||g.players?.[v.id]!==v)return;
 const s=init(g),plan=s.plans.find(x=>x.by===v.id),realm=enemy||g.towns[plan?.target]?.owner;
 const add=table=>{const row=table[v.id]??={};row[key]=(row[key]||0)+n};
 add(s.stats);
 const books=s.campaigns??={};
 add(books[realm>1?realm:0]??={})
}
function log(g,text,realm=0){init(g).history.push({day:g.day,text,realm})}
function capture(g,t,old,peace){
 const s=init(g);s.plans=s.plans.filter(p=>p.target!==t.id);log(g,t.name+(peace?'歸附':'攻克')+' · '+Data.realms[old],old);
 if(!vals(g.towns).some(x=>x.owner===old)){
  const books=s.campaigns??={},report=books[old]||{};
  const shared=books[0]||{};
  s.history.push({day:g.day,text:Data.realms[old]+'失去最後一城',realm:old,report,shared});
  delete books[old];delete books[0];
  s.stats={};
  for(const table of vals(books))for(const [id,row] of Object.entries(table)){
   const dst=s.stats[id]??={};
   for(const [k,n] of Object.entries(row))dst[k]=(dst[k]||0)+n
  }
 }
}
function can(g,b){
 const t=g.towns[b.target];
 if(!t?.owner||t.owner!==b.owner||b.second&&g.towns[b.second]?.owner!==b.nextOwner)return '城權已變';
 if(b.kind==='war'){
  if(t.owner!==1){
   const r=Fronts.rel(g,1,t.owner);
   if(!r.war&&Math.max(r.truce,r.alliance,r.pact)>=g.day)return '盟約或休戰中';
   if(b.second){const next=Fronts.rel(g,1,b.nextOwner);if(next&&!next.war&&Math.max(next.truce,next.alliance,next.pact)>=g.day)return '次要戰區受盟約限制'}
  }
 }else if(b.kind==='trade'){
  if(g.towns[b.from]?.owner!==1||!Fronts.open(g,t.id,b.from))return '商路封閉或起點易主'
 }else if(t.owner!==1||!Object.hasOwn(t.mills,b.k)&&!Arsenal.demand(t)[b.k])return '本城沒有對應工坊或軍需';
 return ''
}
function score(g,b){
 const t=g.towns[b.target];
 if(b.kind==='war')return (t.owner===1?t.cap-t.men:1000/(1+t.men))+(t.seat?10:0);
 return (t.shortage.includes(b.k)?100:0)+(Arsenal.demand(t)[b.k]||0)-(t.district.stock[b.k]||0)/100
}
function voteKey(b,id){return b.kind+'_'+b.scope+'_'+id}
function resolve(g){
 const s=g.league;if(!s)return;
 s.active=[];s.decisions=[];
 for(const b of s.bills){
  b.reason=can(g,b);b.count=vals(s.votes).filter(x=>x===b.id).length;
  if(b.reason)s.decisions.push({...b,result:b.reason})
 }
 const order=s.bills.filter(b=>!b.reason).sort((a,b)=>b.power-a.power||b.count-a.count||score(g,b)-score(g,a)||a.id-b.id);
 for(const b of order){
  const conflict=s.active.find(a=>a.kind===b.kind&&(
   a.scope===b.scope||a.target===b.target&&a.k!==b.k||
   a.second===b.target&&b.second===a.target||
   b.kind==='war'&&a.level===6&&b.owner!==1&&a.owner!==1&&a.owner!==b.owner&&g.towns[a.second]?.owner!==b.owner||
   b.kind==='war'&&a.level===5&&!b.power&&a.owner===b.owner&&a.target!==b.target
  ));
  const tied=order.some(x=>x!==b&&x.kind===b.kind&&x.scope===b.scope&&x.count===b.count);
  const why=b.power?ranks[b.power-1]+'指定':'普通提案';
  const result=conflict?'讓位於第 '+conflict.id+' 案':why+'採行'+(tied||!b.power&&!b.count?' · 國家依軍情供需裁決':'');
  s.decisions.push({...b,result});if(!conflict)s.active.push(b)
 }
 s.bills=[];s.votes={}
}
function priority(g,kind,t,k='',from=''){
 let value=0;
 for(const b of g.league?.active||[]){
  if(b.kind!==kind)continue;
  const taken=g.towns[b.target].owner!==b.owner;
  if(taken&&!(kind==='war'&&b.owner>1&&(b.level===6||t.id===b.second)))continue;
  const match=t.id===b.target?5:t.id===b.second?4:b.level===6&&t.owner===b.owner?2:b.level===5&&t.owner===b.owner&&Core.dist(g,b.target,t.id)<=8?1:0;
  if(!match)continue;
  if(kind==='war'&&(t.id===b.second?t.owner!==b.nextOwner:t.owner!==b.owner))continue;
  if(kind!=='war'&&b.k!==k&&!(kind==='make'&&b.level>=5&&Data.items[b.k].req?.[k]))continue;
  if(kind==='trade'&&b.level<5&&from!==b.from)continue;
  value+=match+(from&&from===b.from?2:0)+(k&&k===b.k?1:0)
 }
 return value
}
function incoming(g,r){
 const list=[];
 for(const p of g.players)for(const c of p.trade.teams)if(c.aid?.request===r.id&&!c.turnBack&&!c.homeward)
  list.push({p:p.id,n:Math.min(c.aid.n,c.cargo[r.k]||0),day:g.day+Math.max(0,c.left-1)});
 for(const w of g.wars)if(w.request===r.id&&!w.back)list.push({p:w.player,n:w.men,day:w.arrival});
 return list
}
function gap(g,r){return Math.max(0,r.n-r.done-incoming(g,r).reduce((n,x)=>n+x.n,0))}
function aidEntry(g,r,text){
 const dest=r.k==='troops'?g.towns[r.target].name:g.players[r.by].name;
 init(g).history.push({day:g.day,realm:0,aid:r.id,text:'求援 #'+r.id+' · '+dest+' · '+item(r.k)+' · '+text})
}
function aidQuote(g,v,a){
 const r=openCalls(g).find(r=>r.id===a.id),n=a.n;
 check(r&&r.by!==v.id,'此求援已失效或來自本村');
 const left=gap(g,r);
 check(Number.isSafeInteger(n)&&n>0&&n<=left,'尚缺 '+left+'，請調整承援量');
 const title='求援 #'+r.id+' · '+g.players[r.by].name+' · '+item(r.k)+' '+n+'，派出後待承援 '+(left-n)+'。';
 if(r.k==='troops'){
  const h=g.state.rights.find(h=>h.id===a.right&&h.kind==='army'&&h.owner===v.id),t=g.towns[r.target];
  check(h&&Council.available(g,h)&&!h.offer&&t.owner===1,'兵權或城權已變更');
  const s=g.towns[h.city],quota=Council.remaining(g,h);
  check(n<=quota,'本季兵權餘 '+quota+' 人，尚差 '+(n-quota)+' 人');
  const q=Fronts.plan(g,s,t,n);
  check(!q.why.length,q.why.join('、'));
  return title+'\n'+s.name+' → '+t.name+'，預計第 '+(g.day+(q.reserve?6:0)+q.d)+' 日抵達。留守 '+(s.men-n+q.reserve)+' 人，動員後備 '+q.reserve+' 人，本季兵權餘 '+(quota-n)+' 人。\n國庫 '+q.cost+' 文、城糧 '+q.food+'、車 '+q.carts+'、牛 '+q.ox+'。確認託管調援？'
 }
 const plan=Voyages.helpPlan(g,v,'P'+r.by,r.k,n),{c,load,hire}=Voyages.preview(g,v,plan);
 return title+'\n領隊 '+v.heroes[plan.hero].name+'，護衛 '+plan.guard+'、挑夫 '+plan.porters+'、牛 '+plan.ox+'、車 '+plan.cart+'，載重 '+load+' / '+c.cap+'。\n村庫撥 '+c.out+' 文、糧 '+c.food+'、草 '+c.feed+'，另安置 '+hire+' 人共 '+hire*Estate.fee(v)+' 文。預計第 '+(g.day+c.left-1)+' 日抵達，按實交付。確認派遣？'
}
function delivered(g,v,id,n){
 const r=g.league?.calls.find(x=>x.id===id);if(!r||!n)return;
 r.done+=n;stat(g,v,'help',1);
  aidEntry(g,r,g.players[v.id].name+' 實交 '+n+'，累計 '+r.done+' / '+r.n+(r.done>=r.n?' · 已結案':''));
 if(r.k==='rice')stat(g,v,'grain',n);
 log(g,v.name+'援助'+g.players[r.by].name+' · '+item(r.k)+'實到 '+n,g.towns[g.league.plans.find(p=>p.by===v.id)?.target]?.owner||0)
}
function act(g,v,a){
 const s=init(g),by=v.id,level=rank(v),{op,target,kind,k,n}=a,t=valid(g.towns,target)&&g.towns[target];
 const city=t&&t.owner&&t.district,goods=valid(Data.items,k);
 const num=Number.isSafeInteger(n)&&n>0&&n<=99999;
 if(op==='ask'){
  check(num&&(k==='troops'?city&&t.owner===1:goods),'請選本國城池求兵或向本村送貨');
  check(!s.calls.some(r=>r.by===by&&r.k===k&&r.done<r.n&&!r.closed&&r.target===(k==='troops'?target:v.home)),'已有同類求援');
  s.calls=s.calls.filter(r=>!r.closed&&r.done<r.n);
  s.calls.push({id:++s.serial,by,k,n,target:k==='troops'?target:v.home,done:0});aidEntry(g,s.calls.at(-1),v.name+' 發單 '+n);return '已標記求援'
 }
 if(op==='send'||op==='cancel'){
  const r=s.calls.find(x=>x.id===a.id&&!x.closed);
  check(r,'求援已結束');
  if(op==='cancel'){check(by===r.by&&!incoming(g,r).length,'限本人且須等在途援助結清');r.closed=true;aidEntry(g,r,'已撤下，實收 '+r.done+' / '+r.n);return '已撤下'}
  check(by!==r.by&&num&&n<=gap(g,r),'承援超過缺口或非盟村');
  if(r.k==='troops'){
   check(g.towns[r.target].owner===1,'城池已易主');
   Council.act(g,v,{op:'command',target:r.target,id:a.right,n,auto:true});
   g.wars.at(-1).request=r.id
  }else{
   Voyages.help(g,v,'P'+r.by,r.k,n,0,false,{});
   v.trade.teams.at(-1).requestId=r.id;v.trade.teams.at(-1).aid.request=r.id
  }
  aidEntry(g,r,v.name+' 已派 '+n+'，待抵達');
  return '已派出援助'
 }
 if(op==='plan'){
  check(city&&t.owner>1&&valid(g.towns,a.from)&&g.towns[a.from].owner===1&&roles.includes(a.role)&&Number.isInteger(a.day)&&a.day>=g.day&&a.day<=g.day+360,'請核對集結城、敵城、任務與日期');
  s.plans=s.plans.filter(x=>x.by!==by);
  s.plans.push({by,target,from:a.from,role:a.role,day:a.day});
  log(g,v.name+'擔任'+a.role+'，約第 '+a.day+' 日自'+g.towns[a.from].name+'前往'+t.name,t.owner);return '分工已公布，出兵仍須自行下令'
 }
 if(op==='clear'){s.plans=s.plans.filter(x=>x.by!==by);return '已撤下分工'}
 check(valid(topics,kind),'議題無效');

 if(op==='vote'){
  check(level>=3&&s.bills.some(b=>b.id===a.id&&b.kind===kind),'參議以上可對有效議案投票');
  s.votes[voteKey(s.bills.find(x=>x.id===a.id),by)]=a.id;return '已記名表決'
 }
 check(city&&(kind==='war'||goods),'請選擇城池與物資');
 if(op==='note'){
  check(num,'請填報數量');
  s.notes=s.notes.filter(x=>x.by!==by||x.kind!==kind);
  s.notes.push({by,kind,target,n,k:kind==='war'?'troops':k,day:g.day,extra:a.extra===true});return '已回報'
 }
 check(op==='bill'&&level>=2,'議事以上方可提案');
 const power=a.power||0;check([0,4,5,6].includes(power)&&power<=level,'地位不足');
 check(kind!=='trade'||valid(g.towns,a.from)&&g.towns[a.from].owner===1&&a.from!==target,'請選不同的本國起點');
 const second=power>=5&&a.second||'';
 check(!second||valid(g.towns,second)&&g.towns[second].owner>0&&second!==target,'次要城池無效');
 if(second){
   const next=g.towns[second];
   if(kind==='make')check(next.owner===1,'分工限本國工坊');
   if(kind==='war')check(power===6?next.owner>1&&t.owner>1:next.owner===t.owner,'請選同一戰區，輔國可跨國排定征討次序');
  }
  const scope=power===6?'天下':power===5?'區域'+t.owner:power===4?'地方'+target:'表決';
 const bill={by,id:++s.serial,kind,target,k:kind==='war'?'':k,from:kind==='trade'?a.from:'',owner:t.owner,second,nextOwner:second?g.towns[second].owner:0,level:power||3,power,scope};
 s.bills=s.bills.filter(b=>b.by!==by||b.kind!==kind||!!b.power!==!!power);
 s.bills.push(bill);return '已列入下季議程'
}
const E=x=>Core.escape(String(x)),item=k=>k==='troops'?'援軍':Data.items[k]?.name||k;
const opt=(k,x)=>'<option value="'+E(k)+'">'+E(x)+'</option>';
const select=(name,options)=>'<select name="'+name+'" style="max-width:155px">'+options+'</select>';
const button=(op,text)=>'<button type="submit" value="'+op+'">'+text+'</button>';
const form=(body,id=0,kind='')=>'<form class="line" style="flex-wrap:wrap;gap:6px" onsubmit="League.submit(event,'+id+',\''+kind+'\')">'+body+'</form>';
function submit(e,id,kind){
 e.preventDefault();const a=Object.fromEntries(new FormData(e.target));
 for(const k of ['n','day','right','power'])if(k in a)a[k]=Number(a[k]);
 if(kind)a.kind=kind;
 UI.act({...a,type:'league',id,op:e.submitter.value,extra:a.extra==='1'})
}
const openCalls=g=>(g.league?.calls||[]).filter(r=>!r.closed&&r.done<r.n);
function request(g,v,r){
 const left=gap(g,r),troop=r.k==='troops',team=incoming(g,r);
 const rights=g.state.rights.filter(h=>h.owner===v.id&&h.kind==='army'&&h.city!==r.target&&!h.offer&&Council.available(g,h)&&Council.remaining(g,h)>0).map(h=>opt(h.id,g.towns[h.city].name+' · 餘 '+Council.remaining(g,h)+' 人')).join('');
 return '<div data-memory="aid-'+r.id+'" style="margin:8px 0"><b>#'+r.id+' · '+E(g.players[r.by].name)+' · '+(troop?g.towns[r.target].name:'送至本村')+'需'+E(item(r.k))+' '+r.n+'</b><br>實到 '+r.done+' · 在途 '+(r.n-left-r.done)+' · 缺 '+left+
 team.map(x=>'<br>'+E(g.players[x.p].name)+' '+x.n+'，預計第 '+x.day+' 日抵達').join('')+
 (v.id===r.by?(!team.length?form(button('cancel','撤下求援'),r.id):''):left?troop&&!rights?'<small>需其他城池的有效兵權及剩餘季額</small>':form((troop?select('right',rights):'')+'<input name="n" type="number" min="1" max="'+left+'" value="'+left+'" style="width:80px">'+button('send',troop?'預覽派援軍':'預覽派商隊'),r.id):'')+'</div>'
}
function mapCard(g,v,id,p){
 const calls=openCalls(g).filter(r=>p?r.k!=='troops'&&p.id===r.by:r.k==='troops'&&id===r.target);
 const plans=(g.league?.plans||[]).filter(x=>!p&&[x.from,x.target].includes(id));
 const notes=(g.league?.notes||[]).filter(x=>!p&&x.target===id);
 return calls.map(r=>request(g,v,r)).join('')+plans.map(x=>'<p>'+E(g.players[x.by].name)+' · '+x.role+' · 第 '+x.day+' 日</p>').join('')+notes.map(x=>'<p>'+E(g.players[x.by].name)+' · '+describe(x)+'</p>').join('')+
 '<button onclick="League.focus(\''+(p?p.home:id)+'\',\'aid\')">盟村求援</button><button onclick="League.focus(\''+(p?p.home:id)+'\',\'plan\')">作戰計畫</button>'
}

function focus(id,key='aid'){UI.ui.leagueCity=id;UI.page('coop',key)}
function describe(x){return (x.kind==='war'?'敵情':x.kind==='make'?(x.extra?'產能':'缺料'):(x.extra?'餘貨':'缺貨'))+' '+E(item(x.k))+' '+x.n}
function report(g,stats){
 return g.players.map(p=>{
  const r=stats[p.id]||{};
  return '<p><b>'+E(p.name)+'</b>　軍糧 '+(r.grain||0)+' · 軍備 '+(r.arms||0)+' · 敵軍減員 '+(r.loss||0)+' · 攻克 '+(r.city||0)+' · 援助 '+(r.help||0)+' · 軍功 +'+(r.points||0)+'</p>'
 }).join('')
}
function history(g){
 const s=g.league;
 if(!s?.history.length)return '尚無紀錄';
 const realms=[...new Set(s.history.map(h=>h.realm).filter(id=>id&&Data.realms[id]))];
 const picker=(title,key,list)=>'<label>'+title+'<select aria-label="'+title+'" onchange="League.filterHistory(this)" data-kind="'+key+'">'+opt('','全部')+list.map(([id,name])=>opt(id,name)).join('')+'</select></label>';
 const filters=picker('勢力','realm',realms.map(id=>[id,Data.realms[id]]))+picker('村莊','village',g.players.map(p=>[p.name,p.name]))+picker('事件','type',[['aid','求援與交付'],['report','戰役結算'],['other','其他大事']]);
 return '<div class="timeline-filter">'+filters+'<input type="search" aria-label="搜尋會盟年表" placeholder="日期、勢力、村名或事件" oninput="League.filterHistory(this)">'+s.history.slice().reverse().map(x=>'<div class="event-line" data-realm="'+Number(x.realm||0)+'" data-type="'+(x.report?'report':x.aid?'aid':'other')+'"><p>'+(Data.realms[x.realm]?E(Data.realms[x.realm])+'　':'')+'<button class="ghost" onclick="UI.day('+x.day+')">第 '+x.day+' 日</button>　'+E(x.text)+'</p>'+(x.report?'<details><summary>聯合作戰紀錄</summary>'+s.history.filter(e=>e.realm===x.realm&&!e.report&&e.day<=x.day).map(e=>'<p>第 '+e.day+' 日 '+E(e.text)+'</p>').join('')+report(g,x.report)+'<b>同期未指定戰線的共同貢獻</b>'+report(g,x.shared||{})+'</details>':'')+'</div>').join('')+'<small hidden>無符合紀錄</small></div>'
}
function filterHistory(el){
 const root=el.closest('.timeline-filter'),pick=k=>root.querySelector('[data-kind="'+k+'"]').value;
 const query=root.querySelector('input').value.trim().toLowerCase(),realm=pick('realm'),type=pick('type'),village=pick('village');
 let count=0;
 for(const row of root.querySelectorAll('.event-line')){
  row.hidden=!!((realm&&row.dataset.realm!==realm)||(type&&row.dataset.type!==type)||!row.textContent.includes(village)||!row.textContent.toLowerCase().includes(query));
  if(!row.hidden)count++
 }
 root.lastElementChild.hidden=!!count
}
function view(g,v,box,tab){
 const s=g.league||{calls:[],bills:[],active:[],plans:[],notes:[],decisions:[],votes:{},history:[],stats:{}};
 const focusId=globalThis.UI?.ui?.leagueCity;
 const cities=vals(g.towns).filter(t=>t.owner&&t.district).sort((a,b)=>Number(b.id===focusId)-Number(a.id===focusId));
 const options=ts=>ts.map(t=>opt(t.id,Data.realms[t.owner]+' · '+t.name)).join('');
 const own=options(cities.filter(t=>t.owner===1)),all=options(cities),enemy=options(cities.filter(t=>t.owner>1));
 const items=Object.keys(Data.items).map(k=>opt(k,item(k))).join('');
 const name=id=>E(g.players[id].name),town=id=>E(g.towns[id].name);
 const lv=rank(v),goods=select('k',items),target=select('target',all),qty='<input type="number" name="n" min="1" max="99999" value="10" style="width:82px">';
 const label=b=>topics[b.kind]+' · '+(b.level===6?Data.realms[b.owner]+' · ':'')+name(b.by)+' '+(b.power?ranks[b.power-1]+'指定':'提案')+' '+(b.from?town(b.from)+' → ':'')+town(b.target)+(b.second?' → '+town(b.second):'')+' '+E(item(b.k));
 const topic=globalThis.UI?.ui?.topic||'war';
 const topicTabs='<div class="flow-links">'+Object.entries(topics).map(([id,title])=>'<button class="'+(id===topic?'gold':'ghost')+'" onclick="UI.set(&quot;topic&quot;,&quot;'+id+'&quot;)">'+title+'</button>').join('')+'</div>';
 return box('五村議政 · '+ranks[lv-1],'<p>累計 '+total(v)+' 功　餘額 '+v.merit+' 功　'+(lv<6?'距'+ranks[lv]+'尚差 '+(limits[lv]-total(v))+' 功':'最高地位')+'</p><details><summary>地位與議政權限</summary><p>村正 0 · 回報　議事 10 · 提案　參議 30 · 表決</p><p>參政 60 · 地方　督辦 100 · 區域　輔國 200 · 全國</p><small>軍功兌換權籍不降級。指定優先於普通提案，互斥時高階優先，同級看票數，平票依軍情和供需決定。</small></details><small>本季軍功　'+Object.entries(v.meritBook?.season===Math.floor((g.day-1)/30)?v.meritBook.earned:{}).map(([k,n])=>({job:'委託',battle:'攻城',aid:'互助',grain:'軍糧',market:'供貨',contract:'合約',donation:'核銷',road:'驛道'}[k]||'其他')+' +'+n).join(' · ')+'</small>'+
 g.players.map(p=>'<p>'+name(p.id)+' · '+ranks[rank(p)-1]+' '+total(p)+' 功　駐兵 '+Core.count(p.troops)+'　口糧 '+Village.food(p)+'</p>').join(''))+
 (!tab||tab==='aid'? box('盟村求援','<small>物資送到本村，求兵進駐所選本國城池。承援按實到結算。</small>'+form(select('k',opt('troops','援軍')+items)+qty+select('target',own)+button('ask','發出求援'))+openCalls(g).map(r=>request(g,v,r)).join('')+s.calls?.filter(r=>r.done>=r.n).map(r=>'<p>'+name(r.by)+' · '+E(item(r.k))+' 已收齊 '+r.done+'</p>').join('') +'<details><summary>派送與結案紀錄</summary><input type="search" placeholder="單號、村名、物資" oninput="UI.filter(this,&quot;.aid-log&quot;)">'+((s.history||[]).filter(h=>h.aid).reverse().map(h=>'<p class="aid-log"><button onclick="UI.day('+h.day+')">第 '+h.day+' 日</button> '+E(h.text)+'</p>').join('')||'尚無派送紀錄')+'</details>'):'')+
 (!tab||tab==='plan'? box('聯合作戰 · 各村認領分工','<small>依驛路預覽，按計畫日自行出兵。兵權與指揮委任仍由原村管理。</small>'+form('集結 '+select('from',own)+' 目標 '+select('target',enemy)+select('role',roles.map(x=>opt(x,x)).join(''))+'第 <input name="day" value="'+(g.day+3)+'" type="number" min="'+g.day+'" style="width:78px"> 日'+button('plan','公布分工')+button('clear','撤下'))+
 s.plans.map(x=>{
  const p=g.players[x.by],troops=Core.count(p.troops)+p.corps.reduce((n,c)=>n+c.count,0);
  const food=Village.food(p.econ?.army?p.econ.camp:p),need=Core.dist(g,x.from,x.target)*troops*2;
  const marching=Core.armies(p).filter(m=>m.target===x.target),armies=g.wars.filter(w=>w.player===p.id&&w.to===x.target);
  const progress=marching.map(m=>(m.back?'返村':'出征')+' '+m.count+' 人 · 餘 '+m.left+' 日').concat(armies.map(w=>(w.back?'撤軍':'國軍')+' '+w.men+' 人 · 預計第 '+w.arrival+' 日抵達'));
  const supply=p.trade.teams.filter(c=>c.aid&&c.p?.to===x.from);
  if(supply.length)progress.push('往集結城補給 '+supply.length+' 隊');
  const dispatch=x.by===v.id&&g.towns[x.target].owner>1&&!marching.length?'<button onclick="UI.joint('+E(JSON.stringify(x.target))+')">帶入出征整備</button>':'';
  return '<p>'+name(x.by)+' · '+x.role+' 第 '+x.day+' 日　'+Core.path(x.from,x.target).map(town).join(' → ')+'<br>可整備 '+troops+' 人 · 口糧 '+food+' / 往返估需 '+need+' · '+(g.towns[x.target].owner===1?'已攻克':g.day>x.day?'已過期':!troops||food<need?'待整備':'可備戰')+' <button onclick="UI.locate('+E(JSON.stringify(x.target))+')">輿圖定位</button><br>實際動向 · '+(progress.join('、')||'尚無對應行軍或補給')+dispatch+'</p>'
 }).join('')):'')+
 (!tab||tab==='policy'? topicTabs+box('本季國策',s.decisions.filter(b=>b.kind===topic).map(b=>'<p>第 '+b.id+' 案 '+label(b)+' · '+b.count+' 票 · '+b.result+'</p>').join('')||'尚無議決，國家自主調度')+
 box('下季議程 · 第 '+(Math.ceil(g.day/30)*30)+' 日結算','<small>村正可回報，議事可提案，參議可投票。參政以上每季每類可指定一項。新案替換本人的同類案。製造請選有對應工坊或軍需的本國城。</small>'+
 Object.entries(topics).filter(([id])=>id===topic).map(([kind,title])=>'<details open><summary>'+title+' · 提報與指定</summary>'+form((kind==='trade'?'起點 '+select('from',own):'')+'目標 '+target+(kind==='war'?'':goods)+(lv>=5?'次序 '+select('second',opt('','不指定')+all):'')+
 (lv>=2?select('power',opt(0,'普通提案')+[4,5,6].filter(l=>lv>=l).map(l=>opt(l,ranks[l-1]+'指定')).join(''))+button('bill','提交議案'):'')+'<br>回報 '+(kind==='war'?'敵兵':select('extra',opt(0,kind==='make'?'缺料':'缺貨')+opt(1,kind==='make'?'產能':'餘貨')))+qty+button('note','回報'),0,kind)+'</details>').join('')+
 s.notes.filter(x=>x.kind===topic).map(x=>'<p>'+name(x.by)+' · 第 '+x.day+' 日 '+town(x.target)+' '+describe(x)+'</p>').join('')+
 s.bills.filter(b=>b.kind===topic).map(b=>'<p>第 '+b.id+' 案　'+label(b)+' · '+vals(s.votes).filter(x=>x===b.id).length+' 票 '+can(g,b)+'</p>'+(lv>=3?form(button('vote',s.votes[voteKey(b,v.id)]===b.id?'已支持':'投票'),b.id,b.kind):'')).join('')):'')+
 (!tab||tab==='history'? box('各戰線尚未結算的貢獻',report(g,s.stats)+'<small>出戰依敵國歸檔，後勤隨本村分工歸檔。無指定戰線的貢獻另列。敵軍減員含負傷。</small>')+
 box('山河年表 · 五村共同紀錄',history(g)):'')
}
function validate(g){
 const natural=n=>Number.isSafeInteger(n)&&n>=0;
 for(const v of g.players)check(natural(v.merit)&&natural(v.meritSpent??0)&&natural(total(v)),'軍功帳目不符');
 const s=g.league;if(!s)return;
 check(natural(s.serial)&&[s.calls,s.plans,s.notes,s.active,s.decisions,s.bills,s.history].every(Array.isArray),'會盟紀錄不完整');
 const validVillage=x=>natural(x.by)&&g.players[x.by]&&valid(g.towns,x.target);
 for(const r of s.calls)check(validVillage(r)&&natural(r.id)&&natural(r.n)&&natural(r.done)&&r.done<=r.n&&(r.k==='troops'||valid(Data.items,r.k)),'求援紀錄不符');
 for(const p of s.plans)check(validVillage(p)&&valid(g.towns,p.from)&&roles.includes(p.role)&&natural(p.day),'作戰紀錄不符');
 for(const b of [...s.bills,...s.active,...s.decisions])check(validVillage(b)&&valid(topics,b.kind)&&[0,4,5,6].includes(b.power)&&natural(b.id)&&(!b.second||valid(g.towns,b.second))&&(b.kind==='war'||valid(Data.items,b.k)),'議案紀錄不符')
}
globalThis.League={filterHistory,aidQuote,validate,history,rank,total,act,resolve,priority,stat,log,capture,delivered,openCalls,mapCard,view,submit,focus,gap};
})();

