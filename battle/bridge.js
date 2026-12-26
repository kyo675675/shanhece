// BAT-INT-02. The main world owns the ledger. The engine only resolves an isolated encounter.
function batSeed(key){
 let v=GameState.batSeed>>>0;
 for(const c of key)v=Math.imul(v^c.charCodeAt(0),16777619)>>>0;
 return v;
}
function batScout(t){
 const id=String(t.id),day=GameState.day,unit=t.partyId||t.leaderId||'scout';
 const key=JSON.stringify([unit,id,day]),history=GameState.batScouts??={};
 if(history[key])return;
 const dice=BATIntel.roll(GameState.batSeed,key),leader=officer32(t.leaderId);
 const bonus=Math.floor(ability32(leader,'scholar')/20)+Math.round(skill32(leader,'識人')*10)+Number(hasTech('mil_t1'))+Number(edictOn('military','patrol_guard'));
 const level=BATIntel.grade(dice+bonus);
 history[key]={day,dice,bonus,level};recordIntel(id,level);
 ecologyLog('斥候擲出 '+dice+'，修正 +'+bonus+'，情報第 '+level+' 階。');
}
function batFight(cfg,ours,theirs,force,logs){
 const world=GameState,seq=(world.batSequence||0)+1,day=world.day;
 const battleId='BAT-'+day+'-'+seq, defense=cfg.mode==='defense';
 const target=cfg.national?.site||cfg.siteId||cfg.campId||(cfg.roamId?'R'+cfg.roamId:cfg.city34)||cfg.mode;
 const fort=defense?{wall:world.hp32,maxWall:wall32[world.walls]}:cfg.siege?(cfg.city34?force.fort:fortFor(cfg.campId)):null;
 const forts=[];
 for(const kind of ['wall','gate']){
  const max=fort?.[kind==='wall'?'maxWall':'maxGate'];
  if(max>0)forts.push({id:kind,kind,hp:Math.min(max,Math.max(0,fort[kind]||0)),maxHp:max});
 }
 const left={kind:'player',commanderId:'player',intel:cfg.campId||cfg.roamId?intelLevel(target):0,armies:[],deploymentMode:'last',previousDeployment:[]};
 const right={kind:'npc',commanderId:'enemy',intel:0,armies:[],deploymentMode:'auto'};
 const links=new Map(),byGroup=new Map(),pool=new Map(),home={ownerSeat:m02Seat()},owners=new Map();
 const operators=ours.map(sq=>{const p=sq.owner||cfg.party||home;return p.operatorSeat||p.ownerSeat||m02Seat(world)});
 left.commanderId='P'+Math.min(...operators);
 for(const sq of ours){const p=sq.owner||cfg.party||home;if(!owners.has(p))owners.set(p,[]);owners.get(p).push(sq);}
 const toLevel=n=>Math.max(0,Math.min(10,Math.trunc(n||0)));
 function addArmy(p,list,enemy){
  const side=enemy?right:left,id=(enemy?'E':'P')+side.armies.length,ownerId=enemy?'enemy':p.national?'nation':'P'+(p.ownerSeat||m02Seat());
  const stock=enemy?force.stock:inVillage(p)?GameState.campStock:p.supplies||GameState.campStock;
  const morale=enemy?force.morale:p.spirit??normal32(p);
  const army={id,ownerId,operatorId:side.commanderId,baseId:ownerId,homeId:ownerId,groups:[],inventory:{},officers:[],supportPeople:0,cash:0,
    morale:Math.min(120,Math.max(0,morale??70)),fatigue:Math.max(0,Math.min(25,p.fatigue||0)),powderCarry:p.powder32||0,
    technologies:enemy||p.national?[]:Array.from({length:10},(_,i)=>'mil_t'+(i+1)).filter(k=>hasTech(k)),
    policies:!enemy&&p.boost32&&edictOn('military','battle_ready')?['battle_ready']:[],training:enemy?force.training||1:p.national?p.training:cfg.national?(NATION_ROLES[p.role]||NATION_ROLES.center)[1]*(p.suppliedToday?1:.4):cfg.escortBonus||1};
  if(!enemy&&!p.national){
   army.commandSeat=p.operatorSeat||p.ownerSeat||m02Seat();army.ownerSeat=p.ownerSeat||m02Seat();army.worldPartyId=p.partyId||'reserve';
   army.offline=batOffline(p);army.villageDefense=defense;
   if(army.offline&&p.batPolicy){
    army.stopLoss={};if(p.batPolicy.people!=null)army.stopLoss.lossFraction=p.batPolicy.people/100;
    if(p.batPolicy.morale!=null)army.stopLoss.minMorale=p.batPolicy.morale;
    if(p.batBase)army.departureAssets={people:p.batBase.people};
   }
  }
  const officers=new Map();
  function officer(key){
   const g=!enemy&&key&&officer32(key);if(!g||g.injury||g.captured)return null;
   if(!officers.has(key)){const oid=id+'-o'+officers.size;officers.set(key,oid);army.officers.push({id:oid,name:g.name,stats:{martial:ability32(g,'martial')},skills:(g.skills||[]).filter(x=>x&&typeof x==='object'),specialty:g.specialty});}
   return officers.get(key);
  }
  army.leaderId=p.national?null:officer(p.leaderId||(!cfg.parties&&cfg.leaderId));
  let demand=0;
  for(const sq of list){
   const crew=sq.id==='artillery'?5:1,n=Math.floor(sq.men/crew);
   if(!n||n*crew!==sq.men)throw Error('編制人數有誤 '+sq.id);
   const level=toLevel(p.national?0:enemy?force.levels?.[sq.id]:techLevel32(sq.id));
   const preset=batOffline(p)&&p.batDefense?p.batDefense:p;
   const form=preset.formation?.[sq.id],manual=!enemy&&Array.isArray(form)&&form.length===9&&sum32(form)>0;
   const parts=manual?split32(n,form):[n];
   parts.forEach((count,j)=>{
    if(!count)return;
    const wing=manual?wings32[j]:0;
    const officerId=wing?officer(p.deputies?.[wing-1]):army.leaderId;
    const order=officerId&&crew===1?preset.orders32?.[wing]||0:0;
    const tactic=[1,6].includes(order)?'hold':[3,4,8].includes(order)?'counter':[5,7,9].includes(order)?'ranged':'advance';
    const g={id:id+'-g'+army.groups.length,unit:sq.id,tier:sq.tier??sq.armorTier,count,level,tactic,position:null,officerId};
    if(manual){g.position={x:.25-Math.floor(j/3)*.1,y:(j%3+.5)/3};left.previousDeployment.push({...g,armyId:id});}
    army.groups.push(g);byGroup.set(g.id,sq);
    demand+=sq.id==='artillery'?count*5:sq.id==='gunner'?count*.5:0;
   });
  }
  if(!pool.has(stock))pool.set(stock,[]);
  pool.get(stock).push({army,demand});
  links.set(id,{p,stock,army});side.armies.push(army);
 }
 for(const [p,list] of owners)m02In(m02Find(p)||world,()=>addArmy(p,list,false));
 if(cfg.preview)return BATDeployment.planSide('left',left,left.previousDeployment);
 if(cfg.national?.squads.length){
  for(const sq of cfg.national.squads)rowsForNation(sq);
  addArmy(cfg.national.ally,cfg.national.squads,false);
 }
 function rowsForNation(sq){sq.initial=sq.men;}
 addArmy(force,theirs,true);
 // Share one reserve only once, even when several defenders use the same camp.
 for(const [stock,entries] of pool){
  let remaining=Math.floor(stock.gunpowder||0),weight=sum32(entries,e=>e.demand);
  for(const {army,demand} of entries){
   const share=weight?Math.floor(remaining*demand/weight):0;
   army.inventory.gunpowder=share;remaining-=share;weight-=demand;
  }
  for(const [k,n] of Object.entries(stock))if(k.startsWith('gear:')&&n>0&&Object.hasOwn(BATData.siegeGear,k.slice(5)))entries[0].army.inventory[k]=n;
 }
 const type=forts.length?(defense?'defense':'siege'):cfg.mode==='intercept'||[...owners.keys()].some(p=>p.orders32?.includes(3))?'ambush':'field';
 const snapshot={schemaVersion:'BAT/1',battleId,revision:GAME_VERSION+'-'+seq,round:day,seed:batSeed(battleId+'-'+target),siteId:String(target),type,attacker:defense||cfg.national?.defending?'right':'left',forts,terrain:[],sides:{left,right}};
 const result=BATContract.resolve(snapshot);
 if(result.status!=='resolved-preview')throw Error('戰局資料不符 '+(result.errors||result.reasons||[]).join('、'));
 const rows=new Map([...ours,...theirs,...(cfg.national?.squads||[])].map(s=>[s,{men:0,fled:0,initial:0}]));
 const ammo=[0,0],morale=[0,0],people=[0,0];
 for(const a of result.armies){
  const i=a.side==='left'?0:1;
  ammo[i]+=a.consumed.gunpowder;morale[i]+=a.remainingMorale*a.initialPeople;people[i]+=a.initialPeople;
  for(const g of a.groups){
   const row=rows.get(byGroup.get(g.groupId));
   row.initial+=g.initialPeople;
   if(g.routed)row.fled+=g.remainingPeople;else row.men+=g.remainingPeople;
  }
 }
 for(const [sq,r] of rows)if(r.initial!==sq.initial||r.men+r.fled>sq.initial)throw Error('方陣人數核對失敗');
 for(const [sq,r] of rows)Object.assign(sq,{men:r.men,fled:r.fled,level:toLevel(ours.includes(sq)?m02In(m02Find(sq.owner||cfg.party)||world,()=>techLevel32(sq.id)):force.levels?.[sq.id])});
 for(const a of result.armies){
  const {p,stock}=links.get(a.armyId);
  if(a.consumed.gunpowder)stock.gunpowder-=a.consumed.gunpowder;
  for(const [key,n] of Object.entries(a.gearDestroyed))stock[key]-=n;
  p.powder32=a.powderCarryAfter;p.wings=Array(5).fill(a.remainingMorale);
  if(a.side==='left'){p.spirit=a.remainingMorale;p.fatigue=a.fatigueAfter;}
 }
 for(const f of result.forts){if(defense)world.hp32=f.after;else fort[f.kind]=f.after;}
 world.batSequence=seq;
 const archive=world.batReplays??=[];
 archive.unshift({snapshot,result});archive.splice(8);
 logs.push('【方陣交戰】'+battleId+' · '+result.rounds+' 回合');
 for(const r of result.roundSummaries)logs.push('第 '+r.round+' 回合｜我軍 '+r.left+' 人，敵軍 '+r.right+' 人');
 for(const f of result.forts)logs.push((f.kind==='wall'?'城牆':'城門')+'耐久 '+f.before+' → '+f.after);
 return {battleId,armies:result.armies,contact:result.contact,ammo,morale:morale.map((n,i)=>n/Math.max(1,people[i])),outcome:result.outcome};
}
function batReplay(id){
 const rec=GameState.batReplays?.find(x=>x.snapshot.battleId===id);
 if(!rec)return showToast('此戰已超出最近八場重播範圍');
 const tape=BATReplay.build(rec.snapshot,rec.result);
 if(!tape)return showToast('重播資料不完整');
 const dlg=document.createElement('dialog');
 dlg.style.cssText='width:min(94vw,1280px);background:#172322;color:#f9e4ae;border:1px solid #a98b54;padding:12px';
 dlg.innerHTML='<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap"><strong>戰場重播</strong><span style="flex:1"></span><button>暫停</button><button>倍速 ×1</button><button>重播</button><button>跳至戰果</button><button>關閉</button></div><canvas width="1600" height="900" style="display:block;width:100%;max-height:77vh;object-fit:contain;margin-top:8px"></canvas><input type="range" aria-label="重播進度" style="width:100%" min="0" value="0">';
 document.body.append(dlg);dlg.showModal();
 const view=BATBattlefieldView.mount(dlg.querySelector('canvas')),buttons=dlg.querySelectorAll('button'),slider=dlg.querySelector('input');
 slider.max=tape.duration;
 const player=BATReplay.controller(f=>{view.setScene(f);dlg.querySelector('span').textContent='第 '+f.round+' 回合　我軍 '+f.summary.left.people+'　敵軍 '+f.summary.right.people;},s=>{slider.value=s.position;buttons[0].textContent=s.playing?'暫停':'播放';buttons[1].textContent='倍速 ×'+s.speed;});
 buttons[0].onclick=()=>player.state().position>=tape.duration?player.restart():player.toggle();
 buttons[1].onclick=()=>player.speed(player.state().speed===8?1:player.state().speed*2);
 buttons[2].onclick=()=>player.restart();buttons[3].onclick=()=>player.skip();buttons[4].onclick=()=>dlg.close();
 slider.oninput=()=>player.seek(+slider.value);
 dlg.onclose=()=>{player.clear();dlg.remove()};dlg.onkeydown=e=>e.stopPropagation();player.load(tape);player.play();
}
function batPreview(index){
 const party=parties32()[index];if(!party)return;
 const roster=party.escort||party,formation={};
 units32.forEach((id,k)=>{const row=slots32.map((_,j)=>num32('cell'+j+'_'+k));formation[id]=sum32(row)?row:auto32(id);});
 const p={...roster,formation,leaderId:party.leaderId,deputies:[1,2,3,4].map(i=>el32('dp'+i).value),orders32:[0,1,2,3,4].map(i=>num32('order32_'+i))};
 const groups=[];
 for(const u of UNIT_TYPES){
  let remaining=p.squadCounts?.[u.id]||0;
  for(const tier of [3,2,1]){
   const count=Math.min(remaining,p.tiers?.[u.id]?.[tier]||0);remaining-=count;
   if(count)groups.push({id:u.id,tier,men:count*(u.manpower||1)});
  }
 }
 if(!groups.length)return showToast('本隊暫無已編制兵團');
 const plan=batFight({preview:true,party:p,mode:'field'},groups,[],{},[]);
 if(!plan.ok)return showToast(plan.errors.join('、'));
 const canvas=el32('batPreviewCanvas');canvas.hidden=false;
 const view=canvas.batView??=BATBattlefieldView.mount(canvas);view.setGroups(plan.groups);canvas.scrollIntoView({block:'nearest'});
}
