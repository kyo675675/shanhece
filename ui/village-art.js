/* ART01: presentation only; original renderer remains fallback. */
(() => {
  const legacy = drawVillageCanvas;
  const art = new Image();
  art.src = 'assets/landscapes/qingxi.webp';
  drawVillageCanvas = function () {
    legacy.apply(this, arguments);
    if (!art.complete || !art.naturalWidth || !GameState) return;
    const canvas = document.getElementById('villageCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width, h = canvas.height;
    const d = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(1,0,0,1,0,0);
    ctx.fillStyle = '#192321'; ctx.fillRect(0,0,w,h);
    const scale = Math.min(w/art.naturalWidth,h/art.naturalHeight);
    const iw = art.naturalWidth*scale, ih = art.naturalHeight*scale;
    ctx.drawImage(art,(w-iw)/2,(h-ih)/2,iw,ih);
    ctx.scale(d,d);
    const W=w/d,H=h/d;
    const cal=getCalendarInfo(GameState.day);
    const fields=GameState.fields || [];
    const guards=defenders().reduce((n,p)=>n+localPeople(p),0);
    const fs=Math.max(12,Math.min(15,W/35));
    const rows=Math.ceil(Math.min(fields.length,10)/5);
    const band=36+rows*25;
    ctx.fillStyle='rgba(19,29,26,.88)';ctx.fillRect(0,H-band,W,band);
    ctx.strokeStyle='#D4B775';ctx.beginPath();ctx.moveTo(0,H-band);ctx.lineTo(W,H-band);ctx.stroke();
    ctx.font=`${fs}px sans-serif`;ctx.fillStyle='#F0E6D0';
    ctx.fillText(`民房 ${GameState.houses || 0} 座　守軍 ${guards} 人　農田 ${fields.length} 畝`,8,H-band+21);
    const cw=(W-12)/5;
    fields.slice(0,10).forEach((f,i)=>{
      const x=6+(i%5)*cw,y=H-band+29+Math.floor(i/5)*25;
      const pct=cal.isWinter?0:Math.min(100,Math.round(((f.elapsedDays||0)/90)*100));
      const name=({rice:'稻',hemp:'麻',herb:'藥'})[f.crop]||'其他';
      ctx.fillStyle='#293A35';ctx.fillRect(x,y,cw-4,22);
      ctx.fillStyle=({rice:'#2e855c',hemp:'#9b7825',herb:'#3472a8'})[f.crop]||'#65766A';
      ctx.fillRect(x,y+18,(cw-4)*pct/100,4);
      ctx.fillStyle='#F0E6D0';ctx.fillText(`${name} ${cal.isWinter?'休耕':pct+'%'}`,x+3,y+15);
    });
    ctx.restore();
  };
  art.addEventListener('load',()=>{if(GameState)drawVillageCanvas();});
})();
