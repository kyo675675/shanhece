/* 山河輿圖 — presentation reads the current village and round, never advances time. */
window.SHMap=(()=>{
const A=SHAtlas,$=id=>document.getElementById(id),e=v=>escapeHtml(String(v)),clamp=(n,a,b)=>Math.max(a,Math.min(n,b));
const modes=['地形','商業','軍事','勢力','情報'],colors=['#c8baa1','#ffd47e','#72d3bc','#9abbed','#ccace5','#ff9276','#ace48a','#edb87b','#b0daef','#d7a2a4','#f0bdce','#83c9cd','#daac72'];
const root=document.createElement('div');root.id='atlas';root.hidden=true;document.body.append(root);
root.innerHTML=`<header><h1>山河輿圖</h1>${modes.map((n,i)=>`<button data-mode="${i}">${n}</button>`).join('')}<input id="atFind" placeholder="搜尋城鎮、村莊" list="atNames" aria-label="搜尋地圖"><datalist id="atNames"></datalist><button id="atGo">定位</button><button id="atClose">返回領地　×</button></header>
<main><canvas id="atCanvas"></canvas><div class="mapbox"><canvas id="miniAtlas" width="368" height="204"></canvas></div><aside id="atPanel"></aside><div id="atTip" hidden></div>
<footer><button id="atHome">本村</button><button id="atAll">全境</button><button id="atMinus">－</button><button id="atPlus">＋</button><span id="atMsg"></span><button id="atTurn">完成回合</button><button id="atSites">村址</button><button id="atArmy">隊伍</button><button id="atStar">收藏</button><select id="atDetail" aria-label="輿圖畫質"><option>高畫質</option><option>標準</option><option>低負載</option><option>靜態</option></select></footer></main>`;
const canvas=$('atCanvas'),c=canvas.getContext('2d'),mini=$('miniAtlas'),mc=mini.getContext('2d'),panel=$('atPanel'),tip=$('atTip');
let W,H,k,x,y,mode=0,selected='',page='',hits=[],drag=null,raf=0,viewState,units=[],markers=[],routePreview=null,cluster=[],pending=false;
const storage=(key,value)=>{try{if(value!==undefined)localStorage.setItem('sh270_'+key,JSON.stringify(value));else return JSON.parse(localStorage.getItem('sh270_'+key))}catch{}};
$('atDetail').selectedIndex=storage('detail')??(matchMedia('(prefers-reduced-motion: reduce)').matches?3:1);
const motion=new Map(),animated=()=>quality()<2&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
const quality=()=>$('atDetail').selectedIndex, visible=()=>!root.hidden;
const img=src=>{const a=new Image();a.onload=queue;a.src='assets/atlas/'+src+'.webp';return a},overview=img('overview'),tiles={};
const P={};
// Control points on original illustrated relief (900 x 500). They never enter travel calculations.
function pins(prefix,coords){coords.forEach(([a,b],i)=>P[prefix+String(i+1).padStart(2,'0')]=[a,b])}
pins('C',[[636,161],[644,177],[614,176],[658,177],[661,162],[644,145],[639,198],[668,182],[683,161],[568,206]]);
pins('N',[[656,114],[630,126],[543,71],[620,137],[723,106],[751,58]]);
pins('S',[[690,210],[737,273],[701,211],[674,227],[688,240],[681,255],[641,274],[615,305]]);
pins('W',[[396,120],[491,132],[373,147],[284,120],[197,156],[321,210],[447,135]]);
pins('E',[[734,170],[808,188],[747,241],[574,329],[542,442]]);
pins('A',[[594,190],[581,199],[590,219],[579,85],[604,117],[716,123],[746,88],[686,201],[616,249],[599,273],[405,108],[339,122],[322,244],[379,261],[433,278],[285,280],[344,321],[258,118],[230,98],[317,115],[153,189],[100,178],[167,217],[116,144],[193,240],[463,207],[542,162],[439,216],[526,196],[541,253],[560,251],[523,260],[572,241]]);
for(const q of A.sites){const b=A.fixed[q.anchor],p=P[q.anchor];P[q.id]=[p[0]+(q.lon-b.lon)*9,p[1]-(q.lat-b.lat)*9]}
const towns=()=>Object.values(GameState.towns).filter(t=>!t.hidden&&P[t.id]),home=(s=GameState)=>A.home(s),origin=()=>P[home().id];
const ownId=()=> 'V'+m02Seat(),by=id=>markers.find(m=>m.id===id);
function pointAlong(path,f){
 const lens=path.slice(1).map(([a,b],i)=>Math.hypot(a-path[i][0],b-path[i][1]));
 let d=clamp(f,0,1)*lens.reduce((s,n)=>s+n,0);
 for(let i=0;i<lens.length;i++){if(d<=lens[i])return path[i].map((a,j)=>a+(path[i+1][j]-a)*d/(lens[i]||1));d-=lens[i]}return path.at(-1)
}
function journey(s,id,from){
 const h=home(s),dest=P[id];if(!dest)return [P[h.id]];
 if(!from&&id===h.anchor)return [P[h.id],dest];
 return [...(P[from]?[]:[P[h.id]]),...A.route(P[from]?from:h.anchor,id).map(n=>P[n]).filter(Boolean)]
}
function unitRow(p,s,cv){
 const back=cv?p.status==='returning':p.returning,kind=p.mission?.kind,local=cv?false:inVillage(p);
 const dest=cv?p.townId:p.mapTarget||p.city34||p.campId||p.mission?.target;
 const target=!cv&&['scout','campaign','hunt','garrison','collect','supply','retake'].includes(kind)&&!p.city34?P['!'+dest]:null;
 let path=local?[P[home(s).id]]:target?[P[home(s).id],target]:journey(s,dest,back?null:p.mapFrom);
 if(back)path.reverse();
 const remain=cv?Math.max(0,p.remDays||0):Math.max(0,(p.arrival||s.day)-s.day);
 const length=cv?p.legDays||remain:p.mission?.duration;
 const progress=local?0:cv&&(p.staying||p.status==='arrived')?1:clamp(1-remain/(length||1),0,1);
 const speed=cv?m02In(s,()=>p.staying?1:((p.horses||0)>=1+(p.porters||0)+(p.guards||0)?1.15:1)*(1+tech32('trade',[[1,15],[5,10],[10,15]])+skill32(officer32(p.leaderId),'商路')+buff32('trade','routes',.2))):1;
 const eta=Math.ceil(remain/speed),name=cv?'商隊 '+p.id:p.partyName||p.partyId;
 const label=back?'返村':local?'駐村':cv?(p.staying?'休整':p.status==='arrived'?'抵達':'赴')+(s.towns[dest]?.name||''): (dutyNames[kind]||'軍務')+' · '+(target?by('!'+dest)?.name||dest:s.towns[dest]?.name||p.targetName||p.position||'');
 return {id:'U'+batKey(p),name,p,s,cv,path,progress,eta,label,pos:pointAlong(path,progress),type:cv?'trade':'army',color:cv?'#ffcf75':'#9ddae8'}
}
function rebuild(){
 markers=towns().map(t=>({id:t.id,name:t.name,pos:P[t.id],type:t.seat?'capital':'town',t,color:colors[t.realm]||colors[0]}));
 for(const s of m02States())markers.push({id:'V'+m02Seat(s),name:'P'+m02Seat(s)+' · '+home(s).ref+'村址',pos:P[home(s).id],type:'village',color:'#94f5bb',s});
 if(page==='sites'||page==='group'&&cluster.some(id=>id.startsWith('AS-V')))for(const q of A.sites)if(A.available(q,GameState)&&q.id!==home().id)markers.push({id:q.id,pos:P[q.id],name:q.ref,type:'site',q,color:'#fff5b9'});
 const local=[2,4].includes(mode)||GameState.enemyWorld?localTargets():[];const owned=GameState.siegeWorks?.sites||{};
 for(const id of new Set([...local.map(a=>a.id),...Object.keys(owned)])){
  const i=Number(id.slice(1))||1,b=origin(),a=i*2.4;
  P['!'+id]=id==='N01'?[651,123]:[b[0]+Math.cos(a)*(14+i%7),b[1]+Math.sin(a)*(12+i%9)];
  markers.push({id:'!'+id,key:id,name:BANDIT_CAMPS_BASE.find(x=>x.id===id)?.name||owned[id]?.name||(id.startsWith('R')?'游軍 ':'邊境軍 ')+id,type:'camp',pos:P['!'+id],color:owned[id]?'#9fe3af':'#fd9575'})
 }
 units=m02AllUnits().filter(p=>batOwner(p)===m02Seat()||batOperator(p)===batWorld().actor).map(p=>unitRow(p,m02Find(p)||GameState,!!p.cargo));
 markers.push(...units);
 $('atNames').innerHTML=markers.map(m=>'<option value="'+e(m.name)+'"></option>').join('');
}
const minScale=()=>Math.min(W/900,H/500),maxScale=()=>minScale()*48;
function bounds(){
 k=clamp(k,minScale(),maxScale());
 x=clamp(x,Math.min(450,W*.35/k),900-Math.min(450,W*.35/k));
 y=clamp(y,Math.min(250,H*.35/k),500-Math.min(250,H*.35/k))
}
const screen=([a,b])=>[(a-x)*k+W/2,(b-y)*k+H/2],world=(a,b)=>[x+(a-W/2)/k,y+(b-H/2)/k];
function center(pos,z){if(z)k=minScale()*z;[x,y]=pos;x+=Math.min(155,W*.13)/k;bounds();queue()}
function zoom(r,a=W/2,b=H/2){const [u,v]=world(a,b);k=clamp(k*r,minScale(),maxScale());x=u-(a-W/2)/k;y=v-(b-H/2)/k;bounds();queue()}
function size(){
 const old=W?k/minScale():1;W=canvas.clientWidth;H=canvas.clientHeight;
 const d=quality()>=2?1:Math.min(devicePixelRatio,quality()?1.5:2);
 canvas.width=W*d;canvas.height=H*d;c.setTransform(d,0,0,d,0,0);k=old*minScale();bounds();queue()
}
function queue(){if(!visible()||raf)return;raf=requestAnimationFrame(draw)}
function line(path,col,width=1,dash=[]){
 c.strokeStyle=col;c.lineWidth=width;c.setLineDash(dash);c.beginPath();path.forEach((p,i)=>i?c.lineTo(...screen(p)):c.moveTo(...screen(p)));c.stroke();c.setLineDash([])
}
function circle(a,b,r,fill,stroke){c.beginPath();c.arc(a,b,r,0,2*Math.PI);c.fillStyle=fill;c.fill();if(stroke){c.strokeStyle=stroke;c.lineWidth=1.5;c.stroke()}}
function ground(){
 c.fillStyle='#0c2428';c.fillRect(0,0,W,H);
 const [l,t]=screen([0,0]);
 if(overview.naturalWidth)c.drawImage(overview,l,t,900*k,500*k);
 if(quality()<2&&k>1)for(let i=0;i<16;i++){
 const a=l+i%4*225*k,b=t+Math.floor(i/4)*125*k;
 if(a>W||b>H||a+225*k<0||b+125*k<0)continue;
 const tile=tiles[i]??=img('asia-'+i);if(tile.naturalWidth)c.drawImage(tile,a,b,225*k+.5,125*k+.5)
 }
 c.fillStyle=mode===3?'#08191f80':'#091d2160';c.fillRect(l,t,900*k,500*k);
 if(overview.naturalWidth)mc.drawImage(overview,0,0,368,204);
 mc.strokeStyle='#ffe7a7';mc.lineWidth=3;const [a,b]=world(0,0);mc.strokeRect(a*368/900,b*204/500,W/k*368/900,H/k*204/500)
}
const radii={};
for(const [id,p] of Object.entries(P))if(A.fixed[id])radii[id]=Math.min(18,...Object.keys(A.fixed).filter(v=>v!==id).map(v=>.46*Math.hypot(P[v][0]-p[0],P[v][1]-p[1])));
function paint(m,a,b,r){
 const col=m.color;
 c.save();c.translate(a,b);c.strokeStyle=col;c.lineWidth=1.5;c.fillStyle='#102325';
 if(m.type==='capital'||m.type==='town'){
  c.beginPath();c.moveTo(-r,r);c.lineTo(-r,-r*.2);c.lineTo(0,-r);c.lineTo(r,-r*.2);c.lineTo(r,r);c.closePath();c.fill();c.stroke();c.fillStyle=col;c.fillRect(-2,0,4,r);
  if(m.t.seat){c.fillRect(-r-2,-r*.25,2*r+4,2);c.fillRect(-1,-r-5,2,6);c.fillRect(0,-r-5,6,3)}
 }else if(m.type==='site'){circle(0,0,8,'#244d35',col);c.fillStyle=col;c.fillRect(-5,-1,10,2);c.fillRect(-1,-5,2,10)}
 else{circle(0,0,r+3,'#122526',col);c.textAlign='center';c.fillStyle=col;c.font='bold 13px serif';c.fillText(({trade:'商',army:'軍',village:'村',camp:'寨'})[m.type],0,5)}
 c.restore()
}
function draw(now){
 raf=0;if(!visible())return;hits=[];ground();const z=k/minScale(),sel=by(selected);
 if(mode===3||sel?.t)for(const m of markers.filter(m=>m.t&&(mode===3||m===sel)))circle(...screen(m.pos),radii[m.id]*k,m.color+'42',m.color+'99');
 if(mode===1||mode===2||z>5)for(const [a,edges] of Object.entries(ROAD_MAP))for(const b of Object.keys(edges))if(a<b&&P[a]&&P[b])line([P[a],P[b]],mode===1?'#ffe7aa99':'#ffefbd52',1.3,[4,4]);
 for(const s of m02States())line([P[home(s).id],P[home(s).anchor]],'#acecca',1.5,[3,3]);
 const path=routePreview;
 if(path?.length>1){
 line(path,'#19241fba',5);line(path,'#ffe2a1',2.3,[8,5]);
 if(animated()&&!sel.p){circle(...screen(pointAlong(path,(now%3200)/3200)),4,'#fff8cc','#996b32');queue()}
 }
 const boxes=[],groups=[];
 const shown=markers.filter(m=>m===sel||m.t||m.s&&m.type==='village'||m.q||m.type==='camp'&&[2,4].includes(mode)||m.p&&(!mode||mode===1&&m.cv||mode===2&&!m.cv||mode===4));
 shown.sort((a,b)=>Number(b===sel)-Number(a===sel)||Number(!!b.q)-Number(!!a.q)||Number(b.type==='village')-Number(a.type==='village')||Number(!!b.t?.seat)-Number(!!a.t?.seat));
 for(const m of shown){
 let pos=m.pos;
 const prev=m.p&&motion.get(m.id);
 if(prev&&animated()){
  const f=clamp((now-prev.start)/720,0,1);
  if(f<1){pos=prev.pos.map((v,j)=>v+(m.pos[j]-v)*f*f*(3-2*f));queue()}else motion.delete(m.id)
 }
 const [a,b]=screen(pos);if(a< -24||a>W+24||b< -24||b>H+24)continue;
 const group=groups.find(g=>(g.a-a)**2+(g.b-b)**2<(z<3?17:14)**2);
 if(group){group.ms.push(m);continue}groups.push({a,b,ms:[m]})
 }
 for(const {a,b,ms} of groups){
 const m=ms[0],important=m===sel||m.t?.seat||m.q||m.type==='village',r=m.t?.seat?9:important?7:5;
 if(m===sel)circle(a,b,16,'#f3cd6855','#fff2bc');
 paint(m,a,b,r);
 if(ms.length>1){circle(a+10,b-9,8,'#a65732');c.fillStyle='white';c.font='bold 11px sans-serif';c.textAlign='center';c.fillText(ms.length,a+10,b-5)}
 hits.push({a,b,ms});
 if(!important&&z<2.2&&!m.p)continue;
 let label=mode===3&&m.t?.seat?REALMS[m.t.realm]:m.name;
 if(mode===1&&m.t&&z>4)label+=' · '+m.days+'日';
 if(m.p&&z>3)label+=' · '+m.eta+'日';
 c.font=(important?'bold 15':'13')+'px "Microsoft JhengHei",sans-serif';const w=c.measureText(label).width+12,u=a-w/2,v=b+14;
 if(m!==sel&&boxes.some(([l,t,h])=>v<t+23&&v+23>t&&u<l+h&&u+w>l))continue;
 boxes.push([u,v,w]);c.fillStyle='#0c1c1ddd';c.fillRect(u,v,w,22);c.textAlign='center';c.fillStyle=important?'#ffe5ab':'#f9f6e6';c.fillText(label,a,v+16);
 hits.push({a,b,ms,box:[u,v,w]})
 }
}
function msg(s){$('atMsg').textContent=s}
function act(label,cmd,id='',main=false){return '<button class="'+(main?'atAction':'')+'" data-cmd="'+cmd+'" data-id="'+e(id)+'">'+e(label)+'</button>'}
const marks=()=>storage('stars'+m02Seat())||[];
function list(ms){return '<div class="atList">'+ms.map(m=>act(m.name,'pick',m.id)).join('')+'</div>'}
function render(){
 rebuild();const s=GameState,h=home(),m=by(selected),t=m?.t;
 routePreview=m?.path||(t?journey(s,t.id):m?.key?[origin(),m.pos]:null);
 if(mode===1)for(const pin of markers)if(pin.t)pin.days=m02HomeDays(pin.t);
 root.querySelectorAll('[data-mode]').forEach(b=>b.classList.toggle('on',+b.dataset.mode===mode));
 let html='<small>第 '+s.day+' 回合　／　P'+m02Seat()+'　'+e(REALMS[s.atlas.realmId])+'</small>';
 msg('拖曳平移　滾輪縮放　點選標記查看詳情');
 if(page==='sites'){
 html+='<h2>'+(s.atlas.chosen?'遷移村莊':'選擇出生地')+'</h2><small>目前村址 · '+h.ref+'　鄰近 '+e(s.towns[h.anchor].name)+'</small><section>選取本國空置村址。每座城鎮只接一村，遷村後保留村內人口、建築和物資。</section>';
 if(!s.atlas.chosen)html+='<section class="atNote">初次遊玩建議選安邑，鄰近平陽縣城。<br>① 點下方村址或圖上＋號<br>② 按「在此立村」進入村莊<small>直接返回領地會採用目前村址。日後可從「山河」遷村。</small></section>';
 if(m?.q||selected===ownId()){
 const q=m?.q||h;html+='<h2>'+q.ref+'</h2>鄰近 '+e(s.towns[q.anchor].name)+'<br>'+act(s.atlas.chosen?'確認遷往此處':'在此立村','settle',q.id,true)
 }
 html+='<section>可選村址'+list(markers.filter(v=>v.q))+'</section>'+act(s.atlas.chosen?'取消遷村':'保留目前村址','stay');
 }else if(page==='army'||page==='stars'||page==='group'){
 const rows=page==='army'?units:page==='stars'?markers.filter(v=>marks().includes(v.id)):cluster.map(by).filter(Boolean);
 html+='<h2>'+({army:'麾下隊伍',stars:'收藏位置',group:'附近標記'})[page]+'</h2>'+rows.map(r=>'<section>'+act(r.name,'pick',r.id)+'<small>'+e(r.label||r.t?.region||'')+(r.p&&r.eta?' · 尚餘 '+r.eta+' 回合':'')+'</small></section>').join('')+(!rows.length?'<section>尚無紀錄</section>':'')+act('返回','back')
 }else if(m){
 html+='<div class="rowmap"><h2>'+e(m.name)+'</h2>'+(!m.p&&!m.key?act(marks().includes(m.id)?'★':'☆','star',m.id):'')+'</div>';
 if(t){
 const r=A.route(h.anchor,t.id),days=m02HomeDays(t);
 html+='<small>'+e(REALMS[t.realm]||t.region)+(t.seat?' · 國都':'')+'　'+t.id+'</small>';
 if(mode===3)html+='<section>城鎮所屬　'+e(REALMS[t.realm])+'<small>領域跟隨城鎮易主，範圍固定。</small></section>';
 if(mode===1||mode===4){
 const data=readMarket(t);
 html+='<section>商路情報　'+(data?'第 '+data.day+' 回合':'尚未取得')+'<small>物產 · '+e(getTownSpecialtyLabel(t))+'</small>';
 if(data)html+=Object.entries(data.items||{}).filter(([id,v])=>ITEMS[id]&&v.stock>0).slice(0,5).map(([id,v])=>'<small>'+e(ITEMS[id].name)+'　買 '+v.buy+'／售 '+v.sell+' 文</small>').join('');
 html+='</section>'
 }
 html+='<section>商隊單程基準　'+days+' 回合<small>'+e(h.ref+' → '+r.map(id=>s.towns[id]?.name).join(' → '))+'</small><small>路線供定位，實際耗時依隊伍與任務結算。</small></section>';
 const war=s.nationWar?.active;if(war?.target===t.id)html+='<p class="atNote">國戰 · '+e(war.phase)+'</p>';
 html+=tradeBanned(t)||closedMarket()?'<small>目前禁止通商</small>':act('商隊派遣','trade',t.id,true);
 html+=act('商路情報','market',t.id);
 if(!s.tradePostLevels.length)html+='<small>派遣商隊前須先興建村口商棧。</small>';
 if(mode===2||mode===4){
 html+='<section>軍事任務<small>選擇軍隊後由行軍司確認出發。</small>';
 if(friendlyTown(t)&&!tradeBanned(t))html+=act('率軍前往','order','town_'+t.id);
 if(targets34().includes(t))html+=act('攻城 · 基準 '+t.dist+' 回合','order','city_'+t.id);
 html+=act('行軍司','missions')+'</section>'
 }
 const neighbors=Object.keys(ROAD_MAP[t.id]||{}).map(by).filter(Boolean);if(neighbors.length)html+='<section>相鄰交通節點'+list(neighbors)+'</section>';
 }else if(m.key){
 const id=m.key;html+='<small>斥候掌握 '+intelLevel(id)+'／5</small><section>'+e(intelText(id))+'</section>';
 if(localTargets().some(v=>v.id===id))html+=act('派遣斥候','order','scout_'+id);
 if(id.startsWith('B')&&ecologyCampActive(id))html+=act('剿匪','order','campaign_'+id);
 if(id.startsWith('R')&&intelLevel(id))html+=act('追剿','order','hunt_'+id);
 if(s.siegeWorks?.sites?.[id])html+=act('駐軍','order','garrison_'+id);
 html+=act('行軍司','missions')
 }else if(m.p){
 html+='<section>'+e(m.label)+'<div class="atBar"><i style="width:'+Math.round(m.progress*100)+'%"></i></div>'+(m.eta?'預估剩餘 '+m.eta+' 回合<br>第 '+(s.day+m.eta)+' 回合抵達或完成':'目前無移動倒數')+'</section><small>所屬 P'+batOwner(m.p)+' · 指揮 P'+batOperator(m.p)+'</small>';
 html+=act(m.cv?'商貿司':'兵部',m.cv?'cv':'dept');
 if(batOperator(m.p)===batWorld().actor&&(m.p.status==='arrived'||m.p.state==='active'&&m.p.mission?.kind==='town'))html+=act('到站操作','visit',batKey(m.p));
 if(m.p.state==='decision'&&batOperator(m.p)===batWorld().actor)html+=act('待決軍令','decision',batKey(m.p))
 }else{
 html+='<section>鄰近 '+e(s.towns[home(m.s).anchor].name)+'</section>';
 if(m.s===s)html+=act('返回村莊','close')+act('選擇村址','sites')+act('村口交易所','exchange');
 else html+=act('村莊互助','cooperate')
 }
 }else{
 html+='<h2>'+modes[mode]+'總覽</h2><small>'+towns().length+' 個城鎮　'+m02States().length+' 座玩家村莊</small>';
 if(mode===3)html+='<section>'+REALMS.slice(1).map((name,i)=>{const cap=markers.find(v=>v.t?.seat&&v.t.realm===i+1);return cap?'<div style="border-left:4px solid '+colors[i+1]+';padding-left:7px">'+act(name,'pick',cap.id)+'</div>':''}).join('')+'</section>';
 else if(mode===2||mode===4)html+='<section>軍事據點'+list(markers.filter(v=>v.key))+act('行軍司','missions')+'</section>';
 else html+='<section>國都速覽'+list(markers.filter(v=>v.t?.seat))+'</section>';
 html+=act('本村','pick',ownId())+act('選擇村址','sites')
 }
 panel.innerHTML=html;panel.scrollTop=0;queue()
}
function choose(id,focus=true){
 const m=by(id);if(!m)return msg('目前沒有這個點位');
 if(m.q)page='sites';else if(page!=='sites'||id!==ownId())page='';
 selected=id;if(focus)center(m.pos,Math.max(k/minScale(),m.q?18:7));render()
}
function sites(){page='sites';selected=ownId();center(origin(),12);render()}
function settle(id){
 const s=GameState,q=A.sites.find(x=>x.id===id);
 if(!q||!batOrder(null))return;
 if(q.id!==home().id){
 if(!A.available(q,s))return msg('此地已佔用或不屬本國');
 if(s.caravans.length||s.moored?.length||militaryParties().some(p=>!inVillage(p))||s.raidState?.active||s.pendingHarvestQueue?.length)return msg('請先讓隊伍返村並處理敵襲、收成');
 if(s.atlas.chosen&&!confirm('確認遷往'+q.ref+'？原村址將釋出。'))return;
 }
 if(!s.atlas.chosen||s.atlas.site!==id)addLog('【山河輿圖】'+(s.atlas.chosen?'遷村':'立村')+' · '+q.ref,'good');
 s.atlas.site=id;s.atlas.chosen=true;page='';selected=ownId();updateAllUI();close()
}
function close(){
 if(!visible())return;
 if(GameState===viewState&&GameState.atlas)GameState.atlas.chosen=true;
 storage('camera'+m02Seat(),[x,y,k/minScale(),mode]);root.hidden=true;tip.hidden=true;drag=null;pending=false
}
function open(which,id){
 if(!GameState?.atlas||$('modalBackdrop').classList.contains('open'))return;
 motion.clear();root.hidden=false;viewState=GameState;page='';selected=id||'';
 const prev=storage('camera'+m02Seat());x=prev?.[0]??450;y=prev?.[1]??250;mode=which??prev?.[3]??0;
 size();k=(prev?.[2]||1)*minScale();bounds();render();
 if(id&&by(id))choose(id);else if(!GameState.atlas.chosen&&which==null)sites()
}
function order(code){
 const valid=ready34().filter(p=>batOperator(p)===batWorld().actor&&(code.startsWith('city_')||dutyOptions(p).some(o=>o.kind+'_'+o.id===code)));
 if(!valid.length)return msg('沒有符合任務條件的待命軍隊，請先至兵部編隊');
 const opts=valid.map(p=>'<option value="'+e(p.partyId)+'">'+e(p.partyName||p.partyId)+' · '+localPeople(p)+' 人 · 糧 '+Math.floor(packFood(p.supplies))+' 份</option>').join('');
 close();openModal('行軍司 · '+e(by(selected)?.name||'出征'),'<p>確認軍令後即依現有行程規則執行。</p><select id="atOrderUnit">'+opts+'</select>','<button onclick="closeModal()">取消</button><button id="atOrderSend">確認出征</button>');
 $('atOrderSend').onclick=()=>{const id=$('atOrderUnit').value;if(!valid.some(p=>p.partyId===id||String(p.partyId)===id))return;closeModal();send34(code,id)};
}
panel.onclick=ev=>{
 const b=ev.target.closest('[data-cmd]');if(!b||GameState!==viewState)return;
 const {cmd,id}=b.dataset;
 
 if(cmd==='pick')return choose(id);
 if(cmd==='sites')return sites();
 if(cmd==='settle'||cmd==='stay'&&!GameState.atlas.chosen)return settle(id||home().id);
 if(cmd==='stay'||cmd==='back'){page='';selected='';return render()}
 if(cmd==='star'){const a=marks();storage('stars'+m02Seat(),a.includes(id)?a.filter(v=>v!==id):[...a,id]);return render()}
 if(cmd==='order')return order(id);
 if(cmd==='trade'&&(!GameState.towns[id]||tradeBanned(GameState.towns[id])||closedMarket()))return msg('目的地已禁運');
 close();
 if(cmd==='trade'||cmd==='cv'||cmd==='market'||cmd==='exchange'){
 if(cmd==='trade')activeCaravanSetupDraft.townId=id;
 if(cmd==='market'){activeIntelTownId=id;marketItem=GameState.towns[id]?.specialtyItems?.[0]||'rice'}
 activeTradeSubTab=cmd==='market'?'intel':cmd==='exchange'?'exchange':'caravan';switchHub('trade');renderHubContent();
 $('cvTownSel')?.scrollIntoView({block:'center'})
 }else if(cmd==='missions'||cmd==='dept'){marchTab34=1;switchHub('military');selectMilitaryTab(cmd)}
 else if(cmd==='cooperate')batPanel();
 else if(cmd==='visit')openCaravanTownModal(id);
 else if(cmd==='decision'){const p=partyById(id);if(p&&batOrder(p))requestOrders(p)}
};
root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=+b.dataset.mode;page='';if(by(selected)?.key&&![2,4].includes(mode))selected='';render()});
$('atTurn').onclick=()=>{
 if(viewState!==GameState||$('modalBackdrop').classList.contains('open'))return;
 if(!GameState.atlas.chosen)return msg('請先確認村址，或返回領地採用預設村址');
 const prev=units,day=GameState.day;
 advanceOneDay();
 if(!visible()||viewState!==GameState)return;
 if($('modalBackdrop').classList.contains('open'))return close();
 render();motion.clear();
 if(animated()&&day!==GameState.day)for(const u of prev)motion.set(u.id,{pos:u.pos,start:performance.now()});
};
$('atClose').onclick=close;$('atSites').onclick=sites;$('atHome').onclick=()=>choose(ownId());
$('atAll').onclick=()=>{page='';selected='';x=450;y=250;k=minScale();render()};
$('atPlus').onclick=()=>zoom(1.45);$('atMinus').onclick=()=>zoom(1/1.45);
$('atArmy').onclick=()=>{page='army';render()};$('atStar').onclick=()=>{page='stars';render()};
$('atDetail').onchange=()=>{storage('detail',quality());size()};
function find(){
 const q=$('atFind').value.trim().toLowerCase();if(!q)return;
 const m=markers.find(v=>v.id.toLowerCase()===q||v.name.toLowerCase()===q)||markers.find(v=>v.name.toLowerCase().includes(q));
 if(!m)return msg('找不到符合的地點');if(m.key)mode=4;choose(m.id)
}
$('atGo').onclick=find;$('atFind').onchange=find;
root.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target===$('atFind'))find();ev.stopPropagation()});
document.addEventListener('keydown',ev=>{
 if(!GameState?.atlas||$('modalBackdrop').classList.contains('open'))return;
 if(visible()&&ev.key==='Escape'){ev.preventDefault();close();return}
 if(!ev.ctrlKey&&!ev.metaKey&&!ev.altKey&&ev.code==='KeyM'&&!ev.target.closest('input,textarea,select,[contenteditable]')){ev.preventDefault();visible()?close():open()}
},true);
function at(ev){const box=canvas.getBoundingClientRect();return [ev.clientX-box.left,ev.clientY-box.top]}
function hit(a,b){return hits.find(h=>!h.box&&Math.hypot(h.a-a,h.b-b)<15)||hits.find(h=>h.box&&a>=h.box[0]&&a<=h.box[0]+h.box[2]&&b>=h.box[1]&&b<=h.box[1]+22)}
canvas.onwheel=ev=>{ev.preventDefault();tip.hidden=true;zoom(Math.exp(-clamp(ev.deltaY,-160,160)*.0025),...at(ev))};
canvas.onpointerdown=ev=>{if(ev.button)return;canvas.setPointerCapture(ev.pointerId);drag={p:at(ev),x,y,moved:false};tip.hidden=true};
canvas.onpointermove=ev=>{
 const [a,b]=at(ev);if(drag){const dx=a-drag.p[0],dy=b-drag.p[1];if(Math.hypot(dx,dy)>4)drag.moved=true;if(drag.moved){x=drag.x-dx/k;y=drag.y-dy/k;bounds();queue()}return}
 const h=hit(a,b);canvas.style.cursor=h?'pointer':'grab';tip.hidden=!h;if(!h)return;
 tip.textContent=h.ms.map(m=>m.name+(m.t?' · '+REALMS[m.t.realm]:m.label?' · '+m.label:'')).join('\n');tip.style.left=Math.min(W-270,a+15)+'px';tip.style.top=Math.max(0,Math.min(H-tip.offsetHeight-4,b+18))+'px'
};
canvas.onpointerleave=()=>tip.hidden=true;canvas.onpointercancel=()=>drag=null;
canvas.onpointerup=ev=>{
 const click=drag&&!drag.moved;drag=null;if(!click)return;
 const h=hit(...at(ev));if(!h){if(page!=='sites'){page='';selected='';render()}return}
 if(h.ms.length===1)return choose(h.ms[0].id,false);
 cluster=h.ms.map(m=>m.id);page='group';selected='';render()
};
mini.onclick=ev=>{const r=mini.getBoundingClientRect();center([900*(ev.clientX-r.left)/r.width,500*(ev.clientY-r.top)/r.height],Math.max(4,k/minScale()))};
window.addEventListener('resize',()=>{if(visible())size()});
const refresh=updateAllUI;
updateAllUI=function(...args){
 const result=refresh.apply(this,args);
 if(!GameState||m02Ticking||m02Silent)return result;
 if(visible()&&viewState!==GameState){root.hidden=true;tip.hidden=true}
 if(visible()&&$('modalBackdrop').classList.contains('open'))close();else if(visible())render();
 if(GameState.atlas&&!GameState.atlas.chosen&&GameState.day===1&&!pending&&!visible()){
 const s=GameState;pending=true;queueMicrotask(()=>{pending=false;if(s===GameState&&!s.atlas.chosen&&!visible()&&!$('modalBackdrop').classList.contains('open'))open()})
 }
 return result
};
return {open,close,visible}
})();
