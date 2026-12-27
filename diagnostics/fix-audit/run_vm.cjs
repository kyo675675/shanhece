const fs=require('fs'),vm=require('vm'),assert=require('assert/strict'),path=require('path');
const base=process.argv[2]||path.resolve(__dirname,'../..'),html=fs.readFileSync(base+'/core-check-runner.html','utf8');
const registry=new Map(); let doc;
class El {
 constructor(tag='div'){this.tagName=tag.toUpperCase();this.children=[];this.style={setProperty(){}};this.dataset={};this.value='';this.checked=false;this.hidden=false;this.classList={contains:()=>false,add(){},remove(){},toggle(){}};}
 set id(v){this._id=v;registry.set(v,this)}get id(){return this._id}
 setAttribute(k,v){this[k]=v}getAttribute(k){return this[k]}
 append(...els){this.children.push(...els)}appendChild(el){this.append(el);return el}replaceChildren(...els){for(const e of this.children)if(e.id)registry.delete(e.id);this.children=[];this.append(...els)}
 add(el){this.append(el)}set innerHTML(x){this._html=x;this.children=[];}get innerHTML(){return this._html||''}
 querySelector(){return null}querySelectorAll(){return []}addEventListener(){}removeEventListener(){}remove(){if(this.id)registry.delete(this.id)}contains(){return false}click(){}focus(){}
 get selectedIndex(){return Number(this.value)||0}getContext(){return null}
}
doc={getElementById(id){if(!registry.has(id)){const e=new El();e.id=id;}return registry.get(id)},createElement(t){return new El(t)},querySelector(){return new El()},querySelectorAll(){return []},addEventListener(){},body:new El('body'),documentElement:new El('html')};
const c=vm.createContext({console,document:doc,Math:Object.create(Math),Date,performance,URLSearchParams,location:{search:''},addEventListener(){},setTimeout,clearTimeout,requestAnimationFrame(){},localStorage:{getItem(){return null},setItem(){}},navigator:{},confirm:()=>true,alert(){},Option:class {constructor(t,v){this.textContent=t;this.value=v}},Image:class{},window:null,parent:{postMessage(){}}});c.window=c;
const run=s=>vm.runInContext(s,c,{timeout:120000});
for(const m of html.matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){if(m[1]==='diagnostics/runner.js')break;run(m[1]?fs.readFileSync(base+'/'+m[1],'utf8'):m[2]);}
run(`globalThis.QA_TRACE=[];let qaModalCalls=[];renderHubContent=()=>{};renderHubTabs=()=>{};drawVillageCanvas=()=>{};updateAllUI=()=>{if(!GameState||m02Ticking||m02Silent)return;initialMUpdates();ensurePopulation();};openModal=(...a)=>qaModalCalls.push({name:'openModal',text:String(a[0])});closeModal=()=>{};queueModal=(key,fn)=>qaModalCalls.push({name:'queueModal',key});showToast=(t)=>qaModalCalls.push({name:'showToast',text:String(t)});setGameSpeed=()=>{};
function seed(n){Math.random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;}}
`);
(async()=>{
 if(process.argv[3]==='battle'){console.log(JSON.stringify(run(fs.readFileSync(path.join(__dirname,'battle-balance.js'),'utf8'))));return} if(process.argv[3]==='opening'){console.log(JSON.stringify(run(fs.readFileSync(path.join(__dirname,'opening_test.js'),'utf8'))));return} if(process.argv[3]==='sim'){const r=run(fs.readFileSync(path.join(__dirname,'sim_test.js'),'utf8')); console.log(JSON.stringify(r));return}
 const results=[];
 const extra=fs.existsSync(path.join(__dirname,'fix_test.js'))?fs.readFileSync(path.join(__dirname,'fix_test.js'),'utf8'):'[]';
 const items=run(extra);
 for(let i=0;i<items.length;i++){const item=items[i];let result;try{result=run('FIX_CASES['+i+'].fn()');results.push({name:item.name,ok:true,result:JSON.parse(JSON.stringify(result??null))});}catch(e){results.push({name:item.name,ok:false,error:e.stack});}console.log(JSON.stringify(results.at(-1)));}
 if(process.argv[3]==='extra')return;
 for(let i=0;i<run('QA_CASES.length');i++){
  let name=run('QA_CASES['+i+'].title');if(name.startsWith('正式渲染器載入')){results.push({name,ok:false,status:'BLOCKED',error:'需要真實 Chrome Canvas 和圖像載入；此 Node 驗證器不偽造結果'});console.log(JSON.stringify(results.at(-1)));continue}try{const result=await run('QA_CASES['+i+'].fn()');results.push({name,ok:true,status:result?.qaStatus||'PASS'});}catch(e){results.push({name,ok:false,error:e.message});}console.log(JSON.stringify(results.at(-1)));
 }
 for(let i=0;i<run('QA_LEGACY.length');i++){let name=run('QA_LEGACY['+i+'].title');try{const r=run('new Function(QA_LEGACY['+i+'].setup+"\\nreturn eval("+JSON.stringify(QA_LEGACY['+i+'].body)+");")()');results.push({name,ok:r===true});}catch(e){results.push({name,ok:false,error:e.message})}console.log(JSON.stringify(results.at(-1)));}
 // non-SIM extended cases
 for(let i=0;i<run('QA_EXT.filter(x=>x.mode==="BAT").length');i++){let name=run('QA_EXT['+i+'].title');try{const r=await run('QA_EXT['+i+'].fn()');results.push({name,ok:true,status:r?.qaStatus||'PASS',detail:r?.reason});}catch(e){results.push({name,ok:false,error:e.message})}console.log(JSON.stringify(results.at(-1)));}
 fs.writeFileSync(path.join(__dirname,'vm-results.json'),JSON.stringify(results,null,2));console.log('TOTAL',results.length, 'PASS',results.filter(x=>x.ok).length, 'FAIL',results.filter(x=>!x.ok).length)
})().then(()=>process.exit(0)).catch(e=>{console.error(e);process.exit(1)})
