if(typeof module==='object'&&module.exports){require('./catalog.js');require('./people.js');require('./estate.js')}
(() => {
  const {has:tech}=Estate;
  'use strict';

  const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
  const dateInYear = g => (g.day - 1) % 120 + 1;
  const entries = Object.entries;
  const total = x => Object.values(x).reduce((s,n) => s+n, 0);
  const taxNames = {0:'免稅',10:'低稅',15:'中稅',20:'重稅'};
  const field = crop => ({crop, workers:1, days:0, mult:0, bonus:0});
  const moodPercent = n => n>=90 ? 120 : n>=80 ? 110 : n>=60 ? 100 : n>=40 ? 90 : n>=20 ? 75 : 50;

  // 民心、技術及農具以每日倍率加總，人力與農令以百分點逐日累積。
  function tend(f, multiplier, policy, days=1) {
    if(f.workers<=0 || days<=0) return;
    f.days += days;
    f.mult += days * multiplier;
    f.bonus += days * (f.workers - 1 + policy);
  }
  const harvest = f => Math.floor(800 * f.mult * (100 + f.bonus) / (90 * 100 * 100 * 100 * 100));

  function taxMood(book, rate, payers, recovered, morale) {
    if(morale>=80) book[0] = book[10] = 0;
    if(!payers || rate===15) return 0;
    if(rate!==20 && (!recovered || morale>=80)) return 0;
    if(++book[rate]<3) return 0;
    book[rate] = 0;
    return rate===20 ? -2 : Math.min(80-morale, rate===0 ? 2 : 1);
  }

  const line = (title, note, actions='') => `<div class="vl-line"><div><b>${title}</b>${note?'<small>'+note+'</small>':''}</div><div class="vl-step">${actions}</div></div>`;
  const box = (head, body, aside='') => `<section class="vl-box"><div class="vl-head"><h3>${head}</h3>${aside}</div>${body}</section>`;
  const meter = (n,d) => `<div class="vl-meter"><i style="width:${clamp(n/Math.max(1,d)*100,0,100)}%"></i></div>`;
  const tip = str => str ? `<div class="vl-tip">${str}</div>` : '';
  const tag = str => `<span class="vl-tag">${str}</span>`;
  const pair = (a,b) => `<div class="vl-pair"><div>${a}</div><div>${b}</div></div>`;
  const wrap = str => `<div class="vl">${str}</div>`;


  // 章名與分科取自初代格物院。第一至五階保留已有的 V3 費用與進度。
  const T = {
    farm:['農牧醫政',['曲轅深耕犁','龍骨翻車水法','常平倉儲與防腐','良種選育與輪作','相畜牧養要術','本草醫典與方劑','山林圍獵與陷阱','神農百草全書','太倉豐穰農政','齊民要術總典'],
      ['收成 +8%','收成 +10%','每倉容量 +600','收成 +18%','狩獵 +10%，育種提速 25%、省米 10%','獵傷休養縮至五日','獵獲 +15%，遇險率乘 0.6','藥田產量 +12%，製藥速度 +15%','全村日糧減 8%，收成 +15%','收成、狩獵、育種再增 15%']],
    craft:['百工巧藝',['榫卯營造規矩','水力鼓風冶鐵術','多錠腳踏紡織機','工坊產線標準化','琉璃窯火與瓷藝','城垣磚石夯築法','百工精鑄與分件','灌鋼與合金秘法','神機工坊總譜','考工記傳世全卷'],
      ['施工、採集、工坊 +10%','三項再增 10%，冶鐵製鋼有兩成機會省一煤','三項再增 10%，紡織增產機率 +6%','三項再增 10%，改裝縮至十日、省料兩成','三項再增 10%','城防、民房與穀倉省料 10%','工坊提速 10%，增產機率 +8%','冶煉提速 18%','兵械提速 18%，改裝縮至七日','施工、採集、工坊再增 15%']],
    trade:['商貿通匯',['官道驛站網','複式賬簿與算盤','市舶與商約律例','鏢局護衛聯防策','大車馱運與馬具','會票與遠洋行紀','商幫行會與投資','四海貨殖通典','萬里商路通鑑','陶朱公致富奇書'],
      [...Array(5).fill('行速 +8%，遇襲風險 −8%'),'收貨額度 +15%','投資發展度 +15%','議價賣價 +5%','商隊旅費 −20%','行速 +15%']],
    war:['軍武兵法',['百煉灌鋼軍械術','神臂連弩與陣列','陣型協同與斥候','重甲步騎與拒馬','火藥配比與引信','神機火器與破城策','堅壁清野與守禦','精銳合擊與戰陣','神機重砲營制','武經總要與兵略'],
      [...Array(5).fill('出戰軍備提升一級'),'出征口糧減 10%','防禦部隊戰力 +10%','部隊統御 +5','器械行軍不再減速','初始士氣 +10']],
    gewu:['格物本院',['格物致知札記','算學籌策卷','太學研習章程','墨家機關圖譜','典籍謄錄與校勘','百工格物總綱','推衍格算秘錄','太學格物集註','天工開物輯要','格物通玄大典'],
      ['研發速度 +10%','新研究經費減 10%','研發速度 +10%','施工 +10%，工坊 +5%','新研究經費再減 15%，完工返實付 5%','工坊與格物院同時運作各提速 6%','合研第二、三人效率 65%，其餘 40%','研發速度 +14%','百工、施工及採集再增 10%','研發速度再增 20%']]
  };
  for(const k of Object.keys(Estate.specialty)){
    const rows=Array.from({length:10},(_,i)=>Register.books[k+(i+1)]);
    T[k]=[rows[0][0],rows.map(r=>r[1]),rows.map((r,i)=>k==='M'&&i===2?'來襲預警提前1日，輕器械募費減15%':r[2])]
  }
  const tiers=(v,k)=>v.tech[k]||0;
  const acadNeed=(k,n)=>Estate.specialty[k]?Register.books[k+n]?.[3]:k==='gewu'||n>5?Math.ceil(n/2):1;
  const buildings = {
    store:['穀倉','增加 3,000 倉位',120,75,420,10,16],
    house:['民房','安置 4 人',50,15,180,5,70],
    field:['農田','新增一畝稻田，完工後派工',40,20,260,6,30],
    school:['格物院','每級增加一席，日維護 20 文',100,50,600,8,5],
    shop:['工坊','一條產線，任選配方，每日 5 文',70,30,280,6,12],
    ranch:['牧場','三人育種，需一對種畜',65,20,310,7,6],
    post:['商棧','每級多一支商隊，賣價 +2%',90,40,500,8,3],
    wall:['城防','提高防守時的城防階級',130,110,700,12,3]
  };
  const crops = ['rice','hemp','herb','wheat','soybean'];
  const foodKeys = ['fresh_meat','rice','cured_meat','ration','fish','noodles','tofu','pickles','wheat','soybean'];
  const feeds = {poultry:[8,15,4],pig:[18,65,5],sheep:[18,35,3],cattle:[24,90,1],horse:[32,155,1]};
  const orders = {
    till:['勸課農桑',45,'出勤每日多累積 1% 收成'],
    guard:['護林令',30,'獵戶遇險減半'],
    works:['督工趕建',40,'工程進度提高 50%'],
    craft:['百工令',35,'工坊產能提高 30%'],
    welcome:['招賢安民',60,'每五日多招徠一名流民'],
    reclaim:['墾荒闢土',20,'開墾加速 50%，全程施政新田首收 +50%，每日另需 5 份口糧'],
    herding:['牧場繁育',20,'育種加速 30%，出欄多一隻，每欄每日另需 2 米'],
    smelt:['精煉百礦',25,'冶煉效率 +100%'],
    craft_bonus:['精工增產',40,'工坊有 30% 機會多產 1 至 3 件，火砲除外'],
    research_fast:['格物致知',30,'格物院研發效率 +40%'],
    medicine:['懸壺濟世',30,'獵戶傷休加速，減輕軍傷'],
    patrol_guard:['巡防戒備',25,'每五日巡查近境，敵襲提前一日示警'],
    battle_ready:['枕戈待旦',50,'全軍戰力提高 10%'],
    routes:['商路拓展',40,'商隊行速 +20%，占有增幅 +25%'],
    enlist:['廣納黎民',100,'每六日額外接納一名流民，新入籍者有一成機會自備刀盾與布甲'],
    drill_troops:['操演練兵',30,'有駐軍連續七日，出征初始士氣提高 5，軍事專長經驗增加四分之一'],
    reward:['論功行賞',50,'接榜時加發四分之一賞金，出征每人另發 2 文'],
    free_trade:['自由互市',40,'新商隊每日運費減少兩成，最低按一文進位'],
    closed_border:['閉關抑商',0,'不能派出新商隊，既有商隊遭劫機率減半'],
    invest:['廣開財源',60,'商業投資發展度 +25%']
  };
  const bureaus={'勸課農麻':['till','guard','reclaim','herding'],'考工營造':['works','craft','smelt','craft_bonus'],'招撫格物':['welcome','research_fast','medicine','enlist'],'演武整軍':['patrol_guard','battle_ready','drill_troops','reward'],'通商惠工':['routes','invest','free_trade','closed_border']};
  const bureau=k=>Object.keys(bureaus).find(id=>bureaus[id].includes(k));
  const jobs = {extract:'採礦與採集',hunters:'山林狩獵',wood:'伐木',stone:'採石',builders:'營造隊'};
  const types = {food_workshop:'膳作',medical_workshop:'藥坊',sundry_workshop:'百工',textile_workshop:'織造',smelting_workshop:'冶煉',weapon_workshop:'軍械',art_workshop:'工藝'};
  const slaughter = {};
  for(const [k,out] of entries({poultry:{fresh_meat:2,fur:1},sheep:{fresh_meat:8,wool:3,fur:3},pig:{fresh_meat:12,fur:5},cattle:{fresh_meat:36,fur:8},horse:{fresh_meat:40,fur:10}})){
    slaughter['butcher_'+k] = {workshop:'food_workshop',req:{[k]:1},out,days:1};
  }

  function init(g,v) {
    Object.assign(v,{
      jobs:{hunters:5,wood:2,stone:1,builders:1}, gate:4,
      fields:['rice','rice','rice','hemp','herb'].map(field), barn:[], sick:[], forest:800,
      huntAuto:true, missing:0, huntLimit:20, rationLeft:0, reserve:15,
      tax:15, taxBook:{0:0,10:0,20:0}, debt:0, late:0, balance:[],
      buildings:{house:10,store:1,shop:0,ranch:0,wall:1,school:0,post:0,field:5},
      plans:[], shops:[], buffer:{}, bufferPaused:false, tech:{farm:0,craft:0,war:0,trade:0,gewu:0}, study:null,
      studies:[], otherEdicts:[], targets:{},
      edict:null, funded:false, tools:{farm:0,craft:0}, lastTick:0, foodAlert:false
    });
  }
  const get = (v,k) => v.stock[k] || 0;
  const name = k => Data.items[k]?.name || k;
  const list = obj => entries(obj).filter(([,n])=>n>0).map(([k,n])=>name(k)+' ×'+n).join('、');
  const columns = v => v.march?[v.march,...(v.wings||[])]:(v.wings||[]);
  const deployed = v => columns(v).reduce((n,c)=>n+c.count+(c.drivers||0),0);
  const tradeLeaders = v => v.trade?.teams?.reduce((s,t)=>s+Number(t.hero>=0)+Number(t.passenger>=0),0)||0;
  // 主將已在全體將領之列，算閒人只扣一次。計算食糧和稅收才排除所有離村者。
  const idle = v => v.pop - v.traders - (v.corps||[]).reduce((n,c)=>n+c.count,0) - deployed(v) - total(v.troops) - v.hurt -
    v.heroes.length - total(v.jobs) - v.sick.length - v.fields.reduce((s,f)=>s+f.workers,0) -
    v.shops.reduce((s,w)=>s+w.workers,0) - v.barn.length*3+(tech(v,'D9')?Object.keys(feeds).reduce((n,k)=>n+2*Math.floor(v.barn.filter(b=>b.key===k).length/5),0):0);
  const held = v => v.heroes.filter((h,i)=>h.captive&&!columns(v).some(m=>m.hero===i)).length;
  const local = v => v.pop-held(v)-v.traders-deployed(v)-columns(v).length-tradeLeaders(v)-
    (v.wounded||[]).reduce((s,w)=>s+(w.away?w.n:0),0);
  const militaryBuilders=v=>Math.min(v.jobs.builders,v.military?.work.length||0);
  const need = v => Math.ceil(local(v)*(v.tech.farm>=9?.92:1)) + (v.plans.length ? v.jobs.builders : militaryBuilders(v));
  const housing = v => v.buildings.house*4;
  const capacity = v => 500 + v.buildings.store*(v.tech.farm>=3?3600:3000+300*tech(v,'F2')+300*tech(v,'F8'));
  const pending = v => v.shops.reduce((s,w)=>s+(w.batch?total(w.batch.out):0),0) +
    v.barn.reduce((s,b)=>s+b.count+2,0);
  const free = v => Math.max(0,Math.floor(capacity(v)-total(v.stock)-pending(v)));
  const bonus = (v,k) => k==='carry' ? Number(v.tech.trade>0) :
    k==='war'?Math.min(5,v.tech.war):Object.hasOwn(T,k)?tiers(v,k):['wall','post'].includes(k) ? v.buildings[k] : 0;
  const projects=v=>v.study?[v.study,...(v.studies||[])]:[];
  const team=s=>s.hero>=0?[s.hero,...(s.aides||[])]:[];
  const seats=v=>projects(v).reduce((n,s)=>n+team(s).length,0);
  const edicts=v=>v.edict?[v.edict,...(v.otherEdicts||[])]:[];
  const away=(v,i)=>columns(v).some(c=>c.hero===i)||!!v.trade?.teams?.some(t=>t.hero===i||t.passenger===i);
  const unavailable=(v,i)=>!Number.isInteger(i)||!v.heroes[i]||v.heroes[i].captive||v.heroes[i].injury>0||v.corps?.some(c=>c.hero===i)||v.recruiter===i||Object.values(v.admin?.roles||{}).some(r=>r.hero===i)||away(v,i)||projects(v).some(s=>team(s).includes(i));
  const busy=(v,i)=>unavailable(v,i)||edicts(v).some(e=>e.hero===i);
  const available=(v,i)=>!busy(v,i);
  const weight = k => k==='fresh_meat' ? 2 : foodKeys.includes(k) ? 1 : 0;
  const food = v => foodKeys.reduce((s,k)=>s+get(v,k)*weight(k),v.rationLeft);
  const days = v => Math.floor(food(v)/Math.max(need(v),1));
  const keep = v => v.reserve*need(v);
  const spare = v => Math.max(0,free(v)-Math.max(0,keep(v)-food(v)));

  // 鮮肉以件入庫，開封時剩下的一份留給下一餐，不產生半件交易品。
  function eat(v,n) {
    if(!Number.isSafeInteger(n)||n<=0) return 0;
    let rest=n;
    if(v.rationLeft){ v.rationLeft=0;rest--; }
    for(const k of foodKeys) {
      if(!rest) break;
      const q=Math.min(get(v,k),Math.ceil(rest/weight(k)));
      if(!q) continue;
      v.stock[k]-=q;Core.movement?.(v.stock,k,-q);
      rest-=q*weight(k);
      if(v.lots?.[k])v.lots[k]=Industry.distribution(v,k);
      if(rest<0){ v.rationLeft=-rest;rest=0; }
    }
    return n-rest;
  }
  function add(v,k,n) {
    if(!Object.hasOwn(Data.items,k) || !Number.isFinite(n) || n<1) return 0;
    const q=Math.min(Math.floor(n),free(v));
    if(q){if(v.lots?.[k])v.lots[k]=Industry.distribution(v,k);v.stock[k]=get(v,k)+q;Core.movement?.(v.stock,k,q);}
    return q;
  }
  function put(v,k,n) {
    return add(v,k,weight(k)?n:Math.min(n,spare(v)));
  }
  function take(v,cost) {
    for(const [k,n] of entries(cost))if(n){if(v.econ)Industry.take(v,k,n);else v.stock[k]-=n}
  }
  const supply = (v,cost) => entries(cost).every(([k,n])=>get(v,k)>=n);
  const effective = (v,k) => edicts(v).some(e=>e.key===k&&!away(v,e.hero)&&(e.paid??v.funded));
  const skill=(hero,key)=>hero&&Core.skill?Core.skill(hero,key)||0:0;
  const chief=(v,key,ability)=>{
    const e=edicts(v).find(e=>bureaus[key].includes(e.key)&&effective(v,e.key));
    return e?skill(v.heroes[e.hero],ability):0;
  };
  const townCost = v => Math.max(0,local(v)-40)*9;
  const costOfDay = v => townCost(v)+10+(v.admin?v.heroes.reduce((s,h)=>s+People.pay(h),0):v.heroes.length*35)+Math.ceil(Math.max(0,local(v)-200)*2*(1-.1*tech(v,'B7')-.1*tech(v,'B10')))+(Core.campCost?.(v)??(deployed(v)*3+total(v.troops)*5))+
    20*v.buildings.school+5*v.buildings.shop+10*v.buildings.post;
  const orderCost = v => edicts(v).reduce((sum,e)=>sum+(away(v,e.hero)?0:orders[e.key][1]),0);
  const farmer = (v,f) => moodPercent(v.morale)*(v.tools.farm?105:100)*
    ([100,108,118,118,136,136,136,136,136,151,166][v.tech.farm]+(v.tech.farm>=8&&f.crop==='herb'?12:0)+Math.round(100*chief(v,'勸課農麻','精耕')));
  const crafting = v => 100+10*Math.min(5,v.tech.craft)+(v.tools.craft?5:0)+(v.tech.craft>=10?15:0)+(v.tech.gewu>=9?10:0);
  const efficiency = v => crafting(v)+10*tech(v,'F1')+20*tech(v,'F10')+(effective(v,'works')?50:0)+(v.tech.gewu>=4?10:0)+Math.round(100*chief(v,'考工營造','築城'));
  const husbandry = (v,k) => Math.round(((v.terrain?.breed||Estate.sites[v.site]?.breed||1)*(8*tech(v,'D2')+10*tech(v,'D10')+12*(['horse','cattle'].includes(k)&&tech(v,'D7'))+(v.tech.farm>=5?125:100)+(v.tech.farm>=10?15:0)+(effective(v,'herding')?30:0)+Math.round(100*chief(v,'勸課農麻','馴獸')))));
  const breedCost=(v,r)=>v.tech.farm>=5?Math.ceil(r*.9):Math.ceil(r*(tech(v,'D3')?.95:1));
  const policy = v => effective(v,'till')?1:0;
  function cropMult(v,f,g){
    const grain=['rice','wheat','soybean'].includes(f.crop);
    const base=({wheat:760,soybean:560,herb:300})[f.crop]||800;
    const grow=grain?5*tech(v,'C1')+8*tech(v,'C6')+7*tech(v,'C10'):f.crop==='hemp'?8*tech(v,'C6')+7*tech(v,'C10'):10*tech(v,'B5');
    const rain=g.markets?.[v.home]?.mood;
    const bad=rain==='famine'?.3*(f.crop==='wheat'?.6:1)*(1-.15*tech(v,'C2')-.15*tech(v,'C8')):rain==='disaster'?.3*(1-.2*tech(v,'C3')):0;
    return Math.round(farmer(v,f)*base/800*(grain?v.terrain?.grain||Estate.sites[v.site]?.grain||1:1)*(1+grow/100)*(f.bean&&['rice','wheat'].includes(f.crop)?tech(v,'C4')?1.16:1.1:1)*(1-bad))
  }
  const nextYield = (g,v,f) => {
    let draft={...f};
    tend(draft,cropMult(v,f,g),policy(v),Math.max(0,91-dateInYear(g)));
    return Math.floor(harvest(draft)*(f.reclaimed?1.5:1));
  };
  function refill(v) {
    if(!v.huntAuto||!v.missing) return;
    const n=Math.min(v.missing,Math.max(0,idle(v)));
    v.jobs.hunters+=n;
    v.missing-=n;
  }
  function yieldGoods(g,v,k,n) {
    const q=put(v,k,n);
    if(v.econ)Industry.output(g,v,k,q);
    return q;
  }
  function hunt(g,v) {
    const teams=Math.floor(v.jobs.hunters/5);
    for(let i=0;i<teams;i++){
      if((v.huntLimit && days(v)>=v.huntLimit) || !free(v)) break;
      const roll=Core.rand(g);
      const [a,b,risk]=roll<.55?[15,35,.04]:roll<.85?[50,110,.10]:roll<.96?[140,220,.18]:[320,450,.25];
      let meat=Math.floor((a+Math.floor(Core.rand(g)*(b+1-a)))*(v.tech.farm>=10?1.4:v.tech.farm>=7?1.25:v.tech.farm>=5?1.1:1));
      if(v.admin)meat=Math.min(Math.floor(meat*(tech(v,'D4')?1.1:1)),Math.floor(Estate.available(g,v,'wild')));
      meat=yieldGoods(g,v,'fresh_meat',meat);
      if(v.admin)g.deposits[v.site].stock.wild-=meat;
      yieldGoods(g,v,'fur',Math.min(Math.ceil(meat/10),Math.floor(capacity(v)*.05)-get(v,'fur')));
      if(Core.rand(g)<risk*(tech(v,'D1')?.85:1)*(effective(v,'guard')?.5:1)*(v.tech.farm>=7?.6:1)){
        v.jobs.hunters--;
        if(v.huntAuto) v.missing++;
        const dead=Core.rand(g)<.35;
        const recovery=v.tech.farm>=6||tech(v,'B2')?5:6;
        if(dead) v.pop--; else v.sick.push(recovery);
        refill(v);
        const stopped=Math.floor(v.jobs.hunters/5)<teams;
        Core.log(g,v,'一名獵戶'+(dead?'遇難':'負傷，休養 '+recovery+' 日')+(stopped?'。剩 '+v.jobs.hunters+' 人，出勤隊數 '+teams+' → '+Math.floor(v.jobs.hunters/5)+'，請至農牧補員。':'。'),stopped?'event':'bad');
      }
    }
  }
  function fuelNeed(v,n){return Math.round(n*.25*(1-.1*tech(v,'F4')-.15*tech(v,'F9')))}
  function heating(v){return fuelNeed(v,local(v))}
  function gatherRate(v,k,day){return k==='wood'?[30,24,30,12][Math.floor((day-1)/30)]:k==='stone'?10:2}
  function gather(g,v) {
    if(v.admin){
      const land=g.deposits[v.site].stock;let burned=0;
      for(const [k,units,frac] of [['wood',v.jobs.wood*gatherRate(v,'wood',dateInYear(g)),.25],['stone',v.jobs.stone*gatherRate(v,'stone',dateInYear(g)),.15],['clay',v.jobs.stone*2,.05]]){
        const r=Estate.spec(v,k),heat=k==='wood'&&dateInYear(g)>90?heating(v):0;
        const role=k==='wood'?'wood':'mine';
        const goal=Estate.managed(v,role)&&v.admin.goals?.[k]||Math.floor(capacity(v)*frac);
        const q=Math.max(0,Math.min(Math.floor(Estate.available(g,v,k)),Math.round(units*r.factor*(crafting(v)+10*tech(v,'E1')+15*tech(v,'E8'))/100),heat+Math.min(spare(v),Math.max(0,goal-get(v,k)))));
        const n=q-Estate.waste(v,role+'/'+k,q,Estate.loss(v,role));
        if(q&&Estate.managed(v,role))v.admin.roles[role].work=g.day;
        land[k]-=q;burned+=Math.min(heat,n);yieldGoods(g,v,k,Math.max(0,n-heat))
      }
      v.forest=Math.floor(land.wood);return burned
    }
    v.forest=Math.min(800,v.forest+40);
    const cut=Math.min(v.forest,Math.max(10,Math.ceil(v.forest/4)),Math.round(v.jobs.wood*.3*crafting(v)*[1,.8,1,.4][Math.floor((dateInYear(g)-1)/30)]));
    const cap=(k,q,frac)=>yieldGoods(g,v,k,Math.min(q,Math.floor(capacity(v)*frac)-get(v,k)));
    // 冬日當天要燒的柴先送往各戶，剩餘部分才受倉容限制。
    const hearth=dateInYear(g)>90?Math.min(cut,Math.round(local(v)*.25)):0;
    v.forest-=hearth+cap('wood',cut-hearth,.25);
    cap('stone',Math.round(v.jobs.stone*.1*crafting(v)),.15);
    cap('clay',Math.round(v.jobs.stone*.02*crafting(v)),.05);
    return hearth;
  }
  function flush(v) {
    if(v.bufferPaused) return 0;
    let moved=0;
    for(const [k,n] of entries(v.buffer)){
      const q=put(v,k,n);
      moved+=q;
      if(q&&v.econ){v.stock[k]-=q;Industry.move(Industry.buffer(v),v,k,q,0,false)}else v.buffer[k]-=q;
      if(!v.buffer[k]) delete v.buffer[k];
    }
    return moved;
  }
  // 選用控產時以秋收當晚的糧日為目標。只暫緩當日新增出勤，保留已種作物及輪作。
  function grainPlan(g,v) {
    const limit=v.econ?.grainDays||0,day=dateInYear(g);
    if(!limit||day>90)return null;
    const held=food(v)+(v.bufferPaused?0:food({stock:v.buffer,rationLeft:0}));
    const crop=v.fields.reduce((n,f)=>n+weight(f.crop)*Math.floor(harvest(f)*(f.reclaimed?1.5:1)),0);
    const projected=held+crop-(91-day)*need(v);
    return {projected,full:projected>=limit*need(v)}
  }
  function sow(g,v) {
    const day=dateInYear(g);
    if(day>90) return;
    const goods={},fields=[],rest=grainPlan(g,v)?.full;
    let cows=0;
    if(tech(v,'C7')&&v.admin.cows){
      for(const k of crops){
       const same=v.fields.filter(f=>f.crop===k),count=Math.min(Math.floor(same.length/10)*(tech(v,'C9')?2:1),get(v,'cattle')-cows,get(v,'hemp')-cows);
       for(const f of same.filter(f=>!f.workers).slice(0,count)){f.ox=true;cows++}
      }
      if(cows)take(v,{hemp:cows})
    }
    for(const f of v.fields){
      if(f.ox)f.workers++;
      if(!rest||!weight(f.crop))tend(f,cropMult(v,f,g),policy(v));
      if(f.ox){f.workers--;delete f.ox}
      if(f.auto&&f.workers&&(!rest||!weight(f.crop))&&Estate.managed(v,'field'))v.admin.roles.field.work=g.day;
      if(day!==90) continue;
      let quantity=Math.floor(harvest(f)*(f.reclaimed?1.5:1));
      if(f.auto)quantity-=Estate.waste(v,'field/'+f.crop,quantity,Estate.loss(v,'field'));
      f.bean=f.crop==='soybean'&&quantity>0;
      fields.push({crop:f.crop,days:f.days,quantity});
      goods[f.crop]=(goods[f.crop]||0)+quantity;
      Object.assign(f,field(f.next||f.crop),{workers:f.workers,next:null,reclaimed:!!f.reclaimed&&!quantity});
    }
    if(day!==90) return;
    let lost=0;const receipts=[];
    for(const [k,n] of entries(goods).sort(([a],[b])=>weight(b)-weight(a))){
      const remain=n-put(v,k,n);
      const buffered=Math.min(remain,Math.max(0,capacity(v)-total(v.buffer)));
      v.buffer[k]=(v.buffer[k]||0)+buffered;
      if(v.econ)Industry.output(g,v,k,n-remain,buffered);
      receipts.push({k,put:n-remain,buffered,lost:remain-buffered});
      lost+=remain-buffered;
    }
    v.lastHarvest={day:g.day,goods,fields,lost,receipts};
    Core.log(g,v,'秋收 '+(list(goods)||'無收穫')+'。'+receipts.map(r=>name(r.k)+' 入庫 '+r.put+'、暫存 '+r.buffered+'、損失 '+r.lost).join('；')+'。冬季可調派農夫。','event');
  }


  // 每批鎖定原料與成品數。即使外來事件降低倉容，也保留待交貨的批次。
  function recipe(k) {
    const r=Object.hasOwn(slaughter,k)?slaughter[k]:Data.items[k];
    if(!r?.workshop || !r.req) return null;
    return {...r, label:r.name||'宰殺'+name(Object.keys(r.req)[0]),out:r.out||{[k]:1}};
  }
  const limitOf=(v,k)=>v.targets?.[k]||0;
  const reserved=(v,k)=>v.shops.reduce((n,w)=>n+(w.batch?.out[k]||0),0);
  const remodelPrice=(v,w)=>{
    const spec={food_workshop:[60,20],textile_workshop:[70,20],smelting_workshop:[60,60],weapon_workshop:[80,60],medical_workshop:[60,30],sundry_workshop:[70,30],art_workshop:[80,50]};
    const [wood,stone]=spec[recipe(w.key).workshop],rate=v.tech.craft>=4||tech(v,'G4')?.4:.5;
    return {wood:Math.ceil(wood*rate),stone:Math.ceil(stone*rate),days:v.tech.craft>=9||tech(v,'G8')?7:v.tech.craft>=4||tech(v,'G4')?10:14};
  };
  function batchPlan(v,w) {
    const r=recipe(w.key);
    const req=[r.req,...(r.alts||[])].find(a=>supply(v,a)&&(!v.econ||!Industry.planInput(v,w,a).shortages.length))||r.req;
    const spent=entries(req).reduce((s,[x,n])=>s+n*weight(x),0);
    const room=capacity(v)-total(v.stock)-pending(v)+total(req)-total(r.out);
    const shortage=v.econ?Industry.planInput(v,w,req).shortages:entries(req).filter(([x,n])=>get(v,x)<n).map(([x,n])=>name(x)+' '+(n-get(v,x)));
    const full=w.restock&&entries(r.out).some(([k,n])=>get(v,k)+reserved(v,k)+n>limitOf(v,w.key));
    const block=full?'已達目標或不足一批':shortage.length?'缺 '+shortage.join('、'):
      spent && food(v)-spent<keep(v)?'保留口糧中':
      room<Math.max(0,keep(v)-food(v)+spent)?'倉位不足':'';
    return {req,block,out:r.out};
  }
  function selectedNeeds(v,ids){
    const pool={},need={},missing={},held=[];
    for(const i of ids){
      const w=v.shops[i];if(!w)continue;
      if(w.batch||w.refit||w.paused){held.push((i+1)+' 坊'+(w.batch?'已投料':w.refit?'改裝':'暫停'));continue}
      const r=recipe(w.key),type=r.workshop,req={...batchPlan(v,w).req};
      if(w.authorized&&Estate.managed(v,type)){
        for(const [k,n] of entries(req))if(!recipe(k))req[k]+=Estate.waste(v,type+'/'+k,n,w.autoRate??Estate.loss(v,type),false)
      }
      const plan=Industry.planInput(v,w,req,false,pool);
      for(const [k,n] of entries(req)){
        need[k]=(need[k]||0)+n;
        missing[k]=(missing[k]||0)+(plan.missing[k]||0)
      }
    }
    return '<small>按坊號各估一批，依選料品質共用村庫。含目前託管損耗估值，未扣隨機節煤，未計在途與待卸。'+held.join('、')+'</small>'+
     entries(need).sort(([a],[b])=>missing[b]-missing[a]).map(([k,n])=>
      '<button type="button" class="ghost" onclick="UI.obtain(&quot;'+k+'&quot;)">'+name(k)+' · 需 '+n+' · 可抵 '+(n-missing[k])+(missing[k]?' · ! 缺 '+missing[k]:' · ✓ 足量')+' ›</button>').join('')
  }
  function shopRate(v,w) {
    const type=recipe(w.key).workshop, c=v.tech.craft, l=v.tech.gewu||0;
    const perk=type==='medical_workshop'?chief(v,'招撫格物','藥理'):chief(v,'考工營造','巧匠');
    return crafting(v)+10*tech(v,'G1')+15*tech(v,'G6')+15*tech(v,'G10')+
       (type==='smelting_workshop'?15*tech(v,'G2')+20*tech(v,'G9'):type==='medical_workshop'?15*tech(v,'B5'):type==='weapon_workshop'?25*tech(v,'G8'):type==='textile_workshop'?25*tech(v,'G3'):0)+(effective(v,'craft')?30:0)+Math.round(100*perk)+(c>=7?10:0)+
      (type==='smelting_workshop'?((c>=8?18:0)+(effective(v,'smelt')?100:0)):0)+
      (type==='medical_workshop'&&v.tech.farm>=8?15:0)+(type==='weapon_workshop'&&c>=9?18:0)+
      (l>=4?5:0)+(l>=6&&seats(v)?6:0);
  }
  function progressShops(g,v) {
    for(const w of v.shops){
      if(w.paused)continue;
      if(w.refit){
        w.refit.days-=effective(v,'craft')?2:1;
        if(w.refit.days<=0){
          w.key=w.refit.key;w.refit=null;
          Core.log(g,v,'改裝完成，可排產'+recipe(w.key).label+'。','event');
        }
        continue;
      }
      let points=w.workers*Math.min(400,shopRate(v,w));
      do{
      if(!w.batch && (w.target||w.restock) && w.workers) {
        const plan=batchPlan(v,w);
        if(plan.block)break;
        const req={...plan.req};
        if(v.tech.craft>=2&&['iron','steel'].includes(w.key)&&req.coal&&Core.rand(g)<.2)req.coal--;
        const type=recipe(w.key).workshop;
        if(w.authorized&&!Estate.managed(v,type)&&w.autoRate!==undefined)break;
        const losses={};
        if(w.authorized&&Estate.managed(v,type)){
          for(const [k,n] of entries(req))if(!recipe(k)){losses[k]=Estate.waste(v,type+'/'+k,n,w.autoRate??Estate.loss(v,type),false);req[k]+=losses[k]}
          if(Industry.planInput(v,w,req).shortages.length||food(v)-entries(req).reduce((s,[k,n])=>s+weight(k)*n,0)<Math.min(keep(v),food(v)))break;
          for(const [k,n] of entries(losses))Estate.waste(v,type+'/'+k,req[k]-n,w.autoRate??Estate.loss(v,type));
          v.admin.roles[type].work=g.day
        }
        if(tech(v,'G7')&&type==='smelting_workshop'&&req.coal){
          if(v.admin.coal>=10&&req.coal>1){req.coal--;v.admin.coal-=10}
          v.admin.coal=(v.admin.coal||0)+req.coal
        }
        let source=0;
        if(v.econ)source=Industry.planInput(v,w,req,true).source;else take(v,req);
        w.batch={source,left:Math.round(recipe(w.key).days*100),out:{...plan.out}};
        w.fresh=false;
      }
      const b=w.batch;
      if(!b)break;
      const used=Math.min(b.left,points);b.left-=used;points-=used;
      if(!b.left && total(v.stock)+total(b.out)<=capacity(v)){
        const key=Object.keys(b.out)[0];
        const chance=(v.tech.craft>=7?.08:0)+(effective(v,'craft_bonus')?.30:0)+(v.tech.craft>=3&&Data.items[key].cat==='textile'?.06:0);
        if(chance&&key!=='cannon'&&Core.rand(g)<chance){
          const room=w.restock?limitOf(v,w.key)-get(v,key)-reserved(v,key):3;
          b.out[key]+=Math.max(0,Math.min(room,spare(v),1+Math.floor(Core.rand(g)*3)));
        }
        for(const [k,n] of entries(b.out)){
          if(v.econ)Industry.add(v,k,Industry.grades(g,v,k,n,b.source||2));else v.stock[k]=get(v,k)+n;
        }
        w.batch=null;
        if(v.admin?.chain&&!v.admin.chain.restock&&v.admin.chain.k===w.key&&w.authorized)v.admin.chain.n=Math.max(0,v.admin.chain.n-b.out[w.key]);
        w.target=Math.max(0,w.target-1);
      }else break;
      }while(points>0);
    }
  }
  function progressBarn(g,v) {
    for(const b of v.barn){
      if(b.left>0&&b.left<=husbandry(v,b.key)&&effective(v,'herding')&&free(v)>0)b.count++;
      b.left=Math.max(0,b.left-husbandry(v,b.key));
      if(!b.left && total(v.stock)+b.count+2<=capacity(v)){
        if(v.econ){
          Industry.add(v,b.key,b.parents||[0,2,0,0,0,0]);
          Industry.add(v,b.key,Industry.grades(g,v,b.key,b.count,b.parents?Math.min(5,Math.round(b.parents.reduce((s,n,i)=>s+n*(i+1),0)/2)):0,false,!!b.parents&&b.parents.slice(0,3).every(n=>!n)));
        }else v.stock[b.key]=get(v,b.key)+b.count+2;
        b.done=true;
        Core.log(g,v,name(b.key)+'出欄，新增 '+b.count+' 隻，牧人三名歸隊。','good');
      }
    }
    v.barn=v.barn.filter(b=>!b.done);
  }
  function buildPrice(v,k) {
    const [, ,wood,stone,gold,work,limit]=buildings[k];
    const level=v.buildings[k]+v.plans.filter(p=>p.key===k).length;
    if(k==='school'&&level<5){
      const [w,s,d,fee]=[[100,50,8,600],[500,250,40,12000],[2000,1000,160,70000],[6000,3000,480,180000],[15000,7500,1200,600000]][level];
      return {cost:{wood:w,stone:s},fee,work:d*100,full:false}
    }
    const mult=k==='wall'?level:k==='post'?level+1:1;
    const rate=mult*(['store','house'].includes(k)?1-.08*tech(v,'F3')-.07*tech(v,'F10'):k==='wall'&&tech(v,'F7')?.9:1)*(v.tech.craft>=6&&['store','house','wall'].includes(k)?.9:1);
    return {cost:{wood:Math.ceil(wood*rate),stone:Math.ceil(stone*rate)},fee:gold*mult,work:work*mult*100,full:level>=limit&&!['house','store','field','shop','ranch'].includes(k)};
  }
  function construct(g,v) {
    let work=(v.jobs.builders-militaryBuilders(v))*efficiency(v);
    while(v.plans.length && work>0){
      const p=v.plans[0],reclaim=p.key==='field'&&effective(v,'reclaim');
      if(!reclaim)p.reclaimed=false;
      if(p.left===p.work&&tech(v,'F6')&&['store','house','field'].includes(p.key)){
       const f=v.admin.fast??={};f[p.key]??=Math.floor(v.buildings[p.key]/10);
       p.bonus=f[p.key]>0;if(p.bonus)f[p.key]--
      }
      const boost=(reclaim?1.5:1)+(p.bonus?.2:0);
      if(p.left===p.work&&p.lots)for(const [k,a] of entries(p.lots)){
        let n=p.cost[k];for(let j=0;j<6&&n;j++){const q=Math.min(a[j],n);a[j]-=q;n-=q}
      }
      const n=Math.min(work,Math.ceil(p.left/boost));
      p.left=Math.max(0,p.left-Math.floor(n*boost));
      work-=n;
      if(p.left) break;
      completeBuilding(g,v,p);if(p.units>1){p.left=p.work;p.units--;p.reclaimed=true}else v.plans.shift();
    }
  }
  function completeBuilding(g,v,p) {
    v.buildings[p.key]++;
    if(p.key==='field') v.fields.push({...field(p.crop||'rice'),workers:0,reclaimed:p.reclaimed!==false});
    if(p.key==='shop') v.shops.push({key:'rope',workers:0,target:0,batch:null,fresh:true});
    if(p.units>1)return;
    v.fame+=3;
    Core.log(g,v,buildings[p.key][0]+'落成'+(['field','shop'].includes(p.key)?'，可派人開工。':'。'),v.plans.length?'good':'event');
  }
  function researchPlan(v,k,i=tiers(v,k)) {
    if(Estate.specialty[k])return Estate.research(v,k,i);
    const gewu=tiers(v,'gewu');
    const price=[1400,2650,4200,6400,9200,21000,31000,42000,54000,68000][i];
    return {label:T[k][1][i],price:Math.ceil(price*(gewu>=5?.75:gewu>=2?.9:1)),work:[8,12,16,20,24,30,34,38,42,48][i]*100};
  }
  function studyRate(v,s) {
    if(Estate.specialty[s.key])return Estate.speed(v,s);
    const level=tiers(v,'gewu');
    const rates=team(s).map(i=>{
      const h=v.heroes[i];
      return (100+Math.floor((h.int||0)/3))*(1+skill(h,'科研'));
    }).sort((a,b)=>b-a);
    const progress=rates.reduce((n,x,i)=>n+x*(i===0?1:i<3?(level>=7?.65:.5):(level>=7?.4:.25)),0);
    const multiplier=100+(level>=1?10:0)+(level>=3?10:0)+(level>=8?14:0)+(level>=10?20:0)+
      (effective(v,'research_fast')?40:0)+(level>=6&&v.shops.some(w=>w.workers&&(w.target||w.batch||w.restock))?6:0);
    return Math.floor(progress*multiplier/100);
  }
  function advanceStudy(g,v) {
    const all=projects(v);
    for(const s of all)s.left-=studyRate(v,s);
    const rest=all.filter(s=>s.left>0),rebate=v.tech.gewu>=5;
    for(const s of all)if(s.left<=0)completeStudy(g,v,s,rebate);
    v.study=rest[0]||null;
    v.studies=rest.slice(1);
  }
  function completeStudy(g,v,s,rebate=v.tech.gewu>=5) {
    const refund=rebate&&!Estate.specialty[s.key]?Math.floor((s.paid||0)*.05):0;
    Core.log(g,v,'《'+researchPlan(v,s.key).label+'》研成，明日起施行。'+(refund?'退回 '+refund+' 文。':''),'event');
    if(g.resolving&&Estate.specialty[s.key])(v.pendingTech??=[]).push(s.key);
    else v.tech[s.key]=tiers(v,s.key)+1;
    v.gold+=refund;
    v.fame+=5;
  }
  function finances(g,v) {
    const tax=local(v)*v.tax;
    const publicCost=townCost(v),charges=costOfDay(v);
    const due=charges+v.debt;
    v.gold+=tax;
    const paid=Math.min(v.gold,due);
    v.gold-=paid;
    v.debt=due-paid;
    if(g.state)Nation.collect(g,v,townCost(v),paid);
    v.late=v.debt?v.late+1:0;
    let policyCost=0;
    for(const e of edicts(v)){
      const fee=orders[e.key][1],rice=e.key==='herding'?v.barn.length*2:0,grain=e.key==='reclaim'?5:0;
      const active=!unavailable(v,e.hero)&&v.gold>=fee&&get(v,'rice')>=rice&&food(v)>=grain;
      if(!active&&e.paid!==false) Core.log(g,v,orders[e.key][0]+'暫停。將領返任且經費、糧食充足時恢復。','event');
      e.paid=active;
      if(!active)continue;
      if(rice){v.stock.rice-=rice;Core.movement?.(v.stock,'rice',-rice,'畜牧政令')}
      if(grain)eat(v,grain);
      v.gold-=fee;
      policyCost+=fee;
    }
    v.funded=!!v.edict?.paid;
    if(v.late===1) Core.log(g,v,'庫銀不足，開始欠餉。逾五日每日民心減三。','event');
    return {day:g.day,tax,charges,paid,policyCost,publicCost,owed:v.debt};
  }
  function upkeep(g,v,hearth) {
    let cold=0;
    if(dateInYear(g)>90) {
      const amount=Math.max(0,heating(v)-hearth);
      const wood=Math.min(amount,get(v,'wood'));
      const coal=Math.min(Math.ceil((amount-wood)/4),get(v,'charcoal'));
      take(v,{wood,charcoal:coal});
      cold=Math.max(0,amount-wood-coal*4);
    }
    const n=need(v);
    const missing=n-eat(v,n);
    // 馬匹先吃苧麻，再吃米。耕牛在村放牧，不扣人口糧。
    const horses=get(v,'horse')+Math.ceil(2*v.barn.filter(b=>['horse','cattle'].includes(b.key)).length*(tech(v,'D6')?.9:1));
    const hemp=Math.min(horses,get(v,'hemp'));
    const rice=Math.min(horses-hemp,get(v,'rice'));
    take(v,{hemp,rice});
    const hungry=horses>hemp+rice;
    const old=v.morale;
    const ok=!missing&&!cold&&!hungry&&v.late<=5;
    const levy=taxMood(v.taxBook,v.tax,local(v),ok,old);
    if(v.admin&&missing)v.admin.recover=10;
    let rest=ok&&g.day%3===0?1:0;
    if(ok&&v.admin?.recover>0){
     if(tech(v,'B3')){v.admin.moodCredit=(v.admin.moodCredit||0)+1;if(v.admin.moodCredit>=12){rest++;v.admin.moodCredit-=12}}
     v.admin.recover--
    }
    const change=levy+rest-(v.late>5?3:0)-(cold?2:0)-(missing?6:0)-(hungry?2:0);
    v.morale=clamp(old+change,0,100);
    if(v.morale>=80) v.taxBook[0]=v.taxBook[10]=0;
    if(missing && !v.short) Core.log(g,v,'糧盡！請補足五人獵隊，或調入糧食。','event');
    if(cold && !v.cold) Core.log(g,v,'冬寒缺柴，請增加伐木人手。','event');
    if(hungry && !v.hungry) Core.log(g,v,'馬匹缺草料，需補苧麻或大米。','event');
    v.short=missing;v.cold=cold;v.hungry=hungry;
    if(!v.foodAlert && days(v)<5) Core.log(g,v,'村糧不足五日，請查看農獵及倉儲。','event');
    v.foodAlert=days(v)<5;
    return {meal:n-missing,missing,cold,levy,change:v.morale-old};
  }
  function tick(g,v) {
    if(v.lastTick>=g.day) return;
    v.lastTick=g.day;
    Core.source?.(v,'戶計');const localLedger=finances(g,v);
    const healing=effective(v,'medicine')?1.5+chief(v,'招撫格物','醫術'):1;
    v.sick=v.sick.map(n=>n-healing).filter(n=>n>0);
    refill(v);
    Core.source?.(v,'暫存補入');flush(v);
    Core.source?.(v,'主管配置');if(v.admin)Estate.before(g,v);
    Core.source?.(v,'田畝收成');sow(g,v);
    const loan=[];
    if(v.admin&&v.huntAuto&&v.missing){
     for(const key of v.admin.backup)if(v.jobs[key]&&v.missing>0){v.jobs[key]--;v.jobs.hunters++;v.missing--;loan.push(key)}
    }
    Core.source?.(v,'狩獵');hunt(g,v);
    Core.source?.(v,'採集');const hearth=gather(g,v);
    if(v.econ){if(v.admin)Estate.mine(g,v);else Industry.raw(g,v)}
    for(const k of loan){v.jobs[k]++;v.jobs.hunters--;v.missing++}
    Core.source?.(v,'育種');progressBarn(g,v);
    Core.source?.(v,'工坊');progressShops(g,v);
    Core.source?.(v,'糧食與取暖');Object.assign(localLedger,upkeep(g,v,hearth),{hearth});
    Core.source?.(v,'暫存補入');flush(v);
    if(v.admin)Estate.arrivals(g,v);
    if(!v.admin&&v.gate<18 && g.day%6===0 && v.morale>=35) v.gate=Math.min(18,v.gate+1+(v.morale>=80?1:0));
    if(!v.admin&&v.gate<18 && g.day%6===0&&effective(v,'enlist')&&v.morale>=35)v.gate=Math.min(18,v.gate+1);
    v.drill=effective(v,'drill_troops')&&total(v.troops)>0?Math.min(7,(v.drill||0)+1):0;
    if(!v.admin&&v.gate<18 && g.day%5===0 && effective(v,'welcome')) v.gate=Math.min(18,v.gate+1+Math.round(20*chief(v,'招撫格物','識人')));
    if(g.day%10===0 && v.morale>=70) v.fame+=4;
    if(dateInYear(g)===90 && total(v.lastHarvest.goods)>0) v.fame+=15;
    for(const k of ['farm','craft']) v.tools[k]=Math.max(0,v.tools[k]-1);
    Core.source?.(v,'營造');construct(g,v);
    if(v.admin)Estate.practice(g,v);
    Core.source?.(v,'研習');advanceStudy(g,v);
    v.balance.unshift(localLedger);
    v.balance.length=Math.min(v.balance.length,60);
  }


  function act(g,v,a) {
    const check=Core.check,{key:k,n,i,hero}=a;
    const has=obj=>typeof k==='string'&&Object.hasOwn(obj,k);
    const row=arr=>Number.isInteger(i)&&i>=0&&i<arr.length&&arr[i];
    switch(a.type){
      case 'v.queue': {
        const j=i+n;
        check(Number.isInteger(i)&&Number.isInteger(n)&&n!==0&&v.plans[i]?.key===k&&v.plans[i]&&v.plans[j]&&
          (a.recordId==null||a.recordId===v.plans[i].recordId),'施工順序已變更，請重新選擇');
        const [plan]=v.plans.splice(i,1);v.plans.splice(j,0,plan);
        return '施工順序已更新，保留各項進度與預付材料'
      }
      case 'v.hire':
        check(Number.isInteger(n)&&n>0&&n<=v.gate,'村口流民不足');
        check(!v.admin||n<=v.admin.quota-v.admin.used,'本季安置額度不足');
        check(v.pop+n<=housing(v),'請增建民房');
        check(!v.admin||!v.short&&v.morale>=35,'斷糧或民心低於35，暫停安置');
        check(v.gold>=Estate.fee(v)*n,'安置費不足');
        if(v.admin)v.admin.used+=n;
        v.gate-=n;v.pop+=n;v.gold-=n*Estate.fee(v);
        if(effective(v,'enlist'))for(let h=0;h<n;h++)if(Core.rand(g)<.1){
          for(const k of ['sword_t1','shield_t1','cloth_armor'])if(!add(v,k,1))v.buffer[k]=(v.buffer[k]||0)+1;
          Core.log(g,v,'一名新村民帶來刀盾與布甲。','good')
        }
        return '已安置 '+n+' 人，可指派職務';
      case 'v.job': {
        check(Number.isSafeInteger(n)&&n!==0,'請指定人數');
        const obj=k==='field'?row(v.fields):k==='shop'?row(v.shops):has(jobs)?v.jobs:null;
        const prop=obj===v.jobs?k:'workers';
        check(obj,'職務無效');
        check(n<0||idle(v)>=n,'請先招募流民或從其他職務調人');
        check(obj[prop]+n>=0 && obj[prop]+n<=(k==='field'?5:k==='shop'?6:1e8),'已達職務上下限');
        if(k==='field'&&obj.auto)obj.auto=false;
        obj[prop]+=n;
        if(k==='hunters'){
          v.missing=n>0?Math.max(0,v.missing-n):0;
          if(n<0 && obj[prop]%5===4) return '獵戶 '+(obj[prop]+1)+' → '+obj[prop]+'，出勤隊數 '+Math.floor((obj[prop]+1)/5)+' → '+Math.floor(obj[prop]/5)+'。每隊需五人';
        }
        break;
      }
      case 'v.quality':case 'v.extract':return Industry.production(v,a);
      case 'v.crop': {
        const f=row(v.fields);
        check(f&&crops.includes(k),'作物或農田無效');
        check(!f.days,'已有出勤紀錄，請於收成後改種');
        f.auto=false;f.crop=k;f.next=null;break;
      }
      case 'v.rotate': {
        const f=row(v.fields);
        check(f&&dateInYear(g)<=90&&(crops.includes(k)||k==='repeat'),'輪作設定無效');
        f.auto=false;f.next=k==='repeat'?null:k;return '本期作物不變，秋收後種植'+name(f.next||f.crop);
      }
      case 'v.repeat':
        for(const [i,f] of v.fields.entries()){
          if(dateInYear(g)>90&&v.lastHarvest?.fields?.[i])f.crop=v.lastHarvest.fields[i].crop;
          f.next=null;
        }
        return '全村沿用原作物';
      case 'v.auto':v.huntAuto=!v.huntAuto;if(!v.huntAuto)v.missing=0;break;
      case 'v.grainDays':
        check(v.econ&&[0,120,180,240,360].includes(n),'秋收目標不符');
        v.econ.grainDays=n;return n?'以秋收後 '+n+' 日存糧為目標':'恢復全力耕作';
      case 'v.limit':check([0,20,40].includes(n),'狩獵存量無效');v.huntLimit=n;break;
      case 'v.tax':check([0,10,15,20].includes(n),'日稅無效');v.tax=n;return '今起採行'+taxNames[n];
      case 'v.reserve':check([0,5,15,30].includes(n),'口糧保留天數無效');v.reserve=n;break;
      case 'v.build':{
        check(has(buildings)&&v.plans.length<5,'請先完成目前工程');
        if(k==='field'&&a.crop!=null)check(crops.includes(a.crop),'請選擇田地作物');
        const p=buildPrice(v,k);
        const units=n??1;
        check(Number.isSafeInteger(units)&&units>0&&units<=200000&&(units===1||['house','field','store','ranch','shop'].includes(k)),'批量無效');
        const lots={},cost={},rate=a.auto?Estate.loss(v,'build'):0;
        for(const [key,q] of entries(p.cost))cost[key]=q*units+Estate.waste(v,'build/'+key,q*units,rate,false);
        check(!p.full&&supply(v,cost)&&v.gold>=p.fee*units,'工程已達上限或缺建材、經費 · 木 '+cost.wood+' 石 '+cost.stone+' 文 '+p.fee*units);
        if(v.econ)for(const [key,q] of entries(cost)){
         const extra=Estate.waste(v,'build/'+key,p.cost[key]*units,rate);if(extra)Industry.take(v,key,extra);
         lots[key]=Industry.take(v,key,q-extra)
        }else take(v,cost);
        v.gold-=p.fee*units;
        v.plans.push({key:k,...(k==='field'&&a.crop?{crop:a.crop}:{}),left:p.work,work:p.work,...(v.admin?{units,lots,fee:p.fee,cost:p.cost}:{})});
        return buildings[k][0]+'已排入工程'+(!v.jobs.builders?'，請派營造隊':'');
      }
      case 'v.breed':{
        check(has(feeds)&&v.barn.length<v.buildings.ranch,'請先建造空閒牧場');
        const [time,base,count]=feeds[k],extra=k==='pig'?count*(tech(v,'D6')?21:24):0,amount=breedCost(v,base)+extra;
        const rice=amount+Estate.waste(v,'ranch/rice',amount,a.auto?Estate.loss(v,'ranch'):0,false);
        check(idle(v)>=3&&get(v,k)>=2,'需要三名閒人與一對種畜');
        check(get(v,'rice')>=rice&&food(v)-rice>=keep(v),'大米不足或低於保留口糧');
        check(free(v)+rice>=count,'出欄倉位不足');
        if(a.auto)Estate.waste(v,'ranch/rice',amount,Estate.loss(v,'ranch'));
        const parents=v.econ?Industry.take(v,k,2):null;
        take(v,{[k]:parents?0:2,rice});
        v.barn.push({key:k,count,left:time*100,parents});
        return '種畜入欄，已派三名牧人';
      }
      case 'v.product':{
        const w=row(v.shops);
        check(w&&!w.batch&&!w.refit&&typeof k==='string'&&recipe(k),'請先完成本批、改裝或選擇正確配方');
        if(w.key===k)return '';
        if(!w.fresh){
          const {wood,stone,days}=remodelPrice(v,w);
          check(supply(v,{wood,stone}),'改裝需要木材 '+wood+'、石材 '+stone);
          take(v,{wood,stone});w.refit={key:k,days};
        }else {w.key=k;w.fresh=false;}
        w.authorized=false;delete w.autoRate;w.target=0;w.restock=false;w.paused=false;
        return w.refit?'改裝已開工，完成後可派工':'已選定配方';
      }
      case 'v.order':{
        const w=row(v.shops);
        check(w&&!w.refit&&Number.isSafeInteger(n)&&n>=0&&n<=100000000,'請選擇正確產量');
        w.authorized=false;delete w.autoRate;w.restock=false;w.paused=false;
        w.target=Math.max(n,Number(!!w.batch));
        return w.target?(w.workers?'工單已更新':'工單已排入，請指派工匠'):'已停產';
      }
      case 'v.restock':{
        const w=row(v.shops);
        check(w&&!w.refit&&Number.isSafeInteger(n)&&n>0&&n<=100000000,'請選擇可用產線與目標庫存');
        w.authorized=false;delete w.autoRate;v.targets??={};v.targets[w.key]=n;w.restock=true;w.paused=false;w.target=0;
        return '已改為自動補貨，同品項共用上限 '+n;
      }
      case 'v.pauseShop':{
        const w=row(v.shops);check(w&&typeof a.paused==='boolean','請選擇產線');
        w.paused=a.paused;return w.paused?'已保留進度及耗料，暫停此坊':'已恢復產線';
      }
      case 'v.study':{
        check(has(T)&&tiers(v,k)<10&&v.buildings.school>=acadNeed(k,tiers(v,k)+1),'格物院等級不足或已研成');
        check(available(v,hero)&&seats(v)<v.buildings.school,'請選空閒將領及確認研發席位');
        const p=researchPlan(v,k),s=projects(v).find(x=>x.key===k);
        if(v.admin&&!g.testing&&!s)check(Object.hasOwn(Estate.specialty,k),'舊科僅可續研已開始的課題');
        if(p.pre&&!s)check(p.pre.every(key=>tech(v,key)),'前置未完備 · '+p.pre.join('、'));
        if(s){
          if(s.hero<0)s.hero=hero;else (s.aides??=[]).push(hero);
          return '加入研習《'+p.label+'》，不重複扣費';
        }
        check(v.gold>=p.price,'研究經費不足');
        v.gold-=p.price;
        const next={hero,key:k,left:p.work,work:p.work,paid:p.price,aides:[]};
        if(!v.study)v.study=next;else (v.studies??=[]).push(next);
        return '開始研習《'+p.label+'》';
      }
      case 'v.dismissStudy':{
        const s=projects(v).find(x=>x.key===k&&team(x).includes(hero));
        check(s,'此人未參與該研究');
        const people=team(s).filter(i=>i!==hero);s.hero=people[0]??-1;s.aides=people.slice(1);
        return '已撤回，保留本卷研究進度';
      }
      case 'v.edict':{
        const domain=bureau(k==='off'?a.previous||v.edict?.key:k);
        check(domain,'請選擇政令');
        const others=edicts(v).filter(e=>bureau(e.key)!==domain);
        if(k!=='off'){
          check(has(orders)&&!unavailable(v,hero)&&!others.some(e=>e.hero===hero),'請選擇未兼任其他職務的將領');
          others.push({key:k,hero,paid:false});
        }
        v.edict=others[0]||null;v.otherEdicts=others.slice(1);v.funded=!!v.edict?.paid;
        return k==='off'?'已撤令':'已頒布，日結算支付經費後生效';
      }
      case 'v.tools':
        check(['farm','craft'].includes(k)&&get(v,k+'_tools')>0&&!v.tools[k],'缺工具或仍有效');
        v.stock[k+'_tools']--;v.tools[k]=30;break;
      case 'v.heal':
        check(v.sick.length&&get(v,'hemostatic')>0,'須有負傷獵戶及止血散');
        v.stock.hemostatic--;Core.movement?.(v.stock,'hemostatic',-1,'療傷');v.sick.shift();refill(v);return '獵戶已復原';
      case 'v.release': {
        check(has(Data.items)&&Number.isSafeInteger(n)&&n>=1&&n<=get(v,k),'數量無效');
        const before=free(v);
        v.stock[k]-=n;Core.movement?.(v.stock,k,-n,'丟棄');Core.source?.(v,'暫存補入');
        const moved=flush(v),after=free(v),delta=after-before;
        return '已丟棄'+name(k)+' '+n+' 件，暫存補入 '+moved+' 件，空位'+
          (delta<0?'減少 '+(-delta):'增加 '+delta)+'，現餘 '+after+' 位';
      }
      case 'v.bufferMode': {
        check(typeof a.paused==='boolean','暫存設定無效');
        v.bufferPaused=a.paused;
        if(a.paused) return '已暫停自動補入，暫存物資仍保留在倉外';
        const moved=flush(v);
        return '已恢復自動補入，本次入庫 '+moved+' 件，現餘 '+free(v)+' 位';
      }
      case 'v.discardBuffer':
        check(a.confirmed===true,'請先確認丟棄暫存物資');
        check(has(Data.items)&&has(v.buffer)&&Number.isSafeInteger(n)&&n>0&&n<=v.buffer[k],'暫存數量無效，請重新確認');
        v.buffer[k]-=n;
        if(!v.buffer[k]) delete v.buffer[k];
        return '已丟棄暫存'+name(k)+' '+n+' 件，庫存不變';
      default:check(false,'未知村務指令');
    }
    return '';
  }


  const attrs = a => Core.escape(JSON.stringify(a));
  function btn(text,type,params={},blocked=false,css='',label=''){
    return `<button class="${css}" ${blocked?'disabled':''} ${label?'aria-label="'+label+'"':''} onclick="UI.act(${attrs({type:'v.'+type,...params})})">${text}</button>`;
  }
  const link = (title,tab) => {
    const key=title==='收支'?'ledger':({farm:'people',policy:'law',stock:'goods',build:'work'})[tab];
    return `<button class="ghost" onclick="${key?"UI.page('"+tab+"','"+key+"')":"UI.desk('manual')"}">${title} ›</button>`
  };
  const opts = (pairs,sel) => pairs.map(([k,label])=>`<option value="${k}" ${sel===k?'selected':''}>${label}</option>`).join('');
  const choose = (items,key,type,i,off=false) => `<select aria-label="${type==='crop'?'改種作物':'選擇配方'}" ${off?'disabled':''} onchange="UI.act({type:'v.${type}',i:${i},key:this.value})">${opts(items,key)}</select>`;
  const selectOne = (choices,k,type,title) => `<select aria-label="${title}" onchange="UI.act({type:'v.${type}',n:+this.value})">${opts(choices,k)}</select>`;
  function staffingPreview(el,number,commit=false){
    const box=el.closest('.vl-assign'),d=box.dataset,old=+d.old;
    const slider=box.querySelector('[type=range]'),input=box.querySelector('[type=number]');
    const target=number===''?(commit?old:0):Math.max(0,Math.min(+slider.max,Math.trunc(+number||0)));
    const hint=box.querySelector('output');
    slider.value=target;
    if(el!==input||commit)input.value=target;
    const spare=+d.free+old-target;
    hint.textContent='餘閒人 '+spare+' · 上限 '+slider.max+
      (d.job==='hunters'?' · 可組 '+Math.floor(target/5)+' 隊':d.job==='builders'?' · 村建 '+Math.round(Math.max(0,target-d.priority)*d.rate)/100+' 工／日':'')+
      (target===+slider.max?(spare===0?' · 無閒人':' · 已滿額'):'');
    if(!commit||target===old)return;
    if(d.job==='hunters'&&Math.floor(target/5)<Math.floor(old/5)&&!confirm('獵戶 '+old+' → '+target+'，出勤隊數 '+Math.floor(old/5)+' → '+Math.floor(target/5)+'。確定調離？')){
      staffingPreview(box,old);return
    }
    staffingPreview(box,old);
    UI.act({type:'v.job',key:d.job,i:+d.index,n:target-old})
  }
  function staffHold(el,event,delta){
    if(event.button!==0)return;
    const box=el.closest('.vl-assign'),old=+box.dataset.old;
    let count=0,timer;
    el.setPointerCapture(event.pointerId);
    function repeat(){
      if(!el.isConnected||old+delta*(count+1)<0||old+delta*(count+1)>+box.querySelector('input').max)return;
      staffingPreview(el,old+delta*++count);
      timer=setTimeout(repeat,85)
    }
    timer=setTimeout(repeat,360);
    function finish(e){
      clearTimeout(timer);
      el.onlostpointercapture=el.onpointerup=el.onpointercancel=null;
      if(!count)return;
      el.dataset.held='1';
      staffingPreview(el,e.type==='pointerup'?old+delta*count:old,e.type==='pointerup')
    }
    el.onpointerup=el.onpointercancel=el.onlostpointercapture=finish;
    el.dataset.held=''
  }
  const adjust = (v,key,n,i,limit=1e8) => {
    const free=Math.max(0,idle(v)),max=Math.min(limit,n+free);
    const label=jobs[key]||('第 '+(i+1)+(key==='field'?' 田':' 坊'));
    const button=(text,to,step=0)=>`<button type="button" class="ghost" ${to===n||to<0||to>max?'disabled':''} aria-label="${label}調至 ${Math.min(max,Math.max(0,to))} 人" ${step?'onpointerdown="Village.staffHold(this,event,'+step+')"':''} onclick="if(!this.dataset.held||!event.detail)Village.staffingPreview(this,${to},true)">${text}</button>`;
    const events='oninput="Village.staffingPreview(this,this.value)" onchange="Village.staffingPreview(this,this.value,true)"';
    return `<div class="vl-assign" data-job="${key}" data-index="${i??0}" data-old="${n}" data-free="${free}" data-rate="${key==='builders'?efficiency(v):0}" data-priority="${v.military?.work.length||0}">
      ${button('清空',0)}${button('−',n-1,-1)}
      <input aria-label="${label}人數滑桿" type="range" min="0" max="${max}" value="${n}" ${max?'':'disabled'} ${events}>
      <input aria-label="${label}人數" type="number" min="0" max="${max}" value="${n}" ${max?'':'disabled'} ${events} onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur()}">人
      ${button('＋',n+1,1)}${button('最大',max)}
      <output>閒人 ${free} · 上限 ${max}${!free?' · 增派前請先調回人力':n===max?' · 已滿額':''}${key==='hunters'?' · 五人成隊':''}</output></div>`
  };
  const meta = data => '<div class="vl-meta">'+data.map(([k,n])=>`<span>${k} <strong>${n}</strong></span>`).join('')+'</div>';
  const values = obj => '<div class="vl-ledger">'+entries(obj).map(([k,n])=>`<div><span>${k}</span><b>${n}</b></div>`).join('')+'</div>';
  const avail = v => v.admin&&(v.short||v.morale<35)?0:Math.max(0,Math.min(v.gate,v.admin?v.admin.quota-v.admin.used:Infinity,housing(v)-v.pop,Math.floor(v.gold/Estate.fee(v))));
  const art = (title,sub)=>`<div class="vl-art"><h3>${title}</h3><span>${sub}</span></div>`;
  function paged(v,key,list,fn){
    const start=Math.min(globalThis.UI?.ui?.[key+'Offset']||0,Math.max(0,Math.floor((list.length-1)/20)*20));
    const nav=n=>'<button onclick="UI.set(&quot;'+key+'Offset&quot;,'+n+')">'+(n>start?'下頁':'上頁')+'</button>';
    return [(list.length>20?(start?nav(start-20):'')+(start+1)+'–'+Math.min(list.length,start+20)+' / '+list.length+(start+20<list.length?nav(start+20):''):''),...list.slice(start,start+20).map((x,i)=>fn(x,start+i))]
  }
  function slaughterNote(v,w){
    if(!w.key.startsWith('butcher_'))return '';
    const k=w.key.slice(8),stock=get(v,k),count=w.batch?Math.max(0,w.target-1):w.target;
    const remaining=Math.max(0,stock-count);
    return '<small class="'+(w.restock||remaining<2?'warn':'')+'">種畜 '+stock+' 隻 · 每批消耗 1 隻 · '+(w.restock?'自動補貨可能用盡種畜':'未投料批次 '+count+' · 完成後預計餘 '+remaining+' 隻')+'。育種至少留 2 隻。</small>'
  }
  const subpage=k=>globalThis.UI?.section?.(k);
  function staffing(g,v){
    const ui=globalThis.UI.ui,mode=ui.staffFilter||'all',spare=idle(v),winter=dateInYear(g)>90;
    const rows=[],tabs={all:'全部',wild:'林礦與獵隊',field:'田畝',shop:'工坊',builders:'營造',short:'缺人'};
    function add(group,key,i,title,n,cap,need,reason){
      const gap=Math.max(0,need-n);
      if(mode!=='all'&&mode!==group&&!(mode==='short'&&gap))return;
      rows.push({key,i,title,n,cap,gap,reason})
    }
    for(const [key,title] of entries(jobs)){
      const n=v.jobs[key]||0,hunt=key==='hunters',build=key==='builders';
      const resting=hunt&&v.huntLimit&&days(v)>=v.huntLimit;
      const work=(v.military?.work.length||0)+Number(!!v.plans.length);
      const need=build?work:hunt?resting?0:Math.max(5,Math.ceil(n/5)*5):1;
      const note=build?'軍工占用 '+militaryBuilders(v)+' 人 · '+(work?'工程待辦':'目前無工程'):hunt?resting?'存糧已達休獵線':Math.floor(n/5)+' 隊 · 五人成隊':key==='extract'?name(v.econ.extract):key==='wood'&&!v.forest?'林木耗盡':'每人獨立出勤';
      add(build?'builders':'wild',key,0,title,n,1e8,need,note)
    }
    v.fields.forEach((f,i)=>add('field','field',i,'第 '+(i+1)+' 田 · '+name(f.crop),f.workers,5,winter?0:1,winter?'冬季休耕':f.workers?'出勤 '+f.days+' 日':'無人耕作'));
    v.shops.forEach((w,i)=>{
      const reason=w.refit?'改裝中':w.paused?'已暫停':w.batch?w.batch.left?'':'等候倉位':!w.target&&!w.restock?'未排工單':batchPlan(v,w).block;
      add('shop','shop',i,'第 '+(i+1)+' 坊 · '+recipe(w.key).label,w.workers,6,reason?0:1,reason||(w.workers?'生產中':'缺工停產'))
    });
    const need=rows.reduce((n,r)=>n+r.gap,0);
    return box('人力調度 · 閒人 '+spare+' 人',
      '<div class="flow-links">'+entries(tabs).map(([id,label])=>'<button class="'+(id===mode?'gold':'ghost')+'" onclick="UI.staff(&quot;'+id+'&quot;)">'+label+'</button>').join('')+'</div>'+
      '<small>所列部門按最低開工人數、獵戶成隊估算，共需增派 '+need+' 人。'+(need>spare?'尚缺 '+(need-spare)+' 人。':'派足後餘 '+(spare-need)+' 人。')+'</small>'+
      (rows.length?paged(v,'staff',rows,r=>line('<button class="ghost" onclick="UI.staffDetail(&quot;'+r.key+'&quot;,'+r.i+')">'+r.title+' ›</button>',r.reason+(r.gap?' · 尚缺 '+r.gap+' 人':'')+(r.key==='field'&&v.fields[r.i].auto?' · 手調會停止自動派工':''),adjust(v,r.key,r.n,r.i,r.cap))).join(''):'<p>目前沒有符合條件的職務。</p>')+
      '<div class="flow-links"><button onclick="UI.page(&quot;farm&quot;,&quot;ranch&quot;)">牧場人力</button><button onclick="UI.page(&quot;army&quot;,&quot;live&quot;)">行軍人力</button><button onclick="UI.desk(&quot;fleet&quot;)">商隊人力</button></div>')
  }
  function farmView(g,v) {
    const sub=subpage('farm');
    if(sub==='staff')return staffing(g,v);
    const yr=dateInYear(g), winter=yr>90;
    const j=v.jobs,h=j.hunters,ready=Math.floor(h/5),hired=avail(v);
    const teams=ready?'可出勤 '+ready+' 隊':'差 '+(5-h)+' 人成隊';
    const status=v.huntLimit&&days(v)>=v.huntLimit?'存糧充裕，今日休獵':!free(v)?'倉滿停獵':ready?'今日出勤':'人手不足';
    const changes=(v.cashLog||[]).find(r=>r.day===g.day)?.lines.filter(r=>r[4])||[];
    let people=box('戶籍與安置',
      line('村口流民 '+v.gate+' 人','每人安置費 '+Estate.fee(v)+' 文，尚餘 '+(housing(v)-v.pop)+' 空床 · 本季餘 '+(v.admin?v.admin.quota-v.admin.used:v.gate)+' 額 · 可安置 '+hired+' 人，需 '+(hired*Estate.fee(v))+' 文'+(v.short?' · 斷糧停招':v.morale<35?' · 民心不足':''),
        `<label>安置人數 <input type="number" min="1" max="${hired}" value="${hired?1:0}" ${hired?'':'disabled'} oninput="this.parentElement.nextElementSibling.textContent=this.value&&this.validity.valid?'餘 '+(${v.gold}-this.value*${Estate.fee(v)})+' 文 · 空床 '+(${housing(v)-v.pop}-this.value):'請輸入可招人數'"></label><small>${hired?'餘 '+(v.gold-Estate.fee(v))+' 文 · 空床 '+(housing(v)-v.pop-1):'暫不可招'}</small><button ${hired?'':'disabled'} onclick="const f=this.previousElementSibling.previousElementSibling.querySelector('input');if(f.value&&f.reportValidity())UI.act({type:'v.hire',n:+f.value})">安置</button>`+btn('招募 1 人','hire',{n:1},!hired)+(hired>1?btn('全招 '+hired+' 人','hire',{n:hired},false,'gold'):''))
      +line('在村 '+local(v)+' 人 · 在外 '+(v.pop-local(v))+' 人','今日戶籍增減 · '+(changes.map(([tag,,,,n])=>Core.escape(tag)+' '+(n>0?'+':'')+n).join('、')||'尚無異動'))
      +values({'在村將領':v.heroes.length-held(v)-columns(v).length-tradeLeaders(v),'待歸將領':held(v),'出征將領':columns(v).length,'駐隊':(v.corps||[]).reduce((s,c)=>s+c.count,0),'後備':total(v.troops),'行軍士卒':deployed(v),'行商':v.traders+tradeLeaders(v),'戰傷':v.hurt,'獵傷':v.sick.length})
      +(v.sick.length?line('獵戶傷休','最快 '+Math.ceil(Math.min(...v.sick)/(effective(v,'medicine')?1.5+chief(v,'招撫格物','醫術'):1))+' 日康復',btn('用止血散','heal',{},!get(v,'hemostatic'))):'')
      +'<div class="flow-links"><button onclick="UI.page(&quot;army&quot;,&quot;live&quot;)">外勤去向</button><button onclick="UI.page(&quot;army&quot;,&quot;care&quot;)">處置傷兵</button><button onclick="UI.desk(&quot;manual&quot;)">行商隊伍</button></div><small>每六日民心達 35 有流民到訪，達 80 可多招一人。</small>',
      tag('民心 '+v.morale));
    const pick=globalThis.UI?.ui?.pickSource;
    let crews=box('山林與採集',
      (v.econ&&pick&&Industry.materials.includes(pick)&&pick!==v.econ.extract?`<p>工坊缺料 · 預選 ${name(pick)}。改採會清除 ${name(v.econ.extract)} 已累積的 ${v.econ.effort} 工量。 <button onclick="UI.extract({value:'${pick}'})">改採${name(pick)}</button></p>`:'')+
      line(jobs.hunters+' · '+teams,'五人一隊，'+status,adjust(v,'hunters',h))+
      line('獵戶調度','遇險缺員時從閒人中遞補',selectOne([[20,'存糧 20 日休獵'],[40,'存糧 40 日休獵'],[0,'持續狩獵']],v.huntLimit,'limit','休獵條件')+btn(v.huntAuto?'自動補員 ✓':'自動補員','auto',{},false,v.huntAuto?'':'ghost'))+
      line('伐木','林木 '+v.forest+'，每人每日基礎 30 木',adjust(v,'wood',j.wood))+
      line('採石','每人每日基礎 10 石、2 黏土',adjust(v,'stone',j.stone))+
      (v.econ?line('採礦與採集','每人每日累積 '+Math.round(v.admin?36*(1+.15*tech(v,'E3')+.2*tech(v,'E8')+.08*!!v.tools.craft+v.tech.craft/12)*Estate.spec(v,v.econ.extract==='fish'?'wild':v.econ.extract).factor:(36+v.tech.craft*3)*(v.tools.craft?1.08:1))+' 工量，改採會重算進度',adjust(v,'extract',j.extract))+
      '<select aria-label="採集目標" onchange="UI.extract(this)">'+opts(Industry.materials.map(k=>[k,name(k)+' · 每件 '+Industry.labor(v,k)+' 工量'+(Data.towns[v.home].goods.includes(k)?' · 當地盛產':'')]),v.econ.extract)+'</select><small>已累積 '+v.econ.effort+' 工量，採至倉容的 12% 停工。鄰城的盛產項目較省工。</small>':'')+
      line('營造隊',militaryBuilders(v)?'軍工優先 '+militaryBuilders(v)+' 人':v.plans.length?'每人每日加耗一份口糧':'暫無工程，可調去別處',adjust(v,'builders',j.builders))+
      '<small>木、石、黏土分別採至倉容的 25%、15%、5% 即停。</small>');
    const foodPlan=box('糧食來源',
      values({'現有口糧':food(v),'每日需糧':need(v),'鮮肉':get(v,'fresh_meat'),'大米':get(v,'rice')})+
      meter(days(v),30)+'<small>鮮肉每件兩份，其餘口糧每件一份。先吃鮮肉，再吃米與加工糧。</small>'+
      (v.lastHarvest?line('上次秋收',list(v.lastHarvest.goods)||'無收穫')+
        (v.lastHarvest.receipts||[]).map(r=>line(name(r.k),'入庫 '+r.put+' · 暫存 '+r.buffered+' · 損失 '+r.lost)).join('')+
        (v.lastHarvest.fields?'<details><summary>第 '+v.lastHarvest.day+' 日逐田收成</summary>'+paged(v,'harvest',v.lastHarvest.fields,(f,i)=>
          line('第 '+(i+1)+' 畝 · '+name(f.crop),'出勤 '+f.days+' 日，收 '+f.quantity+' 件')).join('')+'</details>':''):''),

      link('查看庫存','stock'));
    const grain=grainPlan(g,v);
    const scale=grain?.full?'暫緩糧田出勤':'依排班耕種';
    const expected=winter?0:v.fields.reduce((n,f)=>n+nextYield(g,v,f),0);
    const room=free(v)+Math.max(0,capacity(v)-total(v.buffer));
    const fullYield=f=>{
      const ref={...field(f.crop),workers:Math.max(1,f.workers),bean:f.bean};
      tend(ref,cropMult(v,ref,g),policy(v),90);
      return Math.floor(harvest(ref)*(f.reclaimed?1.5:1))
    };
    const fields=box('田畝 · '+(winter?'冬季休耕':'秋末統收'),
      '<small>'+(winter?'現在可換種或暫時抽調農夫，開春記得派回。':'有人耕作才計出勤。每多一人，當日累積 1% 收成加成。首日出勤前可改種。')+'</small>'+
      (v.econ?line('秋收控產', (winter?'下季生效':scale)+'。只控制大米、小麥、黃豆，保留派工與輪作。',selectOne([[0,'全力耕作'],...[120,180,240,360].map(n=>[n,'留糧 '+n+' 日'])],v.econ.grainDays||0,'grainDays','秋收控產'))+
       (winter?'':tip('保持排班估收 '+expected+' 件 · 村庫與田間現餘 '+room+' 位。'+(expected>room?'估計缺 '+(expected-room)+' 位，請先騰出庫位。':'')) )+'<div class="flow-links"><button onclick="UI.page(&quot;stock&quot;,&quot;goods&quot;)">查看庫位與待卸</button><button onclick="UI.desk(&quot;banks&quot;)">庫房調撥</button></div>':'')+
      paged(v,'field',v.fields,(f,i)=>line('<span data-subject="field'+i+'">'+(i+1)+'</span>　'+choose(crops.map(k=>[k,name(k)]),f.crop,'crop',i,!!f.days),
      winter?'春一日再耕':'本年已過 '+(yr-1)+'/90 日 · 有效出勤 '+f.days+'/90 日<br>精耕 +'+f.bonus+'% · 已累積 '+Math.floor(harvest(f)*(f.reclaimed?1.5:1))+' 件<br>照目前排班續耕估收 '+nextYield(g,v,f)+' 件 · 同條件全勤參照 '+fullYield(f)+' 件',adjust(v,'field',f.workers,i,5)+(idle(v)===0&&f.workers<5?`<button onclick="UI.hireFor('field${i}')">前往安置</button>`:''))+
      (winter?'':`<label class="vl-rotation">秋收後輪作<select onchange="UI.act({type:'v.rotate',i:${i},key:this.value})">${opts([['repeat','沿用原種'],...crops.map(k=>[k,name(k)])],f.next||'repeat')}</select></label>`)).join('')+
      line('下期輪作','秋收自動交割，冬季仍可逐田修改',btn('全數沿用','repeat',{},false,'ghost')),
      tag(winter?'距開春 '+(121-yr)+' 日':'含今日餘 '+(91-yr)+' 日'));
    const ranch=box('牧場 · '+v.barn.length+' / '+v.buildings.ranch,
      v.buildings.ranch?paged(v,'barn',v.barn,b=>line(name(b.key)+'育種','牧人育種 · 產 '+b.count+' 隻',tag(b.left?'餘 '+Math.ceil(b.left/husbandry(v,b.key))+' 日':'等候入庫'))).join('')+
      entries(feeds).map(([k,[d,r,n]])=>{
        const cost=breedCost(v,r)+(k==='pig'?n*(tech(v,'D6')?21:24):0),why=[];
        if(get(v,k)<2)why.push('缺種畜 '+(2-get(v,k)));
        if(idle(v)<3)why.push('缺牧人 '+(3-idle(v)));
        if(v.barn.length>=v.buildings.ranch)why.push('無空欄');
        if(get(v,'rice')<cost)why.push('缺米 '+(cost-get(v,'rice')));
        if(food(v)-cost<keep(v))why.push('低於保糧 '+(keep(v)+cost-food(v))+' 份');
        if(free(v)+cost<n)why.push('倉位不足');
        return line(name(k)+' ×'+get(v,k),'留種 2 隻 · '+cost+' 米 · '+Math.ceil(d*100/husbandry(v,k))+' 日 · 新增 '+n+' 隻<small>'+why.join('、')+'</small>',btn('育種','breed',{key:k},!!why.length))
      }).join(''):
      '<small>建造牧場後，從商路購進種畜，在村中繁育。</small>',link('營造','build'));
    return meta([['戶籍',v.pop+'/'+housing(v)],['閒人',idle(v)],['村糧',days(v)+' 日'],['農田',v.fields.length+' 畝']])+
      tip(v.missing?'獵戶遇險，尚缺 '+v.missing+' 人。招募或調出閒人，明早自動補員。':h%5?'目前 '+(h%5)+' 名獵戶未成隊。可補足五人或另派職務。':'')+
      (sub?({people:people+foodPlan,fields,wild:crews,ranch,admin:''})[sub]:pair(people+crews+ranch,foodPlan+fields));
  }
  function shopsView(v){
    if(!v.shops.length) return '<small>建造工坊後，可派工匠把原料製成軍械、藥材或商貨。</small>';
    const catalogue=entries(types).map(([type,label])=>[label,entries({...Data.items,...slaughter})
      .filter(([,r])=>r.workshop===type&&r.req).map(([k])=>[k,recipe(k).label])]);
    const filters={all:'全部',material:'待料或受阻',staff:'缺工',idle:'未排單',storage:'等倉位',refit:'改裝中',paused:'已暫停',active:'生產中'};
    const ui=globalThis.UI?.ui||{},mode=ui.workFilter||'all',key=ui.workItem||'';
    const totals={all:v.shops.length},rows=[];
    v.shops.forEach((w,i)=>{
      const flag=w.paused?'paused':w.refit?'refit':w.batch&&!w.batch.left?'storage':
        !w.target&&!w.restock&&!w.batch?'idle':!w.workers?'staff':!w.batch&&batchPlan(v,w).block?'material':'active';
      totals[flag]=(totals[flag]||0)+1;
      if((mode==='all'||mode===flag)&&(!key||w.key===key))rows.push(i)
    });
    const size=20,start=Math.min(ui.shopOffset||0,Math.max(0,Math.floor((rows.length-1)/size)*size));
    const pick=Array.from(new Set(v.shops.map(w=>w.key))).map(k=>[k,recipe(k).label]);
    const head='<div class="flow-links">'+entries(filters).map(([k,t])=>`<button class="${k===mode?'gold':'ghost'}" onclick="UI.work('workFilter','${k}')">${t} ${totals[k]||0}</button>`).join('')+
      `<select aria-label="依產物篩選" onchange="UI.work('workItem',this.value)">${opts([['','全部產物'],...pick],key)}</select></div>`+
      line('符合 '+rows.length+' 坊',rows.length?(start+1)+'–'+Math.min(start+size,rows.length):'請改選條件',
       (start?`<button onclick="UI.set('shopOffset',${start-size})">上頁</button>`:'')+
       (start+size<rows.length?`<button onclick="UI.set('shopOffset',${start+size})">下頁</button>`:''));
    const tools=`<details class="shop-bulk" data-matches="${rows.join(',')}"><summary>勾選工坊 · 批量安排</summary><div class="flow-links">
     <button onclick="UI.markShops(true)">全選本頁</button><button onclick="UI.markShops('all')">全選符合 ${rows.length} 坊</button><button onclick="UI.markShops(false)">清除勾選</button><output aria-live="polite"></output>
     <select id="shop-action" aria-label="批量操作" onchange="UI.shopFields()"><option value="staff">每坊工匠</option><option value="order">排固定批次</option><option value="stock">補至庫存</option><option value="refit">改裝</option><option value="pause">暫停</option><option value="resume">恢復</option></select>
     <input id="shop-n" oninput="UI.shopFields()" type="number" min="0" max="6" aria-label="批量數量" value="1">
     <select hidden id="shop-recipe" onchange="UI.shopFields()" aria-label="改裝配方">${opts(catalogue.flatMap(([,products])=>products),'')}</select>
     <button class="gold" onclick="UI.shopSubmit()">預覽並確認</button></div><div class="flow-links" data-combined></div></details>`;
    return head+tools+rows.slice(start,start+size).map(i=>{
      const w=v.shops[i];
      const r=recipe(w.key),p=batchPlan(v,w),b=w.batch,quote=remodelPrice(v,w);
      const left=b?b.left:r.days*100, rate=w.workers*Math.min(400,shopRate(v,w));
      const status=w.paused?'暫停':w.refit?'改裝中':b&&!left?'等候倉位':!b&&!w.target&&!w.restock?'未排工單':!w.workers?'待派工匠':!b&&p.block?p.block:
        '本批約 '+Math.ceil(left/rate)+' 日';
      const intro=line('<label data-subject="shop'+i+'"><input type="checkbox" onchange="UI.markShops(null,this)" data-shop="'+i+'" aria-label="勾選第 '+(i+1)+' 坊"> 第 '+(i+1)+' 坊</label> · '+status,'工匠上限六人',adjust(v,'shop',w.workers,i,6)+(idle(v)===0&&w.workers<6?`<button onclick="UI.hireFor('shop${i}')">前往安置</button>`:''));
      const pause=btn(w.paused?'恢復':'暫停','pauseShop',{i,paused:!w.paused},false,'ghost');
      if(w.refit)return intro+line('改裝為'+recipe(w.refit.key).label,'尚餘 '+Math.ceil(w.refit.days/(effective(v,'craft')?2:1))+' 日',pause);
      const prompt='改裝將耗木 '+quote.wood+'、石 '+quote.stone+'，基礎 '+quote.days+' 日。'+(w.target||w.restock||w.authorized?'改裝會清除現有排程並收回委任。':'');
      const check=w.fresh?'true':'confirm('+attrs(prompt+'確定改裝？')+')';
      const selector=`<select aria-label="第 ${i+1} 坊配方" ${b?'disabled':''} onchange="if(${check})UI.act({type:'v.product',i:${i},key:this.value});else this.value='${w.key}'">${catalogue.map(([group,products])=>`<optgroup label="${group}">${opts(products,w.key)}</optgroup>`).join('')}</select>`;
      const target=limitOf(v,w.key)||Math.max(20,v.pop*2,...Object.values(r.out));
      const batchOptions=[[0,'停產'],[1,'1 批'],[5,'5 批'],[20,'20 批'],[100,'100 批'],[1000,'1,000 批'],[10000,'10,000 批']];
      if(!batchOptions.some(([n])=>n===w.target))batchOptions.push([w.target,'餘 '+w.target+' 批']);
      return intro+slaughterNote(v,w)+(v.admin?'<button onclick="UI.act({type:&#39;manage&#39;,op:&#39;allow&#39;,i:'+i+'})">'+(w.authorized?'收回授權':'授權主管')+'</button>':'')+selector+'<small>'+(w.fresh?'首選配方免費，立即啟用。':prompt)+'</small>'+
        (p.block&&!b?'<div class="flow-short">'+entries(Industry.planInput(v,w,p.req).missing).map(([k,n])=>`<button class="ghost" onclick="UI.obtain('${k}')">${name(k)} 缺 ${n} ›</button>`).join(' · ')+' <button onclick="UI.desk(&quot;banks&quot;)">調撥</button> <button onclick="UI.desk(&quot;market&quot;)">查價</button></div>':'')+
        '<small>'+list(p.req)+' → '+list(r.out)+' · 原工期 '+r.days+' 日</small>'+
        '<small>庫內 '+entries(p.req).map(([k])=>name(k)+' '+get(v,k)).join(' · ')+' ｜ 成品 '+(r.basePrice||0)+' 文參考價</small>'+
        (v.econ?Industry.tierSelect(w,i)+'<small>熟練度 '+(v.econ.skills[Object.keys(r.out)[0]]?.level||0)+' / 100 · '+(b?'本批原料 '+Industry.names[b.source||2]:p.block?p.block:'預計原料 '+Industry.names[Industry.planInput(v,w,p.req).source])+' · 成品上下浮動一階</small>':'')+
        (b?meter(r.days*100-b.left,r.days*100):'')+
        line(w.restock?'自動補貨中':'餘 '+w.target+' 批',b?'停產會先完成本批':'設定固定批數',
          selectOne((w.restock?[[-1,'補貨中']]:[]).concat(batchOptions),w.restock?-1:w.target,'order','批次').replace("type:'v.order'","type:'v.order',i:"+i)+pause)+
        line('目標庫存',entries(r.out).map(([k])=>name(k)+' '+get(v,k)+'，預留 '+reserved(v,k)).join('、'),
          `<input type="number" id="vl-cap-${i}" min="1" max="100000000" value="${target}" aria-label="第 ${i+1} 坊目標庫存"><button onclick="UI.act({type:'v.restock',i:${i},n:+document.getElementById('vl-cap-${i}').value})">${w.restock?'更新':'自動補貨'}</button>`)+
        '<small>自動補貨依村庫與在製品合計，達標停工，消耗後續作。同配方的補貨產線共用目標。</small>';
    }).join('');
  }
  function buildView(g,v){
    const rate=(v.jobs.builders-militaryBuilders(v))*efficiency(v);
    let work=0;
    const queue=box('施工 · '+v.plans.length+' / 5',
      line('營造隊',rate?'日進度 '+(rate/100)+' 工，依序施工':militaryBuilders(v)?'正在軍工服役，增派人力可繼續施工':'請先派工',adjust(v,'builders',v.jobs.builders))+
      (v.plans.length?v.plans.map((p,i)=>{
      work+=Math.ceil((p.left+p.work*((p.units||1)-1))/(p.key==='field'&&effective(v,'reclaim')?1.5:1));
        return line(buildings[p.key][0]+(p.key==='field'?' · '+name(p.crop||'rice'):'')+(i?' · 候建':rate?' · 施工中':' · 停工')+` <button data-subject="p${p.recordId}" class="ghost" onclick="UI.watch('p${p.recordId}')">☆ 追蹤</button><select aria-label="調整工程順位" onchange="UI.act({type:'v.queue',i:${i},key:'${p.key}',recordId:${p.recordId},n:+this.value-${i}})">${opts(v.plans.map((_,j)=>[j,'第 '+(j+1)+' 順位']),i)}</select>`, meter(p.work-p.left,p.work),tag(rate?'約 '+Math.ceil(work/rate)+' 日完工':'暫停')+btn('↑','queue',{i,n:-1,key:p.key,recordId:p.recordId},!i,'ghost','工程提前')+btn('↓','queue',{i,n:1,key:p.key,recordId:p.recordId},i===v.plans.length-1,'ghost','工程延後'));
      }).join(''):'<small>尚無工程。選取建築後立即備料，次輪開始施工。</small>'),link('招募','farm'));
    const catalogue=box('村莊建設',entries(buildings).map(([k,[label,desc]])=>{
      const p=buildPrice(v,k), shortage=entries({...p.cost}).filter(([key,n])=>get(v,key)<n).map(([key,n])=>'<button class="ghost" onclick="UI.obtain(&quot;'+key+'&quot;)">'+name(key)+' '+(n-get(v,key))+' ›</button>');
      if(v.gold<p.fee) shortage.push((p.fee-v.gold)+' 文');
      return line(label+' · '+v.buildings[k],desc+(p.full?'':'<br>'+list(p.cost)+' · '+p.fee+' 文 · '+(p.work/100)+' 工'+(shortage.length?'<br>尚缺 '+shortage.join('、'):'')),
        p.full?tag('額滿'):k==='field'?'<select aria-label="開田作物">'+opts(crops.map(x=>[x,name(x)]),'rice')+'</select><button '+(shortage.length||v.plans.length>=5?'disabled':'')+' onclick="UI.act({type:&quot;v.build&quot;,key:&quot;field&quot;,crop:this.previousElementSibling.value})">開田</button>':btn(k==='wall'||k==='post'||k==='school'&&v.buildings.school?'擴建':'興建','build',{key:k},!!shortage.length||v.plans.length>=5));
    }).join(''));
    return art('百工營造','備木石，築城郭，開整良田')+
      meta([['木',get(v,'wood')],['石',get(v,'stone')],['庫銀',v.gold],['閒人',idle(v)]])+
      (subpage('build')?subpage('build')==='work'?queue+catalogue:subpage('build')==='shops'?box('工坊產線',shopsView(v),link('倉儲','stock')):'':pair(catalogue,queue+box('工坊產線',shopsView(v),link('倉儲','stock'))));
  }


  function policyTerms(v,key){
    if(!key)return '無';
    return orders[key][0]+' · '+orders[key][1]+' 文／日'+(key==='herding'?'，另耗米 '+v.barn.length*2:key==='reclaim'?'，另耗口糧 5':'')+' · '+orders[key][2]
  }
  function policyChange(v,a){
    const domain=bureau(a.key==='off'?a.previous:a.key),old=edicts(v).find(e=>bureau(e.key)===domain);
    const next=a.key==='off'?null:a.key;
    const before=orderCost(v),after=before-(old&&!away(v,old.hero)?orders[old.key][1]:0)+(next?orders[next][1]:0);
    const person=i=>v.heroes[i]?.name||'無';
    return domain+' · '+(old?person(old.hero)+' '+policyTerms(v,old.key):'未頒令')+'\n→ '+(next?person(a.hero)+' '+policyTerms(v,next):'撤令')+
      '\n各署合計日費 '+before+' → '+after+' 文。'+(next?'新令排在末位，日結算付費後生效。':'撤令後停止原有效果。')+'確定變更？'
  }
  function policyStatus(v,e){
    if(effective(v,e.key))return '✓ 施行中';
    if(away(v,e.hero))return '外派中，返村後再核付';
    if(unavailable(v,e.hero))return '將領暫不可任職，恢復後再核付';
    const reasons=[],cost=orders[e.key][1];
    if(v.gold<cost)reasons.push('缺 '+(cost-v.gold)+' 文');
    if(e.key==='herding'&&get(v,'rice')<v.barn.length*2)reasons.push('缺米 '+(v.barn.length*2-get(v,'rice')));
    if(e.key==='reclaim'&&food(v)<5)reasons.push('缺口糧 '+(5-food(v)));
    return reasons.length?'! '+reasons.join('、')+'，補足後再核付':'◷ 下次日結按順序核付'
  }
  function policyRoster(v,title,active){
    const skills={'勸課農麻':['精耕','馴獸'],'考工營造':['築城','巧匠'],'招撫格物':['藥理','醫術']}[title]||[];
    const candidates=v.heroes.map((h,i)=>{
      const legal=available(v,i)||(active?.hero===i&&!unavailable(v,i));
      const duty=active?.hero===i?'本署現任':globalThis.Desk&&v.admin?Desk.posting(v,i):'職務衝突';
      const abilities=skills.map(k=>[k,skill(h,k)]).filter(([,n])=>n);
      const bonus=abilities.map(([k,n])=>k+' +'+Number((100*n).toFixed(2))+'%').join('、');
      return {i,legal,score:abilities.reduce((n,[,x])=>n+x,0),html:line(Core.escape(h.name)+' · '+(legal?'✓ 可任':'! '+duty),People.keys.map(k=>People.attrs[k]+' '+(h[k]??'未記載')).join(' · '),Core.escape(bonus||Object.keys(h.skills||{}).join('、')||'無專長'))}
    });
    return '<details><summary>比較候選與現職 · '+(skills.join('、')||'將領能力')+'</summary>'+candidates.sort((a,b)=>Number(b.legal)-Number(a.legal)||b.score-a.score||a.i-b.i).map(x=>x.html).join('')+'<small>兼任受限，須先解除原職。外派期間不自動更換執掌。</small></details>'
  }
  function policyView(g,v){
    const names=allow=>v.heroes.map((h,i)=>[i,Core.escape(h.name)+' · 智 '+h.int]).filter(([i])=>available(v,i)||(allow===i&&!unavailable(v,i)));
    const heroPicker = (key,allow) => names(allow).length?`<select id="vl-${key}" aria-label="選擇將領">${opts(names(allow),allow)}</select>`:'<small>沒有空閒將領</small>';
    const appoint = (label,t,k,disabled,id=t)=>`<button ${disabled?'disabled':''} onclick="UI.act({type:'v.${t}',key:'${k}',hero:+document.getElementById('vl-${id}').value})">${label}</button>`;
    const tax=box('戶計 · 日稅',line('每人 '+v.tax+' 文','村內 '+local(v)+' 人，日收 '+local(v)*v.tax+' 文',
        selectOne(entries(taxNames).map(([k,n])=>[Number(k),n+' '+k+' 文']),v.tax,'tax','日稅'))+
        '<small>足食安養每三日民心 +1。實收重稅累計三日 −2。低稅、免稅在足食且無逾期欠餉時，三日分別另加 1、2 點，回復至 80。</small>'+
        values({'重稅日':v.taxBook[20]+'/3','低稅日':v.taxBook[10]+'/3','免稅日':v.taxBook[0]+'/3'}),link('收支','stock'));
    const decrees=box('政令司 · '+edicts(v).length+' / 5',
      '<small>每署一令，各派一名將領。暫離、缺糧或欠費時當日停效。按頒令順序支付。</small>'+
      entries(bureaus).map(([title,ks],index)=>{
        const active=edicts(v).find(e=>ks.includes(e.key)),id='ord'+index;
        const state=active?policyStatus(v,active):'';
        const who=active?Core.escape(v.heroes[active.hero].name)+' · '+state:'未頒令';
        return `<details class="vl-branch" ${index===0?'open':''}><summary>${title}　<small>${active?orders[active.key][0]+' · ':''}${who}</small></summary>${policyRoster(v,title,active)}${line('執掌將領','',heroPicker(id,active?.hero)+(active?btn('撤令','edict',{key:'off',previous:active.key},false,'ghost'):''))}
          ${ks.map(k=>line(orders[k][0]+' · '+orders[k][1]+' 文',orders[k][2],appoint(active?.key===k?'改任':'頒布','edict',k,!names(active?.hero).length,id))).join('')}</details>`;
      }).join(''),tag('日費 '+orderCost(v)+' 文'));
    const availableSeats=v.buildings.school-seats(v);
    const prefs=globalThis.UI?.ui||{},subject=prefs.studySubject||'all',filter=prefs.studyFilter||'all';
    const branches=entries(T).filter(([k])=>Estate.specialty[k]||projects(v).some(s=>s.key===k));
    const controls='<div class="flow-links"><select aria-label="研習科目" onchange="UI.set(&quot;studySubject&quot;,this.value)">'+opts([['all','所有科目'],...branches.map(([k,[label]])=>[k,label])],subject)+'</select>'+
     entries({all:'全部',open:'可研習',blocked:'待先修',done:'已研成',running:'研習中'}).map(([k,label])=>'<button class="'+(filter===k?'gold':'ghost')+'" onclick="UI.set(&quot;studyFilter&quot;,&quot;'+k+'&quot;)">'+label+'</button>').join('')+'</div>';
    const lab=box('格物院 · '+v.buildings.school+' 級',
      (!v.buildings.school?tip('建造格物院即可研發。'):
        line('主研與合研','每名將領占一席',heroPicker('study')))+
      '<small>各科可同步研習，同科逐卷進行。研成次日生效。同卷合研只付一次，撤回保留進度，不退費。次席與第三席取五成效率，此後取四分之一。</small>'+
      (projects(v).length>1?'<small>各項同步研習，箭頭只調整顯示順序。</small>':'')+
        (globalThis.UI?.studyList?.(projects(v))||projects(v)).map((s,i,arr)=>{
        const r=studyRate(v,s);
        return `<div class="vl-research"><b>《${researchPlan(v,s.key).label}》</b> ${r?'預計第 '+(g.day+Math.ceil(s.left/r)-1)+' 日研成 · 第 '+(g.day+Math.ceil(s.left/r))+' 日生效':team(s).length?'暫停':'未派研究將領'} ${arr.length>1?`<button onclick="UI.studyMove('${s.key}',-1)" ${i?'':'disabled'}>↑</button><button onclick="UI.studyMove('${s.key}',1)" ${i+1<arr.length?'':'disabled'}>↓</button>`:''}${meter(s.work-s.left,s.work)}
          ${team(s).map(hero=>btn('撤回 '+Core.escape(v.heroes[hero].name),'dismissStudy',{key:s.key,hero},false,'ghost')).join('')}</div>`;
      }).join('')+
      controls+(branches.filter(([k])=>subject==='all'||subject===k).map(([k,[branch,labels,desc]])=>{
        const n=tiers(v,k),p=researchPlan(v,k),s=projects(v).find(x=>x.key===k);
        const required=acadNeed(k,n+1),blocked=v.buildings.school<required||(!s&&p.pre?.some(x=>!tech(v,x)));
        const ready=n<10&&!s&&!blocked&&availableSeats>0&&v.gold>=p.price&&names().length;
        if(filter==='open'&&!ready||filter==='blocked'&&(!blocked||s||n>=10)||filter==='done'&&!n||filter==='running'&&!s)return '';
        const note=n>=10?'已研習全卷':desc[n]+(k==='trade'&&n===0?'，提升挑夫與牛馬運量':'')+
          '<br>'+(s?'合研免再付費':(blocked?'需院 '+required+' 級 · '+(p.pre||[]).join('、')+' ':'')+p.price+' 文 · 基礎 '+p.work/100+' 日');
        const task=n===10?tag('精通'):appoint(s?(team(s).length?'合研':'續研'):'研習','study',k,blocked||!availableSeats||(!s&&v.gold<p.price)||!names().length);
        return line(branch+' '+n+' 階'+(n<10?' › '+p.label:''),note+(n>=10?'':!availableSeats?' · 無空席':!names().length?' · 無可派將領':!s&&v.gold<p.price?' · 缺 '+(p.price-v.gold)+' 文':''),task)+
          `<details class="vl-tree" ${filter==='done'?'open':''}><summary>展開${branch}十卷</summary>${labels.map((name,i)=>{
            if(filter==='done'&&i>=n)return '';
            const plan=researchPlan(v,k,i);
            return `<div class="${i<n?'done':i===n?'next':''}"><b>${i<n?'✓':i+1}　${name}</b><small>${desc[i]} · ${i<n?'研成':'院 '+acadNeed(k,i+1)+' 級 · '+(plan.pre||[]).join('、')+' '+plan.price+' 文 · '+plan.work/100+' 日'}</small></div>`;
          }).join('')}</details>`;
      }).join('')||'<p>此篩選下沒有研習項目。</p>')+link('擴建格物院','build'),tag('席位 '+seats(v)+' / '+v.buildings.school));
    const tools=box('農具與工具',['farm','craft'].map(k=>line(name(k+'_tools')+' ×'+get(v,k+'_tools'),
      '使用後 '+(k==='farm'?'田間效能':'採集、施工與製造效率')+' +5%，持續 30 日',v.tools[k]?tag('餘 '+v.tools[k]+' 日'):btn('配發','tools',{key:k},!get(v,k+'_tools')))).join(''));
    return meta([['庫銀',v.gold+' 文'],['民心',v.morale],['聲望',v.fame],['欠餉',v.debt]])+(subpage('policy')?({law:tax+decrees,lab:lab+tools,admin:''})[subpage('policy')]:pair(lab+tools,tax+decrees));
  }
  function stockView(g,v){
    const used=total(v.stock), reserved=pending(v);
    const period=globalThis.UI?.ui?.period||'recent',start=g.day-(g.day-1)%30;
    const spans={today:['今日',g.day,g.day],season:['本季',start,g.day],last:['上季',start-30,start-1],recent:['近三十日',g.day-29,g.day],all:['可用歷史',g.day-59,g.day]};
    const [periodName,first,last]=spans[period]||spans.recent;
    const during=r=>r.day>=first&&r.day<=last;
    const old=v.balance.filter(during),cash=(v.cashLog||[]).filter(during);
    const periodLinks='<div class="flow-links">'+entries(spans).map(([id,[title]])=>'<button class="'+(period===id?'gold':'ghost')+'" onclick="UI.set(&quot;period&quot;,&quot;'+id+'&quot;)">'+title+'</button>').join('')+'</div>';
    const sumKey=k=>old.reduce((s,r)=>s+(r[k]||0),0);
    const signed=n=>(n>0?'+':'')+n;
    const cashRows=cash.map(r=>{
     const rows=r.lines.filter(([,a,b,c])=>a||b||c);
     if(!rows.length)return '';
     const net=rows.reduce((s,[,a,b,c])=>s+a+b+c,0);
     return '<details><summary>第 '+r.day+' 日 · 三庫合計 '+signed(net)+' 文</summary>'+
       rows.map(([label,a,b,c])=>line(Core.escape(label),'村 '+signed(a)+' · 商 '+signed(b)+' · 軍 '+signed(c),signed(a+b+c)+' 文')).join('')+'</details>'
    }).join('');
    const ledger=periodLinks+box(periodName+' · 已結算 '+old.length+' 日',
      (old.length?values({'稅收':sumKey('tax'),'應付俸餉及公役':sumKey('charges'),'實付含補欠':sumKey('paid'),'政令支出':sumKey('policyCost'),'戶計淨額':sumKey('tax')-sumKey('paid')-sumKey('policyCost')}):'<small>此期間尚無日結資料。</small>')+
      '<details><summary>逐日戶計</summary>'+old.map(r=>line('第 '+r.day+' 日 · 民心 '+signed(r.change),
        '餐食 '+r.meal+' 份'+(r.missing?'，缺 '+r.missing+' 份':'')+(r.cold?'，缺柴 '+r.cold:'')+' · 稅 '+r.tax+' · 實付 '+r.paid+' · 政令 '+r.policyCost+
        (r.publicCost!=null?' · 公役應付 '+r.publicCost+' · 日末欠餉 '+r.owed:''),
        '<button onclick="UI.day('+r.day+')">村誌</button>')).join('')+'</details>')+
      box('三庫現銀異動', '<small>按操作與結算階段列淨額，含上述戶計。庫間互轉合計為零。預付旅資、掛單鎖款均在離庫時反映，未代表交易成交。</small>'+(cashRows||'<p>此期間無現銀異動紀錄。</p>'));
    const income=local(v)*v.tax,cost=costOfDay(v)+orderCost(v);
    const book=box('村庫收支',values({'預計日稅':income,'每日俸餉維護':costOfDay(v)-townCost(v),'市鎮公役':townCost(v),'政令':orderCost(v),'日淨額':income-cost,'積欠':v.debt,'已欠日數':v.late})+
      '<small>將領按最高能力定俸，駐軍 5 文。軍營 10 文、格物院 20 文、工坊每間 5 文、商棧每級 10 文。在村超過 40 人，每多一人每日耗 9 文維護街道與給水。交易、營建、行軍及研發另計。</small>'+
      '<small>以上為當前估算。下方期間只彙整已有資料，最多保留六十日。</small>',link('定稅','policy'));
    const buffer=total(v.buffer);
    const outside=line('田間暫存 '+buffer+' / '+capacity(v),
      v.bufferPaused?'已暫停補入。暫存糧不能直接供餐，缺糧時請恢復。':'有空位時自動補入。也收存未入庫的援助與返程物資。',
      btn(v.bufferPaused?'恢復補入':'暫停補入','bufferMode',{paused:!v.bufferPaused},false,v.bufferPaused?'gold':'ghost'))+
      (buffer?'<small>'+list(v.buffer)+'</small><details><summary>清理暫存物資</summary><small>丟棄只會騰出暫存空間，不增加穀倉空位。</small>'+
        entries(v.buffer).filter(([key,n])=>Object.hasOwn(Data.items,key)&&n>0).map(([key,n])=>{
          const discard=q=>{
            const msg='確定永久丟棄暫存的'+name(key)+' '+q+' 件？';
            const payload=attrs({type:'v.discardBuffer',key,n:q,confirmed:true});
            return `<button class="ghost" onclick="if(confirm(${attrs(msg)})) UI.act(${payload})">丟棄 ${q}</button>`;
          };
          return line(name(key)+' ×'+n,'',(n>50?discard(50):'')+discard(n));
        }).join('')+'</details>':'');
    const granary=box('穀倉 · '+used+' / '+capacity(v),meter(used+reserved,capacity(v))+
      line('預留 '+reserved+' 位','工坊與牧場出貨占位，尚餘 '+free(v)+' 位')+
      line('口糧保留 '+keep(v)+' 份','限制工坊、育種耗糧並為糧食留位',selectOne([0,5,15,30].map(n=>[n,n+' 日']),v.reserve,'reserve','保留日數'))+
      outside+
      line('冬季取暖','每日 '+Math.round(local(v)/4)+' 木，木炭一抵四。現有木 '+get(v,'wood')+'、炭 '+get(v,'charcoal'))+
      (v.lastHarvest?.lost?tip('上次秋收因倉滿損失 '+v.lastHarvest.lost+' 件。'):''),
      link('增建','build'));
    const inventory=box('庫存清冊',entries(Data.cats).map(([cat,label])=>{
      const goods=entries(v.stock).filter(([k,n])=>n>0&&Data.items[k]?.cat===cat);
      if(!goods.length) return '';
      return `<div class="vl-cat">${label}</div>`+goods.map(([k,n])=>`<div class="vl-item"><span>${name(k)}${v.econ?'<small>'+Industry.qualityText(v,k)+'</small>':''}</span><b>${n}</b><small>${weight(k)?n*weight(k)+' 份':Data.items[k].basePrice+' 文 / 件'}</small></div>`).join('');
    }).join('')+
      '<details><summary>騰出庫位</summary><small>清出物資會永久丟棄，也可改派商隊出售。</small>'+
        (buffer&&!v.bufferPaused?tip('暫存物資會立即補入空位。如需保留空位，請先暫停補入。'):'')+
        entries(v.stock).filter(([,n])=>n>0).map(([k,n])=>{
          const q=Math.min(50,n);
          return line(name(k)+' ×'+n,'',`<button class="ghost" onclick="if(confirm('確定永久丟棄 ${name(k)} ×${q}？')) UI.act(${attrs({type:'v.release',key:k,n:q})})">丟棄 ${q}</button>`);
        }).join('')+'</details>',link('貿易','trade'));
    const sub=subpage('stock');
    const flowView=()=>{
      const rows=[...v.stockFlow||[],...v.olderFlow||[]].filter(during),keys=[...new Set(rows.flatMap(r=>Object.keys(r.delta)))].filter(k=>Object.hasOwn(Data.items,k));
      if(!keys.length)return '<p>尚無三庫流量紀錄。此期間無入出庫明細。</p>';
      const chosen=globalThis.UI?.ui?.flowItem;
      if(chosen&&Object.hasOwn(Data.items,chosen)&&!keys.includes(chosen))keys.unshift(chosen);
      const k=keys.includes(chosen)?chosen:keys[0];
      let incoming=0,outgoing=0;
      const list=rows.map(r=>{
       const [plus,minus]=r.delta[k]||[0,0];incoming+=plus;outgoing+=minus;
       const details=(r.lines||[]).filter(t=>t[0]===k).map(([,bank,n,tag])=>'<div>'+Core.escape(tag)+' · '+['村庫','商棧','軍營','三庫'][bank]+'　'+(n>0?'+':'')+Number(n)+'</div>').join('');
       if(!details&&!plus&&!minus)return '';
       return '<details><summary>第 '+Number(r.day)+' 日 · 入 '+plus+' · 出 '+minus+'</summary>'+(details||'僅有早期彙總')+'</details>'+line('第 '+Number(r.day)+' 日','','<button onclick="UI.day('+Number(r.day)+')">村誌</button>')
      }).join('');
      return box('三庫流量 · '+periodName,`<select aria-label="查閱單品流量" onchange="UI.set('flowItem',this.value)">${opts(keys.map(k=>[k,name(k)]),k)}</select>`+
       meta([['入庫',incoming],['出庫',outgoing],['淨變化',incoming-outgoing]])+'<small>近三十日逐筆列出來源、庫別與數量，更早僅保留日彙總。三庫間調撥另列，不計入收支，鎖單及裝車會離庫，不代表成交。</small>'+(list||'<p>此期間此品項尚無異動。</p>'))
    };
    const comparison=()=>box('三庫現貨 · 點星號追蹤村庫數量',
      '<details class="stock-filter"><summary>分類與存放位置</summary><select aria-label="商品分類" onchange="UI.stockFilter(this)">'+opts([['','全部分類'],...entries(Data.cats)],'')+'</select><select aria-label="存放位置" onchange="UI.stockFilter(this)">'+opts([['','所有位置'],['home','村庫'],['post','商棧'],['camp','軍營'],['held','鎖單'],['road','在途'],['wait','待卸'],['pin','追蹤中']],'')+'</select></details>'+
      '<input type="search" aria-label="搜尋庫存" placeholder="搜尋商品或分類" oninput="UI.stockFilter(this)"><small aria-live="polite" data-stock-count></small>'+
      '<div class="flow-stock"><b>品項</b><b>村庫</b><b>商棧</b><b>軍營</b></div>'+
      Object.keys(Data.items).map(k=>{
        const h=[v,v.econ.post,v.econ.camp];
        const held=v.econ.orders.filter(o=>!o.auto&&!o.buy&&o.k===k).reduce((n,o)=>n+o.left,0);
        const road=v.trade.teams.reduce((n,c)=>n+(c.cargo?.[k]||0),0);
        const wait=Object.values(v.econ.waiting||{}).reduce((n,b)=>n+(b.stock?.[k]||0),0);
        if(!held&&!road&&!wait&&!h.some(x=>Industry.stock(x,k))&&!globalThis.UI?.ui?.pins?.includes(k))return '';
        return `<div class="flow-good" data-cat="${Data.items[k].cat}" data-stores="${[...h.map((x,i)=>Industry.stock(x,k)?['home','post','camp'][i]:''),held?'held':'',road?'road':'',wait?'wait':'',globalThis.UI?.ui?.pins?.includes(k)?'pin':''].join(' ')}" data-subject="k${k}"><div class="flow-stock"><button onclick="UI.pin('${k}')">${globalThis.UI?.ui?.pins?.includes(k)?'★':'☆'} ${name(k)}</button>${h.map((x,i)=>'<button class="ghost" onclick="this.closest(&quot;.flow-good&quot;).querySelector(&quot;details&quot;).open=true" aria-label="'+['村庫','商棧','軍營'][i]+name(k)+'明細">'+Industry.stock(x,k)+'</button>').join('')}</div><details><summary>庫外與鎖單</summary>固定售單已扣 ${held} 件 · 商隊載貨 ${road} 件 · 待卸 ${wait} 件。三庫現貨不重扣上述數量，實際可用量仍受口糧與用途限制。<button onclick="UI.exchangeItem('${k}')">公開貨單</button><button onclick="UI.compareItem('${k}')">查產地與供需</button><button onclick="UI.obtain('${k}')">來源與調撥</button><button onclick="UI.set('flowItem','${k}');UI.page('stock','ledger')">查收支</button></details><small>${Data.cats[Data.items[k].cat]} · 基價 ${Data.items[k].basePrice} 文　${h.map((x,i)=>Industry.stock(x,k)?['村','商','軍'][i]+' '+Industry.qualityText(x,k):'').filter(Boolean).join(' ／ ')}</small></div>`
      }).join(''));
    return meta([['銀錢',v.gold+' 文'],['口糧',days(v)+' 日'],['可用庫位',free(v)]])+
      (sub?sub==='goods'?granary+(v.econ?comparison():'')+'<details><summary>村庫清冊與騰出庫位</summary>'+inventory+'</details>':sub==='ledger'?book+ledger+flowView()+'<button onclick="UI.desk(&quot;ledger&quot;)">商隊帳簿</button>':'':pair(inventory,granary+book));
  }
  function view(g,v,tab) {
    return (v.admin&&globalThis.Desk?Desk.panel(g,v,tab):'')+(v.econ&&['stock','build','farm'].includes(tab)?'<div class="ec-tabs"><button class="ghost" onclick="UI.desk(\'banks\')">庫房調撥</button><button class="ghost" onclick="UI.desk(\'quality\')">生產品質與名產</button></div>':'')+wrap(({farm:farmView,policy:policyView,stock:stockView,build:buildView}[tab]||farmView)(g,v));
  }
  globalThis.Village={staffingPreview,staffHold,init,act,tick,view,avail,idle,food,eat,capacity,free,add,bonus,busy,housing,need,days,foodKeys,effective,unavailable,policyChange,
    selectedNeeds,local,nextYield,fuelNeed,gatherRate,shopRate,cropMult,harvest,husbandry,breedCost,recipe,remodelPrice,slaughter,crops,feeds,buildings,T,buildPrice,projects,completeBuilding,completeStudy};
})();


