/* Network lobby only; no GameState mutation or automatic world play. */
(function(global){
 'use strict';
 const P=global.SHNetProtocol;
 function legacyLanEndpoint(input){
  let raw=input.trim();if(!raw)throw Error('請輸入主機 IP 或網址');
  if(location.protocol==='file:')throw Error('請先開啟主機提供的 connect.html 或 GitHub Pages 網頁，本機檔案不能直接加入。');
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)){
   const ip=/^(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?$/.test(raw)||/^localhost(?::\d+)?$/i.test(raw)||/^\[[0-9a-f:]+\](?::\d+)?$/i.test(raw);
   raw=(ip?'http://':'https://')+raw;
   const address=new URL(raw);
   if(ip&&!address.port&&!/:\d+$/.test(input.trim()))address.port=String(P.defaultPort);
   raw=address.href;
  }
  const u=new URL(raw);
  if(!['http:','https:','ws:','wss:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||!['/','/ws'].includes(u.pathname))throw Error('請輸入單純的主機 IP、網域或 WebSocket 位址');
  if(location.protocol==='https:'&&['http:','ws:'].includes(u.protocol))throw Error('HTTPS 網頁須使用加密連線。區網 IP 請改從主機 HTTP 網頁加入，或使用 Cloudflare HTTPS 網址。');
  u.protocol=['https:','wss:'].includes(u.protocol)?'wss:':'ws:';u.pathname=P.route;
  return u.href;
 }

 function endpoint(input){
  let raw=input.trim();if(!raw)throw Error('請輸入主機 HTTPS 網址');
  if(location.protocol==='file:')throw Error('請使用 GitHub Pages 網頁登入。');
  if(!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw))raw='https://'+raw;
  const u=new URL(raw);
  // Preserve the original LAN transport path internally; the public UI uses HTTPS.
  if(!['http:','https:','ws:','wss:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||!['/','/ws'].includes(u.pathname))throw Error('請輸入主機網域網址');
  if(location.protocol==='https:'&&['http:','ws:'].includes(u.protocol))throw Error('請使用 Cloudflare HTTPS 網址。');
  u.protocol=['https:','wss:'].includes(u.protocol)?'wss:':'ws:';u.pathname=P.route;return u.href;
 }
 const errors={AUTH_FAILED:'密碼不正確',AUTH_TIMEOUT:'驗證逾時',AUTH_RATE:'登入過於頻繁，請稍後再試',REGISTRATION_CLOSED:'伺服器暫停新帳號建立',INVALID_ACCOUNT:'帳號需為 2～32 個文字、數字、底線或連字號，密碼需 8～128 個字元',ALREADY_ONLINE:'此帳號已在線',ROOM_FULL:'遊戲席位已滿',VERSION_MISMATCH:'連線版本不同',RATE_LIMIT:'操作過於頻繁',REMOVED:'已由房主移出',HOST_KEY_INVALID:'房主管理碼錯誤',HOST_ONLY:'僅房主可操作',HOST_NOT_READY:'請房主先登入並建立等候大廳',LOBBY_LOCKED:'此世界已鎖定',WORLD_STARTED:'遊戲已開始，僅原玩家可返回',INVALID_SETTINGS:'人數或回合時限不符規則',NOT_READY:'需達到設定人數、全員在線且準備完成',INVALID_SEAT:'無法移除此席位',GAME_NOT_READY:'此階段尚未接入遊戲世界'};
 class Connection extends EventTarget{
  constructor(){super();this.socket=null;this.phase='idle';this.info=null;this.timer=0}
  publish(phase,detail={}){this.phase=phase;this.dispatchEvent(new CustomEvent('change',{detail:{phase,...detail}}))}
  connect(address,account,password,hostKey=''){
   if(this.socket)throw Error('請先中斷目前連線');
   const url=endpoint(address);
   if(!account.trim()||password.length<8||password.length>128)throw Error('請輸入帳號及 8～128 字元密碼');
   const ws=new WebSocket(url);this.socket=ws;this.info=null;let lastError='';
   this.publish('connecting',{url});
   this.timer=setTimeout(()=>{if(this.socket===ws&&this.phase!=='connected'){lastError='連線逾時';ws.close();this.publish('error',{message:lastError})}},20000);
   ws.addEventListener('open',()=>{if(this.socket!==ws)return;ws.send(JSON.stringify({type:'hello',protocol:P.protocol,release:P.release,account,password,hostKey}));password=hostKey='';this.publish('authenticating')});
   ws.addEventListener('message',event=>{
    if(this.socket!==ws)return;
    let data;try{data=JSON.parse(event.data)}catch{return}
    if(!data||typeof data.type!=='string')return;
    if(data.type==='welcome'){clearTimeout(this.timer);this.info=data;this.publish('connected',{info:data,url});}
    else if((data.type==='status'||data.type==='lobby.ack')&&this.phase==='connected'){this.info={...this.info,...data};this.publish('connected',{info:this.info,url});}
    else if(data.type==='error'){
     const message=errors[data.code]||'主機拒絕此操作';
     if(this.phase==='connected')this.publish('connected',{info:this.info,message,url});
     else{lastError=message;this.publish('error',{message})}
    }else if(data.type==='serverStopping'){lastError='房主正在關閉伺服器';this.publish('error',{message:lastError});}
   });
   ws.addEventListener('error',()=>{if(this.socket!==ws)return;lastError=lastError||'無法連線，請確認主機、網域與允許來源';this.publish('error',{message:lastError})});
   ws.addEventListener('close',()=>{if(this.socket!==ws)return;clearTimeout(this.timer);this.socket=null;this.info=null;this.publish('idle',{message:lastError||'連線已中斷'})});
  }
  disconnect(){const ws=this.socket;clearTimeout(this.timer);this.socket=null;this.info=null;if(ws){try{ws.close(1000,'Client disconnect')}catch{}}this.publish('idle',{message:'已中斷連線'})}
  action(type,details={}){if(this.socket?.readyState===WebSocket.OPEN&&this.phase==='connected')this.socket.send(JSON.stringify({...details,type}))}
 }
 global.SHConnection=Connection;global.SHConnectionEndpoint=endpoint;global.SHLegacyLanEndpoint=legacyLanEndpoint;
})(window);
