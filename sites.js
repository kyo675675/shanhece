/* 建村與遷村共用輿圖。選擇只留在對話框內，確認後由發起者更新。 */
;(()=>{
'use strict';
let current;
function close(){current?.()}
function open({towns,site=0,blocked={},title='選擇村址',confirm='在此立村',choose}){
  close();
  const E=Core.escape;
  const places=Data.sites.map((_,i)=>({...Core.sitePoint(i),i}));
  const cities=[...new Set(places.map(q=>q.anchor))].map(k=>towns[k]);
  const dialog=document.createElement('dialog');
  dialog.className='sp';dialog.setAttribute('aria-label',title);
  let compare=null,active=places[site]?Number(site):0;
  const mark=(symbol,text,cls)=>'<span class="'+cls+'">'+symbol+'</span>'+text;
  const group=t=>{
    const pts=places.filter(q=>q.anchor===t.id);
    const reasons=[...new Set(pts.map(q=>blocked[q.i]).filter(Boolean))];
    return '<div class="sp-entry" data-group="'+t.id+'"><b>'+E(t.name)+'</b>'+
      pts.map(q=>'<button type="button" data-pick="'+q.i+'"'+(blocked[q.i]?' disabled title="'+E(blocked[q.i])+'"':'')+'>'+E(q.ref)+'</button>').join('')+
      (reasons.length?'<small>'+reasons.map(E).join('、')+'</small>':'')+'</div>';
  };
  dialog.innerHTML=`<header><h2>${E(title)}</h2>
    <div class="sp-key">${mark('◆','城鎮','sp-fort')+mark('＋','村址','sp-land')+mark('●','選定','sp-here')}</div>
    <button type="button" data-close aria-label="關閉選址圖">×</button></header>
    <div class="sp-content">
      <section class="sp-map" aria-label="中原村址圖">
        <div class="sp-scroll"><div class="sp-scene">
          <div class="sp-relief"><img draggable="false" alt="" src="art/asia-6.webp"><img draggable="false" alt="" src="art/asia-7.webp"></div>
          <svg class="sp-lines" aria-hidden="true"></svg><div class="sp-pins"></div>
        </div></div>
        <button type="button" data-zoom>放大</button>
      </section>
      <aside><h3>鄰近城鎮<span>可選 ${places.filter(p=>!blocked[p.i]).length} / ${places.length}</span></h3><div class="sp-list">${cities.map(group).join('')}</div>
      <details class="sc-site"><summary>村址物產</summary><button type="button" data-compare>固定此地比較</button><div></div></details></aside>
    </div>
    <footer><div class="sp-choice" aria-live="polite"></div><button type="button" data-close>取消</button>
      <button type="button" data-ok class="gold">${E(confirm)}</button></footer>`;
  document.body.appendChild(dialog);
  const $=s=>dialog.querySelector(s);
  const map=$('.sp-scroll'),scene=$('.sp-scene'),relief=$('.sp-relief'),pins=$('.sp-pins');
  const list=$('.sp-list'),ok=$('[data-ok]');
  let zoom=false;
  function position(p){return {x:scene.clientWidth*(p.x-66.45)/10.65,y:scene.clientHeight*(p.y-27.5)/13.6}}
  function draw(){
    const W=scene.clientWidth,H=scene.clientHeight;
    if(!W||!H)return;
    const mini=W<480||H<300;
    const selected=places[active];
    // 原圖四欄四列，共用百分比座標，取出中原所在的兩張圖塊。
    relief.style.cssText='width:'+5000/10.65+'%;height:'+2500/13.6+'%;left:'+((50-66.45)*100/10.65)+'%;top:'+((25-27.5)*100/13.6)+'%';
    function line(a,b,cls){
      const p=position(a),q=position(b);
      return '<line x1="'+p.x+'" y1="'+p.y+'" x2="'+q.x+'" y2="'+q.y+'" class="'+cls+'"/>';
    }
    $('.sp-lines').innerHTML=Data.roads.filter(([a,b])=>cities.includes(towns[a])&&cities.includes(towns[b])).map(([a,b])=>line(towns[a],towns[b],'sp-road')).join('')+
      places.filter(q=>q.i!==active).map(q=>line(q,towns[q.anchor],'sp-lane')).join('')+line(selected,towns[selected.anchor],'sp-live');
    const items=[...cities.map(t=>({...position(t),town:true,name:t.name,near:t.id===selected.anchor})),
      ...places.map(q=>({...position(q),name:q.ref,i:q.i,near:q.i===active}))];
    const boxes=items.map(p=>[p.x-9,p.y-9,p.x+9,p.y+9]);
    const pinSize=mini?14:20;
    function label(p){
      const len=p.name.length*(mini?11:13)+8,h=mini?15:19,d=pinSize/2+2;
      const spots=[[0,-1],[0,1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]];
      for(const [dx,dy] of spots){
        const l=Math.round(p.x-len/2+dx*(len/2+d)),t=Math.round(p.y-h/2+dy*(h/2+d)),r=l+len,b=t+h;
        if(l<1||t<1||r>W-1||b>H-1||boxes.some(z=>l<z[2]&&r>z[0]&&t<z[3]&&b>z[1]))continue;
        boxes.push([l-1,t-1,r+1,b+1]);
        return '<span style="left:'+(l-p.x+pinSize/2)+'px;top:'+(t-p.y+pinSize/2)+'px;width:'+len+'px;line-height:'+(h-2)+'px">'+E(p.name)+'</span>';
      }
      return '';
    }
    pins.classList.toggle('sp-small',mini);
    pins.innerHTML=items.sort((a,b)=>(+b.near-+a.near)||Number(!!a.town)-Number(!!b.town)).map(p=>{
      const pos='style="left:'+p.x+'px;top:'+p.y+'px"',caption=label(p);
      if(p.town)return '<div class="sp-pin sp-town'+(p.near?' sp-near':'')+'" '+pos+' title="'+E(p.name)+'"><i></i>'+caption+'</div>';
      const reason=blocked[p.i],text=p.name+' · '+towns[places[p.i].anchor].name+(reason?' · '+reason:'');
      return '<button class="sp-pin" type="button" '+pos+' aria-label="'+E(text)+'" title="'+E(text)+'" data-pick="'+p.i+'" aria-pressed="'+p.near+'"'+(reason?' disabled':'')+'><i>'+(reason?'×':p.near?'●':'＋')+'</i>'+caption+'</button>';
    }).join('');
  }
  function center(){
    if(!zoom)return;
    const {x,y}=position(places[active]);
    map.scrollLeft=x-map.clientWidth/2;map.scrollTop=y-map.clientHeight/2;
  }
  function refresh(focusMap=false){
    const q=places[active];
    $('.sp-choice').innerHTML='<strong>'+E(q.ref)+' · '+E(Estate.sites[active].style)+'</strong><span>鄰近 '+E(towns[q.anchor].name)+'</span>'+(blocked[active]?'<small>'+E(blocked[active])+'</small>':'');
    $('.sc-site summary').textContent=Estate.sites[active].style+' · 查看物產及資源池';
    const brief=i=>'<section><b>'+E(places[i].ref)+' · '+E(towns[places[i].anchor].name)+' · '+E(Estate.sites[i].style)+'</b>'+Desk.land(i)+'</section>';
    $('[data-compare]').textContent=compare==null?'固定此地比較':'取消比較';
    $('.sc-site div').innerHTML='<div class="site-pair">'+(compare!=null&&compare!==active?brief(compare):'')+brief(active)+'</div>';
    ok.disabled=!!blocked[active];
    for(const b of list.querySelectorAll('[data-pick]'))b.setAttribute('aria-pressed',+b.dataset.pick===active);
    const row=list.querySelector('[data-group="'+q.anchor+'"]');
    if(row.offsetTop<list.scrollTop)list.scrollTop=row.offsetTop;
    else if(row.offsetTop+row.offsetHeight>list.scrollTop+list.clientHeight)list.scrollTop=row.offsetTop+row.offsetHeight-list.clientHeight;
    draw();center();
    if(focusMap)pins.querySelector('[data-pick="'+active+'"]').focus({preventScroll:true});
  }
  function onKey(e){
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close()}
  }
  const observer=new ResizeObserver(()=>{draw();center()});
  current=()=>{
    current=null;
    observer.disconnect();window.removeEventListener('keydown',onKey,true);
    dialog.close();dialog.remove();
  };
  dialog.addEventListener('cancel',e=>{e.preventDefault();close()});
  dialog.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.disabled)return;
    if(b.hasAttribute('data-compare')){compare=compare==null?active:null;refresh();return}
    if(b.hasAttribute('data-close'))return close();
    if(b.hasAttribute('data-zoom')){
      zoom=!zoom;scene.classList.toggle('sp-zoom',zoom);
      b.textContent=zoom?'全圖':'放大';draw();center();return;
    }
    if(b===ok){if(!blocked[active]){close();choose(active)}return}
    if(b.hasAttribute('data-pick')){active=+b.dataset.pick;refresh(pins.contains(b)&&e.detail===0)}
  });
  window.addEventListener('keydown',onKey,true);
  dialog.showModal();refresh();observer.observe(scene);
}
globalThis.Sites={open,close,get active(){return !!current}};
})();
