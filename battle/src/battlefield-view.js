/* BAT-ART-01-R1. Read-only replay art; logical combat and visual placement are independent. */
(function(root){
'use strict';
const W=1600,H=900,MAP_W=20,MAP_H=12;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const palette={left:'#4687ce',right:'#cf5447'};
const names={footman:'步卒',shield_infantry:'刀盾兵',spearman:'槍兵',archer:'弓兵',cavalry:'騎兵',gunner:'火銃兵',artillery:'火炮',militia:'鄉勇',wall:'城牆',gate:'城門',tower:'箭塔',ladder:'攻城梯',ram:'衝車',catapult:'投石車',ballista:'床弩',trebuchet:'重型投石機',engineer:'工程器械'};
const ranged=new Set(['archer','gunner','artillery','tower']);
function mount(canvas){
 const ctx=canvas.getContext('2d'), bg=new Image(), unitAtlas=new Image(), marchAtlas=new Image(), attackAtlas=new Image(), gearAtlas=new Image(), commanderArt=new Image(), siegeBackdrop=new Image(), ramArt=new Image(), towerArt=new Image();
 const tiles=new Map();let wallSlotsUsed=new Map();
 let scene={groups:[],forts:[],terrain:[],equipment:[],phase:0,representation:1,attacks:[],losses:[]},selected='',zoom=1,pan=0,zones=true,labels=true,replay=false,frameHits=[];
 const art={commander:false,units:false,unitsMarch:false,unitsAttack:false,gear:false,background:false,siegeBackground:false,ramR1:false,towerR1:false};
 const asset=root.BATArtManifest||{};
 const ready=im=>im.complete&&im.naturalWidth>0;
 // Fixed backdrop art coordinates. No physical collision or pathfinding is added to rendering.
 const fortsInScene=()=> (scene.forts||[]).filter(f=>f.kind==='wall'||f.kind==='gate');
 const sideOfWall=()=>fortsInScene()[0]?.side;
 const siege=()=>fortsInScene().length>0;
 const sx=W/1672,sy=H/941;
 const artPoint=(x,y)=>({x:(sideOfWall()==='right'?1672-x:x)*sx,y:y*sy});
 function project(x,y){
  const v=clamp(y),fs=fortsInScene();
  if(!fs.length){const scale=.72+.28*v;return {x:800+(x-.5)*1450*scale,y:320+510*v};}
  const right=fs[0].side==='right',border=clamp(right?fs[0].x/MAP_W:1-fs[0].x/MAP_W,.15,.85);
  const u=right?x:1-x;
  // Clear ground runs along the wall at a diagonal; gate is in the middle lane.
  const near=1000+360*v,progress=clamp(u/border,0,1);
  const pixel=95+(near-95)*progress;
  return {x:(right?pixel:1672-pixel)*sx,y:(382+474*v)*sy};
 }
 function inverse(x,y){
  if(!siege()){const v=(y-320)/510;return {x:.5+(x-800)/(1450*(.72+.28*v)),y:v};}
  const fs=fortsInScene(),right=fs[0].side==='right',v=clamp((y/sy-382)/474),border=clamp(right?fs[0].x/MAP_W:1-fs[0].x/MAP_W,.15,.85);
  const u=clamp(((right?x/sx:1672-x/sx)-95)/(1000+360*v-95))*border;
  return {x:right?u:1-u,y:v};
 }
 function groundLimit(y){const v=clamp((y/sy-382)/474);return (1000+360*v)*sx;}
 function fieldX(x,y,padding=0){if(!siege())return x;const edge=groundLimit(y);return sideOfWall()==='right'?clamp(x,40,edge-padding):clamp(x,W-edge+padding,W-40);}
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
  if(siege()&&ready(siegeBackdrop)){
   ctx.save();if(sideOfWall()==='right'){ctx.translate(W,0);ctx.scale(-1,1);}
   ctx.drawImage(siegeBackdrop,0,0,W,H);ctx.restore();
   return; // Entire castle, gate, wall and ground are one background; never tile structures.
  }
  if(ready(bg)){const ratio=Math.max(W/bg.naturalWidth,H/bg.naturalHeight),w=bg.naturalWidth*ratio,h=bg.naturalHeight*ratio;ctx.drawImage(bg,(W-w)/2,(H-h)/2,w,h);}
  else {ctx.fillStyle='#797451';ctx.fillRect(0,0,W,H);}
  if(!replay&&zones&&!siege()){zonePath(0,0,.3,1,palette.left);zonePath(.7,0,.3,1,palette.right);}
  if(!siege()){
   const landColors={forest:'#235a35',mountain:'#6e6351',river:'#4d8dba',road:'#c9aa79'};
   for(const t of scene.terrain||[]){const c=landColors[t.kind];if(c)zonePath(t.x/MAP_W,t.y/MAP_H,t.width/MAP_W,t.height/MAP_H,c,t.kind==='river'?.54:.27);}
  }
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
 function figure(g,x,y,h,n,ghost=false,wall=false){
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
  if(!wall)shadow(x,y,Math.max(7,h*.24),Math.max(2,h*.075),alpha*.32);
  if(!drawSprite(sprite,x+lunge,y+bob,h,flip,(wall||g.unit==='artillery'?0:ghost?fall*1.42:moving*.07+strike*.09)*attackDir,alpha,g.hit&&!ghost)){
   // Only appears while image assets are loading or unavailable; no replacement asset is presented as finished art.
   ctx.save();ctx.globalAlpha=alpha;ctx.strokeStyle=palette[g.side]||palette.left;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y-h*.72);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle='#bfa382';ctx.beginPath();ctx.arc(x,y-h*.78,h*.1,0,7);ctx.fill();ctx.restore();
  }
 }
 function group(g){
  if(g.escaped||(!g.people&&!g.deadVisual))return;
  const p=g.visualPoint||world(g),depth=clamp(g.position?.y??g.y/MAP_H),team=palette[g.side]||palette[g.enemy?'right':'left'];
  const ratio=Math.max(1,scene.representation||1);
  const visualCount=people=>people>0?Math.min(48,Math.max(1,Math.ceil(people/ratio/(g.unit==='artillery'?5:1)))):0;
  const n=visualCount(g.people),oldCount=visualCount(g.beforePeople??g.people),fallen=g.falling?Math.min(5,Math.max(1,oldCount-n)):0;
  const total=Math.max(1,n+fallen),cols=Math.ceil(Math.sqrt(total)),rows=Math.ceil(total/cols);
  const size=Math.max(0.18,g.size||.6);
  const spreadX=siege()?Math.min(245,Math.max(28,(cols-1)*(g.unit==='artillery'?75:36))):Math.max(22,Math.min(164,size*82*(.8+.2*depth))),spreadY=siege()?Math.min(145,Math.max(12,(rows-1)*24)):Math.max(12,Math.min(82,size*44));
  const h=(g.unit==='cavalry'?65:g.unit==='artillery'?70:siege()?55:43)*(siege()?.78+.42*depth:.69+.48*depth);
  frameHits.push({id:g.id,x:p.x,y:p.y-h*.45,r:Math.max(22,spreadX/2),enemy:g.enemy});
  if(g.id===selected&&!replay){
   ctx.save();ctx.strokeStyle='#fff0b9';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(p.x,p.y,spreadX/2+12,spreadY/2+7,0,0,2*Math.PI);ctx.stroke();ctx.restore();
  }
  // Draw each displayed soldier back-to-front in a square grid. This does not simulate individual combat.
  for(let i=0;i<total;i++){if(i>=n+fallen)break;const j=i%cols,k=Math.floor(i/cols),x=p.x+(cols===1?0:(j/(cols-1)-.5)*spreadX),y=p.y+(rows===1?0:(k/(rows-1)-.5)*spreadY);figure(g,fieldX(x,y,h*.6),y,h,i,i>=n);}
  if(n&&!g.observed&&!g.visualPoint){
   const fx=p.x-spreadX/2-6,fy=p.y-spreadY/2-6;ctx.save();ctx.strokeStyle='#493924';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(fx,fy);ctx.lineTo(fx,fy-37);ctx.stroke();ctx.fillStyle=team;ctx.beginPath();ctx.moveTo(fx,fy-37);ctx.lineTo(fx+15,fy-31);ctx.lineTo(fx,fy-23);ctx.fill();ctx.restore();
  }
  if(labels&&n){const ly=p.y-spreadY/2-h-7;const label=(names[g.unit]||g.unit||'兵團')+' '+g.people+(g.visualPoint?'・牆上':'')+(g.withdrawal?' ↙':'');text(label,p.x,ly,14,team==palette.left?'#c5e4ff':'#ffd0c3');hpbar(p.x,ly+4,Math.max(26,spreadX*.65),g.initial?g.people/g.initial:1,team);}
 }
 const boundary=f=>f.kind==='wall'||f.kind==='gate', isOpen=f=>f.hp<=0||!!f.controlledBy&&f.controlledBy!==f.side;
 function sectionLabel(f){return f.kind==='gate'?'城門':f.section===0?'上段城牆':f.section===1?'下段城牆':'城牆';}
 function sectionKey(f){return f.kind==='gate'?'gate':f.section===0?'upper':'lower';}
 // Measured on the original 1672x941 left-wall painting: x, parapet crest, sprite height.
 // Mirror these anchors and clips, never the text. These are only presentation slots.
 const slots={
  lower:[[25,424,61],[95,400,58],[172,380,57],[225,362,55],[278,348,53],[315,337,52],[348,326,50],[387,317,49]],
  upper:[[575,269,42],[607,253,40],[639,239,38],[672,175,34]],
  gate:[[294,251,44],[337,250,43],[382,249,42],[427,248,41],[474,246,40],[517,244,39]]
 };
 const loc={upper:[607,255],lower:[205,376],gate:[492,420]};
 const damageAreas={
  upper:[[562,270],[585,256],[615,252],[632,232],[652,238],[645,278],[650,299],[623,321],[593,341],[569,351]],
  lower:[[153,392],[177,377],[198,383],[221,366],[242,385],[240,409],[260,419],[234,458],[205,474],[175,476],[151,451]],
  gate:[[462,378],[474,353],[489,337],[507,328],[520,344],[527,363],[530,487],[516,501],[486,524],[462,536]]
 };
 function poly(pts){ctx.beginPath();pts.forEach(([x,y],i)=>{const p=artPoint(x,y);i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y)});ctx.closePath();}
 function wallPoint(f){
  const [x,y]=loc[sectionKey(f)];return artPoint(x,y);
 }
 function drawDamage(f){
  const hp=clamp(f.hp/f.maxHp),key=sectionKey(f);if(hp>=.76||!ready(siegeBackdrop))return;
  const [x,y]=loc[key];
  ctx.save();poly(damageAreas[key]);ctx.clip();
  if(hp<=0){
   // Dark recess and rubble overlay are confined to the fixed wall/gate area.
   const a=artPoint(x,y-70),b=artPoint(x,y+90);
   const gr=ctx.createLinearGradient(a.x,a.y,b.x,b.y);gr.addColorStop(0,'#211b16');gr.addColorStop(.65,'#3b3023');gr.addColorStop(1,'#82705a');
   ctx.fillStyle=gr;poly(damageAreas[key]);ctx.fill();
   ctx.fillStyle='#9c8b70';
   for(let n=0;n<10;n++){const q=artPoint(x-50+n*10,y+55+(n%3)*6);ctx.fillRect(q.x-4,q.y,9,5);}
  }else{
   const count=hp<.3?6:hp<.55?4:2;
   for(let n=0;n<count;n++){const xx=x+(n-(count-1)/2)*15,yy=y+(n%3)*11-6,pts=[[xx,yy-40],[xx+8,yy-10],[xx-5,yy+6],[xx+12,yy+32]];ctx.beginPath();pts.forEach(([a,b],i)=>{const q=artPoint(a,b);i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y)});ctx.lineWidth=2.3;ctx.strokeStyle='rgba(35,27,20,.85)';ctx.stroke();}
   if(hp<.3){poly([[x-14,y-14],[x+5,y-23],[x+20,y-5],[x+10,y+14],[x-10,y+8]]);ctx.fillStyle='#403329';ctx.fill();}
  }
  ctx.restore();
 }
 function drawWall(fs){for(const f of fs)drawDamage(f);}
 function wallLabels(fs){if(!labels)return;for(const f of fs){
  const p=wallPoint(f),hp=clamp(f.hp/f.maxHp),owner=f.controlledBy&&f.controlledBy!==f.side;
  const q={x:p.x+(f.side==='right'?-82:82),y:p.y-54};
  text(sectionLabel(f)+' '+Math.round(hp*100)+'%'+(owner?'・已奪取':hp<=0?'・缺口':''),q.x,q.y,14,'#f4e6ce');hpbar(q.x,q.y+4,90,hp,'#dcb26b');
  if(f.landed>0&&!owner&&hp>0){text('登牆 '+Math.round((f.climbRatio||0)*100)+'%・'+f.landed+'人',q.x,q.y+28,12,'#f4d28f');}
 }}
 function fort(f){ // Existing tower states use the painted watchtowers; no detached tower sprite.
  if(!labels)return;
  const p=artPoint(f.y/MAP_H<.5?672:615,f.y/MAP_H<.5?133:195);
  text('箭塔 '+Math.round(clamp(f.hp/f.maxHp)*100)+'%',p.x,p.y-10,13);hpbar(p.x,p.y,62,f.hp/f.maxHp,'#dcb26b');
 }
 function placeWallGroup(g,f,count){if(count<=0)return;
  const key=sectionKey(f),bank=slots[key],used=wallSlotsUsed.get(key)||0;
  const participants=(scene.groups||[]).filter(b=>!b.escaped&&b.people>0&&(b.wallGuard||b.landed>0)&&(b.climbId||b.guardId)===f.id).length;
  const quota=Math.max(1,Math.floor(bank.length/Math.max(1,participants)));
  const amount=Math.min(quota,Math.max(1,Math.ceil(count/Math.max(1,scene.representation||1))),Math.max(0,bank.length-used));
  for(let i=0;i<amount;i++){
   const [x,crest,h]=bank[used+i],p=artPoint(x,crest),height=h*sy;
   // Clip at the parapet crest so feet and lower torso remain behind the masonry.
   ctx.save();ctx.beginPath();ctx.rect(p.x-height*.9,p.y-height*1.6,height*1.8,height*1.6+2);ctx.clip();
   figure({...g,moving:false},p.x,p.y+height*.43,height,i,false,true);ctx.restore();
  }
  wallSlotsUsed.set(key,used+amount);
  if(labels){const p=wallPoint(f),sign=f.side==='right'?1:-1;const q={x:p.x+sign*(used%2?32:0),y:p.y-72-18*(used?1:0)};text((names[g.unit]||g.unit)+' '+count,q.x,q.y,13,g.enemy?'#ffd0c3':'#c5e4ff');}
 }
 function onWallGroup(g,fs){
  if(g.escaped||g.people<=0)return;
  const f=fs.find(f=>f.id===(g.climbId||g.guardId));if(!f||isOpen(f)){group(g);return;}
  if(g.climbId&&g.landed>0){const landed=Math.min(g.people,g.landed),rest=g.people-landed;if(rest>0)group({...g,people:rest,initial:rest,deadVisual:0,falling:false});
   placeWallGroup(g,f,landed);
  }else if(g.wallGuard)placeWallGroup(g,f,g.people);
  else group(g);
 }
 function drawCommanders(){
  if(!ready(commanderArt))return;
  const sprite=tile(commanderArt,'commanders','commander');
  for(const c of scene.commanders||[]){
   const gs=(scene.groups||[]).filter(g=>g.armyId===c.armyId&&!g.escaped&&g.people>0&&!g.pending&&(!siege()||g.side!==sideOfWall()||fortsInScene().some(isOpen)));
   if(!gs.length||!c.name)continue;
   const rear=gs.slice().sort((a,b)=>c.side==='left'?a.x-b.x:b.x-a.x)[0],p=world(rear);
   const x=p.x+(c.side==='left'?-70:70),y=p.y+20,h=58*(.75+.35*rear.y/MAP_H);
   shadow(x,y,16,5,.35);drawSprite(sprite,x,y,h,c.side==='left'?1:-1);if(labels)text(c.name,x,y-h-5,14,c.side==='left'?'#cae6ff':'#ffd4bf');
  }
 }
 function equipment(g){
  const specific=g.kind==='ram'?ramArt:g.kind==='tower'?towerArt:null;
  const sprite=specific&&ready(specific)?tile(specific,'gearR1',g.kind):asset.gear?.[g.kind]?tile(gearAtlas,'gear',g.kind):null;if(!sprite)return;
  const p=world(g),depth=clamp(g.y/MAP_H),inf=55*(.78+.42*depth);
  const scales={ladder:2.3,ram:1.75,tower:3.5,catapult:2.25,ballista:1.35,trebuchet:2.9,engineer:1.5};
  const h=inf*(scales[g.kind]||1.6),flip=(g.side==='right'?-1:1)*(g.kind==='ballista'||g.kind==='ram'&&!ready(ramArt)?-1:1);
  const offset={ladder:38,ram:66,tower:108,catapult:130,ballista:160,trebuchet:202,engineer:235}[g.kind]||0;
  const x=fieldX(p.x+(g.side==='right'?offset:-offset),p.y,h*sprite.width/sprite.height*.53);
  shadow(x,p.y,h*sprite.width/sprite.height*.43,h*.05,.32);drawSprite(sprite,x,p.y,h,flip,0);
  if(labels)text((g.kind==='tower'?'攻城塔':names[g.kind]||g.kind)+' ×'+Math.max(0,(g.count||1)-(scene.phase>=.74?(g.destroyed||0):0)),x,p.y-h-6,13);
 }
 function eventPoint(id,point){
  if(siege()){
   const fs=fortsInScene(),f=fs.find(f=>f.id===id);if(f)return wallPoint(f);
   const g=(scene.groups||[]).find(g=>g.id===id),at=fs.find(f=>!isOpen(f)&&f.id===(g?.climbId||g?.guardId));
   if(at&&(g?.wallGuard||g?.landed>0)){const [x,crest]=slots[sectionKey(at)][0];return artPoint(x,crest);}
  }
  return project(point.x,point.y);
 }
 function effect(a){
  const p=eventPoint(a.from,a.fromPoint),q=eventPoint(a.to,a.toPoint),u=clamp(a.progress),type=a.unit,fire=type==='gunner'||type==='artillery',arrow=type==='archer'||type==='tower';
  const x=p.x+(q.x-p.x)*u,y=p.y+(q.y-p.y)*u-(arrow?100:fire?44:8)*Math.sin(Math.PI*u)-26;
  ctx.save();
  if(arrow||fire){ctx.strokeStyle=arrow?'#e8e0b1':'#ffe3a1';ctx.lineWidth=arrow?2:3;ctx.globalAlpha=.9;ctx.beginPath();ctx.moveTo(x-(q.x-p.x)*.07,y-(q.y-p.y)*.07);ctx.lineTo(x,y);ctx.stroke();ctx.fillStyle=fire?'#fff4c2':'#7a552f';ctx.beginPath();ctx.arc(x,y,fire?3.2:2,0,7);ctx.fill();
   if(fire&&u<.3){const r=10+u*50;ctx.globalAlpha=1-u*2;ctx.fillStyle='#ffcd76';ctx.beginPath();ctx.arc(p.x,p.y-24,r,0,7);ctx.fill();ctx.fillStyle='#b9b2a0';ctx.globalAlpha=.35;ctx.beginPath();ctx.arc(p.x-9,p.y-37,r*1.6,0,7);ctx.fill();}
  }else if(u>.16&&u<.88){ctx.strokeStyle='#ffedb1';ctx.globalAlpha=Math.sin(u*Math.PI);ctx.lineWidth=3;ctx.beginPath();ctx.arc(q.x,q.y-26,22,-1.4,.9);ctx.stroke();}
  if(u>.77){const t=(u-.77)/.23;ctx.globalAlpha=(1-t)*.7;ctx.fillStyle=a.fort?'#b5a58b':'#ffdf9d';for(let i=0;i<6;i++){const angle=i*1.7;ctx.beginPath();ctx.arc(q.x+Math.cos(angle)*(6+24*t),q.y-19+Math.sin(angle)*(6+24*t),Math.max(1,5*(1-t)),0,7);ctx.fill();}}
  ctx.restore();
 }
 function draw(){
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,W,H);ctx.save();ctx.translate(800+pan,450);ctx.scale(zoom,zoom);ctx.translate(-800,-450);ground();frameHits=[];wallSlotsUsed=new Map();
  const fs=fortsInScene();
  const layers=[...(scene.groups||[]).map(g=>({v:g,type:'group',depth:g.position?.y??g.y/MAP_H})),...(scene.forts||[]).filter(f=>!boundary(f)).map(g=>({v:g,type:'fort',depth:g.y/MAP_H})),...(scene.equipment||[]).map(g=>({v:g,type:'gear',depth:g.y/MAP_H}))].sort((a,b)=>a.depth-b.depth);
  function layer(e){if(e.type==='group')group(e.v);else if(e.type==='fort')fort(e.v);else equipment(e.v);}
  if(!fs.length){layers.forEach(layer);}
  else{
   const fx=fs[0].x,side=fs[0].side,behind=e=>side==='right'?e.v.x>fx:e.v.x<fx;
   const onWall=e=>e.type==='group'&&(e.v.wallGuard||e.v.landed>0)&&fs.some(f=>!isOpen(f)&&f.id===(e.v.climbId||e.v.guardId));
   drawWall(fs);
   // Units behind closed fortifications remain visually occluded; no artificial sprites inside painted masonry.
   const opened=fs.some(isOpen);
   layers.filter(e=>!onWall(e)&&(e.type==='fort'||!behind(e)||opened)).forEach(layer);
   layers.filter(onWall).forEach(e=>onWallGroup(e.v,fs));
   wallLabels(fs);
  }
  drawCommanders();
  for(const a of scene.attacks||[])effect(a);
  for(const a of scene.losses||[]){const p=eventPoint(a.groupId,a.point);ctx.save();ctx.globalAlpha=1-a.progress*.85;text('-'+a.people,p.x,p.y-52-a.progress*40,21,'#ffad98');ctx.restore();}
  ctx.restore();
 }
 function setGroups(v){replay=false;scene={...scene,groups:v.filter(g=>g.position&&Number.isFinite(g.position.x)&&Number.isFinite(g.position.y)).map(g=>({...g,side:g.enemy?'right':'left',initial:g.people,observed:!!g.enemy})),attacks:[],losses:[],phase:0,representation:Math.max(1,Math.ceil(v.reduce((n,g)=>n+(g.people||0),0)/380))};draw();}
 function setScene(v){replay=true;selected='';scene=v;draw();}
 function setEnvironment(terrain=[],forts=[],equipment=[]){scene={...scene,terrain,forts,equipment};draw();}
 imageSrc(bg,'battle/assets/field-new.png','background','battle/assets/field.png');
 imageSrc(siegeBackdrop,'battle/assets/siege-background.png','siegeBackground');imageSrc(ramArt,'battle/assets/ram-r1.png','ramR1');imageSrc(towerArt,'battle/assets/tower-r1.png','towerR1');
 imageSrc(unitAtlas,root.BATUnitAtlasData||'battle/assets/units.png','units');
 imageSrc(marchAtlas,root.BATMarchAtlasData||'battle/assets/units-march.png','unitsMarch');
 imageSrc(attackAtlas,root.BATAttackAtlasData||'battle/assets/units-attack.png','unitsAttack');
 
 imageSrc(gearAtlas,'battle/assets/siege-gear.png','gear');
 imageSrc(commanderArt,'battle/assets/commander.png','commander');
 return {setGroups,setScene,setEnvironment,select(id){selected=id;draw();},camera(z,p){zoom=clamp(z,1,2);pan=clamp(p,-800*(zoom-1),800*(zoom-1));draw();},zones(v){zones=!!v;draw();},labels(v){labels=!!v;draw();},pick(clientX,clientY){if(replay)return null;const r=canvas.getBoundingClientRect(),x=800+((clientX-r.left)*W/r.width-800-pan)/zoom,y=450+((clientY-r.top)*H/r.height-450)/zoom;return [...frameHits].reverse().find(g=>!g.enemy&&Math.hypot(g.x-x,g.y-y)<=g.r)?.id||null;},project,inverse,screen,draw,status(){return {...art}},getNames(){return {...names}}};
}
root.BATBattlefieldView={mount};
})(globalThis);
