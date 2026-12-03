import {editServiceCustomer,serviceManager} from './service-editor.js';
import {renderStaffTasks} from './staff-tasks.js';
import {submitControl} from './form-submit.js';
import {startStaffNotices,stopStaffNotices} from './staff-notices.js';
import {layoutRepairCard} from './repair-card.js';
import {installViewportLayout} from './viewport-layout.js';
import {startNotifications} from './notifications.js';
import {avitoApi} from './core.js';
import {uploadsPending} from './upload-ui.js';
import {renderPrioritiesHome,usePrioritiesHome} from './home-priorities.js';
import {enhanceHome,renderHistory,renderOwnerAnalytics,renderAppDiagnostics,operationsStyle,isOwner} from './operations.js';
import {renderPrintSettings,flushIntakePrints} from './print-client.js';
import {installSuggestions} from './autocomplete.js';
import {renderEquipment} from './equipment.js';
import {renderReceipt} from './stock-receipt.js';
import {renderCash} from './cash.js';
import {mountPreorders,preorderAccess} from '../warehouse/preorders.js';
import {icon} from './icons.js';
import {canSell,canEditCatalog,api,invalidateReads,esc,money,date,today,fio,number,roles,statuses,badge,opts,sessionAvailable,signIn,signUp,acceptSignupConfirmation,signOut,sendPasswordRecovery,finishPasswordRecovery,recoveryApi,setRecoveryPassword,csvDownload} from './core.js';
import {renderIntake,renderDetail} from './orders.js';
import {renderDocument} from './documents.js';
import {renderQa} from './qa.js';
installViewportLayout();
installSuggestions();
const $=id=>document.getElementById(id),app=$('app');let me=null,epoch=0,cache=null,dirty=false,loadingTimer=null;
window.fastgoHasUnsavedChanges=()=>dirty||uploadsPending();
const nav=[['tasks','Задачи','✓'],['home','Главная','◈'],['repairs','Ремонты','⚒'],['storage','Хранение','▣'],['clients','Клиенты','♙'],['history','История техники','♙'],['owner-analytics','Аналитика владельца','₽'],['app-diagnostics','Настройки приложения','⚙'],['stock','Склад','▤'],['preorders','Предзаказы','▤'],['equipment','Техника','▤'],['cash','Кассы и продажи','₽'],['finance','Оплаты','₽'],['catalog','Прайс работ','≡'],['staff','Сотрудники','♧'],['qa','Проверка','✓'],['printing','Печать на ноутбуке','▤'],['account','Аккаунт','●'],['settings','Реквизиты','⚙']];
const admin=()=>['developer','owner','admin'].includes(me?.role),manager=()=>['developer','owner','admin','receiver','manager','mechanic'].includes(me?.role),privileged=()=>['developer','owner'].includes(me?.role);
let currentPage='home';
function visibleNav(){return nav.filter(([n])=>me?.role!=='mechanic'||!['stock','finance','cash'].includes(n)).filter(([n])=>n!=='preorders'||preorderAccess(me)).filter(([n])=>!['owner-analytics','app-diagnostics'].includes(n)||isOwner(me)).filter(([n])=>n!=='printing'||admin()).filter(([n])=>n!=='cash'||canSell(me)).filter(([n])=>me?.role!=='seller'||['tasks','cash','stock','preorders','equipment','account'].includes(n)).filter(([n])=>manager()||['tasks','home','repairs','stock','preorders','catalog','account'].includes(n)).filter(([n])=>admin()||n!=='staff').filter(([n])=>privileged()||!['settings','qa'].includes(n));}
function route(){let [page,qs]=(location.hash.slice(1)||'home').split('?');return{page,p:Object.fromEntries(new URLSearchParams(qs||''))};}
function href(page,p={}){const q=new URLSearchParams(Object.entries(p).filter(([,v])=>v!==undefined&&v!==null&&v!==''));return '#'+page+(q.size?'?'+q:'');}
function go(page,p={}){const hash=href(page,p);if(location.hash===hash)render();else location.hash=hash;}
function toast(s){$('toast').textContent=s;$('toast').classList.add('show');setTimeout(()=>$('toast').classList.remove('show'),3500);}
function mount(html,token=epoch){startStaffNotices(me);if(canSell(me))startNotifications({actor:me.profile_id||me.id,call:avitoApi,station:async()=>window.fastgoDesktop?await window.fastgoDesktop.warehouseStation():JSON.parse(localStorage.getItem('fgwarehouse:'+(me.profile_id||me.id)+':station')||'null')});closeCompactPanel?.();if(token!==epoch)return false;clearTimeout(loadingTimer);const vn=visibleNav(),mobile=['home','repairs','tasks','stock'].map(id=>vn.find(([key])=>key===id)).filter(Boolean);app.innerHTML=`<div class="shell"><aside class="sidebar"><a class="brand" href="#home">Fast<span>Go</span><small>СЕРВИС ЭЛЕКТРОТРАНСПОРТА</small></a><nav class="nav" aria-label="Главное меню">${vn.map(([id,name,mark])=>`<a href="#${id}" class="${currentPage===id?'active':''}"><span class="nav-mark" aria-hidden="true">${icon(id)}</span>${name}</a>`).join('')}</nav><div class="sidebar-note"><span>СЕРВИС С ХАРАКТЕРОМ</span><p>Движение должно<br>продолжаться.</p></div><div class="profile"><b>${esc(me.name||me.email)}</b><div class="muted">${esc(roles[me.role]||'')}</div><button class="btn secondary small" data-app-update>Обновить</button><button class="btn ghost small" data-logout>Выйти</button></div></aside><div class="content"><main class="workspace" id="workspace">${html}</main></div></div><nav class="mobile-nav" aria-label="Разделы" style="--nav-count:${mobile.length+1}">${mobile.map(([id,name,mark])=>`<a href="#${id}" class="${currentPage===id?'active':''}"><span aria-hidden="true">${icon(id)}</span>${name}</a>`).join('')}<button id="more-nav"><span aria-hidden="true">${icon('more')}</span>Ещё</button></nav>`;
 document.querySelectorAll('[data-app-update]').forEach(b=>b.onclick=()=>{if(window.fastgoRequestAppUpdate){void window.fastgoRequestAppUpdate();return;}if(window.fastgoDesktop?.updateNow){void window.fastgoDesktop.updateNow().catch(e=>toast(e.message));return;}if(dirty||uploadsPending()||document.querySelector('dialog[open]')){toast('Сохраните изменения и закройте открытое окно перед обновлением');return;}if(window.fastgoInstalledApp?.platform==='ios'){toast('Обновление установленного приложения выполняется через канал установки iPhone');return;}location.reload();});
 document.querySelectorAll('[data-logout]').forEach(b=>b.onclick=logout);$('more-nav').onclick=()=>modal('Разделы',`<nav class="nav" style="margin-top:0">${(document.querySelector('.repair-workspace')?vn:vn.filter(([id])=>!mobile.some(([m])=>m===id))).map(([id,n,mark])=>`<a href="#${id}" data-close><span>${icon(id)}</span>${n}</a>`).join('')}</nav><p class="muted">${esc(me.name||me.email)}${roles[me.role]?` · ${esc(roles[me.role])}`:''}</p><button type="button" class="btn ghost" id="logout-mobile">Выйти</button>`,null,()=>{$('logout-mobile').onclick=logout;document.querySelectorAll('[data-close]').forEach(a=>a.onclick=()=> $('dialog').close());});compactPanels();return true;
}

