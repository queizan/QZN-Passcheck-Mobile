import {parseEnvelope,decryptVault,safeWebsite,MAX_BACKUP_BYTES} from './vault.js';
import {readLocalVault,saveLocalVault,removeLocalVault} from './storage.js';
const $ = id => document.getElementById(id);
let storedEnvelope=null, pendingEnvelope=null, importedAt=null, entries=[], selected=null;
let favorites=false, revealed=false, epoch=0, idleTimer, busy=false, limit=200, failed=0, cooldown=0;
const IDLE_MS=60000;
function message(id,text,error=false) { $(id).textContent=text; $(id).classList.toggle('error',error); }
function scrub(values) { for(const value of values) { value.title='';value.username='';value.password='';value.website='';value.notes=''; } }
function closeDetail() {
  if($('detail-dialog').open) $('detail-dialog').close();
  for(const id of ['detail-title','detail-host','detail-user','detail-password','detail-notes','detail-status','detail-icon']) $(id).textContent='';
  $('detail-website').removeAttribute('href'); selected=null; revealed=false;
}
function showLocked() {
  $('locked-view').hidden=false; $('vault-view').hidden=true;
  const available=!!(pendingEnvelope||storedEnvelope);
  $('empty-controls').hidden=available; $('unlock-controls').hidden=!available;
  $('welcome-title').textContent=available?'Tu bóveda, protegida.':'Tus accesos. Solo en tu móvil.';
  $('welcome-copy').textContent=available?'Usa la contraseña maestra de tu copia para abrirla en este dispositivo.':'Abre una copia cifrada desde iCloud Drive, Google Drive o Archivos. Se queda en este dispositivo.';
  $('backup-label').textContent=pendingEnvelope?'Nueva copia lista para comprobar':'Copia cifrada guardada en este dispositivo';
  $('cancel-import').hidden=!(pendingEnvelope&&storedEnvelope);
}
function lock(text='Bóveda bloqueada.') {
  ++epoch; clearTimeout(idleTimer); closeDetail(); scrub(entries); entries=[];
  $('entry-list').replaceChildren(); $('search').value=''; $('vault-count').textContent='';
  $('master').value=''; $('master').type='password'; $('show-master').textContent='Ver';
  $('unlock-button').disabled=false; busy=false; showLocked();
  if(pendingEnvelope||storedEnvelope) message('unlock-status',text);
}
function touch() { if(entries.length||!$('vault-view').hidden) { clearTimeout(idleTimer); idleTimer=setTimeout(()=>lock('Bóveda bloqueada por inactividad.'),IDLE_MS); } }
function pickFile() { $('backup-file').value=''; $('backup-file').click(); }
for(const id of ['choose-first','choose-another','import-update']) $(id).addEventListener('click',pickFile);
$('backup-file').addEventListener('change',async event=>{
  const file=event.target.files?.[0]; if(!file) return;
  lock('Comprobando copia cifrada…');
  try {
    if(file.size>MAX_BACKUP_BYTES) throw new Error('La copia supera el límite de 64 MB.');
    const parsed=parseEnvelope(await file.text());
    pendingEnvelope=parsed; showLocked();
    message('unlock-status','La copia se guardará en este dispositivo después de comprobar tu contraseña.');
    if(!document.hidden) $('master').focus();
  } catch(error) { showLocked(); if(storedEnvelope) message('unlock-status',error.message,true); else $('welcome-copy').textContent=error.message; }
  finally { $('backup-file').value=''; }
});
$('cancel-import').addEventListener('click',()=>{ pendingEnvelope=null;lock('Se conserva la copia anterior.'); });
$('show-master').addEventListener('click',()=>{const show=$('master').type==='password';$('master').type=show?'text':'password';$('show-master').textContent=show?'Ocultar':'Ver';});
$('unlock-form').addEventListener('submit',async event=>{
  event.preventDefault(); if(busy) return;
  const password=$('master').value; $('master').value=''; $('master').type='password'; $('show-master').textContent='Ver';
  if(Date.now()<cooldown) { message('unlock-status','Espera unos segundos antes de volver a intentarlo.',true);return; }
  const envelope=pendingEnvelope||storedEnvelope; if(!envelope) return;
  const replacing=!!pendingEnvelope, stamp=++epoch;
  busy=true;$('unlock-button').disabled=true;message('unlock-status','Descifrando en este dispositivo…');
  let decoded;
  try {
    decoded=await decryptVault(envelope,password);
    if(stamp!==epoch||document.hidden) {scrub(decoded);return;}
    if(replacing) {
      await saveLocalVault(envelope);storedEnvelope=envelope;pendingEnvelope=null;importedAt=Date.now();
      navigator.storage?.persist?.().catch(()=>{});
    }
    if(stamp!==epoch||document.hidden) {scrub(decoded);return;}
    failed=0;cooldown=0;entries=decoded;
    $('locked-view').hidden=true;$('vault-view').hidden=false;
    $('search').value='';favorites=false;limit=200;render();touch();
    message('unlock-status','');
  } catch(error) {
    if(decoded) scrub(decoded);
    if(stamp===epoch) {failed++;if(failed>=5){cooldown=Date.now()+30000;failed=0;} message('unlock-status',error.message,true);}
  } finally { if(stamp===epoch){busy=false;$('unlock-button').disabled=false;}$('master').value=''; }
});
function initials(entry) { return (entry.title.trim()[0]||safeWebsite(entry.website)?.hostname[0]||'Q').toLocaleUpperCase('es'); }
function render() {
  const query=$('search').value.trim().toLocaleLowerCase('es');
  const filtered=entries.filter(e=>(!favorites||e.favorite)&&(!query||[e.title,e.username,e.website].some(v=>v.toLocaleLowerCase('es').includes(query))));
  $('vault-count').textContent=`${entries.length} ${entries.length===1?'acceso':'accesos'} · copia local cifrada`;
  $('copy-date').textContent=importedAt?'Importada '+new Date(importedAt).toLocaleDateString('es',{day:'numeric',month:'short'}):'';
  $('filter-all').classList.toggle('active',!favorites);$('filter-all').setAttribute('aria-pressed',String(!favorites));
  $('filter-favorites').classList.toggle('active',favorites);$('filter-favorites').setAttribute('aria-pressed',String(favorites));
  $('entry-list').replaceChildren();$('no-results').hidden=filtered.length>0;
  for(const entry of filtered.slice(0,limit)) {
    const wrapper=document.createElement('div');wrapper.className='entry-wrapper';wrapper.setAttribute('role','listitem');
    const row=document.createElement('button');row.type='button';row.className='entry-card';
    const icon=document.createElement('span');icon.className='site-icon';icon.textContent=initials(entry);icon.setAttribute('aria-hidden','true');
    const text=document.createElement('span');text.className='entry-text';
    const title=document.createElement('span');title.className='entry-title';title.textContent=entry.title||'Sin nombre';
    const user=document.createElement('span');user.className='entry-user';user.textContent=entry.username||safeWebsite(entry.website)?.hostname||'Sin usuario';
    text.append(title,user);row.append(icon,text);
    if(entry.favorite){const star=document.createElement('span');star.className='favorite-star';star.textContent='★';star.setAttribute('aria-label','Favorito');row.append(star);}
    row.addEventListener('click',()=>openDetail(entry));wrapper.append(row);$('entry-list').append(wrapper);
  }
  if(filtered.length>limit){const more=document.createElement('button');more.type='button';more.className='secondary';more.textContent='Mostrar más accesos';more.addEventListener('click',()=>{limit+=200;render();});$('entry-list').append(more);}
}
function openDetail(entry) {
  touch();selected=entry;revealed=false;
  $('detail-icon').textContent=initials(entry);$('detail-title').textContent=entry.title||'Sin nombre';
  const site=safeWebsite(entry.website);
  $('detail-host').textContent=site?.hostname||'';$('detail-user').textContent=entry.username||'—';
  $('detail-password').textContent=entry.password?'••••••••••••':'Sin contraseña';$('toggle-password').textContent='Ver';
  $('detail-notes').textContent=entry.notes;$('detail-notes-group').hidden=!entry.notes;
  $('detail-website').hidden=!site;if(site)$('detail-website').href=site.href;else $('detail-website').removeAttribute('href');
  message('detail-status','');$('detail-dialog').showModal();
}
$('detail-close').addEventListener('click',closeDetail);
$('detail-dialog').addEventListener('cancel',event=>{event.preventDefault();closeDetail();});
$('toggle-password').addEventListener('click',()=>{if(!selected)return;touch();revealed=!revealed;$('detail-password').textContent=revealed?selected.password:(selected.password?'••••••••••••':'Sin contraseña');$('toggle-password').textContent=revealed?'Ocultar':'Ver';});
for(const [button,field] of [['copy-user','username'],['copy-password','password']]) $(button).addEventListener('click',()=>{
  if(!selected)return;touch();
  if(!navigator.clipboard?.writeText){message('detail-status','Safari no permite copiar aquí. Muestra el campo y selecciónalo para copiar.',true);return;}
  const stamp=epoch;
  navigator.clipboard.writeText(selected[field]).then(()=>{if(stamp===epoch&&selected)message('detail-status','Copiado. Ya puedes pegarlo donde lo necesites.');},()=>{if(stamp===epoch&&selected)message('detail-status','No se pudo copiar. Muestra el campo y selecciónalo para copiar.',true);});
});
$('search').addEventListener('input',()=>{limit=200;render();});
$('filter-all').addEventListener('click',()=>{favorites=false;limit=200;render();});
$('filter-favorites').addEventListener('click',()=>{favorites=true;limit=200;render();});
$('lock-button').addEventListener('click',()=>lock());
$('forget-vault').addEventListener('click',async()=>{
  if(!confirm('¿Eliminar la copia cifrada de este dispositivo? Tu copia original de iCloud Drive o Google Drive no se borrará.'))return;
  lock();
  try {await removeLocalVault();storedEnvelope=null;pendingEnvelope=null;importedAt=null;showLocked();}
  catch(error){message('unlock-status',error.message,true);}
});
$('help-open').addEventListener('click',()=>{$('help-dialog').showModal();touch();});
$('help-close').addEventListener('click',()=>$('help-dialog').close());
document.addEventListener('visibilitychange',()=>{if(document.hidden)lock('Bóveda bloqueada al salir de la app.');});
window.addEventListener('pagehide',()=>lock());
window.addEventListener('pageshow',event=>{if(event.persisted)lock();});
for(const event of ['pointerdown','keydown','input']) document.addEventListener(event,touch,{passive:true});
document.addEventListener('keydown',event=>{if((event.metaKey||event.ctrlKey)&&event.key==='k'&&!$('vault-view').hidden){event.preventDefault();$('search').focus();}});
async function initialize() {
  try {const record=await readLocalVault();if(record){storedEnvelope=parseEnvelope(record.envelope);importedAt=record.importedAt;}showLocked();}
  catch(error){$('welcome-copy').textContent=error.message;}
  if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js',{scope:'./'}).catch(()=>{});}
}
initialize();
