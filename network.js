(() => {
'use strict';
const available=typeof location!=='undefined'&&['http:','https:'].includes(location.protocol);
const prefix='shanhe3-room-', $=id=>document.getElementById(id);
let session=null,connecting=false;
const protocol='v3-ui-2';
const valid=code=>/^[0-9A-F]{12}$/.test(code||'');
function stored(k){try{return localStorage.getItem(prefix+k);} catch{return null;}}
function save(k,v){try{localStorage.setItem(prefix+k,v);return true;}catch{return false;}}
const secret=()=>Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
function status(){
  if(!session)return '尚未會盟';
  const {room,online,lost}=session;
  const seats=online.map((ok,i)=>ok?'':i+1).filter(Boolean);
  return '房號 '+room+' · 第 '+(session.id+1)+' 席 · '+(lost?(session.reason||'與主機斷線')+(session.rejoin?'，請重新入席':'，正在重連，請保留此頁'):seats.length?(session.waiting?'等候入席':'AI 託管')+' · 第 '+seats.join('、')+' 席':'全員在線');
}
function seats(g){
 const s=session;if(!s)return '';
 const room=s.online.map((ok,i)=>{
  const p=g?.players[i];
  return '<div class="row"><span>第 '+(i+1)+' 席 '+(p?Core.escape(p.name):'')+'</span><span>'+
   (!ok?(p?'AI 託管':'尚未連線'):!p?'已入席':Core.pendingBattle(g,i)?'指揮中':g.battles.some(b=>b.actor===i&&b.submitted||Object.hasOwn(b.votes||{},i))?'已提交軍令':g.ready[i]?'已準備 · '+Number(g.ready[i])+' 日':'待決策')+'</span></div>'
 }).join('');
 return '<p>主機 '+Core.escape(location.host)+'</p>' +room+(s.receipt?'<p>等候主機核對第 '+s.receipt.seq+' 筆指令，請勿重送。</p>':s.notice?'<p>'+Core.escape(s.notice)+'</p>':'')+'<button class="ghost" onclick="Net.retry()">'+(s.rejoin?'重新入席':'立即同步')+'</button>'
}
function retry(){
 const s=session;if(!s||s.sending||s.polling)return;
 if(!s.rejoin)return poll(s);
 if(!confirm('主機席位或進度已變更。重新入席會清除本頁未送出的草稿，確定繼續？'))return;
 UI.home();UI.show('network');enter(s.room,s.key)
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
  if(gateway||!available)return `<section class="box"><h3>透過 Hamachi 加入</h3>
    <p>請先加入房主的 Hamachi 網路。確認位址後，會前往房主電腦上的遊戲頁面。</p>
    <input id="net-address" aria-label="房主 Hamachi IP" placeholder="房主 Hamachi IPv4 或 IPv6" style="width:100%">
    <div class="row"><input id="net-code" aria-label="房號" maxlength="12" placeholder="十二碼房號" style="max-width:60%;text-transform:uppercase" onkeydown="if(event.key==='Enter')Net.connect()">
    <button onclick="Net.connect()">前往房間</button></div></section>
    <section class="box"><h3>我是房主</h3>
    <p>先雙擊遊戲資料夾內的「區網開房.cmd」，保留主機視窗。管理頁會自動開啟，建立房間後將邀請網址交給好友。</p>
    <a href="http://127.0.0.1:37826/admin" target="_blank" rel="noopener noreferrer">主機已啟動，開啟本機管理頁</a></section>
    <p>已有邀請網址的玩家可直接用瀏覽器開啟，無須自己開房。</p>`;

  const last=stored('last');
  const host=['127.0.0.1','localhost'].includes(location.hostname);
  if(session?.waiting)return '<section class="box"><h3>等候開局</h3><p>'+Core.escape(status())+'</p><p>目前為第 '+(session.id+1)+' 席。滿席自動開局，管理員也可提前開始。</p>'+seats()+'<button onclick="UI.home()">離開</button></section>';
  const make=host?'<p><a href="/admin" target="_blank" rel="noopener">專用主機管理</a> · 管理員不占席位</p>':'';
  return make+`<section class="box"><h3>加入會盟</h3><div class="row">
    <input id="net-code" aria-label="房號" value="${valid(inviteCode)?inviteCode:''}" style="max-width:60%;text-transform:uppercase" placeholder="十二碼房號" maxlength="12" autocomplete="off" onkeydown="if(event.key==='Enter')Net.join()">
    <button onclick="Net.join()">入席</button></div>
    ${valid(last)&&stored(last)?`<button class="ghost" onclick="Net.join('${last}')">重返房間 ${last}</button>`:''}
    <p>席位保留在原瀏覽器。開局後離線由 AI 沿用原令託管，斷線請用相同網址及瀏覽器重返。</p></section>
    <p>限可信任的私人區網。房內共享世界資料。主機自動存檔，請保留原瀏覽器的席位資料。</p>`;
}
async function request(body,closing=false){
  const abort=new AbortController();
  const timer=setTimeout(()=>abort.abort(),6000);
  try{
    const res=await fetch('/room',{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify(body.op==='join'?{...body,protocol}:body),cache:'no-store',keepalive:closing,signal:abort.signal});
    const data=await res.json();
    if(res.ok&&body.op==='join'&&data.protocol!=null&&data.protocol!==protocol)throw Object.assign(new Error('主機與玩家版本不同，請由房主更新後重新載入。'),{status:409});
    if(!res.ok)throw Object.assign(new Error(data.error||'會盟操作失敗'),{status:res.status});
    return data;
  }finally{clearTimeout(timer);}
}
function sync(g,id){UI.receive(g,id);}
function receiptText(receipt,r){
 const a=receipt.action,v=r.g?.players[r.id];
 const title='第 '+receipt.seq+' 筆'+({'t.transfer':'調撥','t.visit':'行商交易','t.launch':'商隊出發','t.savePlan':'商路保存',league:'會盟',army:'整軍',march:'出征',next:'推進',manage:'村務',state:'國務'}[a.type]||'指令');
 if(r.confirmed)return title+'已由主機確認，不必重送。';
 const lines=[title+'未獲確認，沒有自動重送。'];
 if(!v)return lines.join('');
 lines.push('第 '+r.g.day+' 日，村庫 '+v.gold+' 文，閒人 '+Village.idle(v)+' 人。');
  if(a.type==='t.visit'){
   const review=Economy.visitPreview(r.g,v,a);
   lines.push(...review.rows,review.error||review.summary);
  }
  if(a.type==='t.transfer'){
   try{lines.push('調撥後 '+Economy.transferPreview(v,a))}catch(err){lines.push(err.message)}
   for(const line of a.lines||[]){
    const place=line.reverse?a.to:a.from;
   if(!Object.hasOwn(Economy.places,place))continue;
   const h=Industry.hold(v,place),k=line.k;
   const amount=k==='gold'?h.gold:line.q?Industry.distribution(h,k)[line.q-1]||0:h.stock[k]||0;
   lines.push(Economy.places[place]+' '+(Data.items[k]?.name||'現銀')+' 現有 '+amount+'，列單 '+line.n+(line.n>amount?'，缺 '+(line.n-amount):'')+'。')
  }
 }
 return lines.join(' ')
}
function accept(s,r){
  if(s!==session || (r.g && r.g.revision<s.rev) || r.seq<s.seq)return;
  const old=status();
  s.id=r.id;s.epoch=r.epoch;s.waiting=!!r.waiting;
  s.online=r.online;s.lost=false;s.reason='';s.seq=r.seq;
  s.rejoin=false;
  const receipt=s.receipt;
  if(receipt&&r.confirmed!==undefined){
    s.notice=receiptText(receipt,r);
    if(r.confirmed)Commerce.done(s.localAction||receipt.action,r.g);
    s.localAction=null;
    s.receipt=null
  }
  if(r.g&&r.g.revision>s.rev){
    const current=Core.pendingBattle(r.g,r.id);
    s.rev=r.g.revision;s.battle=current?.id;s.jointRound=current?.jointRound;
    if(s.pending && (s.battle!==s.pending.battle||s.pending.jointRound!==s.jointRound))s.pending=null;
    sync(r.g,r.id);
  }else if(old!==status())UI.refresh();
  if(old!==status()&&s.rev>=0)UI.toast(status());
  if(r.text)UI.toast(r.text);
  if(receipt&&r.confirmed!==undefined)UI.toast(s.notice+' 可在會盟查看核對結果。')
}
async function enter(code,priorKey){
  if(session||connecting)return;
  if(!valid(code)){UI.toast('請輸入十二碼房號');return;}
  connecting=true;
  try{
    const key=(priorKey||stored(code)||secret());
    const remembered=save(code,key);
    const reply=await request({op:'join',room:code,key});
    const s={room:reply.room,key,id:reply.id,seq:0,rev:-1,online:reply.online,sending:false,polling:false,lost:false};
    save(s.room,key);save('last',s.room);
    s.vpn=reply.vpn;
    session=s;
    s.timer=setInterval(()=>poll(s),1500);
    accept(s,reply);
    if(s.waiting)UI.refresh();
    UI.toast(remembered?status():'瀏覽器無法儲存席位，請保留這個分頁');
  }catch(e){UI.toast(e.status?e.message:'無法連線，請確認主機仍在執行');}
  finally{connecting=false;}
}
function offline(s,e){
  if(s!==session)return;
  const reason=e.status?e.message:'無法連到主機';
  if(s.lost&&s.reason===reason)return;
  s.lost=true;s.reason=reason;
  s.rejoin=/重新入席|已離席/.test(reason);
  UI.refresh();
  UI.toast(/重新入席|版本不同/.test(reason)?reason:reason+'，正在重連，保留原席位與草稿');
}
async function poll(s){
  if(s!==session||s.rejoin||s.sending||s.polling)return;
  s.polling=true;
  try{
    const r=await request({op:'poll',key:s.key,epoch:s.epoch,room:s.room,rev:s.receipt?-1:s.rev,receipt:s.receipt});
    if(!s.sending&&s===session){
      accept(s,r);
      if(s===session && s.pending && s.pending.battle===s.battle && s.pending.jointRound===s.jointRound && !s.lost)await send(s.pending);
    }
  }catch(e){offline(s,e);}
  finally{s.polling=false;}
}
async function send(action){
  const s=session;
  if(!s)return;
  // 重連後僅重送仍屬於本席、本輪的軍令。
  if(action.type==='result'&&s.lost){
    s.pending=action;UI.refresh();
    return UI.toast('軍令已暫存，重新連線後自動提交戰果');
  }
  if(s.receipt)return UI.toast('正在與主機核對上一筆指令，請等候結果');
  if(s.sending||s.lost)return UI.toast(s.lost?'連線中斷，正在重試':'上一筆指令處理中');
  s.sending=true;
  const receipt=action.type==='result'?null:{seq:s.seq+1,rev:s.rev,action:structuredClone(action)};
  try{
    const r=await request({op:'act',epoch:s.epoch,room:s.room,key:s.key,rev:s.rev,seq:s.seq+1,action});
    if(session!==s)return;
    Commerce.done(action,r.g);accept(s,r);
  }catch(e){
    if(s!==session)return;
    if(action.type==='result'&&action.battle===s.battle&&action.jointRound===s.jointRound&&(!e.status||e.status===409))s.pending=action;
    else if(action.type==='result')s.pending=null;
    if(e.status)UI.toast(e.message);
    else {if(receipt){s.receipt=receipt;s.localAction=action}offline(s,e)}
    if(action.type==='result')UI.refresh();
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
  request({op:'leave',key:s.key,epoch:s.epoch,room:s.room},true).catch(()=>{});
}
globalThis.Net={seats,retry,get rejoin(){return !!session?.rejoin},get pending(){return !!session?.pending},available,invited:valid(inviteCode),invitations,copyInvite,connect,get active(){return !!session;},lobby,status,send,sync,leave,
  join:code=>enter((code||$('net-code').value).trim().toUpperCase())};
})();
