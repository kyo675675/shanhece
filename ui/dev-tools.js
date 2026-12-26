/* BUG-06: local developer controls; no server or normal gameplay rule changes. */
let devPage=0;
const devLabels=['資源與財庫','人口與民心','武將與專長','建築與科技','軍事','回合','世界與除錯'];
const devEl=id=>document.getElementById(id);
const devInput=(id,n,max=100000)=>'<input id="'+id+'" type="number" min="1" max="'+max+'" step="1" value="'+n+'">';
const devOptions=entries=>entries.map(([k,v])=>'<option value="'+escapeHtml(k)+'">'+escapeHtml(v)+'</option>').join('');
const devSelect=(id,entries)=>'<select id="'+id+'">'+devOptions(entries)+'</select>';
const devButton=(label,cmd)=>'<button type="button" class="btn-sm" onclick="devRun(\''+cmd+'\')">'+label+'</button>';
function devChoose(i){devPage=i;devRender()}
function devRender(){
 if(!devModeUnlocked||!GameState)return;
 const s=GameState;
 devEl('devTabs').innerHTML=devLabels.map((v,i)=>'<button type="button" class="btn-sm '+(i===devPage?'btn-jade':'')+'" onclick="devChoose('+i+')">'+v+'</button>').join('');
 const groups=[
 ()=>'<div class="dev-row">'+devButton('全商品 +100（不超庫容）','allStock')+devButton('銅錢 +100,000 文','copper')+'</div><div class="dev-row">'+devSelect('devOffice',[['0','村落'],['1','商棧'],['2','軍營']])+devSelect('devItem',Object.entries(ITEMS).map(([k,v])=>[k,v.name]))+devInput('devQty',100)+devButton('補充指定物資','stock')+devButton('補充指定署銅錢（文）','cash')+'</div>',
 ()=>'<div class="dev-row">'+devButton('村口流民 +100','vagrants')+devInput('devQty',10,1000)+devButton('直接加入村民（受床位限制）','people')+devButton('民心 +10','moraleUp')+devButton('民心 -10','moraleDown')+'</div>',
 ()=>'<div class="dev-row">'+devButton('在野將領 +10','generals')+devButton('首位在野將領免費入籍（受床位限制）','recruitGeneral')+'</div><div class="dev-row">'+devSelect('devGeneral',s.generals.map(g=>[g.id,g.name]))+devSelect('devAttr',Object.entries(attributes32))+devInput('devQty',10,10000)+devButton('增加職務經驗','generalXp')+'</div>',
 ()=>'<div class="dev-row">'+devSelect('devBuilding',Object.keys(plan32).filter(k=>!['academy','fortify'].includes(k)).map(k=>[k,names32[k]||k]))+devButton('免費建造 Lv.1 一座','build')+devButton('首項工程立即竣工','finishBuild')+devButton('修復城牆','repair')+'</div><div class="dev-row">'+devButton('格物院升一級','academy')+devButton('城牆升一級','wall')+devButton('首項科研立即完成','research')+'</div>',
 ()=>'<div class="dev-row">'+devInput('devQty',10,1000)+devButton('補充護村鄉勇','militiaPeople')+'</div><div class="dev-row">'+devSelect('devUnit',REGULARS.map(u=>[u.id,u.name]))+devSelect('devTier',[[1,'T1'],[2,'T2'],[3,'T3']])+devButton('以護村鄉勇配置帶裝備後備軍','troops')+'</div>',
 ()=>'<div class="dev-row">'+devButton('完成 1 回合','turn1')+devButton('連續完成 5 回合','turn5')+devButton('連續完成 10 回合','turn10')+'</div><div class="text-dim">連續推進僅限單人；遇待決事件或彈窗即停止。不跳過任何日結算。</div>',
 ()=>'<div class="dev-row">'+devButton('聲望 +200','repUp')+devButton('聲望 -200','repDown')+devButton('下回合判定國戰','war')+devButton('查看目前資料摘要','summary')+'</div>'
 ];
 devEl('devActions').innerHTML=groups[devPage]();
 devEl('devStatus').textContent='P'+m02Seat()+'｜第 '+s.day+' 回合｜村落人口 '+away32(0)+'/'+capacity32(0)+'｜軍營 '+away32(2)+'/'+capacity32(2)+'｜村庫 '+getWarehouseUsed()+'/'+getWarehouseCapacity();
}
function devRun(cmd){
 if(!devModeUnlocked||!GameState||!batOrder(null))return;
 const s=GameState,read=id=>devEl(id)?.value;
 const qty=()=>{const field=devEl('devQty'),n=Number(field?.value);if(!field||!Number.isSafeInteger(n)||n<1||n>Number(field.max))throw Error('請輸入範圍內的正整數');return n};
 let msg='';
 try{
 switch(cmd){
 case 'allStock':devAddAllStock();break;
 case 'copper':devAddCopper();break;
 case 'vagrants':devAddVagrants();break;
 case 'generals':devAddGenerals();break;
 case 'repUp':devAddRep();break;
 case 'repDown':devSubRep();break;
 case 'stock':{
  const i=Number(read('devOffice')),k=read('devItem'),q=qty();
  if(!ITEMS[k]||![0,1,2].includes(i))throw Error('請選擇有效物資與官署');
  const b=bins32()[i],n=i===0?addStockSafe(k,q):Math.max(0,Math.min(q,Math.floor(capacity32(i)*200-(i===1?getCaravanStashUsed():sum32(Object.values(b))))));
  if(i!==0&&n)b[k]=(b[k]||0)+n;
  msg=offices32[i]+' '+ITEMS[k].name+' +'+n;break;
 }
 case 'cash':{
  const i=Number(read('devOffice')),q=qty();if(![0,1,2].includes(i))throw Error('官署不存在');
  s[bank32[i]]+=q;cashBook(offices32[i],'開發者測試金',q);msg=offices32[i]+' 銅錢 +'+q;break;
 }
 case 'people':{
  const n=Math.max(0,Math.min(qty(),capacity32(0)-away32(0)));s.population.totalVillagers+=n;msg='村民 +'+n;break;
 }
 case 'moraleUp':case 'moraleDown':s.morale=Math.max(0,Math.min(100,s.morale+(cmd==='moraleUp'?10:-10)));msg='民心 '+s.morale;break;
 case 'recruitGeneral':{
  ensureGateCandidates();if(away32(0)>=capacity32(0)||!s.gateCandidates.length)throw Error('民房不足或沒有在野將領');
  const g=s.gateCandidates.shift();s.generals.push({...g,id:'G_'+Math.random().toString(36).slice(2),status:'village'});
  s.population.totalVillagers++;s.wildGeneralsAtGate=s.gateCandidates.length;msg='免費入籍 '+g.name;break;
 }
 case 'generalXp':{
  const g=officer32(read('devGeneral')),k=read('devAttr');if(!g||!attributes32[k]||g.injury||g.captured)throw Error('請選擇有效將領及五維');
  train32(g,k,qty());msg=g.name+' '+attributes32[k]+' 經驗已加入（依原成長規則）';break;
 }
 case 'build':{
  const k=read('devBuilding');if(!plan32[k]||['academy','fortify'].includes(k))throw Error('無此工程');
  if(['camp','trading_post'].includes(k)&&buildings32(k).length+s.buildQueue.filter(j=>j.k===k).reduce((n,j)=>n+j.left,0)>=10)throw Error('已達建築上限');
  complete32({k,f:0,t:1,crop:'rice'},{full:false});msg='免費建成 '+(names32[k]||k);break;
 }
 case 'finishBuild':{
  if(!s.buildQueue.length)throw Error('目前沒有工程');
  const j=s.buildQueue[0];if(j.k==='repair'&&s.raidState?.active&&s.raidState.daysLeft<=0)throw Error('交戰中不能修牆');
  // Finish only the first queued project, using its existing paid materials and upgrade target.
  for(let i=0;i<j.left;i++)complete32(j,j.jobs[i]||{full:false});
  s.buildQueue.shift();msg='竣工 '+(names32[j.k]||j.k);break;
 }
 case 'repair':if(s.raidState?.active&&s.raidState.daysLeft<=0)throw Error('交戰中不能修牆');s.hp32=wall32[s.walls];msg='城牆耐久已修復';break;
 case 'academy':case 'wall':{
  const k=cmd==='academy'?'academy':'fortify',f=cmd==='academy'?s.academies:s.walls;
  if(f>=plan32[k].length||s.buildQueue.some(j=>j.k===k||k==='fortify'&&j.k==='repair'))throw Error('已達上限或已有同類工程');
  complete32({k,f,t:f+1},{full:false});msg=names32[k]+' 升至 Lv.'+(f+1);break;
 }
 case 'research':{
  const q=s.studies.find(q=>!hasTech(q.id));if(!q)throw Error('目前沒有研發項目');
  const t=findTechById(q.id);q.p=t.days;
  // Preserve completion side effects without awarding a spurious day of work.
  if(hasTech('gewu_t5')){const n=Math.floor(.05*q.paid);s.copper+=n;cashBook('村落','研究退費',n)}
  s.techs[q.id]=true;if(['trade_t1','trade_t5'].includes(q.id))for(const p of militaryParties())p.transport.capacity=getCaravanCapacity(p.transport.porters,p.transport.cattle,p.transport.horses);
  for(const id of q.people.slice())drop32(id);s.studies=s.studies.filter(x=>x!==q);ensureTechQueue();msg='研成 '+t.name;break;
 }
 case 'militiaPeople':{
  const n=Math.max(0,Math.min(qty(),capacity32(0)-away32(0)));s.population.totalVillagers+=n;s.unarmedMilitia+=n;msg='護村鄉勇 +'+n+' 人';break;
 }
 case 'troops':{
  const u=REGULARS.find(u=>u.id===read('devUnit')),t=Number(read('devTier'));if(!u||![1,2,3].includes(t)||u.fixedTier&&u.fixedTier!==t)throw Error('兵種或階級不符（砲兵固定 T3）');
  const n=Math.min(qty(),Math.floor(s.unarmedMilitia/u.manpower),Math.floor((capacity32(2)-away32(2))/u.manpower));if(n<=0)throw Error('護村鄉勇或軍營容量不足');
  ensureTroopTierCounts();s.unarmedMilitia-=n*u.manpower;s.troopTierCounts[u.id][t]+=n;ensureTroopTierCounts();
  msg='測試配發 '+u.name+' T'+t+' × '+n+' 組（免軍備及科技條件）';break;
 }
 case 'turn1':case 'turn5':case 'turn10':{
  const count=Number(cmd.slice(4));if(count>1&&batWorld().players.length!==1)throw Error('多人模式僅可正常完成目前玩家回合');
  const start=s.day;for(let i=0;i<count;i++){
   if(devEl('modalBackdrop').classList.contains('open'))break;
   const before=GameState.day;advanceOneDay();if(GameState.day===before||modalQueue.length||devEl('modalBackdrop').classList.contains('open'))break;
  }
  showToast('實際推進 '+(GameState.day-start)+' 回合');devRender();return;
 }
 case 'war':{
  const w=nationState();if(w.unified||w.fallen)throw Error('世界已結束');
  w.nextWar=s.day+1;msg='下回合依原規則判定國戰，不保證本國參戰';break;
 }
 case 'summary':{
  const w=batWorld(),n=nationState();
  const data={day:s.day,actor:w.actor,players:w.players.length,population:s.population.totalVillagers,allocated:getAllocatedVillagers(),idle:getIdleVillagers(),villagePeople:away32(0),campPeople:away32(2),militia:s.unarmedMilitia,warehouseUsed:getWarehouseUsed(),warehouseCapacity:getWarehouseCapacity(),armies:militaryParties().length,caravans:allcv32().length,battleReports:s.battleReports.length,nextWar:n.nextWar,hasActiveWar:!!n.active};
  openModal('開發者・目前資料摘要','<pre style="white-space:pre-wrap">'+escapeHtml(JSON.stringify(data,null,2))+'</pre>','<button onclick="closeModal()">關閉</button>');return;
 }
 default:return;
 }
 if(msg){addLog('【開發者】'+msg,'normal');showToast(msg)}
 updateAllUI();devRender();
 }catch(e){showToast(e.message||'開發者操作未完成')}
}
