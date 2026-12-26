const fs=require('node:fs');
const path=require('node:path');
const {randomBytes}=require('node:crypto');
const {createInterface}=require('node:readline/promises');
const file=path.join(__dirname,'config.local.json');
(async()=>{
 if(fs.existsSync(file)){console.log('Configuration already exists: '+file+'\nEdit it in Notepad if needed.');return;}
 const rl=createInterface({input:process.stdin,output:process.stdout});
 try{
  const github=(await rl.question('GitHub Pages URL (Enter to use only the local host page): ')).trim();
  const allowedOrigins=[];
  if(github){
   const u=new URL(github);
   if(u.protocol!=='https:'||u.username||u.password)throw Error('Use the HTTPS GitHub Pages URL.');
   allowedOrigins.push(u.origin);
  }
  // Existing LAN bind support remains available in private configuration; no setup prompt.
  const lan=false;
  const config={host:lan?'0.0.0.0':'127.0.0.1',port:8080,maxPlayers:5,allowedOrigins,allowRegistration:true,roomPassword:randomBytes(9).toString('base64url')};
  fs.writeFileSync(file,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
  console.log('\nConfiguration saved. Host administration key (only for the host): '+config.roomPassword+'\nKeep config.local.json private. Start the host with Start_Server.bat.');
 }finally{rl.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
