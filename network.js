(() => {
'use strict';
const available=typeof location!=='undefined'&&['http:','https:'].includes(location.protocol);
const prefix='shanhe3-room-', $=id=>document.getElementById(id);
let session=null,connecting=false;
const valid=code=>/^[0-9A-F]{12}$/.test(code||'');
function stored(k){try{return localStorage.getItem(prefix+k);} catch{return null;}}
function save(k,v){try{localStorage.setItem(prefix+k,v);return true;}catch{return false;}}
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
function status(){
  if(!session)return '尚未會盟';
  const {room,online,lost}=session;
  const seats=online.map((ok,i)=>ok?'':i+1).filter(Boolean);
  return '房號 '+room+' · '+(lost?'主機斷線，重連中':seats.length?'等候第 '+seats.join('、')+' 席連線':'全員在線');
}
const gateway=available && location.protocol==='https:';
const inviteCode=available && !gateway ? (location.hash||'').slice(1).toUpperCase() : '';
function connect(){
  const raw=$('net-address').value.trim();
  const code=$('net-code').value.trim().toUpperCase();
  try{
    const ip=raw.includes(':')&&!raw.startsWith('[')?'['+raw+']':raw;
    if(!/^(?:25(?:\.(?:0|[1-9]\d{0,2})){3}|\[2620:9b:[\da-f:]+\])$/i.test(ip))throw Error();
    const url=new URL('http://'+ip+':37826/');
    if(!valid(code))return UI.toast('請輸入十二碼房號');
    url.hash=code;
    location.assign(url.href);
  }catch{UI.toast('請填寫房主的 Hamachi IPv4 或 IPv6 位址，不含通訊埠');}
}
function invitations(){
  if(!session?.vpn)return '';
  if(!session.vpn.length)return '<p>未偵測到 Hamachi。請查看主機視窗。</p>';
  return session.vpn.map((ip,i)=>`<p>Hamachi · ${ip}</p>
    <div class="row"><input readonly aria-label="邀請連結" id="invite-${i}" onclick="this.select()" value="http://${ip}:37826/#${session.room}">
    <button onclick="Net.copyInvite(${i})">複製邀請連結</button></div>`).join('');
}
async function copyInvite(i){
  const el=$('invite-'+i);
  el.select();
  try{await navigator.clipboard.writeText(el.value);UI.toast('已複製邀請連結');}
  catch{UI.toast('請按 Ctrl+C 複製邀請連結');}
}
function lobby(){
  if(gateway)return `<section class="box"><h3>透過 Hamachi 加入</h3>
    <p>請先加入房主的 Hamachi 網路。確認位址後，會前往房主電腦上的遊戲頁面。</p>
    <input id="net-address" aria-label="房主 Hamachi IP" placeholder="房主 Hamachi IPv4 或 IPv6" style="width:100%">
    <div class="row"><input id="net-code" aria-label="房號" maxlength="12" placeholder="十二碼房號" style="max-width:60%;text-transform:uppercase" onkeydown="if(event.key==='Enter')Net.connect()">
    <button onclick="Net.connect()">前往房間</button></div></section>
    <p>房主請先執行「區網開房.cmd」，再從本機 127.0.0.1 網址開房。好友只需要 Hamachi 和瀏覽器。</p>`;
  if(!available)return '<p>請由主機執行「區網開房.cmd」，依視窗中的網址連線。</p>';
  const last=stored('last');
  const host=['127.0.0.1','localhost'].includes(location.hostname);
  const make=host?`<section class="box"><h3>建立房間</h3>
    <div class="row"><div><select aria-label="玩家人數" id="net-size">${[2,3,4,5].map(n=>'<option value="'+n+'">'+n+' 人</option>').join('')}</select>
    <select aria-label="戰役" id="net-mode"><option value="short">短戰役</option><option value="long">統一天下</option></select></div>
    <button onclick="Net.open()">開房</button></div>
    <p>開房後，從「盟村」查看房號，連同命令視窗中的盟友網址交給同伴。各村按入席順序分配，可從「輿圖」的「村址」另選新址。</p></section>`:'';
  return make+`<section class="box"><h3>加入會盟</h3><div class="row">
    <input id="net-code" aria-label="房號" value="${valid(inviteCode)?inviteCode:''}" style="max-width:60%;text-transform:uppercase" placeholder="十二碼房號" maxlength="12" autocomplete="off" onkeydown="if(event.key==='Enter')Net.join()">
    <button onclick="Net.join()">入席</button></div>
    ${valid(last)&&stored(last)?`<button class="ghost" onclick="Net.join('${last}')">重返房間 ${last}</button>`:''}
    <p>席位保留在原瀏覽器。全員連線後才能推進，斷線請用相同網址及瀏覽器重返。</p></section>
    <p>限可信任的私人區網。房內共享世界資料。進度暫存在主機記憶體，結束前請匯出副本。</p>`;
}
async function request(body,closing=false){
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),6000);
  try{
    const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body),cache:'no-store',keepalive:closing,signal:abort.signal});
    const data=await res.json();
    if(!res.ok)throw Object.assign(new Error(data.error||'會盟操作失敗'),{status:res.status});
    return data;
  }finally{clearTimeout(timer);}
}
function sync(g,id){UI.receive(g,id);}
function accept(s,r){
  if(s!==session || (r.g && r.g.revision<s.rev) || r.seq<s.seq)return;
  const old=status();
  s.online=r.online;s.lost=false;s.seq=r.seq;
  if(r.g&&r.g.revision>s.rev){
    s.rev=r.g.revision;
    if(s.pending && r.g.battles[0]?.id!==s.pending.battle)s.pending=null;
    sync(r.g,r.id);
  }else if(!s.pending&&old!==status())UI.refresh();
  if(old!==status()&&s.rev>=0)UI.toast(status());
  if(r.text)UI.toast(r.text);
}
async function enter(create,code){
  if(session||connecting)return;
  if(!create&&!valid(code)){UI.toast('請輸入十二碼房號');return;}
  connecting=true;
  try{
    const key=create?(stored('pending')||secret()):(stored(code)||secret());
    const remembered=save(create?'pending':code,key);
    const reply=await request(create?{op:'create',size:+$('net-size').value,mode:$('net-mode').value,key}:{op:'join',room:code,key});
    const s={room:reply.room,key,id:reply.id,seq:0,rev:-1,online:reply.online,sending:false,polling:false,lost:false};
    save(s.room,key);save('last',s.room);
    if(create)try{localStorage.removeItem(prefix+'pending');}catch{}
    s.vpn=reply.vpn;
    session=s;
    s.timer=setInterval(()=>poll(s),1500);
    accept(s,reply);
    UI.toast(remembered?status():'瀏覽器無法儲存席位，請保留這個分頁');
  }catch(e){UI.toast(e.status?e.message:'無法連線，請確認主機仍在執行');}
  finally{connecting=false;}
}
function offline(s,e){
  if(s!==session||s.lost)return;
  s.lost=true;
  UI.toast(e.status?e.message:'連線中斷，正在自動重連');
}
async function poll(s){
  if(s!==session||s.sending||s.polling)return;
  s.polling=true;
  try{
    const r=await request({op:'poll',key:s.key,room:s.room,rev:s.rev});
    if(!s.sending){
      accept(s,r);
      if(s===session && s.pending && s.online.every(Boolean) && !s.lost)await send(s.pending);
    }
  }catch(e){offline(s,e);}
  finally{s.polling=false;}
}
async function send(action){
  const s=session;
  if(!s)return;
  // 戰鬥動畫結束後若連線中斷，保存本戰軍令。再度全員到齊才交給主機判定。
  if(action.type==='result'&&(s.lost||!s.online.every(Boolean))){
    s.pending=action;
    return UI.toast('軍令已暫存，盟村重連後自動提交戰果');
  }
  if(s.sending||s.lost)return UI.toast(s.lost?'連線中斷，正在重試':'上一筆指令處理中');
  s.sending=true;
  try{
    const r=await request({op:'act',room:s.room,key:s.key,rev:s.rev,seq:s.seq+1,action});
    Commerce.done(action,r.g);accept(s,r);
  }catch(e){
    if(s!==session)return;
    if(action.type==='result'&&(!e.status||e.status===409))s.pending=action;
    else if(action.type==='result')s.pending=null;
    if(e.status)UI.toast(e.message);
    else offline(s,e);
    s.sending=false;
    await poll(s);
    if(s===session&&action.type==='result'&&!s.pending)UI.refresh();
  }finally{s.sending=false;}
}
function leave(){
  const s=session;
  if(!s)return;
  session=null;
  clearInterval(s.timer);
  request({op:'leave',key:s.key,room:s.room},true).catch(()=>{});
}
globalThis.Net={available,invited:valid(inviteCode),invitations,copyInvite,connect,get active(){return !!session;},lobby,status,send,sync,leave,
  open:()=>enter(true),join:code=>enter(false,(code||$('net-code').value).trim().toUpperCase())};
})();
