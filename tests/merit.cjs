'use strict';
const assert=require('node:assert/strict');
for(const k of ['data','core','village','trade','battle'])require('../'+k+'.js');
let g=Core.newGame({seed:27013,sites:[0,1]});
const act=a=>{g=Core.apply(g,0,{type:'state',...a}).g};
g.players[0].gold=4000;act({op:'loan',n:3000});act({op:'convert',id:1,n:2500});
assert.equal(Core.donationRoom(g,g.players[0]),0);
assert.throws(()=>act({op:'convert',id:1,n:500}),/每季最多/);
act({op:'right',target:'C06',k:'buy',permanent:false});
const [v,w]=g.players;
assert.equal(v.merit,1);assert.equal(v.meritSpent+v.merit,5);
assert.equal(Core.donationRoom({day:31},v),5);
const city=g.towns.C06;
Fronts.sale(g,v,'C06','sword_t1',2);
Fronts.sale(g,w,'C06','sword_t1',2);
Fronts.purchase(g,city,'sword_t1',2);
assert.equal(v.merit,2);assert.equal(w.merit,1);
Fronts.purchase(g,city,'sword_t1',100);
Fronts.purchase(g,city,'sword_t1',100);
assert.equal(v.merit,3);assert.equal(w.merit,2);
assert.equal(Core.earn(g,v,'contract',499),0);
assert.equal(Core.earn(g,v,'contract',1),1);
assert.equal(Core.earn(g,v,'contract',15000),19);
assert.equal(Core.earn({day:31},v,'contract',500),1);
const jobs=new Map();
for(let day=1;day<=644;day+=7)for(const j of Core.offers({day},v)){
 assert.equal(j.merit,[0,1,2,4,8,12][j.star]);jobs.set(j.name,j.merit)
}
assert.equal(jobs.size,23);
console.log('軍功分攤、上限、跨季、權籍與全委託通過');
