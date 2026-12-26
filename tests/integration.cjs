const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const node=new Proxy(function(){return node},{get(t,k){return k==='contains'?()=>false:k==='value'?'0':k==='getContext'?()=>node:node},set(){return true}});
const c=vm.createContext({console,addEventListener(){},document:node,window:null,Image:class{},setTimeout(){},clearTimeout(){},localStorage:node});c.window=c;
const run=s=>vm.runInContext(s,c);
for(const m of fs.readFileSync('index.html','utf8').matchAll(/<script(?: src="([^"]+)")?>([\s\S]*?)<\/script>/g)){if(m[1]?.startsWith('ui/'))break;run(m[1]?fs.readFileSync(m[1],'utf8'):m[2]);}
run('GameState=createInitialState();updateAllUI=()=>{};queueModal=()=>{};');
console.log(run('[GAME_VERSION,GameState.day,GameState.batSeed,GameState.walls]'));
run(fs.readFileSync('tests/cases.js','utf8'));
