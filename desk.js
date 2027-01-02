/* 本機與聯機共用的表單只送出指令，資料驗證與結算都由世界處理。 */
(()=>{
'use strict';
const E=s=>Core.escape(s),I=()=>Industry,P=People,A=Estate,entries=Object.entries,keys=Object.keys,fmt=n=>n.toLocaleString('en-US'),goods=k=>Data.items[k]?.name||k;
const card=(title,body,open=false)=>'<details class="sc-card" '+(open?'open':'')+'><summary>'+title+'</summary><div>'+body+'</div></details>';
const row=(a,b='')=>'<div class="sc-row"><span>'+a+'</span><div>'+b+'</div></div>';
const field=(label,id,value=0,type='number')=>'<label>'+label+'<input name="'+id+'" type="'+type+'" value="'+E(value)+'" '+(type==='number'?'min="0"':'maxlength="24"')+'></label>';
const select=(label,id,opts,val)=>'<label>'+label+'<select name="'+id+'">'+opts.map(([k,s])=>'<option value="'+E(k)+'" '+(String(k)===String(val)?'selected':'')+'>'+E(s)+'</option>').join('')+'</select></label>';
const tick=(label,id,on)=>'<label><input type="checkbox" name="'+id+'" '+(on?'checked':'')+'>'+label+'</label>';
const btn=(t,data,confirm='')=>'<button type="button" onclick="Desk.send(this,'+E(JSON.stringify(data))+','+E(JSON.stringify(confirm))+')">'+t+'</button>';
const form=(s,t,data,confirm='')=>'<div class="sc-form">'+s+btn(t,data,confirm)+'</div>';
const pick=v=>[[-1,'撤回／未任職'],...v.heroes.flatMap((h,i)=>Village.busy(v,i)?[]:[[i,h.name]])];
const manage=(op,more={})=>({type:'manage',op,...more});
function send(el,data,confirmText){
 const f=el.closest('.sc-form');
 if(f)for(const x of f.querySelectorAll('[name]')){
  const k=x.name,value=x.type==='checkbox'?x.checked:x.type==='number'||['i','n','q','work','hero','to'].includes(k)?Number(x.value):x.value;
  if(k.includes('.')){const [key,index]=k.split('.');(data[key]??=[])[+index]=value}
  else if(k.startsWith('part_')){if(value)(data.parts??=[]).push(k.slice(5))}
  else data[k]=value
 }
 if(['farm','workshops'].includes(data.op))data.i--;
 if(data.op==='save'&&!data.parts)return UI.toast('請選擇要保存的產業');
 if(data.type==='v.build'&&data.key!=='field')delete data.crop;
 if(data.op==='preview'){
  if(!Number.isSafeInteger(data.n)||data.n<0||data.n>1e8)return UI.toast('請輸入有效件數');
  const v=current,used={},making=v.shops.filter(w=>w.authorized).reduce((n,w)=>n+(w.batch?.out[data.k]||0),0);
  const plan=A.chain(v,data.k,data.restock?data.n:Math.max(0,data.n-making),data.restock,used);
  const parts=new Set([data.k,...keys(plan.lines),...keys(plan.raw),...keys(used),...keys(plan.missing)]);
  const links=[...parts].map(k=>{
   const l=plan.lines[k],hero=l&&v.heroes[v.admin.roles[l.role]?.hero],active=l&&v.shops.filter(w=>w.key===k&&w.authorized&&!w.paused&&!w.refit);
   const inWork=v.shops.reduce((n,w)=>n+(w.batch?.out[k]||0),0);
   const available=v.stock[k]||0;
   const details=l?'<small>'+l.n+' 批 · '+l.work+' 基礎工日 · '+(hero?E(hero.name)+' 損耗 '+(A.loss(v,l.role)*100).toFixed(2)+'%':'缺主管')+' · '+(active.length?'授權 '+active.length+' 坊，工匠 '+active.reduce((n,w)=>n+w.workers,0)+' 人':'缺可用授權產線')+'</small>':'';
   return row('<button type="button" class="ghost" onclick="UI.obtain('+E(JSON.stringify(k))+')">'+goods(k)+' ›</button>'+details,
    '村庫 '+available+' · 在製 '+inWork+' · 抵用 '+((used[k]||0)+(k===data.k&&!data.restock?Math.min(data.n,making):0))+(plan.missing[k]?' · 尚缺 '+plan.missing[k]:''))
  }).join('');
  f.querySelector('output').innerHTML='基礎 '+plan.time+' 工日 · 託管加權損耗 '+(plan.rate*100).toFixed(2)+'%。以現貨與在製品抵扣，實際投料依品質、保糧及開工時耗損。'+links;
  return
 }
 if(data.op==='rotation'){
  const rows=current.fields.filter((w,j)=>data.scope==='range'?j+1>=data.first&&j+1<=data.last:data.scope==='absent'?currentDay<90&&w.days<currentDay:data.scope==='idle'?!w.workers:w.crop===data.scope);
  if(!rows.length)return UI.toast('沒有符合的田畝，請改選範圍');
  confirmText='共 '+rows.length+' 田，立即改種 '+rows.filter(w=>!w.days).length+' 田，下一期 '+rows.filter(w=>w.days).length+' 田。收回這些田的委任，繼續？'
 }
 if(data.op==='workshops'){
  const batch=current.shops.slice(data.i,data.i+data.n),blocked=[];let wood=0,stone=0,days=0,staff=0;
  if(data.i<0||!batch.length||batch.length!==data.n)return UI.toast('請確認工坊起訖編號');
  batch.forEach((w,j)=>{
   staff+=data.work-w.workers;
   if(w.key===data.k)return;
   if(w.batch||w.refit||w.target||w.restock)blocked.push(data.i+j+1);
   if(!w.fresh){const q=Village.remodelPrice(current,w);wood+=q.wood;stone+=q.stone;days=Math.max(days,q.days)}
  });
  if(blocked.length)return UI.toast('第 '+blocked.join('、')+' 坊仍有工單或改裝，整批未送出');
  confirmText='調整 '+batch.length+' 坊 · 工匠增減 '+staff+' 人 · 木 '+wood+' 石 '+stone+' · 最長 '+days+' 日，確認？'
 }
 if(data.op==='apply'){
  if(!data.parts?.length)return UI.toast('請至少勾選一項產業');
  const p=current.admin.presets[data.i],q=A.retrofit(current,{...p,parts:data.parts});
  if(q.conflicts)return UI.toast('有 '+q.conflicts+' 坊尚有工單或正在改裝，整批未變更');
  if(q.staff>Village.idle(current))return UI.toast('工匠不足，尚缺 '+(q.staff-Village.idle(current))+' 人');
  const wood=Math.max(0,q.wood-(current.stock.wood||0)),stone=Math.max(0,q.stone-(current.stock.stone||0));
  if(wood||stone)return UI.toast('改裝尚缺 '+[wood?'木 '+wood:'',stone?'石 '+stone:''].filter(Boolean).join('、'));
  confirmText='套用 '+data.parts.map(k=>A.labels[k]).join('、')+'。改裝 '+q.changes.length+' 坊，木 '+q.wood+' 石 '+q.stone+'，工匠增減 '+q.staff+' 人，衝突 '+q.conflicts+' 坊。未選部分不變，確認？'
 }
 if(data.op==='role'&&data.i!==-2){
  const v=current,k=data.k,old=v.admin.roles[k],h=v.heroes[data.i];
  const affected=v.shops.filter(w=>w.authorized&&Village.recipe(w.key).workshop===k).length;
  const next={...v,admin:{...v.admin,roles:{...v.admin.roles,[k]:{...old,hero:data.i}}}};
  const show=(world,i)=>i>=0?world.heroes[i].name+' · 損耗 '+(A.loss(world,k)*100).toFixed(2)+'%':'未任命';
  confirmText=A.labels[k]+'主管 '+show(v,old.hero)+' → '+show(next,data.i)+'。'+(affected?'涉及 '+affected+' 座授權工坊。':'')+(h?'新任 '+P.attrs[A.roleStat(k)]+' '+h[A.roleStat(k)]+'。':'撤回後停止此項託管。')+'確定異動？'
 }
 if(confirmText&&!confirm(confirmText))return;
 UI.act(data)
}
let current,currentDay;
function posting(v,i){
 const h=v.heroes[i],role=entries(v.admin.roles).find(([k,r])=>r.hero===i)?.[0];
 return h.fallen?'陣亡':h.injury?'傷休 '+h.injury+' 日':v.corps?.some(c=>c.hero===i)?'駐軍主將':h.captive?(h.captive.due?'獲釋返村':'被俘'):role?A.labels[role]:v.recruiter===i?'開棚招賢':v.trade.teams.some(c=>c.passenger===i)?'調任途中':v.trade.teams.some(c=>c.hero===i)?'行商':Core.armies(v).some(m=>m.hero===i)?'出征':Village.projects(v).some(s=>s.hero===i||s.aides?.includes(i))?'格物院':Village.busy(v,i)?'執行政令':'閒置'
}
function search(el){
 const box=el.closest('.sc-search'),read=k=>box.querySelector('[name="'+k+'"]').value,sort=read('sort'),list=box.querySelector('section');
 const rows=[...list.children].sort((a,b)=>sort==='none'?a.dataset.order-b.dataset.order:sort==='pay'?a.dataset.pay-b.dataset.pay:b.dataset[sort]-a.dataset[sort]);
 for(const r of rows){
  r.style.display=(r.textContent.includes(read('word').trim())&&(!read('village')||r.dataset.village===read('village'))&&(!read('job')||r.dataset.job===read('job')))?'':'none';
  list.append(r)
 }
 box.querySelector('output').textContent='共 '+rows.filter(r=>!r.style.display).length+' 人'
 const chosen=rows.filter(r=>r.querySelector('input')?.checked);
 const out=box.querySelector('.sc-compare');
 for(const x of list.querySelectorAll('input'))x.disabled=chosen.length>=2&&!x.checked;
 if(out)out.innerHTML=chosen.length===2?'<b>'+chosen.map(r=>E(r.dataset.title)).join(' ／ ')+'</b>'+[...P.keys,'pay'].map(k=>row(P.attrs[k]||'日俸',chosen.map(r=>r.dataset[k]).join(' ／ '))).join('')+chosen.map(r=>'<small>'+E(r.dataset.title)+' · '+([...r.querySelectorAll('[data-perk]')].map(t=>E(t.textContent)+'：'+E(t.title)).join('；')||'無專長')+'</small>').join(''):'勾選兩人比較能力與日俸（已選 '+chosen.length+' 人）'
}
function overview(g,v){
 const all=g.players.flatMap(p=>p.heroes.map((h,i)=>({p,h,job:posting(p,i)})));
 const opts=arr=>[['','全部'],...arr.map(t=>[t,t])];
 const filters=field('人名或專長','word','','search')+select('村莊','village',opts(g.players.map(p=>p.name)))+select('職務','job',opts([...new Set(all.map(a=>a.job))]))+select('排序','sort',[['none','原序'],['pay','低日俸'],...entries(P.attrs)]);
 return card('人才總覽　·　'+all.length+' 人','<div class="sc-search" oninput="Desk.search(this)"><div class="sc-form">'+filters+'<output></output></div><div class="sc-compare" aria-live="polite"></div><section>'+all.map(({p,h,job},index)=>
  '<div class="sc-row" data-memory="compare-'+E(p.id+'-'+h.id)+'" data-order="'+index+'" data-title="'+E(p.name+' · '+h.name)+'" data-village="'+E(p.name)+'" data-job="'+job+'" data-pay="'+P.pay(h)+'" '+P.keys.map(k=>'data-'+k+'="'+h[k]+'"').join(' ')+'><span><label><input type="checkbox" aria-label="比較 '+E(h.name)+'">比較</label> '+E(h.name)+'　'+E(p.name)+' · '+job+'　'+P.pay(h)+' 文<br>'+entries(h.skills).map(([k,l])=>'<span data-perk title="'+E(specialty(k,l))+'">'+E(k)+'</span>').join('、')+'</span><span>'+P.keys.map(k=>P.attrs[k][0]+(h[k]===Math.max(...P.keys.map(t=>h[t]))?'★':'')+h[k]).join(' ')+'</span></div>').join('')+'</section></div>')
}
function specialty(key,l){
 const n=5*l,unit={槍將:'長槍',盾將:'刀盾',騎將:'騎兵',弓將:'弓手',火器:'火銃'}[key];
 if(unit)return '領軍時'+unit+'戰力係數 +'+2*n+'%'+(key==='火器'?'，火砲威力係數同步增加':'');
 const group=P.keys.find(k=>P.pools[k].split(' ').includes(key));
 const focus={軍需:'行軍補給',鼓舞:'部隊士氣',固守:'據點防守',授業:'人才培養',仁心:'照護傷病',儲糧:'糧食保管',開荒:'農田開墾',圍獵:'獵隊狩獵',林務:'林場採伐',冶煉:'金屬冶煉',天衣:'紡織製衣',百鍊:'鍛造',精製:'工坊製作',通商:'商隊往來',營商:'商業經營'}[key];
 return ({
 巧匠:'執掌考工營造且政令生效時，非醫藥工坊工效 +'+n+' 點',
 精耕:'執掌勸課農麻且政令生效時，田作加成 +'+n+' 個百分點',
 築城:'執掌考工營造且政令生效時，營造工效 +'+n+' 點',
 馴獸:'執掌勸課農麻且政令生效時，畜牧加成 +'+n+' 點',
 藥理:'執掌招撫格物且政令生效時，醫藥工坊工效 +'+n+' 點',
 醫術:'執掌招撫格物且醫療政令生效時，康復速度額外 +'+n+'%',
 識人:'主持招賢時，候選人數 +'+l+'，提高人才評級機會',
 科研:'參與研發時，個人研析貢獻 +'+2*n+'%',
 疾行:'領軍行軍速度係數 +'+n+'%，時辰按路程取整',
 佈陣:'領軍防守時，全軍戰力係數 +'+n+'%',
 陷陣:'領軍進攻時，全軍戰力係數 +'+n+'%',
 威壓:'帶領商隊時，威懾係數 +'+n+'%',
 議價:'帶領商隊時，議價加成 +'+n+' 點',
 商路:'帶領商隊時，行進速度係數 +'+n+'%',
 馱運:'帶領商隊時，總載重 +'+n+'%'
 })[key]|| (group?P.attrs[group]+'專長':'專長')+(focus?' · '+focus:'')+'。尚無已確認的獨立加成。';
}
function court(g,v,mug,archive=[]){
 const grades=['','初窺','熟練','精通','宗師'];
 function person(h,i,guest){
  const act=(op,z={})=>({type:'person',op,i,id:h.id,...z}),n=keys(h.skills).length;
  const skill=entries(h.skills).map(([key,l])=>'<div class="sc-perk"><b>'+E(key)+' · '+grades[l]+'</b> '+(!guest&&l<4?'修習 '+Math.floor(h.practice?.[key]||0)+' / '+30*l*l:'')+'<br>'+E(specialty(key,l))+'</div>').join('');
  const price=P.price(h),keep=Math.max(10,Math.ceil(price/20));
  const title=guest?'候聘':posting(v,i),c=h.captive;
  const to=g.players.filter(p=>p!==v&&p.receiveHero).map(p=>[p.id,p.name]);
  const sendTo=to.length&&!guest&&!Village.busy(v,i)?form(select('調任盟村','to',to),'派遣護送商隊',act('transfer'),'另派一位閒將、一名護衛、一名挑夫及一頭役牛。抵村後轉籍，確認啟程？'):'';
  const detail=P.keys.map(k=>'<span>'+P.attrs[k]+' <b>'+(h[k]===Math.max(...P.keys.map(t=>h[t]))?'<strong class="flow-star">★ '+h[k]+'</strong>':h[k])+'</b></span>').join('');
  return '<section class="sc-person" data-subject="'+(guest?'guest':'h')+E(h.id)+'"><div class="sc-id">'+mug(h.art)+'<div><h3>'+(h.hid?'◆ ':'')+E(h.name)+'　<small>'+title+'</small></h3>'+(guest?'':'<button class="ghost" onclick="UI.watch('+E(JSON.stringify('h'+h.id))+')">追蹤／取消</button>')+'日俸 '+P.pay(h)+' 文　'+skill+'</div></div><div class="sc-stat">'+detail+'</div>'+
   sendTo+(c?row(E(g.towns[c.town].name),c.due?'第 '+c.due+' 日返村':btn('贖回 '+fmt(g.towns[c.town].owner===1?0:P.price(h,true))+' 文',act('rescue'),'支付贖金並安排返村？')):guest?row('聘金 '+fmt(price)+' 文 · 30 糧',btn('招攬',act('employ'))+btn((h.keep?'取消續留':'續留 '+fmt(keep)+' 文')+' '+(h.times||0)+'/3',act('keep'),h.keep?'':'下次換批扣 '+keep+' 文，最多再續留 '+(3-(h.times||0))+' 批，共 '+keep*(3-(h.times||0))+' 文。確認續留？')):
    card('培養、改名與解職',P.keys.map(k=>row(P.attrs[k]+'　'+(h[k]===P.cap(h,k)?'已滿':Math.floor(h.jobXp?.[k]||0)+' / '+P.need(h[k]))+'　專長經驗 '+Math.floor(h.lesson?.[k]||0),
     n<5&&h.lesson?.[k]>=30*(n+1)**2?P.pools[k].split(' ').filter(t=>!h.skills[t]).map(t=>'<div>'+btn('習得 '+t,act('learn',{k:t}))+' '+E(specialty(t,1))+'</div>').join(''):'')).join('')+
     '新專長需 '+30*(n+1)**2+' 點同項經驗。'+keys(h.skills).map(k=>btn('遺忘 '+E(k),act('forget',{k}),'遺忘後清除該專長進度？')).join('')+
     (h.hid?'歷史人物保留原名。':form(field('姓名','name',h.name,'text'),'改名',act('rename')))+btn('解職',act('dismiss'),h.hid?'解職後離村遊歷？':'解職轉為一般村民？')))+'</section>'
 }
 const total=v.heroes.reduce((s,h)=>s+P.pay(h),0),host=v.heroes[v.recruiter];
 const seen=Register.roster.filter(([id])=>v.album[id]),joined=seen.filter(([id])=>v.album[id].joined);
 const rows=seen.map(([id,era,name,x,y])=>row(era+' · '+name+'　'+x+'／'+y,(v.album[id].joined?'曾任':'親見')+' · 第 '+v.album[id].day+' 日')).join('');
 const sub=globalThis.UI?.section?.('court');
 return '<div class="sc">'+row('在籍 '+v.heroes.length+' 人 · 日俸 '+fmt(total)+' 文','八日俸餉 '+fmt(total*8)+' 文')+
  (v.gold<8*total?row('村庫不足八日俸餉，請留意近期支出。'):'')+(!sub||sub==='people'?overview(g,v)+
   (g.players.length>1?row('調任須由另一名閒將帶隊，抵村仍須空床。',btn(v.receiveHero?'停止接收盟村調將':'開放接收盟村調將',{type:'person',op:'accept',i:-1})):'')+  card('麾下將領　'+v.heroes.length,v.heroes.map((h,i)=>person(h,i,false)).join(''),true):'')+
  (!sub||sub==='records'?   card('歷史圖鑑　'+joined.length+' / '+Register.roster.length+'　·　親見 '+seen.length,(rows||'親見後揭示，入籍即收藏。')+row('本機歷代收藏 '+archive.length,Register.roster.filter(([id])=>archive.includes(id)).map(r=>r[2]).join('、')))+
  card('俘虜　'+v.prison.length,v.prison.map(({h,retry},i)=>row(h.name+' · '+(retry?'第 '+retry+' 日可再試':''),['recruit','release','ransom','execute','exchange'].map((mode,j)=>btn(['勸降 '+Math.max(30,Math.ceil(P.price(h,true,true)/10)),'釋放','贖金 '+fmt(P.price(h,true)),'處決','交換'][j],{type:'person',op:'captured',mode,i},j===3?'本局永久退場，確定處決？':'')).join(''))).join('')||'暫無俘虜',!!v.prison.length):'')+
  (!sub||sub==='hire'?  card('招賢　·　第 '+(Math.ceil(g.day/8)*8)+' 日換批',form(select('招賢官','i',pick(v)),'任免',{type:'person',op:'host'})+(host?E(host.name)+' 已開棚 '+v.hostDays+' / 8 日':'安排專人後每滿八個工作日追加人才。')+btn('加開招賢榜 · 800 文',{type:'talents'}))+
  card('村口人才　'+v.guests.length,v.guests.map((h,i)=>person(h,i,true)).join('')||'等待下批人才',true):'')+'</div>'
}
function land(i,v,g){
 const site=A.sites[i],town=Data.towns[site.home],p=v||{pop:19,tech:{},site:i,home:site.home};
 return '<div class="sc-land"><b>'+site.style+'　主糧 '+Math.round(site.grain*100)+'%　繁育 '+Math.round(site.breed*100)+'%</b><br>鄰城盛產 '+town.goods.map(goods).join('、')+'　緊缺 '+town.shortage.map(goods).join('、')+
 '<table><thead><tr><th>資源</th><th>'+(v?'可採 / 上限':'初始池')+'</th><th>每日新增可採量</th><th>工效</th><th>20萬人池 / 日增</th></tr></thead><tbody>'+
 [...new Set([...keys(A.fixed),v?.econ.extract].filter(Boolean))].map(k=>{
  if(k==='fish')return '';
  const r=A.spec(p,k),s=A.spec({...p,pop:200000},k);
  return '<tr><td>'+(k==='wild'?'野生':goods(k))+'</td><td>'+(v?Math.floor(A.available(g,p,k))+' / ':'')+fmt(r.cap)+'</td><td>'+(r.finite?'不可再生':r.regen.toFixed(1))+'</td><td>'+r.factor.toFixed(2)+'</td><td>'+fmt(s.cap)+' / '+(s.finite?'0':s.regen.toFixed(1))+'</td></tr>'
 }).join('')+'</tbody></table></div><small>可採量與倉庫存量分開計算。林木和野生資源每日回復。石材及礦藏採完即止，停採、遷回、人口或科技提升都不補礦。20 萬人欄只示容量與日增，容量不等於存量。</small>'
}
function comparePreset(el){
 const form=el.closest('.sc-form'),p=current.admin.presets[+el.dataset.preset];
 if(!p)return;
 const parts=[...form.querySelectorAll('input:checked')].map(x=>x.name.slice(5));
 const q=A.retrofit(current,{...p,parts}),swaps=new Map(q.changes.map(x=>[x.i,x.key])),opts=new Map(q.assign.map(x=>[x.i,x.parameters]));
 const quality=o=>(o.high?'高先':'低先')+' '+(o.minQ||1)+'–'+(o.maxQ||6);
 const details=current.shops.flatMap((w,i)=>{
  if(!parts.includes(Village.recipe(w.key).workshop))return [];
  const o=opts.get(i),diff=[];
  if(swaps.has(i))diff.push(goods(w.key)+' → '+goods(swaps.get(i))+(w.refit||w.batch||w.restock||w.target?' ! 尚有工單或改裝':''));
  if(o&&p.staff&&w.workers!==o.workers)diff.push('工匠 '+w.workers+' → '+o.workers);
  if(o&&p.materials&&quality(w)!==quality(o))diff.push(quality(w)+' → '+quality(o));
  return diff.length?[row('第 '+(i+1)+' 坊',diff.join(' · '))]:[]
 });
 const s=p.settings;
 if(s){
  if(parts.includes('field')){details.push(row('田務委任','套用保存排程'));if(s.fields.length)current.fields.forEach((f,i)=>{
   const to=s.fields[i%s.fields.length],from=f.next||f.crop;
   if(to!==from)details.push(row('第 '+(i+1)+' 田'+(f.days?'（下期）':''),goods(from)+' → '+goods(to)))
  })}
  if(parts.includes('store'))details.push(row('倉管規則整組替換',current.admin.rules.length+' → '+s.rules.length+' 條'));
  if(parts.includes('ranch')){const breed=b=>b?goods(b.k)+' × '+b.n:'無';details.push(row('牧場目標',breed(current.admin.breed)+' → '+breed(s.breed)))}
  for(const [k,n] of entries(s.targets))if(parts.includes(Village.recipe(k)?.workshop))details.push(row(goods(k)+' 補貨',(current.targets[k]||0)+' → '+n))
 }
 el.innerHTML=parts.length?'改裝 '+q.changes.length+' 坊 · 木 '+q.wood+' 石 '+q.stone+' · 最長 '+q.days+' 日 · 工匠增減 '+q.staff+' · 衝突 '+q.conflicts+' 坊'+details.join(''):'請勾選要套用的產業'
}
function panel(g,v,tab){
 current=v;currentDay=(g.day-1)%120;
 const a=v.admin,cmd=manage;
 let html='';const sub=globalThis.UI?.section?.(tab),show=(...keys)=>!sub||keys.includes(sub);
 if(tab==='farm'){
  const jobs=[['wood','伐木'],['stone','採石'],['builders','營造'],['extract','採集']];
  if(show('wild'))html+=card('村址資源池　·　'+A.sites[v.site].name+'　'+A.sites[v.site].style,land(v.site,v,g)+
    form(select('礦池回收','n',[1,1.5,2,2.5,3].map(n=>[n,'1 池 → '+n+' 礦']),a.ratio)+tick('回收伴生礦','by',a.by),'套用',cmd('mine'))+'每增一倍每25件另需1名閒人，每件加收1.5文。鐵伴銅、銅伴鋅，獨立扣池。',true);
  if(show('people'))html+=card('安置與替補　·　本季已安置 '+a.used+' / '+a.quota,form(field('人口目標，0 停用','n',a.target)+field('預留文','reserve',a.reserve)+a.backup.map((k,j)=>select('替補 '+(j+1),'backup.'+j,jobs,k)).join(''),'保存',cmd('config'))+'自動安置須備足30日及下次收成前口糧。缺獵戶先調閒人，再暫調替補，替補原職當日停產。'+form(select('批量調派','key',[...jobs,['hunters','獵戶']])+field('增減人數','n',1).replace('min="0"',''),'調派',{type:'v.job'}));
  if(show('fields'))html+=card('田畝　·　分區調度',form(field('起始田號','i',1)+field('面積','n',1)+select('作物','k',Village.crops.map(k=>[k,goods(k)]))+select('每田人數','work',[[1,'一人'],[0,'休耕']])+tick('委任田務','auto',false),'分配',cmd('farm'))+'已播種田只改下期作物。豆後種稻麥可增產。'+(v.tech.C>=7?btn(a.cows?'停用牛耕':'啟用牛耕',cmd('ox')):''));
  if(show('fields')&&v.fields.length)html+=card('只改作物 · 保留人力',form(select('範圍','scope',[['range','起訖田號'],['idle','未派農夫'],...(currentDay>0&&currentDay<90?[['absent','本年缺勤田']]:[]),...Village.crops.map(k=>[k,'同種 · '+goods(k)])])+field('起始田號','first',1)+field('最後田號','last',v.fields.length)+select('預排作物','k',Village.crops.map(k=>[k,goods(k)])),'預排',cmd('rotation'))+'有出勤者預排下一期，未出勤者改本期。收回所選田畝的自動委任。');
  if(show('ranch'))html+=card('畜欄 · 牧場目標',form(select('牧場目標','k',keys(Village.feeds).map(k=>[k,goods(k)]),a.breed?.k)+field('補至','n',a.breed?.n||0),'交付牧場',cmd('breed'))+E(a.breed?.reason||''));
  if(show('admin'))html+=card('主管排程　·　田務與林礦',row('授權田 '+v.fields.filter(f=>f.auto).length+' 畝 · '+(A.managed(v,'field')?'田務主管在任':'待任命田務主管'),'缺田或缺工 '+(a.cropping?.short||0))+
    form(Village.crops.map(k=>field(goods(k),k,a.cropping?.[k]||0)).join('')+tick('按年度產量估算，取消勾選按比例分田','amount',a.cropping?.amount),'保存田務',cmd('cropping'))+
    '先在分區調度勾選委任田務。只安排尚未出勤的授權田，冬季釋出農夫，次年優先用閒人復耕。全填 0 停排。逐田改種或調人可收回該田。產量受季節、災情與人力影響。'+
    [...new Set(['wood','stone','clay',v.econ.extract])].map(k=>form(field(goods(k)+' 補至','n',a.goals?.[k]||0),'保存',cmd('resourceGoal',{k}))).join('')+
    '林場與礦場主管按村庫存量停採、復採。0 沿用預設倉容比例。冬季先供當日取暖。');
 }
 if(tab==='build'){
  const build=['house','store','field','shop','ranch'].map(k=>[k,Village.buildings[k][0]]);
  const chain=a.chain;
  if(show('work'))html+=card('批量工程　·　整批預付，逐座交付',form(select('工程','key',build).replace('<select ','<select onchange="Desk.fieldType(this)" ')+select('開田作物','crop',Village.crops.map(k=>[k,goods(k)])).replace('<label>','<label hidden>')+field('座數','n',1),'排建',{type:'v.build'})+
   form(select('營造官','k',build)+field('目標總數','n',0),'保存目標',cmd('plan'))+entries(a.rate).map(([k,n])=>Village.buildings[k][0]+' '+n).join(' · ')+E(a.block||'')+
   v.plans.map((p,i)=>{
    const n=(p.units||1)-Number(p.left<p.work),space=Village.free(v);
    const need=p.cost?n*Industry.sum(Object.values(p.cost)):0;
    const detail=!p.cost?'無預付明細':!n?'本座已投入':('退 '+n+' 座 · '+(p.fee*n)+' 文 · '+entries(p.cost).map(([k,q])=>goods(k)+' × '+q*n).join('、')+' · 需 '+need+' 格，空 '+space+' 格');
    return row(Village.buildings[p.key][0]+' 尚餘 '+(p.units||1)+' 座<small>'+detail+'</small>',p.cost&&n&&space>=need?btn('退回未開工部分',cmd('cancel',{i,recordId:p.recordId}),detail+'。確定撤回？'):'')
   }).join(''));
  if(show('shops'))html+=card('整批調派工坊',form(field('起始坊號','i',1)+field('座數','n',1)+select('配方','k',keys(Data.items).filter(k=>Village.recipe(k)).map(k=>[k,goods(k)]))+select('每坊工匠','work',Array.from({length:7},(_,i)=>[i,i+' 人']),1)+tick('高品質優先','high',false)+tick('授權主管','auto',false),'確認派工',cmd('workshops'),'已使用的工坊改配方會扣除改裝材料並停工，繼續？'));
  if(show('chain'))html+=card('聯合製作　·　從成品回推原料',form(select('成品','k',keys(Data.items).filter(k=>Village.recipe(k)).map(k=>[k,goods(k)]),chain?.k)+field('件數，0 取消','n',chain?.n||0)+tick('補至庫存','restock',chain?.restock)+btn('試算',cmd('preview'))+'<output class="chain-breakdown"></output>','交付主管',cmd('chain'))+'只動用已授權的同配方產線。'+E(chain?.pending?.join('、')||''),true);
  if(show('admin'))html+=card('產業配置　·　按各坊產線比例保存',form(field('名稱','title','','text')+entries(A.labels).filter(([k])=>!['mine','wood','build'].includes(k)).map(([k,t])=>tick(t,'part_'+k,false)).join('')+tick('工匠人數','staff',false)+tick('選料品質','materials',false)+tick('含農牧、倉管及補貨設定','settings',false),'另存',cmd('save'))+a.presets.map((p,i)=>{

    const mix=entries(p.lines).map(([k,n])=>goods(k)+' '+(100*n/Industry.sum(entries(p.lines).filter(([t])=>Village.recipe(t).workshop===Village.recipe(k).workshop).map(x=>x[1]))).toFixed(1)+'%').join('、');
    return row(E(p.title)+' · '+mix,form(p.parts.map(k=>tick(A.labels[k],'part_'+k,true)).join('')+'<output data-preset="'+i+'"></output>','套用勾選項',cmd('apply',{i}))+btn('複製',cmd('copy',{i}))+btn('移除',cmd('drop',{i}),'確定移除配置「'+p.title+'」？'))
   }).join(''));
 }
 if(tab==='policy'){
  if(show('lab'))html+=card('院務　·　耗材、抄本與實驗',form(select('每日投入','k',[['','停用'],['books','書籍'],['stationery','文具']],a.supply)+tick('授權盟友抄本','share',a.share),'保存',cmd('supply'))+'A2 研成後每日使用一件。A8 可使用盟友授權。'+(v.tech.A>=5?Village.projects(v).filter(s=>!s.sample&&A.specialty[s.key]).map(s=>form(select(Village.T[s.key][0],'item',keys(v.stock).filter(k=>v.stock[k]).map(k=>[k,goods(k)+' × '+Math.ceil(A.research(v,s.key).base*.05/Data.items[k].basePrice)])),'投入實物',cmd('experiment',{k:s.key}))).join(''):''));
 }
 if(tab==='stock'){
  if(show('admin'))html+=card('倉管　·　村庫、商貿庫與庫部',form(select('物資','k',keys(Data.items).map(k=>[k,goods(k)]))+select('品質','q',Industry.names.map((t,i)=>[i,t]))+field('容許差','tol',1)+['村庫','商貿庫','庫部'].map((t,i)=>'<span>'+t+'</span>'+field('保留','keep.'+i)+field('目標','target.'+i)+field('餘量權重','weights.'+i,[60,20,20][i])).join(''),'新增配置',cmd('rule'))+'任命倉管後每日盤點既有庫存與新貨，先保留、再補目標，最後按權重調撥。'+a.rules.map((r,i)=>row(goods(r.k)+' · '+Industry.names[r.q]+' '+r.weights.join(' / ')+' · 移出 '+(r.moved||0)+' 缺 '+(r.short||0),btn('移除',cmd('remove',{i})))).join('')+row('累計盤點短差',entries(a.losses).filter(([k,n])=>n).map(([k,n])=>goods(k.split('/')[1])+' '+n).join('、')||'無'));
 }
 const roles=entries(A.labels).filter(([k])=>tab==='policy'||(tab==='build'?k==='build'||k.endsWith('_workshop'):tab==='stock'?k==='store':['ranch','wood','field','mine'].includes(k)));
 if(show('admin'))html+=card('產業升級與主管任免',roles.map(([k,t])=>{
  const r=a.roles[k]||{level:0,hero:-1},s=A.scale(v,k),lv=r.level+1;
  return row(t+'　'+s.n+' / '+(lv===1?s.first:s.last)+'　'+P.attrs[A.roleStat(k)]+(r.hero>=0?' · '+E(v.heroes[r.hero].name)+'　損耗 '+(A.loss(v,k)*100).toFixed(2)+'%':''),lv<=2?btn((lv===1?'整合':'託管')+' · 木'+50*lv+' 石'+25*lv+' '+500*lv+'文',cmd('role',{k,i:-2})):form(select('主管','i',pick(v).map(([i,n])=>[i,i<0?n:n+' · '+P.attrs[A.roleStat(k)]+' '+v.heroes[i][A.roleStat(k)]]).sort(([i],[j])=>i<0?1:j<0?-1:v.heroes[j][A.roleStat(k)]-v.heroes[i][A.roleStat(k)])),'任免',cmd('role',{k})))
 }).join(''));
 return '<div class="sc">'+html+'</div>'
}
function merchant(g,v){
 const a=v.admin,j=v.tech.J,l=v.tech.L;if(!j&&l<4)return '';
 const cities=keys(v.econ.intel).filter(k=>v.econ.intel[k].length).map(k=>[k,g.towns[k].name]);
 const notes=a.news.map((r,i)=>r.arrive>g.day?'':row('第 '+r.day+' 日 · '+E(g.towns[r.city]?.name)+' · '+E(r.source)+'　'+E(r.note)+' '+E(r.mark)+(r.corridor>=g.day?' 疑似補給走廊':''),j>=10&&!r.shared?btn('轉報盟村',manage('share',{i})):'' )).join('');
 const info=(j>=3?form(select('接觸市場','k',cities),'設消息線',manage('line'))+a.lines.map(k=>btn('撤 '+g.towns[k].name,manage('line',{k}))).join(''):'')+
  (l>=5?form(select('次批來訪','k',keys(g.towns).map(k=>[k,g.towns[k].name])),'邀請改道',manage('invite')):'')+notes;
 const goodsList=keys(Data.items).map(k=>[k,goods(k)]),tiers=Industry.names.map((s,i)=>[i,s]);
 let posts='';
 for(const c of v.trade.teams.filter(t=>t.city&&!t.auto&&g.towns[t.city])){
  const k=c.city,i=c.id;
  if(!a.stations[k])posts+=btn('租用'+g.towns[k].name+'貨棧 · 500文',manage('rent',{i,k}));
  else posts+=form(select(g.towns[k].name+' · '+c.title,'item',[['gold','銅錢'],...goodsList])+select('階','q',tiers)+field('量','n',1)+tick('存入，取消勾選為取出','deposit',true),'交割',manage('goods',{i,k}))
 }
 for(const [k,h] of entries(a.stations)){
  posts+=row(g.towns[k].name+' '+(A.enabled(g,v,k)?'營業中':'暫停')+' · '+h.gold+' 文',keys(h.stock).filter(x=>h.stock[x]).map(x=>goods(x)+' '+Industry.qualityText(h,x)).join('、'));
  if(l>=6)posts+=form(select('商品','item',goodsList)+select('階','q',tiers.slice(1),2)+field('數量','n',1)+field('限價','limit',1)+tick('買進，取消勾選為售出','buy',false),'在地掛單',manage('localOrder',{k}))+h.orders.map((o,i)=>row((o.buy?'買進':'售出')+goods(o.k)+' ×'+o.n+' · '+o.limit+' 文',btn('撤單',manage('localOrder',{k,i})))).join('')
 }
 return '<div class="sc">'+(info?card('商路見聞與邀請',info):'')+(l>=4?card('異地貨棧　'+keys(a.stations).length+' / '+A.stationLimit(v),posts||'自主商隊停靠已投資的友好城後，可租用貨棧。'):'')+'</div>'
}
globalThis.Desk={fieldType(el){el.closest('.sc-form').querySelector('[name=crop]').closest('label').hidden=el.value!=='field'},
 restore(root){
  for(const out of root.querySelectorAll('output[data-preset]')){
   out.closest('.sc-form').addEventListener('change',()=>comparePreset(out));comparePreset(out)
  }
  for(const crop of root.querySelectorAll('.sc-form [name=crop]')){
   const key=crop.closest('.sc-form').querySelector('[name=key]');
   if(key&&key.onchange)Desk.fieldType(key)
  }
  const out=root.querySelector('.chain-breakdown');
  if(!out)return;
  const f=out.closest('.sc-form'),refresh=()=>send(out,manage('preview'),'');
  f.addEventListener('change',refresh);refresh()
 },posting,search,merchant,send,court,panel,land};
})();
