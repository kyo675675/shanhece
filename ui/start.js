window.SHStart=(()=>{
 const dlg=document.createElement('dialog');
 dlg.id='shStart';dlg.setAttribute('aria-label','山河策主選單');
 dlg.innerHTML=`<article><small>村落經營　／　征伐天下　　V2.7.0 FIX-01～13 R2</small><h1>山河策</h1>
 <div data-step="main">
 <button data-to="solo">單人遊戲<span>免登入 · 開始新遊戲或讀取存檔</span></button>
 <a href="connect.html">多人遊戲<span>帳號登入 · 同步合作等候大廳</span></a>
 <p>多人目前開放登入與大廳設定，跨機戰役尚未開放。</p></div>
 <div data-step="solo" hidden><h2>單人遊戲</h2>
 <button id="shNew">開始新遊戲<span>先在山河輿圖選擇村址，再進入村莊。</span></button>
 <button data-to="load">讀取存檔<span>從本機存檔或存檔碼繼續遊戲。</span></button>
 <button data-back data-to="main">← 返回主選單</button></div>
 <div data-step="load" hidden><h2>讀取存檔</h2><div id="shSlots"></div>
 <details><summary>匯入 V2.7.0 存檔碼</summary><textarea rows="3" aria-label="存檔碼" placeholder="在此貼上存檔碼"></textarea><button id="shImport">匯入並進入村莊</button></details>
 <p role="alert"></p><button data-back data-to="solo">← 返回單人遊戲</button></div></article>`;
 document.body.append(dlg);
 const get=q=>dlg.querySelector(q),note=get('[role=alert]');
 function enter(read){
  note.textContent='';
  try{
   const state=read();
   if(!state?.atlas)throw Error();
   state.atlas.chosen=true;
   GameState=state;
  }catch{note.textContent='讀取失敗。請確認是完整的 V2.7.0 存檔。';return}
  dlg.close();updateAllUI();
 }
 function slots(){
  const box=get('#shSlots');box.replaceChildren();note.textContent='';
  for(let i=0;i<4;i++){
   const b=document.createElement('button'),desc=document.createElement('span');
   b.textContent=i?'手動存檔 '+i:'自動存檔';b.append(desc);box.append(b);b.disabled=true;
   let raw;
   try{raw=localStorage.getItem(SAVE_STORAGE_PREFIX+i)}catch{desc.textContent='無法存取本機儲存空間';continue}
   if(!raw){desc.textContent='尚無存檔';continue}
   try{
    const s=JSON.parse(raw);
    desc.textContent='第 '+s.day+' 回合 · 人口 '+s.population.totalVillagers+' · '+SHAtlas.home(s).ref;
    b.disabled=false;b.onclick=()=>enter(()=>migrateSaveState(JSON.parse(raw)));
   }catch{desc.textContent='存檔資料不完整'}
  }
 }
 function step(key){
  if(key==='load')slots();
  dlg.querySelectorAll('[data-step]').forEach(d=>d.hidden=d.dataset.step!==key);
  dlg.scrollTop=0;get('[data-step="'+key+'"] button:not(:disabled)')?.focus({preventScroll:true})
 }
 dlg.querySelectorAll('[data-to]').forEach(b=>b.onclick=()=>step(b.dataset.to));
 dlg.oncancel=ev=>{ev.preventDefault();step(get('[data-step="load"]').hidden?'main':'solo')};
 get('#shNew').onclick=()=>{GameState=createInitialState();dlg.close();updateAllUI()};
 get('#shImport').onclick=()=>enter(()=>{
  const raw=get('textarea').value.trim();
  const s=JSON.parse(raw.startsWith('{')?raw:new TextDecoder().decode(Uint8Array.from(atob(raw),c=>c.charCodeAt(0))));
  return migrateSaveState(s)
 });
 return {open(){dlg.showModal();step(location.hash==='#solo'?'solo':'main')}};
})();
