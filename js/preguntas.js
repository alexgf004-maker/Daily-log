// Preguntas y avisos de la app: una tarjeta al centro con un ícono que se mueve, en vez de las ventanitas del navegador.
//   if(!await preguntar({ico:'basura',tono:'r',titulo:'¿Quitar el grupo?',texto:'…',si:'Quitar grupo'})) return;
//   const motivo=await preguntar({…,campo:{rotulo:'Motivo (opcional)',ejemplo:'…'}});   // lo escrito, o null si dijo que no
//   await contar({ico:'check',tono:'g',titulo:'Listo',texto:'…',lista:['…']});         // solo «Entendido»
// tono: r (quitar, apagar para todos), g (aprobar, listo), b (los demás cambios). Los textos van como texto, nunca como HTML.
// El botón dice lo que hace («Quitar grupo»), no «Aceptar». En los días de Navidad se asoma la mascota
// (NavidadCompanero.asomar, js/navidad-companero.js). Es un <dialog>: lo de atrás no se toca, Esc y «Atrás» dicen que no.

const traza=d=>`<path class="pq-traza" pathLength="1" d="${d}"/>`, CAMPANA='<g class="pq-suena"><path d="M6 17v-6a6 6 0 0 1 12 0v6l1.6 1.6H4.4z"/><path d="M10 21.4h4"/></g>';
const ICONOS={
  basura:'<g class="pq-tapa"><path d="M4 6.5h16M9.5 6.5V4h5v2.5"/></g><path d="M6 9.5 7 20.5h10l1-11M10 13v4M14 13v4"/><path class="pq-cae" d="M10 8h4"/>',
  calendario:'<path d="M4 6h16v14.5H4zM4 10.5h16M8 3.5v4M16 3.5v4"/>'+traza('M9.7 13.3l4.6 4.4M14.3 13.3l-4.6 4.4'),
  cuenta:'<circle cx="12" cy="12" r="8.7"/>'+traza('M6 6l12 12'),
  check:traza('M4.5 12.8l5 4.9L19.5 7'),
  salida:'<path d="M13 4h6v16h-6"/><path class="pq-sale" d="M14 12H4.5M8.5 8l-4 4 4 4"/>',
  campana:CAMPANA,
  silencio:CAMPANA+traza('M4 4l16 16'),
  brillo:'<path class="pq-late" d="M12 3l2.3 6.7L21 12l-6.7 2.3L12 21l-2.3-6.7L3 12l6.7-2.3z"/>',
  llave:'<path class="pq-gira" d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  candado:'<rect x="5" y="11" width="14" height="9.5" rx="2.5"/><path class="pq-arco" d="M8 11V7.8a4 4 0 0 1 8 0V11"/>',
  copiar:'<rect x="4" y="4" width="11.5" height="13" rx="2"/><path class="pq-desliza" d="M9 20.5h9.5a2 2 0 0 0 2-2V8"/>',
  celular:'<rect x="8.9" y="7.4" width="6.2" height="9.6" rx="1.5"/><path class="pq-gira" d="M20.6 12.2a8.6 8.6 0 1 1-2.5-6.1M20.6 3.2v4.2h-4.2"/>',
  nota:'<path d="M4.5 20.5h15"/><path class="pq-escribe" d="M6 16.5l.8-3.6L15.9 3.8l2.8 2.8-9.1 9.1z"/>',
  lugar:'<g class="pq-bota"><path d="M12 21s6.6-6 6.6-11.2a6.6 6.6 0 0 0-13.2 0C5.4 15 12 21 12 21z"/><circle cx="12" cy="9.8" r="2.3"/></g>',
  musica:'<path d="M9 18V5.5l10-2V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>'+traza('M4 4l16 16'),
  info:'<path stroke-width="2.7" d="M12 11v7.2M12 5.8h.01"/>',
};
let abierta=null, turno=null;

