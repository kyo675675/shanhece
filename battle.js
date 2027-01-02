/* 山河策 · 行陣。戰術輪只使用輸入快照、軍令與亂數種子。畫筆有獨立的亂數來源。 */
(() => {
'use strict';
const W=1672,H=941, PI=Math.PI,TAU=PI*2;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function random(seed) {
  let x=Number(seed)|0;
  return ()=>{ x=x+0x6d2b79f5|0; let t=Math.imul(x^x>>>15,x|1);
    t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296 };
}

function path(c,fill,...a){
  c.fillStyle=fill;c.beginPath();c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  c.closePath();c.fill();
}
function oval(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fill();
}
function line(c,color,width,...a){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);c.stroke();
}
function wash(c,y,yy,...colors){
  const g=c.createLinearGradient(0,y,0,yy);
  colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
}
// 同一區段兵力先按兵種匯總，不按畫面兵偶逐一擲骰。
const TYPES=['inf','pike','cav','bow','siege','gun'], UNIT=['刀盾','長槍','騎兵','弓手','器械','火銃'],
 FORMS={line:['方圓','盾兵在前，正面迎擊'],wedge:['鋒矢','突擊增傷，防護下降'],wing:['雁行','弓騎展翼，步兵近戰減弱']},
 SKILLS={rush:['突擊',35,'兩輪強攻，提升近戰與破門'],guard:['結盾',25,'三輪守備，減傷四成'],volley:['齊射',40,'弓手即刻加射一輪'],drum:['振軍',42,'擊鼓恢復 12 點士氣']};
const sum=s=>TYPES.reduce((n,k)=>n+s[k],0);
function side(cfg,def){
  let men={}; for(let k of TYPES)men[k]=Math.max(0,Math.trunc(cfg[k]||0));
  const count=sum(men);
  return {deployment:cfg.deployment,men,count,initial:count,def,arts:cfg.doctrine||{},powder:cfg.powder||0,skill:clamp(cfg.skill??60,0,cfg.doctrine?115:100),tech:clamp(cfg.tech||0,0,5),
    mood:clamp(cfg.morale??80,1,100),stance:'line',qi:42,lossFloat:0,climb:0,credit:0,first:true,
    guard:0,rush:0,volley:0,cool:0,shots:14,
    ammo:Math.max(0,Math.floor(cfg.ammo??men.gun*5)),
    power:Object.fromEntries(TYPES.map(k=>[k,clamp(Number(cfg.power?.[k]??1),0,20)]))};
}
// 新版戰局明記 rules。無版本的舊戰報仍逐輪執行原公式。
const ORDER=['inf','pike','bow','cav','gun','siege'];
const COUNTER=[[0,15,30,-15,-20,15],[-10,0,-20,40,-15,15],[-30,30,0,-20,15,15],[20,-30,40,0,30,50],[30,20,-10,-20,0,15],[30,30,10,-30,10,0]];
const MACHINES={
 ladder:['攻城梯',8,0,2,8,'wall'],ram:['衝車',20,2,4,20,'gate'],tower:['攻城塔',40,4,8,24,'wall'],
 catapult:['投石車',30,4,5,25,'range'],ballista:['床弩',20,5,4,15,'range'],
 trebuchet:['重型投石機',60,8,10,45,'range'],engineer:['工程器械',15,3,3,12,'gate']
};
function frontLine(b,s,j){
 const l=s.lanes[j],f=blank();
 l.firing=0;l.ram=false;l.crews=blank();l.hold=0;
 // 按原編成分配防區的接敵位置。後隊仍在原線，輪末補員。
 const room=b.wall?(j===1?40:20)*b.tier:Infinity;
 let left=room,weight=l.count;
 for(const k of ['siege',...TYPES.filter(k=>k!=='siege')]){
  const n=l.men[k];
  f[k]=Math.min(n,left,k==='siege'&&b.wall?Math.min(20,left):Math.ceil(left*n/Math.max(1,weight))||0);
  left-=f[k];weight-=n;
 }
 l.front=f;l.hold=l.count-sum(f);
}
function engines(b,s,l,j,active){
 const S=s.arts.S||0,gate=j===1&&b.wall&&!s.def;
 let breach=0,wall=0,places=j===1||!b.wall||s.def?2:1;
 const canShoot=b.dist>=2&&b.dist<=4;
 const pieces=Math.min(Math.floor(Math.min(l.art,active('siege'))/5),b.maxWall?places:Infinity);
 const fire=canShoot?Math.min(pieces,Math.floor(s.ammo/5)):0;
 l.firing=fire;s.cannonShots+=fire;s.reserve=Math.max(0,s.reserve-fire*5);s.ammo-=fire*5;places-=fire;
 if(fire&&b.wall&&!s.def&&j!==1){
  // 側翼砲火只削該段牆防，絕不疊對人與城門傷害。
  l.shell=fire*5*s.cannonPower*3.6*(1+(S>=9?.06:0)+(S>=10?.12:0));
 }
 if(gate&&fire)breach=fire*5*s.cannonPower*3.6*(1+(S>=3?.05:0)+(S>=9?.06:0));
 if(!s.def&&b.wall){
  let near=1;
  for(const k of Object.keys(MACHINES)){
   const [,,,staff,dmg,pos]=MACHINES[k],remote=pos==='range';
   if(!s.kit[k]||remote&&(!places||!canShoot)||!remote&&(!near||b.dist>0||(pos==='gate')!==(j===1)))continue;
   const hands={siege:Math.max(0,active('siege')-l.art),inf:active('inf'),pike:active('pike')};
   const qty=Math.min(remote?places:near,s.kit[k]-(s.used[k]||0),Math.floor(Object.values(hands).reduce((a,x)=>a+x,0)/staff));
   if(!qty)continue;
   let n=staff*qty;
   for(const key of Object.keys(hands)){const q=Math.min(hands[key],n);l.crews[key]+=q;n-=q}
   s.used[k]=(s.used[k]||0)+qty;
   const power=qty*dmg*(S>=1&&!s.deployed[k]?1.1:1);
   s.deployed[k]=true;
   if(remote){places-=qty;l.firing+=qty}
   else near-=qty;
   if(j===1){
    breach+=power*(1+(S>=3?.05:0)+(S>=4?.1:0));if(!remote)l.ram=true;
   }else wall+=power;
  }
 }
 if(wall){
  l.climb=Math.min(10,Math.max(0,active('inf')+active('pike')+active('bow')+active('gun')+active('cav')),l.climb+Math.ceil(wall/8));
 }
 if(breach){
  s.streak++;
  if(S>=8&&s.streak===4){breach*=1.15;s.streak=0}
 }else if(gate)s.streak=0;
 return {breach,fire};
}
function setupRules(b,cfg){
 b.ambush=cfg.ambush;b.alert=cfg.alert;b.rules=cfg.rules===3;b.tactics=b.rules&&cfg.tactics;
 b.flanks=cfg.flanks?.slice()||[b.maxWall/2,0,b.maxWall/2];
 if(!b.rules)return;
 b.s.forEach((s,i)=>{
  const input=i?cfg.enemy:cfg.own;
  s.shots=input.arrows??14;s.limit=b.maxWall?100:120;s.mood=clamp(input.morale??80,1,s.limit);
  s.art=Math.min(s.men.siege,Math.max(0,Math.floor(input.artillery||0)*5));
  s.cannonPower=input.cannonPower??1.8;
  s.reserve=Math.min(s.ammo,5*Math.floor(s.art/5)*(input.reserve||0));
  s.kit={...input.kit};s.deployed={};s.damage={};s.streak=0;s.cannonShots=0;
 });
}
function begin(cfg){
  const tier=cfg.mode==='field'?0:clamp(cfg.fort|0,0,3);
  const wall=[0,60,120,240][tier];
  const b={s:[side(cfg.own,cfg.mode==='defend'),side(cfg.enemy,cfg.mode==='attack')],tier,
    maxWall:wall,wall:clamp(cfg.gate??wall,0,wall),dist:cfg.ambush?3:6,round:0,rand:random(cfg.seed),outcome:null,reason:'',hits:[0,0],fire:[0,0],
    broken:0,lossAtGate:0,clash:false,msg:'',cmd:'',stop:0};
  setupRules(b,cfg);
  b.commands=cfg.commands||{};b.captains={};
  if((cfg.mode==='attack'||cfg.mode==='field')&&b.rules&&cfg.reinforcements?.length){
    b.reinforcements=cfg.reinforcements;b.arrived=[];b.beforeRelief={}
  }
  // 行營木柵按一階側牆的耐久逐段結算，不套用城防、城門與登牆加成。
  if(cfg.mode==='field'&&Array.isArray(cfg.palisades)){
    b.s.forEach((side,i)=>{const lane=cfg.palisades[i];if([0,1,2].includes(lane))side.fence={lane,hp:clamp(cfg.fenceHP?.[i]??30,0,30)}})
  }
  if(b.rules||cfg.formation===2||cfg.own.gun||cfg.enemy.gun||cfg.own.power||cfg.enemy.power)formation(b);
  return b;
}
function can(s,b,cmd){
  if(isMove(cmd))return !!s.lanes&&!s.cool&&s.qi>=12&&s.lanes.some((l,i)=>i!==+cmd[4]&&l.count);
  if(cmd==='retreat'||(Object.hasOwn(FORMS,cmd)&&b.round===0))return true;
  if(!Object.hasOwn(SKILLS,cmd)||s.qi<SKILLS[cmd][1]||s.cool)return false;
  return cmd==='rush'?b.dist<=1&&!s.rush:cmd==='volley'?b.dist<=5&&s.men.bow>0&&s.shots>=2:
    cmd==='guard'?!s.guard:s.mood<(s.limit||100);
}
function order(s,b,cmd){
  if(!b.round&&cmd.startsWith('set.')){formation(b,cmd);return}
  if(!can(s,b,cmd))throw Error('此輪無法執行該軍令');
  if(Object.hasOwn(FORMS,cmd)){s.stance=cmd;return}
  if(cmd==='retreat'){b.outcome='retreat';b.reason='主動撤軍';return}
  const accelerate=(s.arts.M>=10?.3:0)+(isMove(cmd)&&s.arts.Q>=1&&s.men.cav?.3:0);
  s.delay=(s.delay||0)+accelerate;const cooldown=3-Math.floor(s.delay);s.delay%=1;
  if(isMove(cmd)){s.qi-=12;s.cool=cooldown;s.reinforce=+cmd[4];return}
  s.qi-=SKILLS[cmd][1];s.cool=cooldown;
  if(cmd==='drum')s.mood=Math.min(s.limit||100,s.mood+12);
  if(cmd==='guard')s.guard=3;
  if(cmd==='rush')s.rush=2;
  if(cmd==='volley')s.volley=1;
}
function deploy(s){
  // 首批保底屬於預支，按同一牆段十分之一人精度延續。
  const n=s.count-s.men.siege;
  s.climb=Math.min(n,s.climb);
  if(n===s.climb)return;
  s.credit+=n-s.climb;
  let next=Math.max(0,Math.floor(s.credit/10));
  if(s.first){next=Math.max(next,1);s.first=false}
  const moved=Math.max(0,Math.min(n-s.climb,10-s.climb,next));
  s.credit-=moved*10;s.climb+=moved;
}
// 分兵碼為「陣型、停損百分比、後／中排兵種遮罩、依次記錄各兵種上／下兩段人數」。
// 中段由原編制扣除兩側，無法用偽造指令擴編。同一場只可於開戰前設定一次。
const isMove=cmd=>/^move[012]$/.test(cmd);
const sections=b=>b.maxWall?['上牆','中門','下牆']:['左翼','中軍','右翼'];
function rank(s,k){
  const bit=1<<TYPES.indexOf(k);
  return s.mask&bit?2:s.mask&(bit<<6)?1:0;
}
const blank=()=>Object.fromEntries(TYPES.map(k=>[k,0]));
function equalWing(n){return n<3?0:Math.round(n*.25)}
function setupCode(s,form='line',stop=0,mask=56+(6<<6),groups=null){
  const wings=TYPES.flatMap(k=>{
    const v=k==='siege'?0:equalWing(s.men[k]);
    return groups?[groups[0].men[k],groups[2].men[k]]:[v,v];
  });
  return ['set',form,stop,mask,...wings].join('.');
}
const validFormation=code=>/^set\.(line|wedge|wing)\.(0|25|50|70)\.[0-9]{1,4}(?:\.[0-9]{1,7}){12}$/.test(code);
function formation(b,cmd){
  b.lanes=true;
  b.s.forEach((s,i)=>{
    const saved=s.deployment;
    const intact=saved&&validFormation(saved.code)&&TYPES.every(k=>saved.men[k]===s.men[k]);
    const code=!i&&cmd?cmd:intact?saved.code:setupCode(s);
    if(!validFormation(code))throw Error('排兵格式錯誤');
    const fields=code.split('.');
    s.stance=fields[1];s.mask=+fields[3];
    if(s.mask>4095||(s.mask&(s.mask>>6)))throw Error('排陣錯誤');
    if(!i)b.stop=s.def?0:+fields[2];
    const lanes=s.lanes=Array.from({length:3},()=>({men:blank(),first:true,climb:0,credit:0,
      loss:0,landed:0,lossFloat:0,moved:0,contact:0}));
    TYPES.forEach((k,j)=>{
      const up=+fields[4+j*2],dn=+fields[5+j*2];
      if(up+dn>s.men[k])throw Error('調派超過編制');
      lanes[0].men[k]=up;lanes[1].men[k]=s.men[k]-up-dn;lanes[2].men[k]=dn;
    });
    if(b.rules){
      let left=s.art;
      for(const j of [1,0,2]){const l=lanes[j];l.art=Math.min(l.men.siege,left);left-=l.art}
    }
    for(const lane of lanes)lane.count=lane.initial=sum(lane.men);
  });
}
function laneHit(b,s,j,hit){
  const l=s.lanes[j];
  l.lossFloat+=hit;
  const live=b.rules&&b.wall&&l.front?l.front:l.men;
  const n=Math.min(sum(live),Math.floor(l.lossFloat+1e-8));l.lossFloat=b.rules?l.lossFloat%1:l.lossFloat-n;
  for(let i=0;i<n;i++){
    // 前排先承受傷害，前排無人時後排自動補上。
    const front=Math.min(...TYPES.map(k=>live[k]?rank(s,k):3));
    const weight=k=>live[k]*[1,.38,.14][Math.max(0,rank(s,k)-front)];
    let x=b.rand()*TYPES.reduce((a,k)=>a+weight(k),0);
    for(const k of TYPES)if((x-=weight(k))<0){
      if(b.rules&&k==='siege'&&l.art>0&&l.art===l.men.siege)l.art--;
      if(live!==l.men)live[k]--;
      l.men[k]--;s.men[k]--;break
    }
  }
  l.loss+=n;l.count-=n;s.count-=n;
  l.climb=Math.min(Math.max(0,l.climb-n),l.count-l.men.siege);
  if(!l.count)l.lossFloat=0;
  return n;
}
function withdraw(b){
  const [s,t]=b.s;
  if(!b.clash||s.def||b.rules&&b.wall)return;
  const before=s.count;
  // 退出當輪只能受同段騎兵追擊與有箭弓手攢射。
  let volley=false;
  for(let j=0;j<3;j++){
    const u=t.lanes[j].men;
    if(!s.lanes[j].count)continue;
    if(t.shots&&u.bow)volley=true;
    laneHit(b,s,j,(u.cav*.12*(t.arts.Q>=9?1.12:1)+(t.shots?u.bow*.06:0))*(s.guard?.6:1));
  }
  if(volley)t.shots--;
  b.chaseLoss=before-s.count;
  if(b.chaseLoss)b.reason+='，追擊再損 '+b.chaseLoss+' 人';
}
function move(b,s,from,to,n){
  const a=s.lanes[from],d=s.lanes[to];
  if(!n||from===to)return;
  d.wait??=blank();
  for(const k of TYPES){
    const count=Math.min(a.men[k]-(a.wait?.[k]||0),n);
    if(b.rules&&k==='siege'){const q=Math.min(a.art,count);a.art-=q;d.art+=q}
    a.men[k]-=count;a.count-=count;n-=count;
    d.wait[k]+=k==='pike'&&s.arts.O>=2?Math.ceil(count*.9):count;d.men[k]+=count;d.count+=count;d.moved+=count;
    if(!n)break;
  }
  a.climb=Math.min(a.climb,a.count-a.men.siege);
  a.credit=Math.min(9,a.credit);
}
function shiftLines(b,s,t){
  if(s.reinforce!=null){
    const to=s.reinforce;
    const from=[0,1,2].filter(j=>j!==to).sort((a,d)=>s.lanes[d].count-s.lanes[a].count)[0];
    move(b,s,from,to,Math.ceil(s.lanes[from].count*.5));
    b.msg=sections(b)[to]+'調兵，下一輪接戰';s.reinforce=null;
    return;
  }
  if(b.dist||b.round<7)return;
  // 無對手的區段先向最近的交戰處支援。兩軍全錯開時，守軍／右軍固守一輪。
  const none=!s.lanes.some((l,j)=>l.count&&t.lanes[j].count);
  if(none&&(s.def||(!b.maxWall&&b.s[1]===s)))return;
  for(let j=0;j<3;j++){
    const l=s.lanes[j];
    if(!l.count||l.wait||t.lanes[j].count)continue;
    const to=[0,1,2].filter(k=>t.lanes[k].count).sort((a,d)=>Math.abs(j-a)-Math.abs(j-d))[0];
    if(to!=null)move(b,s,j,to,l.count);
  }
}
function laneStrike(b,s,t,j){
  const l=s.lanes[j],target=t.lanes[j],u=b.rules?target.front:target.men;
  const e=Math.max(1,b.rules?sum(u):target.count),m=b.rules?l.front:l.men;
  if(b.ambush&&s===b.s[b.ambush===2?0:1]&&!b.alert?.[s===b.s[0]?0:1]&&j!==1&&b.round===1)return [0,0];
  const active=k=>Math.max(0,m[k]-(l.wait?.[k]||0)-(l.crews?.[k]||0));
  const count=b.rules?TYPES.reduce((a,k)=>a+active(k),0):l.count-(l.wait?sum(l.wait):0);
  const fenced=t.fence?.lane===j&&t.fence.hp>0;
  const melee=!b.dist,gate=j===1&&b.wall>0,onWall=j!==1&&b.wall>0;
  l.contact=0;l.fired=0;
  const {N=0,O=0,P=0,Q=0,R=0,S=0}=s.arts,foe=t.arts;
  if(!count||b.dist>4||(!target.count&&!fenced&&!(gate&&!s.def)&&!(b.rules&&b.wall&&!s.def&&active('siege'))))return [0,0];
  const artillery=b.rules?engines(b,s,l,j,active):null;
  const front=Math.min(...TYPES.map(k=>active(k)?rank(s,k):3));
  const vs=k=>b.rules?1+ORDER.reduce((n,t,i)=>n+COUNTER[ORDER.indexOf(k)][i]*u[t],0)/e/100:1;
  const kpower=k=>b.rules&&k==='siege'?artillery.fire*5*s.cannonPower*vs(k):active(k)*s.power[k]*vs(k);
  const close=k=>kpower(k)*[1,.78,.46][Math.max(0,rank(s,k)-front)];
  let hit=0,breach=0;
  const wing=s.stance==='wing',wedge=s.stance==='wedge';
  const def=b.wall>0&&!(b.rules&&j!==1&&!b.flanks[j])?(s.def?1.18:.49):1;
  const steady=!l.wait&&!s.rush,wall=s.def&&b.wall>0,enemyForm=!target.wait&&!t.rush;
  const armored=(u.inf+u.pike)/e;
  // 一輪為一次接戰窗口。射程、裝填與命中折算為該窗口內的有效射擊量。
  const cover=(1-(b.rules?.22:.47)*u.inf/e)*(1-((foe.N>=2?.1:0)+(foe.N>=5&&enemyForm&&b.round>=(foe.N>=10?1:2)?.1:0))*u.inf/e-
    (foe.S>=5?.05:0)*u.siege/e-(foe.Q>=2&&(!melee||t.rush)?.06:0)*u.cav/e);
  if(target.count&&active('bow')&&s.shots){
    const salvo=s.volley?2:1;s.fire=Math.max(s.fire,salvo);
    const first=steady&&b.round>=2&&(!l.salvo||P>=10&&b.round-l.salvo>=30);
    const bow=(1+(P>=2&&b.dist===4?.2:0)+(P>=9&&wall&&b.dist===4?.2:0)+(first&&P>=3?.12:0)+
      (P>=4&&wall?.05:0)+(P>=5?.08*armored:0)+(P>=8?.05*(u.bow+u.gun)/e:0))/(1-(P>=1?.05:0)-(P>=6&&steady?.07:0));
    if(first)l.salvo=b.round;
    if(s.volley&&P>=7&&(!t.pin||b.round-t.pin>=10)){t.pin=b.round;t.shock=(t.shock||0)+3}
    hit+=kpower('bow')*(b.rules?.062:.071)*cover*def*(wing?1.31:1)*salvo*bow;
  }
  let guns=0;
  if(target.count&&b.dist<=2&&b.round%2===0){
    guns=Math.min(active('gun'),s.ammo-(b.rules&&b.dist>=2?s.reserve:0));
    s.powder+=guns*(R>=6?3:R>=2?2:0);
    s.ammo-=guns-Math.floor(s.powder/20);s.powder%=20;s.fired+=guns;l.fired=guns;
    if(guns){
     const gun=(1+(R>=1?.04:0)+(R>=4?.10*armored:0)+(R>=5&&steady&&!l.guns?.05:0)+(R>=10&&t.rush?.06*u.cav/e:0))/
       (1-(R>=3&&steady?.08:0)-(R>=7&&steady&&l.guns>=2?.07:0)-(R>=9&&l.wait?.10:0));
     hit+=guns*s.power.gun*(b.rules?.155*vs('gun'):.23)*def*(1-.18*u.inf/e)*gun;
     if(R>=8&&!t.scared){t.scared=true;t.shock=(t.shock||0)+4}
     l.guns=(l.guns||0)+1
    }
  }
  if(b.rules){
    breach+=artillery.breach;
    if(fenced)breach+=artillery.fire*5*s.cannonPower*3.6*(1+(S>=9?.06:0)+(S>=10?.12:0));
    else if((!b.wall||s.def)&&target.count)hit+=kpower('siege')*.122;
  }else if(gate&&!s.def){
    const heavy=s.power.siege>=1.8;
    if(active('siege'))l.siegeHits=(l.siegeHits||0)+1;
    breach+=kpower('siege')*6*(1+(S>=1&&l.siegeHits===1&&!heavy?.10:0)+(S>=3?.05:0)+(S>=4&&!heavy?.10:0)+
      (S>=8&&l.siegeHits%4===0?.15:0)+(S>=9&&heavy?.06:0)+(S>=10&&heavy?.12:0))
  }
  else if(target.count)hit+=kpower('siege')*(melee?.012:.042);
  if(melee){
    l.melee=(l.melee||0)+1;
    const shield=(N>=3&&l.melee<=5?1.08:1);
    const brace=steady&&O>=3&&b.round>=(O>=8?1:2)&&t.rush;
    if(brace&&O>=10&&u.cav&&(!target.stopped||b.round-target.stopped>=8))target.stopped=b.round;
    const spear=1+(O>=1?.05:0)+(brace?.15*u.cav/e:0)+(O>=6?.08*armored:0)+(O>=9&&t.guard?.08*u.inf/e:0);
    const charged=s.rush&&(!l.lastRush||b.round-l.lastRush>=(Q>=10?5:6));
    if(charged)l.lastRush=b.round;
    const horse=(1+(charged&&Q>=3?.12:0)+(Q>=5&&j!==1?.10*(u.bow+u.gun)/e:0)+(Q>=7&&charged&&!(foe.O>=3&&u.pike)?.05*(foe.N>=10&&u.inf?.75:1):0))*
     (l.stopped&&b.round-l.stopped<2?.8:1)*(1-(s.rush&&enemyForm?.2*((foe.O>=5?u.pike:0)+(foe.N>=8?u.inf:0))/e:0));
    const power=close('inf')*shield*(b.rules?1:1+.24*u.pike/e)+close('pike')*spear*(b.rules?1:1+.86*u.cav/e)+
      close('cav')*horse*(b.rules?1.32:1.48+.81*u.bow/e-.46*u.pike/e)*(wing?1.2:1)*(b.wall?.56:1)+
      close('bow')*(s.shots?.23:.5)+(b.rules||onWall&&!s.def?0:close('siege')*.24)+
      (active('gun')-guns)*s.power.gun*(s.ammo?.18:.48);
    let amount=Math.sqrt(Math.min(1,(target.count+2)/count));
    if(fenced){
      const available=active('inf')+active('pike')+active('cav');
      l.contact=Math.min(20,available);
      breach+=(close('inf')*1.36+close('pike')*.94+close('cav')*.45)*l.contact/Math.max(1,available);
      amount=0
    }else if(gate){
      if(!s.def){
        // 門洞容納二十人，器械另計。後續人馬只遞補空位。
        const available=active('inf')+active('pike')+active('cav');
        l.contact=Math.min(20,available);
        breach+=(close('inf')*1.36+close('pike')*.94+close('cav')*.45)*l.contact/Math.max(1,available);
        amount=0;
      }else amount=Math.min(1,(Math.ceil(Math.sqrt(e))+b.tier)/count)*(1+b.tier*.11);
    }
    if(onWall){
      if(s.def)amount=Math.min(1,(target.climb+Math.ceil(Math.sqrt(target.climb)))/count)*(1+b.tier*.095);
      else amount=l.climb/Math.max(1,count-active('siege'));
    }
    if(!fenced&&(!gate||s.def))l.contact=onWall&&!s.def?l.climb:Math.round(count*amount/(b.wall&&s.def?1+b.tier*(gate?.11:.095):1));
    if(target.count)hit+=power*amount*(1-((foe.N>=1?.05:0)+(foe.N>=6&&gate?.08:0))*u.inf/e-(foe.O>=4&&enemyForm?.06:0)*u.pike/e)*.080*(wedge?1.17:wing?.88:1)*(s.rush?1.72:1);
  }
  const bonus=s.footing*(.75+s.skill/240)*(1+s.tech*.074)*(.82+.00225*s.mood);
  return [hit*bonus*(t.def&&foe.M>=7?.95:1)*(t.stance==='wedge'?1.13:1)*(t.guard?.60:1)*(.62+b.rand()*.76),
    breach*bonus*(s.rush?1.6:1)*(.88+b.rand()*.24)];
}
function laneTurn(b){
  const [s,t]=b.s,att=s.def?t:s;
  for(const side of b.s){
    if(!side.footing||b.round%10===6)side.footing=.70+b.rand()*.60;
    side.fire=0;side.fired=0;
    for(const l of side.lanes)l.wait=null;
  }
  shiftLines(b,s,t);shiftLines(b,t,s);
  if(b.rules)for(const side of b.s){
    side.used={};for(let j=0;j<3;j++)frontLine(b,side,j);
  }
  if(b.wall&&!b.dist){
    for(const j of [0,2]){
      const l=att.lanes[j],previous=l.climb;
      if(!l.wait)deploy(l);
      l.landed+=Math.max(0,l.climb-previous);
    }
  }
  // 先完整計算雙方三段傷害，再同時提交人員與結構變動。
  const strikes=b.s.map((side,i)=>[1,0,2].map(j=>{
    const own=b.s[0],saved=[own.guard,own.rush,own.volley];
    for(const c of Object.values(b.captains))if(c.lanes.includes(j)){
      own.guard=Math.max(own.guard||0,c.guard);own.rush=Math.max(own.rush||0,c.rush);own.volley=Math.max(own.volley||0,c.volley)
    }
    const value=laneStrike(b,side,b.s[1-i],j);
    [own.guard,own.rush,own.volley]=saved;return value
  }));
  for(const c of Object.values(b.captains)){
    for(const k of ['guard','rush','cool'])c[k]=Math.max(0,c[k]-1);
    c.qi=Math.min(100,c.qi+4);c.volley=0
  }
  for(const [i,side] of b.s.entries()){
    const before=side.count;
    if(b.rules&&!side.def&&b.wall)for(const j of [0,2]){
      const l=side.lanes[j];
      if(l.shell){b.flanks[j]=Math.max(0,b.flanks[j]-l.shell);l.shell=0}
      if(!b.flanks[j]&&!b.dist){
        l.climb=Math.min(l.count-l.men.siege,10);
        b.msg=sections(b)[j]+'出現缺口';
      }
    }
    if(side.fence?.hp){
      const f=side.fence;
      f.hp=Math.max(0,f.hp-strikes[1-i][[1,0,2].indexOf(f.lane)][1]);
      if(!f.hp)b.msg=sections(b)[f.lane]+'木柵被破！'
    }
    [1,0,2].forEach((j,k)=>laneHit(b,side,j,strikes[1-i][k][0]));
    b.hits[i]=before-side.count;b.fire[i]=side.fire;
    side.shots-=side.fire;
    side.climb=side.lanes.reduce((n,l)=>n+l.climb,0);
    const a=side.arts,ratio=1-(a.M>=8?.08:0)-(a.N>=7&&side.guard?.15*side.men.inf/Math.max(1,side.count):0)-
      (a.O>=7&&b.wall?.12*side.men.pike/Math.max(1,side.count):0)-(a.N>=9&&side.stance==='wing'?.2*side.men.inf/Math.max(1,side.count):0);
    if(b.hits[i]||side.shock)side.mood=clamp(side.mood-ratio*(60*Math.log(Math.max(1,before)/Math.max(1,side.count))+(side.shock||0)),0,side.limit||100);
    if(b.rules)for(const k of Object.keys(side.used)){
      if(b.rand()<.12){
        side.kit[k]--;side.damage[k]=(side.damage[k]||0)+1;
        b.msg=MACHINES[k][0]+'損壞一具';
      }
    }
    side.shock=0;
    for(const k of ['rush','guard','cool'])side[k]=Math.max(0,side[k]-1);
    side.volley=0;side.qi=Math.min(100,side.qi+4);
  }
  if(b.wall>0){
    b.wall=Math.max(0,b.wall-strikes[0][0][1]-strikes[1][0][1]);
    b.lossAtGate=att.initial-att.count;
    if(!b.wall){b.broken=b.round;b.msg='城門告破！'}
  }
  if(!b.dist&&!b.clash){b.clash=true;if(!b.msg)b.msg=b.wall?'雲梯已架，城門接戰':'短兵相接'}
  const routed=x=>!x.count||x.mood<(b.rules&&!b.maxWall?40:x.def?17:27);
  if(routed(s)||routed(t)){
    b.outcome=routed(s)?(routed(t)?'draw':'loss'):'win';
    b.reason=b.outcome==='draw'?'兩軍俱退':(routed(s)?'我軍':'敵軍')+(!(routed(s)?s:t).count?'全軍盡失':'士氣潰散');
  }else if(b.stop&&100*(s.initial-s.count)>=s.initial*b.stop){
    b.outcome='retreat';b.reason='減員達 '+b.stop+'% 停損撤退';withdraw(b);
  }else if(b.round>=80){b.outcome='draw';b.reason='兩軍相持'}
  if(b.rules&&b.outcome==='loss'&&s.def&&b.wall&&s.count&&!t.lanes.some(l=>l.climb&&l.count)){
    b.outcome='draw';b.reason='城防尚在，敵軍未能進城'
  }
  if(b.rules&&b.outcome==='win'&&!s.def&&b.wall&&t.count&&!s.lanes.some(l=>l.climb&&l.count)){
    b.outcome='draw';b.reason='守軍退入城內，尚未取得入口'
  }
}

// 舊存檔重播仍以舊的單一兵線規則演算。
function strike(b,s,t){
  const r=b.rand,m=s.men,u=t.men,closed=b.wall>0,fight=!b.dist,field=!closed;
  const enemyShield=u.inf/t.count,enemyHorse=u.cav/t.count,enemyBow=u.bow/t.count,enemyPike=u.pike/t.count;
  const wedge=s.stance==='wedge',wing=s.stance==='wing';
  // 接敵時重整一次，每十輪更替陣勢。公開兩軍當期係數，讓玩家選擇軍令時機。
  if(!s.footing||b.round%10===6)s.footing=.70+r()*.60;
  const bonus=s.footing*(.75+s.skill/240)*(1+s.tech*.074)*(.82+.00225*s.mood);
  const front=m.inf*(1+.24*enemyPike)+m.pike*(1+enemyHorse*.86)+
     m.cav*(1.48+.81*enemyBow-.46*enemyPike)*(wing?1.2:1)*(field?1:.56)+
     m.bow*(s.shots?.23:.5)+m.siege*.24;
  const cover=(t.stance==='wedge'?1.13:1)*(t.guard?.60:1);
  let hit=0,structure=0,shoot=0;
  if(!fight && b.dist>4)return {hit,structure,shoot};
  if(m.bow && s.shots){
    shoot=Math.min(s.shots,s.volley?2:1);s.shots-=shoot;
    hit+=m.bow*.071*(wing?1.31:1)*shoot*(1-.47*enemyShield)*(closed?(s.def?1.18:.49):1);
  }
  if(m.siege){
    if(closed&&!s.def)structure+=m.siege*6;
    else hit+=m.siege*(fight?.012:.042);
  }
  if(fight){
    // 野戰時兵力遠多於對手的一方，只能讓部分後排接戰。
    let active=front*Math.sqrt(Math.min(1,(t.count+2)/s.count));
    if(closed){
      // 城門與牆面分工。守軍只與已到達的敵軍接戰。
      if(!s.def){
        active=front*s.climb/s.count;
        const gate=Math.max(0,1-s.climb/s.count);
        structure+=(m.inf*.74+m.pike*.52+m.cav*.25)*gate;
      } else {
        active=front*Math.min(1,(t.climb+Math.ceil(Math.sqrt(t.count)))/s.count)*(1+b.tier*.095);
      }
    }
    hit+=active*.080*(wedge?1.17:wing?.88:1)*(s.rush?1.72:1);
  }
  return {hit:hit*cover*bonus*(.62+r()*.76),structure:structure*bonus*(s.rush?1.6:1)*(.88+r()*.24),shoot};
}
function damage(b,t,hit){
  t.lossFloat+=hit;
  const before=t.count,n=Math.min(before,Math.floor(t.lossFloat+1e-8));
  t.lossFloat-=n;
  if(n){
    const m=t.men;
    for(let i=0;i<n;i++){
      let x=b.rand()*(m.inf+m.pike+m.cav+.54*m.bow+.37*m.siege);
      for(let k of TYPES){x-=m[k]*(k==='bow'?.54:k==='siege'?.37:1);if(x<0){m[k]--;break}}
    }
    t.count-=n;
    t.climb=Math.min(Math.max(0,t.climb-n),t.count-t.men.siege);
    t.mood=clamp(t.mood-60*Math.log(before/Math.max(1,t.count)),0,100);
  }
  t.rush=Math.max(0,t.rush-1);t.guard=Math.max(0,t.guard-1);t.volley=0;
  t.cool=Math.max(0,t.cool-1);
  t.qi=Math.min(100,t.qi+4);
  return n;
}
function receiveRelief(b){
  // 兩方按同一時鐘入場，保留入場前名冊。
  for(const a of b.reinforcements){
    if(a.after!==b.round||b.arrived.includes(a.id))continue;
    const t=b.s[a.attack?0:1];
    b.beforeRelief[a.id]={...t.men};
    const fresh=side(a.force,!a.attack);
    if(fresh.men.bow)t.shots=Math.floor((t.shots*t.men.bow+(a.force.arrows??14)*fresh.men.bow)/(t.men.bow+fresh.men.bow));
    t.mood=(t.mood*t.count+fresh.mood*fresh.count)/(t.count+fresh.count);
    for(const k of TYPES){
      const n=fresh.men[k];if(!n)continue;
      const wing=equalWing(n),distribution=a.lane==null?[wing,n-wing*2,wing]:[0,1,2].map(j=>j===a.lane?n:0);
      t.power[k]=(t.power[k]*t.men[k]+fresh.power[k]*n)/(t.men[k]+n);
      t.men[k]+=n;
      t.lanes.forEach((l,j)=>{l.men[k]+=distribution[j];l.count+=distribution[j];l.initial+=distribution[j]})
    }
    t.count+=fresh.count;t.initial+=fresh.count;t.ammo+=fresh.ammo;
    b.arrived.push(a.id);b.msg='第 '+(b.round+1)+' 輪 · '+sections(b)[a.lane??1]+'援軍 '+fresh.count+' 人入場'
  }
}
function captain(b,id,lanes){
 const s=b.s[0],c=b.captains[id]??={qi:s.qi,cool:0,rush:0,guard:0,volley:0};
 return Object.assign(c,{lanes,men:{bow:lanes.reduce((n,j)=>n+s.lanes[j].men.bow,0)},shots:s.shots,mood:s.mood,limit:s.limit,arts:s.arts})
}
function sharedState(cfg,orders,round){
 const b=begin(cfg);let i=0;
 while(!b.outcome&&b.round<round)step(b,orders[i]?.round===b.round?orders[i++].cmd:'');
 if(!b.outcome&&b.reinforcements)receiveRelief(b);
 return b
}
function sharedOrder(b,id,lanes,cmd){
 const c=lanes?captain(b,id,lanes):b.s[0];
 if(cmd&&!(Object.hasOwn(SKILLS,cmd)||!lanes&&cmd==='retreat')||cmd&&!can(c,b,cmd))throw Error('此輪軍令無效');
 return c
}
function step(b,cmd){
  const [s,t]=b.s;
  b.msg='';b.cmd=cmd||'';b.hits=[0,0];b.fire=[0,0];
  // 困難戰役只根據上一輪可見狀態下令，敵我共用軍勢和冷卻。
  if(b.tactics&&b.round>0){
    const options=t.mood<44?['drum','guard']:b.dist>1?['volley']:t.def||s.rush?['guard','drum']:['rush','guard'];
    const response=options.find(x=>can(t,b,x));
    if(response){order(t,b,response);b.msg='敵軍'+SKILLS[response][0]}
  }
  if(cmd?.startsWith('set.'))order(s,b,cmd);
  if(b.reinforcements&&b.round%20===0)receiveRelief(b);
  const commands=(b.commands[b.round]||[]).map(({id,lanes,cmd:act})=>[sharedOrder(b,id,lanes,act),act]);
  if(cmd&&!cmd.startsWith('set.'))order(s,b,cmd);
  for(const [c,act] of commands)if(act){order(c,b,act);if(act==='drum')s.mood=Math.max(s.mood,c.mood)}
  if(b.outcome){if(b.lanes)withdraw(b);return}
  if(!s.count||!t.count){b.outcome=s.count?'win':t.count?'loss':'draw';b.reason='無兵應戰';return}
  b.round++;
  b.dist=Math.max(0,b.dist-1);
  if(b.lanes){laneTurn(b);return}
  if(!b.dist && b.wall>0)deploy(s.def?t:s);
  const a=strike(b,s,t),d=strike(b,t,s);
  b.fire=[a.shoot,d.shoot];
  b.hits=[damage(b,s,d.hit),damage(b,t,a.hit)];
  if(b.wall>0){
    b.wall=Math.max(0,b.wall-a.structure-d.structure);
    const att=s.def?t:s;
    b.lossAtGate=att.initial-att.count;
    if(!b.wall){b.broken=b.round;b.msg='城門告破！'}
  }
  if(!b.dist && !b.clash){b.clash=true;b.msg=b.wall?'雲梯已架，城門接戰':'短兵相接'}
  const routed=x=>!x.count||x.mood<(x.def?17:27);
  if(routed(s)||routed(t)){
    b.outcome=routed(s)?(routed(t)?'draw':'loss'):'win';
    b.reason=b.outcome==='draw'?'兩軍俱退':(routed(s)?'我軍':'敵軍')+(!(routed(s)?s:t).count?'全軍盡失':'士氣潰散');
  } else if(b.round>=80){b.outcome='draw';b.reason='相持至暮'}
}
function result(b){
  const extra=b.rules?{deployment:b.s.map((s,i)=>({men:{...s.men},code:setupCode(s,s.stance,i?0:b.stop,s.mask,s.lanes)})),flanks:b.flanks.map(Math.ceil),morale:b.s.map(s=>Math.ceil(s.mood)),artillery:b.s.map(s=>s.cannonShots),damaged:b.s.map(s=>s.damage),
    entered:!b.wall||b.s.some(s=>!s.def&&s.lanes.some(l=>l.climb&&l.count))}:{};
  return {...extra,...(b.s.some(s=>s.fence)?{fenceHP:b.s.map(s=>s.fence?.hp||0)}:{}),...(b.arrived?{arrived:b.arrived.slice(),beforeRelief:b.beforeRelief}:{}),outcome:b.outcome,rounds:b.round,ownLoss:b.s[0].initial-b.s[0].count,enemyLoss:b.s[1].initial-b.s[1].count,
    ownLeft:{...b.s[0].men},enemyLeft:{...b.s[1].men},reason:b.reason,
    broken:b.broken,wall:Math.ceil(b.wall),gateLeft:Math.ceil(b.wall),lossAtGate:b.lossAtGate,
    powder:b.s[0].powder,shotsLeft:b.s.map(s=>s.shots),ammoLeft:b.s.map(s=>s.ammo),
    sections:b.s.map(s=>s.lanes?.map(l=>({initial:l.initial,left:l.count,loss:l.loss,climb:l.climb,landed:l.landed,moved:l.moved,contact:l.contact}))||[]),
    chaseLoss:b.chaseLoss||0,stop:b.stop};
}
function simulate(config,orders=[],until=80){
  if(!Array.isArray(orders)||orders.length>81)throw Error('軍令過多');
  const b=begin(config);let i=0;
  while(!b.outcome&&b.round<until){
    const a=orders[i];let cmd;
    if(a&&a.round===b.round){
      if(typeof a.cmd!=='string'||!a.cmd)throw Error('軍令不明');
      cmd=a.cmd;i++;
    }
    step(b,cmd);
  }
  if(i!==orders.length)throw Error('軍令輪次無效');
  return b.outcome?result(b):null;
}

const SILK=[['#11424b','#1c8488','#98e6ca'],['#702524','#bc4234','#ff9971']];
function flag(c,x,y,i,time,txt,k){
  c.save();c.translate(x,y);c.scale((i?-1:1)*k,k);
  line(c,'#31231d',4,1,0,1,-128);line(c,'#d9aa67',1.5,2,0,2,-128);
  path(c,'#fbd888',-4,-126,0,-139,4,-126);
  const flutter=5*Math.sin(time*4+x*.002);
  const [a,b]=SILK[i];
  path(c,a,0,-122,-23,-125,-48,-118+flutter,-64,-120+flutter,-55,-90,-64,-56+flutter,-36,-62,-22,-59,0,-58);
  path(c,b,-2,-120,-24,-123,-48,-115+flutter,-60,-117+flutter,-51,-89,-60,-61+flutter,-36,-65,-22,-62,-2,-61);
  line(c,'#eac16e',1.6,-3,-116,-25,-119,-48,-110+flutter,-54,-113+flutter,-47,-88,-54,-66+flutter,-31,-70,-4,-66,-4,-116);
  c.scale(i?-1:1,1);
  c.fillStyle='#ffde98';c.font='900 30px KaiTi, DFKai-SB, serif';c.textAlign='center';c.fillText(txt,(i?1:-1)*26,-82);c.restore();
}

// R2 原畫座標，原圖城在左。攻城時只反轉地點與朝向，旗號與文字保持正向。
// 各城段直接量取垛口的中心、遮擋線與人物高度，守軍以步戰姿態登樓。
const PARAPETS=[
  [[576,260,45],[602,249,43],[624,240,40],[642,233,38],[664,162,34]],
  [[293,260,51],[340,260,50],[390,260,49],[437,259,47],[484,255,45],[530,250,44]],
  [[44,416,64],[104,394,64],[172,378,62],[224,363,60],[276,349,58],[316,338,56],[351,327,54],[385,317,52]]
];
// 雲梯的起點在牆外，梯頂落在對應城段。牆根依城門凸出的位置分段投影。
const LADDERS=[[595,245,167],null,[218,358,332]];
const wallFoot=y=>y<500?690-.76*(y-330):y<555?562-.92*(y-500):478-1.02*(y-555);
const mix=(a,b,t)=>a+(b-a)*t;
function gate(c,b,t){
  const damage=1-b.wall/b.maxWall;
  if(!damage)return;
  c.save();
  c.beginPath();c.moveTo(462,535);c.lineTo(462,391);
  c.bezierCurveTo(466,325,525,298,527,373);c.lineTo(527,497);c.closePath();c.clip();
  if(b.wall){
    c.fillStyle='rgba(34,15,6,'+damage*.34+')';c.fillRect(458,310,76,230);
    for(let j=0;j<Math.floor(6*damage);j++){
      const x=[484,508,475,515,496,468][j],y=[390,423,447,354,372,413][j];
      line(c,'#ce976b88',3,x,y,x+6,y+22,x-2,y+25,x+2,y+49);
      line(c,'#21130e',2.5,x-1,y,x+5,y+22,x-3,y+25,x,y+51);
    }
  }else{
    c.fillStyle=wash(c,340,537,'#100e0c','#161312','#2a1d14','#c39c76');c.fillRect(456,320,80,225);
    path(c,'#563624',460,390,469,371,473,390,469,402,471,427,464,420,465,501,460,519);
    path(c,'#463020',529,369,516,374,522,394,516,420,522,418,522,495,528,501);
    for(let j=0;j<10;j++){
      const x=467+j*6,y=526-j*3.3;
      line(c,j%3?'#37251b':'#73503a',5,x-4,y,x+11*Math.sin(j),y-18*Math.abs(Math.sin(14*j)));
    }
  }
  c.restore();
  if(!b.wall){
    for(let j=0;j<28;j++){
      const x=471+j*3,y=542-j*1.2+Math.sin(j*21)*6;
      oval(c,x,y,6,2,'#3d251591');
      path(c,j%3?'#573d28':'#8d775d',x-4,y,x+1,y-3-j%4,x+6,y-2,x+4,y+1);
    }
    for(let j=0;j<18;j++){
      const f=(t*.39+j*.67)%1;
      oval(c,489+Math.sin(j)*28+f*24,501-f*171,1+f*28,3+f*18,'rgba(173,147,118,'+.13*(1-f)+')');
    }
  }
}

// 圖集每格 384×192，錨點 (192,182) 為足心。三列依次是列陣、行軍、攻擊。
// 第七欄放主將和衝車，後三列是敵軍配色。投石機只存一份，下方留給整座雲梯。
function drawFigure(c,atlas,o){
  const {x,y,h,i,col,pose}=o;
  c.save();c.translate(x,y);c.scale(i?-1:1,1);
  if(o.crest){
    c.beginPath();c.moveTo(-h,-2*h);c.lineTo(h,-2*h);
    c.lineTo(h,-h*(.41+o.slope));c.lineTo(-h,-h*(.41-o.slope));c.closePath();c.clip();
  }
  if(o.angle)c.rotate(o.angle);
  const k=h/172;
  if(col===6&&pose===2){
    const w=h*380/367;
    c.drawImage(atlas,1538,194,380,367,-w/2,-h,w,h);
  }else{
    const row=col===4?0:pose+i*3;
    c.drawImage(atlas,col*384,row*192,384,192,-192*k,-182*k,384*k,192*k);
  }
  c.restore();
}
function shadow(c,o){
  const radius=o.h*(o.col===6&&o.pose===1?.83:o.col===2||o.col===4||o.col===6?.47:.29);
  oval(c,o.x,o.y,radius*1.33,o.h*.078,'#26180f33');
  oval(c,o.x,o.y-1,radius,o.h*.05,'#21170963');
}
function sparks(c,x,y,f,n){
  c.save();c.globalAlpha=clamp((1-f)*2,0,1);
  for(let j=0;j<n;j++){
    const a=21*j+2,dx=Math.cos(a),dy=Math.sin(a);
    const xx=x+dx*f*53,yy=y+dy*f*42+f*f*39;
    line(c,j%2?'#fff1b6':'#f3a54e',1.9,xx,yy,xx+dx*9,yy+dy*7);
  }
  c.restore();
}
function projectile(c,o,target,f){
  const stone=o.col===4,d=o.i?-1:1;
  const x0=o.x+d*o.h*.36,y0=o.y-o.h*(stone?.87:.69);
  const dx=target.x-x0,dy=target.y-y0;
  const rise=clamp(Math.abs(dx)*.68,100,stone?800:570);
  const x=x0+dx*f,y=y0+dy*f-rise*f*(1-f);
  c.save();c.translate(x,y);c.rotate(Math.atan2(dy-rise*(1-2*f),dx));
  line(c,'#ffecb675',stone?6:2.5,-40,0,0,0);
  if(stone){
    oval(c,0,0,7,6,'#36281e');oval(c,2,-2,4,3,'#8f7d6a');
  }else{
    line(c,'#342a23',2,-22,0,3,0);
    path(c,'#ffecb7',1,-2,9,0,1,2);
  }
  c.restore();
}

// 大軍按編制縮繪，保留少量兵種的代表。排位、調兵和接戰人數仍取自當輪戰局。
function visibleTroops(s,l,limit){
  const types=TYPES.filter(k=>l.men[k]).sort((a,b)=>rank(s,a)-rank(s,b));
  const list=[];
  let left=Math.min(limit,l.count),men=l.count;
  for(const [j,k] of types.entries()){
    const n=Math.min(left-types.length+j+1,Math.max(1,Math.round(left*l.men[k]/men)));
    for(let m=0;m<n;m++)list.push({type:k,fired:k==='gun'&&m<l.fired});
    men-=l.men[k];left-=n;
  }
  return list;
}
function stage(c,cfg){
  const bg=new Image(),atlas=new Image(),teams=[cfg.own,cfg.enemy];
  const siege=cfg.mode!=='field'&&(cfg.fort|0)>0,mirror=cfg.mode==='attack';
  bg.src=siege?'art/r2-war-siege.webp':'art/r2-war-field.webp';
  atlas.src='art/r2-war-army.webp';
  const screenX=x=>mirror?W-x:x;
  const r=random(cfg.seed+51),motes=Array.from({length:95},()=>[r()*W,r()*H,r(),r()]);
  const banner=i=>String(teams[i].banner||teams[i].name||'軍').slice(0,1);
  return function draw(b,t,phase,ready){
    const wait=!bg.complete||!atlas.complete;
    if(wait||!bg.naturalWidth||!atlas.naturalWidth){
      c.fillStyle='#24312f';c.fillRect(0,0,W,H);c.fillStyle='#f1d9a2';
      c.font='bold 32px DFKai-SB,serif';c.textAlign='center';
      c.fillText(wait?'整軍中…':'請確認戰場圖檔完整',W/2,H/2);
      return !wait;
    }
    const moving=!ready&&!b.outcome,closed=b.wall>0;
    const travel=clamp((b.dist+(b.round&&b.round<=6?1-phase:0))/6,0,1);
    const breach=b.broken&&b.round===b.broken?phase:1;
    const shake=Math.sin(phase*55)*(1-breach)*6;
    // 保留天際線及前景，寬螢幕只裁邊緣；畫面和所有投影使用相同視口。
    const view=clamp(W*c.canvas.clientHeight/Math.max(1,c.canvas.clientWidth),732,H),top=(H-view)*.32;
    c.save();c.scale(1,H/view);c.translate(shake,-top);
    c.save();
    if(siege&&mirror){c.translate(W,0);c.scale(-1,1)}
    c.drawImage(bg,-Math.abs(shake),0,W+2*Math.abs(shake),H);
    if(siege)gate(c,b,t);
    c.restore();
    const ground=[],wall=[],ladders=[],flags=[],targets=[[[],[],[]],[[],[],[]]];
    const ranged=[],flashes=[];
    for(const [i,s] of b.s.entries()){
      if(!s.count)continue;
      const d=i?-1:1,def=siege&&s.def,hold=def&&closed;
      const marching=moving&&travel>.008&&!hold,contact=moving&&b.clash&&travel<.09;
      const lanes=s.lanes||[null,s,null],rear=[];
      // 每面旗幟繫在軍陣或樓台上。守軍只在門開後才出現在外側地面。
      if(hold){
        flag(c,screenX(251),277,i,t,banner(i),1.04);
        if(s.count>12)flag(c,screenX(141),382,i,t,banner(i),.79);
        if(s.count>24)flag(c,screenX(562),249,i,t,banner(i),.63);
      }
      for(const [j,l] of lanes.entries()){
        if(!l?.count)continue;
        const slots=PARAPETS[j],middle=j===1;
        const rows=middle?6:4,limit=hold?slots.length:rows*(def?4:middle?9:7);
        const troops=visibleTroops(s,l,limit);
        if(b.rules){
          let shown=0;
          for(const unit of troops)if(unit.type==='siege'&&++shown>Math.max(l.firing||0,Math.floor(l.art/5)))unit.type='inf';
          if(l.firing&&!troops.some(u=>u.type==='siege')&&troops[0])troops[0].type='siege';
        }
        // 弓銃在垛口射擊，騎兵下馬守城；不把馬匹、車輪畫上城樓。
        if(hold){
          const guards=troops.sort((a,b)=>Number(b.type==='gun'||b.type==='bow')-Number(a.type==='gun'||a.type==='bow'));
          for(const [n,unit] of guards.entries()){
            const [x,y,h]=slots[Math.floor((n+.5)*slots.length/guards.length)];
            const type=unit.type==='cav'?'pike':unit.type==='siege'?'inf':unit.type;
            const shooting=type==='bow'&&b.fire[i]||unit.fired;
            const hit=moving&&(shooting||contact&&l.contact>0);
            const pose=hit&&(unit.fired?phase<.19:Math.sin(t*6+n)>.08)?2:0;
            const o={x:screenX(x),y:y+h*.43,h,col:TYPES.indexOf(type),pose,i,j,crest:true,slope:middle?.035:j===2?.27:.38};
            wall.push(o);targets[i][j].push(o);
            if(shooting&&moving)(unit.fired?flashes:ranged).push(o);
          }
          continue;
        }
        if(closed&&!def&&!middle&&l.climb){
          const [x,y,h]=LADDERS[j],count=Math.min(l.climb,j===0?2:4);
          ladders.push({x:screenX(x+h*.5),y:y+h,h,col:6,pose:2,i});
          for(let n=0;n<count;n++){
            const idx=troops.findIndex(a=>a.type!=='siege');
            if(idx<0)break;
            troops.splice(idx,1);
            const u=(n+1-(b.round===6?.64*(1-phase):0))/(count+.1),k=(j===0?47:63)*(1.1-.16*u);
            const o={x:screenX(x+h*(.89-.82*u)),y:y+h*(1-.94*u)+1.5*Math.sin(t*8+n),h:k,col:0,pose:1,i,j,angle:-.09};
            ladders.push(o);targets[i][j].push(o);
          }
        }
        if(!troops.length)continue;
        const apart=middle?23:24,depth=[392,529,676][j];
        const hasRam=closed&&!def&&middle&&(b.rules?l.ram:l.men.siege>1&&troops.some(a=>a.type==='siege'));
        if(hasRam&&!b.rules)troops.splice(troops.findIndex(a=>a.type==='siege'),1);
        const cols=Math.ceil(troops.length/rows);
        for(const [n,unit] of troops.entries()){
          const {type,fired}=unit,col=Math.floor(n/rows),row=n%rows;
          const stagger=(row%2)*.34,seed=n*17.27+j*41+i*1.134;
          const y=depth+(row-(Math.min(rows,troops.length-col*rows)-1)*.5)*apart+Math.sin(seed)*3;
          const k=53+(y-355)*.096,h=k*(type==='cav'?1.27:type==='siege'?1.26:1);
          const wing=Math.abs(y-530),offset=s.stance==='wedge'?wing*.43:s.stance==='wing'?(194-wing)*.36:0;
          const shift=(offset+rank(s,type)*19)*(.22+travel*.78);
          const spacing=Math.min(k*.98,78);
          const room=spacing*Math.max(1,cols-1)+118,margin=y>604?193:84;
          const back=(col+stagger)*spacing+shift;
          const march=Math.sin(t*12+seed);
          const missile=type==='bow'?b.fire[i]:type==='siege'?(b.rules?l.firing:b.round&&b.dist<=4):fired;
          const close=contact&&col===0&&(!closed||middle)&&type!=='siege';
          const wound=moving&&(missile||close);
          const swing=wound?Math.max(0,Math.sin(t*(s.rush?10:6)+seed)):0;
          const step=close?(swing*(s.rush?16:10)):0;
          const reach=type==='cav'||type==='siege'?.61:.4;
          let x;
          if(siege){
            const foot=wallFoot(y),min=foot+reach*h+6;
            const front=foot+(145+(y-360)*.22)*breach;
            if(def){
              x=Math.max(min,front-back*Math.min(1,(front-min)/room));
            }else{
              const ladder=LADDERS[j];
              const approach=ladder?Math.max(min,ladder[0]+ladder[2]+h*.36):min+(hasRam&&Math.abs(y-520)<52?145:0);
              const end=closed?approach:front+h*.73;
              const start=1130+(530-y)*.29;
              const lead=mix(end,start,travel);
              x=Math.max(min,lead+back*Math.min(1,Math.max(0,W-margin-lead)/room)-step);
            }
            x=screenX(x);
          }else{
            const gap=k*.36+travel*254;
            x=W*.5-d*(gap+back*Math.min(1,(W*.5-gap-margin)/room)-step);
          }
          const pose=type==='gun'&&fired&&moving?Number(phase<.20)*2:
            swing>.29&&type!=='gun'?2:marching&&march>-.18?1:0;
          const machine=type==='siege',bob=marching&&!machine?2.8*Math.abs(march):0;
          const o={x,y:y-bob,h,col:TYPES.indexOf(type),pose,i,j,
            angle:machine?0:marching?march*.047:swing*.048};
          ground.push(o);targets[i][j].push(o);
          if(moving&&missile)(fired?flashes:ranged).push(o);
          if(!rear[j]||d*(x-rear[j].x)<0)rear[j]=o;
        }
        if(hasRam){
          const x=mix(611,1239,travel)-(contact?Math.max(0,Math.sin(t*7))*18:0);
          const o={x:screenX(x),y:536,h:91,col:6,pose:1,i,j};
          ground.push(o);targets[i][j].push(o);
          if(!rear[j])rear[j]=o;
        }
      }
      if(!hold){
        for(const [j,o] of rear.entries())if(o&&j!==2&&s.count>9){
          const coeff=j===0?1.03:.8;
          const edge=j===0?284:66,x=clamp(o.x+d*30,edge,W-edge),y=[361,476][j];
          flags.push({x,y,i,k:coeff});
        }
        const from=rear[2]||rear[1]||rear[0];
        if(from){
          const hx=clamp(from.x-d*91,131,W-131),x=def?screenX(Math.max(439,screenX(hx))):hx;
          const y=733;
          flags.push({x:x-d*35,y:y-19,i,k:1.31});
          ground.push({x,y,h:142,col:6,pose:0,i,angle:marching?Math.sin(t*8)*.017:0});
        }
      }
    }
    for(const o of wall)drawFigure(c,atlas,o);
    for(const o of ladders)drawFigure(c,atlas,o);
    ground.sort((a,b)=>a.y-b.y);
    for(const o of ground)shadow(c,o);
    if(moving){
      for(let j=0;j<ground.length;j+=3){
        const o=ground[j],q=(t*.69+j*.451)%1;
        oval(c,o.x+(o.i?1:-1)*q*58,o.y-15*q,9+q*31,5+q*7,'rgba(248,213,161,'+.18*(1-q)+')');
      }
    }
    for(const o of ground.concat(flags).sort((a,b)=>a.y-b.y)){
      if(o.k)flag(c,o.x,o.y,o.i,t,banner(o.i),o.k);
      else drawFigure(c,atlas,o);
    }
    if(moving){
      for(const o of flashes){
        const d=o.i?-1:1,x=o.x+d*o.h*.76,y=o.y-o.h*.67;
        c.save();c.globalAlpha=clamp(.65-phase*.92,0,.65);
        oval(c,x+d*phase*37,y-phase*37,6+phase*35,5+phase*24,'#f6e6ce');c.restore();
      }
      for(const [n,o] of ranged.entries()){
        const enemy=targets[1-o.i][o.j],stone=o.col===4;
        const gateHit=closed&&stone&&!b.s[o.i].def&&o.j===1;
        if(!gateHit&&!enemy.length)continue;
        const hit=gateHit?{x:screenX(492),y:409}:enemy[(n*13+b.round)%enemy.length];
        const target={x:hit.x,y:hit.y-(hit.h||0)*.58};
        const repeats=stone?1:b.fire[o.i];
        for(let m=0;m<repeats;m++){
          const f=(phase+n*.361+m*.5)%1;
          projectile(c,o,target,f);
          if(f>.84)sparks(c,target.x,target.y,(f-.84)/.16,stone?13:4);
        }
      }
      if(closed&&b.clash&&(b.s[0].def?b.s[1]:b.s[0]).lanes?.[1].contact){
        sparks(c,screenX(514),465,(t*1.6)%1,12);
      }
      for(const [i,s] of b.s.entries()){
        const byLane=targets[i],main=byLane[1][0]||byLane[0][0]||byLane[2][0];
        if(!main)continue;
        if(s.guard)for(const lane of byLane){
          const o=lane[0];if(!o)continue;
          c.save();c.strokeStyle='#ffe5aebf';c.lineWidth=3;c.beginPath();
          c.arc(o.x,o.y-o.h*.59,o.h*.51,i?2.3:-.8,i?4:.8);c.stroke();c.restore();
        }
        if(b.hits[i]){
          const x=main.x+(i?1:-1)*43,y=main.y-main.h-13-phase*57;
          c.save();c.globalAlpha=Math.min(1,(1-phase)*3);
          c.font='900 32px Georgia';c.textAlign='center';c.lineWidth=5;
          const txt='−'+b.hits[i];
          c.strokeStyle='#381814';c.strokeText(txt,x,y);c.fillStyle='#ffdc98';c.fillText(txt,x,y);
          c.restore();
          for(let k=0;k<3;k++){
            const o=byLane[k][0];if(o)sparks(c,o.x,o.y-o.h*.58,phase,Math.min(10,b.hits[i]*4));
          }
        }
      }
    }
    for(const [px,py,u,v] of motes){
      const x=(px+t*42*(.35+u))%W,y=(py+H-t*(7+v*12)%H+7*Math.sin(u*10+t))%H;
      oval(c,x,y,.35+v*2,.25+u,'#ffdc9177');
    }
    c.fillStyle=wash(c,top,top+138,'#13252651','#09181700');c.fillRect(-8,top,W+16,138);
    c.fillStyle=wash(c,top+view-119,top+view,'#08181700','#0c19189c');c.fillRect(-8,top+view-119,W+16,119);
    c.restore();
    return true;
  };
}

// 戰場只記錄實際下達的軍令。重播使用同一套 step，永不回寫村落。
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const labels={win:'大捷',loss:'失利',draw:'相持',retreat:'撤軍'};
function icon(k){
  const a={
    line:'M4 4h5v5H4zM13 4h5v5h-5zM22 4h5v5h-5zM4 13h5v5H4zM13 13h5v5h-5zM22 13h5v5h-5zM4 22h5v5H4zM13 22h5v5h-5zM22 22h5v5h-5z',
    wedge:'M16 2l3 5-3 3-3-3zM9 11l3 4-3 3-3-3zM23 11l3 4-3 3-3-3zM3 20l3 4-3 3-2-3zM29 20l2 4-2 3-3-3zM16 15v15',
    wing:'M3 2l4 5-4 4-2-4zM10 10l3 5-3 4-3-4zM16 19l3 4-3 6-3-6zM22 10l3 5-3 4-3-4zM29 2l2 5-2 4-4-4z',
    rush:'M4 27L22 9M14 13l7 7M19 8l10-5-4 10-4-1-5 1M3 13h6M1 18h9M16 26h12',
    guard:'M16 2L5 6v11l3 7 8 6 8-6 3-7V6zM16 6v19M10 13h12M13 10h6',
    volley:'M2 21L18 5M11 7l7-2-2 7M7 26L26 7M18 9l8-2-2 8M14 29l15-15M22 16l7-2-2 7',
    drum:'M4 16q12-8 24 0v7q-12 8-24 0zM4 16q12 8 24 0M13 16L2 3M19 16L30 3M7 27l-2 3M25 27l2 3'
  };
  return '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="'+a[k]+'" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function mount(el,cfg,onFinish,replayOrders,progress=null,turn=null){
  const replay=Array.isArray(replayOrders),orders=replay?replayOrders.slice():[];
  let b=begin(cfg),form='line',pending='',speed=1,paused=false,finished=false,ready=!replay,dead=false;
  if(ready&&!b.lanes)formation(b);
  if(!replay)form=b.s[0].stance;
  let last=performance.now(),t=0,phase=0,raf,idx=0,message='';
  const boundary=!replay&&turn?.timed?Math.min(80,(turn.round||0)+20):80;
  let handoff=false,skipping=!!turn?.skipping;
  const saved=!turn?.joint&&!replay&&(progress?.saved||(turn?.round?turn:null));
  if(saved){
    const invalid=()=>{throw Error('戰場進度不符，請改用其他存檔')};
    if(!Number.isInteger(saved.round)||saved.round<0||saved.round>=80||!Array.isArray(saved.orders)||saved.orders.length>saved.round)invalid();
    if(!saved.round){
      if(!validFormation(saved.plan))invalid();
      formation(b,saved.plan);form=b.s[0].stance
    }else{
      let i=0;
      while(b.round<saved.round){
        const o=saved.orders[i],cmd=o?.round===b.round?o.cmd:'';
        if(cmd){
          if(typeof cmd!=='string'||(b.round?!can(b.s[0],b,cmd)||cmd==='retreat':!validFormation(cmd)&&!(turn?.timed&&can(b.s[0],b,cmd))))invalid();
          orders.push({round:b.round,cmd});i++
        }else if(b.round===0&&!turn?.timed)invalid();
        step(b,cmd);if(b.outcome)invalid()
      }
      if(i!==saved.orders.length)invalid();
      ready=false;paused=!!progress?.saved;phase=paused?1:0;message=paused?'已恢復戰場，按繼續推進':'戰場續行 · 第 '+(b.round+1)+' 輪';
      if(saved.pending){
        if(typeof saved.pending!=='string'||saved.pending==='retreat'||!can(b.s[0],b,saved.pending))invalid();
        pending=saved.pending
      }
    }
    if([1,2,4].includes(saved.speed))speed=saved.speed
  }
  if(turn?.joint){
    b=sharedState(cfg,turn.orders||[],turn.jointRound);paused=true;ready=false;phase=1;skipping=false
  }
  let title=({attack:'攻城',defend:'守城',field:'野戰'})[cfg.mode]||'野戰';
  const teams=[cfg.own,cfg.enemy];
  el.innerHTML='<section class="sc-army" aria-label="戰場">'+
    '<header class="sc-top"><div class="sc-own"></div><div class="sc-center"><span>'+title+(replay?' · 重播':cfg.practiceLabel?' · 演武':'')+'</span><h2>'+esc(cfg.name)+'</h2><b></b></div><div class="sc-enemy"></div></header>'+
    '<div class="sc-field" data-mode="'+(cfg.mode==='defend'?'defend':cfg.mode==='attack'?'attack':'field')+'"><canvas width="'+W+'" height="'+H+'" aria-label="兩軍交戰"></canvas><div class="sc-wall"></div><div class="sc-lines"></div><div class="sc-signal" aria-live="polite"></div><div class="sc-report"></div></div>'+
    '<footer class="sc-bottom"></footer><dialog class="sc-plan" aria-label="調兵布陣"></dialog></section>';
  const root=el.firstElementChild,$=s=>root.querySelector(s),draw=stage($('canvas').getContext('2d'),cfg);
  const button=(cmd,txt,cl='',off=false,hint='')=>'<button type="button" class="'+cl+'" data-bcmd="'+cmd+'"'+(off?' disabled':'')+(hint?' title="'+hint+'"':'')+'>'+txt+'</button>';
  const plan=$('.sc-plan'),s=b.s[0],names=sections(b);
  const commandName=k=>isMove(k)?'增援'+names[+k[4]]:SKILLS[k]?.[0]||'';
  const code=()=>setupCode(s,form,b.stop,s.mask,s.lanes);
  function showPlan(){
    const quantity=(j,i)=>'<input type="number" data-type="'+i+'" data-row="'+j+'" min="0" max="'+s.men[TYPES[i]]+'" aria-label="'+UNIT[i]+names[j]+'" value="'+s.lanes[j].men[TYPES[i]]+'">';
    const total=(j)=>'<b data-count="'+j+'">'+s.lanes[j].count+'</b>';
    plan.innerHTML='<header><h3>調兵布陣 · '+(cfg.rules===3?'三版戰規':'歷史戰規')+'</h3><span>'+button('balance','均衡')+button('middle','集中'+names[1])+button('wings','分守兩翼')+'</span></header>'+
      '<p>填入兩翼人數，餘兵留在'+names[1]+'。點選排位可輪換前、中、後排，前排優先接敵並承受傷亡。</p>'+
      '<table><thead><tr><th>兵種</th><th>總數</th>'+names.map(n=>'<th>'+n+'</th>').join('')+'<th>排位</th></tr></thead><tbody>'+
      TYPES.map((k,i)=>!s.men[k]?'':'<tr><th>'+UNIT[i]+'</th><td>'+s.men[k]+'</td><td>'+quantity(0,i)+'</td><td data-middle="'+i+'">'+s.lanes[1].men[k]+'</td><td>'+quantity(2,i)+'</td><td>'+button('rank'+i,['前排','中排','後排'][rank(s,k)])+'</td></tr>').join('')+
      '<tr><th>我軍</th><td>'+s.count+'</td><td>'+total(0)+'</td><td>'+total(1)+'</td><td>'+total(2)+'</td><td></td></tr>'+
      '<tr><th>敵軍</th><td>'+b.s[1].count+'</td>'+b.s[1].lanes.map(l=>'<td>'+l.count+'</td>').join('')+'<td></td></tr>'+
      '<tr><th>兵差</th><td>'+(s.count-b.s[1].count)+'</td>'+s.lanes.map((l,j)=>'<td data-gap="'+j+'">'+(l.count-b.s[1].lanes[j].count)+'</td>').join('')+'<td>我－敵</td></tr></tbody></table>'+
      (b.wall?'<p>兩翼各自架梯登牆，每段最多 10 人。中門可容 20 人破門，器械另計。門破後三段展開近戰。</p>':'')+
      (s.art?'<p>重砲 '+s.art/5+' 門，每發耗藥 5。中路瞄準門，兩翼打牆。距離 2 至 4 開火。現有火藥 '+s.ammo+'。</p>':'')+
      (s.men.gun?'<p>火銃每隔一輪射擊，每人每發消耗火藥 1 件。攜帶 '+s.ammo+' 件，用盡後改用近戰。</p>':'')+
      '<footer>'+(s.def?'<span>守軍固守，無自動停損</span>':'<span>減員停損　'+[0,25,50,70].map(v=>button('stop'+v,v?v+'%':'關閉',b.stop===v?'sc-picked':'')).join('')+'</span>')+
      button('done','完成部署','sc-bright')+'</footer>';
    if(!plan.open)plan.showModal();
  }
  function allocate(e){
    if(!ready||!e.target.matches('input[data-type]'))return;
    const el=e.target,j=+el.dataset.row,i=+el.dataset.type,k=TYPES[i];
    const max=s.men[k]-s.lanes[2-j].men[k];
    const n=clamp(Math.floor(Number(el.value)||0),0,max);
    if(el.value!==''||e.type==='change')el.value=n;
    s.lanes[j].men[k]=n;
    formation(b,code());
    $('[data-middle="'+i+'"]').textContent=s.lanes[1].men[k];
    s.lanes.forEach((l,j)=>$('[data-gap="'+j+'"]').textContent=l.count-b.s[1].lanes[j].count);
    s.lanes.forEach((l,j)=>$('[data-count="'+j+'"]').textContent=l.count);
    stats();
  }
  function planOrder(cmd){
    if(cmd==='done'){plan.close();return}
    if(cmd.startsWith('rank')){
      const i=+cmd[4],next=(rank(s,TYPES[i])+1)%3;
      s.mask=(s.mask&~(65<<i))|(next===1?64<<i:next===2?1<<i:0);
    }else if(cmd.startsWith('stop'))b.stop=+cmd.slice(4);
    else if(['middle','wings','balance'].includes(cmd)){
      for(const k of TYPES){
        const n=s.men[k],w=cmd==='balance'&&k!=='siege'?equalWing(n):0;
        s.lanes[0].men[k]=cmd==='wings'?Math.ceil(n/2):w;
        s.lanes[2].men[k]=cmd==='wings'?Math.floor(n/2):w;
      }
    }
    formation(b,code());showPlan();
  }
  const team=(s,i)=>{
    const data=teams[i],units=TYPES.map((type,n)=>s.men[type]?'<span>'+UNIT[n]+' '+s.men[type]+'</span>':'').filter(Boolean).join('　');
    return '<div class="sc-flag">'+esc(String(data.banner||data.name||'軍').slice(0,1))+'</div><div class="sc-strength"><div class="sc-lead">'+
      '<strong>'+esc(data.name)+'</strong><span>'+(i?'敵軍':'我軍')+'</span><b>'+s.count+'<em> / '+s.initial+'</em></b></div>'+
      '<div class="sc-bars"><div style="width:'+100*s.count/Math.max(1,s.initial)+'%"></div></div>'+
      '<div class="sc-morale"><span>士氣 '+Math.ceil(s.mood)+'</span><div><i style="width:'+(100*s.mood/(s.limit||100))+'%"></i></div><small>統率 '+esc(data.skill??60)+(s.footing?'　陣勢 '+Math.round(s.footing*100)+'%':'')+(s.men.bow?'　箭 '+s.shots:'')+(s.men.gun||s.art?'　火藥 '+s.ammo:'')+'</small></div>'+
      '<div class="sc-men">'+(units||'無可戰之兵')+'</div></div>';
  };
  function stats(){
    $('.sc-own').innerHTML=team(b.s[0],0);
    $('.sc-enemy').innerHTML=team(b.s[1],1);
    $('.sc-center b').textContent=ready?'兩軍列陣':'第 '+b.round+' 輪 · '+Math.max(1,Math.ceil(b.round/20))+' 時辰'+(paused?' · 暫停':'');
    $('.sc-wall').innerHTML=b.maxWall?'<span>城門 '+Math.ceil(b.wall)+' / '+b.maxWall+'</span><div><i style="width:'+100*b.wall/b.maxWall+'%"></i></div>':'';
    $('.sc-lines').innerHTML=!b.lanes||finished?'':'<small>'+(ready||replay?'分段兵力':'調援 · 軍令 12')+(b.stop?'　停損 '+b.stop+'%':'')+'</small>'+names.map((name,j)=>{
      const cmd='move'+j,att=(s.def?b.s[1]:s).lanes[j];
      const contact=b.rules&&b.wall&&j!==1&&b.flanks[j]<b.maxWall/2?'牆 '+Math.ceil(b.flanks[j]):b.wall&&att.climb?'登牆 '+att.climb:b.wall&&att.contact?'攻門 '+att.contact:b.wall&&att.hold?'候補 '+att.hold:'';
      const fence=b.s.map((side,i)=>side.fence?.lane===j?(i?'敵':'我')+'柵 '+Math.ceil(side.fence.hp):'').filter(Boolean).join(' · ');
      const label=name+'　<b>'+s.lanes[j].count+'</b> 對 <em>'+b.s[1].lanes[j].count+'</em>'+(fence?'<i>'+fence+'</i>':'')+(contact?'<i>'+contact+'</i>':'');
      return ready||replay?'<span>'+label+'</span>':button(cmd,label,pending===cmd?'sc-picked':'',!can(s,b,cmd),'從其餘兵力最多的一段調來一半人馬，下一輪投入戰鬥');
    }).join('');
  }
  function report(){
    const e=result(b);
    $('.sc-report').innerHTML='<div><small>戰　報　／　'+b.round+' 輪</small><h3>'+labels[e.outcome]+'</h3><p>'+esc(e.reason)+'</p>'+
      '<table><thead><tr><th>軍勢</th><th>出陣</th><th>減員</th><th>可戰</th></tr></thead><tbody>'+
      b.s.map((s,i)=>'<tr><th>'+esc(teams[i].name)+'</th><td>'+s.initial+'</td><td>−'+(s.initial-s.count)+'</td><td>'+s.count+'</td></tr>').join('')+
      '</tbody></table>'+(b.maxWall?'<p>'+(e.broken?'第 '+e.broken+' 輪破門':e.gateLeft?'城門剩餘 '+e.gateLeft:'城門已毀')+'　攻方破門前減員 '+e.lossAtGate+'</p>':'')+
      (cfg.reinforcements||[]).filter(a=>b.arrived?.includes(a.id)).map(a=>'<p>第 '+(a.after+1)+' 輪 · '+names[a.lane??1]+'接應 '+sum(a.force)+' 人</p>').join('')+
      (b.arrived?.length?'<p>已入城援軍 '+b.arrived.length+' 隊，兵力列入守軍。</p>':'')+
      (cfg.own.gun||b.s[0].art?'<p>我軍剩餘火藥 '+e.ammoLeft[0]+' 件</p>':'')+
      (b.rules&&b.s[0].art?'<p>重砲開火 '+e.artillery[0]+' 發</p>':'')+
      (replay?button('again','重看開局')+button('last','最後五輪'):'')+button('exit',replay?'結束重播':'確認戰果','sc-bright')+'</div>';
  }
  function controls(){
    const s=b.s[0],bar=$('.sc-bottom');
    if(turn?.joint){
      const lanes=turn.lanes,u=sharedOrder(b,turn.actor,lanes,'');
      bar.innerHTML='<div class="sc-order"><b>第 '+(b.round+1)+' 輪 · '+(lanes?lanes.map(j=>sections(b)[j]).join('、'):'主軍')+'</b><small>軍令 '+u.qi+' · 全員下令後推進</small></div><div class="sc-choices">'+
        Object.entries(SKILLS).map(([k,[label,cost,hint]])=>button(k,label+' '+cost,'',!can(u,b,k),hint)).join('')+
        '</div><div class="sc-actions">'+button('stand','維持軍令','sc-bright')+(lanes?'':button('retreat','撤軍','sc-retreat'))+'</div>';
      return
    }
    const store=progress&&!replay&&(ready||paused)?button('record','存進度')+button('file','另存檔'):'';
    const tools=button('pause',paused?'繼續':'暫停')+store+button('speed','×'+speed)+button('skip','直達戰報')+(replay?button('exit','退出重播'):'');
    let status='';
    if(finished){
      bar.innerHTML='<div class="sc-complete">'+(replay?'重播結束，戰果不重複結算':'戰鬥結束，確認後回到大地圖')+'</div>';
    }else if(ready){
      bar.innerHTML='<div class="sc-order"><b>選擇陣勢</b><small>'+FORMS[form][1]+'</small></div><div class="sc-choices">'+
        Object.entries(FORMS).map(([cmd,[name,detail]])=>button(cmd,icon(cmd)+'<b>'+name+'</b>',form===cmd?'sc-picked':'',false,detail)).join('')+'</div>'+
        '<div class="sc-actions">'+store+button('deploy','調兵布陣')+(cfg.exercise&&b.wall?button('breach','至破門'):'')+button('skip','自動結算')+button('start','擂鼓開戰','sc-bright')+'</div>';
    }else if(replay){
      bar.innerHTML='<div class="sc-order"><b>戰事重播</b><small>依原軍令演算</small></div><div class="sc-choices"><span>'+FORMS[s.stance][0]+'陣　·　'+(b.clash?'交鋒':'進軍')+'</span>'+button('prev','前五輪')+button('key','下一關鍵輪')+'</div><div class="sc-actions">'+tools+'</div>';
    }else{
      bar.innerHTML='<div class="sc-order"><b>軍令　'+s.qi+'</b><small>'+
        (pending?'待發 · '+commandName(pending):s.cool?'整隊 '+s.cool+' 輪':FORMS[s.stance][0]+'陣 · 每輪 +4')+'</small></div><div class="sc-choices">'+
        Object.entries(SKILLS).map(([cmd,[name,cost,detail]])=>button(cmd,icon(cmd)+'<span><b>'+name+'</b><small>'+(can(s,b,cmd)?cost:s.cool?'冷卻 '+s.cool:s.qi<cost?'缺 '+(cost-s.qi):cmd==='volley'?!s.men.bow?'無弓手':s.shots<2?'缺箭':'射程外':cmd==='rush'&&b.dist>1?'未接敵':cmd==='guard'||cmd==='rush'?'已啟動':'士氣足')+'</small></span>',
          pending===cmd?'sc-picked':'',!can(s,b,cmd),detail+(cmd==='volley'?'，需弓手與箭矢':cmd==='rush'?'，需即將接戰':''))).join('')+
        '</div><div class="sc-actions">'+tools+button('retreat','撤軍','sc-retreat')+'</div>';
    }
    if(!finished&&!ready){
      if(pending)status='下一輪　'+commandName(pending)+'　·　再按取消';
      else if(message)status=message;
      else if(b.msg)status=b.msg;
      else if(SKILLS[b.cmd])status=SKILLS[b.cmd][0]+'！';
      else if(b.wall&&!b.dist)status='登牆 '+(s.def?b.s[1]:s).climb+' 人';
      else if(b.dist)status=b.dist>4?'兩軍推進':'進入弓箭射程';
    }
    $('.sc-signal').textContent=status;
  }
  function next(){
    let cmd=pending;pending='';message='';
    if(replay&&orders[idx]?.round===b.round)cmd=orders[idx++].cmd;
    else if(!replay&&cmd)orders.push({round:b.round,cmd});
    step(b,cmd);finished=!!b.outcome;
    if(!finished&&b.round===boundary){
      finished=handoff=true;
      queueMicrotask(()=>{if(!dead)finish()})
    }
  }
  function start(){
    ready=false;phase=0;
    if(!replay)pending=code();
    next();
  }
  function finish(){
    if(dead)return;
    cleanup();if(replay)onFinish();else onFinish(orders,{speed,skipping});
  }
  function sync(){
    if(handoff)return;stats();controls();if(finished)report();
  }
  function run(cmd){
    if(dead)return;
    if(turn?.joint){
      if(cmd==='retreat'&&message!=='確認撤軍'){message='確認撤軍';$('.sc-signal').textContent='再按一次撤軍確認';return}
      cleanup();onFinish([],{jointRound:b.round,cmd:cmd==='stand'?'':cmd});return
    }
    if(progress&&!replay&&!finished&&(cmd==='record'||cmd==='file')){
      if(!ready)paused=true;
      progress.write({round:b.round,plan:ready?code():'',orders:orders.slice(),pending,speed},cmd==='file');
      sync();return
    }
    if(cmd==='exit'&&(finished||replay))return finish();
    if(replay&&['again','last','prev','key'].includes(cmd)){
      const target=cmd==='last'||cmd==='prev'?Math.max(1,b.round-5):1;
      const wasFinished=finished;
      if(cmd==='key'){
        const clash=b.clash,gate=b.wall>0,initial=b.s.map(x=>x.count);
        do{next()}while(!finished&&b.clash===clash&&(b.wall>0)===gate&&b.s.every((x,i)=>x.count===initial[i])&&orders[idx]?.round!==b.round)
      }else{
        b=begin(cfg);idx=0;pending='';finished=false;$('.sc-report').innerHTML='';
        while(!finished&&b.round<target)next()
      }
      paused=true;phase=1;message='已定位第 '+b.round+' 輪 · 按繼續播放';
      sync();
      if(wasFinished){cancelAnimationFrame(raf);last=performance.now();raf=requestAnimationFrame(frame)}
      return
    }
    if(finished)return;
    if(ready&&(cmd==='deploy'||plan.open)){planOrder(cmd)}
    else if(cmd==='pause'){paused=!paused;message=''}
    else if(cmd==='speed')speed=speed===1?2:speed===2?4:1;
    else if(cmd==='breach'&&cfg.exercise){
      if(ready)start();
      while(!finished&&b.wall)next();
      paused=true;phase=1;
    }
    else if(cmd==='skip'){
      if(!replay)skipping=true;
      if(ready)start();
      while(!finished)next();
      phase=1;
    }else if(cmd==='start'&&ready)start();
    else if(ready&&FORMS[cmd]){form=cmd;b.s[0].stance=cmd}
    else if(!replay&&!ready&&cmd==='retreat'){
      if(message==='再按撤軍將立即離場'){pending='retreat';next();phase=1}
      else {pending='';paused=true;message='再按撤軍將立即離場'}
    }else if(!replay&&!ready&&(Object.hasOwn(SKILLS,cmd)||isMove(cmd))&&can(b.s[0],b,cmd)){
      pending=pending===cmd?'':cmd;message='';
    }
    sync();
  }
  function clicked(e){const btn=e.target.closest('button[data-bcmd]');if(btn){e.stopPropagation();run(btn.dataset.bcmd)}}
  function frame(now){
    if(dead||!root.isConnected)return;
    const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
    if(!paused&&!finished){
      t+=dt*speed;
      if(!ready){
        phase+=dt*speed;
        if(phase>=1){phase-=1;next();sync()}
      }
    }
    const painted=draw(b,t,phase,ready);
    if(!finished||!painted)raf=requestAnimationFrame(frame);
  }
  function cleanup(){
    if(dead)return;
    dead=true;cancelAnimationFrame(raf);root.removeEventListener('click',clicked);
    plan.removeEventListener('input',allocate);plan.removeEventListener('change',allocate);root.remove();
  }
  root.addEventListener('click',clicked);
  plan.addEventListener('input',allocate);plan.addEventListener('change',allocate);
  if(replay)start();
  if(skipping&&!replay&&!ready&&!progress?.saved){while(!finished)next()}
  sync();frame(last);
  return cleanup;
}
function entrust(turn){
 const orders=(turn.orders||[]).slice(),from=turn.jointRound??turn.round??0;
 const b=sharedState(turn.config,orders,from);
 const decide=s=>[s.mood<45?'drum':'',b.dist<=1?'rush':'volley','guard','drum'].find(k=>k&&can(s,b,k))||'';
 if(turn.joint)return {orders:[],jointRound:from,cmd:decide(sharedOrder(b,turn.actor,turn.lanes,''))};
 while(!b.outcome&&b.round<Math.min(80,from+20)){
  const cmd=b.round?decide(b.s[0]):'';
  if(cmd)orders.push({round:b.round,cmd});
  step(b,cmd)
 }
 return {orders}
}
globalThis.Battle={entrust,sharedState,sharedOrder,validFormation,machines:MACHINES,simulate,mount};
})();
