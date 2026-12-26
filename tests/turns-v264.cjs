const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const node=new Proxy(function(){return node},{get(t,k){return k==='contains'?()=>false:k==='value'?'0':k==='getContext'?()=>node:node},set(){return true}});
const c=vm.createContext({console,addEventListener(){},document:node,window:null,Image:class{},setTimeout(){},clearTimeout(){},localStorage:node});c.window=c;
const run=s=>vm.runInContext(s,c);
for(const m of fs.readFileSync('index.html','utf8').matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){if(m[1]?.startsWith('ui/'))break;run(m[1]?fs.readFileSync(m[1],'utf8'):m[2]);}
run(`
let popups=[],blocked=false;
updateAllUI=()=>{};showToast=()=>{};
queueModal=(key,fn)=>popups.push([key,fn]);
openModal=()=>{blocked=true};closeModal=()=>{blocked=false};
function start(n=2,seconds=0){
 GameState=createInitialState();initialMUpdates();ensureTroopTierCounts();batConfigure(n,seconds);popups=[];blocked=false;
}
function unit(i,op,kind='garrison'){
 const p={partyId:'M'+i,partyName:'隊'+i,id:'B01',operatorSeat:op,ownerSeat:1,transport:{porters:2,capacity:getCaravanCapacity(2,0,0),horses:0,cattle:0},supplies:{rice:50},tiers:JSON.parse(JSON.stringify(GameState.troopTierCounts)),squadCounts:{},state:kind==='ready'?'ready':'stationed',position:kind==='ready'?'村落':'B01',mission:{kind,target:'B01',started:1,duration:1},returnDays:3,stationed:kind!=='ready'};
 roster().push(p);return p;
}
`);
function check(name,body){try{assert.equal(run(body),true);console.log('PASS',name)}catch(e){process.exitCode=1;console.log('FAIL',name,e.message.slice(0,80))}}
check('delegated orders',`start();{const p=unit(1,2);flagLostSite('B01');popups.shift()[1]();siteChoice('M1',false);p.returning===true&&!blocked}`);
check('offline order does not block',`start();batPresence(2,false);unit(1,2);flagLostSite('B01');popups.forEach(q=>q[1]());!blocked`);
check('offline order and harvest',`start();batPresence(2,false);unit(1,2).state='decision';GameState.pendingHarvestQueue=[{}];advanceOneDay();popups[0]?.[0]==='harvest'&&GameState.day===1`);
check('relief permission',`start();{const q=unit(2,2,'ready');q.squadCounts.archer=1;q.tiers.archer[1]=1;const p=unit(1,1);flagLostSite('B01');siteChoice('M1',true);q.state==='ready'&&p.state==='decision'}`);
check('two queued commanders',`start();{const a=unit(1,2),b=unit(2,1);flagLostSite('B01');popups.shift()[1]();siteChoice('M1',false);popups.shift()[1]();siteChoice('M2',false);a.returning&&b.returning&&!blocked&&batWorld().actor===1}`);
check('own relief allowed',`start();{const q=unit(2,1,'ready');q.squadCounts.archer=1;q.tiers.archer[1]=1;const p=unit(1,1);flagLostSite('B01');siteChoice('M1',true);q.mission.kind==='retake'&&p.returning}`);
check('offline retreat and advance',`start();batPresence(2,false);{const p=unit(1,2);flagLostSite('B01');advanceOneDay();GameState.day===2&&p.returning&&p.arrival===4}`);
for(let n=1;n<=5;n++)check('synchronous '+n,`start(${n});{let ok=true;for(let i=1;i<=${n};i++){ok=ok&&batWorld().actor===i&&GameState.day===1;advanceOneDay()}ok&&GameState.day===2&&batWorld().actor===1}`);
check('save mid-turn',`start(3);advanceOneDay();GameState=migrateSaveState(JSON.parse(JSON.stringify(GameState)));advanceOneDay();{const ok=batWorld().actor===3&&GameState.day===1;advanceOneDay();ok&&GameState.day===2}`);
check('offline reconnect',`start(3);batPresence(2,false);batPresence(2,true);advanceOneDay();batWorld().actor===2&&GameState.day===1`);
check('no solo clock',`start(1,10);batWorld().opened-=11000;batComplete(true);GameState.day===1`);
check('deadline and repeat',`start(5,10);advanceOneDay();batComplete(true);{const ok=GameState.day===1;batWorld().opened-=11000;batComplete(true);batComplete(true);ok&&GameState.day===2}`);
check('harvest blocks timeout',`start(3,10);GameState.pendingHarvestQueue=[{}];batWorld().opened-=11000;batComplete(true);GameState.day===1&&popups[0][0]==='harvest'`);
check('terminal state',`start();nationState().fallen=true;advanceOneDay();GameState.day===1&&batWorld().actor===1`);
