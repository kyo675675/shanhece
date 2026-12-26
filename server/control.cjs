const fs=require('node:fs');
const path=require('node:path');
const runtime=path.join(__dirname,'runtime');
try{
 if(process.argv[2]==='stop'){
  const active=JSON.parse(fs.readFileSync(path.join(runtime,'active.json'),'utf8'));
  fs.writeFileSync(path.join(runtime,'stop.json'),JSON.stringify({instanceId:active.instanceId}));
  console.log('Stop requested. Wait for the host window to close.');
 }else if(process.argv[2]==='backup'){
  const source=path.join(__dirname,'data','worlds'),accountFile=path.join(__dirname,'data','accounts.sqlite');
  if(!fs.existsSync(accountFile)){console.log('No server accounts or lobby database yet.');return}
  const base=path.join(__dirname,'backups');fs.mkdirSync(base,{recursive:true});
  const dest=path.join(base,'server-'+new Date().toISOString().replace(/[:.]/g,'-'));fs.mkdirSync(dest);
  const {DatabaseSync}=require('node:sqlite'),db=new DatabaseSync(accountFile);
  try{db.exec('PRAGMA busy_timeout=3000');db.prepare('VACUUM INTO ?').run(path.join(dest,'accounts.sqlite'));}finally{db.close()}
  if(fs.existsSync(source))fs.cpSync(source,path.join(dest,'worlds'),{recursive:true,errorOnExist:true,force:false});
  console.log('Account and lobby database backed up to '+dest);
 }else throw Error('Use stop or backup.');
}catch(e){console.error(e.message);process.exitCode=1}
