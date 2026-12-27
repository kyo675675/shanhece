/* MAP-FIX-02: read-only help drawn from current rules and catalogs. */
const mapFixAttributes={
 martial:'武略：軍令政令倍率 1＋武略÷100；初始軍隊士氣依主將每10點武略＋1。有作戰將領的非火砲兵團，其攻防各加主將武略×0.2%及副將（無則主將）武略×0.3%。亦參與軍事科技研發。',
 scholar:'博學：招撫格物令倍率 1＋博學÷100；開棚招賢增加候召人數。格物院每名將領基礎日研析點為（博學×70%＋該分支屬性×30%）÷10，再受專長、科技、協作及欠費影響。',
 agri:'農業：勸課農麻令倍率 1＋農業÷100，影響啟用政令的開墾、育種、森林等加成，亦計入農牧醫政分支研析。未受任命不會對全部農田直接加成。',
 craft:'百工：考工營造令倍率 1＋百工÷100，影響啟用政令的施工、工坊、冶煉及增產，亦計入工匠科技研析。',
 trade:'商賈：通商惠工令倍率 1＋商賈÷100；商隊或交易將領議價成功率為商賈%。交易所手續費減免為商賈÷200＋商路專長（最高100%）。商業科技研析亦使用此值。'
};
const mapFixSkills={
 '疾行':'出征行軍速度增加專長比例；商隊使用商路。','佈陣':'戰鬥防禦倍率加專長比例；任軍令時亦參與城防值計算。','槍將':'長槍兵攻擊倍率加專長比例（雙倍品階）。','弓將':'弓弩兵攻擊倍率加專長比例（雙倍品階）。','騎將':'騎兵攻擊倍率加專長比例（雙倍品階）。','威壓':'商隊領隊遇襲率乘以 1－專長比例，倍率最低0.5。','陷陣':'主將在非防守戰的攻擊加成。',
 '盾將':'刀盾兵攻擊倍率加專長比例（雙倍品階）。','火器':'火銃攻擊倍率加專長比例（雙倍品階，火砲另計）。','軍需':'正規軍每日口糧乘以 1－專長比例；軍中鄉勇、挑夫及主將口糧另計。','鼓舞':'戰鬥傷亡造成的士氣減損乘以 1－專長比例。','固守':'防守時的兵團防禦倍率加專長比例。',
 '識人':'招賢額外人數按專長比例×20取整；另影響候選品級及斥候情報檢定。','科研':'將領研析點乘以 1＋專長比例（雙倍品階）。','醫術':'重傷惡化率乘以 1－專長比例。須選為招撫格物令作用專長。','藥理':'醫藥工坊產速加成。須作招撫格物令作用專長。','授業':'研發中的屬性及專長研習經驗加成。','仁心':'康復速度倍率增加專長比例。須作招撫格物令作用專長。',
 '開荒':'開墾工程進度加專長比例。','精耕':'農田收成加成增加專長比例。','馴獸':'育種進度倍率加專長比例。','儲糧':'受潮損耗率乘以 1－專長比例。','圍獵':'狩獵產量倍率加專長比例。','林務':'林木再生倍率加專長比例。',
 '巧匠':'兵械工坊生產倍率增加。','築城':'施工進度倍率增加。','冶煉':'冶煉工坊產速倍率增加。','天衣':'紡織染坊產速倍率增加。','百鍊':'工坊額外產出機率增加（火砲不額外增產）。','精製':'工坊生產倍率加專長比例。',
 '議價':'成功議價時買入折扣與賣出溢價按專長比例；沒有議價專長的成功基本幅度為5%。','商路':'商隊及軍隊行軍速度增加；交易所減免手續費。','通商':'定期商約轉運費減免所使用的專長加成。','馱運':'領隊商隊總載重乘以 1＋專長比例。','營商':'投資時追加用於發展度及影響力的有效投入。'
};
function mapFixStatTip(k){return mapFixAttributes[k]||''}
function mapFixSkillTip(x){return (mapFixSkills[x.baseName]||x.detail||x.effect||'')+'｜目前 '+Math.round((x.bonus||0)*100)+'%｜'+(x.rank>=3?'已達最高品階':'專長經驗 '+(x.xp||0)+'／'+(30*((x.rank||0)+1)**2))}
function mapFixOfficerDetails(g){
 const statRows=Object.entries(mapFixAttributes).map(([k,v])=>{const n=g.stats[k]||0;return '<div><b>'+escapeHtml(attributes32[k])+' '+n+'</b>｜屬性經驗 '+Math.round((g.xp?.[k]||0)*10)/10+'／'+(n>=100?'已滿':xpNeed32(n))+'｜領悟進度 '+Math.round((g.learning?.[k]||0)*10)/10+'／'+(30*(1+g.skills.length)**2)+'<small style="display:block">'+escapeHtml(v)+'</small></div>'}).join('');
 return '<details class="card-item"><summary>五維與成長詳情</summary>'+statRows+'<p>新將領初始專長從最高五維對應系列抽取；同分依欄位順序。執掌依對應五維累積經驗且僅指定作用專長取得該次政令專長經驗；研發、行軍及作戰按各自活動累積。五維上限100、專長上限5個。</p></details>';
}
const mapFixGuide={
 census:['民房每座1／2／3級容納4／12／30名村內人口。總人口包含外派及各署人員；閒置人口是總人口扣去已編制及傷員、將領等。','招募流民每人耗糧10，受村內床位及候召人數限制，每8日刷新。村民缺糧按比例累積三個缺糧日死亡一人，足糧一日清零。','民心產出倍率：90以上1.2、80以上1.1、60以上1、40以上0.9、20以上0.75、低於20為0.5。高稅20每3回合民心－2；俸餉欠費逾5日民心－3；民心低於30每7日若有閒人流失1人。','定額稅收入為村落淨人口×當前稅率（0／10／15／20文），新局預設15文。戶計簿依各署登記收入、支出及調撥。'],
 agri:['穀倉1／2／3級提供農麻戶10／30／100個編制名額，另有初始10名。稻、麻、藥田等依輪作及人力結算，春1播種，秋30採收。','森林再生基礎40，有農牧或百工T1基礎加15；乘上山林養護與林務倍率。育種與狩獵分別受科技及對應專長。','日糧與馬料分開；鮮肉、大米、臘肉與乾糧依既有順序撥補。育種、農地政令另計需求。'],
 workshop:['工坊使用指定配方、庫存與工人。工坊編制上限為20＋工坊數×10；配方達成才開工，成品達標或庫容不足暫停。','各類工坊產速按對應工坊專長、科技及政令；百鍊提高額外產出機率，火砲排除額外增產。欠維護5／10／15日以上，工作倍率依次0.75／0.5／0。'],
 trade:['城鎮佔有度＝對城鎮累積影響力÷發展度×100%。交易、投資等按各自規則累積；國戰敵國禁運。','價格受基價、盛產／緊缺、當地物價風向、佔有度及議價影響。盛產不收購；緊缺不出售；正常在售商品收購價按標準價一半。商業科技和議價優勢合計上限50%。','議價一次鎖定至本次城鎮訪問完成，商賈%成功率，專長幅度或無專長基本5%。商隊貨物受載重與隨行補給限制。','聲望分級門檻0、100、300、700、1500、3000、5000、8000；歷史最高解鎖遠行及委託星級，現值用於其他加成。'],
 build:['民房每座1／2／3級4／12／30床；穀倉每座容量3000／10000／30000（另有村庫基礎500，農牧T3穀倉乘1.2）。','軍營及商棧1～10級人口容量分別50、100、150、200、300、400、500、650、800、1000。格物院席位依等級；城牆耐久由當前城牆級別決定。','工程按實際報價扣材料與排定所需人力；升級完工才增加容量。施工速度＝基礎加科技、督工趕建、築城等，開墾另計農政。'],
 academy:['日研析點＝（博學×70%＋科技分支屬性×30%）÷10×（1＋科研專長），多人合作按個別研究點排名衰減，再套用科技政令及維護倍率。','前置科技須逐級研成；研究席位依格物院等級，最高可研究階級為等級×2。兵種專研還須符合兵法軍制前置。','研發、博學、對應分支與專長經驗各自累積；詳細各級效果見現有科技項目說明。'],
 military:['戰鬥由方陣引擎計算攻擊、防禦、射程、傷亡、士氣、城防及勝敗；下方平時／戰時城防是村防估值，不代表戰鬥直接扣血。','城牆分兩段判定、中央城門可破門；步兵到牆後準備一回合，每回合登牆存活方陣的10%（至少1人），守軍反擊可降低比例。攻守近戰倍率依城牆剩餘耐久與登牆比例計算；步兵城牆10%、城門30%，騎兵5%、10%，一般遠程不傷城防，攻城器械依原破壞力。破門、破牆或奪牆後恢復原交戰。士氣低於40觸發潰散；撤離成功的潰散人員流入鄉野，未撤離的戰敗者可能被俘。','火砲每組5人；火銃及火砲需火藥；防具、武器隨兵種兵階決定，軍糧按兵種每日消耗及科技專長計算。','已編制後備軍使用軍營名額，護村鄉勇由閒置村民編成、不需裝備。正規軍整編只使用鄉勇及對應軍備。'],
 edict:['政令必須由在村、未受傷且未被俘的將領執掌，當日支出完成後生效。倍率＝1＋對應五維÷100；專長僅對相關運算另外加成。','作用專長可在同系列中選擇，政令活動會累積對應五維及選中專長經驗。未啟用、離村或未支付當日費用時，相關政令不生效。']
};
function mapFixRows(rows){return rows.map(x=>'<li>'+escapeHtml(x)+'</li>').join('')}
function mapFixGuidePanel(h){
 const rows=mapFixGuide[h]||[];return '<details class="card-item"><summary>數值作用與計算規則</summary><ul>'+mapFixRows(rows)+'</ul><button class="btn-sm" onclick="mapFixRulebook()">完整數值典籍</button></details>';
}
function mapFixRulebook(){
 const skillRows=pool32.map(x=>'<tr><td>'+escapeHtml(attributes32[x.stat])+'</td><td>'+escapeHtml(x.name)+'</td><td>'+escapeHtml(mapFixSkills[x.name]||x.effect)+'</td><td>'+SPECIALTY_TIERS.map((_,i)=>Math.round(spec32(x,i).bonus*100)+'%').join('／')+'</td></tr>').join('');
 const gov=Object.values(EDICT_CONFIG).map(x=>'<h4>'+escapeHtml(x.title)+'</h4><ul>'+mapFixRows(x.policies.map(p=>p.name+'｜'+p.desc))+'</ul>').join('');
 const tech=TECH_BRANCHES.map(b=>'<details><summary>'+escapeHtml(b.name)+'</summary><ul>'+mapFixRows(b.items.map(t=>'T'+t.tier+' '+t.name+'｜'+t.desc))+'</ul></details>').join('');
 const unitRows=BATData.units.filter(u=>BATCombatData.order.includes(u.id)).map(u=>{const v=BATCombatData.combat[BATCombatData.order.indexOf(u.id)];return '<tr><td>'+escapeHtml(u.name)+'</td>'+v.map(n=>'<td>'+n+'</td>').join('')+'<td>'+u.manpower+'</td></tr>'}).join('');
 const builds=Object.entries(plan32).map(([k,lv])=>'<details><summary>'+escapeHtml(names32[k]||k)+'</summary><ul>'+mapFixRows(lv.map((r,i)=>'第'+(i+1)+'級｜基礎木 '+r[0]+'、石 '+r[1]+'，工程 '+r[2]+' 日，工人 '+r[3]+'（實際報價另計減免及其他材料）'))+'</ul></details>').join('');
 openModal('山河策・數值典籍','<div class="card-item"><h3>五維</h3><ul>'+mapFixRows(Object.values(mapFixAttributes))+'</ul></div><details class="card-item"><summary>完整專長及品階</summary><table style="width:100%;text-align:left"><thead><tr><th>系列</th><th>專長</th><th>作用</th><th>初窺／熟練／精通／宗師</th></tr></thead><tbody>'+skillRows+'</tbody></table><p>升階經驗門檻 30、120、270。新專長領悟門檻＝30×（目前專長數＋1）²，最多五項。研習達標時隨機習得對應系列未持有專長。未必每項專長均在當下任職生效。</p></details>'+Object.entries(mapFixGuide).map(([k,rows])=>'<details class="card-item"><summary>'+escapeHtml(HUB_LIST.find(h=>h.id===k)?.label||k)+'</summary><ul>'+mapFixRows(rows)+'</ul></details>').join('')+'<details class="card-item"><summary>政令及原有費用說明</summary>'+gov+'</details><details class="card-item"><summary>各級科技（遊戲現有說明）</summary>'+tech+'</details><details class="card-item"><summary>建築基礎工程及等級</summary>'+builds+'</details><details class="card-item"><summary>兵種引擎數值</summary><table style="width:100%"><tr><th>兵種</th><th>攻擊</th><th>防禦</th><th>射程</th><th>速度係數</th><th>範圍係數</th><th>每組人數</th></tr>'+unitRows+'</table><p>引擎攻防還依兵階、兵種克制、科技、專長及城防修正。實際移動速度為引擎另設的方陣移動步距。</p></details>','<button onclick="closeModal()">關閉</button>');
}
