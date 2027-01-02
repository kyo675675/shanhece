/* 國軍實裝。每個梯隊只記兵種及階數，件數由固定配方無損展開。額外保存非普通品的品質。 */
(()=>{
'use strict';
const {min,max,ceil,floor,round}=Math,entries=Object.entries,keys=Object.keys,empty=()=>({groups:{}});
const kind=id=>id.slice(0,-1),level=id=>+id.slice(-1),add=(m,k,n)=>{if(n)m[k]=(m[k]||0)+n};
const total=a=>Object.values(a.groups).reduce((x,y)=>x+y,0);
function kit(a){
 const bag={};
 for(const [id,n] of entries(a.groups))for(const [k,q] of entries(Core.gear[kind(id)][level(id)]))add(bag,k,n*q);
 return bag
}
function bag(a){return {stock:kit(a),lots:a.lots||{}}}
function check(a,n){
 Core.check(a&&a.groups&&total(a)===n&&entries(a.groups).every(([id,v])=>Number.isSafeInteger(v)&&v>0&&level(id)>0&&Core.gear[kind(id)]?.[level(id)]),'軍械與兵籍不符');
 if(a.lots){const b=kit(a);for(const [k,l] of entries(a.lots))Core.check(l.length===6&&l.every(x=>Number.isSafeInteger(x)&&x>=0)&&Industry.sum(l)===b[k],'軍械品質帳不符')}
}
function save(a,b){
 if(keys(b.lots||{}).length)a.lots=b.lots;else delete a.lots
}
function join(a,b){
 if(a.lots||b.lots){
  const h=bag(a),s=bag(b);
  for(const [k,n] of entries(s.stock))Industry.move(s,h,k,n);
  save(a,h)
 }
 for(const [id,n] of entries(b.groups))add(a.groups,id,n);
 return a
}
function remove(a,b){
 if(a.lots){
  const h=bag(a),o={stock:{}};
  for(const [k,n] of entries(kit(b)))Industry.move(h,o,k,n);
  save(a,h);save(b,o)
 }
 for(const [id,n] of entries(b.groups)){
  Core.check(a.groups[id]>=n,'軍械重複調用');
  if(!(a.groups[id]-=n))delete a.groups[id]
 }
 return b
}
function select(a,n){
 const z=empty(),count=total(a);Core.check(n>=0&&n<=count,'調兵超過實裝人數');
 let sum=0,used=0;
 if(n)for(const [id,q] of entries(a.groups)){
  sum+=q;const end=round(sum*n/count);add(z.groups,id,end-used);used=end
 }
 return z
}
const take=(a,n)=>remove(a,select(a,n));
function seed(n,i){
 const a=empty();for(const [k,q] of entries(Fronts.force(n,i)))add(a.groups,k+'1',q);return a
}
function units(a){
 const u=Core.army();
 for(const [id,n] of entries(a.groups))u[kind(id)]+=n;
 return u
}
function salary(a){return entries(a.groups).reduce((s,[id,n])=>s+n*[0,1,2,4][level(id)],0)}
function battle(a,ammo=0){
 const u=units(a),power={};
 for(const [id,n] of entries(a.groups))add(power,kind(id),n*[0,.08,.23,.43][level(id)]/u[kind(id)]);
 for(const k in power)power[k]++;
 return {...u,power,ammo,issued:kit(a)}
}
function init(g){
 if(g.state.arsenal===1)return;
 for(const t of Nation.cities(g)){
  t.arm=seed(t.men,t.owner);t.reserveArm=seed(t.levies,t.owner);
  const p=t.district;
  if(p.train)p.train.arm=seed(p.train.n,t.owner)
 }
 for(const w of g.wars)w.arm=seed(w.men,w.legacy?0:w.owner);
 // 舊版待結戰局可能已含不同的兵種，依當時的戰場快照接續。
 for(const b of g.battles){
  const load=side=>{const a=empty();for(const k of keys(Core.gear))if(side[k])add(a.groups,k+'1',side[k]);return a};
  const w=g.wars.find(w=>w.id===b.armyId);
  if(b.national&&w)w.arm=load(b.config.own);
  const other=b.field&&g.wars.find(w=>w.id===b.field);
  if(other)other.arm=load(b.config.enemy);
  else if(g.towns[b.target]?.district)g.towns[b.target].arm=load(b.config.enemy)
 }
 for(const v of g.players)v.campArms=v.camps.map(n=>seed(n,0));
 g.state.arsenal=1
}
function validate(g){
 for(const v of g.players)for(const [i,n] of v.camps.entries())check(v.campArms[i],n);
 for(const t of Nation.cities(g)){
  check(t.arm,t.men);check(t.reserveArm,t.levies);
  const j=t.district.train;if(j)check(j.arm,j.n);
  let hurt=0;
  for(const w of t.district.wards||[]){check(w.arm,w.n);hurt+=w.n}
  Core.check(hurt===t.district.hurt,'國軍傷兵名冊不符')
 }
 for(const w of g.wars){check(w.arm,w.men);
  let carried=0;for(const ward of w.wards||[]){check(ward.arm,ward.n);carried+=ward.n}
  Core.check(carried===(w.wounded||0),'隨軍傷兵名冊不符');
  if(w.battery)Core.check(w.battery.stock.cannon*5===w.battery.stock.iron_armor&&w.battery.stock.iron_armor<=units(w.arm).inf,'國軍砲組不完整')}
}
function deploy(t,n,reserve,commit){
 const a=commit?take:select;
 return join(a(t.arm,n-reserve),a(t.reserveArm,reserve))
}
function arrive(t,w){
 if(t.owner===w.owner)join(t.arm,w.arm);else deposit(t.district,bag(w.arm));
 for(const ward of w.wards||[]){
  if(t.owner===w.owner){(t.district.wards??=[]).push(ward);t.district.hurt+=ward.n}
  else{deposit(t.district,bag(ward.arm));t.district.captured+=ward.n}
 }
 if(w.battery)deposit(t.district,w.battery);
 if(w.ammo)Industry.put(t.district,'gunpowder',w.ammo);
 if(w.spoils)deposit(t.district,w.spoils);
 if(w.kit)for(const [k,n] of entries(w.kit))add(t.district.machines??={},k,n)
}
function deposit(h,b){
 for(const [k,n] of entries(b.stock))if(n)Industry.move(b,h,k,n)
}
function surrender(t){
 const p=t.district;
 for(const a of [t.arm,t.reserveArm,p.train?.arm])if(a)deposit(p,bag(a));
 for(const w of p.wards||[])deposit(p,bag(w.arm));
 p.captured+=p.hurt;p.hurt=0;delete p.wards;
 t.arm=empty();t.reserveArm=empty()
}
// 逐兵種按低階優先記損。破損與回收分記，回收品只交付一方。
function recover(t,day){
 const p=t.district;if(!p.wards)return;
 for(const w of p.wards)if(w.due<=day){
  join(t.reserveArm,w.arm);p.hurt-=w.n;t.levies+=w.n
 }
 p.wards=p.wards.filter(w=>w.due>day);if(!p.wards.length)delete p.wards
}
function casualties(a,left,h,ledger,day,failed=false){
 const remain=units(a),lost=empty();
 for(const k in remain)remain[k]-=left[k]||0;
 for(const id of keys(a.groups).sort((a,b)=>level(a)-level(b))){
  const k=kind(id),q=min(remain[k],a.groups[id]);Core.check(q>=0,'戰場兵種不符');remain[k]-=q;add(lost.groups,id,q)
 }
 const removed=remove(a,lost);
 let fatal=total(removed);
 // 國軍沿用玩家護甲與勝負表。按批次取整，保留原裝供輕重傷員歸隊。
 if(day!=null&&fatal){
  const light=empty(),heavy=empty();
  for(const [id,n] of entries(removed.groups)){
   const lv=kind(id)==='cav'?max(2,level(id)):level(id);
   const [d,x,y]=Core.lossTables[Number(failed)][lv];
   const dead=round(n*d/100),injured=round(n*(d+x+y)/100)-dead,severe=round(n*(d+x)/100)-dead;
   ledger.captured+=n-dead-injured;fatal-=n-dead;
   add(light.groups,id,injured-severe);add(heavy.groups,id,severe)
  }
  for(const [arm,days] of [[light,3],[heavy,8]]){
   const n=total(arm);if(!n)continue;
   ledger.hurt+=n;(ledger.wards??=[]).push({arm:remove(removed,arm),n,due:day+days})
  }
 }
 const out=bag(removed);
 for(const [k,n] of entries(out.stock)){
  const used=(ledger.wear??={})[k]||0,amount=used+n*(k==='horse'?6:4),scrap=floor(amount/10);
  ledger.wear[k]=amount%10;
  if(scrap){Industry.take(out,k,scrap);add(ledger.broken??={},k,scrap)}
  if(n>scrap)Industry.move(out,h,k,n-scrap)
 }
 return fatal
}
// 野戰抽調刀盾兵擔任砲手。另領全套砲甲，未滿五人的餘員戰後回原伍。
function artillery(t,a){
 const p=t.district;
 return p.tech.M<9?0:min(floor(units(a).inf/5),floor((p.stock.iron_armor||0)/5),p.stock.cannon||0,floor((p.stock.gunpowder||0)/5))
}
function battery(t,w){
 const n=artillery(t,w.arm);if(!n)return;
 const b=w.battery={stock:{}};
 Industry.move(t.district,b,'cannon',n);Industry.move(t.district,b,'iron_armor',n*5)
}
function field(w){
 const s=battle(w.arm,w.ammo);
 if(w.battery){
  const n=min(w.battery.stock.cannon,floor(s.inf/5));
  s.inf-=n*5;s.siege+=n*5;s.artillery=n;s.reserve=1;
  Object.assign(s.issued,{cannon:w.battery.stock.cannon,iron_armor:(s.issued.iron_armor||0)+w.battery.stock.iron_armor})
 }
 return s
}
function fieldLoss(w,left,h,p,day,failed){
 if(w.battery){
  const b=w.battery,unused=b.stock.cannon-floor(left.siege/5);
  if(unused>0){
   Industry.move(b,h,'cannon',unused);
   Industry.move(b,h,'iron_armor',unused*5)
  }
  if(!b.stock.cannon)delete w.battery;
  left={...left,inf:left.inf+left.siege,siege:0}
 }
 if(w.legacy||day==null)return casualties(w.arm,left,h,p,day,failed);
 const first=p.wards?.length||0,fatal=casualties(w.arm,left,h,p,day,failed);
 // 隨軍傷員仍在外派名冊，帶原裝與原療期，抵達駐地才轉入當地傷兵冊。
 for(const ward of p.wards?.splice(first)||[]){
  p.hurt-=ward.n;p.away+=ward.n;
  (w.wards??=[]).push(ward);w.wounded=(w.wounded||0)+ward.n
 }
 return fatal
}
function load(t,a,extra=0){return min(extra*25+(units(a).gun||0)*5,t.district.stock.gunpowder||0)}
function rounds(t,a,extra=0){
 const n=load(t,a,extra);
 if(n)Industry.take(t.district,'gunpowder',n);return n
}
function line(t,n){
 const p=t.district,policy=Fronts.policies[t.owner],m=p.tech.M;
 const ratio={pike:m>=1?policy.pike:0,bow:m>=1?policy.bow:0,cav:m>=2?(t.owner===3?25:9):0,gun:m>=5?8:0};
 ratio.inf=max(10,100-Object.values(ratio).reduce((a,b)=>a+b,0));
 const owned=units(t.arm),r=units(t.reserveArm),all=t.men+t.levies+n;
 return keys(ratio).filter(k=>ratio[k]>0).sort((a,b)=>(ratio[b]-ratio[a])*all-100*(owned[b]+r[b]-owned[a]-r[a]))
}
function tier(p,k){return k==='gun'?(p.tech.M>=9?3:p.tech.M>=7?2:1):p.tech.M>=4?3:p.tech.M>=1?2:1}
function demand(t){
 const p=t.district,out={},n=max(3,ceil(p.slots*1.5));
 const list=line(t,n);
 for(const k of list){
  const count=max(1,ceil(n/list.length)),lv=tier(p,k);
  for(const [item,c] of entries(Core.gear[k][1]))add(out,item,count*c);
  if(lv>1)for(const [item,c] of entries(Core.gear[k][lv]))add(out,item,max(1,floor(count*c/3)));
 }
 if(p.tech.M>=9){out.cannon=max(1,floor(n/50));add(out,'iron_armor',5*out.cannon)}
 if(p.tech.M>=5)out.gunpowder=max(n,units(t.arm).gun*6);
 return out
}
function train(g,t,n){
 const p=t.district,a=empty(),h={stock:{}};
 for(const k of line(t,n)){
  for(let lv=tier(p,k);lv>0&&n;lv--){
   const req=Core.gear[k][lv],q=min(n,...entries(req).map(([id,x])=>floor((p.stock[id]||0)/x)));
   if(!q)continue;
   for(const [id,x] of entries(req))Industry.move(p,h,id,q*x);
   add(a.groups,k+lv,q);n-=q
  }
 }
 save(a,h);
 const made=total(a);
 if(made){t.treasury-=95*made;p.train={n:made,day:g.day+7,arm:a}}
}
globalThis.Arsenal={remove,load,recover,field,fieldLoss,artillery,battery,bag,init,validate,seed,kit,units,battle,join,take,deploy,arrive,surrender,casualties,rounds,train,demand,salary,empty,deposit};
})();