export function preguntar({ico='info',tono='b',titulo,texto='',lista=null,si='Aceptar',no='No, dejar como está',campo=null}){
  const nada=campo?null:false, parrafos=[texto].flat().filter(Boolean);
  if(abierta) return Promise.resolve(nada);   // un toque doble no abre dos
  if(!window.HTMLDialogElement){              // teléfonos muy viejos: como antes
    const t=[titulo,...parrafos,...(lista||[]).map(x=>'• '+x)].join('\n');
    return Promise.resolve(campo?window.prompt(t,''):no?window.confirm(t):(window.alert(t),true));
  }
  return turno=new Promise(responde=>{
    const d=document.createElement('dialog'), q=s=>d.querySelector(s), nace=performance.now(), vv=campo&&window.visualViewport; let masc=null;
    abierta=d; d.className=`mo pq pq-${tono} open`;
    d.setAttribute('role','alertdialog'); d.setAttribute('aria-labelledby','pqT'); if(parrafos.length||lista) d.setAttribute('aria-describedby','pqX');
    d.innerHTML=`<div class="pq-w"><div class="modal" tabindex="-1" autofocus><h3 id="pqT"></h3><div class="pq-tx" id="pqX"></div>${campo?'<label class="pq-campo"><span></span><textarea class="he-nota" rows="2" maxlength="300"></textarea></label>':''}
      <div class="pq-bs"><button type="button" class="he-b1"></button>${no?'<button type="button" class="pq-no"></button>':''}</div></div><div class="pq-ico"><svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS[ico]||ICONOS.info}</svg></div></div>`;
    q('h3').textContent=titulo; q('.he-b1').textContent=si; if(no) q('.pq-no').textContent=no;
    parrafos.forEach(x=>{ const p=document.createElement('p'); p.textContent=x; q('.pq-tx').append(p); });
    if(lista){ const ul=document.createElement('ul'); lista.forEach(x=>{ const li=document.createElement('li'); li.textContent=x; ul.append(li); }); q('.pq-tx').append(ul); }
    if(campo){ q('.pq-campo span').textContent=campo.rotulo; q('textarea').placeholder=campo.ejemplo||''; }
    const cierra=r=>{
      if(abierta!==d) return; abierta=null; ojo.disconnect(); if(vv) ['resize','scroll'].forEach(x=>vv.removeEventListener(x,sube));
      const v=campo?(r?q('textarea').value.replace(/\s+/g,' ').trim():null):r;
      d.classList.remove('open'); if(d.open) d.close(); document.body.classList.remove('pq-vino');
      setTimeout(()=>{ masc?.quitar(); d.remove(); },260); responde(v);
    };
    // El segundo golpe de un toque doble cae donde acaba de salir la tarjeta: que no conteste sin querer
    const toca=r=>{ if(performance.now()-nace>350) cierra(r); };
    q('.he-b1').onclick=()=>toca(true); if(no) q('.pq-no').onclick=()=>toca(false);
    d.onclick=e=>{ if(e.target===d) toca(false); };                           // tocar afuera
    d.oncancel=e=>{ e.preventDefault(); cierra(false); }; d.onclose=()=>cierra(false);
    // Al cerrarse la sesión la app esconde sus ventanas quitándoles «open»: aquí se cierra de verdad, o la pantalla quedaría bloqueada
    const ojo=new MutationObserver(()=>{ if(!d.classList.contains('open')) cierra(false); }); ojo.observe(d,{attributes:true,attributeFilter:['class']});
    document.body.append(d); d.showModal();
    // Con el teclado del teléfono abierto, la tarjeta se centra en lo que queda a la vista
    const sube=()=>{ d.style.setProperty('--arriba',vv.offsetTop+'px'); d.style.setProperty('--teclado',Math.max(0,window.innerHeight-vv.height-vv.offsetTop)+'px'); };
    if(vv){ sube(); ['resize','scroll'].forEach(x=>vv.addEventListener(x,sube)); }
    // La mascota llega cuando la tarjeta ya se ve (en un teléfono lento dibujarla la retrasaba). La del encabezado se esconde: nunca se ven dos
    requestAnimationFrame(()=>setTimeout(()=>{
      if(abierta!==d) return; masc=window.NavidadCompanero?.asomar?.()||null; if(!masc) return;
      q('.pq-w').prepend(masc.nodo); document.body.classList.add('pq-vino'); masc.mirar(q('h3'));
    },30));
    if(campo&&window.matchMedia('(pointer:fine)').matches) q('textarea').focus();   // en el celular el teclado taparía la tarjeta
  });
}

// Si justo hay una pregunta abierta, el aviso espera a que la contesten (no se pierde)
export const contar=async o=>{ while(abierta) await turno; return preguntar({si:'Entendido',...o,no:null}); };
