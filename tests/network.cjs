'use strict';
const assert=require('node:assert/strict');
const {randomBytes}=require('node:crypto');
const {once}=require('node:events');
const {createServer}=require('../server.cjs');
const vm=require('node:vm');
const code=require('node:fs').readFileSync(require.resolve('../network.js'),'utf8');

// 每位玩家各有獨立的本機儲存，以實際客戶端處理發令、同步與重連。
function client(origin){
  const saved=new Map(),received=[],events=[],pending=[];
  const context={
    location:new URL(origin),crypto:require('node:crypto').webcrypto,AbortController,setTimeout,clearTimeout,
    setInterval:fn=>{context.pulse=fn;return 1;},clearInterval:()=>{},
    document:{getElementById:id=>({value:id==='net-size'?'2':'short'})},
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v),removeItem:k=>saved.delete(k)},
    UI:{receive:(g,id)=>received.push({g,id}),refresh:()=>{},toast:msg=>events.push(msg)},
    fetch:(url,opt)=>{
      const p=fetch(new URL(url,origin),{...opt,headers:{...opt.headers,Origin:origin}});
      pending.push(p);
      return p;
    }
  };
  vm.runInNewContext(code,context);
  return {net:context.Net,read:()=>received.at(-1),poll:()=>context.pulse(),events,leave:async()=>{
    context.Net.leave();await Promise.all(pending);
  }};
}

