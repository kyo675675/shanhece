'use strict';
const {randomUUID}=require('node:crypto');
const {coded}=require('./accounts.cjs');
function createLobby(store,limit,online){
 const fresh=(owner=null)=>({worldId:randomUUID(),hostId:owner,phase:'waiting',settings:{players:limit,seconds:0,realmId:1},members:[]});
 let state=store.loadLobby()||fresh();
 function commit(next){store.saveLobby(next);state=next}
 function view(id){
  return {worldId:state.worldId,phase:state.phase,settings:state.settings,hostId:state.hostId,
   members:state.members.map(p=>({...p,online:online(p.id)})),you:id||null};
 }
 function admit(account,isHost){
  const n=structuredClone(state);if(!n.hostId&&!isHost)throw coded('HOST_NOT_READY');let member=n.members.find(p=>p.id===account.id);
  if(n.phase==='started'&&!member)throw coded('WORLD_STARTED');
  if(!member){
   if(n.members.length>=n.settings.players)throw coded('ROOM_FULL');
   member={id:account.id,name:account.name,seat:n.members.length+1,ready:false};n.members.push(member);
  }
  if(isHost&&n.phase==='waiting'){
   // The administrator key can recover an abandoned pre-game lobby.
   n.hostId=account.id;
  }
  if(!n.hostId&&isHost)n.hostId=account.id;
  if(n.phase==='waiting')member.ready=false;
  commit(n);return view(account.id);
 }
 function leave(id){
  if(state.phase!=='waiting')return;
  const n=structuredClone(state),m=n.members.find(p=>p.id===id);
  if(m?.ready){m.ready=false;commit(n)}
 }
 function command(id,msg){
  const n=structuredClone(state),member=n.members.find(p=>p.id===id);
  if(!member)throw coded('NO_SEAT');
  const host=n.hostId===id;
  if(msg.type==='lobby.new'){
   if(!host)throw coded('HOST_ONLY');
   const next=fresh(id);next.members=state.members.filter(p=>online(p.id)).map((p,i)=>({id:p.id,name:p.name,seat:i+1,ready:false}));
   store.archiveAndSave(state,next);state=next;return view(id);
  }
  if(msg.type==='lobby.ready'){
   if(n.phase!=='waiting'||typeof msg.ready!=='boolean')throw coded('LOBBY_LOCKED');
   member.ready=msg.ready;
  }else{
   if(!host)throw coded('HOST_ONLY');
   if(n.phase!=='waiting')throw coded('LOBBY_LOCKED');
   if(msg.type==='lobby.configure'){
    if(!Number.isInteger(msg.players)||msg.players<1||msg.players>limit||msg.players<n.members.length||!Number.isInteger(msg.seconds)||msg.seconds<0||msg.seconds>86400)throw coded('INVALID_SETTINGS');
    n.settings={players:msg.players,seconds:msg.players===1?0:msg.seconds,realmId:1};
    for(const p of n.members)p.ready=false;
   }else if(msg.type==='lobby.remove'){
    const target=n.members.find(p=>p.id===msg.accountId);
    if(!target||target.id===id)throw coded('INVALID_SEAT');
    n.members=n.members.filter(p=>p!==target);
    n.members.forEach((p,i)=>{p.seat=i+1;p.ready=false});
   }else if(msg.type==='lobby.start'){
    if(n.members.length!==n.settings.players||!n.members.every(p=>p.ready&&online(p.id)))throw coded('NOT_READY');
    n.phase='started';n.startedAt=Date.now();
    for(const p of n.members)p.villageId=randomUUID();
    // M03-03 consumes this immutable start manifest to instantiate the existing M02 engine.
   }else throw coded('UNKNOWN_MESSAGE');
  }
  commit(n);return view(id);
 }
 commit(state);
 return {view,admit,leave,command};
}
module.exports={createLobby};
