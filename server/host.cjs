'use strict';
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {randomUUID,createHash,timingSafeEqual}=require('node:crypto');
const {WebSocketServer,WebSocket}=require('ws');
const P=require('../network/protocol.js');
const {createWorldAdapter}=require('./world-adapter.cjs');
const {openAccounts}=require('./accounts.cjs');
const {createLobby}=require('./lobby.cjs');
const root=path.resolve(__dirname,'..'),runtime=path.join(__dirname,'runtime'),worldDirectory=path.join(__dirname,'data','worlds');
const configFile=path.join(__dirname,'config.local.json');
function fail(message){console.error(message);process.exit(1)}
let config;
try{config=JSON.parse(fs.readFileSync(configFile,'utf8'))}catch{fail('Configuration missing or invalid. Run First_Setup.bat.')}
if(!['127.0.0.1','0.0.0.0','::1','::'].includes(config.host)||!Number.isInteger(config.port)||config.port<1024||config.port>65535||
 !Number.isInteger(config.maxPlayers)||config.maxPlayers<1||config.maxPlayers>10000||
 typeof config.roomPassword!=='string'||config.roomPassword.length<8||config.roomPassword.length>128||config.roomPassword==='GENERATE_WITH_SETUP'||
 !Array.isArray(config.allowedOrigins)||config.allowedOrigins.some(x=>{try{const u=new URL(x);return u.origin!==x||!['https:','http:'].includes(u.protocol)}catch{return true}}))fail('Invalid configuration. Check config.local.json.');
