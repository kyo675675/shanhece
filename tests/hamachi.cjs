const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {hamachiAddresses,peerAllowed}=require('../server.cjs');
const vpn=hamachiAddresses({Hamachi:[{address:'25.1.2.3'},{address:'2620:9b::1'}],Ethernet:[{address:'25.2.3.4'}]});
assert.equal(vpn.length,2);
assert(peerAllowed('25.1.1.1',vpn[0],vpn));
assert(!peerAllowed('25.1.1.1','25.2.3.4',vpn));
assert(!peerAllowed('25.1.1.1','192.168.1.1',vpn));
assert(!peerAllowed('2620:9b::2','2620:9b::1',[]));
const source=fs.readFileSync(require.resolve('../network.js'),'utf8');
function client(url,ip){
 const location=new URL(url),ctx={location,URL,UI:{toast(){}},document:{getElementById:id=>({value:id==='net-code'?'abcdef012345':ip})}};
 location.assign=v=>ctx.next=v;
 vm.runInNewContext(source,ctx);
 return ctx;
}
for(const ip of [...vpn,'25.1.2.999','example.org','25.1.2.3@evil.org','127.0.0.1']){
 const c=client('https://example.github.io/game/',ip);
 assert.match(c.Net.lobby(),/Hamachi/);
 c.Net.connect();
 if(!vpn.includes(ip)){assert.equal(c.next,undefined);continue;}
 assert.equal(c.next,'http://'+(ip.includes(':')?'['+ip+']':ip)+':37826/#ABCDEF012345');
 const peer=client(c.next);
 assert(peer.Net.invited);
 assert.match(peer.Net.lobby(),/value="ABCDEF012345"/);
}
console.log('Hamachi IPv4/IPv6 入口、房號預填與來源限制通過');
