/* 物資總數保留 V3 格式。lots 逐品記六階分布，舊檔無明細者以普通品銜接。 */
(()=>{
'use strict';
const {min,max,floor,ceil,round}=Math,keys=Object.keys,entries=Object.entries;
const items=Data.items, names=['不限','粗製','普通','優良','精製','極品','名產'],rates=[100,70,100,130,170,220,300];
const check=(p,s)=>Core.check(p,s);
const valid=k=>typeof k==='string'&&Object.hasOwn(items,k);
const integer=(n,a=0,b=999999)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const empty=()=>[0,0,0,0,0,0],sum=a=>a.reduce((s,n)=>s+n,0);
const base=(k,q=2)=>items[k].basePrice*rates[q]/100;
const bag=o=>o.cargo||o.stock;
const stock=(o,k)=>bag(o)[k]||0;
function distribution(o,k){
 const a=o.lots?.[k]?.slice()||empty(),d=stock(o,k)-sum(a);
 if(d>=0)a[1]+=d;
 else for(let i=0,n=-d;i<6&&n;i++){const q=min(a[i],n);a[i]-=q;n-=q}
 return a
}
function sync(o){
 if(!o?.lots)return;
 for(const k of keys(o.lots)){
  if(!stock(o,k))delete o.lots[k];else o.lots[k]=distribution(o,k)
 }
}
function write(o,k,a,reason){
 const n=sum(a);
 if(reason!==false)globalThis.Core?.movement?.(bag(o),k,n-stock(o,k),reason);
 bag(o)[k]=n;o.lots??={};
 if(n===a[1])delete o.lots[k];else o.lots[k]=a
}
function add(o,k,a,reason){
 const old=distribution(o,k);write(o,k,old.map((n,i)=>n+a[i]),reason)
}
function put(o,k,n,q=2){if(n>0){const a=empty();a[q-1]=n;add(o,k,a)}}
function count(o,k,q=0){return q?distribution(o,k)[q-1]:stock(o,k)}
function take(o,k,n,q=0,high=false,reason){
 const a=distribution(o,k),used=empty();
 check(integer(n,0,1e9)&&integer(q,0,6)&&valid(k),'商品或品質不符');
 for(let i=0;i<6&&n;i++){
  const j=high?5-i:i;if(q&&q!==j+1)continue;
  used[j]=min(n,a[j]);n-=used[j];a[j]-=used[j]
 }
 check(!n,items[k].name+'指定品質存量不足');write(o,k,a,reason);return used
}
function move(x,y,k,n,q=0,reason){const a=take(x,k,n,q,false,reason);add(y,k,a,reason);return a}
function hold(v,which){
 return which==='home'?v:which==='post'?v.econ.post:which==='camp'?v.econ.camp:null
}
const capacity=(v,place)=>place==='home'?Village.capacity(v):place==='post'?floor((2500+3000*v.buildings.post)*(v.tech.K>=7?1.25:v.tech.K>=2?1.1:1)):2000+1000*v.buildings.wall;
const locked=v=>v.econ.orders.reduce((s,o)=>s+(o.auto?0:o.left),0);
function free(v,place){
 if(place==='home')return Village.free(v);
 const h=hold(v,place);
 return max(0,capacity(v,place)-sum(Object.values(h.stock))-(place==='post'?locked(v):0))
}
const materials=keys(items).filter(k=>!items[k].workshop&&!['rice','wheat','hemp','soybean','herb','fresh_meat','fur','pig','poultry','sheep','horse','cattle','stone','clay','wood'].includes(k));
function init(v){
 v.lots??={};v.bufferLots??={};v.jobs.extract??=0;
 const bank=()=>({stock:{},lots:{},gold:0,rationLeft:0});
 v.econ??={post:bank(),camp:bank(),army:false,orders:[],rules:[],fleet:[],visitors:[],transit:[],visits:{},intel:{},results:[],skills:{},seq:0,extract:'iron_ore',effort:0,notify:false};
 for(const c of v.trade.teams)c.lots??={}
}
function qualityText(o,k){
 return distribution(o,k).map((n,i)=>n?names[i+1]+' '+n:'').filter(Boolean).join(' · ')||'無存貨'
}
// 熟練度按累積生產工量遞減成長。原料及工坊產品的名產門檻按產速折算。
function effort(k){
 const x=items[k];
 if(x.workshop)return min(1200,max(50,x.days*55));
 if(['rice','wheat','hemp','herb','soybean'].includes(k))return 3;
 const standard={wood:1,stone:3,clay:14,fresh_meat:1,fur:12,cattle:800,horse:1000,sheep:180,pig:120,poultry:75};
 return standard[k]||max(7,min(800,round(x.basePrice*.55)))
}
const needFive=k=>max(3,ceil(1100/effort(k)));
const newSkill=()=>({level:0,made:0,five:0,work:0,first:0,days:0,last:0});
function honor(g,v,k,s){
 if(g.economy.fame[k]||s.level<100||s.five<needFive(k)||s.days<3||g.day-s.first<30)return;
 const owner=v.trade?'P'+v.id:v.id;
 g.economy.fame[k]={owner,day:g.day};
 Core.log(g,null,'天下名產 · '+v.name+'的'+items[k].name+'獲得本局唯一名產資格。',v.trade?'event':'good')
}
function pick(weights,r){
 let n=r*sum(weights);for(let i=0;i<weights.length;i++){n-=weights[i];if(n<0)return i}
 return weights.length-1
}
function split(weights,n,r){
 const a=weights.map(x=>floor(n*x/sum(weights)));
 const remainder=weights.map((x,i)=>max(0,n*x/sum(weights)-a[i]));
 for(let left=n-sum(a);left>0;left--){const j=pick(remainder,r());a[j]++;remainder[j]=0}
 return a
}
function grades(g,v,k,n,source=0,npc=false,pedigree=false){
 if(!n)return empty();
 const s=npc?v.mills[k]:(v.econ.skills[k]??=newSkill());
 const r=()=>Core.rand(g.economy);
 const farm=items[k].workshop?false:!['ore','industrial','precious_metal'].includes(items[k].cat)&&!['wood','stone','clay'].includes(k);
 const branch=farm?'farm':'craft';
 const officers=npc?[]:[v.edict,...(v.otherEdicts||[])].filter(e=>e&&Village.effective(v,e.key)).map(e=>v.heroes[e.hero]);
 const art=npc?0:max(0,...officers.filter(Boolean).map(h=>People.val(h[branch]||h.gov||0)/17+(Core.skill(h,farm?'精耕':'巧匠')*32)));
 const bonus=npc?min(17,v.dev/4000):v.tech[branch]*2+art+(v.tools[branch]?4:0)+min(6,items[k].workshop?v.buildings.shop:v.buildings.field/3);
 const weather=!npc&&farm?({bumper:6,famine:-6,disaster:-8,weather:-5}[g.markets[v.home]?.mood]||0):0;
 const x=min(1,max(0,(s.level*.79+bonus+weather)/100));
 let a;
 if(source){
  // 加工限原料均階上下各一階，名產當五階原料。
  const w=empty();w[max(0,source-2)]+=32-30*x;w[source-1]+=54;w[min(4,source)]+=14+44*x;
  a=split(w,n,r)
 }else a=split([36*(1-x)**2,54-39*x,10+26*x,31*x*x,17*x**3,0],n,r);
 if(!npc){
  const chance=pedigree&&v.tech.D>=5?.08:!source&&v.tech.C>=5&&Village.crops.includes(k)?.05:0;
  for(let i=3;i>=0;i--)if(a[i]){
    let q=chance?floor(a[i]*chance+r()):0;
    if(source&&items[k].workshop&&v.tech.G>=5&&i<source){
      const p=i===source-2?(68+30*x)/(100+14*x):(14+44*x)/(100+14*x);
      q=floor(a[i]*.1*p+r())
    }
    a[i]-=q;a[i+1]+=q
  }
 }
 const id=npc?v.id:'P'+v.id;
 if(g.economy.fame[k]?.owner===id&&a[4]){
  const q=floor(a[4]*.22+r());a[4]-=q;a[5]=q
 }
 s.made+=n;s.five+=a[4];s.first||=g.day;
 if(s.last!==g.day){s.days++;s.last=g.day}
 if(!npc){
  s.work+=n*effort(k);
  s.level=min(100,floor(100*Math.sqrt(s.work/14000)));
  honor(g,v,k,s)
 }
 return a
}
function buffer(v){return {stock:v.buffer,lots:v.bufferLots}}
function output(g,v,k,n,stored=0,source=0){
 if(!v.econ||!g.economy||!(n+stored))return;
 if(Object.values(Core.gear).some(set=>Object.values(set).some(x=>x&&Object.hasOwn(x,k)))&&k!=='horse')League.stat(g,v,'arms',n+stored);
 const a=grades(g,v,k,n+stored,source);
 // 主倉的總數已由村莊模組增加，僅將本次入庫的普通品改成實際分布。
 const temp={stock:{[k]:n+stored},lots:{[k]:a}};
 if(stored){v.buffer[k]-=stored;move(temp,buffer(v),k,stored)}
 v.stock[k]-=n;add(v,k,distribution(temp,k),false)
}
// 採集靠鄰城專長降低工時，讓不同建村點保有商業差異。
function labor(v,k){
 const x=items[k],near=Data.towns[v.home].goods;
 const ratio=near.includes(k)?.75:near.some(y=>items[y].cat===x.cat)?1:1.2;
 return max(14,ceil(x.basePrice*ratio))
}
function raw(g,v){
 if(!v.econ||!v.jobs.extract)return;
 const e=v.econ,k=e.extract;
 const unit=labor(v,k),gain=round(v.jobs.extract*(36+v.tech.craft*3)*(v.tools.craft?1.08:1));
 e.effort=min(e.effort+gain,unit*max(2,v.jobs.extract*4));
 const q=min(floor(e.effort/unit),Village.free(v),max(0,floor(Village.capacity(v)*.12)-stock(v,k)));
 if(!q)return;e.effort-=unit*q;
 add(v,k,grades(g,v,k,q))
}
function planInput(v,w,req,consume=false,pool=null){
 let count=0,mass=0;
 const shortages=[],missing={};
 for(const [k,n] of entries(req)){
  if(!n)continue;
  const a=pool?(pool[k]??=distribution(v,k)):distribution(v,k),used=empty();let left=n;
  const fuel=['coal','charcoal'].includes(k)&&k!==w.key&&w.key!=='gunpowder';
  for(let j=0;j<6&&left;j++){
   const i=w.high&&!fuel?5-j:j;
   if(!fuel&&(i+1<(w.minQ||1)||i+1>(w.maxQ||6)))continue;
   used[i]=min(left,a[i]);left-=used[i];a[i]-=used[i];
   if(!fuel){count+=used[i];mass+=used[i]*min(5,i+1)}
  }
  if(left){shortages.push(items[k].name+' '+left);missing[k]=left}
  if(consume){check(!left,'原料不足');write(v,k,a)}
 }
 return {missing,shortages,source:count?round(mass/count):2}
}
function tierSelect(w,i){
 const sel=(id,label,options,val)=>`<label>${label}<select aria-label="第 ${i+1} 坊${label}" onchange="UI.act({type:'v.quality',i:${i},field:'${id}',n:+this.value})">${options.map(([q,t])=>`<option value="${q}" ${val===q?'selected':''}>${t}</option>`).join('')}</select></label>`;
 const tiers=names.slice(1).map((s,j)=>[j+1,s]);
 return '<div class="ec-pick">'+sel('high','原料順序',[[0,'低階優先'],[1,'高階優先']],+!!w.high)+sel('minQ','最低',tiers,w.minQ||1)+sel('maxQ','最高',tiers,w.maxQ||6)+'</div>'
}
function production(v,a){
 if(a.type==='v.extract'){
  check(materials.includes(a.key),'沒有此採集項目');
  if(v.econ.extract!==a.key){v.econ.extract=a.key;v.econ.effort=0}
  return '改採'+items[a.key].name
 }
 const w=v.shops[a.i];check(integer(a.i)&&w&&['high','minQ','maxQ'].includes(a.field)&&integer(a.n,a.field==='high'?0:1,a.field==='high'?1:6),'請檢查產線設定');
 w[a.field]=a.n;check((w.minQ||1)<=(w.maxQ||6),'最低階不可高於最高階');
 return '已套用到下一批原料'
}
globalThis.Industry={names,rates,valid,integer,empty,sum,base,stock,distribution,sync,add,put,count,take,move,hold,capacity,free,locked,materials,init,qualityText,effort,needFive,newSkill,honor,grades,buffer,output,labor,raw,planInput,tierSelect,production};
})();