let closeCompactPanel=null;
function compactPanels(){
 closeCompactPanel?.();closeCompactPanel=null;
 if(layoutRepairCard({role:me?.role}))return;
 if(['home','new','cash','repairs','storage','stock','preorders','clients'].includes(route().page))return;
 if(!document.getElementById('compact-panel-style')){
 const style=document.createElement('style');style.id='compact-panel-style';style.textContent=`
.workspace .panel.compact-panel{padding:0!important;margin-bottom:12px}
.compact-panel-trigger{display:flex;align-items:center;justify-content:space-between;gap:16px;width:100%;padding:20px;text-align:left;background:transparent;color:inherit;border:0;font:inherit;font-weight:650;font-size:18px;border-radius:12px}
.compact-panel-trigger span:last-child{font-size:28px;color:#008cff}
.compact-panel-body[hidden]{display:none!important}
.compact-panel-backdrop{position:fixed;inset:0;z-index:109;background:#000b;touch-action:none}
.compact-panel-body.is-open{position:fixed;inset:5vh max(16px,calc((100vw - 680px)/2)) auto;max-height:85dvh;overflow:auto;overscroll-behavior:contain;z-index:110;padding:22px;background:#172133;border:1px solid #455564;border-radius:16px;box-shadow:0 18px 60px #0008}
.compact-panel-close{display:block;margin:0 0 18px auto;min-height:44px;padding:8px 16px;background:#0c1522;color:#f1f5f9;border:1px solid #455564;border-radius:8px;font:inherit}
.compact-panel-body .panelhead{flex-wrap:wrap}
body:has(.compact-panel-body.is-open){overflow:hidden}
.workspace:has(.compact-panel) .pagehead h1{font-size:clamp(26px,5vw,38px)}
@media(max-width:600px){.compact-panel-trigger{padding:18px;font-size:17px}.compact-panel-body.is-open{inset:16px 12px auto;max-height:calc(100dvh - 32px);padding:18px}.workspace:has(.compact-panel) .form-layout{display:block}.workspace:has(.compact-panel) .side-sticky{position:static}}
`;document.head.append(style);}
 const details=document.getElementById('repair-details-panel');
 if(details){
  const titles=new Set(['Фото и видео техники','Расчёт с клиентом','Подписанные документы','История заказа']);
  document.querySelectorAll('#workspace .panel').forEach(panel=>{
   if(panel===details||panel.closest('#repair-details-panel'))return;
   const heading=panel.querySelector('h2');
   if(heading&&titles.has(heading.textContent.trim())){
    panel.classList.add('repair-details-section');
    panel.style.marginTop='16px';
    details.append(panel);
   }
  });
 }
 document.querySelectorAll('#workspace .panel').forEach(panel=>{
 if(panel.classList.contains('repair-details-section'))return;
 const heading=panel.querySelector('h2');if(!heading||heading.closest('.panel')!==panel)return;
 if(panel.closest('form')&&panel.closest('form').id!=='order-form')return;
 const title=heading.textContent.trim();if(!title)return;
 const body=document.createElement('div');body.className='compact-panel-body';body.hidden=true;
 while(panel.firstChild)body.append(panel.firstChild);
 const trigger=document.createElement('button');trigger.type='button';trigger.className='compact-panel-trigger';trigger.setAttribute('aria-expanded','false');trigger.innerHTML='<span>'+esc(title)+'</span><span aria-hidden="true">›</span>';
 const close=document.createElement('button');close.type='button';close.className='compact-panel-close';close.textContent='Закрыть';body.prepend(close);
 let backdrop=null;
 const outside=e=>{if(!body.hidden&&!$('dialog').open&&!body.contains(e.target)){e.preventDefault();e.stopImmediatePropagation();dismiss();}};
 const dismiss=()=>{backdrop?.remove();backdrop=null;document.removeEventListener('click',outside,true);body.hidden=true;body.classList.remove('is-open');body.removeAttribute('role');body.removeAttribute('aria-modal');trigger.setAttribute('aria-expanded','false');document.removeEventListener('keydown',keys);if(closeCompactPanel===dismiss)closeCompactPanel=null;trigger.focus();};
 const keys=e=>{if(e.key==='Escape'&&!$('dialog').open){e.preventDefault();dismiss();}if(e.key==='Tab'&&!$('dialog').open){const elements=[...body.querySelectorAll('button,input,select,textarea,a[href]')].filter(x=>!x.disabled&&x.getClientRects().length);const first=elements[0],last=elements.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}};
 const open=()=>{closeCompactPanel?.();backdrop=document.createElement('div');backdrop.className='compact-panel-backdrop';backdrop.setAttribute('aria-hidden','true');document.body.append(backdrop);document.addEventListener('click',outside,true);body.hidden=false;body.classList.add('is-open');body.setAttribute('role','dialog');body.setAttribute('aria-modal','true');body.setAttribute('aria-label',title);trigger.setAttribute('aria-expanded','true');closeCompactPanel=dismiss;document.addEventListener('keydown',keys);close.focus();};
 trigger.onclick=open;close.onclick=dismiss;
 body.addEventListener('invalid',()=>{if(body.hidden)open();},true);
 panel.classList.add('compact-panel');panel.append(trigger,body);
 });
}

