/* Terrain, square collision and bounded deterministic route search. */
(function(root){'use strict';
const D=root.BATDeployment||(typeof require==='function'?require('./deployment.js'):null);
const factors={plain:1,road:1,bridge:1,forest:.65,mountain:.45,river:0};
const inside=(p,t)=>p.x>=t.x&&p.x<=t.x+t.width&&p.y>=t.y&&p.y<=t.y+t.height;
function terrain(s,p){const ts=(s.terrain||[]).filter(t=>inside(p,t));if(ts.some(t=>t.kind==='bridge'))return 1;return Math.min(1,...ts.map(t=>factors[t.kind]??1));}
function footprint(s,p){const r=p.size/2*.99;return Math.min(...[[-r,-r],[-r,r],[r,-r],[r,r],[0,0]].map(([x,y])=>terrain(s,{x:p.x+x,y:p.y+y})));}
function forts(s){
 const side=s.attacker==='left'?'right':'left';
 const result=s.forts.map((f,i)=>({...f,side,initialHp:f.hp,x:f.x??(side==='right'?13:7),y:f.y??((i+.5)*D.H/s.forts.length),size:f.size??Math.min(2,D.H/s.forts.length),range:f.range??6,attack:f.attack??25}));
 const boundary=result.filter(f=>['wall','gate'].includes(f.kind)).sort((a,b)=>a.y-b.y||a.id.localeCompare(b.id));
 for(let i=0;i<boundary.length;i++){const f=boundary[i],lo=i?(boundary[i-1].y+f.y)/2:0,hi=i<boundary.length-1?(boundary[i+1].y+f.y)/2:D.H;f.width=f.width??.65;f.height=f.height??hi-lo;f.collisionY=(lo+hi)/2;}
 return result;
}
function crossFort(a,q,f){const hx=(a.size+(f.width??f.size))/2-1e-8,hy=(a.size+(f.height??f.size))/2-1e-8;let lo=0,hi=1;
 for(const [k,r,c] of [['x',hx,f.x],['y',hy,f.collisionY??f.y]]){const d=q[k]-a[k],v=a[k]-c;if(Math.abs(d)<1e-8){if(Math.abs(v)>=r)return false;continue;}const t1=(-r-v)/d,t2=(r-v)/d;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));if(lo>=hi)return false;}return lo<hi;}
function blocked(a,q,fs){return fs.some(f=>f.hp>0&&crossFort(a,q,f));}
function fortEligible(g,f){return f.hp>0&&g.side!==f.side&&([2,4,5].includes(g.k)||f.kind==='tower'||f.hp/f.maxHp<.3);}
function stopReason(a,s){if(['siege','defense'].includes(s.type)&&a.side!==s.attacker&&a.villageDefense!==false)return null;if(!a.offline||!a.stopLoss)return null;const t=a.stopLoss;const base=a.departureAssets;const start=base?.people>0?base.people:a.initialPeople;const lost=start-a.groups.reduce((n,g)=>n+g.people,0);if(Number.isFinite(t.lossFraction)&&lost/Math.max(1,start)>=t.lossFraction)return 'personnel-loss';if(Number.isFinite(t.minFood)&&(a.inventory.rice||0)<=t.minFood)return 'food';if(Number.isFinite(t.minGunpowder)&&(a.inventory.gunpowder||0)<=t.minGunpowder)return 'ammunition';if(Number.isFinite(t.minMorale)&&a.morale<=t.minMorale)return 'morale';if(Number.isFinite(t.minCash)&&a.cash<=t.minCash)return 'cash';if(Number.isFinite(t.maxLossFraction)){if(!(base?.assetValue>0)||!base.prices)return 'valuation-unavailable';let value=a.cash;for(const [k,n] of Object.entries(a.inventory)){if(n>0){if(!Number.isFinite(base.prices[k])||base.prices[k]<0)return 'valuation-unavailable';value+=n*base.prices[k];}}if(!Number.isFinite(value))return 'valuation-unavailable';if((base.assetValue-value)/base.assetValue>=t.maxLossFraction)return 'commercial-loss';}return null;}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function move(g,goal,budget,fs,groups,s,arrived){
 if(!goal||budget<=0)return false;
 const blocks=groups.filter(b=>b!==g&&b.people>0&&!b.escaped&&!b.pending);
 const safe=(a,q)=>D.bounds(q,null)&&footprint(s,q)>0&&footprint(s,{...q,x:(a.x+q.x)/2,y:(a.y+q.y)/2})>0&&!blocked(a,q,fs)&&!blocks.some(b=>D.crosses(a,q,b));
 const r=g.size/2,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 const point=(a,x,y)=>({...g,x:clamp(a.x+x,r,D.W-r),y:clamp(a.y+y,r,D.H-r)});
 const dirs=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
 const step=.25;
 // Direct movement first. Search only when blocked; bounded graph, no recursive search.
 function waypoint(){
  const dx=goal.x-g.x,dy=goal.y-g.y,l=Math.hypot(dx,dy);
  if(l>1e-8){const q=point(g,dx/l*Math.min(step,l),dy/l*Math.min(step,l));if(safe(g,q))return q;}
  // Avoid an exhaustive search through a continuous, unbroken wall.
  const barriers=fs.filter(f=>f.hp>0&&['wall','gate'].includes(f.kind));
  const solid=barriers.length&&barriers.every(f=>f.x===barriers[0].x)&&barriers.reduce((n,f)=>n+f.height,0)>=D.H-1e-8;
  if(solid&&(g.x-barriers[0].x)*(goal.x-barriers[0].x)<0&&Math.abs(g.x-barriers[0].x)<=(g.size+barriers[0].width)/2+step)return null;
  const queue=[{p:{...g},first:null,cost:0}],seen=new Set(),key=p=>Math.round(p.x/step)+':'+Math.round(p.y/step);
  const h=p=>dist(p,goal);seen.add(key(g));let best=queue[0],tries=0;
  while(queue.length&&tries++<1400){queue.sort((a,b)=>a.cost+h(a.p)-b.cost-h(b.p)||a.p.x-b.p.x||a.p.y-b.p.y);const n=queue.shift();
   if(h(n.p)<h(best.p))best=n;if(n.first&&(arrived(n.p)||h(n.p)<step*1.5))return n.first;
   for(const [x,y] of dirs){const q=point(n.p,x*step,y*step),k=key(q);if(seen.has(k)||!safe(n.p,q))continue;seen.add(k);queue.push({p:q,first:n.first||q,cost:n.cost+dist(n.p,q)/footprint(s,q)});}
  }
  return best.first;
 }
 let moved=false,limit=0;
 while(budget>1e-6&&!arrived(g)&&limit++<40){const q=waypoint();if(!q)break;const d=dist(g,q),factor=footprint(s,g)||1;if(d<1e-8)break;const ratio=Math.min(1,budget*factor/d),p=point(g,(q.x-g.x)*ratio,(q.y-g.y)*ratio);if(!safe(g,p))break;g.x=p.x;g.y=p.y;budget-=d*ratio/factor;moved=true;}
 return moved;
}
function withdraw(g,fs,groups,s){const edge=g.side==='left'?g.size/2:D.W-g.size/2;const done=p=>Math.abs(p.x-edge)<1e-5;move(g,{x:edge,y:g.y},1,fs,groups,s,done);if(done(g))g.escaped=true;}
const api={terrain,footprint,forts,blocked,fortEligible,stopReason,move,withdraw,factors};root.BATScenario=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
