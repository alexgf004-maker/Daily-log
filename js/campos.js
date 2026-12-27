// Fechas y listas con el estilo de la app, en vez del calendario y la lista de cada teléfono. El calendario o la lista se
// abre ahí mismo, debajo del campo (opción A, dic 2026).
//   <input type="date" data-cal>            campo «Viernes 15 de enero» + calendario
//       data-min="hoy" | "#otroCampo"       los días anteriores salen apagados · data-dia="6": solo ese día de la semana
//   <select data-lista="sede">              tarjetas · data-lista="personas": con buscador (data-sub en cada <option>)
// El <input>/<select> de siempre sigue ahí, escondido, y es el que guarda el valor: el código lo lee, le pone .value y
// escucha sus «input» y «change» igual que antes. vestirCampos(raíz) se llama después de pintar la pantalla.
//   <button data-pon="progCambiarFecha" data-valor="2027-01-15" data-tras=".rg-mnav" onclick="tocarFecha(this)">
//       para los botones que ya muestran la fecha a su manera: al elegir se llama a window[data-pon](fecha). data-min,
//       data-max y data-dia, igual. Si la pantalla se vuelve a dibujar con el calendario abierto: seguirFecha().
import { today } from './utils.js?v=3';

const DIAS=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], MESES=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const svg=d=>`<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICO={cal:svg('<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M8 2.8V7M16 2.8V7M3.5 10.5h17"/>'),
  sede:svg('<path d="M12 21.5s6.8-6.2 6.8-11.6a6.8 6.8 0 1 0-13.6 0c0 5.4 6.8 11.6 6.8 11.6z"/><circle cx="12" cy="9.8" r="2.4"/>'),
  personas:svg('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5c.8-4 3.8-6 7.5-6s6.7 2 7.5 6"/>'),
  lupa:svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>'), ok:svg('<polyline points="5 12.5 10 17 19 7"/>')};
const esc=t=>String(t).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const dos=n=>String(n).padStart(2,'0');
export const sinTildes=t=>String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
export const iniciales=n=>String(n||'').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();

// '2027-01-15' → «Viernes 15 de enero» (con el año si no es el de hoy ni el siguiente a dos meses); corto: «Vie 15 ene»
export function fechaTexto(f,corto,hoy=today()){
  if(!/^\d{4}-\d\d-\d\d$/.test(f||'')) return '';
  const d=new Date(f+'T12:00:00'), dia=DIAS[d.getDay()], mes=MESES[d.getMonth()], lejos=Math.abs(d-new Date(hoy+'T12:00:00'))>300*864e5;
  return corto?`${dia.slice(0,3)} ${d.getDate()} ${mes.slice(0,3)}${lejos?' '+d.getFullYear():''}`:`${dia} ${d.getDate()} de ${mes}${lejos?' '+d.getFullYear():''}`;
}
// Los días de un mes para la cuadrícula, que empieza en lunes: {huecos, dias:[{f,n,no}]}
export function diasDelMes(mes,{min='',max='',dia=''}={}){
  const [y,m]=mes.split('-').map(Number), n=new Date(y,m,0).getDate(), huecos=(new Date(y,m-1,1,12).getDay()+6)%7;
  return {huecos,dias:Array.from({length:n},(_,i)=>{ const f=`${mes}-${dos(i+1)}`; return {f,n:i+1,no:!!(min&&f<min||max&&f>max||dia!==''&&new Date(f+'T12:00:00').getDay()!==+dia)}; })};
}
const otroMes=(mes,d)=>{ const [y,m]=mes.split('-').map(Number), x=new Date(y,m-1+d,1,12); return `${x.getFullYear()}-${dos(x.getMonth()+1)}`; };

let abierto=null, asuetos=()=>[];
export const ponerAsuetos=fn=>{ asuetos=fn; };   // fn(año) → ['2027-01-01',…]: van sombreados en el calendario
export function cerrarCampo(){ if(!abierto) return; const {campo,caja}=abierto; abierto=null; caja.remove(); if(!campo.dataset.pon) campo.classList.remove('on'); campo.setAttribute('aria-expanded','false'); }
const avisar=el=>['input','change'].forEach(t=>el.dispatchEvent(new Event(t,{bubbles:true})));

export function vestirCampos(raiz=document){ raiz.querySelectorAll('[data-cal],[data-lista]').forEach(el=>{ if(!el._campo) vestir(el); }); }

function vestir(el){
  const cal=el.matches('[data-cal]'), tipo=cal?'cal':el.dataset.lista, fila=el.closest('.pf-row,.cp-otra'), campo=fila||document.createElement('button'), texto=document.createElement(fila?'span':'b');
  const rotulo=el.getAttribute('aria-label')||el.closest('.fg,div')?.querySelector('label')?.textContent||'';
  el.classList.add('cf-nativo'); el._campo=campo;
  if(fila){ campo.setAttribute('role','button'); campo.tabIndex=0; texto.className='cf-tx'; el.after(texto); campo.addEventListener('keydown',e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); campo.click(); } }); }
  else { campo.type='button'; campo.className='cf'; campo.innerHTML=`<i>${ICO[tipo]}</i><span class="chev"></span>`; campo.querySelector('i').after(texto); el.after(campo); }
  campo.setAttribute('aria-expanded','false');
  const pintar=()=>{ const v=el.value, corto=!!el.closest('.sx-row,.cp-otra'), t=cal?fechaTexto(v,corto):el.selectedOptions[0]?.textContent||'';
    texto.textContent=t||(cal?(corto?'Elegir':'Elegir fecha'):'Elegir'); campo.classList.toggle('vacio',!v&&(cal||!t||tipo==='personas')); if(rotulo) campo.setAttribute('aria-label',`${rotulo}: ${texto.textContent}`); };
  // Quien le ponga un valor desde el código (un atajo, abrir la ventana…) también cambia lo que se ve
  const de=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),'value');
  Object.defineProperty(el,'value',{configurable:true,get(){ return de.get.call(this); },set(v){ de.set.call(this,v); if(abierto?.el===el&&!abierto.dentro) cerrarCampo(); pintar(); }});
  if(!cal) new MutationObserver(()=>{ if(abierto?.el===el) cerrarCampo(); pintar(); }).observe(el,{childList:true});
  campo.addEventListener('click',e=>{ if(e.target.closest('.cf-caja')) return; e.preventDefault(); const ya=abierto?.el===el; cerrarCampo(); if(!ya) abrir(el,campo,cal,tipo); });
  pintar();
}

function abrir(el,campo,cal,tipo){
  const caja=document.createElement('div'); caja.className='cf-caja '+(cal?'cf-cal':tipo==='personas'?'cf-gente':'sx-ops lista');
  // En dos columnas («Desde» y «Días») el calendario va debajo de las dos, a todo lo ancho
  const col=campo.closest('.sx-row,.asu-2,.tr2'); let tras=col&&getComputedStyle(col).gridTemplateColumns.split(' ').length>1?col:campo;
  if(tras.nextElementSibling?.matches('.ca-msj')) tras=tras.nextElementSibling;   // el error queda pegado a su campo
  tras.after(caja);
  abierto={el,campo,caja}; campo.classList.add('on'); campo.setAttribute('aria-expanded','true');
  const elegir=v=>{ abierto.dentro=true; el.value=v; cerrarCampo(); avisar(el); campo.focus({preventScroll:true}); };
  if(cal) calendario(el,caja,elegir); else lista(el,caja,elegir,tipo);
  const pie=caja.closest('.modal')?.querySelector('.he-acts'); requestAnimationFrame(()=>{ if(caja.isConnected) (pie&&caja.getBoundingClientRect().height>innerHeight*.5?campo:caja).scrollIntoView({block:'nearest',behavior:'smooth'}); });
}

// Un botón propio (Programación, «Otra», «Por día»…): no lleva campo escondido, el valor va en data-valor
const deBoton=b=>({value:b.dataset.valor||'',dataset:b.dataset});
function ponerCaja(boton,caja){
  let tras=boton.closest(boton.dataset.tras)||boton; if(tras.nextElementSibling?.matches('.ca-msj')) tras=tras.nextElementSibling;
  tras.after(caja); boton.setAttribute('aria-expanded','true');
}
export function tocarFecha(boton){
  const pon=boton.dataset.pon, ya=abierto?.pon===pon&&abierto.caja.isConnected; cerrarCampo(); if(ya) return;
  const caja=document.createElement('div'); caja.className='cf-caja cf-cal'; ponerCaja(boton,caja);
  abierto={el:deBoton(boton),campo:boton,caja,pon};
  calendario(abierto.el,caja,f=>{ cerrarCampo(); window[pon](f); document.querySelector(`[data-pon="${pon}"]`)?.focus({preventScroll:true}); });
  requestAnimationFrame(()=>{ if(caja.isConnected) caja.scrollIntoView({block:'nearest',behavior:'smooth'}); });
}
// La pantalla se dibujó otra vez (entró una marca, otra persona cambió la programación…): el calendario sigue abierto en el
// botón nuevo, en el mes en que iba. Si la fecha ya es otra o el botón ya no está, se cierra
export function seguirFecha(){
  if(!abierto?.pon) return;
  const b=document.querySelector(`[data-pon="${abierto.pon}"]`), {el,caja}=abierto;
  if(!b||(b.dataset.valor||'')!==el.value) return cerrarCampo();
  if(b!==abierto.campo||!caja.isConnected){ caja.classList.add('quieta'); abierto.campo=b; el.dataset=b.dataset; ponerCaja(b,caja); }
}

function calendario(el,caja,elegir){
  const hoy=today(), lim=x=>!x?'':x==='hoy'?hoy:x[0]==='#'?document.querySelector(x)?.value||'':x;
  let mes=(el.value||lim(el.dataset.min)||hoy).slice(0,7);
  const pintar=()=>{
    const min=lim(el.dataset.min), max=lim(el.dataset.max), {huecos,dias}=diasDelMes(mes,{min,max,dia:el.dataset.dia||''}), [y,m]=mes.split('-').map(Number), libres=asuetos(y);
    caja.innerHTML=`<div class="cf-mes"><button type="button" class="hist-nav" data-m="-1"${min&&mes<=min.slice(0,7)?' disabled':''} aria-label="Mes anterior">‹</button><b aria-live="polite">${MESES[m-1][0].toUpperCase()+MESES[m-1].slice(1)} ${y}</b><button type="button" class="hist-nav" data-m="1"${max&&mes>=max.slice(0,7)?' disabled':''} aria-label="Mes siguiente">›</button></div>
      <div class="cf-dias">${['L','M','M','J','V','S','D'].map(d=>`<u aria-hidden="true">${d}</u>`).join('')}${'<span></span>'.repeat(huecos)}${dias.map(({f,n,no})=>`<button type="button" data-f="${f}"${no?' disabled':''} class="${[f===el.value&&'on',f===hoy&&'hoy',libres.includes(f)&&'asu'].filter(Boolean).join(' ')}" aria-label="${fechaTexto(f)}${libres.includes(f)?', asueto':''}"${f===el.value?' aria-current="date"':''}>${n}</button>`).join('')}</div>`;
  };
  caja.addEventListener('click',e=>{ const b=e.target.closest('button'); if(!b) return; if(b.dataset.m){ mes=otroMes(mes,+b.dataset.m); pintar(); caja.querySelector(`[data-m="${b.dataset.m}"]`).focus({preventScroll:true}); } else elegir(b.dataset.f); });
  pintar();
}

function lista(el,caja,elegir,tipo){
  const ops=[...el.options].filter(o=>tipo!=='personas'||o.value);
  if(tipo!=='personas') caja.innerHTML=ops.map(o=>`<button type="button" class="sx-op${o.value===el.value?' on':''}" data-v="${esc(o.value)}"><i>${ICO.sede}</i><b>${esc(o.textContent)}</b></button>`).join('');
  else {
    caja.innerHTML=`<label class="cf-lupa">${ICO.lupa}<input type="text" placeholder="Buscar por nombre…" aria-label="Buscar por nombre" autocomplete="off"></label><div class="cf-lista"></div>`;
    const l=caja.lastChild, busca=caja.querySelector('input'), pintar=()=>{ const q=sinTildes(busca.value), hay=ops.filter(o=>!q||sinTildes(o.textContent).includes(q));
      l.innerHTML=hay.map(o=>filaPersona(o.textContent,o.dataset.sub,`data-v="${esc(o.value)}"`,o.value===el.value?'on':'',`<span class="cf-ck">${ICO.ok}</span>`)).join('')||'<div class="cf-nada">Nadie con ese nombre</div>'; };
    busca.addEventListener('input',e=>{ e.stopPropagation(); pintar(); }); busca.addEventListener('change',e=>e.stopPropagation()); pintar();
    const on=l.querySelector('.on'); if(on) l.scrollTop=on.offsetTop-l.offsetTop-60;
  }
  caja.addEventListener('click',e=>{ const b=e.target.closest('button'); if(b) elegir(b.dataset.v); });
}
// Un renglón de persona: la misma pinta en estas listas y en «Personal libre»
export const filaPersona=(nombre,sub,atributos='',clase='',fin='<span class="chev"></span>')=>`<button type="button" class="cf-per ${clase}" ${atributos}><span class="pd-av">${esc(iniciales(nombre))}</span><span class="cf-per-t"><b>${esc(nombre)}</b>${sub?`<small>${esc(sub)}</small>`:''}</span>${fin}</button>`;