function modal(title,html,onSubmit,onOpen){const d=$('dialog');d.onclick=e=>{if(e.target!==d||d.dataset.submitting==='true')return;const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){e.preventDefault();e.stopPropagation();d.close();}};d.innerHTML=`<form id="modal-form"><div class="dialoghead"><h2>${esc(title)}</h2><button class="btn ghost small" type="button" data-close aria-label="Закрыть">✕</button></div>${html}<div id="modal-error" role="alert"></div>${onSubmit?'<div class="dialogfoot"><button class="btn secondary" type="button" data-close>Отмена</button><button class="btn" type="submit">Сохранить</button></div>':''}</form>`;d.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>{if(d.dataset.submitting!=='true')d.close();});d.oncancel=e=>{if(d.dataset.submitting==='true')e.preventDefault();};if(!d.open)d.showModal();d.querySelector('form').onsubmit=async e=>{e.preventDefault();if(!onSubmit)return;const b=submitControl(e);b.disabled=true;d.dataset.submitting='true';try{await onSubmit(Object.fromEntries(new FormData(e.target)),e.target);d.close();}catch(e){$('modal-error').innerHTML=`<p class="error">${esc(e.message)}</p>`;}finally{b.disabled=false;delete d.dataset.submitting;}};onOpen?.();}
async function run(button,fn){if(button?.disabled)return;button&&(button.disabled=true);try{await fn();}catch(e){modal('Не удалось выполнить действие',`<p class="error">${esc(e.message)}</p>`);}finally{button&&(button.disabled=false);}}
async function catalog(force=false){return api('catalog',{}, {fresh:force});}
const empty=(text,action='')=>`<div class="empty"><strong>${esc(text)}</strong>${action}</div>`;
const head=(title,sub='',action='')=>`<div class="pagehead"><div><h1>${title}</h1>${sub?`<p class="muted">${sub}</p>`:''}</div>${action}</div>`;
const field=(name,label,value='',type='text',required=false)=>`<div class="field"><label for="f-${name}">${label}${required?' *':''}</label><input id="f-${name}" name="${name}" type="${type}" value="${esc(value)}"${required?' required':''}></div>`;
function pagination(count,offset=0,size=50){return `<div class="pagination"><span>${count?`${Number(offset)+1}–${Math.min(Number(offset)+size,count)} из ${count}`:'0 записей'}</span><div class="actions"><button class="btn ghost small" id="prev" ${Number(offset)<=0?'disabled':''}>Назад</button><button class="btn ghost small" id="next" ${Number(offset)+size>=count?'disabled':''}>Далее</button></div></div>`;}
function bindPagination(page,p,count,size=50){if($('prev'))$('prev').onclick=()=>go(page,{...p,offset:Math.max(0,Number(p.offset||0)-size)});if($('next'))$('next').onclick=()=>go(page,{...p,offset:Number(p.offset||0)+size});}
function rows(items,k){return items.map(r=>{const due=k==='repair'?r.promised_date:r.planned_return_date,late=due&&due<today()&&!['ready','issued','returned','cancelled'].includes(r.status);return `<tr ${k==='repair'?`tabindex="0" role="link" data-open-repair="${esc(href('order',{kind:k,id:r.id}))}" aria-label="Открыть ремонт ${esc(number(r,k))}"`:""}><td data-label="Заказ"><a class="order-no" href="${href('order',{kind:k,id:r.id})}">${k==='repair'?'Р':'Х'}-${number(r,k)}</a><small>${date(r.created_at)}</small></td><td data-label="Техника"><b>${esc(r.brand)} ${esc(r.model)}</b><small>${esc(r.serial_number||'Без серийного номера')}</small></td><td data-label="Клиент">${esc(fio(r))}<small><a href="tel:${esc(r.phone)}">${esc(r.phone)}</a></small></td><td data-label="Статус">${badge(r.status,k)}<small>${esc(k==='repair'?'':r.storage_location||'Место не указано')}</small></td><td data-label="${k==='repair'?'Готовность':'До выдачи'}" class="${late?'late':''}">${date(due)}${late?'<small class="late">Срок прошёл</small>':''}</td><td data-label="Стоимость"><span class="amount">${money(k==='repair'?r.total_amount:r.storage_amount)}</span><small class="${Number((k==='repair'?r.total_amount:r.storage_amount)||0)-Number(r.paid_amount)>0?'debt':''}">${Number((k==='repair'?r.total_amount:r.storage_amount)||0)-Number(r.paid_amount)>0?'Осталось '+money(Number((k==='repair'?r.total_amount:r.storage_amount)||0)-Number(r.paid_amount)):'Оплачено'}</small></td>${k==='repair'?'':`<td><a class="btn ghost small" href="${href('order',{kind:k,id:r.id})}">Открыть</a></td>`}</tr>`;}).join('');}
function table(items,k){return items.length?`<div class="panel flush"><table class="records"><thead><tr><th>Заказ</th><th>Техника</th><th>Клиент</th><th>Статус / ${k==='repair'?'мастер':'место'}</th><th>${k==='repair'?'Готовность':'Выдача'}</th><th>Стоимость</th><th></th></tr></thead><tbody>${rows(items,k)}</tbody></table></div>`:empty('Приёмок пока нет',manager()?`<a class="btn" href="${href('new',{kind:k})}">+ Новая приёмка</a>`:'');}
function login(error='',register=false,email=''){
 window.fastgoNotifications?.stop();me=null;clearTimeout(loadingTimer);
 app.innerHTML=`<main class="login-shell"><section class="login-intro"><small>FASTGO / КОМАНДА СЕРВИСА</small><h2>Сервис<br>с характером<span>.</span></h2><p>Ремонт электротранспорта, зимнее хранение и склад в одном рабочем пространстве.</p></section><form class="login-card" id="login"><div class="brand">Fast<span>Go</span><small>СЕРВИС ЭЛЕКТРОТРАНСПОРТА</small></div><h1>${register?'Регистрация сотрудника':'Вход для сотрудников'}</h1>${register?field('name','Имя и фамилия','','text',true):''}${field('email','Электронная почта',email,'email',true)}<div class="field"><label for="password">Пароль${register?' (от 12 символов)':''}</label><div class="password-wrap"><input id="password" name="password" type="password" autocomplete="${register?'new-password':'current-password'}" ${register?'minlength="12"':''} required><button type="button" id="show-password">Показать</button></div></div>${register?field('confirm','Повторите пароль','','password',true):''}<div id="login-error" role="alert">${error?`<p class="error">${esc(error)}</p>`:''}</div><button class="btn" type="submit">${register?'Зарегистрироваться':'Войти'}</button><button class="btn secondary" type="button" id="auth-switch">${register?'Уже есть аккаунт — войти':'Создать аккаунт'}</button>${register?'':'<button class="btn ghost" type="button" id="forgot-password">Забыли пароль?</button>'}<footer>${register?'Если потребуется подтверждение почты, откройте ссылку из письма. Руководитель назначит вам роль и откроет доступ к заказам.':'Используйте почту и пароль своей учётной записи FastGo.'}</footer></form></main>`;
 $('f-email').autocomplete='username';$('f-email').autocapitalize='none';$('f-email').spellcheck=false;
 if(register){$('f-name').autocomplete='name';$('f-confirm').autocomplete='new-password';}
 $('auth-switch').onclick=()=>login('',!register,$('f-email').value);
 if($('forgot-password'))$('forgot-password').onclick=()=>renderRecoveryRequest($('f-email').value.trim());
 $('show-password').onclick=()=>{const p=$('password');p.type=p.type==='password'?'text':'password';if(register)$('f-confirm').type=p.type;$('show-password').textContent=p.type==='password'?'Показать':'Скрыть';};
 $('login').onsubmit=async e=>{
  e.preventDefault();const b=submitControl(e);b.disabled=true;$('auth-switch').disabled=true;$('login-error').textContent='';
  try{
   if(register){
    if($('password').value!==$('f-confirm').value)throw new Error('Пароли не совпадают');
    const result=await signUp($('f-name').value,$('f-email').value.trim(),$('password').value);
    if(result.confirmationRequired){login('',false,result.email);$('login-error').innerHTML='<p role="status">Письмо для подтверждения почты отправлено. Откройте ссылку из письма, чтобы завершить регистрацию.</p>';return;}
   }else await signIn($('f-email').value.trim(),$('password').value);
   await enterWorkshop();
  }catch(e){if($('login-error'))$('login-error').innerHTML=`<p class="error">${esc(e.message)}</p>`;}
  finally{b.disabled=false;if($('auth-switch'))$('auth-switch').disabled=false;}
 };
}
function renderRecoveryRequest(email='',sent=false){
 me=null;clearTimeout(loadingTimer);
 let busy=false,nextSend=sent?Date.now()+60000:0;
 const draw=()=>{
 app.innerHTML=`<main class="login-shell"><section class="login-card"><div class="brand">Fast<span>Go</span></div><h1>Восстановление доступа</h1><form id="recovery-request">${field('recovery_email','Электронная почта',email,'email',true)}${sent?'<p>Если эта почта зарегистрирована, письмо со ссылкой отправлено. Откройте ссылку из последнего письма, чтобы задать новый пароль. Вводить код здесь не нужно.</p>':'<p>Укажите почту своей учётной записи FastGo. Мы отправим ссылку для смены пароля.</p>'}<div id="recovery-request-error" role="alert"></div><button class="btn" type="submit">${sent?'Отправить ссылку ещё раз':'Отправить письмо'}</button>${sent?'<button class="btn ghost" type="button" id="recovery-change-email">Изменить почту</button>':''}<button class="btn ghost" type="button" id="recovery-back">Вернуться ко входу</button></form></section></main>`;
 const form=$('recovery-request'),input=$('f-recovery_email');input.autocomplete='username';input.autocapitalize='none';input.spellcheck=false;input.readOnly=sent;
 const error=message=>{if(form.isConnected)$('recovery-request-error').textContent=message;};
 const send=async()=>{
  if(Date.now()<nextSend){error('Повторная отправка через '+Math.ceil((nextSend-Date.now())/1000)+' сек.');return;}
  email=input.value.trim();await sendPasswordRecovery(email);sent=true;nextSend=Date.now()+60000;draw();
 };
 const perform=async fn=>{if(busy)return;busy=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);error('');try{await fn();}catch(e){if(e.status===429)nextSend=Date.now()+60000;error(e.message);}finally{busy=false;if(form.isConnected)form.querySelectorAll('button').forEach(b=>b.disabled=false);}};
 form.onsubmit=e=>{e.preventDefault();void perform(send);};
 if($('recovery-resend'))$('recovery-resend').onclick=()=>perform(send);
 if($('recovery-change-email'))$('recovery-change-email').onclick=()=>renderRecoveryRequest(email);
 $('recovery-back').onclick=()=>login('',false,input.value.trim());
 };draw();
}
async function renderRecovery(accessToken){
 me=null;clearTimeout(loadingTimer);
 history.replaceState(null,'',location.pathname+location.search);
 let account;
 try{account=await recoveryApi(accessToken,'me');}catch(e){login('Подтверждение восстановления недействительно или истекло. Запросите новое письмо.');return;}
 if(['developer','owner'].includes(account.role)){
  let device='';try{device=localStorage.getItem('fastgo_owner_device_v1')||'';}catch{}
  try{const status=await recoveryApi(accessToken,'owner_device_status',{device_token:device});if(status?.registered&&(!/iPhone/i.test(navigator.userAgent)||!status.trusted)){login('Восстановление этой учётной записи доступно на её доверенном iPhone.');return;}if(status?.registered!==false&&!status?.trusted){login('Не удалось проверить доверенное устройство. Повторите восстановление.');return;}}catch(e){login(e.message);return;}
 }
 app.innerHTML=`<main class="login-shell"><section class="login-card"><div class="brand">Fast<span>Go</span></div><h1>Новый пароль</h1><p class="muted">${esc(account.email||'')}</p><form id="recovery-form">${field('recovery_username','Электронная почта',account.email||'','email',true)}${field('new_password','Новый пароль (от 12 символов)','','password',true)}${field('confirm_password','Повторите новый пароль','','password',true)}<div id="recovery-error" role="alert"></div><button class="btn" type="submit">Сохранить новый пароль</button></form></section></main>`;
 $('f-recovery_username').autocomplete='username';$('f-recovery_username').readOnly=true;
 $('f-new_password').autocomplete='new-password';$('f-confirm_password').autocomplete='new-password';
 $('f-new_password').minLength=12;$('f-confirm_password').minLength=12;
 $('recovery-form').onsubmit=async e=>{e.preventDefault();const b=submitControl(e),v=Object.fromEntries(new FormData(e.currentTarget));if(v.new_password!==v.confirm_password){$('recovery-error').innerHTML='<p class="error">Пароли не совпадают</p>';return;}b.disabled=true;try{await setRecoveryPassword(accessToken,v.new_password);await finishPasswordRecovery(accessToken);history.replaceState(null,'',location.pathname);login('Пароль изменён. Войдите с новым паролем.',false,account.email||'');}catch(err){$('recovery-error').innerHTML=`<p class="error">${esc(err.message)}</p>`;b.disabled=false;}};
}
async function enterWorkshop(){
 const access=await api('request_access',{}, {fresh:true});
 if(!access.active){pendingAccess(access);return;}
 me=await api('me');await render();
}
function pendingAccess(access={},error=''){
 me=null;clearTimeout(loadingTimer);
 const disabled=access.state==='disabled',requested=access.requested_at?date(access.requested_at):'';
 app.innerHTML=`<main class="login-shell"><section class="login-card"><div class="brand">Fast<span>Go</span></div><h1>${disabled?'Доступ отключён':'Заявка отправлена'}</h1><p>${disabled?'Руководитель отключил доступ к рабочему пространству FastGo. Обратитесь к владельцу или администратору.':'Аккаунт создан. Заявка на доступ уже находится у руководителя. Новый аккаунт создаётся для работы мастера.'}</p>${!disabled&&requested?`<p class="muted">Заявка от ${esc(requested)}</p>`:''}<p>${disabled?'После повторного включения доступа нажмите кнопку ниже.':'После одобрения заявки нажмите «Проверить доступ» — повторно регистрироваться не нужно.'}</p><div id="access-error" role="alert">${error?`<p class="error">${esc(error)}</p>`:''}</div><button class="btn" id="check-access">Проверить доступ</button><button class="btn secondary" id="access-logout">Выйти</button></section></main>`;
 $('check-access').onclick=async e=>{e.target.disabled=true;try{await enterWorkshop();}catch(err){pendingAccess(access,err.message);}};
 $('access-logout').onclick=logout;
}
async function logout(){if(dirty&&!confirm('Есть несохранённые изменения. Выйти?'))return;dirty=false;$('dialog').close();cache=null;stopStaffNotices();await signOut();epoch++;login();}
async function home(token){
 operationsStyle();
 if(usePrioritiesHome())return renderPrioritiesHome(ctx,token);
 if(!mount('<div class="home-title-row"><h2 class="home-main-title">Главное</h2><button class="ops-bell" id="home-repair-alerts" type="button" aria-label="Уведомления по ремонтам"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/></svg></button></div>'+head('Заявки и хранение', 'Ремонт. Хранение. Всё под контролем.',manager()?`<div class="home-actions"><a class="btn" href="#new?kind=repair">${icon('repairs')} Принять в ремонт</a><div id="home-sale-slot"></div></div>`:'')+`<section id="home-next-action" aria-live="polite"></section><section id="home-stats" aria-live="polite"><div class="panel muted">Загружаем сводку…</div></section><div class="panelhead"><h2>Последние активные ремонты</h2><a class="btn ghost small" href="#repairs">Все ремонты</a></div><section id="home-orders" aria-live="polite"><div class="panel muted">Загружаем ремонты…</div></section>`,token))return;
 const fill=async(id,load,view)=>{
  const host=$(id);if(!host||token!==epoch)return;
  host.innerHTML='<div class="panel muted">Загружаем данные…</div>';
  const timer=setTimeout(()=>{if(token===epoch&&host.isConnected)host.innerHTML='<div class="panel muted">База отвечает дольше обычного. Можно перейти к приёмке или в другой раздел.</div>';},12000);
  try{const data=await load();if(token===epoch&&host.isConnected)host.innerHTML=view(data);}
  catch(e){if(token!==epoch||!host.isConnected)return;host.innerHTML=`<div class="error" role="alert">${esc(e.message)}</div><button class="btn secondary" type="button">Повторить загрузку</button>`;host.querySelector('button').onclick=()=>fill(id,load,view);}
  finally{clearTimeout(timer);}
 };
 await Promise.all([enhanceHome(ctx,token),fill('home-stats',()=>api('overview'),stats=>`<div class="stats"><a class="stat accent" href="#repairs?status=active"><span>В работе</span><strong>${stats.repairs}</strong><small>${stats.overdue} с прошедшим сроком</small></a><a class="stat" href="#repairs?status=ready"><span>Готово к выдаче</span><strong>${stats.ready}</strong><small>Ремонт завершён</small></a>${manager()&&me.role!=='mechanic'?`<a class="stat" href="#storage?status=active"><span>На хранении</span><strong>${stats.storage}</strong><small>${stats.storage_due} к выдаче в ближайшую неделю</small></a><a class="stat" href="#finance"><span>Принято сегодня</span><strong>${money(stats.today_payments)}</strong><small>Всего к оплате: ${money(stats.debt)}</small></a>`:me.role==='mechanic'?'':`<a class="stat" href="#stock"><span>Мало на складе</span><strong>${stats.low_stock}</strong><small>Остаток до 2 штук</small></a>`}</div>`),fill('home-orders',()=>api('list',{kind:'repair',status:'active',limit:6}),list=>table(list.items,'repair'))]);
}
function repairSearchText(value){
 const map={а:'a',б:'b',в:'v',г:'g',д:'d',е:'e',ё:'e',ж:'zh',з:'z',и:'i',й:'i',к:'k',л:'l',м:'m',н:'n',о:'o',п:'p',р:'r',с:'s',т:'t',у:'u',ф:'f',х:'h',ц:'ts',ч:'ch',ш:'sh',щ:'sh',ъ:'',ы:'y',ь:'',э:'e',ю:'yu',я:'ya'};
 return String(value||'').toLowerCase().replace(/[а-яё]/g,c=>map[c]).replace(/kugoo|kuga|kugo/g,'kugo').replace(/max/g,'maks').replace(/speed/g,'spid').replace(/[^a-z0-9]+/g,' ').trim();
}
function repairSearchMatch(r,q){
 const text=repairSearchText([r.brand,r.model,r.first_name,r.last_name,r.middle_name,r.phone,r.serial_number,r.repair_number,r.storage_number].join(' '));
 return repairSearchText(q).split(' ').filter(Boolean).every(word=>text.includes(word));
}
async function repairSearchRows(params){
 let items=[],offset=0,result;
 do{result=await api('list',{...params,search:'',offset,limit:100});items.push(...result.items);offset+=result.items.length;if(!result.items.length)break;}while(offset<result.count);
 return items;
}
async function listPage(k,p,token){const page=k==='repair'?'repairs':'storage';const searchParams={...p,kind:k,status:p.status||'active',limit:50,offset:Number(p.offset)||0};const allSearch=p.search?await repairSearchRows(searchParams):null;const filtered=allSearch?.filter(r=>repairSearchMatch(r,p.search));const list=filtered?{count:filtered.length,items:filtered.slice(searchParams.offset,searchParams.offset+50)}:await api('list',searchParams);if(!mount(head(k==='repair'?'Ремонты':'Зимнее хранение',`${list.count} ${k==='repair'?'заказов':'приёмок'}`,manager()?`<a class="btn" href="${href('new',{kind:k})}">+ Новая приёмка</a>`:'')+`<form class="toolbar" id="filters"><div class="repair-search-wrap"><input name="search" type="search" autocomplete="off" aria-label="Поиск приёмок" placeholder="Имя, телефон или техника" value="${esc(p.search||'')}"><div class="repair-search-preview" hidden></div></div><select name="status" aria-label="Статус">${opts({active:'Только активные',all:'Все статусы',...statuses[k]},p.status||'active')}</select><button class="btn secondary">Найти</button>${k==='repair'?'':'<button type="button" class="btn ghost" id="export">Выгрузить в Excel</button>'}</form><div class="board-controls"><span class="muted">Показано ${list.items.length} из ${list.count}</span></div>${table(list.items,k)}${pagination(list.count,p.offset)}${k==='repair'&&manager()?'<a class="back" href="#legacy">Заказы прежнего сервиса</a>':''}`,token))return;
 const searchInput=$('filters').querySelector('[name=search]'),preview=$('filters').querySelector('.repair-search-preview');
 let searchRows=allSearch?Promise.resolve(allSearch):null,searchTimer,searchGeneration=0;
 searchInput.addEventListener('input',()=>{clearTimeout(searchTimer);const q=searchInput.value.trim(),generation=++searchGeneration;preview.hidden=true;if(q.length<2)return;
 searchTimer=setTimeout(async()=>{try{searchRows||=repairSearchRows(searchParams);const items=await searchRows;if(generation!==searchGeneration||!preview.isConnected)return;const found=items.filter(r=>repairSearchMatch(r,q)).slice(0,6);preview.innerHTML=found.length?found.map(r=>'<a href="'+href('order',{kind:k,id:r.id})+'"><strong>'+esc([r.brand,r.model].filter(Boolean).join(' '))+'</strong><small>№ '+esc(number(r,k))+' · '+esc(fio(r))+'</small></a>').join(''):'<p>Совпадений нет</p>';preview.hidden=false;}catch{searchRows=null;preview.hidden=true;}},200);
 });
 searchInput.addEventListener('keydown',e=>{if(e.key==='Escape')preview.hidden=true;});
 searchInput.addEventListener('blur',()=>setTimeout(()=>{if(!preview.contains(document.activeElement))preview.hidden=true;},180));
 $('filters').onsubmit=e=>{e.preventDefault();const data=Object.fromEntries(new FormData(e.target));if(/^[\d+ ()-]+$/.test(data.search)&&data.search.replace(/\D/g,'').length>=6)data.search=data.search.replace(/\D/g,'').replace(/^8(?=\d{10}$)/,'7');go(page,data);};bindPagination(page,p,list.count);
 if($('export'))$('export').onclick=e=>run(e.currentTarget,async()=>{let items=[],offset=0,result;do{result=await api('list',{...searchParams,offset,limit:100});items.push(...result.items);offset+=100;}while(offset<result.count);csvDownload('FastGo-'+page+'-'+today()+'.csv',['Номер','Дата','ФИО','Телефон','Техника','Статус','Стоимость','Оплачено','Долг'],items.map(r=>[number(r,k),date(r.created_at),fio(r),r.phone,r.brand+' '+r.model,statuses[k][r.status],k==='repair'?r.total_amount:r.storage_amount,r.paid_amount,Number(k==='repair'?r.total_amount:r.storage_amount)-Number(r.paid_amount)]));toast('Выгрузка CSV для Excel готова');});}
