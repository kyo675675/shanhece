/* DEV-05 renderer. Presentation is read-only; one sprite is not one simulated soldier. */
(function(root){
'use strict';
const W=1600,H=900,MAP_W=20,MAP_H=12;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const palette={left:'#4687ce',right:'#cf5447'};
const names={footman:'步卒',shield_infantry:'刀盾兵',spearman:'槍兵',archer:'弓兵',cavalry:'騎兵',gunner:'火銃兵',artillery:'火炮',militia:'鄉勇',wall:'城牆',gate:'城門',tower:'箭塔',ladder:'攻城梯',ram:'衝車',catapult:'投石車',ballista:'床弩',trebuchet:'重型投石機',engineer:'工程器械'};
const ranged=new Set(['archer','gunner','artillery','tower']);
function mount(canvas){
 const ctx=canvas.getContext('2d'), bg=new Image(), unitAtlas=new Image(), marchAtlas=new Image(), attackAtlas=new Image(), fortAtlas=new Image(), gearAtlas=new Image();
 const tiles=new Map();
 let scene={groups:[],forts:[],terrain:[],equipment:[],phase:0,representation:1,attacks:[],losses:[]},selected='',zoom=1,pan=0,zones=true,labels=true,replay=false,frameHits=[];
 const art={units:false,unitsMarch:false,unitsAttack:false,forts:false,gear:false,background:false};
 const asset=root.BATArtManifest||{};
 const ready=im=>im.complete&&im.naturalWidth>0;
 function project(x,y){const scale=.72+.28*y;return {x:800+(x-.5)*1450*scale,y:320+510*y};}
 function inverse(x,y){const v=(y-320)/510;return {x:.5+(x-800)/(1450*(.72+.28*v)),y:v};}
 function screen(x,y){return {x:800+(x-800)*zoom+pan,y:450+(y-450)*zoom};}
 function world(g){return g.position?project(g.position.x,g.position.y):project(g.x/MAP_W,g.y/MAP_H);}
 function imageSrc(im,src,key,fallback){im.onload=()=>{art[key]=true;tiles.clear();draw()};im.onerror=()=>{art[key]=false;if(fallback&&im.getAttribute('src')!==fallback)im.src=fallback;else draw()};im.src=src;}
 // Source rectangles describe original image pixels, not guessed physical hitboxes.
 function rect(im,kind,id,variant=''){
  const bank=asset[kind]||{},r=bank[id+variant]||bank[id]||bank.footman;
  if(r&&Array.isArray(r))return {rect:r,anchor:.5};
  if(r?.rect)return r;
  return {rect:[0,0,im.naturalWidth,im.naturalHeight],anchor:.5};
 }
 function tile(im,bank,id,variant='',red=false){
  if(!ready(im))return null;
  const key=[bank,id,variant,red?'r':'b'].join('|');
  if(tiles.has(key))return tiles.get(key);
  const entry=rect(im,bank,id,variant),[sx,sy,sw,sh]=entry.rect,c=document.createElement('canvas');c.batAnchor=entry.anchor??.5;
  const k=Math.min(1,256/Math.max(sw,sh));c.width=Math.max(1,Math.round(sw*k));c.height=Math.max(1,Math.round(sh*k));
  const t=c.getContext('2d',{willReadFrequently:true});
  const paint=()=>{t.save();if(entry.clip){t.beginPath();entry.clip.forEach(([x,y],i)=>{const px=(x-sx)*c.width/sw,py=(y-sy)*c.height/sh;i?t.lineTo(px,py):t.moveTo(px,py)});t.closePath();t.clip();}t.drawImage(im,sx,sy,sw,sh,0,0,c.width,c.height);t.restore();};
  paint();
  // Runtime faction palette swap. Generated source file is retained unchanged.
  if(red&&bank.startsWith('units')){
   try{
    const d=t.getImageData(0,0,c.width,c.height);
    for(let i=0;i<d.data.length;i+=4){const [r,g,b]=[d.data[i],d.data[i+1],d.data[i+2]];
     if(d.data[i+3]>0&&b>r+8&&b>g+3&&b-r>13){d.data[i]=Math.min(255,Math.round(b*1.08));d.data[i+1]=Math.round(g*.76);d.data[i+2]=Math.round(r*.7);}
    }
    t.putImageData(d,0,0);
   }catch(e){t.clearRect(0,0,c.width,c.height);t.filter='hue-rotate(145deg) saturate(1.25)';paint();t.filter='none';}
  }
  tiles.set(key,c);return c;
 }
 function text(str,x,y,size=16,color='#f7ecd7',align='center'){
  ctx.save();ctx.font='600 '+size+'px system-ui, sans-serif';ctx.textAlign=align;ctx.textBaseline='bottom';ctx.lineWidth=4;ctx.strokeStyle='rgba(21,22,18,.86)';ctx.strokeText(str,x,y);ctx.fillStyle=color;ctx.fillText(str,x,y);ctx.restore();
 }
 function zonePath(x,y,w,h,color,opacity=0.16){
  const pts=[project(x,y),project(x+w,y),project(x+w,y+h),project(x,y+h)];
  ctx.save();ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=color;ctx.globalAlpha=opacity;ctx.fill();ctx.globalAlpha=Math.min(.8,opacity*2.6);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();ctx.restore();
 }
 function ground(){
  if(ready(bg)){const ratio=Math.max(W/bg.naturalWidth,H/bg.naturalHeight),w=bg.naturalWidth*ratio,h=bg.naturalHeight*ratio;ctx.drawImage(bg,(W-w)/2,(H-h)/2,w,h);}
  else {ctx.fillStyle='#797451';ctx.fillRect(0,0,W,H);}
  if(!replay&&zones){zonePath(0,0,.3,1,palette.left);zonePath(.7,0,.3,1,palette.right);}
  const landColors={forest:'#235a35',mountain:'#6e6351',river:'#4d8dba',road:'#c9aa79'};
  for(const t of scene.terrain||[]){const c=landColors[t.kind];if(!c)continue;zonePath(t.x/MAP_W,t.y/MAP_H,t.width/MAP_W,t.height/MAP_H,c,t.kind==='river'?.54:.27);}
 }
 function shadow(x,y,w,h,alpha=.27){
  ctx.save();ctx.globalAlpha=alpha;ctx.fillStyle='#211c16';ctx.beginPath();ctx.ellipse(x,y,w,h,0,0,Math.PI*2);ctx.fill();ctx.restore();
 }
 function hpbar(x,y,w,fraction,team){
  ctx.fillStyle='rgba(19,18,15,.86)';ctx.fillRect(x-w/2-1,y-1,w+2,6);ctx.fillStyle=team;ctx.fillRect(x-w/2,y,w*clamp(fraction),4);
 }
 function drawSprite(sprite,x,y,h,flip=1,rotation=0,alpha=1,flash=false){
  if(!sprite)return false;
  const w=h*sprite.width/sprite.height;
  ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale(flip,1);ctx.rotate(rotation);
  if(flash)ctx.filter='brightness(1.55) saturate(1.35)';
  ctx.drawImage(sprite,-w*(sprite.batAnchor??.5),-h,w,h);ctx.restore();return true;
 }
 function figure(g,x,y,h,n,ghost=false){
  const phase=scene.phase||0,flip=g.withdrawal?(g.enemy?1:-1):(g.enemy?-1:1);
  const moving=g.moving?Math.sin((phase*24+n*.55)*Math.PI):0;
  const strike=g.attack?Math.sin(clamp((phase-.46)/.33)*Math.PI):0,attackDir=g.enemy?-1:1;
  const bob=moving*(g.unit==='cavalry'?3:2);
  const lunge=strike*(ranged.has(g.unit)&&!g.dryAttack?-3:8)*attackDir;
  const fall=ghost?clamp((phase-.74)/.25):0;
  const alpha=ghost?Math.max(0,.85*(1-fall)):g.observed ? .65 : 1;
  const unit=g.dryAttack||g.unit==='artillery'&&g.people<5&&!ghost?'footman':g.unit;
  const attackPose=!ghost&&g.attack&&ready(attackAtlas),marchPose=!ghost&&g.moving&&ready(marchAtlas)&&moving>-.75;
  const sprite=attackPose?tile(attackAtlas,'unitsAttack',unit,'',g.enemy):marchPose?tile(marchAtlas,'unitsMarch',unit,'',g.enemy):tile(unitAtlas,'units',unit,'',g.enemy);
  shadow(x,y,Math.max(7,h*.24),Math.max(2,h*.075),alpha*.32);
  if(!drawSprite(sprite,x+lunge,y+bob,h,flip,(ghost?fall*1.42:moving*.07+strike*.09)*attackDir,alpha,g.hit&&!ghost)){
   // Only appears while image assets are loading or unavailable; no replacement asset is presented as finished art.
   ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=palette[g.side]||palette.left;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-h*.72);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='#bfa382';ctx.beginPath();ctx.arc(x,y-h*.78,h*.1,0,7);ctx.fill();ctx.restore();
  }
 }
 function group(g){
  if(g.escaped||(!g.people&&!g.deadVisual))return;
  const p=world(g),depth=clamp(g.position?.y??g.y/MAP_H),team=palette[g.side]||palette[g.enemy?'right':'left'];
  const ratio=Math.max(1,scene.representation||1);
  const visualCount=people=>people>0?Math.min(22,Math.max(1,Math.ceil(people/ratio/(g.unit==='artillery'?5:1)))):0;
  const n=visualCount(g.people),oldCount=visualCount(g.beforePeople??g.people),fallen=g.falling?Math.min(5,Math.max(1,oldCount-n)):0;
  const total=Math.max(1,n+fallen),cols=Math.ceil(Math.sqrt(total)),rows=Math.ceil(total/cols);
  const size=Math.max(0.18,g.size||.6);
  const spreadX=Math.max(24,Math.min(110,size*50*(.8+.2*depth))),spreadY=Math.max(9,Math.min(50,size*25));
  const h=(g.unit==='cavalry'?58:g.unit==='artillery'?53:41)*(.68+.48*depth);
  frameHits.push({id:g.id,x:p.x,y:p.y-h*.45,r:Math.max(22,spreadX/2),enemy:g.enemy});
  if(g.id===selected&&!replay){
   ctx.save();ctx.strokeStyle='#fff0b9';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y,spreadX/2+12,spreadY/2+7,0,0,2*Math.PI);ctx.stroke();ctx.restore();
  }
  // Draw each displayed soldier back-to-front in a square grid. This does not simulate individual combat.
  for(let i=0;i<total;i++){if(i>=n+fallen)break;const j=i%cols,k=Math.floor(i/cols),x=p.x+(cols===1?0:(j/(cols-1)-.5)*spreadX),y=p.y+(rows===1?0:(k/(rows-1)-.5)*spreadY);figure(g,x,y,h,i,i>=n);}
  if(n&&!g.observed){
   const fx=p.x-spreadX/2-6,fy=p.y-spreadY/2-6;ctx.save();ctx.strokeStyle='#493924';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx,fy-37);ctx.stroke();ctx.fillStyle=team;ctx.beginPath();ctx.moveTo(fx,fy-37);ctx.lineTo(fx+15,fy-31);ctx.lineTo(fx,fy-23);ctx.fill();ctx.restore();
  }
  if(labels&&n){const ly=p.y-spreadY/2-h-7;const label=(names[g.unit]||g.unit||'兵團')+' '+g.people+(g.withdrawal?' ↙':'');text(label,p.x,ly,14,team==palette.left?'#c5e4ff':'#ffd0c3');hpbar(p.x,ly+4,Math.max(26,spreadX*.65),g.initial?g.people/g.initial:1,team);}
 }
 function fort(f){
  const p=world(f),fraction=f.maxHp?clamp(f.hp/f.maxHp):0,broken=f.hp<=0?'_ruin':'',mid=fraction>0&&fraction<.3;
  const sprite=tile(fortAtlas,'forts',f.kind,broken);
  const depth=clamp(f.y/MAP_H),h=(f.kind==='tower'?145:f.kind==='gate'?126:92)*(.7+.3*depth)*clamp((f.size||1)/1.6,.7,1.5);
  shadow(p.x,p.y,Math.max(22,h*.53),h*.1,.32);
  drawSprite(sprite,p.x,p.y,h,f.side==='left'?-1:1,0,1,mid);
  if(labels){text((names[f.kind]||f.kind)+' '+Math.round(fraction*100)+'%',p.x,p.y-h-4,15,mid?'#ffd28b':'#f1e5cb');hpbar(p.x,p.y-h,Math.min(96,h*.8),fraction,f.hp===0?'#9f9b90':mid?'#de884c':'#e0b65e');}
 }
 function equipment(g){if(!asset.gear?.[g.kind])return;const sprite=tile(gearAtlas,'gear',g.kind);if(!sprite)return;const p=world(g);drawSprite(sprite,p.x,p.y,75*(.75+.25*g.y/MAP_H),g.side==='right'?-1:1);if(labels)text((names[g.kind]||g.kind)+'（器械）',p.x,p.y-76,13);}
 function effect(a){
  const p=project(a.fromPoint.x,a.fromPoint.y),q=project(a.toPoint.x,a.toPoint.y),u=clamp(a.progress),type=a.unit,fire=type==='gunner'||type==='artillery',arrow=type==='archer'||type==='tower';
  const x=p.x+(q.x-p.x)*u,y=p.y+(q.y-p.y)*u-(arrow?100:fire?44:8)*Math.sin(Math.PI*u)-26;
  ctx.save();
  if(arrow||fire){ctx.strokeStyle=arrow?'#e8e0b1':'#ffe3a1';ctx.lineWidth=arrow?2:3;ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(x-(q.x-p.x)*.07,y-(q.y-p.y)*.07);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=fire?'#fff4c2':'#7a552f';ctx.beginPath();ctx.arc(x,y,fire?3.2:2,0,7);ctx.fill();
   if(fire&&u<.3){const r=10+u*50;ctx.globalAlpha=1-u*2;ctx.fillStyle='#ffcd76';ctx.beginPath();ctx.arc(p.x,p.y-24,r,0,7);ctx.fill();ctx.fillStyle='#b9b2a0';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(p.x-9,p.y-37,r*1.6,0,7);ctx.fill();}
  }else if(u>.16&&u<.88){ctx.strokeStyle='#ffedb1';ctx.globalAlpha=Math.sin(u*Math.PI);ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y-26,22,-1.4,.9);ctx.stroke();}
  if(u>.77){const t=(u-.77)/.23;ctx.globalAlpha=(1-t)*.7;ctx.fillStyle=a.fort?'#b5a58b':'#ffdf9d';for(let i=0;i<6;i++){const angle=i*1.7;ctx.beginPath();ctx.arc(q.x+Math.cos(angle)*(6+24*t),q.y-19+Math.sin(angle)*(6+24*t),Math.max(1,5*(1-t)),0,7);ctx.fill();}}
  ctx.restore();
 }
 function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(800+pan,450);ctx.scale(zoom,zoom);ctx.translate(-800,-450);ground();frameHits=[];
  const layers=[...(scene.groups||[]).map(g=>({v:g,type:'group',depth:g.position?.y??g.y/MAP_H})),...(scene.forts||[]).map(g=>({v:g,type:'fort',depth:g.y/MAP_H})),...(scene.equipment||[]).map(g=>({v:g,type:'gear',depth:g.y/MAP_H}))].sort((a,b)=>a.depth-b.depth);
  for(const e of layers){if(e.type==='group')group(e.v);else if(e.type==='fort')fort(e.v);else equipment(e.v);}
  for(const a of scene.attacks||[])effect(a);
  for(const a of scene.losses||[]){const p=project(a.point.x,a.point.y);ctx.save();ctx.globalAlpha=1-a.progress*.85;text('-'+a.people,p.x,p.y-52-a.progress*40,21,'#ffad98');ctx.restore();}
  ctx.restore();
 }
 function setGroups(v){replay=false;scene={...scene,groups:v.filter(g=>g.position&&Number.isFinite(g.position.x)&&Number.isFinite(g.position.y)).map(g=>({...g,side:g.enemy?'right':'left',initial:g.people,observed:!!g.enemy})),attacks:[],losses:[],phase:0,representation:Math.max(1,Math.ceil(v.reduce((n,g)=>n+(g.people||0),0)/380))};draw();}
 function setScene(v){replay=true;selected='';scene=v;draw();}
 function setEnvironment(terrain=[],forts=[],equipment=[]){scene={...scene,terrain,forts,equipment};draw();}
 imageSrc(bg,'battle/assets/field.png','background','battle/assets/field.svg');
 imageSrc(unitAtlas,root.BATUnitAtlasData||'battle/assets/units.png','units');
 imageSrc(marchAtlas,root.BATMarchAtlasData||'battle/assets/units-march.png','unitsMarch');
 imageSrc(attackAtlas,root.BATAttackAtlasData||'battle/assets/units-attack.png','unitsAttack');
 imageSrc(fortAtlas,'battle/assets/forts.png','forts');
 imageSrc(gearAtlas,'battle/assets/siege-gear.png','gear');
 return {setGroups,setScene,setEnvironment,select(id){selected=id;draw();},camera(z,p){zoom=clamp(z,1,2);pan=clamp(p,-800*(zoom-1),800*(zoom-1));draw();},zones(v){zones=!!v;draw();},labels(v){labels=!!v;draw();},pick(clientX,clientY){if(replay)return null;const r=canvas.getBoundingClientRect(),x=800+((clientX-r.left)*W/r.width-800-pan)/zoom,y=450+((clientY-r.top)*H/r.height-450)/zoom;return [...frameHits].reverse().find(g=>!g.enemy&&Math.hypot(g.x-x,g.y-y)<=g.r)?.id||null;},project,inverse,screen,draw,status(){return {...art}},getNames(){return {...names}}};
}
root.BATBattlefieldView={mount};
})(globalThis);
