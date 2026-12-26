// Asset records are plain save data. Replays never call any of the functions below.
function batLedger(result,cfg,force){
 const side=GameState.batReplays.find(x=>x.snapshot.battleId===result.battleId)?.snapshot.sides.left;
 const record={id:result.battleId,mode:cfg.mode,commander:side?.commanderId,day:GameState.day,full:false,transfers:[],
  forces:result.armies.map(a=>({army:a.armyId,owner:side?.armies.find(x=>x.id===a.armyId)?.ownerId||'enemy',side:a.side,before:a.initialPeople,remaining:a.remainingPeople,
   losses:a.unclassifiedLoss,routed:a.routedPeople,powder:a.consumed.gunpowder,gear:a.gearDestroyed})),
  enemyBefore:{...force.stock},enemyEquipmentBefore:{...enemyEquipment(force)}};
 return record;
}
function batRecipient(cfg){
 const parties=cfg.parties||[cfg.party];
 return parties.find(p=>p?.transport&&!p.assetsSettled&&!wiped(p)&&localPeople(p)>0)||null;
}
function batCaptureAll(cfg,force,cache,l){
 if(l.full)return l.message;
 const p=batRecipient(cfg),village=['intercept','defense'].includes(cfg.mode)&&!p;
 const recipient=p?.partyId||'村落';
 const money=force.stock.copper||0;
 if(p)p.loot=(p.loot||0)+money;
 else GameState.copper+=money;
 if(money)m02In(m02Find(p)||GameState,()=>cashBook(cfg.mode==='escort'?'商隊':p?'軍隊':'村落','全滅繳獲',money));
 force.stock.copper=0;
 l.transfers.push({from:'enemy',to:recipient,item:'copper',amount:money});
 let held=0,loaded=0;
 for(const bin of [force.stock,enemyEquipment(force)]){
  for(const [k,n] of Object.entries(bin)){
   if(!(n>0)||k==='copper')continue;
   const got=p?m02In(m02Find(p)||GameState,()=>storeBattleLoot(k,n,p)):village?addStockSafe(k,n):0;
   const left=n-got;
   if(left>0)cache[k]=(cache[k]||0)+left;
   bin[k]=0;loaded+=got;held+=left;
   l.transfers.push({from:'enemy',to:recipient,item:k,amount:got,cache:left});
  }
 }
 for(const r of GameState.pursuit.filter(r=>force.records?.includes(r.id))){
  for(const [k,n] of Object.entries(r.lost))r.back[k]=n;
 }
 l.full=true;l.message='全滅繳獲 '+fmtCopper(money)+'，入庫或裝載 '+loaded+'，戰場暫存 '+held+'。';
 return l.message;
}
function batFinalize(cfg,force,ledger,cache,logs,outcome){
 const teams=cfg.parties||[cfg.party];
 const stock=force.stock;
 for(const p of teams)m02In(m02Find(p)||GameState,()=>{
  if(!p?.transport||p.assetsSettled||p.reservePool||cfg.mode==='escort')return;
  const lost=wiped(p);
  if(lost&&outcome==='lose'&&ledger.forces.some(a=>a.side==='right'&&a.remaining>a.routed)){
   const transfer={from:p.partyId,to:'enemy',cash:p.loot||0,inventory:{...p.supplies},prisoners:p.prisoners||0,porters:p.transport.porters||0};
   for(const [k,n] of [['horse',p.transport.horses],['cattle',p.transport.cattle]])if(n)transfer.inventory[k]=(transfer.inventory[k]||0)+n;
   for(const [k,n] of Object.entries(transfer.inventory))if(n>0)stock[k]=(stock[k]||0)+n;
   stock.copper=(stock.copper||0)+transfer.cash;
   force.prisoners=(force.prisoners||0)+transfer.porters+transfer.prisoners;
   if(transfer.cash)cashBook('軍隊','覆沒損失',-transfer.cash);
   p.loot=0;p.supplies={};p.prisoners=0;p.delivery={};
   p.transport.cattle=p.transport.horses=0;
   ledger.transfers.push(transfer);
   logs.push('【覆沒】'+p.partyId+' 的隨軍現金、貨物與牲畜由敵軍接收。');
  }else if(!lost){
   // Refit can reduce available carriers. Put excess somewhere recoverable.
   let excess=partyCargoUsed(p)-p.transport.capacity;
   for(const [k,n] of Object.entries(p.supplies||{})){
    if(excess<=1e-8)break;
    const weight=cargoWeight(k);
    if(!Number.isFinite(weight)||weight<=0||!(n>0))continue;
    const amount=Math.min(n,Math.ceil(excess/weight));
    p.supplies[k]-=amount;cache[k]=(cache[k]||0)+amount;excess-=amount*weight;
    ledger.transfers.push({from:p.partyId,to:'cache',item:k,amount});
   }
  }
  (p.batReports??=[]).push(ledger.id);
 });
 ledger.teams=teams.filter(Boolean).map(p=>({id:p.partyId,owner:batOwner(p),operator:batOperator(p),inventory:{...p.supplies},loot:p.loot||0}));
 ledger.enemyAfter={...stock};ledger.enemyEquipmentAfter={...force.equipment};
 ledger.cached={...cache};
 ledger.outcome=outcome;
 const bucket=GameState.battleCaches?.find(x=>x.stock===cache);
 if(bucket){bucket.battleId=ledger.id;bucket.owner='player';}
 const snapshots=GameState.batReplays.find(x=>x.snapshot.battleId===ledger.id);
 if(snapshots)snapshots.ledger=ledger;
}
function batLedgerHTML(l){
 if(!l)return '';
 const rows=l.forces.map(a=>'<div>'+escapeHtml(a.side==='right'?'敵軍':a.owner==='nation'?'本國援軍':(m02Group()?'村莊 '+a.owner.replace(/^P/,'')+'・':'我軍 ')+a.army)+'　'+a.before+' → '+a.remaining+' 人｜潰散 '+a.routed+'｜火藥 '+a.powder+'</div>').join('');
 const list=bag=>Object.entries(bag||{}).filter(([,n])=>n>0).map(([k,n])=>escapeHtml(cargoName(k))+' × '+n).join('、')||'無';
 return '<details class="card-item"><summary>戰後清冊 · '+escapeHtml(l.id)+' · 統領 '+escapeHtml(l.commander||'本軍')+'</summary>'+rows+'<div>結算時戰場暫存　'+list(l.cached)+'</div>'+l.transfers.filter(x=>x.to==='enemy').map(x=>'<div>敵軍接收　'+fmtCopper(x.cash)+'、'+list(x.inventory)+'</div>').join('')+'</details>';
}
