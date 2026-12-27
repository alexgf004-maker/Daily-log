// Aviso «Hay una versión nueva» para quien tiene la app abierta desde antes de publicar.
// Compara la versión con que se cargó la página (<meta name="version-app"> de index.html) con la publicada (version.json).
// AL PUBLICAR se cambian las dos (fecha.número; tests/version.test.mjs revisa que sean iguales). Solo avisa si la
// publicada es más nueva. La app nunca se recarga sola: alguien puede estar marcando o escribiendo.
const CADA=10*60e3, OTRA_VEZ=60*60e3, K='planilla_version_intento';
const partes=v=>String(v||'').split(/\D+/).map(Number);
export function esNueva(publicada,mia){
  if(!/^\d{4}-\d\d-\d\d\.\d+$/.test(publicada||'')) return false;
  const a=partes(publicada), b=partes(mia);
  for(let i=0;i<4;i++){ const d=(a[i]||0)-(b[i]||0); if(d) return d>0; }
  return false;
}
const espera=(pr,ms)=>Promise.race([pr,new Promise((_,no)=>setTimeout(()=>no(new Error('tiempo')),ms))]);
async function publicada(){
  try{ const r=await espera(fetch('version.json',{cache:'no-store'}),12e3); return r.ok?(await r.json()).version:null; }catch(_){ return null; }   // sin señal: en la siguiente vuelta
}
// Lo que alguien escribió y sigue en la pantalla: al guardar, el campo se vacía o cambia y deja de contar
const escrito=new Map(), CAMPOS='textarea,input[type=time]';
const sinGuardar=()=>[...escrito].some(([e,v])=>e.isConnected&&v&&e.value===v);

const ICO='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.3-4L3.5 9.5M3.5 4.5v5h5M4 13a8 8 0 0 0 14.3 4l2.2-2.5M20.5 19.5v-5h-5"/></svg>';
let caja=null, quitada=0, ultima=0, reloj=null, nueva='';

// guardando(): si hay algo de la oficina en camino; preguntar: la tarjeta de js/preguntas.js
export function vigilarVersion({guardando,preguntar}){
  const mia=document.querySelector('meta[name="version-app"]')?.content; if(!mia) return;
  const di=(t,s)=>{ caja.querySelector('b').textContent=t; caja.querySelector('small').textContent=s; };
  const quitar=()=>{ caja?.remove(); caja=null; document.body.classList.remove('hay-version'); };
  async function actualizar(b){
    if(b.disabled) return;
    if(guardando()) return di('Todavía se está guardando','Espera un momento e inténtalo');
    if(sinGuardar()&&!await preguntar({ico:'nota',titulo:'Tienes algo sin guardar',texto:'Si actualizas ahora, se borra lo que escribiste.',si:'Actualizar',no:'Seguir con lo mío'})) return;
    if(!caja) return;
    b.disabled=true; caja.classList.add('va'); di('Actualizando…','Un momento');
    // Se baja la página antes de recargar: sin señal, recargar dejaría la pantalla del navegador en vez de la app
    try{ const r=await espera(fetch(location.pathname,{cache:'reload'}),25e3); if(!r.ok) throw new Error(r.status); await espera(r.text(),25e3); }
    catch(_){ if(caja){ b.disabled=false; caja.classList.remove('va'); di('No se pudo actualizar','Revisa tu señal e inténtalo'); } return; }
    try{ sessionStorage.setItem(K,JSON.stringify({v:nueva,ts:Date.now()})); }catch(_){}
    location.reload();
  }
  function mostrar(){
    if(caja||Date.now()-quitada<OTRA_VEZ) return;
    // Recién se intentó y la página siguió siendo la de antes (al publicar tarda unos minutos en llegar a todos): no insistir
    try{ const i=JSON.parse(sessionStorage.getItem(K)||'null'); if(i&&i.v===nueva&&Date.now()-i.ts<CADA) return; }catch(_){}
    caja=document.createElement('div'); caja.className='vn'; caja.setAttribute('role','status');
    caja.innerHTML=`<span>${ICO}</span><p><b>Hay una versión nueva</b><small>Tarda unos segundos</small></p><button type="button" class="vn-ok">Actualizar</button><button type="button" class="vn-x" aria-label="Quitar el aviso"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button>`;
    caja.querySelector('.vn-ok').onclick=e=>actualizar(e.currentTarget);
    caja.querySelector('.vn-x').onclick=()=>{ quitada=Date.now(); quitar(); };
    document.body.append(caja); document.body.classList.add('hay-version');
  }
  async function revisar(){
    clearTimeout(reloj); if(document.visibilityState==='hidden') return;
    ultima=Date.now(); const v=await publicada();
    if(esNueva(v,mia)){ nueva=v; mostrar(); }
    clearTimeout(reloj); reloj=setTimeout(revisar,CADA);
  }
  document.addEventListener('input',e=>{ if(e.isTrusted&&e.target.matches?.(CAMPOS)) escrito.set(e.target,e.target.value); },true);
  document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='hidden') clearTimeout(reloj); else if(Date.now()-ultima>60e3) revisar(); else { clearTimeout(reloj); reloj=setTimeout(revisar,CADA); } });
  window.addEventListener('online',()=>{ if(Date.now()-ultima>60e3) revisar(); });
  reloj=setTimeout(revisar,5e3);
}
