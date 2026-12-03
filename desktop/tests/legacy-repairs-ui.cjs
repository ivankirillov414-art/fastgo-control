const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const {Store}=require('../store.cjs');
const {_electron}=require(path.join(process.env.FASTGO_PLAYWRIGHT,'node_modules','playwright'));
module.exports=async function legacyRepairsUI(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'fastgo-legacy-repairs-'));
 const dbPath=path.join(dir,'FastGo.sqlite'),actor=randomUUID(),id=randomUUID();
 const store=new Store(dbPath);
 const member={profile_id:actor,role:'owner',name:'Fixture'};
 store.cache(actor,'me',member);
 store.cache(actor,'request_access',{active:true});
 store.localWrite(actor,'create',{request_id:id,kind:'repair',first_name:'Тест',last_name:'Тест',brand:'Fixture',model:'Fixture',phone:'+70000000000'});
 const [op]=store.pending(actor);
 store.saveSent(op.seq,op.params);
 store.mark(op.seq,'failed',{error:JSON.stringify({message:'Войдите в FastGo снова'})});
 store.close();
 const wrapper=path.join(dir,'fixture.cjs');
 fs.writeFileSync(wrapper,`const {app,net,safeStorage}=require('electron');
 const fs=require('node:fs'),path=require('node:path');
 app.setPath('userData',${JSON.stringify(dir)});
 const local=net.fetch.bind(net);
 global.fixtureActions=[];
 net.isOnline=()=>true;
 net.fetch=async(url,options)=>{
  if(String(url).startsWith('file:'))return local(url,options);
  const {action,params}=JSON.parse(options?.body||'{}');
  global.fixtureActions.push(action);
  const ok=data=>Response.json({data});
  if(action==='request_access')return ok({active:true});
  if(action==='me')return ok(${JSON.stringify(member)});
  if(action==='catalog')return ok({services:[],parts:[],staff:[],categories:[]});
  if(action==='operation_status'&&params.request_id===${JSON.stringify(id)})return ok({status:'committed',action:'create',result:{id:params.request_id}});
  if(action==='list'&&global.fixtureActions.includes('operation_status'))return ok({items:[],count:0});
  return Response.json({error:'Fixture read rejected'},{status:400});
 };
 app.whenReady().then(()=>fs.writeFileSync(path.join(app.getPath('userData'),'credentials.bin'),safeStorage.encryptString(JSON.stringify({access_token:'fixture',user_id:${JSON.stringify(actor)},expires_at:4102444800}))));
 require(${JSON.stringify(require.resolve('../main.cjs'))});`);
 const app=await _electron.launch({executablePath:require('electron'),args:[wrapper],timeout:45000});
 try{
  const page=await app.firstWindow();
  await page.locator('#desktop-state-text').waitFor({state:'attached'});
  await page.evaluate(()=>location.hash='#repairs');
  await page.getByRole('button',{name:'Попробовать снова',exact:true}).click();
  await page.locator('#filters').waitFor();
  assert.equal((await page.evaluate(()=>window.fastgoDesktop.state())).conflicts,0);
  const actions=await app.evaluate(()=>global.fixtureActions);
  assert.equal(actions.filter(x=>x==='operation_status').length,1);
  assert.ok(!actions.includes('create'));
 }finally{await app.close();}
 const verified=new Store(dbPath);
 try{assert.equal(verified.db.prepare('SELECT status FROM outbox WHERE request_id=?').get(id).status,'done');}finally{verified.close();}
 console.log('PASS: Repairs retry reconciles the original receipt without replay');
};
