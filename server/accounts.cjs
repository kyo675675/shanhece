'use strict';
const {DatabaseSync}=require('node:sqlite');
const {randomBytes,randomUUID,scrypt,timingSafeEqual}=require('node:crypto');
const {promisify}=require('node:util');
const derive=promisify(scrypt);
const coded=c=>Object.assign(new Error(c),{code:c});
function openAccounts(file){
 const db=new DatabaseSync(file);
 db.exec('PRAGMA busy_timeout=3000; CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, login TEXT UNIQUE NOT NULL, name TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL); CREATE TABLE IF NOT EXISTS lobby (id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL); CREATE TABLE IF NOT EXISTS world_history (id TEXT PRIMARY KEY, body TEXT NOT NULL)');
 const get=db.prepare('SELECT * FROM accounts WHERE login=?');
 const add=db.prepare('INSERT INTO accounts(id,login,name,salt,hash) VALUES (?,?,?,?,?)');
 const attempts=new Map();let windowStart=0,globalCount=0,pending=0;
 function rate(login){
  const now=Date.now();
  if(now-windowStart>=60000){windowStart=now;globalCount=0;attempts.clear()}
  const n=(attempts.get(login)||0)+1;
  if(++globalCount>40||n>8||pending>=5)throw coded('AUTH_RATE');
  attempts.set(login,n);
 }
 async function login(raw,password,registration){
  if(typeof raw!=='string'||raw.length>64||typeof password!=='string'||password.length<8||password.length>128)throw coded('INVALID_ACCOUNT');
  const name=raw.trim().normalize('NFKC'),key=name.toLowerCase();
  if(!/^[\p{L}\p{N}_-]{2,32}$/u.test(name))throw coded('INVALID_ACCOUNT');
  rate(key);pending++;
  try{
   let row=get.get(key);
   if(!row&&!registration)throw coded('REGISTRATION_CLOSED');
   const salt=row?Buffer.from(row.salt,'hex'):randomBytes(16);
   const hash=await derive(password,salt,64);
   if(!row){
    row=get.get(key);
    if(row){
     const existing=await derive(password,Buffer.from(row.salt,'hex'),64);
     if(!timingSafeEqual(existing,Buffer.from(row.hash,'hex')))throw coded('AUTH_FAILED');
    }else{
     row={id:randomUUID(),login:key,name,salt:salt.toString('hex'),hash:hash.toString('hex')};
     add.run(row.id,row.login,row.name,row.salt,row.hash);
    }
   }else if(!timingSafeEqual(hash,Buffer.from(row.hash,'hex')))throw coded('AUTH_FAILED');
   return {id:row.id,name:row.name};
  }finally{pending--}
 }
 return {login,loadLobby(){const r=db.prepare('SELECT body FROM lobby WHERE id=1').get();return r?JSON.parse(r.body):null},
 archiveAndSave(old,next){db.exec('BEGIN');try{db.prepare('INSERT OR REPLACE INTO world_history(id,body) VALUES(?,?)').run(old.worldId,JSON.stringify(old));db.prepare('INSERT INTO lobby(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(next));db.exec('COMMIT')}catch(e){db.exec('ROLLBACK');throw e}},
 saveLobby(v){db.prepare('INSERT INTO lobby(id,body) VALUES(1,?) ON CONFLICT(id) DO UPDATE SET body=excluded.body').run(JSON.stringify(v))},close(){db.close()}};
}
module.exports={openAccounts,coded};
