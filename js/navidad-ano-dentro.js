// ── Año Nuevo (27 dic–4 ene) dentro de la app: «Terraza arriba» ──
// Sigue la escena del login («Pólvora en la terraza»): la app queda clara, como la tarjeta del login, y cada encabezado
// es una ventanita a la terraza de noche. Lleva el cielo con estrellas, el volcán y la ciudad encendida, pólvora de
// colores, la guirnalda de bombillos, la baranda de madera y la mesa con las 12 uvas, el frasco de estrellitas y la
// cajita de cohetillos. La mascota queda parada en la terraza.
// Al tocar el cielo del encabezado sale tu cohete y, al estallar, la mascota lo celebra (evento navidad:entorno
// «destello» en la pantalla, máx. cada 6 s), como en el login. Bajo el subtítulo, una cuenta regresiva con una
// estrellita: «Faltan N días para 2027», «Mañana empieza el 2027» y, del 1 al 4 de enero, «¡Feliz 2027!».
// Encabezados con título (.page-header, .dash-hero): terraza completa. Encabezados de herramientas del admin
// (.rg-hero, .pg-hero, .ps-hero): solo el cielo con pólvora, sin terraza, para no hacerlos más altos.
// Solo con html.nav-ano; al salir de la etapa o del tema se quita todo. Estilos en css/temas/navidad.css
// («Año Nuevo dentro de la app»).
// Rendimiento: lo fijo es SVG que se arma una vez por tamaño de encabezado. La pólvora va en un lienzo por encabezado
// a ~30 cuadros por segundo y resolución tope 1.25×, con un solo ciclo para todos. Corre solo para los encabezados
// a la vista, con la app en primer plano y sin «reposo» (25 s sin tocar). Con movimiento reducido no hay cohetes
// solos (los tuyos sí).
(function(){
  'use strict';
  var TERRAZA='.page-header,.dash-hero', CIELO='.rg-hero,.pg-hero,.ps-hero';
  var reducido=!!(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches);
  // «Reposo» compartido con js/navidad-dentro.js y js/navidad-casa-dentro.js (el primero que carga lo crea)
  var Rp=window.__nvReposo||(window.__nvReposo=(function(){
    var ult=Date.now(), quieto=false, subs=[], ESPERA=25000;
    function avisar(){ document.documentElement.classList.toggle('nv-reposo',quieto); subs.forEach(function(f){ try{ f(quieto); }catch(e){} }); }
    function tocar(){ ult=Date.now(); if(quieto){ quieto=false; avisar(); } }
    ['pointerdown','keydown','wheel','touchstart','scroll'].forEach(function(ev){ document.addEventListener(ev,tocar,{capture:true,passive:true}); });
    document.addEventListener('visibilitychange',function(){ if(!document.hidden) tocar(); });
    setInterval(function(){ if(!quieto&&!document.hidden&&Date.now()-ult>ESPERA){ quieto=true; avisar(); } },2000);
    return {quieto:function(){ return quieto; }, escuchar:function(f){ subs.push(f); }};
  })());
  var COLS=['#ff4a5a','#ffcf3a','#3ee08f','#4fb8ff','#ff7ad9','#ffffff'];
  var listo=false, pend=0, raf=0, ult=0, ultAviso=0, n=0, heroes=[], io=null, ro=null;

  function activo(){ return document.documentElement.classList.contains('nav-ano'); }
  function adentro(){ var a=document.querySelector('.screen.active'); return a&&(a.id==='employeeScreen'||a.id==='adminScreen')?a:null; }
  function semilla(s){ return function(){ s=(s*16807)%2147483647; return (s-1)/2147483646; }; }

  /* ── dibujos ── */
  // cielo con estrellas, el volcán (cima achatada y El Picacho) y la ciudad encendida a sus pies
  function cielo(w,h,terraza){ var R=semilla(5), s='', i, y=terraza?h-62:h*.86;
    for(i=0;i<w*h/900;i++) s+='<circle cx="'+(R()*w|0)+'" cy="'+(R()*y*.85|0)+'" r="'+(.4+R()*.8).toFixed(1)+'" fill="#fff" opacity="'+(.3+R()*.6).toFixed(2)+'"/>';
    s+='<path d="M-10 '+(y+10)+'C'+(w*.2).toFixed(0)+' '+(y-26)+' '+(w*.38).toFixed(0)+' '+(y-34)+' '+(w*.5).toFixed(0)+' '+(y-30)+'L'+(w*.58).toFixed(0)+' '+(y-36)+'C'+(w*.7).toFixed(0)+' '+(y-24)+' '+(w*.85).toFixed(0)+' '+(y-8)+' '+(w+10)+' '+(y+4)+'V'+h+'H-10Z" fill="#1d1236"/>';
    for(i=0;i<w/2.5;i++) s+='<circle cx="'+(R()*w).toFixed(0)+'" cy="'+(y+R()*16).toFixed(0)+'" r="'+(.5+R()*.8).toFixed(1)+'" fill="'+['#ffd27a','#ffb35c','#fff1c0'][i%3]+'" opacity="'+(.5+R()*.5).toFixed(2)+'"/>';
    return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+s+'</svg>'; }
  // la terraza: guirnalda de bombillos, baranda de madera y la mesa (en la franja de abajo, 80 px de alto)
  function terraza(w,id){ var s='', i, h=80, yb=h-26, nb=Math.max(6,Math.round(w/38)), mx=w*.5, my=yb-8, p='M0 '+(yb-34);
    for(i=0;i<nb;i++){ var x0=i*w/nb, x1=(i+1)*w/nb; p+='Q'+((x0+x1)/2).toFixed(1)+' '+(yb-20)+' '+x1.toFixed(1)+' '+(yb-34); }
    s+='<defs><radialGradient id="'+id+'"><stop offset="0" stop-color="#ffd98a" stop-opacity=".7"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>';
    s+='<rect x="0" y="'+(yb+6)+'" width="'+w+'" height="5" rx="2" fill="#6b3a24"/><rect x="0" y="'+(h-6)+'" width="'+w+'" height="6" fill="#4a2414"/>';
    for(i=0;i<=w/18;i++) s+='<rect x="'+(i*18+4)+'" y="'+(yb+10)+'" width="5" height="'+(h-yb-14)+'" rx="1.5" fill="#5a2c18"/>';
    s+='<path d="'+p+'" stroke="#2a1a22" stroke-width="1.3" fill="none"/>';
    for(i=0;i<nb;i++){ var x=((i+.5)*w/nb).toFixed(1); s+='<circle class="nvad-b" style="animation-delay:-'+(i%3*1.1).toFixed(1)+'s" cx="'+x+'" cy="'+(yb-22)+'" r="11" fill="url(#'+id+')"/><circle cx="'+x+'" cy="'+(yb-22)+'" r="4.2" fill="#fff0c4"/>'; }
    s+='<g transform="translate('+mx.toFixed(1)+' '+my+')"><path d="M-34 0h68l-4 9h-60z" fill="#fff8ee"/><path d="M-34 0q8 9 17 0q8 9 17 0q8 9 17 0q8 9 17 0" fill="#fff" stroke="#e7d9c8" stroke-width=".8"/>'+
      '<rect x="-28" y="9" width="3" height="20" fill="#4a2414"/><rect x="25" y="9" width="3" height="20" fill="#4a2414"/><ellipse cx="-14" cy="-3" rx="13" ry="4" fill="#dfe8f2"/>'+
      [[-20,-7,'#7a3fb0'],[-15,-9,'#6fc04a'],[-10,-7,'#7a3fb0'],[-17,-12,'#6fc04a'],[-12,-12,'#8a4fc0'],[-8,-10,'#6fc04a']].map(function(u){ return '<circle cx="'+u[0]+'" cy="'+u[1]+'" r="3" fill="'+u[2]+'"/>'; }).join('')+
      '<rect x="8" y="-20" width="11" height="20" rx="2" fill="rgba(220,235,250,.5)" stroke="rgba(255,255,255,.7)" stroke-width=".8"/>'+
      [10,13,16].map(function(x,j){ var t=x-3+j*3; return '<path d="M'+x+' -18L'+t+' -32" stroke="#a0a4ad" stroke-width="1"/><circle class="nvad-ch" style="animation-delay:-'+(j*.13).toFixed(2)+'s" cx="'+t+'" cy="-33" r="7" fill="#ffd35a" opacity=".3"/><circle cx="'+t+'" cy="-33" r="3.4" fill="#ffd35a"/>'; }).join('')+
      '<rect x="22" y="-7" width="10" height="7" rx="1" fill="#e8433a"/><rect x="22" y="-7" width="10" height="2" fill="#ffcf3a"/></g>';
    return '<svg viewBox="0 0 '+w+' '+h+'" preserveAspectRatio="none">'+s+'</svg>'; }
  var ESTRELLITA='<svg class="nvad-est" viewBox="0 0 58 70" aria-hidden="true"><path d="M29 22L29 70" stroke="#8a8f99" stroke-width="3" stroke-linecap="round"/><path d="M29 14L29 30" stroke="#d9d2c2" stroke-width="5" stroke-linecap="round"/><g class="nvad-gira">'+
    [0,40,80,120,160,200,240,280,320].map(function(a){ var r=a*Math.PI/180, l=11+(a%80?4:10); return '<path d="M'+(29+Math.cos(r)*3).toFixed(1)+' '+(14+Math.sin(r)*3).toFixed(1)+'L'+(29+Math.cos(r)*l).toFixed(1)+' '+(14+Math.sin(r)*l).toFixed(1)+'" stroke="#ffcf3a" stroke-width="2" stroke-linecap="round"/>'; }).join('')+
    '</g><g class="nvad-gira nvad-gira2">'+[20,100,180,260,340].map(function(a){ var r=a*Math.PI/180; return '<circle cx="'+(29+Math.cos(r)*14).toFixed(1)+'" cy="'+(14+Math.sin(r)*14).toFixed(1)+'" r="1.8" fill="#ff7a2e"/>'; }).join('')+'</g><circle cx="29" cy="14" r="5" fill="#fff3c0"/></svg>';
  // misma cuenta que el login (js/navidad.js), con la fecha real; en el Dashboard va en su propio renglón
  function cuenta(){ var d=new Date(), anio=d.getMonth()===11?d.getFullYear()+1:d.getFullYear();
    if(d.getMonth()!==11) return '¡Feliz <b>'+anio+'</b>!';
    var f=32-d.getDate(); return f===1?'Mañana empieza el <b>'+anio+'</b>':'Faltan <b>'+f+'</b> días para el <b>'+anio+'</b>'; }

  /* ── armar y quitar ── */
  function armar(h){
    var terr=h.matches(TERRAZA), w=Math.round(h.offsetWidth), hh=Math.round(h.offsetHeight), firma=w+'x'+hh;
    if(!w||!hh) return;
    var e=h._nvad;
    if(!e){ n++;
      h.classList.add('nvad-hero',terr?'nvad-terr':'nvad-cielo');
      h.insertAdjacentHTML('afterbegin','<span class="nvad-fondo" aria-hidden="true"></span><canvas class="nvad-pol" aria-hidden="true"></canvas>'+(terr?'<span class="nvad-esc" aria-hidden="true"></span>':''));
      if(terr){ var sub=h.querySelector('.ph-sub')||h.querySelector(':scope>.dash-hero-top'); if(sub) sub.insertAdjacentHTML('afterend','<div class="nvad-cuenta">'+ESTRELLITA+'<span>'+cuenta()+'</span></div>'); }
      e=h._nvad={h:h,terr:terr,id:'nvadG'+n,cv:h.querySelector(':scope>.nvad-pol'),firma:'',coh:[],part:[],prox:0,visto:!io,W:0,H:0};
      e.ctx=e.cv.getContext('2d');
      h.addEventListener('pointerdown',tocar);
      heroes.push(e); if(io) io.observe(h); if(ro) ro.observe(h);
      w=Math.round(h.offsetWidth); hh=Math.round(h.offsetHeight); firma=w+'x'+hh;   // la cuenta y el relleno cambian el alto
    }
    if(e.firma===firma) return; e.firma=firma;
    h.querySelector(':scope>.nvad-fondo').innerHTML=cielo(w,hh,terr);
    if(terr) h.querySelector(':scope>.nvad-esc').innerHTML=terraza(w,e.id);
    var k=Math.min(1.25,window.devicePixelRatio||1); e.W=w; e.H=hh; e.cv.width=Math.round(w*k); e.cv.height=Math.round(hh*k); e.ctx.setTransform(k,0,0,k,0,0);
  }
  function quitarUno(e){ var h=e.h; h.removeEventListener('pointerdown',tocar); if(io) io.unobserve(h); if(ro) ro.unobserve(h);
    h.querySelectorAll(':scope>.nvad-fondo,:scope>.nvad-pol,:scope>.nvad-esc').forEach(function(x){ x.remove(); });
    h.querySelectorAll('.nvad-cuenta').forEach(function(x){ x.remove(); });
    h.classList.remove('nvad-hero','nvad-terr','nvad-cielo'); delete h._nvad; }
  function decorar(){
    heroes=heroes.filter(function(e){ if(e.h.isConnected) return true; quitarUno(e); return false; });
    document.querySelectorAll('#employeeScreen .content,#adminScreen .content').forEach(function(c){
      c.querySelectorAll(TERRAZA+','+CIELO).forEach(armar); });
    andar();
  }
  function quitar(){ heroes.forEach(quitarUno); heroes=[]; if(raf){ cancelAnimationFrame(raf); raf=0; } }
  function pronto(){ clearTimeout(pend); pend=setTimeout(function(){ if(activo()) decorar(); },150); }
  function revisar(){ if(activo()){ listo=true; decorar(); } else if(listo){ listo=false; quitar(); } }

  /* ── pólvora ── */
  function lanzar(e,x,y){ e.coh.push({x:x!=null?x:e.W*(.08+Math.random()*.84),y:e.H,vy:-(e.H*.018+Math.random()*e.H*.008),top:y!=null?y:e.H*(.08+Math.random()*.32),c:COLS[Math.random()*COLS.length|0],tuyo:x!=null}); }
  function estallar(e,c){ var s=Math.random()<.3, num=c.tuyo?48:36, t=c.tuyo?.95:.75;
    for(var i=0;i<num;i++){ var a=i/num*6.283, v=(1.4+Math.random()*1.3)*t; e.part.push({x:c.x,y:c.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,v:1,c:Math.random()<.2?'#fff':c.c,g:(s?.04:.026)*t,d:s?.009:.017,r:1.5*t}); }
    if(c.tuyo){ var ahora=Date.now(), pant=adentro(); if(pant&&ahora-ultAviso>6000){ ultAviso=ahora; var b=e.h.getBoundingClientRect();
      pant.dispatchEvent(new CustomEvent('navidad:entorno',{detail:{kind:'destello',x:b.left+c.x,y:b.top+c.y}})); } } }
  function tocar(ev){ var e=this._nvad; if(!e||ev.button>0) return;
    if(ev.target.closest('button,a,input,select,textarea,label,[onclick],.nv-mascota,.nvad-cuenta')) return;
    var b=e.h.getBoundingClientRect(), x=ev.clientX-b.left, y=ev.clientY-b.top;
    if(e.terr&&y>e.H-70) return;   // la terraza no es cielo
    lanzar(e,x,Math.max(12,y)); andar(); }
  function vivos(){ return heroes.filter(function(e){ return e.visto&&e.h.offsetParent!==null; }); }
  function corre(){ return activo()&&!document.hidden&&!!adentro()&&!Rp.quieto(); }
  function andar(){ if(!raf&&corre()&&vivos().length) raf=requestAnimationFrame(cuadro); }
  function cuadro(ms){
    raf=0; if(!corre()) return;
    var L=vivos(), algo=false;
    L.forEach(function(e){ if(e.coh.length||e.part.length) algo=true; });
    if(!L.length||(reducido&&!algo)){ L.forEach(function(e){ e.ctx.clearRect(0,0,e.W,e.H); }); return; }
    raf=requestAnimationFrame(cuadro);
    if(ms-ult<32) return; ult=ms;   // ~30 cuadros por segundo
    L.forEach(function(e){ var x=e.ctx;
      x.globalCompositeOperation='destination-out'; x.fillStyle='rgba(0,0,0,.3)'; x.fillRect(0,0,e.W,e.H); x.globalCompositeOperation='lighter';
      if(!reducido&&ms>e.prox){ if(e.prox) lanzar(e); e.prox=ms+(e.terr?700:1100)+Math.random()*(e.terr?1200:1600); }
      e.coh=e.coh.filter(function(c){ c.y+=c.vy; c.vy*=.975; x.fillStyle='#ffe0a0'; x.fillRect(c.x-1,c.y,2,5); if(c.y<=c.top||c.vy>-.8){ estallar(e,c); return false; } return true; });
      e.part=e.part.filter(function(p){ p.x+=p.vx; p.y+=p.vy; p.vx*=.97; p.vy=p.vy*.97+p.g; p.v-=p.d; if(p.v<=0) return false; x.globalAlpha=p.v; x.fillStyle=p.c; x.beginPath(); x.arc(p.x,p.y,p.r,0,6.283); x.fill(); return true; });
      x.globalAlpha=1; x.globalCompositeOperation='source-over'; });
  }
  Rp.escuchar(function(q){ if(!q) andar(); });
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) andar(); });

  function iniciar(){
    if('IntersectionObserver' in window) io=new IntersectionObserver(function(es){ es.forEach(function(x){ var e=x.target._nvad; if(e) e.visto=x.isIntersecting; }); andar(); });
    else heroes.forEach(function(e){ e.visto=true; });
    if('ResizeObserver' in window) ro=new ResizeObserver(function(es){ es.forEach(function(x){ if(x.target._nvad&&activo()) armar(x.target); }); });
    new MutationObserver(revisar).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    // pantallas que se vuelven a pintar (encabezados nuevos) o cambio de pantalla: se revisa con calma
    new MutationObserver(function(){ if(listo) pronto(); }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    // la cuenta regresiva cambia a medianoche
    setInterval(function(){ if(!listo) return; var t=cuenta(); document.querySelectorAll('.nvad-cuenta>span').forEach(function(s){ if(s.innerHTML!==t) s.innerHTML=t; }); },60000);
    revisar();
  }
  /* ── «¡Listo, guardado!»: unos cohetes sobre el cielo del login mientras se ve el mensaje ── */
  var okAnim=0;
  function polvoraGuardado(o){ if(okAnim) cancelAnimationFrame(okAnim); o.querySelector('canvas.nvad-ok')?.remove();
    var cv=document.createElement('canvas'); cv.className='nvad-ok'; cv.setAttribute('aria-hidden','true'); o.insertBefore(cv,o.firstChild);
    var dpr=Math.min(window.devicePixelRatio||1,1.25), W=o.clientWidth, H=o.clientHeight; cv.width=W*dpr; cv.height=H*dpr;
    var x=cv.getContext('2d'); x.scale(dpr,dpr);
    var e={W:W,H:H,coh:[],part:[],h:o}, t0=0, ultC=0, salidas=reducido?[]:[0,200,520,820,1150,1500,1900,2300];
    if(reducido){ estallarQuieto(); return; }
    function estallarQuieto(){ for(var k=0;k<3;k++) estallarOk({x:W*(.25+k*.25),y:H*(.18+(k%2)*.08),c:COLS[(k*2)%COLS.length]});
      e.part.forEach(function(p){ var d=26*p.r; x.globalAlpha=.8; x.fillStyle=p.c; x.beginPath(); x.arc(p.x+p.vx*d,p.y+p.vy*d,p.r,0,6.283); x.fill(); }); x.globalAlpha=1; }
    function estallarOk(c){ var n=56; for(var i=0;i<n;i++){ var an=i/n*6.283, v=1.5+Math.random()*1.4; e.part.push({x:c.x,y:c.y,vx:Math.cos(an)*v,vy:Math.sin(an)*v,v:1,c:Math.random()<.2?'#fff':c.c,g:.03,d:.014,r:1.6}); } }
    function paso(ms){ if(!o.classList.contains('on')||!activo()){ cv.remove(); okAnim=0; return; }
      okAnim=requestAnimationFrame(paso); if(!t0) t0=ms; if(ms-ultC<32) return; ultC=ms;
      while(salidas.length&&ms-t0>salidas[0]){ salidas.shift(); var tp=H*(.08+Math.random()*.24); e.coh.push({x:W*(.12+Math.random()*.76),y:H,vy:-(H-tp)/(17+Math.random()*5),top:tp,c:COLS[Math.random()*COLS.length|0],tuyo:true}); }
      x.globalCompositeOperation='destination-out'; x.fillStyle='rgba(0,0,0,.28)'; x.fillRect(0,0,W,H); x.globalCompositeOperation='lighter';
      e.coh=e.coh.filter(function(c){ c.y+=c.vy; c.vy*=.985; x.fillStyle='#ffe0a0'; x.fillRect(c.x-1,c.y,2,8); if(c.y<=c.top||c.vy>-.8){ estallarOk(c); return false; } return true; });
      e.part=e.part.filter(function(p){ p.x+=p.vx*1.6; p.y+=p.vy*1.6; p.vx*=.97; p.vy=p.vy*.97+p.g; p.v-=p.d*.8; if(p.v<=0) return false; x.globalAlpha=p.v; x.fillStyle=p.c; x.beginPath(); x.arc(p.x,p.y,p.r*1.4,0,6.283); x.fill(); return true; });
      x.globalAlpha=1; x.globalCompositeOperation='source-over'; }
    okAnim=requestAnimationFrame(paso); }
  // #fxOk se vuelve a crear a veces (FX_OK_HTML): se vigila la clase «on» de cualquier .fx-ok
  new MutationObserver(function(ms){ if(!activo()) return; ms.forEach(function(m){ var o=m.target;
    if(o.classList&&o.classList.contains('fx-ok')&&o.classList.contains('on')&&!/(^|\s)on(\s|$)/.test(m.oldValue||'')) polvoraGuardado(o); }); })
    .observe(document.documentElement,{attributes:true,attributeFilter:['class'],attributeOldValue:true,subtree:true});
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
