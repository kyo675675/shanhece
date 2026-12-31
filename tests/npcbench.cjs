for(const k of ['data','village','trade','battle','core','dev'])require('../'+k+'.js');
for(const n of [1,5]){
 let g=Core.newGame({mode:'long',sites:[0,1,2,3,4].slice(0,n),seed:27013}),times=[];
 for(let j=0;j<120;j++){
 let t=performance.now();
 for(let i=0;i<n;i++)g=Core.apply(g,i,{type:'next',n:1}).g;
 while(g.battles.length){const b=g.battles[0];g=Core.apply(g,b.actor,{type:'result',battle:b.id,orders:[]}).g}
 times.push(performance.now()-t);
 }
 times.sort((a,b)=>a-b); console.log({n,p50:times[59],p95:times[113],bytes:JSON.stringify(g).length,visitors:g.players.map(v=>Object.keys(v.econ.visits).length),pop:Nation.cities(g).reduce((a,t)=>a+t.district.pop,0)});
}
