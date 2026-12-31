'use strict';
// node tests/sites.cjs，使用正式世界核心及僅限本機的臨時區網房間。
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {once}=require('node:events');
const {createServer}=require('../server.cjs');
const game=(...sites)=>Core.newGame({sites,seed:872031});
const move=site=>({type:'relocate',site});
const act=(g,action,id=0)=>Core.apply(g,id,action).g;
function blocked(g,site,id=0){
  const before=JSON.stringify(g);
  assert.throws(()=>act(g,move(site),id));
  assert.equal(JSON.stringify(g),before);
}

// 同一座鄰城也必須能區分兩個村址，且每個點與城鎮都不重合。
assert.equal(Data.sites.length,18);
const points=Data.sites.map(([ref,anchor,lon,lat],i)=>{
  const p=Core.sitePoint(i),v=game(i).players[0];
  assert.deepEqual([p.ref,p.anchor,p.lon,p.lat],[ref,anchor,lon,lat]);
  assert.deepEqual([v.site,v.home],[i,anchor]);
  assert.ok(p.id&&Number.isFinite(p.x)&&Number.isFinite(p.y));
  assert.ok(p.x>0&&p.x<100&&p.y>0&&p.y<100);
  assert.ok(!Object.values(Data.towns).some(t=>t.x===p.x&&t.y===p.y));
  return p;
});
assert.equal(new Set(points.map(p=>p.id)).size,18);
assert.equal(new Set(points.map(p=>p.x+','+p.y)).size,18);
assert.equal(new Set(points.map(p=>p.anchor)).size,9);
// R2 的安邑相對平陽往西 0.3 度、往南 0.95 度。
assert.ok(Math.abs(points[0].x-(Data.towns.C01.x-.3))<.0001);
assert.ok(Math.abs(points[0].y-(Data.towns.C01.y+1.71))<.0001);
assert.throws(()=>game(0,0));
assert.throws(()=>game(0,9));
assert.throws(()=>game(18));
{
  let g=game(0,1);
  for(const bad of [-1,18,1.5,'2',null,1,10])blocked(g,bad);
  g=act(g,move(9)); // 安邑與河東均接平陽，自己可以改選。
  assert.deepEqual(g.players.map(v=>[v.site,v.home]),[[9,'C01'],[1,'C02']]);
  blocked(g,0,1);
  g=act(g,move(2));
  g=act(g,move(0),1); // 原交通點釋出。
  assert.deepEqual(g.players.map(v=>v.home),['C03','C01']);
  const lost=structuredClone(g);
  lost.towns.C05.owner=2;
  blocked(lost,4);
  blocked(lost,13);
  blocked(act(g,{type:'next',n:1}),4);
}
{
  // 舊 V3 的存檔用 site 索引及 home 城鎮代號，無須另存輿圖座標。
  let g=game(17);
  for(const a of [{type:'v.hire',n:2},{type:'v.build',key:'school'},{type:'next',n:5},{type:'next',n:5}])g=act(g,a);
  assert.equal(g.players[0].buildings.school,1);
  const old=JSON.parse(JSON.stringify({g,seat:0})).g;
  const v=old.players[0];
  for(const k of ['x','y','lon','lat','sitePoint','siteId'])delete v[k];
  assert.ok(Core.validate(old));
  assert.equal(Core.sitePoint(v.site).ref,'東平');
  const after=act(old,move(5)),p=after.players[0];
  assert.deepEqual([after.day,p.site,p.home],[old.day,5,'C06']);
  for(const k of ['name','pop','gold','stock','buildings','fields','troops','heroes','trade'])assert.deepEqual(p[k],v[k],k);
  assert.deepEqual(after.towns,old.towns);
  const loaded=JSON.parse(JSON.stringify(after));
  assert.ok(Core.validate(loaded));
  assert.equal(act(loaded,{type:'next',n:1}).players[0].site,5);
  loaded.players[0].home='C01';
  assert.throws(()=>Core.validate(loaded));
}
{
  const g=game(0);
  const away=act(g,{type:'march',target:'B2',hero:0,units:{inf:2}});
  blocked(away,2);
  blocked(act(g,{type:'spy',target:'N04',n:3}),2);
  const supply=act(game(0,1),{type:'aid',to:1,n:20,k:'wood'});
  blocked(supply,2,1);
  const recalled=act(away,{type:'recall'});
  assert.equal(act(recalled,move(2)).players[0].site,2);
  const order=Trade.openings(g,g.players[0]).find(d=>!d.error);
  assert.ok(order);
  blocked(act(g,{...order.p,type:'t.send'}),2);
  const caravan=act(g,{type:'t.pack',to:'C01'});
  blocked(caravan,2);
  const moored=act(caravan,{type:'next',n:1});
  assert.equal(moored.players[0].trade.teams[0].city,'C01');
  blocked(moored,2);
  const raid=game(0);
  raid.players[0].raid.arrival=raid.day+3;
  blocked(raid,2);
}

async function network(){
  const server=createServer();
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  try{
    const origin='http://127.0.0.1:'+server.address().port;
    let room;
    async function post(key,op,body={},status=200){
      const r=await fetch(origin+'/room',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({room,key,op,...body})});
      const data=await r.json();
      assert.equal(r.status,status,data.error);
      return data;
    }
    const [a,b]=[0,1].map(()=>randomBytes(32).toString('hex'));
    room=(await post(a,'create',{size:2})).room;
    const start=await post(b,'join');
    const first=await post(a,'act',{seq:1,rev:start.g.revision,action:move(2)});
    const second={seq:1,rev:start.g.revision,action:move(11)};
    await post(b,'act',second,409); // 同時下令，先同步世界。
    await post(b,'act',{...second,rev:first.g.revision},400); // 兩地接同一鄰城。
    const next=await post(b,'act',{seq:1,rev:first.g.revision,action:move(9)});
    assert.deepEqual(next.g.players.map(v=>[v.site,v.home]),[[2,'C03'],[9,'C01']]);
    await post(a,'leave');
    const resumed=await post(a,'join');
    assert.equal(resumed.id,0);
    assert.deepEqual(resumed.g,next.g);
  }finally{
    server.close();
    server.closeAllConnections();
  }
}
network().then(()=>console.log('十八村址、鄰城占用、跨城遷村、資產保留、在途限制、區網衝突及重連通過。'))
  .catch(e=>{console.error(e);process.exitCode=1});