async function clients(p,token){const data=await api('customers',p);if(!mount(head('Клиенты','История ремонтов и хранения по номеру телефона')+`<form id="client-search" class="toolbar"><input name="search" aria-label="Поиск клиента" placeholder="Имя или телефон" value="${esc(p.search||'')}"><button class="btn secondary">Найти</button></form><div class="panel flush">${data.items.length?`<table class="records"><thead><tr><th>Клиент</th><th>Техника</th><th>Приёмки</th><th>К оплате</th><th></th></tr></thead><tbody>${data.items.map(c=>`<tr><td><b>${esc(c.full_name)}</b><small>${esc(c.phone)}</small></td><td data-label="Техника">${esc(c.vehicles.join(', '))}</td><td data-label="Приёмки">${c.orders}<small>Последняя: ${date(c.last_visit)}</small></td><td data-label="К оплате">${money(c.debt)}</td><td class="wide"><div class="actions">${serviceManager(me)?`<button type="button" class="btn secondary small" data-edit-client="${esc(c.id)}">Изменить</button>`:''}<a class="btn ghost small" href="${href('history',{phone:c.phone})}">История клиента</a><a class="btn ghost small" href="${href('repairs',{search:c.phone,status:'all'})}">Ремонты</a><a class="btn ghost small" href="${href('storage',{search:c.phone,status:'all'})}">Хранение</a></div></td></tr>`).join('')}</tbody></table>`:empty('Клиенты не найдены')}</div>${pagination(data.count,p.offset,100)}`,token))return;$('client-search').onsubmit=e=>{e.preventDefault();go('clients',Object.fromEntries(new FormData(e.target)));};bindPagination('clients',p,data.count,100);document.querySelectorAll('[data-edit-client]').forEach(b=>b.onclick=()=>editServiceCustomer(ctx,data.items.find(c=>c.id===b.dataset.editClient),async()=>{toast('Карточка клиента сохранена');render();}));}
async function stock(p,token){location.assign('warehouse.html?unified=1&section=inventory');}
async function legacyStock(p,token){const c=await catalog(),q=String(p.search||'').toLowerCase(),items=c.parts.filter(x=>(x.name+' '+(x.sku||'')+' '+(x.category||'')).toLowerCase().includes(q)&&(!p.low||x.quantity<=2));if(!mount(head('Склад',`${c.parts.length} позиций · остатки общей базы FastGo`,(['developer','owner','seller'].includes(me.role)?'<a class="btn" href="#stock-receive">+ Приход списком</a> ':'')+(admin()?'<button class="btn secondary" id="new-part">+ Запчасть</button>':''))+`<form class="toolbar" id="stock-search"><input name="search" aria-label="Поиск запчастей" placeholder="Название, модель или артикул" value="${esc(p.search||'')}"><select name="low" aria-label="Остатки">${opts({'':'Все остатки','yes':'Остаток до 2 шт.'},p.low||'')}</select><button class="btn secondary">Найти</button></form><div class="panel flush">${items.length?`<table class="records"><thead><tr><th>Запчасть</th><th>Категория</th><th>Остаток</th><th>Цена</th><th></th></tr></thead><tbody>${items.map(x=>`<tr><td><b>${esc(x.name)}</b><small>${esc(x.sku||'Без артикула')}</small></td><td data-label="Категория">${esc(x.category||'—')}</td><td data-label="Остаток" class="amount ${x.quantity<=2?'debt':''}">${x.quantity} шт.</td><td data-label="Цена">${money(x.retail_price)}</td><td class="wide"><div class="actions">${manager()&&me.role!=='seller'?`<button class="btn secondary small" data-stock="${x.id}">Движение</button>`:''}<button class="btn ghost small" data-history="${x.id}">История</button>${admin()?`<button class="btn ghost small" data-editpart="${x.id}">Править</button>`:''}</div></td></tr>`).join('')}</tbody></table>`:empty('Запчасти не найдены')}</div>`,token))return;
 $('stock-search').onsubmit=e=>{e.preventDefault();go('stock',Object.fromEntries(new FormData(e.target)));};if($('new-part'))$('new-part').onclick=()=>partModal();document.querySelectorAll('[data-editpart]').forEach(b=>b.onclick=()=>partModal(c.parts.find(x=>x.id===b.dataset.editpart)));document.querySelectorAll('[data-stock]').forEach(b=>b.onclick=()=>{const part=c.parts.find(x=>x.id===b.dataset.stock),request_id=crypto.randomUUID();modal(part.name,`<p class="muted">Сейчас: ${part.quantity} шт.</p><div class="field"><label for="movement_type">Операция</label><select name="movement_type" id="movement_type">${opts({receipt:'Поступление',issue:'Списание'})}</select></div>${field('quantity','Количество',1,'number',true)}${field('note','Основание / документ','','text',true)}`,async v=>{await api('stock',{...v,part_id:part.id,request_id});cache=null;toast('Движение сохранено');render();},()=>{document.querySelector('[name=quantity]').min=1;document.querySelector('[name=quantity]').step=1;});});
 document.querySelectorAll('[data-history]').forEach(b=>b.onclick=()=>run(b,async()=>{const data=await api('stock_history',{part_id:b.dataset.history});modal('История движений',data.length?data.map(x=>`<div class="event"><b>${{receipt:'Поступление',issue:'Списание',return:'Возврат',adjustment:'Корректировка'}[x.movement_type]||esc(x.movement_type)} · ${x.quantity} шт.</b><div>${esc(x.note)}</div><small>${date(x.created_at)}</small></div>`).join(''):empty('Движений пока нет'));}));
}
function partModal(x={}){modal(x.id?'Изменить запчасть':'Новая запчасть',field('name','Название',x.name,'text',true)+field('sku','Артикул',x.sku)+field('category','Категория',x.category)+field('retail_price','Розничная цена, ₽',x.retail_price||0,'number',true)+'<p class="muted">Количество меняется через поступление или списание.</p>',async v=>{await api('part_save',{...v,id:x.id});cache=null;toast('Запчасть сохранена');render();},()=>{document.querySelector('[name=retail_price]').min=0;document.querySelector('[name=retail_price]').step='.01';});}
async function finance(p,token){const data=await api('finance',p);if(!mount(head('Оплаты','Принятые суммы и возвраты')+`<form class="toolbar" id="finance-filter">${field('from','С',p.from||today().slice(0,8)+'01','date')}${field('to','По',p.to||today(),'date')}<button class="btn secondary">Показать</button><button type="button" class="btn ghost" id="finance-export">Выгрузить в Excel</button></form><div class="stats">${[['Всего',data.total],['Наличные',data.cash],['Карта',data.card],['Перевод',data.transfer]].map(([n,v],i)=>`<div class="stat ${i===0?'accent':''}"><span>${n}</span><strong>${money(v)}</strong></div>`).join('')}</div><div class="panel flush">${data.items.length?`<table class="records"><thead><tr><th>Дата</th><th>Заказ</th><th>Способ</th><th>Сумма</th><th>Комментарий</th></tr></thead><tbody>${data.items.map(x=>`<tr><td>${date(x.created_at)}</td><td><a class="order-no" href="${href('order',{kind:x.repair_id?'repair':'storage',id:x.repair_id||x.storage_id})}">${x.repair_id?'Р':'Х'}-${String(x.repair_number||x.storage_number).padStart(4,'0')}</a></td><td data-label="Способ">${{cash:'Наличные',card:'Карта',transfer:'Перевод'}[x.method]}</td><td data-label="Сумма" class="amount">${money(x.amount)}</td><td data-label="Комментарий">${esc(x.note||'—')}</td></tr>`).join('')}</tbody></table>`:empty('За этот период оплат нет')}</div>${pagination(data.count,p.offset,100)}`,token))return;$('finance-filter').onsubmit=e=>{e.preventDefault();go('finance',Object.fromEntries(new FormData(e.target)));};bindPagination('finance',p,data.count,100);$('finance-export').onclick=e=>run(e.currentTarget,async()=>{let a=[],offset=0,d;do{d=await api('finance',{...p,offset});a.push(...d.items);offset+=100;}while(offset<d.count);csvDownload('FastGo-payments-'+today()+'.csv',['Дата','Ремонт','Хранение','Способ','Сумма','Комментарий'],a.map(x=>[date(x.created_at),x.repair_number,x.storage_number,{cash:'Наличные',card:'Карта',transfer:'Перевод'}[x.method],x.amount,x.note]));});}
function serviceGroup(x){
 if(x.category&&String(x.category).trim())return String(x.category).trim();
 const t=String(x.title||'').toLowerCase();
 if(/электр|диагност|аккумулятор|провод|контроллер|фар|дисплей/.test(t))return 'Электрические работы';
 if(/шин|камер|покрыш|колес/.test(t))return 'Шиномонтаж';
 if(/тормоз|колод|диск|трос/.test(t))return 'Тормозная система';
 if(/подшип|рулев|вилк|амортиз/.test(t))return 'Механические работы';
 return 'Монтаж и обслуживание';
}
async function pricePage(token){
 const c=await catalog(),groups=Object.groupBy?Object.groupBy(c.services,serviceGroup):c.services.reduce((g,x)=>{(g[serviceGroup(x)]||=[]).push(x);return g;},{});
 if(!mount(head('Прайс работ','Стоимость запчастей добавляется в заказ отдельно')+Object.entries(groups).map(([name,items])=>`<section class="panel flush"><div class="panelhead"><h2>${esc(name)}</h2></div><table class="records"><thead><tr><th>Работа</th><th>Цена работы</th><th></th></tr></thead><tbody>${items.map(x=>`<tr><td><b>${esc(x.title)}</b>${x.pricing_note?`<small>${esc(x.pricing_note)}</small>`:''}</td><td data-label="Цена">${money(x.labor_price)}</td><td>${canEditCatalog(me)?`<button class="btn ghost small" data-price="${x.id}">Редактировать</button>`:''}</td></tr>`).join('')}</tbody></table></section>`).join(''),token))return;
 document.querySelectorAll('[data-price]').forEach(b=>b.onclick=()=>{const x=c.services.find(v=>v.id===b.dataset.price);modal('Редактировать работу',field('title','Название',x.title,'text',true)+field('category','Подраздел',serviceGroup(x),'text',true)+field('labor_price','Стоимость работы, ₽',x.labor_price,'number',true),async v=>{await api('catalog_save',{...v,id:x.id});cache=null;toast('Прайс обновлён');render();});});
}

