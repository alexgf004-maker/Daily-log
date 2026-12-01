/* Navidad en casa · login: la tarjeta del usuario y el PIN con una idea navideña (html[data-nv-tarjeta]).
   - adviento: 24 puertitas arriba; las de días pasados abiertas con su sorpresa, la de hoy se abre al entrar.
   - ventana:  la ventana empañada de la casita; el saludo escrito con el dedo en el vaho y el dedo limpia el
               vidrio del campo que tocas; carámbanos arriba, nieve en el alféizar y una gota que escurre.
   - carta:    una hoja de cuaderno que sale de un sobre rojo: «Querido Santa:», renglones, letra manuscrita en
               tinta azul y un sello de lacre que se aplasta al presionar «Ingresar».
   Solo agrega piezas decorativas (.nvt) dentro de .login-form; quitar el atributo deja la tarjeta como estaba. */
(function(){
'use strict';
var ICONOS=[
  '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z" fill="#f2c45a"/>',                       // estrella
  '<rect x="4" y="9" width="16" height="11" rx="1.5" fill="#d4203a"/><rect x="10.5" y="9" width="3" height="11" fill="#f2c45a"/><path d="M12 9c-2-4-6-4-5-1s5 1 5 1 4 2 5-1-3-3-5 1" fill="none" stroke="#f2c45a" stroke-width="1.8"/>',   // regalo
  '<path d="M9 21V9a3.5 3.5 0 017 0" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round"/><path d="M9 21V9a3.5 3.5 0 017 0" fill="none" stroke="#d4203a" stroke-width="3.4" stroke-linecap="round" stroke-dasharray="2.4 2.6"/>',   // bastón
  '<path d="M12 4a6 6 0 016 6v5l2 2H4l2-2v-5a6 6 0 016-6z" fill="#f2c45a"/><circle cx="12" cy="19.5" r="2" fill="#c48d25"/>',   // campana
  '<path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9" stroke="#bfe6ff" stroke-width="2" stroke-linecap="round"/>',            // copo
  '<path d="M12 3l6 8h-3l4 6H5l4-6H6z" fill="#2f9a62"/><rect x="11" y="17" width="2" height="4" fill="#8a4c1c"/>',            // árbol
  '<path d="M8 3h7v9l3 3a3 3 0 01-4 4l-5-4a3 3 0 01-1-2z" fill="#d4203a"/><rect x="7.5" y="3" width="8" height="3" fill="#fff"/>',   // botita
  '<path d="M12 20s-7-4.3-7-9.5A3.9 3.9 0 0112 8a3.9 3.9 0 017 2.5C19 15.7 12 20 12 20z" fill="#ff5d73"/>'                     // corazón
];
function hoy(){ var d=new Date(); return d.getMonth()===11?d.getDate():0; }
function el(tag,cls,html){ var n=document.createElement(tag); n.className='nvt '+cls; if(html!=null) n.innerHTML=html; n.setAttribute('aria-hidden','true'); return n; }
function montar(){
  var root=document.documentElement, f=document.querySelector('#loginScreen .login-form'); if(!f) return;
  var op=root.dataset.nvTarjeta, clave=(op||'')+'|'+root.classList.contains('nav-casa');
  if(clave===f.dataset.nvtClave&&(!op||f.querySelector('.nvt'))) return;   // el html cambia de clase seguido: no rearmar si nada cambió
  f.dataset.nvtClave=clave;
  f.querySelectorAll('.nvt').forEach(function(n){ n.remove(); });
  if(!op||!root.classList.contains('nav-casa')) return;
  var hd=f.querySelector('.lg-hd');
  if(op==='adviento'){
    var d=hoy()||1, cal=el('div','nvt-cal');
    for(var i=1;i<=24;i++){
      var estado=i<d?'abierta':i===d?'hoy':'cerrada';
      cal.insertAdjacentHTML('beforeend','<span class="nvt-p '+estado+'"><i><svg viewBox="0 0 24 24">'+ICONOS[(i-1)%ICONOS.length]+'</svg></i><b>'+i+'</b></span>');
    }
    f.insertBefore(cal,hd);
    var btn=f.querySelector('.btn-login'); if(btn&&!btn.querySelector('.nvt-dia')) btn.appendChild(el('span','nvt-dia',String(d)));
  }
  else if(op==='ventana'){
    f.appendChild(el('span','nvt-carambanos'));
    f.appendChild(el('span','nvt-escarcha nvt-e1'));f.appendChild(el('span','nvt-escarcha nvt-e2'));
    f.appendChild(el('span','nvt-alfeizar'));
    f.appendChild(el('span','nvt-gota'));
  }
  else if(op==='carta'){
    f.insertBefore(el('div','nvt-querido','Querido Santa:'),hd);
    f.appendChild(el('span','nvt-sobre'));
    f.appendChild(el('span','nvt-sello','<svg viewBox="0 0 60 60"><defs><radialGradient id="nvtLacre" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#ff5b6b"/><stop offset=".55" stop-color="#c0142c"/><stop offset="1" stop-color="#7a0716"/></radialGradient></defs><path d="M30 3c5 0 6 4 10 5s8-1 10 3-1 7 1 11 5 6 3 10-6 4-7 8-2 9-6 10-7-2-11-1-8 6-12 4-3-6-7-8-8-2-9-6 3-7 2-11-4-8-1-11 7 0 10-3S25 3 30 3z" fill="url(#nvtLacre)"/><circle cx="30" cy="30" r="15" fill="none" stroke="rgba(80,0,10,.35)" stroke-width="1.6"/><text x="30" y="35.5" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="15" fill="rgba(70,0,10,.55)">IN</text></svg>'));
    var b2=f.querySelector('.btn-login'); if(b2&&!b2.dataset.nvtSello){ b2.dataset.nvtSello='1'; b2.addEventListener('pointerdown',function(){ var s=f.querySelector('.nvt-sello'); if(!s) return; s.classList.remove('nvt-aplasta'); void s.offsetWidth; s.classList.add('nvt-aplasta'); }); }
  }
}
// La ventana: el dedo limpia el vaho del campo que tocas
document.addEventListener('focusin',function(e){ var w=e.target.closest&&e.target.closest('#loginScreen .lg-wrap'); if(w&&document.documentElement.dataset.nvTarjeta==='ventana') w.classList.add('nvt-limpio'); });
function iniciar(){ montar(); new MutationObserver(montar).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-nv-tarjeta']}); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
window.__nvTarjeta=montar;
})();
