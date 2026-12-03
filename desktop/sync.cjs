const {stable}=require('./store.cjs');
const transient=e=>!e.status||e.status>=500||[402,408,429].includes(e.status);
function conflictFields(op,remote){if(!['update','contact'].includes(op.action))return [];const fields=Object.keys(op.patch).filter(k=>!['approve','approval_note'].includes(k)&&stable(op.base?.[k])!==stable(remote[k])&&stable(op.patch[k])!==stable(remote[k]));if(op.params?.step_flow===true)for(const k of ['master_comment','waiting_part','waiting_due'])if(Object.hasOwn(op.params,k)&&String(op.base?.step_state?.[k]??'')!==String(remote.step_state?.[k]??'')&&String(op.params[k]??'')!==String(remote.step_state?.[k]??''))fields.push('step_state.'+k);return fields;}
class Synchronizer{
 constructor(store,remote,changed=()=>{}){this.store=store;this.remote=remote;this.changed=changed;this.busy=false;this.online=false;this.lastError='';}
 async reconcileLegacyCreates(actor){
  if(!actor)return;
  // Only create has an immutable target equal to the original request ID.
  // A negative lookup cannot distinguish an unsent request from a missing receipt.
  const legacyError=JSON.stringify({message:'Войдите в FastGo снова'});
  const rows=this.store.db.prepare("SELECT seq,request_id,sent FROM outbox WHERE actor=? AND action='create' AND status='failed' AND error=? AND record_id=request_id AND sent=params ORDER BY seq").all(actor,legacyError);
  for(const row of rows){
   const payload=JSON.parse(row.sent);
   if(payload?.request_id!==row.request_id||payload.desktop_id!==row.request_id)continue;
   const receipt=await this.remote('operation_status',{request_id:row.request_id},actor);
   if(receipt?.status!=='committed'||receipt.action!=='create'||receipt.result?.id!==row.request_id)continue;
   // A concurrent resolution wins. Preserve the payload and all unrelated rows.
   const change=this.store.db.prepare("UPDATE outbox SET status='done',error=NULL WHERE seq=? AND actor=? AND action='create' AND request_id=? AND record_id=request_id AND status='failed' AND error=? AND sent=? AND params=sent").run(row.seq,actor,row.request_id,legacyError,row.sent);
   if(change.changes)this.changed({dataChanged:true});
  }
 }
 async run(actor){if(this.busy||!actor)return;this.busy=true;try{
  for(const op of this.store.pending(actor)){
   if(['conflict','failed'].includes(op.status)||this.store.pending(actor).some(x=>x.seq<op.seq&&x.record_id===op.record_id))continue;
   try{
    let payload=op.sent;
    if(!payload){
     if(op.action==='create')payload=op.params;
     else{
      const {record:remote}=await this.remote('get',{kind:op.kind,id:op.record_id},actor);this.online=true;
      const fields=conflictFields(op,remote);if(fields.length){this.store.mark(op.seq,'conflict',{error:JSON.stringify({message:'Одни поля изменены на телефоне и ноутбуке',fields,remote})});this.changed({dataChanged:true});continue;}
      payload=['update','contact'].includes(op.action)?{...op.patch,...(op.params.step_flow===true?Object.fromEntries(['step_flow','flow_action','master_comment','waiting_part','waiting_due','payment_qr'].filter(k=>Object.hasOwn(op.params,k)).map(k=>[k,op.params[k]])):{}),kind:op.kind,id:op.record_id,revision:remote.revision,request_id:op.request_id}:{...op.params,revision:remote.revision};
      this.store.remember(actor,op.kind,remote);
     }
     this.store.saveSent(op.seq,payload);
    }
    const response=await this.remote(op.action,payload,actor);this.online=true;
    if(op.action==='create'&&response.id!==op.record_id)throw Object.assign(Error('Сервер не сохранил постоянный идентификатор офлайн-карточки'),{status:409});
    this.store.transaction(()=>{this.store.mark(op.seq,'done');if(op.action==='upload'){const oldPath=JSON.parse(this.store.db.prepare('SELECT patch FROM outbox WHERE seq=?').get(op.seq).patch).paths[0];this.store.replacePath(actor,oldPath,response.path);}});
   }catch(e){if(e.status===401||transient(e)){this.online=false;this.lastError=e.message;break;}this.store.mark(op.seq,e.status===409?'conflict':'failed',{error:JSON.stringify({message:e.message})});this.changed({dataChanged:true});continue;}
   try{
    const data=await this.remote('get',{kind:op.kind,id:op.record_id},actor);this.store.remember(actor,op.kind,data.record);this.store.cacheResponse(actor,'get',{kind:op.kind,id:op.record_id},data);if(op.patch.parts){const c=await this.remote('catalog',{},actor);this.store.cacheResponse(actor,'catalog',{},c);}this.lastError='';
   }catch(e){
    this.lastError=e.message;
    if(e.status===401||transient(e)){this.online=false;this.changed({dataChanged:true});break;}
   }
   this.changed({dataChanged:true});
  }
 }finally{this.busy=false;}}
 warm(actor,options={}){if(this.warming)return this.warming;this.warming=this.pull(actor,options).finally(()=>{this.warming=null;});return this.warming;}
 async pull(actor,{force=false}={}){
  const previous=this.store.cache(actor,'sync_checkpoint'),day=new Date().toISOString().slice(0,10);
  let status;
  try{status=await this.remote('sync_status',{},actor);}catch(e){if(e.status!==400)throw e;}
  const incremental=status?.protocol===1&&status.incremental===true;
  // Older servers remain usable, without repeatedly downloading their entire database.
  if(!incremental&&!force&&previous?.legacyAt>Date.now()-120000)return;
  const full=!incremental||!previous?.incremental||previous.epoch!==status.epoch||previous.access!==status.access||Number(previous.version)>Number(status.version);
  let manifest={reset:full,records:[],catalog:previous?.catalog!==status?.catalog,overview:previous?.day!==day};
  if(!full&&previous.version!==status.version){
   const delta=await this.remote('sync_changes',{since:previous.version,until:status.version,epoch:status.epoch},actor);
   if(delta.version!==status.version||(!delta.reset&&!Array.isArray(delta.records)))throw Error('Неполный список изменений базы');
   manifest={...delta,catalog:manifest.catalog||delta.catalog,overview:manifest.overview||delta.overview};
  }
  const staged=[],snapshots=new Map(),candidates=new Map();
  const read=async(action,params={})=>{const data=await this.remote(action,params,actor);staged.push({action,params,data});return data;};
  const cards=async targets=>{for(let i=0;i<targets.length;i+=4)await Promise.all(targets.slice(i,i+4).map(p=>read('get',p)));};
  if(manifest.reset){
   for(const kind of ['repair','storage'])candidates.set(kind,new Set(this.store.db.prepare('SELECT id FROM records WHERE actor=? AND kind=? AND clouded=1').all(actor,kind).map(r=>r.id)));
   await read('request_access');const me=await read('me');await read('catalog');
   if(['developer','owner'].includes(me.role))await read('legal');
   await read('overview');
   for(const kind of ['repair','storage']){
    const ids=[];let offset=0;
    while(true){const page=await read('list',{kind,status:'all',limit:100,offset});
     if(!Array.isArray(page.items)||!Number.isFinite(Number(page.count??page.total)))throw Error('Неполный список карточек');
     await cards(page.items.map(r=>({kind,id:r.id})));ids.push(...page.items.map(r=>r.id));offset+=page.items.length;
     if(offset>=Number(page.count??page.total))break;
     if(!page.items.length)throw Error('Загрузка карточек прервалась');
    }
    snapshots.set(kind,ids);
   }
   if(incremental){
    const ending=await this.remote('sync_status',{},actor);
    if(!ending.incremental||['version','epoch','access','catalog'].some(k=>ending[k]!==status[k])){
     // Offset pages are not a transaction: concurrent inserts/deletions may shift
     // unchanged rows between pages. Retry a full snapshot without accepting gaps.
     this.online=true;this.changed({dataChanged:false});return;
    }
   }
  }else{
   const targets=new Map(manifest.records.map(r=>[r.kind+':'+r.id,r]));
   // Refresh an old storage link as well when a repair was detached or relinked.
   const repairIds=new Set(manifest.records.filter(r=>r.kind==='repair').map(r=>r.id));
   if(repairIds.size)for(const storage of this.store.all(actor,'storage'))if((this.store.cache(actor,'get:'+stable({kind:'storage',id:storage.id}))?.linked||[]).some(r=>repairIds.has(r.id)))targets.set('storage:'+storage.id,{kind:'storage',id:storage.id});
   await cards([...targets.values()]);
   if(manifest.catalog)await read('catalog');
   if(manifest.overview)await read('overview');
  }
  let dataChanged=false;
  // Commit the cursor only after every read succeeded; retry safely after a dropped connection.
  // The cursor is captured BEFORE reads, so simultaneous phone edits cannot be skipped.
  this.store.transaction(()=>{
   for(const {action,params,data} of staged){if(this.store.cacheResponse(actor,action,params,data))dataChanged=true;if(action==='get'&&data.legal)this.store.cache(actor,'legal',data.legal);}
   for(const [kind,ids] of snapshots)if(this.store.pruneSnapshot(actor,kind,ids,candidates.get(kind)))dataChanged=true;
   this.store.cache(actor,'sync_checkpoint',incremental?{...status,day}:{legacyAt:Date.now(),day});
  });
  this.online=true;this.lastError='';if(dataChanged)this.store.backup();this.changed({dataChanged});
 }
}
module.exports={Synchronizer,conflictFields,transient};