async function staffPage(token){
 const [c,permissionRows,technicalAccess]=await Promise.all([catalog(),Promise.resolve([]),privileged()?api('technical_access_status',{}, {fresh:true}):Promise.resolve({exists:false,active:false})]),staff=[...(c.staff||[])].filter(x=>x.role!=='developer').sort((a,b)=>{
  const rank=x=>!x.active&&!x.approved_at?0:x.active?1:2;
  return rank(a)-rank(b)||String(a.name||'').localeCompare(String(b.name||''),'ru');
 }),pending=staff.filter(x=>!x.active&&!x.approved_at).length,permissionMap=Object.fromEntries(permissionRows.map(x=>[x.role,x]));
 const accessLabel=x=>!x.active&&!x.approved_at?'Новая заявка':x.active?'Активен':'Доступ отключён';
 const technicalPanel=privileged()&&technicalAccess.exists?`<section class="panel"><div class="panelhead"><div><h2>Системный доступ</h2><p class="muted">Технический аккаунт с расширенными правами: <b>${technicalAccess.active?'активен':'отключён'}</b>. В обычном списке сотрудников он не отображается.</p></div></div>${me.role==='owner'?'<button class="btn secondary" id="toggle-technical-access">'+(technicalAccess.active?'Отключить технический доступ':'Включить технический доступ')+'</button>':''}</section>`:'';
 const sub=pending?`${staff.length} сотрудников · ${pending} ждут доступа`:`${staff.length} аккаунтов мастеров`;
 const rights='';
 if(!mount(head('Сотрудники',sub,'<button class="btn" id="add-staff">+ Сотрудник</button>')+`<div class="panel flush"><table class="records"><thead><tr><th>Сотрудник</th><th>Роль</th><th>Доступ</th><th></th></tr></thead><tbody>${staff.map(x=>`<tr><td><b>${esc(x.name||'Без имени')}</b>${x.profile_id===me.profile_id?'<small>Это вы</small>':(!x.active&&!x.approved_at&&x.created_at?`<small>Заявка: ${date(x.created_at)}</small>`:'')}</td><td data-label="Роль">${esc(roles[x.role]||x.role)}</td><td data-label="Доступ"><b>${accessLabel(x)}</b></td><td>${x.profile_id!==me.profile_id?`<div class="actions">${!x.active&&!x.approved_at?`<button class="btn small" data-approve="${x.profile_id}">Одобрить как мастер</button>`:''}${me.role==='developer'&&x.active&&x.role!=='owner'&&!staff.some(s=>s.role==='owner')?`<button class="btn secondary small" data-make-owner="${x.profile_id}">Назначить владельцем</button>`:''}<button class="btn ghost small" data-staff="${x.profile_id}">${!x.active&&!x.approved_at?'Настроить':'Редактировать'}</button></div>`:''}</td></tr>`).join('')}</tbody></table></div>${technicalPanel}${rights}`,token))return;
 const form=(x={},isnew=false)=>{
  const pendingRequest=!isnew&&!x.active&&!x.approved_at;
  const activeValue=pendingRequest?'true':String(x.active);
  modal(isnew?'Новый сотрудник':pendingRequest?'Рассмотреть заявку':'Доступ сотрудника',field('name','Имя',x.name,'text',true)+(isnew?field('email','Почта','','email',true)+field('password','Начальный пароль (от 12 символов)','','password',true):'')+(!isnew?`<div class="field"><label for="staff-active">Доступ</label><select id="staff-active" name="active">${opts({true:'Активен',false:'Отключён'},activeValue)}</select></div>`:'<p class="muted">Передайте начальный пароль сотруднику лично. Письмо автоматически не отправляется.</p>'),async v=>{await api(isnew?'staff_create':'member_update',{...v,role:isnew?'mechanic':x.role,profile_id:x.profile_id,active:v.active!=='false',tags:x.tags||[]});cache=null;toast(pendingRequest?'Доступ сотруднику выдан':'Сотрудник сохранён');render();});
 };
 $('add-staff').onclick=()=>form({},true);
 document.querySelectorAll('[data-staff]').forEach(b=>b.onclick=()=>form(staff.find(x=>x.profile_id===b.dataset.staff)));
 document.querySelectorAll('[data-make-owner]').forEach(b=>b.onclick=()=>run(b,async()=>{
  const x=staff.find(s=>s.profile_id===b.dataset.makeOwner);if(!x)return;
  if(!confirm('Назначить '+(x.name||'этого сотрудника')+' владельцем FastGo?'))return;
  await api('member_update',{profile_id:x.profile_id,name:x.name||'Владелец',role:'owner',active:true,tags:x.tags||[]});
  cache=null;toast('Владелец назначен');render();
 }));
 document.querySelectorAll('[data-approve]').forEach(b=>b.onclick=()=>run(b,async()=>{
  const x=staff.find(s=>s.profile_id===b.dataset.approve);
  if(!x)return;
  await api('member_update',{profile_id:x.profile_id,name:x.name||'Сотрудник',role:'mechanic',active:true,tags:x.tags||[]});
  cache=null;toast('Доступ выдан: роль «Мастер»');render();
 }));
 if($('toggle-technical-access'))$('toggle-technical-access').onclick=e=>run(e.currentTarget,async()=>{await api('technical_access_set',{active:!technicalAccess.active});toast(technicalAccess.active?'Технический доступ отключён':'Технический доступ включён');render();});
 if($('save-role-permissions'))$('save-role-permissions').onclick=e=>run(e.currentTarget,async()=>{
  const rows=['admin','receiver','manager','mechanic'].map(role=>{
   const checked=perm=>document.querySelector(`[data-role-perm="${role}"][data-perm="${perm}"]`)?.checked===true;
   return {role,can_mark_ready:checked('can_mark_ready'),can_issue:checked('can_issue'),can_cancel:checked('can_cancel')};
  });
  await api('role_permissions_update',{roles:rows});toast('Права ролей сохранены');
 });
}
const OWNER_DEVICE_KEY='fastgo_owner_device_v1';
function ownerDeviceToken(create=false){
 let value='';try{value=localStorage.getItem(OWNER_DEVICE_KEY)||'';}catch{}
 if(!value&&create){value=crypto.randomUUID();try{localStorage.setItem(OWNER_DEVICE_KEY,value);}catch{throw new Error('Safari не дал сохранить привязку устройства');}}
 return value;
}
function passwordFields(prefix=''){
 const id=prefix?prefix+'-':'';
 return `<div class="field"><label for="${id}current-password">Текущий пароль</label><input id="${id}current-password" name="current_password" type="password" autocomplete="current-password" required></div><div class="field"><label for="${id}new-password">Новый пароль (от 12 символов)</label><input id="${id}new-password" name="new_password" type="password" minlength="12" autocomplete="new-password"></div><div class="field"><label for="${id}confirm-password">Повторите новый пароль</label><input id="${id}confirm-password" name="confirm_password" type="password" minlength="12" autocomplete="new-password"></div>`;
}
async function accountPage(token){
 let device=null;
 if(privileged()){
  let deviceToken=ownerDeviceToken(false);
  device=await api('owner_device_status',{device_token:deviceToken},{fresh:true});
  if(!device.registered&&device.can_enroll&&/iPhone/i.test(navigator.userAgent)){
   deviceToken=ownerDeviceToken(true);
   device=await api('owner_device_enroll',{device_token:deviceToken});
  }
 }
 const ownerPanel=privileged()?(device?.trusted?`<section class="panel"><h2>Безопасность аккаунта</h2><p class="muted">Доверенное устройство: ${esc(device.label||'iPhone 13')}. Пароль меняется сразу, без письма на почту.</p><form id="owner-credentials">${passwordFields('owner')}<button class="btn" type="submit">Сменить пароль</button></form></section>`:`<section class="panel"><h2>Безопасность аккаунта</h2><p class="muted">${device?.registered?'Этот браузер не является доверенным iPhone 13.':'Доверенный iPhone ещё не привязан.'}</p></section>`):'';
 const staffPanel=!privileged()?`<section class="panel"><h2>Учётная запись сотрудника</h2><p class="muted">Текущий логин: ${esc(me.email||'—')}</p><form id="staff-credentials"><div class="field"><label for="staff-email">Новый логин / email</label><input id="staff-email" name="email" type="email" value="${esc(me.email||'')}" autocomplete="username"></div>${passwordFields('staff')}<p class="muted">Можно изменить только логин, только пароль или оба сразу. Для подтверждения нужен текущий пароль.</p><button class="btn" type="submit">Сохранить логин и пароль</button></form></section>`:'';
 if(!mount(head('Аккаунт','Логин и безопасность')+`<section class="panel"><div class="info"><div><label>Сотрудник</label><p>${esc(me.name||'—')}</p></div>${me.role==='developer'?'':`<div><label>Роль</label><p>${esc(roles[me.role]||'')}</p></div>`}<div><label>Логин</label><p>${esc(me.email||'—')}</p></div></div></section>${ownerPanel}${staffPanel}`,token))return;
 const submitCredentials=async(form,owner=false)=>{
  const v=Object.fromEntries(new FormData(form));
  if(v.new_password!==v.confirm_password)throw new Error('Новые пароли не совпадают');
  if(owner&&!v.new_password)throw new Error('Введите новый пароль');
  const payload={current_password:v.current_password,new_password:v.new_password||'',device_token:owner?ownerDeviceToken(false):'',email:owner?'':String(v.email||'').trim()};
  await api('account_credentials_update',payload);
  await signOut();epoch++;login('Данные входа изменены. Войдите снова.');
 };
 if($('owner-credentials'))$('owner-credentials').onsubmit=e=>{e.preventDefault();run(submitControl(e),()=>submitCredentials(e.currentTarget,true));};
 if($('staff-credentials'))$('staff-credentials').onsubmit=e=>{e.preventDefault();run(submitControl(e),()=>submitCredentials(e.currentTarget,false));};
}
async function settings(token){const l=await api('legal');if(!mount(head('Реквизиты','Данные исполнителя для печатных документов')+`<form id="legal-form" class="panel"><div class="grid">${[['legal_name','Наименование'],['full_name','ФИО'],['inn','ИНН'],['ogrnip','ОГРНИП'],['registration_address','Адрес'],['phone','Телефон'],['email','Email'],['bank_name','Банк'],['bik','БИК'],['correspondent_account','Корреспондентский счёт'],['settlement_account','Расчётный счёт']].map(([n,label])=>field(n,label,l?.[n]||'','text',n==='legal_name')).join('')}</div><div id="legal-error" role="alert"></div><button class="btn">Сохранить реквизиты</button></form>`,token))return;$('legal-form').onsubmit=e=>{e.preventDefault();run(submitControl(e),async()=>{await api('legal_save',Object.fromEntries(new FormData(e.target)));toast('Реквизиты сохранены');});};}
async function legacy(token){const orders=await api('legacy');mount(head('Прежние сервисные заказы','Записи, созданные в сервисе до объединения приложения')+(orders.length?orders.map(x=>`<section class="panel"><h2>${esc(x.order_code)}</h2><div class="info"><div><label>Клиент</label><p>${esc(x.full_name)} · ${esc(x.phone)}</p></div><div><label>Техника</label><p>${esc(x.brand)} ${esc(x.model)}</p></div><div><label>Неисправность</label><p>${esc(x.reason)}</p></div><div><label>Состояние заказа</label><p>${esc(({awaiting_assignment:'Ожидает назначения',in_repair:'В ремонте',completed:'Завершён',closed:'Закрыт'})[x.status]||x.status)}</p></div></div><h3 style="margin-top:20px">Работы</h3>${x.items.map(i=>`<p>${esc(i.title)} · ${i.quantity} × ${money(Number(i.parts_price)+Number(i.labor_price))}</p>`).join('')}<p><b>Итого: ${money(x.final_price??x.estimated_price)}</b></p>${x.new_repair_id?`<a class="btn" href="${href('order',{kind:'repair',id:x.new_repair_id})}">Продолжен как ремонт № ${x.new_repair_number}</a>`:!['closed','cancelled'].includes(x.status)?`<button class="btn" data-import-legacy="${x.id}">Продолжить в мастерской</button>`:''}</section>`).join(''):empty('Прежних заказов нет')),token);if(token!==epoch)return;document.querySelectorAll('[data-import-legacy]').forEach(b=>b.onclick=()=>modal('Продолжить прежний заказ','<p>В новую карточку будут перенесены клиент, техника, неисправность и стоимость. Исходная запись останется доступна для просмотра. Прежний бот не синхронизирует дальнейшие изменения новой карточки.</p>',async()=>{const r=await api('import_legacy',{id:b.dataset.importLegacy});toast('Заказ перенесён');go('order',{kind:'repair',id:r.id});}));}
const ctx={get me(){return me;},get token(){return epoch;},get dirty(){return dirty;},mount,head,field,modal,run,toast,go,href,catalog,admin,manager,empty,refresh:render,setDirty:v=>dirty=v};
function publicRepairFallback(){const {page,p}=route();if(window.fastgoDesktop||page!=='order'||p.kind==='storage'||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/i.test(p.id||''))return false;const url=new URL('repair-status.html',location.href);url.hash='repair='+p.id;location.replace(url.href);return true;}
async function preorderPage(token){if(!preorderAccess(me)){mount(empty('Этот раздел недоступен вашей роли'),token);return;}if(!mount(head('Предзаказы')+'<div id="preorder-root"></div>',token))return;const view=mountPreorders({root:$('preorder-root'),call:(action,params)=>api(action,params,{fresh:true}),actor:me.profile_id||me.id,onDirty:value=>{if(token===epoch)dirty=value;}});await view.ready;}
async function render(){const token=++epoch;const {page,p}=route();currentPage=page==='order'||page==='new'||page==='document'?(p.kind==='storage'?'storage':'repairs'):page;if(!me){if(!sessionAvailable()){if(publicRepairFallback())return;login();return;}try{const access=await api('request_access',{}, {fresh:true});if(!access.active){pendingAccess();return;}me=await api('me');}catch(e){if(publicRepairFallback())return;login(e.message);return;}}
 if((me.role==='mechanic'&&['stock','stock-receive','finance','cash'].includes(page))||(page==='cash'&&!canSell(me))||(page==='stock-receive'&&!['developer','owner','seller'].includes(me.role))){mount(empty('Этот раздел недоступен вашей роли'),token);return;}
 if(page==='printing'&&!admin()){mount(empty('Станцию печати настраивает владелец или администратор'),token);return;}
 if(manager())flushIntakePrints(me.profile_id).catch(()=>{});
 if(me.role==='seller'&&!['tasks','task','cash','stock','preorders','equipment','stock-receive','account'].includes(page)){go('cash');return;}
 if(['owner-analytics','app-diagnostics'].includes(page)&&!isOwner(me)){mount(empty('Этот раздел доступен только владельцу'),token);return;}
 if(!manager()&&['storage','clients','finance','legacy','new','equipment'].includes(page)||!admin()&&page==='staff'||!privileged()&&['settings','qa'].includes(page)){mount(empty('Этот раздел недоступен вашей роли'),token);return;}
 clearTimeout(loadingTimer);loadingTimer=setTimeout(()=>{const label=page==='new'?'Приёмка':nav.find(x=>x[0]===currentPage)?.[1]||'Заказ';const action=manager()&&['repairs','storage'].includes(page)?`<a class="btn" href="#new?kind=${page==='storage'?'storage':'repair'}">+ Новая приёмка</a>`:'';mount(head(label,'',action)+'<div class="panel" role="status">Загружаем данные…</div>',token);},120);dirty=false;
 try{if(page==='tasks'||page==='task')await renderStaffTasks(ctx,p,token);else if(page==='stock-receive')await renderReceipt(ctx,token);else if(page==='cash')await renderCash(ctx,p,token);else if(page==='home')await home(token);else if(page==='repairs'||page==='storage')await listPage(page==='storage'?'storage':'repair',p,token);else if(page==='new')await renderIntake(ctx,p,token);else if(page==='order')await renderDetail(ctx,p,token);else if(page==='document')await renderDocument(ctx,p,token);else if(page==='history')await renderHistory(ctx,p,token);else if(page==='owner-analytics')await renderOwnerAnalytics(ctx,p,token);else if(page==='app-diagnostics')await renderAppDiagnostics(ctx,p,token);else if(page==='clients')await clients(p,token);else if(page==='preorders')await preorderPage(token);else if(page==='equipment')await renderEquipment(ctx,p,token);else if(page==='stock')await stock(p,token);else if(page==='finance')await finance({from:today().slice(0,8)+'01',to:today(),...p},token);else if(page==='catalog')await pricePage(token);else if(page==='staff')await staffPage(token);else if(page==='qa')await renderQa(ctx,token);else if(page==='printing')await renderPrintSettings(ctx,token);else if(page==='account')await accountPage(token);else if(page==='settings')await settings(token);else if(page==='legacy')await legacy(token);else go('home');}catch(e){if(token===epoch&&me){mount(`<div class="error" role="alert">${esc(e.message)}</div><button class="btn secondary" id="retry">Попробовать снова</button>`,token);$('retry').onclick=async event=>{
   event.currentTarget.disabled=true;
   if(page==='repairs'&&window.fastgoDesktop?.reconcileRepairs){
    try{await window.fastgoDesktop.reconcileRepairs();}catch(error){toast(error.message);}
   }
   if(token===epoch){invalidateReads();render();}
  };}}finally{if(token===epoch)clearTimeout(loadingTimer);}}