(async()=>{
 let now=30000;
 const server=createServer({clock:()=>now});
 server.listen(0,'127.0.0.1');
 await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 const newKey=()=>randomBytes(32).toString('hex');
 let room;
 async function post(payload,expected=200,site=origin){
   const r=await fetch(origin+'/room',{method:'POST',headers:{'Content-Type':'application/json','Origin':site},body:JSON.stringify({room,...payload})});
   const reply=await r.json();
   assert.equal(r.status,expected,reply.error);
   return reply;
 }
 try{
   const entry=await (await fetch(origin+'/')).text();
   const assets=Array.from(entry.matchAll(/(?:src|href)="([a-z]+\.(?:js|css))"/g),m=>m[1]);
   assert.ok(assets.includes('network.js')&&assets.includes('ui.js'));
   for(const url of assets.concat(['art/village.webp','art/battle.webp','art/trade.webp','art/cover.webp'])){
     const res=await fetch(origin+'/'+url);assert.equal(res.status,200,url);await res.arrayBuffer();
   }
   for(const url of ['/server.cjs','/tests/network.cjs','/room']){
     const res=await fetch(origin+url);assert.equal(res.status,404);await res.text();
   }
   const a=newKey(),b=newKey(),c=newKey();
   const first=await post({op:'create',size:2,key:a});
   room=first.room;
   assert.equal(first.g.players.length,2);
   assert.deepEqual(first.online,[true,false]);
   assert.equal(first.id,0);
   const vote={type:'next',n:1};
   await post({op:'act',key:a,seq:1,rev:0,action:vote},409);
   const second=await post({op:'join',key:b});
   assert.deepEqual(second.online,[true,true]);
   assert.equal(second.id,1);
   await post({op:'join',key:c},409);
   await post({op:'poll',key:c},403);
   await post({op:'poll',key:b},403,'http://example.invalid');
   await post({op:'poll',key:b,input:'x'.repeat(13000)},413);
   assert.equal((await post({op:'poll',key:a,rev:0})).g,undefined);
   const hire={op:'act',key:a,seq:1,rev:0,id:1,action:{type:'v.hire',n:1}};
   for(const kit of [{invalid:1},{ram:-1},{ram:1},[]])await post({...hire,action:{type:'march',hero:0,units:{inf:1},target:'B0',kit}},400);
   const after=await post(hire);
   assert.deepEqual(after.g.players.map(v=>v.pop),[20,19]);
   assert.equal((await post(hire)).g.revision,1);
   await post({...hire,action:{type:'v.hire',n:2}},409);
   await post({op:'act',key:b,seq:1,rev:0,action:vote},409);
   await post({op:'act',key:b,seq:1,rev:1,action:{type:'v.hire',n:50}},400);
   const ready=await post({op:'act',key:a,seq:2,rev:1,action:{type:'next',n:3}});
   assert.equal(ready.g.day,1);
   await post({op:'leave',key:a});
   await post({op:'poll',key:a},403);
   await post({op:'act',key:b,seq:1,rev:2,action:vote},409);
   assert.equal((await post({op:'join',key:a})).id,0);
   now+=16000;
   await post({op:'act',key:b,seq:1,rev:2,action:vote},409);
   const reconnected=await post({op:'poll',key:a});
   assert.equal(reconnected.seq,2);
   const next=await post({op:'act',key:b,seq:1,rev:2,action:vote});
   assert.equal(next.g.day,2);
   assert.equal(next.g.revision,3);
   assert.equal(JSON.stringify(next.g).includes(a),false);
   const key=newKey();
   const more=await post({op:'create',size:5,key,mode:'long'});
   room=more.room;
   assert.equal(more.g.players.length,5);
   assert.equal(more.g.mode,'long');
   const keys=[key,...Array.from({length:4},newKey)];
   for(let i=1;i<5;i++)assert.equal((await post({op:'join',key:keys[i]})).id,i);
   let result;
   for(let i=0;i<5;i++)result=await post({op:'act',key:keys[i],rev:i,seq:1,action:vote});
   assert.equal(result.g.day,2);
   assert.deepEqual(result.online,Array(5).fill(true));
   const vault=result.g.state.nations[1].gold;
   for(let i=0;i<5;i++){
    const sign={op:'act',key:keys[i],rev:5+i,seq:2,action:{type:'state',op:'sign',target:'C01',k:'rice',n:10}};
    result=await post(sign);assert.equal(result.g.state.contracts.length,i+1);
    assert.equal((await post(sign)).g.state.nations[1].gold,vault-30*(i+1));
    await post({...sign,action:{...sign.action,n:20}},409);
   }
   assert.equal(result.g.state.nations[1].gold,vault-150);
   await post({op:'act',key:keys[0],rev:10,seq:3,action:{type:'state',op:'merit'}},400);
   console.log('區網五席軍需專款、封包重送及禁止測試加值通過');
   now+=7201000;
   await post({op:'poll',key},404);
   const host=client(origin),peer=client(origin);
   assert.equal(host.net.active,false);
   assert.match(host.net.lobby(),/建立房間/);
   await host.net.open();
   assert.equal(host.net.active,true);
   const code=host.net.status().match(/[0-9A-F]{12}/)[0];
   await peer.net.join(code);
   await host.poll();
   assert.match(host.net.status(),/全員在線/);
   await host.net.send({type:'league',op:'ask',k:'wood',n:10});
   await peer.poll();
   assert.equal(peer.read().g.league.calls[0].by,0);
   await peer.net.send({type:'league',op:'plan',target:'N04',from:'C06',role:'主攻',day:15});
   await host.poll();
   assert.equal(host.read().g.league.plans[0].by,1);
   await host.net.send({type:'manage',op:'mine',n:2.5,by:true});
   assert.equal(host.read().g.players[0].admin.ratio,2.5);
   await host.net.send({type:'manage',op:'config',n:0,reserve:1000,backup:['stone','wood']});
   await host.net.send({type:'manage',op:'rule',k:'iron',q:4,tol:1,weights:[60,20,20],target:[0,0,10],keep:[5,0,0]});
   await host.net.send({type:'manage',op:'save',title:'秋收',parts:['field','store'],settings:true});
   await peer.poll();
   const admin=peer.read().g.players[0].admin;
   assert.deepEqual(admin.backup,['stone','wood']);
   assert.deepEqual(admin.presets[0].settings.rules[0].weights,[60,20,20]);
   await host.net.send({type:'v.hire',n:4});
   await host.net.send({type:'recruit',k:'inf',n:4});
   await host.net.send({type:'march',target:'B0',units:{inf:6},hero:0,kit:{ladder:0,ram:0,tower:0,catapult:0,ballista:0,trebuchet:0,engineer:0}});
   assert.equal(host.read().g.players[0].march.count,6);
   await host.net.send(vote);
   await peer.poll();
   await peer.net.send(vote);
   await host.poll();
   const battle=host.read().g.battles[0];
   assert.equal(battle.actor,0);
   await peer.leave();
   await host.poll();
   await host.net.send({type:'result',battle:battle.id,orders:[{round:0,cmd:'set.line.0.440'+'.0000000'.repeat(12)}]});
   assert.equal(host.read().g.battles.length,1);
   await peer.net.join(code);
   await host.poll();
   await peer.poll();
   assert.equal(peer.read().g.day,2);
   assert.equal(peer.read().g.battles.length,0);
   assert.equal(peer.read().g.players[0].replays.length,1);
   await peer.leave();
   await host.poll();
   assert.match(host.net.status(),/等候/);
   assert.match(peer.net.lobby(),/重返房間/);
   await peer.net.join(code);
   assert.equal(peer.read().id,1);
   assert.deepEqual(peer.read().g,host.read().g);
   await peer.leave();await host.leave();
   console.log('區網會盟測試通過。僅使用 127.0.0.1，已驗證 2 與 5 人入席、指令歸屬、進度衝突、重送去重、斷線暫停與重連、回合表決、來源及資源限制。兩個獨立客戶端同步出征，盟村重連後完成戰鬥結算，世界進度一致。');
 }finally{ server.close();server.closeAllConnections(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
