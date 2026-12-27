/* DEV-05: immutable presentation timeline. No battle resolver or world-writing dependencies. */
(function(root){
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)};
const ROUND_MS=2200;
function build(snapshot,result){
 if(result?.status!=='resolved-preview'||result.mode!=='full-background'||!result.deployment||snapshot?.battleId!==result.battleId||snapshot.revision!==result.revision||snapshot.seed!==result.seed)return null;
 // Replay owns copies, never mutates authoritative result or source data.
 const s=clone(snapshot),r=clone(result),W=r.deployment.width||20,H=r.deployment.height||12;
 const meta={},left=s.sides.left.armies,right=s.sides.right.armies;
 for(const side of ['left','right'])for(const a of s.sides[side].armies)for(const g of a.groups)
  meta[g.id]={id:g.id,unit:g.unit,tier:g.tier,armyId:a.id,side,enemy:side==='right',initial:g.count*(g.unit==='artillery'?5:1),pending:(g.arrivalRound||1)>1};
 const armies=Object.fromEntries([...left,...right].map(a=>[a.id,{id:a.id,morale:a.morale,side:left.some(x=>x.id===a.id)?'left':'right'}]));
 const commanders=[...left.map(a=>({a,side:'left'})),...right.map(a=>({a,side:'right'}))].map(({a,side})=>({armyId:a.id,side,name:a.officers?.find(o=>o.id===a.leaderId)?.name||null})).filter(c=>c.name);
 const initial=Object.values(r.deployment.sides).flat().map(g=>({...meta[g.id],x:g.x,y:g.y,size:g.size,people:g.people,escaped:false}));
 const fortDefender=s.attacker==='left'?'right':'left';
 const initialForts=r.initialSections||(s.forts||[]).map((f,i)=>({...f,side:fortDefender,x:f.x??(fortDefender==='right'?13:7),y:f.y??((i+.5)*H/s.forts.length),size:f.size??Math.min(2,H/s.forts.length)}));
 let units=new Map(initial.map(g=>[g.id,g])),forts=new Map(initialForts.map(f=>[f.id,f])),morale=Object.values(armies),withdrawals=new Map();
 const frames=[];
 for(const e of r.events||[]){
  const prev=units,next=new Map(prev),beforeForts=forts,afterForts=new Map(forts),beforeMorale=morale;
  for(const p of e.positions||[]){const g=prev.get(p.id);if(g)next.set(p.id,{...g,...p});}
  for(const w of e.withdrawals||[])withdrawals.set(w.id,w.reason);
  for(const [id,g] of next)next.set(id,{...g,withdrawal:withdrawals.get(g.armyId)||null});
  for(const hit of e.fortHits||[]){const f=afterForts.get(hit.to);if(f)afterForts.set(f.id,{...f,hp:Number.isFinite(hit.hp)?Math.max(0,hit.hp):Math.max(0,f.hp-(hit.damage||0))});}
  // Absolute fort states are an optional newer presentation field.
  for(const f of e.forts||[]){const old=afterForts.get(f.id);if(old)afterForts.set(f.id,{...old,...f});}
  morale=(e.morale||[]).map(m=>({...armies[m.id],morale:m.value}));
  frames.push({round:e.round,prev,next,beforeForts,afterForts,beforeMorale,morale,attacks:e.attacks||[],fortHits:e.fortHits||[],losses:e.losses||[],equipment:e.equipment||[]});
  units=next;forts=afterForts;
 }
 // Final positions remain the last recorded positions. Final counts and fort HP come from result.
 const finalGroups=new Map(units);
 for(const a of r.armies||[])for(const g of a.groups||[]){const old=finalGroups.get(g.groupId);if(old)finalGroups.set(g.groupId,{...old,people:g.remainingPeople,escaped:!!g.escaped,withdrawal:a.withdrawal||old.withdrawal,...(g.climbId!==undefined?{climbId:g.climbId,landed:g.landed,climbRatio:g.climbRatio,wallGuard:g.wallGuard,guardId:g.guardId}:{})});}
 const finalForts=new Map(forts);
 for(const f of r.sections||r.forts||[]){const old=finalForts.get(f.id);if(old)finalForts.set(f.id,{...old,...f,hp:f.hp??f.after});}
 const finalMorale=(r.armies||[]).map(a=>({id:a.armyId,side:a.side,morale:a.remainingMorale}));
 // Real gear events recorded by background calculation. Last frame shows survivors only.
 const equipment=frames.length?frames[frames.length-1].equipment.filter(g=>g.count>g.destroyed):[];
 const representation=Math.max(1,Math.ceil(initial.reduce((n,g)=>n+g.people,0)/380));
 function totals(gs,ms){
  const o={left:{people:0,active:0,morale:0,armies:0},right:{people:0,active:0,morale:0,armies:0}};
  for(const g of gs){if(!o[g.side])continue;o[g.side].people+=g.people;if(!g.escaped&&!g.withdrawal&&!g.pending)o[g.side].active+=g.people;}
  for(const m of ms){if(!o[m.side])continue;o[m.side].morale+=m.morale||0;o[m.side].armies++}
  for(const t of Object.values(o))t.morale=t.armies?Math.round(t.morale/t.armies):0;
  return o;
 }
 const normal=g=>({...g,position:{x:g.x/W,y:g.y/H}});
 const toPoint=g=>g?{x:g.x/W,y:g.y/H}:null;
 function at(ms){
  const end=frames.length*ROUND_MS,time=clamp(ms,0,end);
  const done=time>=end;
  if(done||!frames.length){
   const g=[...finalGroups.values()];return {groups:g.map(normal),commanders,forts:[...finalForts.values()],terrain:s.terrain||[],equipment,representation,round:r.rounds,phase:1,done:true,attacks:[],losses:[],morale:finalMorale,summary:totals(g,finalMorale),outcome:r.outcome,type:s.type,fortArt:s.fortArt||'stockade'};
  }
  const i=Math.floor(time/ROUND_MS),f=frames[i],p=(time-i*ROUND_MS)/ROUND_MS,move=smooth(p/.44);
  const shot=p>=.46&&p<.79,hit=p>=.73&&p<.95,apply=p>=.74;
  const attackIds=new Set([...f.attacks,...f.fortHits].map(a=>a.from)),dryIds=new Set(f.attacks.filter(a=>a.dry).map(a=>a.from)),hitIds=new Set([...f.losses.map(a=>a.groupId),...f.attacks.map(a=>a.to)]);
  const g=[...f.next.values()].map(b=>{
   const a=f.prev.get(b.id)||b,travelling=Math.abs(a.x-b.x)+Math.abs(a.y-b.y)>1e-7;
   return {...b,x:mix(a.x,b.x,move),y:mix(a.y,b.y,move),size:apply?b.size:a.size,people:apply?b.people:a.people,
    escaped:apply?b.escaped:a.escaped,withdrawal:b.withdrawal||a.withdrawal,climbId:b.climbId,landed:apply?b.landed:a.landed,climbRatio:apply?b.climbRatio:a.climbRatio,wallGuard:b.wallGuard,guardId:b.guardId,
    moving:travelling&&p<.44,attack:shot&&attackIds.has(b.id),dryAttack:shot&&dryIds.has(b.id),hit:hit&&hitIds.has(b.id),falling:apply&&!a.escaped&&!b.escaped&&a.people>b.people,deadVisual:apply?Math.max(0,a.people-b.people):0,beforePeople:a.people,direction:travelling?Math.sign(b.x-a.x):(b.enemy?-1:1)};
  });
  const fs=[...(apply?f.afterForts:f.beforeForts).values()],positions=new Map(g.map(a=>[a.id,a]));
  for(const fort of fs)positions.set(fort.id,fort);for(const gear of f.equipment)positions.set(gear.id,gear);
  const attacks=shot||hit?[...f.attacks,...f.fortHits.map(a=>({...a,fort:true}))].map(a=>({...a,fromPoint:toPoint(positions.get(a.from)),toPoint:toPoint(positions.get(a.to)),unit:a.dry?'footman':meta[a.from]?.unit||(positions.get(a.from)?.kind==='tower'?'tower':'unknown'),progress:clamp((p-.46)/.31)})).filter(a=>a.fromPoint&&a.toPoint):[];
  const losses=apply?f.losses.map(a=>({...a,point:toPoint(positions.get(a.groupId)),progress:clamp((p-.74)/.26)})).filter(a=>a.point):[];
  const mm=apply?f.morale:f.beforeMorale;
  return {groups:g.filter(x=>!x.pending).map(normal),commanders,forts:fs,terrain:s.terrain||[],equipment:f.equipment.filter(g=>!apply||g.count>g.destroyed),representation,round:f.round,phase:p,done:false,attacks,losses,morale:mm,summary:totals(g,mm),type:s.type,fortArt:s.fortArt||'stockade'};
 }
 return {duration:frames.length*ROUND_MS,rounds:r.rounds,frameCount:frames.length,battleId:r.battleId,at};
}
function controller(onFrame,onState){
 let tape=null,position=0,speed=1,playing=false,handle=0,last=null;
 function emit(){if(!tape)return;onFrame(tape.at(position));onState({position,duration:tape.duration,speed,playing,done:position>=tape.duration,battleId:tape.battleId});}
 function cancel(){if(handle)cancelAnimationFrame(handle);handle=0;last=null;}
 function tick(now){handle=0;if(!playing||!tape)return;const delta=last===null?0:Math.min(120,now-last);last=now;position=Math.min(tape.duration,position+delta*speed);if(position>=tape.duration){playing=false;last=null;}emit();if(playing)handle=requestAnimationFrame(tick);}
 function play(){if(!tape||playing||position>=tape.duration)return;playing=true;last=null;emit();handle=requestAnimationFrame(tick);}
 function pause(){playing=false;cancel();emit();}
 return {load(t){cancel();playing=false;tape=t;position=0;emit();},play,pause,toggle(){playing?pause():play()},restart(){if(!tape)return;pause();position=0;emit();play();},seek(t){if(!tape)return;position=clamp(t,0,tape.duration);last=null;if(position>=tape.duration){playing=false;cancel()}emit();},skip(){if(!tape)return;pause();position=tape.duration;emit();},speed(n){if([1,2,4,8].includes(n)){speed=n;emit()}},clear(){cancel();playing=false;tape=null;position=0;onState({position:0,duration:0,speed,playing:false,done:false,battleId:null});},state(){return {position,duration:tape?.duration||0,playing,speed}}};
}
const api={build,controller,ROUND_MS};root.BATReplay=api;if(typeof module!=='undefined')module.exports=api;
})(globalThis);
