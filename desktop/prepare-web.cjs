const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(__dirname,'web');fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});
for(const folder of ['workshop','vendor','warehouse'])fs.cpSync(path.join(root,folder),path.join(out,folder),{recursive:true});
for(const name of ['workshop.html','workshop.css','fastgo-logo.png','warehouse.html'])if(fs.existsSync(path.join(root,name)))fs.copyFileSync(path.join(root,name),path.join(out,name));
function modify(name,fn){const file=path.join(out,name);fs.writeFileSync(file,fn(fs.readFileSync(file,'utf8')));}
modify('workshop/core.js',s=>{
 s=s.replace("try{session=JSON.parse(localStorage.getItem(STORE)||'null');if(!session&&localStorage.getItem('fastgo_token'))session={access_token:localStorage.getItem('fastgo_token')};}catch{}","try{session=await window.fastgoDesktop.getSession();}catch{}");
 s=s.replace('async function request(path,body,token){','async function request(path,body,token){const response=await window.fastgoDesktop.request(path,body);if(response?.__desktopError)throw Object.assign(new Error(response.message),{status:response.status});return response;}\nasync function browserRequestUnused(path,body,token){');
 s=s.replace('localStorage.setItem(STORE,JSON.stringify(session));','return window.fastgoDesktop.saveSession(session);');
 s=s.replace("reads.clear();saveSession(await request('/auth/v1/token?grant_type=password'", "reads.clear();await saveSession(await request('/auth/v1/token?grant_type=password'");
 s=s.replace('export function clearSession(){','export function clearSession(){window.fastgoDesktop.clearSession();');
 s=s.replace(/if\(session\?\.expires_at\s*&&\s*session\.expires_at\*1000<Date\.now\(\)\+45000\)await refresh\(\);/g,'');
 // The main process owns token rotation. Keep the saved account available offline during reauthentication.
 s=s.replace("if(e.status===401&&!retried&&await refresh())return apiRequest(action,params,true);if(e.status===401){clearSession();", "if(e.status===401){");
 s=s.replace(/if\(e.status===401&&!retried&&await refresh\(\)\)return (?:avitoApi|printApi|backupApi)\(action,params,true\);/g,'');
 return s;
});
// An offline intake is rendered before its server client snapshot arrives.
// Fetch that snapshot before opening the client editor; never guess CAS values.
modify('workshop/service-editor.js',s=>{
 const entry='export function editServiceRepair(ctx,r,group,saved,{index,blocked=()=>false}={}){';
 const marker=' const request_id=crypto.randomUUID(),f=';
 if(!s.includes(entry)||!s.includes(marker))throw Error('Native service editor transform no longer matches');
 return s.replace(entry,entry.replace('export function','export async function')).replace(marker,` if(group==='client'&&!r.client_details){
  try{
   const state=await window.fastgoDesktop.state();
   if(state.pending||state.conflicts){ctx.toast('Сначала дождитесь синхронизации приёмки или устраните конфликт');return;}
   const fresh=await api('get',{kind:'repair',id:r.id},{fresh:true});
   if(!fresh.record?.client_details){ctx.toast('Данные клиента ещё не синхронизированы. Подключитесь к сети и повторите');return;}
   if(blocked()){ctx.toast('Сначала сохраните изменения в текущем экране');return;}
   r=fresh.record;
  }catch(e){ctx.toast(e.message||'Не удалось загрузить актуальные данные клиента');return;}
 }
`+marker);
});
modify('workshop/orders.js',s=>s.replace("if(!saved&&!fs.some(f=>imageTypes.includes(videoType(f))))", "if(false&&!saved&&!fs.some(f=>imageTypes.includes(videoType(f))))").replace('Добавьте минимум одну фотографию техники. Видео не заменяет фотографию.','На ноутбуке фото и видео необязательны.').replace('Нужна минимум одна фотография техники. Видео можно добавить дополнительно.','На ноутбуке фото и видео необязательны.').replace('Фото и видео техники *</label>','Фото и видео техники · необязательно</label>').replace('Фото и видео техники</h2>','Фото и видео техники · необязательно</h2>'));
modify('workshop/print-client.js',s=>s.replace('export async function enqueueIntake(kind,id,actor){','export async function enqueueIntake(kind,id,actor){return window.fastgoDesktop.printIntake({kind,id});}\nasync function webEnqueueUnused(kind,id,actor){').replace('export async function flushIntakePrints(actor){','export async function flushIntakePrints(actor){return;}\nasync function webFlushUnused(actor){').replace('export async function sendManualPrint(kind,id){','export async function sendManualPrint(kind,id){await window.fastgoDesktop.printManual({kind,id});return true;}\nasync function webPrintUnused(kind,id){').replace('export async function renderPrintSettings(ctx,token){','export async function renderPrintSettings(ctx,token){ctx.mount(ctx.head("Настройки печати")+"<section class=\\"panel\\"><p>Выберите принтер и приём заданий с телефона в настройках Windows-приложения.</p><button class=\\"btn\\" id=\\"desktop-print-settings\\">Настройки приложения</button></section>",token);document.getElementById("desktop-print-settings").onclick=()=>window.dispatchEvent(new Event("fastgo-desktop-settings"));return;}\nasync function webSettingsUnused(ctx,token){'));
modify('workshop/documents.js',s=>s.replace("const url=new URL('workshop.html',location.href);","const url=new URL('https://ivankirillov414-art.github.io/fastgo-control/workshop.html');"));
// The newer customer QR requires a server-issued token. Native sessions live in
// encrypted Windows storage, and an offline intake must still print immediately.
if(fs.existsSync(path.join(out,'workshop/customer-link.js')))modify('workshop/customer-link.js',s=>s.replace("let session;try{session=JSON.parse(localStorage.getItem('fastgo_workshop_session')||'null');}catch{}", "let session;if(window.fastgoDesktop){if(!(await window.fastgoDesktop.state()).online)throw new Error('Клиентский QR доступен после подключения');session=await window.fastgoDesktop.getSession();}else{try{session=JSON.parse(localStorage.getItem('fastgo_workshop_session')||'null');}catch{}}").replace('AbortSignal.timeout(30000)','AbortSignal.timeout(3500)').replace("new URL('repair-status.html',location.href)","new URL('https://ivankirillov414-art.github.io/fastgo-control/repair-status.html')"));
if(fs.existsSync(path.join(out,'workshop/repair-print.js')))modify('workshop/repair-print.js',s=>s.replace("new URL('workshop.html',location.href)","new URL('https://ivankirillov414-art.github.io/fastgo-control/workshop.html')"));
modify('workshop.html',s=>s.replace('</head>','<script type="module" src="desktop-ui.js"></script></head>'));
for(const name of ['desktop-ui.js','update-progress.js','document-host.html','document-host.js'])fs.copyFileSync(path.join(__dirname,'renderer',name),path.join(out,name));
console.log('Prepared bundled offline FastGo interface');

