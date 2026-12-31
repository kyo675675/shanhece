'use strict';
// 房間只保存在主機記憶體，所有改動都交由同一套 Core.apply 驗證及提交。
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const {randomBytes} = require('node:crypto');
for(const m of ['data','village','trade','battle','core']) require('./'+m+'.js');

const allow = new Set([
  'arsenal.js','nation.js','council.js','fronts.js','league.js','stateview.js','industry.js','economy.js','voyages.js','commerce.js','commerce.css','sites.js','sites.css','dev.js','dev.css',
  ...fs.readdirSync(path.join(__dirname,'art')).filter(k=>/^r2-(?:war|ui)-[\w-]+\.webp$/.test(k)).map(k=>'art/'+k),
  'index.html','main.css','atlas.css','village.css','trade.css','battle.css',
  'catalog.js','people.js','estate.js','desk.js','data.js','village.js','trade.js','battle.js','core.js','network.js','ui.js','atlas.js',
  ...Array.from({length:16},(_,i)=>'art/asia-'+i+'.webp'),
  ...['battle','cover','ink','map','portraits','qingxi','trade','village'].map(k=>'art/'+k+'.webp')
]);
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.webp':'image/webp'};
const inside = ip => /^(127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
function hamachiAddresses(interfaces=os.networkInterfaces()){
  return Object.entries(interfaces).filter(([name])=>/hamachi/i.test(name))
    .flatMap(([,list])=>list.map(n=>n.address)).filter(ip=>/^(25\.|2620:9b:)/i.test(ip));
}
function peerAllowed(ip,local,vpn){
  if(inside(local))return inside(ip);
  return vpn.includes(local) && (local.startsWith('25.') ? ip.startsWith('25.') : ip.startsWith('2620:9b:'));
}
const literal=ip=>ip.includes(':')?'['+ip+']':ip;
const err = (status,message)=>{throw Object.assign(new Error(message),{status});};
function reject(condition,status,message){if(!condition)err(status,message);}
function checkInput(x,d=0) {
  reject(d<7,400,'指令層次過多');
  if(typeof x==='string')return reject(Battle.validFormation(x)||/^[\p{L}\p{N} ·・．_.-]{0,80}$/u.test(x)&&!['__proto__','constructor','prototype'].includes(x),400,'欄位不符');
  if(typeof x==='number')return reject(Number.isSafeInteger(x),400,'數值不符');
  if(x===null||typeof x==='boolean')return;
  const pairs=Object.entries(x);
  reject(pairs.length<=96,400,'欄位過多');
  for(const [k,v] of pairs){checkInput(k,d+1);checkInput(v,d+1);}
}

function createServer({clock=Date.now,timeout=15000,vpn=[]}={}) {
  const rooms=new Map();
  const windows=new Map();
  function handle(p,ip) {
    const now=clock();
    for(const [k,r] of rooms) if(now-r.last>7200000)rooms.delete(k);
    for(const [k,t] of windows) if(now-t.start>1000)windows.delete(k);
    if(!windows.has(ip))windows.set(ip,{start:now,n:0});
    reject(++windows.get(ip).n<=50,429,'請稍候再試');
    reject(p && typeof p.key==='string' && /^[0-9a-f]{64}$/.test(p.key),403,'缺少席位憑證');
    const {op,key}=p;
    let room=rooms.get(p.room);
    if(op==='create'){
      reject(ip.startsWith('127.'),403,'請在主機以 127.0.0.1 開房，其他電腦請輸入房號入席');
      room=[...rooms.values()].find(r=>r.members[0]?.key===key);
      if(!room){
        reject(rooms.size<16,429,'房間數已滿');
        reject(Number.isInteger(p.size)&&p.size>=2&&p.size<=5,400,'請選擇二至五人');
        let code;
        do {code=randomBytes(6).toString('hex').toUpperCase();} while(rooms.has(code));
        const g=Core.newGame({sites:Array.from({length:p.size},(_,i)=>i),mode:p.mode==='long'?'long':'short',seed:randomBytes(4).readUInt32LE(0)});
        room={code,g,members:[],last:now};
        rooms.set(code,room);
      }
    }
    reject(room,404,'房間不存在或已結束');
    const members=room.members;
    let s=members.find(m=>m.key===key);
    if(!s && ['create','join'].includes(op)){
      reject(members.length<room.g.players.length,409,'已滿席，請用原瀏覽器重新連線');
      s={id:members.length,key,seen:null,seq:0};
      members.push(s);
    }
    reject(s,403,'席位無效，請用原瀏覽器重連');
    room.last=now;
    if(op==='leave'){s.seen=null;s.closed=true;return {ok:true};}
    if(op==='join'||op==='create')s.closed=false;
    reject(!s.closed,403,'已離席，請先重返會盟');
    s.seen=now;
    const online=room.g.players.map((_,i)=>members[i]?.seen!=null && now-members[i].seen<=timeout);
    const reply={room:room.code,id:s.id,online,seq:s.seq};
    if(op==='act'){
      // 已結算的序號只能讀取最新狀態，不能再次產生副作用。
      reject(Number.isSafeInteger(p.seq)&&p.seq>0,400,'指令序號無效');
      if(p.seq===s.seq){
        reject(s.previous===JSON.stringify([p.rev,p.action]),409,'指令已更新，請再次確認');
        return {...reply,g:room.g,text:'已同步先前的指令'};
      }
      reject(p.seq===s.seq+1&&p.rev===room.g.revision,409,'盟村剛更新了進度，請再次確認指令');
      const a=p.action;
      reject(a&&typeof a.type==='string',400,'請提供指令');
      if(a.type==='manage'&&a.op==='mine'&&[1.5,2.5].includes(a.n))checkInput({...a,n:a.n*2});
      else checkInput(a);
      for(const [k,v] of Object.entries(a)) {
        if(k==='plan'&&['t.launch','t.savePlan'].includes(a.type)){
          reject(v&&typeof v==='object'&&Array.isArray(v.route)&&Array.isArray(v.load),400,'編制不符');
        }else if(k==='lines'&&['t.transfer','t.visit'].includes(a.type)){
          reject(Array.isArray(v)&&v.length<=32,400,'貨單不符')
        }else if(a.type==='manage'&&a.op==='config'&&k==='backup'){
          reject(Array.isArray(v)&&v.length===2&&v.every(x=>typeof x==='string'),400,'替補資料不符');
        }else if(a.type==='manage'&&a.op==='rule'&&['keep','target','weights'].includes(k)){
          reject(Array.isArray(v)&&v.length===3&&v.every(x=>Number.isSafeInteger(x)&&x>=0),400,'庫房配置不符');
        }else if(a.type==='manage'&&a.op==='save'&&k==='parts'){
          reject(Array.isArray(v)&&v.length>0&&v.length<=Object.keys(Estate.labels).length&&v.every(x=>typeof x==='string'&&Object.hasOwn(Estate.labels,x)),400,'產業配置不符');
        }else if(k==='orders'){
          reject(Array.isArray(v)&&v.length<=81&&v.every(order=>Number.isInteger(order?.round)&&typeof order.cmd==='string'&&Object.keys(order).length===2),400,'軍令格式無效');
        }else if(k==='kit'&&a.type==='march'){
        reject(v&&typeof v==='object'&&!Array.isArray(v)&&Object.entries(v).every(([kind,n])=>Object.hasOwn(Battle.machines,kind)&&Number.isSafeInteger(n)&&n>=0),400,'器械資料無效');
      }else if(k==='units'){
          reject(v && typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).every(unit=>Object.hasOwn(Core.units,unit)&&Number.isInteger(v[unit])),400,'兵力資料無效');
        }else reject(['number','boolean','string'].includes(typeof v),400,'參數不符');
      }
      if(['next','result','continue'].includes(a.type))reject(online.every(Boolean),409,'尚有盟村未連線，已暫停推進');
      let out;
      try{out=Core.apply(room.g,s.id,a);}
      catch(e){err(400,e instanceof TypeError?'指令內容有誤':e.message);}
      room.g=out.g;
      s.previous=JSON.stringify([p.rev,a]);
      reply.text=out.text;
      reply.seq=++s.seq;
    }else reject(['create','join','poll'].includes(op),400,'未知操作');
    if(op!=='poll'||p.rev!==room.g.revision)reply.g=room.g;
    return reply;
  }

  return http.createServer({requestTimeout:10000,headersTimeout:8000,maxHeaderSize:8192},async(req,res)=>{
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Cross-Origin-Resource-Policy','same-origin');
    const json=(status,x)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(x));};
    try{
      const ip=req.socket.remoteAddress?.replace(/^::ffff:/,'')||'';

      const host=req.headers.host||'';
      const local=req.socket.localAddress.replace(/^::ffff:/,'');
      reject(peerAllowed(ip,local,vpn),403,'限私人區網或 Hamachi');
      const allowedHosts=[literal(local),...(local==='127.0.0.1'?['localhost']:[])];
      reject(allowedHosts.some(v=>host===v+':'+req.socket.localPort || (req.socket.localPort===80 && host===v)),403,'請使用主機上的連線網址');
      if(req.method==='GET'||req.method==='HEAD'){
        const url=req.url.split('?')[0];
        const file=url==='/'?'index.html':url.slice(1);
        reject(url.startsWith('/')&&allow.has(file),404,'找不到資源');
        const data=await fs.promises.readFile(path.join(__dirname,file)).catch(()=>err(404,'找不到資源'));
        res.writeHead(200,{'Content-Type':mime[path.extname(file)],'Content-Length':data.length});
        res.end(req.method==='GET'?data:undefined);return;
      }
      reject(req.method==='POST'&&req.url==='/room',404,'未知路徑');
      reject(req.headers.origin==='http://'+host && req.headers['content-type']==='application/json',403,'請從遊戲內操作');
      const chunks=[];let n=0;
      for await(const chunk of req){
        n+=chunk.length;reject(n<=32768,413,'指令過長');chunks.push(chunk);
      }
      let p;
      try{p=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{err(400,'指令格式有誤');}
      reject(n<=12288||p?.op==='act'&&['t.launch','t.savePlan'].includes(p.action?.type),413,'指令過長');
      const reply=handle(p,ip);
      if(ip.startsWith('127.') && ['create','join'].includes(p.op))reply.vpn=vpn.map(literal);
      json(200,reply);
    }catch(e){if(!res.headersSent)json(e.status||500,{error:e.status?e.message:'本次操作未能完成'});}
  });
}
module.exports={createServer,hamachiAddresses,peerAllowed};
if(require.main===module){
  const lan=process.argv.includes('--lan');
  const port=37826;
  const vpn=lan?hamachiAddresses():[];
  const host=createServer({vpn});
  host.on('error',e=>{console.error('無法啟動房間。請檢查是否已開啟另一個主機程序。',e.code);process.exitCode=1;});
  host.listen(port,lan?'0.0.0.0':'127.0.0.1',()=>{
    if(process.platform==='win32' && process.argv.includes('--open')){
      require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:'+port+'/'],err=>{
        if(err)console.log('請手動開啟下方主機網址。');
      });
    }
    console.log('山河策 III · 區網會盟\n主機開房請開啟 http://127.0.0.1:'+port+'/');
    if(lan)for(const nic of Object.values(os.networkInterfaces()).flat()){
      if(nic.family==='IPv4'&&!nic.internal&&inside(nic.address))console.log('盟友網址 http://'+nic.address+':'+port+'/');
    }
    if(lan&&!vpn.length)console.log('未偵測到 Hamachi 網卡，請先連線並確認網卡名稱含 Hamachi，再重開主機。');
    for(const ip of [...vpn]){
      const announce=()=>console.log('Hamachi 盟友網址 http://'+literal(ip)+':'+port+'/');
      if(!ip.includes(':')){announce();continue;}
      // IPv6 僅監聽 Hamachi 位址，與 IPv4 共用同一份房間狀態。
      const listener=http.createServer({requestTimeout:10000,headersTimeout:8000,maxHeaderSize:8192},host.listeners('request')[0]);
      listener.on('error',e=>{
        vpn.splice(vpn.indexOf(ip),1);
        console.error('Hamachi IPv6 啟動失敗',e.code);
      });
      listener.listen({host:ip,port,ipv6Only:true},announce);
    }
    console.log('僅供信任的私人區網使用。所有人都能看到完整世界，請勿開放到網際網路。');
    console.log('進度在主機記憶體，關閉主機前請先於遊戲中匯出。按 Ctrl+C 關閉。');
  });
}