fs.mkdirSync(runtime,{recursive:true});fs.mkdirSync(worldDirectory,{recursive:true});
const activeFile=path.join(runtime,'active.json'),stopFile=path.join(runtime,'stop.json');
const instanceId=randomUUID(),world=createWorldAdapter({worldDirectory});
const passwordHash=createHash('sha256').update(config.roomPassword).digest();
const clients=new Map();
const accounts=openAccounts(path.join(__dirname,'data','accounts.sqlite'));
const limit=Math.min(config.maxPlayers,P.currentGameMaxPlayers);
const lobby=createLobby(accounts,limit,id=>[...clients.values()].some(c=>c.account.id===id));
const registration=config.allowRegistration!==false;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.gif':'image/gif','.woff':'font/woff','.woff2':'font/woff2','.json':'application/json; charset=utf-8','.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg'};
function status(){return {stage:P.stage,protocol:P.protocol,release:P.release,gameSchema:P.gameSchema,mode:'sync',connected:clients.size,capacity:limit,capabilities:P.features}}
const reply=(res,code,body)=>{res.writeHead(code,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(body)};
function publicPath(requestUrl){
 let raw;
 try{raw=decodeURIComponent(new URL(requestUrl,'http://localhost').pathname)}catch{return null}
 if(raw==='/' )raw='/index.html';
 // Public files only; no server config, local saves, backups, source control or test files.
 if(!/^\/(?:index\.html|connect\.html|network\/(?:protocol|client)\.js|(?:assets|battle|styles|ui)\/[a-zA-Z0-9_./%\-\u0080-\uFFFF]+)$/.test(raw))return null;
 if(raw.split('/').some(part=>part==='..'||part.startsWith('.'))||raw.includes('\\'))return null;
 const full=path.resolve(root,'.'+raw);
 if(!full.startsWith(root+path.sep)||!mime[path.extname(full).toLowerCase()])return null;
 return full;
}
const server=http.createServer((req,res)=>{
 if(!['GET','HEAD'].includes(req.method))return reply(res,405,'Method not allowed');
 if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(req.method==='HEAD'?undefined:JSON.stringify(status()))}
 const full=publicPath(req.url);
 if(!full)return reply(res,404,'Not found');
 fs.stat(full,(error,stat)=>{
  if(error||!stat.isFile())return reply(res,404,'Not found');
  res.writeHead(200,{'Content-Type':mime[path.extname(full).toLowerCase()],'Content-Length':stat.size,'X-Content-Type-Options':'nosniff','Cache-Control':'no-cache','Referrer-Policy':'no-referrer'});
  if(req.method==='HEAD')return res.end();
  const stream=fs.createReadStream(full);stream.on('error',()=>res.destroy());stream.pipe(res);
 });
});
server.requestTimeout=15000;server.headersTimeout=10000;
const wss=new WebSocketServer({noServer:true,maxPayload:P.limits.bytes,perMessageDeflate:false});
function reject(socket,code,message){socket.end('HTTP/1.1 '+code+' '+message+'\r\nConnection: close\r\nContent-Length: 0\r\n\r\n')}
function validOrigin(req){
 const o=req.headers.origin;if(typeof o!=='string'||o==='null')return false;
 if(config.allowedOrigins.includes(o))return true;
 try{const u=new URL(o);return ['http:','https:'].includes(u.protocol)&&u.origin===o&&u.host===req.headers.host}catch{return false}
}
let stopping=false;
server.on('upgrade',(req,socket,head)=>{
 socket.on('error',()=>{});
 if(stopping)return reject(socket,503,'Unavailable');
 if(req.url!==P.route)return reject(socket,404,'Not Found');
 if(!validOrigin(req))return reject(socket,403,'Forbidden');
 if(wss.clients.size>=config.maxPlayers*4+8)return reject(socket,503,'Unavailable');
 wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req));
});
function send(ws,message){if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<65536)ws.send(JSON.stringify(message));else if(ws.readyState===WebSocket.OPEN)ws.close(1013,'Busy')}
function broadcastStatus(){for(const [ws,c] of clients)send(ws,{type:'status',...status(),lobby:lobby.view(c.account.id)})}
function closeWith(ws,code,message){send(ws,{type:'error',code,message});ws.close(1008,code)}
function plainObject(x){return x&&typeof x==='object'&&!Array.isArray(x)}
wss.on('connection',ws=>{
 ws.alive=true;
 const id=randomUUID();let authenticated=false,authenticating=false,windowStart=Date.now(),count=0;
 const authTimer=setTimeout(()=>closeWith(ws,'AUTH_TIMEOUT','Connection expired'),P.limits.authMs);
 ws.on('pong',()=>{ws.alive=true});
 ws.on('error',()=>{});
 ws.on('close',()=>{clearTimeout(authTimer);const c=clients.get(ws);if(clients.delete(ws)){if(!stopping){try{lobby.leave(c.account.id)}catch{console.error('Lobby disconnect persistence failed')}}broadcastStatus()}});
 ws.on('message',async(raw,isBinary)=>{
  if(stopping)return ws.close(1012,'Server stopping');
  if(isBinary)return closeWith(ws,'INVALID_MESSAGE','JSON required');
  const now=Date.now();if(now-windowStart>=1000){count=0;windowStart=now}
  if(++count>P.limits.messagesPerSecond)return closeWith(ws,'RATE_LIMIT','Too many messages');
  let msg;try{msg=JSON.parse(raw.toString('utf8'))}catch{return closeWith(ws,'INVALID_JSON','Invalid JSON')}
  if(!plainObject(msg)||typeof msg.type!=='string')return closeWith(ws,'INVALID_MESSAGE','Invalid message');
  if(!authenticated){
   if(msg.type!=='hello'||msg.protocol!==P.protocol||msg.release!==P.release)return closeWith(ws,'VERSION_MISMATCH','Version or protocol mismatch');
   if(authenticating)return closeWith(ws,'AUTH_PENDING','Authentication pending');
   if(clients.size>=limit)return closeWith(ws,'ROOM_FULL','Connection limit reached');
   authenticating=true;
   try{
    const account=await accounts.login(msg.account,msg.password,registration);
    if(stopping||ws.readyState!==WebSocket.OPEN)return;
    if([...clients.values()].some(c=>c.account.id===account.id))return closeWith(ws,'ALREADY_ONLINE','Account already online');
    if(clients.size>=limit)return closeWith(ws,'ROOM_FULL','Connection limit reached');
    const isHost=typeof msg.hostKey==='string'&&msg.hostKey.length<=128&&timingSafeEqual(passwordHash,createHash('sha256').update(msg.hostKey).digest());
    if(msg.hostKey&&!isHost)return closeWith(ws,'HOST_KEY_INVALID','Invalid host key');
    const snapshot=lobby.admit(account,isHost);
    authenticated=true;clearTimeout(authTimer);clients.set(ws,Object.freeze({id,account,connectedAt:now}));
    send(ws,{type:'welcome',connectionId:id,account,...status(),lobby:snapshot});broadcastStatus();
   }catch(e){if(ws.readyState===WebSocket.OPEN){if(!e.code)console.error('Account operation failed');closeWith(ws,e.code||'SERVER_ERROR','Unable to join');}}
   return;
  }
  const account=clients.get(ws)?.account;
  if(!account)return closeWith(ws,'NO_SEAT','No account');
  if(msg.type==='ping'){send(ws,{type:'pong'});return}
  if(msg.type==='status'){send(ws,{type:'status',...status(),lobby:lobby.view(account.id)});return}
  if(['lobby.ready','lobby.configure','lobby.remove','lobby.start','lobby.new'].includes(msg.type)){
   try{
    const snapshot=lobby.command(account.id,msg);
    if(msg.type==='lobby.remove'){
     for(const [peer,c] of clients)if(c.account.id===msg.accountId){clients.delete(peer);closeWith(peer,'REMOVED','Removed by host')}
    }
    send(ws,{type:'lobby.ack',action:msg.type,lobby:snapshot});broadcastStatus();
   }catch(e){send(ws,{type:'error',code:e.code||'SERVER_ERROR',message:'Lobby operation rejected'})}
   return;
  }
  if(msg.type==='command'){send(ws,{type:'error',code:'GAME_NOT_READY',message:'Game command adapter is reserved for M03-04'});return}
  closeWith(ws,'UNKNOWN_MESSAGE','Unsupported message');
 });
});
const heartbeat=setInterval(()=>{
 for(const ws of wss.clients){if(!ws.alive){ws.terminate();continue}ws.alive=false;ws.ping()}
},P.limits.heartbeatMs);
let monitor;
async function stop(){
 if(stopping)return;stopping=true;
 console.log('Stopping server...');clearInterval(heartbeat);clearInterval(monitor);
 for(const ws of wss.clients){send(ws,{type:'serverStopping'});ws.close(1001,'Server stopping')}
 await world.close();accounts.close();
 let httpClosed=false,wsClosed=false;const done=()=>{if(httpClosed&&wsClosed)finish()};
 server.close(()=>{httpClosed=true;done()});wss.close(()=>{wsClosed=true;done()});
 setTimeout(()=>{for(const ws of wss.clients)ws.terminate();server.closeAllConnections?.();finish()},3000).unref();
}
function finish(){
 try{const active=JSON.parse(fs.readFileSync(activeFile,'utf8'));if(active.instanceId===instanceId)fs.unlinkSync(activeFile)}catch{}
 process.exit(0);
}
server.on('error',e=>{console.error('Server cannot start:',e.message);process.exit(1)});
server.listen(config.port,config.host,()=>{
 try{fs.writeFileSync(activeFile,JSON.stringify({instanceId,pid:process.pid,port:config.port}),{mode:0o600});}catch(e){console.error(e.message);stop();return}
 monitor=setInterval(()=>{
  try{const request=JSON.parse(fs.readFileSync(stopFile,'utf8'));fs.unlinkSync(stopFile);if(request.instanceId===instanceId)stop()}catch(e){if(e.code!=='ENOENT')console.error('Stop control:',e.message)}
 },750);
 console.log('Shanhece '+P.release+' | capacity '+config.maxPlayers+' | '+config.host+':'+config.port);
 console.log('Join via your GitHub Pages website and Cloudflare HTTPS hostname.');
 console.log('GitHub origin(s): '+(config.allowedOrigins.join(', ')||'(not set)'));
 console.log('Cloudflare Tunnel target: http://127.0.0.1:'+config.port);
 console.log('M03-02: accounts and lobby enabled. Actual world generation and sync are M03-03.');
});
process.on('SIGINT',stop);process.on('SIGTERM',stop);
