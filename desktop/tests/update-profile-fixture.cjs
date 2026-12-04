// Installer acceptance only. Never open an existing profile for fixture creation.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {Store}=require('../store.cjs');
const actor='synthetic-release-profile';
function inspect(store){
 const backup=path.join(dir,'backups','FastGo-profile-fixture.sqlite');
 const digest=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
 return {backup:digest(backup),backupMetadata:digest(backup+'.json'),records:store.db.prepare('SELECT * FROM records WHERE actor=? ORDER BY id').all(actor),
  outbox:store.db.prepare('SELECT * FROM outbox WHERE actor=? ORDER BY seq').all(actor),
  printer:store.setting('printer'),remotePrint:store.setting('remote_print'),station:store.setting('station_id')};
}
const [mode,dir,proof]=process.argv.slice(2),file=path.join(dir,'FastGo.sqlite');
if(mode==='seed'){
 assert(!fs.existsSync(file)&&!fs.existsSync(path.join(dir,'credentials.bin')),'Only an empty synthetic profile is supported');
 const s=new Store(file);
 try{
  for(let i=0;i<113;i++)s.remember(actor,'repair',{kind:'repair',id:String(i),revision:1,model:'Fixture '+i,client_phone:'+1555010'+String(i).padStart(4,'0')});
  for(let i=0;i<6;i++)s.localWrite(actor,'update',{id:String(i),kind:'repair',request_id:'fixture-request-'+i,revision:1,diagnostics_notes:'Fixture'});
  s.mark(s.pending(actor)[0].seq,'conflict',{error:'Fixture prior conflict'});
  s.setting('printer','Fixture printer');s.setting('remote_print',true);s.setting('station_id','fixture-station');
  assert.deepEqual(s.stats(actor),{records:113,pending:5,conflicts:1});
  s.backup('profile-fixture');
  fs.writeFileSync(proof,JSON.stringify(inspect(s)),{flag:'wx'});
 }finally{s.close();}
}else if(mode==='verify'){
 assert(fs.existsSync(file));const s=new Store(file);
 try{assert.deepEqual(JSON.parse(JSON.stringify(inspect(s))),JSON.parse(fs.readFileSync(proof,'utf8')));}finally{s.close();}
}else throw Error('Expected seed or verify');
