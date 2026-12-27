// Asset records are plain save data. Replays never call any of the functions below.
function batLedger(result,cfg,force){
 const side=GameState.batReplays.find(x=>x.snapshot.battleId===result.battleId)?.snapshot.sides.left;
 const record={id:result.battleId,mode:cfg.mode,commander:side?.commanderId,day:GameState.day,full:false,transfers:[],
  forces:result.armies.map(a=>({army:a.armyId,owner:side?.armies.find(x=>x.id===a.armyId)?.ownerId||'enemy',side:a.side,before:a.initialPeople,remaining:a.remainingPeople,
   losses:a.unclassifiedLoss,routed:a.routedPeople,powder:a.consumed.gunpowder,gear:a.gearDestroyed})),
  groups:result.armies.flatMap(a=>a.groups.map(g=>({...g,side:a.side,armyId:a.armyId}))),enemyBefore:{...force.stock},enemyEquipmentBefore:{...enemyEquipment(force)}};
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
function batUnitName32(id){
 if(id==='militia')return '護村鄉勇';
 return UNIT_TYPES.find(u=>u.id===id)?.name.replace(/^\s*[^\p{L}\p{N}]+/u,'').trim()||'部隊';
}
function batLedgerHTML(l){
 if(!l)return '';
 const rows=(l.forces||[]).map((a,i)=>'<tr><td>'+escapeHtml(a.side==='right'?'敵軍':a.owner==='nation'?'本國援軍':'我軍')+'・第'+(i+1)+'隊</td><td>'+a.before+'</td><td>'+a.remaining+'</td><td>'+a.losses+'</td><td>'+a.routed+'</td><td>'+a.powder+'</td></tr>').join('');
 const groups=(l.groups||[]).map(g=>'<tr><td>'+(g.side==='left'?'我軍':'敵軍')+'</td><td>'+escapeHtml(batUnitName32(g.unit))+' '+(g.tier?'第'+g.tier+'階':'民兵')+'</td><td>'+g.initialPeople+'</td><td>'+g.remainingPeople+'</td><td>'+Number(g.damageDealt||0).toFixed(2)+'</td><td>'+Number(g.fortDamage||0).toFixed(1)+'</td><td>'+g.unclassifiedLoss+'</td><td>'+[g.casualties?.dead||0,g.casualties?.heavy||0,g.casualties?.light||0,g.casualties?.captured||0].join('／')+'</td><td>'+g.routed+'</td></tr>').join('');
 const list=bag=>Object.entries(bag||{}).filter(([,n])=>n>0).map(([k,n])=>escapeHtml(k==='copper'?'銀錢':cargoName(k))+' × '+n).join('、')||'無';
 const table=(headers,body)=>'<div style="overflow:auto"><table style="width:100%;border-collapse:collapse"><thead><tr>'+headers.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+body+'</tbody></table></div>';
 return '<div class="card-item"><div class="section-title">兵力與戰鬥紀錄</div>'+table(['部隊','戰前','剩餘','接敵損失','潰散','火藥'],rows)+(groups?'<h3>逐兵種／兵階戰鬥明細</h3>'+table(['陣營','兵種','戰前人數','接敵後','有效傷害（折合人數）','城防傷害','接敵損失','陣亡／重傷／輕傷／被俘','潰散'],groups)+'<div class="text-dim">有效傷害為接敵演算累計（非憑空戰損比）；人員結算依實際受擊、傷亡分類及撤退處理。不含另計之軍備解編。</div>':'<p>舊版戰報未保存逐兵種資料；不補造數字。</p>')+'<div>結算時戰場暫存：'+list(l.cached)+'</div>'+l.transfers.filter(x=>x.to==='enemy').map(x=>'<div>敵軍接收 '+fmtCopper(x.cash)+'、'+list(x.inventory)+'</div>').join('')+'</div>';
}
