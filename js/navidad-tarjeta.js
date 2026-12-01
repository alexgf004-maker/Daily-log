/* Navidad en casa · login «Carta a Santa» (html[data-nv-tarjeta="carta"], estilos en css/temas/navidad.css):
   una hoja de cuaderno que sale de un sobre rojo: «Querido Santa:», renglones, letra manuscrita en tinta azul
   y un sello de lacre que se aplasta al presionar «Ingresar».
   Solo agrega piezas decorativas (.nvt) dentro de .login-form; quitar el atributo deja la tarjeta como estaba. */
(function(){
'use strict';
function el(tag,cls,html){ var n=document.createElement(tag); n.className='nvt '+cls; if(html!=null) n.innerHTML=html; n.setAttribute('aria-hidden','true'); return n; }
function montar(){
  var root=document.documentElement, f=document.querySelector('#loginScreen .login-form'); if(!f) return;
  var op=root.dataset.nvTarjeta, clave=(op||'')+'|'+root.classList.contains('nav-casa');
  if(clave===f.dataset.nvtClave&&(!op||f.querySelector('.nvt'))) return;   // el html cambia de clase seguido: no rearmar si nada cambió
  f.dataset.nvtClave=clave;
  f.querySelectorAll('.nvt').forEach(function(n){ n.remove(); });
  if(!op||!root.classList.contains('nav-casa')) return;
  var hd=f.querySelector('.lg-hd');
  if(op==='carta'){
    f.insertBefore(el('div','nvt-querido','Querido Santa:'),hd);
    f.appendChild(el('span','nvt-sobre'));
    f.appendChild(el('span','nvt-sello','<svg viewBox="0 0 60 60"><defs><radialGradient id="nvtLacre" cx="38%" cy="32%" r="70%"><stop offset="0" stop-color="#ff5b6b"/><stop offset=".55" stop-color="#c0142c"/><stop offset="1" stop-color="#7a0716"/></radialGradient></defs><path d="M30 3c5 0 6 4 10 5s8-1 10 3-1 7 1 11 5 6 3 10-6 4-7 8-2 9-6 10-7-2-11-1-8 6-12 4-3-6-7-8-8-2-9-6 3-7 2-11-4-8-1-11 7 0 10-3S25 3 30 3z" fill="url(#nvtLacre)"/><circle cx="30" cy="30" r="15" fill="none" stroke="rgba(80,0,10,.35)" stroke-width="1.6"/><text x="30" y="35.5" text-anchor="middle" font-family="Georgia,serif" font-weight="700" font-size="15" fill="rgba(70,0,10,.55)">IN</text></svg>'));
    var b2=f.querySelector('.btn-login'); if(b2&&!b2.dataset.nvtSello){ b2.dataset.nvtSello='1'; b2.addEventListener('pointerdown',function(){ var s=f.querySelector('.nvt-sello'); if(!s) return; s.classList.remove('nvt-aplasta'); void s.offsetWidth; s.classList.add('nvt-aplasta'); }); }
  }
}
function iniciar(){ montar(); new MutationObserver(montar).observe(document.documentElement,{attributes:true,attributeFilter:['class','data-nv-tarjeta']}); }
if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
window.__nvTarjeta=montar;
})();
