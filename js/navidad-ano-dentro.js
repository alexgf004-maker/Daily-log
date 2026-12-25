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
  var listo=false, pend=0, raf=0, ult=0, ultAviso=0, n=0, heroes=[], io=null, ro=null;

  function activo(){ return document.documentElement.classList.contains('nav-ano'); }
  function adentro(){ var a=document.querySelector('.screen.active'); return a&&(a.id==='employeeScreen'||a.id==='adminScreen')?a:null; }
  function semilla(s){ return function(){ s=(s*16807)%2147483647; return (s-1)/2147483646; }; }

  /* ── dibujos ── */
  // cielo con estrellas, el volcán (cima achatada y El Picacho) y la ciudad encendida a sus pies
  // zonas: lo que se lee en el encabezado; ahí no van estrellas ni luces (una junto a una letra parecía un punto o una tilde)
  function cielo(w,h,terraza,zonas){ var R=semilla(5), s='', i, y=terraza?h-62:h*.86;
    function libre(cx,cy){ return !zonas.some(function(z){ return cx>z[0]&&cx<z[2]&&cy>z[1]&&cy<z[3]; }); }
    for(i=0;i<w*h/900;i++){ var ex=R()*w|0, ey=R()*y*.85|0, er=(.4+R()*.8).toFixed(1), eo=(.3+R()*.6).toFixed(2); if(libre(ex,ey)) s+='<circle cx="'+ex+'" cy="'+ey+'" r="'+er+'" fill="#fff" opacity="'+eo+'"/>'; }
    s+='<path d="M-10 '+(y+10)+'C'+(w*.2).toFixed(0)+' '+(y-26)+' '+(w*.38).toFixed(0)+' '+(y-34)+' '+(w*.5).toFixed(0)+' '+(y-30)+'L'+(w*.58).toFixed(0)+' '+(y-36)+'C'+(w*.7).toFixed(0)+' '+(y-24)+' '+(w*.85).toFixed(0)+' '+(y-8)+' '+(w+10)+' '+(y+4)+'V'+h+'H-10Z" fill="#1d1236"/>';
    for(i=0;i<w/2.5;i++){ var lx=R()*w, ly=y+R()*16, lr=(.5+R()*.8).toFixed(1), lo=(.5+R()*.5).toFixed(2); if(libre(lx,ly)) s+='<circle cx="'+lx.toFixed(0)+'" cy="'+ly.toFixed(0)+'" r="'+lr+'" fill="'+['#ffd27a','#ffb35c','#fff1c0'][i%3]+'" opacity="'+lo+'"/>'; }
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

  // recuadros de los textos y botones del encabezado, en coordenadas del propio encabezado
  function zonasTexto(h){ var b=h.getBoundingClientRect(), z=[], r=document.createRange();
    function meter(c){ if(c.width) z.push([c.left-b.left-5,c.top-b.top-2,c.right-b.left+5,c.bottom-b.top+2]); }
    h.querySelectorAll('*').forEach(function(el){ if(el.closest('.nvad-fondo,.nvad-pol,.nvad-esc,.nv-mascota,svg,canvas')) return;
      if(/^(BUTTON|INPUT|SELECT)$/.test(el.tagName)){ meter(el.getBoundingClientRect()); return; }
      for(var n=el.firstChild;n;n=n.nextSibling) if(n.nodeType===3&&n.nodeValue.trim()){ r.selectNodeContents(n); [].forEach.call(r.getClientRects(),meter); } });
    return z; }

  /* ── armar y quitar ── */
  function armar(h){
    var terr=h.matches(TERRAZA), w=Math.round(h.offsetWidth), hh=Math.round(h.offsetHeight), firma=w+'x'+hh;
    if(!w||!hh) return;
    var e=h._nvad;
    if(!e){ n++;
      h.classList.add('nvad-hero',terr?'nvad-terr':'nvad-cielo');
      h.insertAdjacentHTML('afterbegin','<span class="nvad-fondo" aria-hidden="true"></span><canvas class="nvad-pol" aria-hidden="true"></canvas>'+(terr?'<span class="nvad-esc" aria-hidden="true"></span>':''));
      if(terr){ var sub=h.querySelector('.ph-sub')||h.querySelector(':scope>.dash-hero-top'); if(sub) sub.insertAdjacentHTML('afterend','<div class="nvad-cuenta">'+ESTRELLITA+'<span>'+cuenta()+'</span></div>'); }
      e=h._nvad={h:h,terr:terr,id:'nvadG'+n,cv:h.querySelector(':scope>.nvad-pol'),firma:'',P:null,prox:0,visto:!io,W:0,H:0};
      e.ctx=e.cv.getContext('2d');
      h.addEventListener('pointerdown',tocar);
      heroes.push(e); if(io) io.observe(h); if(ro) ro.observe(h);
      w=Math.round(h.offsetWidth); hh=Math.round(h.offsetHeight); firma=w+'x'+hh;   // la cuenta y el relleno cambian el alto
    }
    if(e.firma===firma) return; e.firma=firma;
    h.querySelector(':scope>.nvad-fondo').innerHTML=cielo(w,hh,terr,zonasTexto(h));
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
  function falta(){ var a=adentro(); return !!a&&activo()&&[].some.call(a.querySelectorAll(TERRAZA+','+CIELO),function(h){ return !h._nvad&&h.offsetWidth>0; }); }
  function pronto(){ clearTimeout(pend); pend=setTimeout(function(){ if(activo()) decorar(); },150); }
  function revisar(){ if(activo()){ listo=true; decorar(); } else if(listo){ listo=false; quitar(); } }

  /* ── pólvora (motor en js/navidad-ano-polvora.js) ── */
  var AP=window.AnoPolvora;
  function cieloDe(e){ if(!e.P||e.PW!==e.W||e.PH!==e.H){ if(e.P) e.P.tam(e.W,e.H); else e.P=AP.crear(e.ctx,e.W,e.H); e.PW=e.W; e.PH=e.H; } return e.P; }
  // dónde termina el texto del encabezado (título, subtítulo, «Faltan…», botones): los cohetes solos estallan a su
  // derecha para no tapar lo que se lee; se mide de nuevo cada 3 s por si cambió el texto o el ancho
  function finTexto(e){ var ahora=Date.now(); if(e.ftT&&ahora-e.ftT<3000) return e.ft; e.ftT=ahora;
    var b=e.h.getBoundingClientRect(), der=0;
    e.h.querySelectorAll('*').forEach(function(el){ if(el.closest('.nvad-fondo,.nvad-pol,.nvad-esc,.nv-mascota,svg,canvas')) return;
      var t=false; for(var n=el.firstChild;n;n=n.nextSibling) if(n.nodeType===3&&n.nodeValue.trim()){ t=true; break; }
      if(!t&&!/^(BUTTON|INPUT|SELECT)$/.test(el.tagName)) return;
      var r=el.getBoundingClientRect(); if(!r.width||r.top-b.top>e.H*.62) return;
      var rg=document.createRange(); try{ rg.selectNodeContents(el); var rr=rg.getBoundingClientRect(); if(rr.width) r=rr; }catch(_){}
      der=Math.max(der,r.right-b.left); });
    return e.ft=der; }
  function xLibre(e){ var d=finTexto(e)+40, fin=e.W*.94; return fin-d>e.W*.18?d+Math.random()*(fin-d):e.W*(.1+Math.random()*.8); }
  function lanzar(e,x,y){ if(!AP) return; var P=cieloDe(e), tuyo=x!=null, az=AP.alAzar(), tx=tuyo?x:xLibre(e);
    var ty=tuyo?y:e.H*(.14+Math.random()*(e.terr?.28:.22));
    P.cohete({x0:tx+(Math.random()-.5)*30,y0:e.H+4,x:tx,y:ty,tipo:az.tipo,cols:az.cols,escala:Math.max(.45,Math.min(.9,e.H/320))*(tuyo?1.15:1),dur:tuyo?560:650+Math.random()*300,
      alEstallar:tuyo?function(cx,cy){ var ahora=Date.now(), pant=adentro(); if(pant&&ahora-ultAviso>6000){ ultAviso=ahora; var b=e.h.getBoundingClientRect();
        pant.dispatchEvent(new CustomEvent('navidad:entorno',{detail:{kind:'destello',x:b.left+cx,y:b.top+cy}})); } }:null}); }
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
    L.forEach(function(e){ if(e.P&&e.P.vivo()) algo=true; });
    if(!L.length||(reducido&&!algo)){ L.forEach(function(e){ if(e.P) e.P.limpiar(); }); return; }
    raf=requestAnimationFrame(cuadro);
    if(ms-ult<32) return; var dt=Math.min(70,ult?ms-ult:33); ult=ms;   // ~30 cuadros por segundo
    L.forEach(function(e){
      if(!reducido&&ms>e.prox){ if(e.prox) lanzar(e); e.prox=ms+(e.terr?900:1300)+Math.random()*(e.terr?1400:1800); }
      if(e.P) e.P.paso(dt); });
  }
  Rp.escuchar(function(q){ if(!q) andar(); });
  document.addEventListener('visibilitychange',function(){ if(!document.hidden) andar(); });

  function iniciar(){
    if('IntersectionObserver' in window) io=new IntersectionObserver(function(es){ es.forEach(function(x){ var e=x.target._nvad; if(e) e.visto=x.isIntersecting; }); andar(); });
    else heroes.forEach(function(e){ e.visto=true; });
    if('ResizeObserver' in window) ro=new ResizeObserver(function(es){ es.forEach(function(x){ if(x.target._nvad&&activo()) armar(x.target); }); });
    new MutationObserver(revisar).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
    // pantallas que se vuelven a pintar (encabezados nuevos) o cambio de pantalla: un encabezado nuevo a la vista se decora en
    // ese mismo cuadro (antes salía liso y crecía al ponerle la terraza): se mira cuando la app avisa ('innova:vista')
    // y, si no, una vez por cuadro (en cada cambio trababa los teléfonos medianos)
    var cuadro=0, mirar=function(e){ if(listo&&(e&&e.detail&&e.detail.armada||falta())){ clearTimeout(pend); decorar(); } };
    new MutationObserver(function(){ if(!listo) return; pronto(); if(!cuadro) cuadro=requestAnimationFrame(function(){ cuadro=0; mirar(); }); }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});
    document.addEventListener('innova:vista',mirar);
    // la cuenta regresiva cambia a medianoche
    setInterval(function(){ if(!listo) return; var t=cuenta(); document.querySelectorAll('.nvad-cuenta>span').forEach(function(s){ if(s.innerHTML!==t) s.innerHTML=t; }); },60000);
    revisar();
  }
  /* ── un show corto: una lista de cohetes [ms, x, y, tipo, colores, escala, duración, alEstallar] sobre un lienzo ── */
  function show(cv,W,Hh,lista,fin,luz){ var dpr=Math.min(window.devicePixelRatio||1,2); cv.width=Math.round(W*dpr); cv.height=Math.round(Hh*dpr);
    var x=cv.getContext('2d'); x.setTransform(dpr,0,0,dpr,0,0); var P=AP.crear(x,W,Hh), t0=0, u=0, id=0, q=lista.slice();
    if(reducido){ q.forEach(function(c){ P.estallar(c[1],c[2],{tipo:c[3],cols:c[4],escala:c[5]}); if(c[7]) c[7](); }); for(var k=0;k<22;k++) P.paso(16); return function(){}; }
    function f(ms){ if(!t0) t0=u=ms; var dt=Math.min(50,ms-u); u=ms; var t=ms-t0;
      while(q.length&&t>=q[0][0]){ var c=q.shift(); P.cohete({x0:c[1]+(Math.random()-.5)*40,y0:Hh+6,x:c[1],y:c[2],tipo:c[3],cols:c[4],escala:c[5],dur:c[6],alEstallar:c[7]}); }
      P.paso(dt); if(luz) luz.style.opacity=(P.luz()*.6).toFixed(2);
      if(fin(t)||(!q.length&&!P.vivo())){ x.clearRect(0,0,W,Hh); return; } id=requestAnimationFrame(f); }
    id=requestAnimationFrame(f); return function(){ cancelAnimationFrame(id); }; }

  /* ── «¡Listo, guardado!»: el cielo del login con un show de pólvora mientras se lee el mensaje ── */
  var paraOk=null;
  function polvoraGuardado(o){ if(!AP) return; if(paraOk) paraOk(); o.querySelectorAll('canvas.nvad-ok,.nvad-okluz').forEach(function(z){ z.remove(); });
    var luz=document.createElement('span'); luz.className='nvad-okluz'; luz.setAttribute('aria-hidden','true');
    var cv=document.createElement('canvas'); cv.className='nvad-ok'; cv.setAttribute('aria-hidden','true'); o.insertBefore(cv,o.firstChild); o.insertBefore(luz,cv);
    var W=o.clientWidth, Hh=o.clientHeight, ci=o.querySelector('.fx-ok-circ'), cy=ci?ci.getBoundingClientRect().top-o.getBoundingClientRect().top:Hh*.4, A=AP.PALETA;
    var arr=Math.max(Hh*.08,cy-150);
    paraOk=show(cv,W,Hh,[
      [0,W*.5,arr+40,'crisantemo',['#ffcf3a','#ffffff'],1,620],
      [260,W*.8,arr+70,'peonia',[A[4],A[1]],.85,640],
      [480,W*.2,arr+60,'anillo',[A[3],'#ffffff'],.8,620],
      [820,W*.55,arr-10,'sauce',null,1,700],
      [1200,W*.28,arr+110,'doble',[A[2],A[1]],.8,640],[1250,W*.74,arr+120,'peonia',[A[0],'#ffffff'],.8,640],
      [1700,W*.15,arr+20,'peonia',[A[5]],.6,560],[1780,W*.42,arr,'peonia',[A[3]],.6,560],[1860,W*.66,arr+30,'peonia',[A[4]],.6,560],[1940,W*.88,arr+10,'crisantemo',[A[1],'#ffffff'],.7,560],
      [2350,W*.3,arr-5,'sauce',null,.8,640],[2420,W*.7,arr+5,'sauce',null,.8,640]
    ],function(){ return !o.classList.contains('on')||!activo(); },luz); }

  /* ── Mi Marcaje: al marcar, la tarjeta se vuelve noche un momento y tu marca sale de un cohete ── */
  function dotMarcaje(tono){ var c=tono==='mal'?'#ef4444':'#10b981', g=tono==='mal'?'#ffb08a':'#ffe08a', r='';
    for(var i=0;i<12;i++){ var a=i*Math.PI/6, l=i%2?20:22.5; r+='<line x1="'+(22+Math.cos(a)*15).toFixed(1)+'" y1="'+(22+Math.sin(a)*15).toFixed(1)+'" x2="'+(22+Math.cos(a)*l).toFixed(1)+'" y2="'+(22+Math.sin(a)*l).toFixed(1)+'"/>'; }
    return '<svg width="44" height="44" viewBox="0 0 44 44" aria-hidden="true"><g class="ray" stroke="'+g+'" stroke-width="2.2" stroke-linecap="round">'+r+'</g><circle cx="22" cy="22" r="12.5" fill="'+c+'"/><circle cx="18" cy="18" r="4" fill="#fff" opacity=".35"/>'+
      (tono==='mal'?'<path d="M22 15.5v7.5M22 27v.5" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/>':'<path d="M16.5 22.5l3.8 3.8 7.2-7.6" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>')+'</svg>'; }
  // la animación vive en js/navidad-ano-hora.js («La hora en pólvora»): mecha, mortero y tu hora escrita con chispas
  function llegada(card,pt,op){ if(!card||!pt) return; var d=pt.querySelector('.mk3-dot'), tarde=!!(op&&op.tarde);
    function listo(){ d&&d.classList.add('va'); pt.classList.add('va'); }
    if(!activo()||!window.AnoHora||reducido||!d){ listo(); return; }
    window.AnoHora.llegada(card,pt,{tarde:tarde,listo:listo}); }
  window.__anoMarcaje={dot:dotMarcaje,llegada:llegada};

  // «¡Listo, guardado!»: «La hora en pólvora» (o, con movimiento reducido, unos estallidos quietos)
  var paraHora=null;
  new MutationObserver(function(ms){ ms.forEach(function(m){ var o=m.target; if(!o.classList||!o.classList.contains('fx-ok')) return;
    var on=o.classList.contains('on'), antes=/(^|\s)on(\s|$)/.test(m.oldValue||'');
    if(on&&!antes&&activo()){ if(paraHora){ paraHora(); paraHora=null; }
      if(window.AnoHora&&!reducido) paraHora=window.AnoHora.guardado(o); else polvoraGuardado(o); }
    if(!on&&antes&&paraHora){ var p=paraHora; setTimeout(function(){ if(!o.classList.contains('on')&&paraHora===p){ p(); paraHora=null; } },400); } }); })
    .observe(document.documentElement,{attributes:true,attributeFilter:['class'],attributeOldValue:true,subtree:true});
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',iniciar); else iniciar();
})();