window.addEventListener('workshop-auth-required',()=>{epoch++;cache=null;login('Сессия истекла. Войдите снова.');});let lastHash=location.hash;window.addEventListener('hashchange',()=>{if(uploadsPending()){history.replaceState(null,'',lastHash||'#home');toast('Дождитесь сохранения фотографии');return;}if(dirty&&!confirm('Есть несохранённые изменения. Перейти без сохранения?')){history.replaceState(null,'',lastHash||'#home');return;}dirty=false;lastHash=location.hash;startAuthentication();});window.addEventListener('beforeunload',e=>{if(dirty||uploadsPending()){e.preventDefault();e.returnValue='';}});document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(a&&dirty){if(!confirm('Есть несохранённые изменения. Перейти без сохранения?'))e.preventDefault();else dirty=false;}});async function startAuthentication(){
 const hash=location.hash,p=new URLSearchParams(hash.slice(1));
 if(p.get('type')==='recovery'&&p.get('access_token'))return renderRecovery(p.get('access_token'));
 if(p.has('error')||p.has('error_code')){
  history.replaceState(null,'',location.pathname+location.search+'#home');lastHash=location.hash;
  return login('Ссылка из письма недействительна или истекла. Если почта уже подтверждена, войдите с паролем; иначе откройте последнее письмо.');
 }
 if(['signup','email'].includes(p.get('type'))){
  history.replaceState(null,'',location.pathname+location.search+'#home');lastHash=location.hash;
  try{await acceptSignupConfirmation(hash);return await enterWorkshop();}catch(e){return login(e.message);}
 }
 return render();
}
startAuthentication();

window.addEventListener('workshop-data-changed',e=>{if(e.detail?.scope==='media')return;const before=epoch;setTimeout(()=>{if(me&&epoch===before&&!dirty&&['equipment','cash','home','stock','repairs','storage','finance'].includes(route().page)&&!document.querySelector('dialog[open]')){if(route().page==='home'&&document.querySelector('.priorities-home'))window.dispatchEvent(new Event('fastgo-home-data-changed'));else render();}},100);});


// Keep the uploading card mounted until the server has confirmed its files.
document.addEventListener('click',e=>{if(uploadsPending()&&e.target.closest('a[href^="#"]')){e.preventDefault();e.stopImmediatePropagation();toast('Дождитесь сохранения фотографии');}},true);

// A repair card opens on touch, click or Enter; nested phone/document links retain their own actions.
document.addEventListener('click',e=>{const row=e.target.closest('[data-open-repair]');if(row&&!e.target.closest('a,button,input,select,textarea'))location.hash=row.dataset.openRepair;});
document.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)&&e.target.matches('[data-open-repair]')){e.preventDefault();location.hash=e.target.dataset.openRepair;}});
