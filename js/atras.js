// El botón «Atrás» del teléfono (y Esc en la computadora) cierra lo último que se abrió, en vez de sacar de la app.
// Cada cosa abierta tiene su CloseWatcher, que es lo que ofrece el navegador para esto: no toca el historial. Donde no
// existe (iPhone, que no tiene botón «Atrás», y navegadores viejos) todo sigue como antes.
// Las preguntas (js/preguntas.js) no van aquí: son <dialog> y el navegador ya las cierra con «Atrás».
const toca=(e,s)=>{ const b=e.querySelector(s); if(b&&!b.disabled&&getComputedStyle(b).visibility!=='hidden') b.click(); };
// Lo que se puede cerrar, de lo de más abajo a lo de más encima: [qué, cómo]
const CAPAS=[
  ['#asistGraf .ag-per',        ()=>window.agVer(null)],   // las gráficas de una persona → las de todo el grupo
  ['#asistDetVista',            ()=>window.volverAsistLista()],
  ['#adEmpPerfil',              ()=>window.volverListaEmps()],
  ['#panelPersonal.open',       ()=>window.cerrarPanelPersonal()],
  ['#usrSheet.on',              ()=>window.cerrarUsrSheet()],
  ['.mo.open:not(dialog)',      e=>e.id==='moComp'?window.cerrarComp():e.classList.remove('open')],
  ['#nvPan',                    ()=>window.cerrarNovedades()],
  ['#cierreMesCard',            ()=>window.cerrarCierreMes()],
  ['#resumenMesCard',           ()=>window.cerrarResumenMes()],
  ['#novReg',                   e=>toca(e,'#novRegOk')],
  ['#tcCapa',                   e=>toca(e,e.querySelector('.tc-x')?'.tc-x':'#tcAtras')],   // obligatorio: solo regresa un paso
  ['#hwPrueba',                 e=>e.remove()],
  ['.nvp-modal:not(.sale)',     e=>toca(e,'.nvp-cerrar')],
  ['#fxOk.on',                  ()=>window.cerrarGuardadoOK()],
  ['.pn-capa:not(.se-va)',      e=>toca(e,'#pnVolver')],
  ['.esp:not(.fuera)',          e=>toca(e,'.esp-x')],
];
const abiertas=new Map();   // lo abierto → su CloseWatcher, en el orden en que se abrió

// Se llama cada vez que algo se abre o se cierra (index.html, junto a fondoQuieto)
export function atras(){
  if(!window.CloseWatcher) return;
  const hay=new Map();
  CAPAS.forEach(([que,como])=>document.querySelectorAll(que).forEach(e=>{ if(e.getClientRects().length) hay.set(e,como); }));
  abiertas.forEach((w,e)=>{ if(!hay.has(e)){ abiertas.delete(e); w.destroy(); } });
  hay.forEach((como,e)=>{
    if(abiertas.has(e)) return;
    const w=new CloseWatcher(); abiertas.set(e,w);
    w.onclose=()=>{ if(abiertas.get(e)!==w) return; abiertas.delete(e); como(e); setTimeout(atras,0); };   // si no se dejó cerrar, sigue vigilada
  });
}
