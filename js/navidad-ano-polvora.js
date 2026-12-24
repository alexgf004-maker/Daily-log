// ── Año Nuevo: motor de pólvora (lo usan los encabezados, Mi Marcaje y «¡Listo, guardado!») ──
// window.AnoPolvora.crear(ctx,W,H) da un «cielo» con: cohete({x0,y0,x,y,tipo,cols,dur,alEstallar}), estallar(x,y,op),
// paso(dt) (mueve y pinta; dt en ms), vivo(), luz() (destello actual 0–1, para iluminar el fondo), tam(W,H) y limpiar().
// Se ve bien porque: cada estrella deja una cola de luz (su recorrido), se pinta con un brillo prerenderizado (núcleo
// blanco y halo de su color) en modo «lighter», la esfera se proyecta desde 3D (más densa al centro, como la de verdad),
// cada estallido trae un destello que ilumina el cielo y un humo tenue, y al final las estrellas titilan y chisporrotean.
// Tipos de cohete: peonia, crisantemo (colas largas y chisporroteo), sauce (dorado que cae lento), anillo, doble
// (dos colores) y fallido (el de «llegué tarde»: pocas chispas que se caen y mucho humo).
// Física por tiempo (dt), así se ve igual a 30 o a 60 cuadros por segundo. Tope de partículas para celulares sencillos.
(function(){
  'use strict';
  var PALETA=['#ff4a5a','#ffcf3a','#3ee08f','#4fb8ff','#ff7ad9','#ff8a3c'];
  var ORO=['#ffd27a','#ffb347','#ffe9b0'];
  var TOPE=1100, spr={};
  // brillo prerenderizado por color: núcleo blanco, halo del color y orilla transparente
  function brillo(c){ if(spr[c]) return spr[c];
    var t=64, cv=document.createElement('canvas'); cv.width=cv.height=t; var x=cv.getContext('2d'), g=x.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);
    g.addColorStop(0,'rgba(255,255,255,1)'); g.addColorStop(.05,'rgba(255,250,240,.9)'); g.addColorStop(.13,c); g.addColorStop(.32,hexA(c,.45)); g.addColorStop(.6,hexA(c,.1)); g.addColorStop(1,hexA(c,0));
    x.fillStyle=g; x.fillRect(0,0,t,t); return (spr[c]=cv); }
  function halo(c){ var k='_f'+c; if(spr[k]) return spr[k]; var t=64, cv=document.createElement('canvas'); cv.width=cv.height=t; var x=cv.getContext('2d'), g=x.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);
    g.addColorStop(0,hexA(c,.7)); g.addColorStop(.35,hexA(c,.22)); g.addColorStop(1,hexA(c,0)); x.fillStyle=g; x.fillRect(0,0,t,t); return (spr[k]=cv); }
  function humoSpr(){ if(spr._h) return spr._h; var t=64, cv=document.createElement('canvas'); cv.width=cv.height=t; var x=cv.getContext('2d'), g=x.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);
    g.addColorStop(0,'rgba(170,155,200,.3)'); g.addColorStop(1,'rgba(190,175,215,0)'); x.fillStyle=g; x.fillRect(0,0,t,t); return (spr._h=cv); }
  function hexA(c,a){ var n=parseInt(c.slice(1),16); return 'rgba('+(n>>16)+','+(n>>8&255)+','+(n&255)+','+a+')'; }
  function al(a){ return a[Math.random()*a.length|0]; }

  function crear(ctx,W,H){
    var est=[], coh=[], fl=[], hu=[], luzAct=0;
    function escala(){ return Math.max(.45,Math.min(1.7,Math.min(W,H*1.6)/360)); }
    // ── partículas ──
    function estrella(x,y,vx,vy,o){ if(est.length>TOPE) return;
      est.push({x:x,y:y,vx:vx,vy:vy,c:o.c,dr:o.dr,g:o.g,vida:o.vida,ed:0,t:o.t||5,tr:[],s:o.s||1.6,tit:o.tit,chis:o.chis,cola:o.cola||1}); }
    function chispa(x,y,s){ if(est.length>TOPE) return;
      est.push({x:x,y:y,vx:(Math.random()-.5)*.9*s,vy:(Math.random()-.5)*.9*s,c:Math.random()<.6?'#fff6d8':'#ffd27a',dr:.9,g:.02,vida:250+Math.random()*350,ed:0,t:0,tr:[],s:.9,tit:2}); }
    function humo(x,y,s,mucho){ for(var i=0;i<(mucho?6:2);i++) hu.push({x:x+(Math.random()-.5)*30*s,y:y+(Math.random()-.5)*30*s,vx:(Math.random()-.5)*.2,vy:-.1-Math.random()*.12,r:(26+Math.random()*20)*s,ed:0,vida:2000+Math.random()*1000,a:mucho?.45:.18}); }
    // ── estallidos ──
    function estallar(x,y,op){ op=op||{}; var tipo=op.tipo||'peonia', s=(op.escala||1)*escala(), cols=op.cols||[al(PALETA)], i, n, V;
      var base={dr:.955,g:.04*s,vida:1250,t:10,s:1.5*Math.sqrt(s),tit:1};
      function esfera(n,V,o,cf){ for(var k=0;k<n;k++){ var u=Math.random()*2-1, th=Math.random()*6.283, r=Math.sqrt(1-u*u), v=V*(.9+Math.random()*.16);
        var c=cf?cf(k):(Math.random()<.08?'#ffffff':cols[k%cols.length]);
        estrella(x,y,Math.cos(th)*r*v,Math.sin(th)*r*v,{c:c,dr:o.dr,g:o.g,vida:o.vida*(.85+Math.random()*.3),t:o.t,s:o.s,tit:o.tit,chis:o.chis,cola:o.cola}); } }
      if(tipo==='peonia') esfera(Math.round(90*Math.min(1.2,s)),5*s,base);
      else if(tipo==='crisantemo') esfera(Math.round(100*Math.min(1.2,s)),5.2*s,{dr:.953,g:.038*s,vida:1450,t:16,s:base.s*.85,tit:1,chis:.6,cola:1.2});
      else if(tipo==='sauce'){ cols=ORO; esfera(Math.round(80*Math.min(1.2,s)),3.9*s,{dr:.972,g:.024*s,vida:2600,t:24,s:base.s*.8,tit:1,chis:.3,cola:1.1}); }
      else if(tipo==='anillo'){ n=Math.round(60*Math.min(1.2,s)); V=4.8*s; var a0=Math.random()*3.14, sq=.35+Math.random()*.45;
        for(i=0;i<n;i++){ var th=i/n*6.283, ex=Math.cos(th)*V, ey=Math.sin(th)*V*sq; estrella(x,y,ex*Math.cos(a0)-ey*Math.sin(a0),ex*Math.sin(a0)+ey*Math.cos(a0),{c:cols[0],dr:.955,g:base.g,vida:1300,t:8,s:base.s,tit:1}); }
        esfera(18,1.6*s,base,function(){ return cols[1]||'#ffffff'; }); }
      else if(tipo==='doble'){ esfera(Math.round(50*Math.min(1.2,s)),2.7*s,base,function(){ return cols[1]||'#ffffff'; }); esfera(Math.round(84*Math.min(1.2,s)),5.2*s,base,function(){ return cols[0]; }); }
      else if(tipo==='fallido'){ esfera(22,1.7*s,{dr:.94,g:.075*s,vida:900,t:5,s:base.s*.8,tit:1},function(){ return al(['#ff6a3c','#ff4a5a','#ffb08a']); }); }
      fl.push({x:x,y:y,r:(tipo==='fallido'?60:150)*s,ed:0,vida:tipo==='fallido'?160:260,c:tipo==='sauce'?'#ffd27a':cols[0]});
      humo(x,y,s,tipo==='fallido');
      if(op.alEstallar) op.alEstallar(x,y); }
    function cohete(op){ var s=escala(); coh.push({x0:op.x0,y0:op.y0,x:op.x,y:op.y,cx:op.x0,cy:op.y0,ed:0,dur:op.dur||(700+Math.random()*250),op:op,ond:(Math.random()-.5)*2,s:s,tr:[]}); }
    // ── mover y pintar ──
    function paso(dt){ var f=Math.min(3,dt/16.67), x=ctx, i;
      x.clearRect(0,0,W,H);
      // humo (normal), luego todo lo que brilla (lighter)
      x.globalCompositeOperation='source-over'; var hs=humoSpr();
      hu=hu.filter(function(h){ h.ed+=dt; if(h.ed>h.vida) return false; h.x+=h.vx*f; h.y+=h.vy*f; var k=h.ed/h.vida, r=h.r*(1+k*1.2); x.globalAlpha=h.a*(1-k)*(k<.15?k/.15:1); x.drawImage(hs,h.x-r,h.y-r,r*2,r*2); return true; });
      x.globalCompositeOperation='lighter'; luzAct=0;
      fl=fl.filter(function(q){ q.ed+=dt; if(q.ed>q.vida) return false; var k=1-q.ed/q.vida; luzAct=Math.max(luzAct,k); x.globalAlpha=k*k*.5; var b=halo(q.c); x.drawImage(b,q.x-q.r,q.y-q.r,q.r*2,q.r*2); return true; });
      coh=coh.filter(function(c){ c.ed+=dt; var k=Math.min(1,c.ed/c.dur), e=1-Math.pow(1-k,2.2), px=c.cx, py=c.cy;
        c.cx=c.x0+(c.x-c.x0)*e+Math.sin(k*9)*c.ond*(1-k)*2; c.cy=c.y0+(c.y-c.y0)*e;
        c.tr.push([c.cx,c.cy]); if(c.tr.length>9) c.tr.shift();
        // cola del cohete y chispitas que caen
        x.globalAlpha=.55; x.strokeStyle='#ffd9a0'; x.lineWidth=1.6*c.s; x.lineCap='round'; x.beginPath(); x.moveTo(c.tr[0][0],c.tr[0][1]); x.lineTo(c.cx,c.cy); x.stroke();
        if(est.length<TOPE&&Math.random()<.9) est.push({x:c.cx,y:c.cy,vx:(Math.random()-.5)*.7,vy:.4+Math.random()*.8,c:'#ffb347',dr:.94,g:.03,vida:380,ed:0,t:2,tr:[],s:.8,tit:0});
        x.globalAlpha=1; var b=brillo('#ffe2b0'), r=7*c.s; x.drawImage(b,c.cx-r,c.cy-r,r*2,r*2);
        if(k>=1){ estallar(c.cx,c.cy,c.op); return false; } return true; });
      est=est.filter(function(p){ p.ed+=dt; if(p.ed>p.vida){ if(p.chis&&Math.random()<p.chis) for(i=0;i<2;i++) chispa(p.x,p.y,escala()); return false; }
        var d=Math.pow(p.dr,f); p.vx*=d; p.vy=p.vy*d+p.g*f; p.x+=p.vx*f; p.y+=p.vy*f;
        if(p.t){ p.tr.push(p.x,p.y); if(p.tr.length>p.t*2) p.tr.splice(0,2); }
        var k=p.ed/p.vida, a=1-k*k*k;
        if(p.tit===1&&k>.62) a*=Math.random()<.45?.25:1; else if(p.tit===2) a*=Math.random()<.5?.15:1;
        if(a<=0) return true;
        if(p.t&&p.tr.length>3){ x.strokeStyle=p.c; x.lineCap='round';
          x.globalAlpha=a*.32*p.cola; x.lineWidth=p.s*.8; x.beginPath(); x.moveTo(p.tr[0],p.tr[1]); x.lineTo(p.x,p.y); x.stroke();
          var m=(p.tr.length>>1)&~1; x.globalAlpha=a*.7*p.cola; x.lineWidth=p.s*1.1; x.beginPath(); x.moveTo(p.tr[m],p.tr[m+1]); x.lineTo(p.x,p.y); x.stroke(); }
        x.globalAlpha=a; var b=brillo(p.c), r=p.s*(2.2+1.4*(1-k)); x.drawImage(b,p.x-r,p.y-r,r*2,r*2); return true; });
      x.globalAlpha=1; x.globalCompositeOperation='source-over';
      return vivo(); }
    function vivo(){ return !!(est.length||coh.length||fl.length||hu.length); }
    return {cohete:cohete,estallar:estallar,paso:paso,vivo:vivo,luz:function(){ return luzAct; },
      tam:function(w,h){ W=w; H=h; }, limpiar:function(){ est=[]; coh=[]; fl=[]; hu=[]; ctx.clearRect(0,0,W,H); },
      cuantos:function(){ return est.length; }};
  }
  // un tipo al azar con su paleta (los automáticos de los encabezados)
  function alAzar(){ var r=Math.random(), c1=al(PALETA), c2=al(PALETA);
    return {tipo:r<.34?'peonia':r<.56?'crisantemo':r<.72?'sauce':r<.86?'anillo':'doble',cols:[c1,c2===c1?'#ffffff':c2]}; }
  window.AnoPolvora={crear:crear,alAzar:alAzar,PALETA:PALETA};
})();