modify('warehouse.html',s=>s.replace(/<script defer src="warehouse\/app-compat\.js[^"]*"><\/script>/,'<script type="module" src="warehouse/app.js"></script>'));
modify('warehouse/client.js',s=>s.replace("let session;try{session=JSON.parse(localStorage.getItem(SESSION_KEY)||'null');}catch{}","let session=await window.fastgoDesktop.getSession();").replace('async function request(path,body,auth){', 'async function request(path,body,auth){const r=await window.fastgoDesktop.request(path,body);if(r?.__desktopError)throw Object.assign(Error(r.message),{status:r.status});return r;}\nasync function browserRequestUnused(path,body,auth){').replace('localStorage.setItem(SESSION_KEY,JSON.stringify(session));','return window.fastgoDesktop.saveSession(session);').replace('export async function logout(){','export async function logout(){await window.fastgoDesktop.clearSession();').replace('if(session.expires_at*1000<Date.now()+60000)', 'if(false)'));
modify('warehouse/app.js',s=>s.replace("device=load(terminal?'terminal':'station');","try{device=await window.fastgoDesktop.warehouseStation()||load('station');if(device)await window.fastgoDesktop.saveWarehouseStation(device);}catch(e){return connectionError(e);}").replace("save('station',device);save('station-registration',null);await start();","save('station',device);await window.fastgoDesktop.saveWarehouseStation(device);save('station-registration',null);await start();"));
const native=path.join(__dirname,'warehouse-native');fs.mkdirSync(native,{recursive:true});
for(const name of ['backup-replica.cjs','backup-files.cjs','backup-scheduler.cjs'])fs.copyFileSync(path.join(__dirname,'backup-v75',name),path.join(native,name));
for(const name of ['background.cjs','window-controls.cjs','avito-toast.cjs','avito-toast-preload.cjs','barcode-print.cjs','printer-profiles.cjs','receipt-label-journal.cjs','scanner-diagnostics.cjs','label-printer-setup.cjs','label-printer-setup.ps1','pc365-setup.cjs','pc365-setup.ps1','pc365-media.cjs','pc365-media.ps1','pc365-raster.cjs','terminal-update.cjs','auto-terminal.cjs','terminal-provision.cjs','terminal-preload.cjs','terminal.html','terminal-ui.js','warehouse-bridge.cjs','usb-scanner.cjs','usb-bridge.cjs','usb-preload.cjs','usb-control.html','usb-control.js','usb-phone.html','usb-phone.js'])fs.copyFileSync(path.join(__dirname,'../warehouse-desktop',name),path.join(native,name));

fs.cpSync(path.join(root,'warehouse-desktop/p2-driver'),path.join(native,'p2-driver'),{recursive:true});

// The source web updater imports a CJS module for esbuild; native ESM needs its browser export.
modify('warehouse/web-update.js',s=>s.replace("../warehouse-desktop/update-clock.cjs","./update-clock.js"));
fs.writeFileSync(path.join(out,'warehouse/update-clock.js'),fs.readFileSync(path.join(root,'warehouse-desktop/update-clock.cjs'),'utf8').replace('module.exports={createDailyCheck};','export {createDailyCheck};'));

fs.cpSync(path.join(root,'warehouse-desktop/pc365-driver'),path.join(native,'pc365-driver'),{recursive:true});

// Windows service document editor; retain the signed phone bundle unchanged.
for(const name of ['repair-act.js','print-document.js'])fs.copyFileSync(path.join(__dirname,'renderer',name),path.join(out,'workshop',name));
modify('workshop/repair-print.js',s=>s.slice(0,s.indexOf('export async function renderCompletionRepair('))+fs.readFileSync(path.join(__dirname,'renderer/completion-renderer.js'),'utf8'));
modify('workshop/pending.js',s=>s.replace('new Set([',"new Set(['repair_act_save',"));
modify('workshop/app.js',s=>s.replace("import {renderDocument} from './documents.js';","import {renderDocument} from './documents.js';\nimport {renderRepairActEditor} from './repair-act.js';").replace("page==='order'||page==='new'||page==='document'?","page==='order'||page==='new'||page==='document'||page==='repair-act'?").replace("else if(page==='document')await renderDocument(ctx,p,token);","else if(page==='document')await renderDocument(ctx,p,token);else if(page==='repair-act')await renderRepairActEditor(ctx,p,token);"));
modify('workshop/repair-steps.js',s=>s.replace('const documentLink=(type,text)=>`<a class="btn secondary" href="${ctx.href(\'document\',{kind:\'repair\',id:r.id,type})}">${text}</a>`;', 'const documentLink=(type,text)=>`<a class="btn secondary" href="${ctx.href(\'document\',{kind:\'repair\',id:r.id,type})}">${text}</a>${type===\'completion\'?`<a class="btn secondary" href="${ctx.href(\'repair-act\',{id:r.id})}">Редактировать акт</a>`:\'\'}`;'));
require('../warehouse-desktop/payment-editor-web.cjs')(out);

// Desktop-only recovery; the hosted workshop has its own release channel.
modify('workshop/app.js',s=>s.replace("$('retry').onclick=()=>{invalidateReads();render();};","$('retry').onclick=async event=>{\n   event.currentTarget.disabled=true;\n   if(page==='repairs'&&window.fastgoDesktop?.reconcileRepairs){\n    try{await window.fastgoDesktop.reconcileRepairs();}catch(error){toast(error.message);}\n   }\n   if(token===epoch){invalidateReads();render();}\n  };"));

// Only the Windows bundle uses this release of the repair gallery.
modify('workshop/repair-steps.js', source => {
 const start = source.indexOf(' async function loadPhotos()');
 const end = source.indexOf(' async function commit(', start);
 const original = source.slice(start, end).replace(/\r\n/g, '\n');
 const hash = require('node:crypto').createHash('sha256').update(original).digest('hex');
 if (hash !== '67850f85ee5121b8ce661bf1148a5b881d5e06ba2d50a15aaa3a8ae6b7491167') throw Error('Review the upstream repair gallery before bundling');
 return source.slice(0, start) + fs.readFileSync(path.join(__dirname, 'renderer/repair-gallery.txt'), 'utf8') + source.slice(end);
});
