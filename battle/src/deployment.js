/* DEV-02: independent side plans, square formations, deterministic presets. */
(function(root){
'use strict';
const catalog=root.BATData||(typeof require==='function'?require('./catalog.js'):null);
const W=20,H=12,Z=6,EPS=1e-8,roles=['shield_infantry','spearman','militia','cavalry','archer','gunner','artillery'];
const stable=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0;
const people=g=>g.count*(catalog.units.find(u=>u.id===g.unit)?.manpower||1);
const bounds=(g,side)=>g.x-g.size/2>=(side==='right'?W-Z:0)-EPS&&g.x+g.size/2<=(side==='left'?Z:W)+EPS&&g.y-g.size/2>=-EPS&&g.y+g.size/2<=H+EPS;
const overlap=(a,b)=>Math.abs(a.x-b.x)<(a.size+b.size)/2-EPS&&Math.abs(a.y-b.y)<(a.size+b.size)/2-EPS;
// Swept point versus expanded square, excluding contact at edges.
function crosses(a,q,b){
 const r=(a.size+b.size)/2-EPS;
 let lo=0,hi=1;
 for(const k of ['x','y']){
  const d=q[k]-a[k],v=a[k]-b[k];
  if(Math.abs(d)<EPS){if(Math.abs(v)>=r)return false;continue}
  const t1=(-r-v)/d,t2=(r-v)/d;
  lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));
  if(lo>=hi)return false;
 }
 return lo<hi;
}
const norm=p=>({x:p.x/W,y:p.y/H});
function planSide(side,data,previous=[],ambush=false,snapshot=null){
 const groups=data.armies.flatMap(a=>a.groups.map(g=>({...g,armyId:a.id,people:people(g)}))).sort(stable);
 const mode=data.deploymentMode||(groups.some(g=>g.position!==null)?'manual':'auto');
 if(!['auto','manual','last'].includes(mode))return {ok:false,errors:['未知部署方式']};
 if(!groups.length||groups.length>512)return {ok:false,errors:['兵團數超出測試範圍']};
 const cols=Math.max(3,Math.ceil(Math.sqrt(groups.length*Z/H))),rows=Math.max(4,Math.ceil(groups.length/cols));
 const cell=Math.min(Z/cols,H/rows),max=Math.max(...groups.map(g=>g.people));
 // Provisional footprint scales with sqrt(population), uniformly within a side.
 const scale=Math.min(.12,cell*.82/Math.sqrt(max));
 const placed=[],waiting=[],errors=[];
 const prev=new Map((Array.isArray(previous)?previous:[]).filter(p=>p&&typeof p.id==='string').map(p=>[p.id,p]));
 const valid=p=>bounds(p,side)&&!placed.some(q=>overlap(p,q))&&(!snapshot||(!root.BATScenario||root.BATScenario.footprint(snapshot,p)>0&&!root.BATScenario.blocked(p,p,root.BATScenario.forts(snapshot))));
 for(const g of groups){
  const old=mode==='last'?prev.get(g.id):null;
  const same=old&&old.unit===g.unit&&old.tier===g.tier&&old.armyId===g.armyId;
  const position=mode==='manual'?g.position:same?old.position:null;
  const tactic=same&&['advance','hold','counter','ranged'].includes(old.tactic)?old.tactic:g.tactic;
  const p={id:g.id,armyId:g.armyId,unit:g.unit,tier:g.tier,people:g.people,tactic,size:Math.max(cell*.12,Math.sqrt(g.people)*scale)};
  if(position&&Number.isFinite(position.x)&&Number.isFinite(position.y)){
   const q={...p,x:position.x*W,y:position.y*H};
   if(valid(q)){placed.push({...q,position:{...position}});continue}
   if(mode==='manual'){errors.push(g.id+'：超出己方部署區或與其他方陣重疊');continue}
  }
  waiting.push(p);
 }
 if(errors.length)return {ok:false,errors};
 // Candidate slots: front infantry, flanks cavalry, centre ranged, rear artillery.
 const candidates=[];
 for(let x=0;x<cols;x++)for(let y=0;y<rows;y++)candidates.push({x:side==='left'?(x+.5)*Z/cols:W-(x+.5)*Z/cols,y:(y+.5)*H/rows});
 for(let x=.25;x<Z;x+=.5)for(let y=.25;y<H;y+=.5)candidates.push({x:side==='left'?x:W-x,y});
 const score=(g,p)=>{
  const depth=(side==='left'?p.x:W-p.x)/Z,mid=Math.abs(p.y/H-.5);
  if(ambush)return -mid*8-depth;
  if(g.unit==='artillery')return depth*3+mid;
  if(g.unit==='cavalry')return -mid*5-depth;
  if(['archer','gunner'].includes(g.unit))return Math.abs(depth-.5)*3+mid;
  return -depth*3+mid;
 };
 waiting.sort((a,b)=>roles.indexOf(a.unit)-roles.indexOf(b.unit)||stable(a,b));
 for(const g of waiting){
  const p=candidates.slice().sort((a,b)=>score(g,a)-score(g,b)||a.y-b.y||a.x-b.x).find(p=>valid({...g,...p}));
  if(!p)return {ok:false,errors:[g.id+'：部署空間不足，請調整手動位置或改用自動部署']};
  placed.push({...g,...p});
 }
 return {ok:true,groups:placed.sort(stable).map(p=>({...p,position:p.position??norm(p)})),mode};
}
function plan(snapshot){
 const plans={};
 for(const side of ['left','right']){
  const data=snapshot.sides[side];
  // Only the side's own data is read. Opponent deployments cannot influence auto placement.
  if(side!==snapshot.attacker&&['siege','defense'].includes(snapshot.type)&&snapshot.forts.some(f=>f.hp>0)&&!data.armies.some(a=>a.groups.length)){plans[side]=[];continue;}
  const p=planSide(side,data,data.previousDeployment,snapshot.type==='ambush'&&side===snapshot.attacker,snapshot);
  if(!p.ok)return {ok:false,errors:p.errors.map(e=>side+'：'+e)};
  plans[side]=p.groups;
  
 }
 return {ok:true,width:W,height:H,zone:Z,sides:plans};
}
function saved(groups){return groups.map(({id,armyId,unit,tier,tactic,position})=>({id,armyId,unit,tier,tactic,position:{...position}}))}
const api={W,H,Z,bounds,overlap,crosses,planSide,plan,saved};root.BATDeployment=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
