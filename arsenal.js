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
 for(const w of g.wars)w.arm=seed(w.men,w.owner);
 for(const v of g.players)v.campArms=v.camps.map(n=>seed(n,0));
 g.state.arsenal=1
}
function validate(g){
 for(const t of Nation.cities(g)){
  check(t.arm,t.men);check(t.reserveArm,t.levies);
  const j=t.district.train;if(j)check(j.arm,j.n)
 }
 for(const w of g.wars)check(w.arm,w.men)
}
function deploy(t,n,reserve,commit){
 const a=commit?take:select;
 return join(a(t.arm,n-reserve),a(t.reserveArm,reserve))
}
function arrive(t,w){
 if(t.owner===w.owner)join(t.arm,w.arm);else deposit(t.district,bag(w.arm));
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
 t.arm=empty();t.reserveArm=empty()
}
// 逐兵種按低階優先記損。破損與回收分記，回收品只交付一方。
function casualties(a,left,h,ledger){
 const remain=units(a),lost=empty();
 for(const k in remain)remain[k]-=left[k]||0;
 for(const id of keys(a.groups).sort((a,b)=>level(a)-level(b))){
  const k=kind(id),q=min(remain[k],a.groups[id]);Core.check(q>=0,'戰場兵種不符');remain[k]-=q;add(lost.groups,id,q)
 }
 const out=bag(remove(a,lost));
 for(const [k,n] of entries(out.stock)){
  const used=(ledger.wear??={})[k]||0,amount=used+n*(k==='horse'?6:4),scrap=floor(amount/10);
  ledger.wear[k]=amount%10;
  if(scrap){Industry.take(out,k,scrap);add(ledger.broken??={},k,scrap)}
  if(n>scrap)Industry.move(out,h,k,n-scrap)
 }
}
function rounds(t,a){
 const n=min((units(a).gun||0)*6,t.district.stock.gunpowder||0);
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
globalThis.Arsenal={init,validate,seed,kit,units,battle,join,take,deploy,arrive,surrender,casualties,rounds,train,demand,salary,empty,deposit};
})();
