// Lo que la app enseña mientras algo tarda.
//  · abrirEspera(): ventanita con el avance, para lo que tarda de verdad (armar un Excel). Tapa la pantalla para que
//    nada se toque dos veces, dice por dónde va y al final avisa que ya está o que no se pudo.
//  · cargando(): para listas y tarjetas. Deja lo que ya se veía y solo pone la ruedita si pasa un cuarto de segundo:
//    casi siempre los datos ya están en el teléfono, y la ruedita de un parpadeo hacía brincar la pantalla.

// La hojita que se va llenando: una mini versión del «Mapa del mes» del Excel. Colores repartidos a mano para que
// parezca un mes de verdad (casi todo a tiempo)
const HOJA=['ooooto','oooooo','ooaooo','opoooo','oootoo'].join('');
const CLASE={o:'ok',t:'tarde',p:'temp',a:'aus'};
let actual=null;

export function abrirEspera({titulo='Un momento',texto='Preparando los datos'}={}){
  actual?.cerrar();
  const antes=document.activeElement, capa=document.createElement('div');
  capa.className='esp'; capa.tabIndex=-1;
  capa.setAttribute('role','dialog'); capa.setAttribute('aria-modal','true'); capa.setAttribute('aria-labelledby','espT');
  capa.innerHTML=`<div class="esp-caja">
    <div class="esp-hoja" aria-hidden="true"><b></b>${[...HOJA].map((c,i)=>`${i%6?'':'<u></u>'}<i class="${CLASE[c]}"></i>`).join('')}<svg class="esp-ok" viewBox="0 0 44 44"><circle cx="22" cy="22" r="20"/><path d="M13 22.5l6.2 6.2L31.5 16.4"/></svg></div>
    <div class="esp-t" id="espT"></div>
    <div class="esp-d"><span class="esp-p" role="status"></span><b class="esp-n" aria-hidden="true"></b></div>
    <div class="esp-barra" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-labelledby="espT"><i></i></div>
    <button type="button" class="esp-otra" hidden>Volver a intentar</button>
    <button type="button" class="esp-x">Cancelar</button>
  </div>`;
  const q=s=>capa.querySelector(s), celdas=[...capa.querySelectorAll('.esp-hoja i')];
  const E={cancelado:false}; let va=0, cerrada=false, fuera=null;
  q('.esp-t').textContent=titulo;

  // f va de 0 a 1 y nunca retrocede
  E.paso=(t,f)=>{
    if(cerrada) return;
    if(t&&q('.esp-p').textContent!==t) q('.esp-p').textContent=t;
    va=Math.max(va,Math.min(1,f||0));
    q('.esp-barra i').style.transform=`scaleX(${Math.max(.02,va)})`;
    q('.esp-n').textContent=Math.round(va*100)+' %'; q('.esp-barra').setAttribute('aria-valuenow',Math.round(va*100));
    const n=Math.round(va*celdas.length); celdas.forEach((c,i)=>{ c.classList.toggle('v',i<n); c.classList.toggle('sigue',i===n); });
  };
  E.cerrar=()=>{
    if(cerrada) return; cerrada=true; if(actual===E) actual=null;
    document.removeEventListener('keydown',tecla,true);
    capa.classList.add('fuera'); setTimeout(()=>capa.remove(),220);
    if(document.contains(antes)&&antes!==document.body) antes.focus({preventScroll:true});
    fuera?.();
  };
  // Ya está: se queda un momento para que dé tiempo de leerlo (o se cierra tocando)
  E.fin=(t,detalle)=>new Promise(r=>{
    if(cerrada) return r();
    E.paso(detalle,1); q('.esp-t').textContent=t; capa.classList.add('lista'); fuera=r;
    q('.esp-x').textContent='Cerrar'; capa.onclick=E.cerrar; setTimeout(E.cerrar,2600);
  });
  // No se pudo: lo dice aquí mismo y se queda hasta que la persona cierre o vuelva a intentar
  E.falla=(t,detalle,otraVez)=>new Promise(r=>{
    if(cerrada) return r();
    q('.esp-t').textContent=t; q('.esp-p').textContent=detalle; capa.classList.add('lista','mal'); fuera=r;
    celdas.forEach(c=>c.classList.remove('sigue')); q('.esp-ok path').setAttribute('d','M22 12.5v11.5M22 31v.6');
    q('.esp-x').textContent='Cerrar'; const o=q('.esp-otra');
    if(otraVez){ o.hidden=false; o.onclick=()=>{ E.cerrar(); otraVez(); }; o.focus({preventScroll:true}); }
  });
  q('.esp-x').onclick=()=>{ if(!fuera){ E.cancelado=true; E.alCancelar?.(); } E.cerrar(); };
  const tecla=e=>{ if(e.key==='Tab'){ e.preventDefault(); const L=[...capa.querySelectorAll('button:not([hidden])')]; L[(L.indexOf(document.activeElement)+1)%L.length].focus(); } else if(e.key==='Escape') e.stopPropagation(); };
  document.addEventListener('keydown',tecla,true);
  document.body.appendChild(capa); capa.focus({preventScroll:true}); E.paso(texto,0);
  return actual=E;
}

export const esperando=()=>!!actual;

export function cargando(el,{vaciar=false}={}){   // vaciar: lo que se veía es de otra persona o de otro día y no debe quedarse
  if(!el) return;
  el._carga?.();
  let t=0; const obs=new MutationObserver(()=>fin()), mirar=()=>obs.observe(el,{childList:true});
  const fin=()=>{ clearTimeout(t); obs.disconnect(); el.style.minHeight=''; el._carga=null; };
  const rueda=clase=>{ obs.disconnect(); const alto=el.offsetHeight; el.innerHTML=`<div class="spin${clase}"></div><p class="spin-tx">Con poca señal tarda un poco más…</p>`; el.style.minHeight=alto+'px'; mirar(); };   // guarda la altura: nada brinca
  el._carga=fin;
  if(vaciar) rueda(''); else{ mirar(); t=setTimeout(()=>rueda(' ya'),250); }
}
