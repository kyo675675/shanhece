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
 if(data.op==='preview'){const v=current,plan=A.chain(v,data.k,data.n,data.restock);
  el.closest('.sc-form').querySelector('output').textContent='預估 '+plan.time+' 工日，耗損 '+(plan.rate*100).toFixed(2)+'% · '+entries(plan.lines).map(([k,l])=>goods(k)+' '+l.n+' 批').join('、')+'。原料缺口 '+(entries(plan.missing).map(([k,n])=>goods(k)+' '+n).join('、')||'無');return}
 if(confirmText&&!confirm(confirmText))return;
 UI.act(data)
}
let current;
function posting(v,i){
 const h=v.heroes[i],role=entries(v.admin.roles).find(([k,r])=>r.hero===i)?.[0];
 return h.fallen?'陣亡':h.injury?'傷休 '+h.injury+' 日':v.corps?.some(c=>c.hero===i)?'駐軍主將':h.captive?(h.captive.due?'獲釋返村':'被俘'):role?A.labels[role]:v.recruiter===i?'開棚招賢':v.trade.teams.some(c=>c.passenger===i)?'調任途中':v.trade.teams.some(c=>c.hero===i)?'行商':Core.armies(v).some(m=>m.hero===i)?'出征':Village.projects(v).some(s=>s.hero===i||s.aides?.includes(i))?'格物院':Village.busy(v,i)?'執行政令':'閒置'
}
function search(el){
 const box=el.closest('.sc-search'),read=k=>box.querySelector('[name="'+k+'"]').value,sort=read('sort'),list=box.querySelector('section');
 const rows=[...list.children].sort((a,b)=>sort==='pay'?a.dataset.pay-b.dataset.pay:b.dataset[sort]-a.dataset[sort]);
 for(const r of rows){
  r.style.display=(r.textContent.includes(read('word').trim())&&(!read('village')||r.dataset.village===read('village'))&&(!read('job')||r.dataset.job===read('job')))?'':'none';
  list.append(r)
 }
 box.querySelector('output').textContent='共 '+rows.filter(r=>!r.style.display).length+' 人'
}
function overview(g,v){
 const all=g.players.flatMap(p=>p.heroes.map((h,i)=>({p,h,job:posting(p,i)})));
 const opts=arr=>[['','全部'],...arr.map(t=>[t,t])];
 const filters=field('人名或專長','word','','search')+select('村莊','village',opts(g.players.map(p=>p.name)))+select('職務','job',opts([...new Set(all.map(a=>a.job))]))+select('排序','sort',[['none','原序'],['pay','低日俸'],...entries(P.attrs)]);
 return card('人才總覽　·　'+all.length+' 人','<div class="sc-search" oninput="Desk.search(this)"><div class="sc-form">'+filters+'<output></output></div><section>'+all.map(({p,h,job})=>
  '<div class="sc-row" data-village="'+E(p.name)+'" data-job="'+job+'" data-pay="'+P.pay(h)+'" '+P.keys.map(k=>'data-'+k+'="'+h[k]+'"').join(' ')+'><span>'+E(h.name)+'　'+E(p.name)+' · '+job+'　'+P.pay(h)+' 文<br>'+keys(h.skills).map(E).join('、')+'</span><span>'+P.keys.map(k=>P.attrs[k][0]+h[k]).join(' ')+'</span></div>').join('')+'</section></div>')
}
function court(g,v,mug,archive=[]){
 const grades=['','初窺','熟練','精通','宗師'];
 function person(h,i,guest){
  const act=(op,z={})=>({type:'person',op,i,id:h.id,...z}),n=keys(h.skills).length;
  const skill=entries(h.skills).map(([key,l])=>E(key)+' · '+grades[l]+(!guest&&l<4?' '+Math.floor(h.practice?.[key]||0)+'/'+30*l*l:'')).join('　');
  const price=P.price(h),keep=Math.max(10,Math.ceil(price/20));
  const title=guest?'候聘':posting(v,i),c=h.captive;
  const to=g.players.filter(p=>p!==v&&p.receiveHero).map(p=>[p.id,p.name]);
  const sendTo=to.length&&!guest&&!Village.busy(v,i)?form(select('調任盟村','to',to),'派遣護送商隊',act('transfer'),'另派一位閒將、一名護衛、一名挑夫及一頭役牛。抵村後轉籍，確認啟程？'):'';
  const detail=P.keys.map(k=>'<span>'+P.attrs[k]+' <b>'+h[k]+'</b></span>').join('');
  return '<section class="sc-person"><div class="sc-id">'+mug(h.art)+'<div><h3>'+(h.hid?'◆ ':'')+E(h.name)+'　<small>'+title+'</small></h3>日俸 '+P.pay(h)+' 文　'+skill+'</div></div><div class="sc-stat">'+detail+'</div>'+
   sendTo+(c?row(E(g.towns[c.town].name),c.due?'第 '+c.due+' 日返村':btn('贖回 '+fmt(g.towns[c.town].owner===1?0:P.price(h,true))+' 文',act('rescue'),'支付贖金並安排返村？')):guest?row('聘金 '+fmt(price)+' 文 · 30 糧',btn('招攬',act('employ'))+btn((h.keep?'取消續留':'續留 '+fmt(keep)+' 文')+' '+(h.times||0)+'/3',act('keep'),h.keep?'':'下次換批扣 '+keep+' 文，最多再續留 '+(3-(h.times||0))+' 批，共 '+keep*(3-(h.times||0))+' 文。確認續留？')):
    card('培養、改名與解職',P.keys.map(k=>row(P.attrs[k]+'　'+(h[k]===P.cap(h,k)?'已滿':Math.floor(h.jobXp?.[k]||0)+' / '+P.need(h[k]))+'　專長經驗 '+Math.floor(h.lesson?.[k]||0),
     n<5&&h.lesson?.[k]>=30*(n+1)**2?P.pools[k].split(' ').filter(t=>!h.skills[t]).map(t=>btn('習得 '+t,act('learn',{k:t}))).join(''):'')).join('')+
     '新專長需 '+30*(n+1)**2+' 點同項經驗。'+keys(h.skills).map(k=>btn('遺忘 '+E(k),act('forget',{k}),'遺忘後清除該專長進度？')).join('')+
     (h.hid?'歷史人物保留原名。':form(field('姓名','name',h.name,'text'),'改名',act('rename')))+btn('解職',act('dismiss'),h.hid?'解職後離村遊歷？':'解職轉為一般村民？')))+'</section>'
 }
 const total=v.heroes.reduce((s,h)=>s+P.pay(h),0),host=v.heroes[v.recruiter];
 const seen=Register.roster.filter(([id])=>v.album[id]),joined=seen.filter(([id])=>v.album[id].joined);
 const rows=seen.map(([id,era,name,x,y])=>row(era+' · '+name+'　'+x+'／'+y,(v.album[id].joined?'曾任':'親見')+' · 第 '+v.album[id].day+' 日')).join('');
 return '<div class="sc">'+row('在籍 '+v.heroes.length+' 人 · 日俸 '+fmt(total)+' 文','八日俸餉 '+fmt(total*8)+' 文')+
  (v.gold<8*total?row('村庫不足八日俸餉，請留意近期支出。'):'')+overview(g,v)+
   (g.players.length>1?row('調任須由另一名閒將帶隊，抵村仍須空床。',btn(v.receiveHero?'停止接收盟村調將':'開放接收盟村調將',{type:'person',op:'accept',i:-1})):'')+
   card('歷史圖鑑　'+joined.length+' / '+Register.roster.length+'　·　親見 '+seen.length,(rows||'親見後揭示，入籍即收藏。')+row('本機歷代收藏 '+archive.length,Register.roster.filter(([id])=>archive.includes(id)).map(r=>r[2]).join('、')))+
  card('俘虜　'+v.prison.length,v.prison.map(({h,retry},i)=>row(h.name+' · '+(retry?'第 '+retry+' 日可再試':''),['recruit','release','ransom','execute','exchange'].map((mode,j)=>btn(['勸降 '+Math.max(30,Math.ceil(P.price(h,true,true)/10)),'釋放','贖金 '+fmt(P.price(h,true)),'處決','交換'][j],{type:'person',op:'captured',mode,i},j===3?'本局永久退場，確定處決？':'')).join(''))).join('')||'暫無俘虜',!!v.prison.length)+
  card('招賢　·　第 '+(Math.ceil(g.day/8)*8)+' 日換批',form(select('招賢官','i',pick(v)),'任免',{type:'person',op:'host'})+(host?E(host.name)+' 已開棚 '+v.hostDays+' / 8 日':'安排專人後每滿八個工作日追加人才。')+btn('加開招賢榜 · 800 文',{type:'talents'}))+
  card('村口人才　'+v.guests.length,v.guests.map((h,i)=>person(h,i,true)).join('')||'等待下批人才',true)+
  card('麾下將領　'+v.heroes.length,v.heroes.map((h,i)=>person(h,i,false)).join(''),true)+'</div>'
}
function land(i,v,g){
 const site=A.sites[i],town=Data.towns[site.home],p=v||{pop:19,tech:{},site:i,home:site.home};
 return '<div class="sc-land"><b>'+site.style+'　主糧 '+Math.round(site.grain*100)+'%　繁育 '+Math.round(site.breed*100)+'%</b><br>鄰城盛產 '+town.goods.map(goods).join('、')+'　緊缺 '+town.shortage.map(goods).join('、')+
 '<table><thead><tr><th>資源</th><th>'+(v?'可採 / 上限':'初始池')+'</th><th>日回復</th><th>工效</th><th>20萬人池 / 日增</th></tr></thead><tbody>'+
 [...new Set([...keys(A.fixed),v?.econ.extract].filter(Boolean))].map(k=>{
  if(k==='fish')return '';
  const r=A.spec(p,k),s=A.spec({...p,pop:200000},k);
  return '<tr><td>'+(k==='wild'?'野生':goods(k))+'</td><td>'+(v?Math.floor(A.available(g,p,k))+' / ':'')+fmt(r.cap)+'</td><td>'+r.regen.toFixed(1)+'</td><td>'+r.factor.toFixed(2)+'</td><td>'+fmt(s.cap)+' / '+s.regen.toFixed(1)+'</td></tr>'
 }).join('')+'</tbody></table></div>'
}
function panel(g,v,tab){
 current=v;
 const a=v.admin,cmd=manage;
 let html='';
 if(tab==='farm'){
  const jobs=[['wood','伐木'],['stone','採石'],['builders','營造'],['extract','採集']];
  html+=card('村址資源　·　'+A.sites[v.site].name+'　'+A.sites[v.site].style,land(v.site,v,g)+
    form(select('礦池回收','n',[1,1.5,2,2.5,3].map(n=>[n,'1 池 → '+n+' 礦']),a.ratio)+tick('回收伴生礦','by',a.by),'套用',cmd('mine'))+'每增一倍每25件另需1名閒人，每件加收1.5文。鐵伴銅、銅伴鋅，獨立扣池。')+
   card('安置與替補　·　本季已安置 '+a.used+' / '+a.quota,form(field('人口目標，0 停用','n',a.target)+field('預留文','reserve',a.reserve)+a.backup.map((k,j)=>select('替補 '+(j+1),'backup.'+j,jobs,k)).join(''),'保存',cmd('config'))+'自動安置須備足30日及下次收成前口糧。缺獵戶先調閒人，再暫調替補，替補原職當日停產。'+form(select('批量調派','key',[...jobs,['hunters','獵戶']])+field('增減人數','n',1).replace('min="0"',''),'調派',{type:'v.job'}))+
   card('田畝與畜欄　·　分區調度',form(field('起始田號','i',1)+field('面積','n',1)+select('作物','k',Village.crops.map(k=>[k,goods(k)]))+select('每田人數','work',[[1,'一人'],[0,'休耕']])+tick('委任田務','auto',false),'分配',cmd('farm'))+'已播種田只改下期作物。豆後種稻麥可增產。'+(v.tech.C>=7?btn(a.cows?'停用牛耕':'啟用牛耕',cmd('ox')):'')+
    form(select('牧場目標','k',keys(Village.feeds).map(k=>[k,goods(k)]),a.breed?.k)+field('補至','n',a.breed?.n||0),'交付牧場',cmd('breed'))+E(a.breed?.reason||''))+
   card('主管排程　·　田務與林礦',row('授權田 '+v.fields.filter(f=>f.auto).length+' 畝 · '+(A.managed(v,'field')?'田務主管在任':'待任命田務主管'),'缺田或缺工 '+(a.cropping?.short||0))+
    form(Village.crops.map(k=>field(goods(k),k,a.cropping?.[k]||0)).join('')+tick('按年度產量估算，取消勾選按比例分田','amount',a.cropping?.amount),'保存田務',cmd('cropping'))+
    '先在分區調度勾選委任田務。只安排尚未出勤的授權田，冬季釋出農夫，次年優先用閒人復耕。全填 0 停排。逐田改種或調人可收回該田。產量受季節、災情與人力影響。'+
    [...new Set(['wood','stone','clay',v.econ.extract])].map(k=>form(field(goods(k)+' 補至','n',a.goals?.[k]||0),'保存',cmd('resourceGoal',{k}))).join('')+
    '林場與礦場主管按村庫存量停採、復採。0 沿用預設倉容比例。冬季先供當日取暖。')
 }
 if(tab==='build'){
  const build=['house','store','field','shop','ranch'].map(k=>[k,Village.buildings[k][0]]);
  const chain=a.chain;
  html+=card('批量工程　·　整批預付，逐座交付',form(select('工程','key',build)+field('座數','n',1),'排建',{type:'v.build'})+
   form(select('營造官','k',build)+field('目標總數','n',0),'保存目標',cmd('plan'))+entries(a.rate).map(([k,n])=>Village.buildings[k][0]+' '+n).join(' · ')+E(a.block||'')+
   v.plans.map((p,i)=>row(Village.buildings[p.key][0]+' 尚餘 '+(p.units||1)+' 座',p.cost?btn('退回未開工部分',cmd('cancel',{i})):'')).join(''))+
   card('整批調派工坊',form(field('起始坊號','i',1)+field('座數','n',1)+select('配方','k',keys(Data.items).filter(k=>Village.recipe(k)).map(k=>[k,goods(k)]))+select('每坊工匠','work',Array.from({length:7},(_,i)=>[i,i+' 人']),1)+tick('高品質優先','high',false)+tick('授權主管','auto',false),'確認派工',cmd('workshops'),'已使用的工坊改配方會扣除改裝材料並停工，繼續？'))+
   card('聯合製作　·　從成品回推原料',form(select('成品','k',keys(Data.items).filter(k=>Village.recipe(k)).map(k=>[k,goods(k)]),chain?.k)+field('件數，0 取消','n',chain?.n||0)+tick('補至庫存','restock',chain?.restock)+btn('試算',cmd('preview'))+'<output></output>','交付主管',cmd('chain'))+'只動用已授權的同配方產線。'+E(chain?.pending?.join('、')||''))+
   card('產業配置　·　按各坊產線比例保存',form(field('名稱','title','','text')+entries(A.labels).filter(([k])=>!['mine','wood','build'].includes(k)).map(([k,t])=>tick(t,'part_'+k,false)).join('')+tick('工匠人數','staff',false)+tick('選料品質','materials',false)+tick('含農牧、倉管及補貨設定','settings',false),'另存',cmd('save'))+a.presets.map((p,i)=>{
    const q=A.retrofit(v,p);
    const mix=entries(p.lines).map(([k,n])=>goods(k)+' '+(100*n/Industry.sum(entries(p.lines).filter(([t])=>Village.recipe(t).workshop===Village.recipe(k).workshop).map(x=>x[1]))).toFixed(1)+'%').join('、');
    return row(E(p.title)+' · '+mix+'<br>改裝 '+q.changes.length+' 座 · 木 '+q.wood+' 石 '+q.stone+' · 最長 '+q.days+' 日 · 增減 '+q.staff+' 人 · 衝突 '+q.conflicts+' 座',btn('套用',cmd('apply',{i}),'依比例改裝，確定套用？')+btn('複製',cmd('copy',{i}))+btn('移除',cmd('drop',{i})))
   }).join(''))
 }
 if(tab==='policy'){
  html+=card('院務　·　耗材、抄本與實驗',form(select('每日投入','k',[['','停用'],['books','書籍'],['stationery','文具']],a.supply)+tick('授權盟友抄本','share',a.share),'保存',cmd('supply'))+'A2 研成後每日使用一件。A8 可使用盟友授權。'+(v.tech.A>=5?Village.projects(v).filter(s=>!s.sample&&A.specialty[s.key]).map(s=>form(select(Village.T[s.key][0],'item',keys(v.stock).filter(k=>v.stock[k]).map(k=>[k,goods(k)+' × '+Math.ceil(A.research(v,s.key).base*.05/Data.items[k].basePrice)])),'投入實物',cmd('experiment',{k:s.key}))).join(''):''))
 }
 if(tab==='stock'){
  html+=card('倉管　·　村庫、商貿庫與庫部',form(select('物資','k',keys(Data.items).map(k=>[k,goods(k)]))+select('品質','q',Industry.names.map((t,i)=>[i,t]))+field('容許差','tol',1)+['村庫','商貿庫','庫部'].map((t,i)=>'<span>'+t+'</span>'+field('保留','keep.'+i)+field('目標','target.'+i)+field('餘量權重','weights.'+i,[60,20,20][i])).join(''),'新增配置',cmd('rule'))+'任命倉管後每日盤點既有庫存與新貨，先保留、再補目標，最後按權重調撥。'+a.rules.map((r,i)=>row(goods(r.k)+' · '+Industry.names[r.q]+' '+r.weights.join(' / ')+' · 移出 '+(r.moved||0)+' 缺 '+(r.short||0),btn('移除',cmd('remove',{i})))).join('')+row('累計盤點短差',entries(a.losses).filter(([k,n])=>n).map(([k,n])=>goods(k.split('/')[1])+' '+n).join('、')||'無'))
 }
 const roles=entries(A.labels).filter(([k])=>tab==='policy'||(tab==='build'?k==='build'||k.endsWith('_workshop'):tab==='stock'?k==='store':['ranch','wood','field','mine'].includes(k)));
 html+=card('產業升級與主管任免',roles.map(([k,t])=>{
  const r=a.roles[k]||{level:0,hero:-1},s=A.scale(v,k),lv=r.level+1;
  return row(t+'　'+s.n+' / '+(lv===1?s.first:s.last)+'　'+P.attrs[A.roleStat(k)]+(r.hero>=0?' · '+E(v.heroes[r.hero].name)+'　損耗 '+(A.loss(v,k)*100).toFixed(2)+'%':''),lv<=2?btn((lv===1?'整合':'託管')+' · 木'+50*lv+' 石'+25*lv+' '+500*lv+'文',cmd('role',{k,i:-2})):form(select('主管','i',pick(v)),'任免',cmd('role',{k})))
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
globalThis.Desk={search,merchant,send,court,panel,land};
})();
