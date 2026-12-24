/* Año Nuevo «La hora en pólvora»: animaciones de Mi Marcaje y de «¡Listo, guardado!».
   Al marcar: se prende una mecha en la terraza, dispara el mortero y las chispas del cohete forman tu hora en el cielo;
   luego se derriten en escarcha. Tarde: la mecha se traba y la hora sale en rojo, cayéndose.
   Al guardar: tres morteros disparan y sus chispas arman el círculo con la palomita; después, el remate de cohetes.
   Usa el motor window.AnoPolvora (js/navidad-ano-polvora.js). Lo llama js/navidad-ano-dentro.js (window.AnoHora). */
(function(){ 'use strict';
var AP=window.AnoPolvora; if(!AP) return;
var K={}, FUENTE=function(px){ return '800 '+px+'px '+getComputedStyle(document.body).fontFamily; };
K.cl=function(v,a,b){ return v<a?a:v>b?b:v; };
K.DPR=Math.min(window.devicePixelRatio||1,2);
K.ease={o3:function(t){ return 1-Math.pow(1-t,3); },io:function(t){ return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2; },
  back:function(t){ var c1=1.9,c3=c1+1; return 1+c3*Math.pow(t-1,3)+c1*Math.pow(t-1,2); },o5:function(t){ return 1-Math.pow(1-t,5); }};
K.cl=function(v,a,b){ return v<a?a:v>b?b:v; };
K.DPR=Math.min(window.devicePixelRatio||1,2);
K.lienzo=function(padre,W,H,z){ var c=document.createElement('canvas'); c.style.cssText='position:absolute;left:0;top:0;width:'+W+'px;height:'+H+'px;pointer-events:none'+(z!=null?';z-index:'+z:'');
  c.width=Math.round(W*K.DPR); c.height=Math.round(H*K.DPR); var x=c.getContext('2d'); x.setTransform(K.DPR,0,0,K.DPR,0,0); padre.appendChild(c); return x; };
K.bucle=function(fn){ var t0=0,u=0,id=0,vivo=true; function f(ms){ if(!vivo) return; if(!t0) t0=u=ms; var dt=Math.min(50,ms-u); u=ms; if(fn(ms-t0,dt)===false){ vivo=false; return; } id=requestAnimationFrame(f); } id=requestAnimationFrame(f); return function(){ vivo=false; cancelAnimationFrame(id); }; };
var spr={};
K.brillo=function(c){ if(spr[c]) return spr[c]; var t=64, cv=document.createElement('canvas'); cv.width=cv.height=t; var x=cv.getContext('2d'), g=x.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);
  var n=parseInt(c.slice(1),16), r=n>>16, gg=n>>8&255, b=n&255, a=function(v){ return 'rgba('+r+','+gg+','+b+','+v+')'; };
  g.addColorStop(0,'#fff'); g.addColorStop(.06,'rgba(255,250,240,.9)'); g.addColorStop(.14,c); g.addColorStop(.32,a(.45)); g.addColorStop(.6,a(.1)); g.addColorStop(1,a(0)); x.fillStyle=g; x.fillRect(0,0,t,t); return (spr[c]=cv); };
K.humoSpr=function(){ if(spr._h) return spr._h; var t=64, cv=document.createElement('canvas'); cv.width=cv.height=t; var x=cv.getContext('2d'), g=x.createRadialGradient(t/2,t/2,0,t/2,t/2,t/2);
  g.addColorStop(0,'rgba(175,160,205,.5)'); g.addColorStop(1,'rgba(175,160,205,0)'); x.fillStyle=g; x.fillRect(0,0,t,t); return (spr._h=cv); };
// puntos de un dibujo (para que las partículas formen letras o figuras)
K.puntos=function(W,H,dibuja,paso,max){ var c=document.createElement('canvas'); c.width=W; c.height=H; var x=c.getContext('2d'); dibuja(x);
  var d=x.getImageData(0,0,W,H).data, p=[]; for(var y=0;y<H;y+=paso) for(var i=0;i<W;i+=paso) if(d[(y*W+i)*4+3]>140) p.push([i+(Math.random()-.5)*paso*.6,y+(Math.random()-.5)*paso*.6]);
  for(var k=p.length-1;k>0;k--){ var j=Math.random()*(k+1)|0, t=p[k]; p[k]=p[j]; p[j]=t; } return max&&p.length>max?p.slice(0,max):p; };
// chispas de estrellita/mecha: rayitas que se apagan, algunas se parten en dos (chisporroteo)
K.Chispas=function(x){ var L=[]; return {
  soltar:function(px,py,n,o){ o=o||{}; for(var i=0;i<n;i++){ var a=(o.ang!=null?o.ang+(Math.random()-.5)*(o.ab||6.283):Math.random()*6.283), v=(o.v||2)*(.4+Math.random()*.9);
    L.push({x:px,y:py,vx:Math.cos(a)*v,vy:Math.sin(a)*v,ed:0,vida:(o.vida||420)*(.5+Math.random()*.8),c:o.cols?o.cols[Math.random()*o.cols.length|0]:'#ffd27a',parte:o.parte!=null?o.parte:.25,g:o.g!=null?o.g:.05,w:o.w||1.3}); } },
  paso:function(dt){ var f=dt/16.67, nuevos=[]; x.globalCompositeOperation='lighter'; x.lineCap='round';
    L=L.filter(function(s){ s.ed+=dt; var k=s.ed/s.vida; if(k>=1) return false; if(s.parte&&!s.hijo&&k>.45&&Math.random()<s.parte*f*.2){ for(var j=0;j<2;j++){ var a=Math.atan2(s.vy,s.vx)+(Math.random()-.5)*1.6, v=Math.hypot(s.vx,s.vy)*.8; nuevos.push({x:s.x,y:s.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,ed:0,vida:s.vida*.4,c:s.c,parte:0,g:s.g,w:s.w*.8,hijo:1}); } s.ed=s.vida; return false; }
      var ox=s.x, oy=s.y; s.vx*=Math.pow(.95,f); s.vy=s.vy*Math.pow(.95,f)+s.g*f; s.x+=s.vx*f; s.y+=s.vy*f;
      x.globalAlpha=1-k; x.strokeStyle=s.c; x.lineWidth=s.w; x.beginPath(); x.moveTo(ox-s.vx*2,oy-s.vy*2); x.lineTo(s.x,s.y); x.stroke(); return true; });
    L=L.concat(nuevos); x.globalAlpha=1; x.globalCompositeOperation='source-over'; return L.length; }, cuantas:function(){ return L.length; }}; };
// humo
K.Humo=function(x){ var L=[]; return { soltar:function(px,py,n,r,a){ for(var i=0;i<n;i++) L.push({x:px+(Math.random()-.5)*r,y:py+(Math.random()-.5)*r*.5,vx:(Math.random()-.5)*.3,vy:-.15-Math.random()*.25,r:r*(.6+Math.random()*.6),ed:0,vida:1500+Math.random()*1000,a:a||.45}); },
  paso:function(dt){ var f=dt/16.67, s=K.humoSpr(); L=L.filter(function(h){ h.ed+=dt; var k=h.ed/h.vida; if(k>=1) return false; h.x+=h.vx*f; h.y+=h.vy*f; var r=h.r*(1+k*1.4); x.globalAlpha=h.a*(1-k)*(k<.12?k/.12:1); x.drawImage(s,h.x-r,h.y-r,r*2,r*2); return true; }); x.globalAlpha=1; }}; };
// la noche sobre la tarjeta de Mi Marcaje (cielo del login con estrellas)
K.estrellas=function(W,H,n,yMax){ var s='', i; for(i=0;i<n;i++){ var tw=Math.random()<.25; s+='<circle'+(tw?' class="nvh-tw" style="animation-delay:-'+(Math.random()*2).toFixed(1)+'s"':'')+' cx="'+(Math.random()*W).toFixed(1)+'" cy="'+(Math.random()*yMax).toFixed(1)+'" r="'+(.4+Math.random()*.9).toFixed(1)+'" fill="#fff" opacity="'+(.35+Math.random()*.6).toFixed(2)+'"/>'; } return s; };
K.noche=function(card){ card.querySelectorAll('.nvh-noche').forEach(function(z){ z.remove(); }); card.classList.add('nvad-mk');
  var n=document.createElement('div'); n.className='nvh-noche'; n.setAttribute('aria-hidden','true'); card.appendChild(n); requestAnimationFrame(function(){ n.classList.add('on'); });
  return {el:n,W:card.clientWidth,H:card.clientHeight,cerrar:function(ms){ setTimeout(function(){ n.classList.remove('on'); setTimeout(function(){ n.remove(); card.classList.remove('nvad-mk'); },500); },ms); }}; };
function cielo(W,H,yh){ var s=K.estrellas(W,H,Math.round(W*H/700),yh*.8);
  s+='<path d="M-10 '+(yh+8)+'C'+W*.22+' '+(yh-22)+' '+W*.4+' '+(yh-30)+' '+W*.52+' '+(yh-26)+'L'+W*.6+' '+(yh-31)+'C'+W*.72+' '+(yh-20)+' '+W*.86+' '+(yh-6)+' '+(W+10)+' '+(yh+3)+'V'+H+'H-10Z" fill="#1b1135"/>';
  for(var i=0;i<W/3;i++) s+='<circle cx="'+(Math.random()*W).toFixed(0)+'" cy="'+(yh+Math.random()*14).toFixed(0)+'" r="'+(.5+Math.random()*.7).toFixed(1)+'" fill="'+['#ffd27a','#ffb35c','#fff1c0'][i%3]+'" opacity="'+(.45+Math.random()*.5).toFixed(2)+'"/>';
  return '<svg viewBox="0 0 '+W+' '+H+'" preserveAspectRatio="none">'+s+'</svg>'; }
// terraza al frente: cordón de focos, baranda, piso y morteros (xs = posiciones de los morteros)
function terraza(W,H,h,xs,mesa){ var y0=H-h, s='<defs><radialGradient id="nvhg"><stop offset="0" stop-color="#ffd98a" stop-opacity=".75"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient>'+
  '<linearGradient id="nvht" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#3a1f3a"/><stop offset="1" stop-color="#1a0d1c"/></linearGradient></defs>', nb=Math.max(6,Math.round(W/42)), i, p='M-4 '+(y0-4);
  for(i=0;i<nb;i++){ var a=i*W/nb, b=(i+1)*W/nb; p+='Q'+((a+b)/2).toFixed(1)+' '+(y0+10)+' '+b.toFixed(1)+' '+(y0-4); }
  s+='<path d="'+p+'" stroke="#2a1a22" stroke-width="1.2" fill="none"/>';
  for(i=0;i<nb;i++){ var x=((i+.5)*W/nb).toFixed(1), yy=(y0+6.5).toFixed(1); s+='<g class="nvh-foco" style="transition-delay:'+(i*45)+'ms"><circle cx="'+x+'" cy="'+yy+'" r="10" fill="url(#nvhg)"/><circle cx="'+x+'" cy="'+yy+'" r="3.4" fill="#fff0c4"/></g>'; }
  var yr=H-h*.55; s+='<rect x="0" y="'+yr+'" width="'+W+'" height="'+(H-yr)+'" fill="url(#nvht)"/><rect x="0" y="'+(yr-3)+'" width="'+W+'" height="4" rx="2" fill="#6b3a24"/>';
  for(i=0;i<=W/16;i++) s+='<rect x="'+(i*16+5)+'" y="'+yr+'" width="4" height="'+(H-yr)+'" fill="#4a2414" opacity=".9"/>';
  if(mesa){ var mx=mesa, my=yr-2; s+='<g transform="translate('+mx+' '+my+')"><path d="M-30 0h60l-4 8h-52z" fill="#fff8ee"/><ellipse cx="-12" cy="-3" rx="12" ry="3.5" fill="#dfe8f2"/>'+
    [[-18,-6,'#7a3fb0'],[-13,-8,'#6fc04a'],[-8,-6,'#7a3fb0'],[-15,-11,'#6fc04a'],[-10,-11,'#8a4fc0']].map(function(u){ return '<circle cx="'+u[0]+'" cy="'+u[1]+'" r="2.7" fill="'+u[2]+'"/>'; }).join('')+
    '<rect x="8" y="-16" width="9" height="16" rx="2" fill="rgba(220,235,250,.45)" stroke="rgba(255,255,255,.6)" stroke-width=".7"/></g>'; }
  xs.forEach(function(x,k){ s+='<g class="nvh-mort" id="nvhm'+k+'"><rect x="'+(x-6)+'" y="'+(yr-22)+'" width="12" height="22" rx="2" fill="#2b2240" stroke="#5a4a7a" stroke-width="1"/><rect x="'+(x-6)+'" y="'+(yr-17)+'" width="12" height="3" fill="#e8433a"/><rect x="'+(x-7.5)+'" y="'+(yr-23)+'" width="15" height="3" rx="1" fill="#3d3160"/></g>'; });
  return {svg:s,yr:yr}; }
// partículas que forman una figura: explotan, viajan a su lugar, brillan y se derriten en escarcha
function Figura(x,bx,by,tgts,o){ var P=tgts.map(function(t,i){ var u=Math.random()*2-1, th=Math.random()*6.283, r=Math.sqrt(1-u*u), v=(o.v||5)*(.7+Math.random()*.6);
    return {x:bx,y:by,vx:Math.cos(th)*r*v,vy:Math.sin(th)*r*v,tx:t[0],ty:t[1],sx:0,sy:0,ph:Math.random()*6.28,sw:(Math.random()-.5)*40,c:o.col(t,i),cae:0,vy2:0}; });
  var T={exp:380,form:o.form||800,hold:o.hold||700,melt:900};
  return {paso:function(t,dt){ var f=dt/16.67; x.globalCompositeOperation='lighter'; x.lineCap='round';
    P.forEach(function(p){ var ox=p.x, oy=p.y, a=1, r=2.3;
      if(t<T.exp){ p.vx*=Math.pow(.93,f); p.vy*=Math.pow(.93,f); p.x+=p.vx*f; p.y+=p.vy*f; if(t+dt>=T.exp){ p.sx=p.x; p.sy=p.y; } r=2.6; }
      else if(t<T.exp+T.form){ var u=K.ease.io((t-T.exp)/T.form), s=Math.sin(u*Math.PI)*p.sw; if(!p.sx){ p.sx=p.x; p.sy=p.y; }
        var dx=p.tx-p.sx, dy=p.ty-p.sy, L=Math.hypot(dx,dy)||1; p.x=p.sx+dx*u-dy/L*s; p.y=p.sy+dy*u+dx/L*s; r=2.2; }
      else if(t<T.exp+T.form+T.hold){ var h=t-T.exp-T.form; p.x=p.tx+Math.sin(t*.006+p.ph)*.5; p.y=p.ty+Math.cos(t*.005+p.ph)*.5+(o.caida?Math.pow(h/T.hold,2)*o.caida*(0.4+Math.abs(Math.sin(p.ph))):0);
        a=Math.random()<.06?.35:1; r=1.9+Math.sin(t*.01+p.ph)*.4; }
      else { var m=(t-T.exp-T.form-T.hold)/T.melt; if(m>=1) return; if(!p.cae){ p.cae=1; p.vx=(Math.random()-.5)*.5; p.vy2=Math.random()*.4; } p.vy2+=.06*f; p.x+=p.vx*f; p.y+=p.vy2*f; a=(1-m)*(Math.random()<.2?.3:1); r=1.6; }
      var sp=Math.hypot(p.x-ox,p.y-oy); if(sp>1.2){ x.globalAlpha=a*.45; x.strokeStyle=p.c; x.lineWidth=1.4; x.beginPath(); x.moveTo(ox-(p.x-ox)*1.5,oy-(p.y-oy)*1.5); x.lineTo(p.x,p.y); x.stroke(); }
      x.globalAlpha=a; var b=K.brillo(p.c); x.drawImage(b,p.x-r*2.4,p.y-r*2.4,r*4.8,r*4.8); });
    x.globalAlpha=1; x.globalCompositeOperation='source-over'; return t<T.exp+T.form+T.hold+T.melt; }, T:T}; }
function cohetito(x,ch,c,t){ var k=K.cl(t/c.dur,0,1), e=K.ease.o3(k), px=c.x0+(c.x1-c.x0)*e+Math.sin(k*8)*c.ond*(1-k), py=c.y0+(c.y1-c.y0)*e;
  ch.soltar(px,py+3,2,{ang:Math.PI/2,ab:.9,v:1.2,vida:380,cols:['#ffb347','#ffd27a'],g:.04,parte:0});
  x.globalCompositeOperation='lighter'; var b=K.brillo('#ffe2b0'); x.drawImage(b,px-9,py-9,18,18); x.globalCompositeOperation='source-over'; return k>=1; }
function llegada(card,pt,op){ var d=pt.querySelector('.mk3-dot'), tarde=!!op.tarde, listo=op.listo;
  var N=K.noche(card), W=N.W, H=N.H, cb=card.getBoundingClientRect(), db=d.getBoundingClientRect(), dx=db.left-cb.left+db.width/2, dy=db.top-cb.top+db.height/2;
  var hora=(pt.querySelector('.mk3-t')||{}).textContent||'06:52', tx=W*.8, th=40, TR=terraza(W,H,th,[tx],W*.5);
  N.el.innerHTML=cielo(W,H,H-th-6);
  var eng=K.lienzo(N.el,W,H), main=K.lienzo(N.el,W,H);
  N.el.insertAdjacentHTML('beforeend','<svg class="nvh-fg" viewBox="0 0 '+W+' '+H+'"><path id="nvhmecha" d="M'+(dx+10)+' '+(dy+10)+'C'+(dx+30)+' '+(TR.yr-30)+' '+(dx+40)+' '+(TR.yr-8)+' '+(dx+70)+' '+(TR.yr-6)+'S'+(tx-30)+' '+(TR.yr-2)+' '+(tx-6)+' '+(TR.yr-6)+'" stroke="#8a6a4a" stroke-width="1.8" fill="none" stroke-dasharray="3 2"/><path id="nvhquema" d="" stroke="#1a0d08" stroke-width="2.2" fill="none"/>'+TR.svg+'</svg>');
  var top=K.lienzo(N.el,W,H), fg=N.el.querySelector('.nvh-fg'); setTimeout(function(){ fg.classList.add('nvh-on'); },150);
  var mecha=N.el.querySelector('#nvhmecha'), quema=N.el.querySelector('#nvhquema'), LM=mecha.getTotalLength(); quema.setAttribute('d',mecha.getAttribute('d')); quema.style.strokeDasharray=LM+' '+LM; quema.style.strokeDashoffset=LM;
  var P=AP.crear(eng,W,H), chM=K.Chispas(main), chT=K.Chispas(top), hu=K.Humo(top), fs=Math.min(H*.4,W*.19), cy=H*.42, mc=document.createElement('canvas').getContext('2d'); mc.font=FUENTE(fs); var tw=mc.measureText(hora).width, cx=Math.min(W-tw/2-14,Math.max(W*.5,dx+34+tw/2));
  var tg=K.puntos(W,H,function(c){ c.font=FUENTE(fs); c.textAlign='center'; c.textBaseline='middle'; c.fillStyle='#fff'; c.fillText(hora,cx,cy); },3,tarde?220:380);
  var col=tarde?function(){ return ['#ff8a3c','#ff5a4a','#ffb08a'][Math.random()*3|0]; }:function(t){ var k=(t[0]-cx+fs*1.4)/(fs*2.8); return k<.33?'#ffe08a':k<.66?'#fff4cf':'#8ff0bf'; };
  var M0=250, MD=tarde?1050:780, sube=null, fig=null, tb=0, fin=tarde?3500:3700, arr=fig;
  K.bucle(function(t,dt){ main.clearRect(0,0,W,H); top.clearRect(0,0,W,H);
    // la mecha
    if(t>M0&&t<M0+MD){ var k=(t-M0)/MD; if(tarde){ k=k<.3?k*1.3:k<.45?.39:k<.7?.39+(k-.45)*1.1:k<.8?.665:.665+(k-.8)*1.68; } var q=mecha.getPointAtLength(LM*Math.min(1,k)); quema.style.strokeDashoffset=LM*(1-Math.min(1,k));
      var viva=!tarde||!(k>.38&&k<.4||k>.66&&k<.67); if(viva){ chT.soltar(q.x,q.y,tarde?2:4,{v:1.6,vida:300,cols:tarde?['#ff8a3c','#ffb347']:['#ffe08a','#ffb347','#fff'],g:.05}); top.globalCompositeOperation='lighter'; var b=K.brillo('#ffcf6a'); top.drawImage(b,q.x-8,q.y-8,16,16); top.globalCompositeOperation='source-over'; } }
    // el mortero dispara
    if(!sube&&t>=M0+MD){ var m=N.el.querySelector('#nvhm0'); m.classList.add('dispara'); setTimeout(function(){ m.classList.remove('dispara'); },90); hu.soltar(tx,TR.yr-24,tarde?6:4,16,tarde?.55:.4);
      chT.soltar(tx,TR.yr-24,18,{ang:-Math.PI/2,ab:.8,v:3,vida:300,cols:['#fff','#ffd27a'],g:.04});
      sube={x0:tx,y0:TR.yr-24,x1:tarde?cx+10:cx,y1:tarde?cy+8:cy,dur:tarde?620:480,ond:tarde?8:3,t0:t}; }
    if(sube&&!fig){ if(cohetito(main,chM,sube,t-sube.t0)){ tb=t; fig=Figura(main,sube.x1,sube.y1,tg,{v:tarde?4.2:5.5,col:col,form:tarde?600:720,hold:tarde?650:750,caida:tarde?10:0});
      P.estallar(sube.x1,sube.y1,{tipo:tarde?'fallido':'crisantemo',cols:tarde?null:['#ffd27a','#ffffff'],escala:tarde?.5:.55}); hu.soltar(sube.x1,sube.y1,tarde?5:2,22,tarde?.4:.18);
      if(!tarde){ setTimeout(function(){ P.cohete({x0:W*.15,y0:H,x:W*.14,y:H*.26,tipo:'peonia',cols:['#ff7ad9','#ffcf3a'],escala:.42,dur:520}); },120);
        setTimeout(function(){ P.cohete({x0:W*.9,y0:H,x:W*.88,y:H*.24,tipo:'sauce',escala:.48,dur:560}); },380); setTimeout(function(){ P.cohete({x0:W*.3,y0:H,x:W*.28,y:H*.18,tipo:'anillo',cols:['#4fb8ff','#ffffff'],escala:.38,dur:540}); },900); }
      setTimeout(listo,fig.T.exp+fig.T.form+(tarde?80:250)); } }
    if(fig) fig.paso(t-tb,dt);
    hu.paso(dt); chM.paso(dt); chT.paso(dt); P.paso(dt);
    if(t>fin+500) return false; });
  N.cerrar(fin); }
// «¡Listo, guardado!»: tres morteros, sus chispas arman el círculo y la palomita; luego el remate
function guardado(o,fs,cerrado){ var W=o.clientWidth, H=o.clientHeight, ci=o.querySelector('.fx-ok-circ').getBoundingClientRect(), ob=o.getBoundingClientRect();
  var cx=ci.left-ob.left+ci.width/2, cy=ci.top-ob.top+ci.height/2, th=Math.round(H*.17), xs=[W*.22,W*.5,W*.78], TR=terraza(W,H,th,xs,W*.5);
  fs.innerHTML=cielo(W,H,H-th-10); var eng=K.lienzo(fs,W,H), main=K.lienzo(fs,W,H);
  fs.insertAdjacentHTML('beforeend','<svg class="nvh-fg" viewBox="0 0 '+W+' '+H+'">'+TR.svg+'</svg>'); var top=K.lienzo(fs,W,H), fg=fs.querySelector('.nvh-fg'); setTimeout(function(){ fg.classList.add('nvh-on'); },60);
  var P=AP.crear(eng,W,H), ch=K.Chispas(main), chT=K.Chispas(top), hu=K.Humo(top), figs=[], sub=[];
  var tg=K.puntos(W,H,function(c){ c.strokeStyle='#fff'; c.lineCap='round'; c.lineJoin='round'; c.lineWidth=6; c.beginPath(); c.arc(cx,cy,46,0,6.283); c.stroke(); c.lineWidth=7; c.beginPath(); c.moveTo(cx-19,cy+1); c.lineTo(cx-5,cy+15); c.lineTo(cx+21,cy-13); c.stroke(); },3,420);
  var trozos=[[],[],[]]; tg.forEach(function(p){ trozos[p[0]<cx-25?0:p[0]>cx+25?2:1].push(p); });
  var cols=['#ffe08a','#fff4cf','#ffd27a','#ffffff'];
  [200,420,640].forEach(function(t0,k){ setTimeout(function(){ if(cerrado()) return; var m=fs.querySelector('#nvhm'+k); m.classList.add('dispara'); setTimeout(function(){ m.classList.remove('dispara'); },90);
    hu.soltar(xs[k],TR.yr-24,4,20,.4); chT.soltar(xs[k],TR.yr-24,22,{ang:-Math.PI/2,ab:.8,v:3.4,vida:320,cols:['#fff','#ffd27a'],g:.04});
    sub.push({x0:xs[k],y0:TR.yr-24,x1:cx+(k-1)*70,y1:cy-70+Math.abs(k-1)*24,dur:520,ond:3,t0:performance.now(),k:k}); },t0); });
  var fin=[[1900,W*.16,H*.16,'peonia',['#ff4a5a','#ffcf3a'],.8],[2050,W*.84,H*.14,'crisantemo',['#4fb8ff','#ffffff'],.85],[2250,W*.5,H*.08,'sauce',null,1],[2500,W*.3,H*.22,'anillo',['#ff7ad9','#ffcf3a'],.7],[2650,W*.72,H*.24,'doble',['#3ee08f','#ffffff'],.75],[2900,W*.12,H*.3,'peonia',['#ff8a3c'],.6],[3000,W*.9,H*.32,'peonia',['#4fb8ff'],.6]];
  return K.bucle(function(t,dt){ main.clearRect(0,0,W,H); top.clearRect(0,0,W,H); var ahora=performance.now();
    sub=sub.filter(function(c){ if(cohetito(main,ch,c,ahora-c.t0)){ figs.push({f:Figura(main,c.x1,c.y1,trozos[c.k],{v:5,col:function(){ return cols[Math.random()*4|0]; },form:700,hold:5000}),t0:ahora}); P.estallar(c.x1,c.y1,{tipo:'peonia',cols:['#ffd27a','#ffffff'],escala:.5}); return false; } return true; });
    figs.forEach(function(g){ g.f.paso(ahora-g.t0,dt); });
    while(fin.length&&t>=fin[0][0]){ var c=fin.shift(); P.cohete({x0:c[1]+(Math.random()-.5)*30,y0:TR.yr,x:c[1],y:c[2],tipo:c[3],cols:c[4],escala:c[5],dur:600}); }
    hu.paso(dt); ch.paso(dt); chT.paso(dt); P.paso(dt);
    if(cerrado()&&t>300) return false; }); }

// «¡Listo, guardado!»: el escenario va detrás del texto, dentro del aviso
function enGuardado(o){ o.querySelectorAll('.nvh-fs').forEach(function(z){ z.remove(); }); o.classList.add('nvh','nvh-tarda');
  var fs=document.createElement('div'); fs.className='nvh-fs'; fs.setAttribute('aria-hidden','true'); o.insertBefore(fs,o.firstChild);
  var parar=guardado(o,fs,function(){ return !o.classList.contains('on'); });
  return function(){ if(parar) parar(); o.querySelectorAll('.nvh-fs').forEach(function(z){ z.remove(); }); o.classList.remove('nvh','nvh-tarda'); }; }
window.AnoHora={llegada:llegada,guardado:enGuardado};
})();
