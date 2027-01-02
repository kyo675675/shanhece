/* 人物主檔、招賢與職務。身份不依姓名判斷，隨機序列獨立於戰場及市況。 */
(()=>{
'use strict';
const {ceil,floor,min,max}=Math,{roster,books,names}=Register;
const attrs={war:'武力',lead:'統御',int:'智力',gov:'政務',farm:'農業',craft:'工藝',trade:'商業'},keys=Object.keys(attrs),stat=s=>keys.find(k=>attrs[k]===s);
const pools={war:'陷陣 槍將 弓將 騎將 盾將 火器',lead:'疾行 佈陣 軍需 鼓舞 固守 威壓',int:'科研 醫術 藥理 授業 仁心 識人',gov:'築城 儲糧',farm:'開荒 精耕 馴獸 圍獵 林務',craft:'巧匠 冶煉 天衣 百鍊 精製',trade:'議價 商路 通商 馱運 營商'};
const top=h=>max(...keys.map(k=>h[k]||0)),cap=(h,k)=>h.hid&&h.focus.includes(k)?120:100,val=x=>x>100?50+x/2:x;
const pay=h=>h.captive?0:[5,10,15,20,30,40,60,90,120,150,180,210,250,300][top(h)<=100?max(0,ceil(top(h)/10)-1):9+ceil((top(h)-100)/5)];
function price(h,ransom=false,base=false){
 const a=keys.map(k=>h[k]||0).sort((a,b)=>b-a),x=a.shift(),i=[39,49,59,64,69,74,79,84,89,94,99,100,105,110,115,120].findIndex(n=>x<=n);
 const p=(ransom?[50,100,200,500,2000,10000,30000,80000,150000,300000,600000,1000000,1500000,2250000,3250000,5000000]:[0,30,60,150,500,2000,6000,15000,30000,60000,120000,200000,300000,450000,650000,1000000])[i];
 const mult=a.reduce((s,n)=>s+(n>=100?100:n>=90?50:n>=80?25:n>=70?10:0),100);
 return base?p:ceil(p*mult*[100,100,125,150,200,300][min(5,Object.keys(h.skills).length)]*(h.hid?3:2)/20000)
}
const need=x=>ceil(4+x*x/500+max(0,x-89)**2);
function gain(h,k,n,practice=true){
 if(!h||!n)return;
 const xp=h.jobXp??={};xp[k]=(xp[k]||0)+n;
 while(h[k]<cap(h,k)&&xp[k]>=need(h[k])){xp[k]-=need(h[k]);h[k]++}
 if(h[k]>=cap(h,k))xp[k]=0;
 if(!practice)return;
 h.practice??={};h.lesson??={};h.lesson[k]=(h.lesson[k]||0)+n;
 for(const t of pools[k].split(' ')){
  let l=h.skills[t];if(!l||l>=4)continue;
  h.practice[t]=(h.practice[t]||0)+n;
  while(l<4&&h.practice[t]>=30*l*l){h.practice[t]-=30*l*l;h.skills[t]=++l}
 }
}
const roll=g=>Core.rand(g.people),rnd=(g,a,b)=>a+floor(roll(g)*(b-a+1)),pick=(g,a)=>a[rnd(g,0,a.length-1)],pull=(g,a)=>a.splice(rnd(g,0,a.length-1),1)[0];
const rank=v=>1+[100,300,700,1500,3000,5000,8000].filter(n=>v.fame>=n).length;
function make(g,v,main='',row=null,start=false){
 const d=g.people,h={id:'p'+(++d.seq),art:rnd(g,0,5),level:1,xp:0,skills:{}};
 if(row){h.hid=row[0];h.name=row[2];h.focus=row.slice(3).map(stat);main=h.focus[0]}
 else{
  for(let i=0;i<60;i++){h.name=pick(g,names[0])+pick(g,names[1]);if(!d.used[h.name])break}
  if(d.used[h.name])h.name+='·'+d.seq;d.used[h.name]=true
 }
 main||=pick(g,keys);let x;
 if(start)x=rnd(g,65,75);
 else if(row){let r=roll(g);x=r<.7?rnd(g,85,99):r<.85?100:r<.95?rnd(g,101,105):r<.99?rnd(g,106,110):r<.999?rnd(g,111,115):rnd(g,116,120)}
 else{
  let r=roll(g),i=[.1,.3,.6,.8,.9,.95,.98,.995,.999,.9999,1].findIndex(t=>r<t);
  const host=v.heroes[v.recruiter];
  if(roll(g)<min(.6,rank(v)*.02+(host?.int ? .1+val(host.int)/1000+.05*(host.skills.識人||0):0)))i=min(i+1,10);
  x=rnd(g,[20,40,50,60,65,70,75,80,85,90,95][i],[39,49,59,64,69,74,79,84,89,94,99][i])
 }
 const rest=keys.filter(k=>k!==main),r=roll(g),strong=row?[h.focus[1]]:[];
 if(!row)for(let j=0;j<(r<.5?0:r<.8?1:r<.95?2:4);j++)strong.push(pull(g,rest));
 for(const k of keys){
  h[k]=k===main?x:strong.includes(k)?rnd(g,x-12,x):rnd(g,floor(x*.3),floor(x*.77));
  if(start&&k!==main&&h[k]>=x)h[k]=max(45,x-6-rnd(g,0,9))
 }
 const pool=pools[main].split(' '),y=roll(g),size=min(pool.length,start?rnd(g,1,2):y<.5?1:y<.8?2:y<.95?3:y<.99?4:5);
 for(let i=0;i<size;i++){const r=roll(g);h.skills[pull(g,pool)]=start?rnd(g,1,2):r<.7?1:r<.95?2:r<.995?3:4}
 return h
}
function record(g,v,h,joined=false){
 if(!h.hid)return;
 const entry=v.album[h.hid]??={};entry.day=g.day;if(joined)entry.joined=true
}
function init(g,fresh=false){
 if(g.people)return;
 const d=g.people={seed:(g.initialSeed^184035)>>>0,seq:0,used:Object.fromEntries(roster.map(r=>[r[2],true])),pool:roster.map((_,i)=>i),wander:[],retired:[],npc:{}};
 for(const v of g.players){
  v.album={};v.prison=[];v.recruiter=-1;v.hostDays=0;
  if(fresh){
   v.heroes=[];let free=keys.slice();
   if(roll(g)<.02&&d.pool.length){const h=make(g,v,'',roster[pull(g,d.pool)],true);v.heroes.push(h);free=free.filter(k=>k!==h.focus[0]);record(g,v,h,true)}
   while(v.heroes.length<3)v.heroes.push(make(g,v,pull(g,free),null,true));
   v.guests=[make(g,v,'war'),make(g,v),make(g,v)];v.guests[0].war=max(60,v.guests[0].war)
  }else{
   for(const h of [...v.heroes,...v.guests]){h.id??="legacy"+(++d.seq);h.farm??=h.gov;h.craft??=h.int;d.used[h.name]=true}
   const list=[v.edict,...v.otherEdicts||[]].filter(e=>e&&!Core.armies(v).some(m=>m.hero===e.hero)&&!v.trade.teams.some(c=>c.hero===e.hero));
   v.edict=list.shift()||null;v.otherEdicts=list
  }
 }
}
function leave(g,v,h){if(h.hid)g.people.wander.push({h,at:g.day+24,last:v.id});else if(v.heroes&&v.gate+v.admin.used<v.admin.quota)v.gate++}
function day(g){
 const d=g.people;
 for(const v of g.players){
  for(const h of v.heroes)if(h.captive){
   const c=h.captive;
   if(!c.due&&g.towns[c.town].owner===1)c.due=g.day+c.travel;
   if(c.due<=g.day){delete h.captive;Core.log(g,v,h.name+' 平安返村。','event')}
  }
  if(g.day%8===0){
   const kept=[];
   for(const h of v.guests){
    const fee=max(10,ceil(price(h)/20));
    if(h.keep&&(h.times||0)<3&&v.gold>=fee){v.gold-=fee;h.times=(h.times||0)+1;kept.push(h)}
    else leave(g,v,h)
   }
   const n=rnd(g,1,2)+[0,0,1,1,2,2,3,4][rank(v)-1];
   v.guests=kept.concat(Array.from({length:n},()=>make(g,v)))
  }
  const host=v.heroes[v.recruiter];
  if(host){gain(host,'int',1);if(++v.hostDays>=8){
   v.hostDays=0;const n=2+floor(val(host.int)/20)+(host.skills.識人||0);
   for(let j=0;j<n;j++)v.guests.push(make(g,v))
  }}
 }
 if(g.day%8)return;
 const seats=[...g.players,...Object.values(g.towns).filter(t=>t.owner&&t.dev>0)];
 const p=min(.04,.8*roster.length/(416*seats.length));
 while(seats.length){
  const v=pull(g,seats);let h;
  if(d.pool.length&&roll(g)<p)h=make(g,v,'',roster[pull(g,d.pool)]);
  else if(roll(g)<.02){
   const can=d.wander.filter(w=>g.day>=w.at&&(v.id!==w.last||g.day>w.at));
   if(can.length){const w=pick(g,can);h=w.h;d.wander.splice(d.wander.indexOf(w),1)}
  }
  if(!h)continue;
  h.times=0;h.keep=false;
  if(v.heroes){v.guests.push(h);record(g,v,h);Core.log(g,v,'名士 '+h.name+' 在村口候聘。','event')}
  else{
   const fee=price(h);
   if(!d.npc[v.id]&&v.budget>=fee+30*pay(h)&&v.grain>=30){v.budget-=fee;v.grain-=30;d.npc[v.id]=h}
   else leave(g,v,h)
  }
 }
}
function payroll(g){
 for(const [id,h] of Object.entries(g.people.npc)){
  const t=g.towns[id];if(t.budget>=pay(h))t.budget-=pay(h);else{leave(g,g.towns[id],h);delete g.people.npc[id]}
 }
}
function remove(v,i){
 const h=v.heroes.splice(i,1)[0];
 for(const a of [...v.corps||[],...Core.armies(v),...v.trade.teams,...Village.projects(v),v.edict,...v.otherEdicts||[],...Object.values(v.admin.roles)].filter(Boolean)){
  if(a.passenger>i)a.passenger--;if(a.hero>i)a.hero--;if(a.aides)a.aides=a.aides.map(j=>j>i?j-1:j)
 }
 if(v.recruiter>i)v.recruiter--;
 for(const c of v.trade.teams)if(c.p)c.p.hero=c.hero;
 for(const p of [...v.econ.fleet.map(f=>f.plan),...v.econ.results.map(r=>r.plan)].filter(Boolean))if(p.hero>=i)p.hero=p.hero===i?-1:p.hero-1;
 return h
}
function act(g,v,a){
 const {i,k}=a,check=Core.check;
 check(Number.isInteger(i),'請確認人物');
 const guest=['employ','keep'].includes(a.op),h=(guest?v.guests:v.heroes)[i];
 if(a.op==='accept'){v.receiveHero=!v.receiveHero;return v.receiveHero?'允許盟村調將入村':'關閉調任接收'}
 if(a.op==='host'){check(i===-1||!!h&&!Village.busy(v,i),'請先解除原職');v.recruiter=i;return '招賢安排已更新'}
 if(a.op==='captured'){
  const c=v.prison[i];check(c,'查無俘虜');
  if(a.mode==='exchange'){
   const t=g.towns[c.origin],other=g.people.npc[c.origin];
   check(other&&price(c.h,true)>=price(other,true),'對方無可交換人物或贖金不足');
   g.people.npc[t.id]=c.h;v.prison.push({h:other,origin:c.origin,day:g.day});record(g,v,other)
  }
  else if(a.mode==='release')leave(g,v,c.h);
  else if(a.mode==='execute')g.people.retired.push(c.h.hid);
  else if(a.mode==='ransom'){
   const t=g.towns[c.origin],p=price(c.h,true);check(t.budget>=p&&!g.people.npc[c.origin],'對方無力贖回或職位已有主');t.budget-=p;v.gold+=p;g.people.npc[c.origin]=c.h
  }else{
   const h=c.h,fee=max(30,ceil(price(h,true,true)/10)),best=max(0,...v.heroes.map((p,i)=>Village.busy(v,i)?0:val(p.int)));
   check(a.mode==='recruit'&&best&&g.day>=(c.retry||0)&&v.gold>=fee&&v.pop<Village.housing(v),'須有閒將、空床、經費並待冷卻結束');
   v.gold-=fee;
   if(roll(g)>=max(.05,min(.95,.2+.05*(floor(best/10)-floor(top(h)/10)+min(6,floor((g.day-c.day)/30)))+(v.fame>=10000?.15:0)))){c.retry=g.day+30;return '未能勸降，30日後再試'}
   v.heroes.push(h);v.pop++;record(g,v,h,true)
  }
  v.prison.splice(i,1);return '俘虜處置已完成'
 }
 check(h&&(!a.id||a.id===h.id),'人物已離開');
 if(a.op==='transfer')return Voyages.transfer(g,v,a.to,i);
 if(a.op==='rescue'){
  const c=h.captive;check(c&&!c.due,'未被俘或已在返程');
  const t=g.towns[c.town],p=t.owner===1?0:price(h,true);
  check(v.gold>=p,'贖金不足');v.gold-=p;t.budget+=p;
  c.due=g.day+c.travel;return h.name+' 將於第 '+c.due+' 日返村'
 }
 check(!h.captive,'被俘期間無法變更職務與資料');
 switch(a.op){
 case 'keep':check(h.keep||v.guests.filter(p=>p.keep).length<5,'最多保留五人');check(!(h.times>=3),'已續留三次');h.keep=!h.keep;break;
 case 'employ':{
  const fee=price(h);check(v.pop<Village.housing(v)&&v.gold>=fee&&Village.food(v)>=30,'須有空床、30份口糧及足額聘金');
  Village.eat(v,30);v.gold-=fee;v.pop++;v.guests.splice(i,1);v.heroes.push(h);record(g,v,h,true);break
 }
 case 'rename':{
  const name=String(a.name||'').trim();check(!h.hid&&/^[\p{L}\p{N} ·・．-]{1,16}$/u.test(name),'歷史人物不可改名，一般姓名限1～16字');h.name=name;break
 }
 case 'dismiss':check(!Village.busy(v,i)&&v.heroes.filter(h=>!h.fallen).length>1,'請先撤職並保留一名將領');remove(v,i);if(h.hid){v.pop--;leave(g,v,h)}break;
 case 'forget':check(Object.hasOwn(h.skills,k),'尚未習得');delete h.skills[k];if(h.practice)delete h.practice[k];break;
 case 'learn':{
  const key=keys.find(t=>pools[t].split(' ').includes(k)),n=Object.keys(h.skills).length,cost=30*(n+1)**2;
  check(key&&!h.skills[k]&&n<5&&h.lesson?.[key]>=cost,'專長經驗或空格不足');h.lesson[key]-=cost;h.skills[k]=1;break
 }
 default:check(false,'人物指令無效')
 }
 return '人事簿已更新'
}
function validate(g){
 const seen=new Set();
 for(const v of g.players){
  const jobs=[v.recruiter,...v.trade.teams.map(t=>t.passenger),...Object.values(v.admin.roles).map(r=>r.hero),...[...v.corps||[],...Core.armies(v),...v.trade.teams,v.edict,...v.otherEdicts||[],...Village.projects(v)].filter(Boolean).flatMap(e=>[e.hero,...e.aides||[]])].filter(n=>n>=0);
  Core.check(jobs.every(i=>Number.isInteger(i)&&v.heroes[i])&&jobs.length===new Set(jobs).size,'同一將領不能兼任持續職務');
 }
 for(const h of [...g.players.flatMap(v=>[...v.heroes,...v.guests,...v.prison.map(p=>p.h)]),...g.people.wander.map(w=>w.h),...Object.values(g.people.npc)]){
  if(!h.hid)continue;
  Core.check(!seen.has(h.hid)&&roster.some(r=>r[0]===h.hid&&r[2]===h.name),'歷史身分衝突');seen.add(h.hid)
 }
}
globalThis.People={remove,attrs,keys,pools,top,cap,val,pay,price,need,gain,make,record,init,day,payroll,act,validate};
})();
