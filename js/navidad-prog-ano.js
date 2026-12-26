// Imagen «Compartir imagen» de Programación con el tema de Año Nuevo: encabezado, tarjetas, números, barras y pie.
// Cada estilo recibe el canvas ya escalado; el acomodo y los datos los pone index.html (progGenerarImagen).
const TAU=Math.PI*2, NS='http://www.w3.org/2000/svg';
const azar=s=>()=>{ s=(s*16807)%2147483647; return (s-1)/2147483646; };
// Números del año como trazo (caja de 100×160): sirven igual para los globos y para la pólvora
const TRAZO={
  0:'M50 12C14 12 10 50 10 80C10 110 14 148 50 148C86 148 90 110 90 80C90 50 86 12 50 12Z',
  1:'M22 40L56 12L56 148', 2:'M12 44C12 4 88 2 88 46C88 80 40 104 12 148L90 148',
  3:'M14 34C18 16 34 12 50 12C72 12 84 24 84 42C84 62 68 74 46 76C72 78 88 92 88 112C88 136 70 148 48 148C30 148 16 140 10 122',
  4:'M66 148L66 12L10 106L92 106', 5:'M82 14L26 14L20 72C34 62 88 56 88 104C88 136 66 148 46 148C30 148 16 142 10 128',
  6:'M78 16C40 26 12 60 12 104C12 132 30 148 50 148C72 148 88 132 88 108C88 84 72 70 50 70C30 70 16 84 12 104',
  7:'M12 14L88 14C70 52 48 96 42 148',
  8:'M50 78C20 74 14 56 14 44C14 22 30 12 50 12C70 12 86 22 86 44C86 56 80 74 50 78C18 82 10 100 10 114C10 136 28 148 50 148C72 148 90 136 90 114C90 100 82 82 50 78Z',
  9:'M86 50C86 26 70 12 50 12C28 12 14 28 14 50C14 72 28 86 50 86C72 86 86 72 86 50C88 90 78 130 36 148'};
const puntos=(d,paso)=>{ const p=document.createElementNS(NS,'path'); p.setAttribute('d',d); const L=p.getTotalLength(), r=[];
  for(let l=0;l<=L;l+=paso){ const a=p.getPointAtLength(l), b=p.getPointAtLength(l+1<=L?l+1:l-1), s=l+1<=L?1:-1; r.push({x:a.x,y:a.y,ang:Math.atan2((b.y-a.y)*s,(b.x-a.x)*s)}); } return r; };
const lineal=(ctx,x0,y0,x1,y1,...c)=>{ const g=ctx.createLinearGradient(x0,y0,x1,y1); c.forEach((k,i)=>g.addColorStop(Array.isArray(k)?k[0]:i/(c.length-1),Array.isArray(k)?k[1]:k)); return g; };
const brillo=(ctx,x,y,r,color,a=1)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${color},${a})`); g.addColorStop(.35,`rgba(${color},${a*.42})`); g.addColorStop(1,`rgba(${color},0)`); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); };
const destello=(ctx,x,y,r,c)=>{ ctx.fillStyle=c; ctx.beginPath(); for(let k=0;k<8;k++){ const a=Math.PI*k/4, q=k%2?r*.2:r; ctx.lineTo(x+Math.cos(a)*q,y+Math.sin(a)*q); } ctx.closePath(); ctx.fill(); };
const pasa=(ctx,f)=>{ ctx.save(); f(); ctx.restore(); };
const letrero=(ctx,a,f)=>{ ctx.save(); ctx.font=f||'800 21px "Plus Jakarta Sans",sans-serif'; const w=ctx.measureText(a.nombre).width+a.nombre.length*6; ctx.restore(); return w; };
const letra=async(nombre,url,peso)=>{ if([...document.fonts].some(f=>f.family.replace(/["']/g,'')===nombre&&f.status==='loaded')) return; try{ const f=new FontFace(nombre,`url(${url})`,{weight:peso}); await f.load(); document.fonts.add(f); }catch(e){} };
const guion=url=>new Promise(r=>{ const s=document.createElement('script'); s.src=url; s.onload=s.onerror=()=>r(); document.head.appendChild(s); });

// ═════════ A · Gala de medianoche ═════════
const ORO=['#fff2c2','#f0cd6e','#c9952d','#8f6214'], LIME='"Limelight","Plus Jakarta Sans",serif';
const oro=(ctx,y0,y1)=>lineal(ctx,0,y0,0,y1,[0,ORO[0]],[.35,ORO[1]],[.7,ORO[2]],[1,ORO[3]]);
const oroD=(ctx,x0,y0,x1,y1)=>lineal(ctx,x0,y0,x1,y1,[0,'#fff6d6'],[.28,'#d9a640'],[.5,'#fbe39a'],[.74,'#b07a1c'],[1,'#f3d27c']);
const chaflan=(ctx,x,y,w,h,c)=>{ ctx.beginPath(); ctx.moveTo(x+c,y); ctx.lineTo(x+w-c,y); ctx.lineTo(x+w,y+c); ctx.lineTo(x+w,y+h-c); ctx.lineTo(x+w-c,y+h); ctx.lineTo(x+c,y+h); ctx.lineTo(x,y+h-c); ctx.lineTo(x,y+c); ctx.closePath(); };
const abanico=(ctx,x,y,r,a0,a1,color,n=3,lw=1.4)=>{ ctx.strokeStyle=color; ctx.lineWidth=lw; for(let k=1;k<=n;k++){ ctx.beginPath(); ctx.arc(x,y,r*k/n,a0,a1); ctx.stroke(); }
  const m=6; for(let k=0;k<=m;k++){ const a=a0+(a1-a0)*k/m; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r*.33,y+Math.sin(a)*r*.33); ctx.lineTo(x+Math.cos(a)*r,y+Math.sin(a)*r); ctx.stroke(); } };
const gala={
  nombre:'Gala de medianoche', banda:244, tituloHasta:W=>W-345, tituloFuente:`400 52px ${LIME}`, rielFuente:`400 23px ${LIME}`, rielColor:'#f6dc92', pieTexto:'¡Feliz Año Nuevo!',
  paleta:{azul:'#17120c', azul2:'#d2a03a', texto:'#1b150c', gris:'#7f6a3e', borde:'#dcbc6c', linea:'#eee0bd', fondo:'#faf5e8', zona:['#f5e9c9','#6a4707'], marcaInnova:'#f0cd6e', pie:'#8f7a4c', chipAus:['#f1e6c9','#54431c'],
    campo:{color:'#17120c', barra:'#d2a03a', fondo:['#0b0910','#2c2110']}, plantel:{color:'#8a5a10', barra:'#8a5a10', fondo:['#3d2706','#93651a']}, aus:['#2c2110','#6d5a30']},
  async preparar(){ await letra('Limelight','assets/fuentes/limelight-400.woff2','400'); },
  fondo(ctx,W,alto,H){ ctx.fillStyle=this.paleta.fondo; ctx.fillRect(0,0,W,alto);
    // escamas muy suaves en toda la hoja
    ctx.strokeStyle='rgba(201,149,45,.13)'; ctx.lineWidth=1.2; const r=36; for(let f=0,y=H+r;y<alto+r;y+=r,f++) for(let x=(f%2?0:-r);x<W+r;x+=r*2) for(const q of [1,.66,.33]){ ctx.beginPath(); ctx.arc(x+r,y,r*q,Math.PI,TAU); ctx.stroke(); } },
  async encabezado(ctx,W,H,libre,anio){ const R=azar(77), cx=W-232, cy=H/2+34, r=164;
    ctx.fillStyle=lineal(ctx,0,0,W,H,'#08070d','#120e17','#221823'); ctx.fillRect(0,0,W,H);
    // rayos que salen del reloj
    pasa(ctx,()=>{ ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip(); ctx.translate(cx,cy); const n=60; for(let k=0;k<n;k++){ const a=TAU*k/n, L=k%2?W*1.1:W*.9; ctx.fillStyle=k%2?'rgba(240,205,110,.045)':'rgba(240,205,110,.085)'; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a-.02)*L,Math.sin(a-.02)*L); ctx.lineTo(Math.cos(a+.02)*L,Math.sin(a+.02)*L); ctx.fill(); }
      const g=ctx.createRadialGradient(0,0,r,0,0,r*2.1); g.addColorStop(0,'rgba(255,214,120,.34)'); g.addColorStop(1,'rgba(255,214,120,0)'); ctx.fillStyle=g; ctx.fillRect(-r*2.2,-r*2.2,r*4.4,r*4.4); });
    // filete de escamas doradas abajo
    pasa(ctx,()=>{ ctx.beginPath(); ctx.rect(0,H-40,W,34); ctx.clip(); const q=27; for(let x=W+q;x>-q*2;x-=q*2) { ctx.fillStyle='#0b0910'; ctx.beginPath(); ctx.arc(x,H-6,q,Math.PI,TAU); ctx.fill(); abanico(ctx,x,H-6,q,Math.PI,TAU,'rgba(226,182,86,.85)',3,1.6); } });
    ctx.fillStyle='rgba(226,182,86,.55)'; ctx.fillRect(0,H-41,W,1.6);
    // polvo de oro: cae desde arriba, más junto cerca del reloj
    for(let i=0;i<W/5;i++){ const x=W*(1-Math.pow(R(),1.5)), y=14+R()*(H-70), s=.7+R()*2; if(x<libre&&y<206||x>W-190&&y<78) continue; ctx.fillStyle=`rgba(255,${205+Math.round(R()*40)},${120+Math.round(R()*70)},${(.25+R()*.6).toFixed(2)})`; ctx.beginPath(); ctx.arc(x,y,s,0,TAU); ctx.fill(); }
    for(const [x,y,s] of [[cx-r-52,92,9],[cx-r-96,142,5],[cx+r+20,118,7],[W-30,H-96,8],[cx-r-36,H-74,6]]) if(x>libre+12||y>206) destello(ctx,x,y,s,'#ffe9a8');
    // el reloj: aro, esfera, números romanos y agujas a las 11:59
    pasa(ctx,()=>{ ctx.shadowColor='rgba(0,0,0,.65)'; ctx.shadowBlur=34; ctx.shadowOffsetY=12; ctx.fillStyle=oroD(ctx,cx-r,cy-r,cx+r,cy+r); ctx.beginPath(); ctx.arc(cx,cy,r,0,TAU); ctx.fill(); });
    ctx.fillStyle='#17110a'; ctx.beginPath(); ctx.arc(cx,cy,r-13,0,TAU); ctx.fill();
    for(let k=0;k<60;k++){ const a=TAU*k/60; ctx.fillStyle=k%5?'rgba(240,205,110,.75)':'#fff0bd'; ctx.beginPath(); ctx.arc(cx+Math.sin(a)*(r-20),cy-Math.cos(a)*(r-20),k%5?1.5:3.2,0,TAU); ctx.fill(); }
    ctx.fillStyle=oroD(ctx,cx-r,cy+r,cx+r,cy-r); ctx.beginPath(); ctx.arc(cx,cy,r-27,0,TAU); ctx.fill();
    const g=ctx.createRadialGradient(cx-30,cy-46,10,cx,cy,r-28); g.addColorStop(0,'#fffdf4'); g.addColorStop(.7,'#f8ecca'); g.addColorStop(1,'#e2c98c'); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(cx,cy,r-31,0,TAU); ctx.fill();
    abanico(ctx,cx,cy,46,0,TAU,'rgba(170,120,30,.32)',2,1.2); ctx.fillStyle='#1b130a'; ctx.textAlign='center'; ctx.textBaseline='middle'; ctx.font=`400 25px ${LIME}`;
    ['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'].forEach((t,k)=>pasa(ctx,()=>{ const a=TAU*k/12; ctx.translate(cx,cy); ctx.rotate(a); ctx.translate(0,-(r-54)); if(k>3&&k<9) ctx.rotate(Math.PI); ctx.fillText(t,0,1); }));
    const aguja=(ang,L,b)=>pasa(ctx,()=>{ ctx.translate(cx,cy); ctx.rotate(ang); ctx.shadowColor='rgba(60,30,0,.45)'; ctx.shadowBlur=5; ctx.shadowOffsetX=3; ctx.shadowOffsetY=3; ctx.fillStyle='#1b130a'; ctx.beginPath(); ctx.moveTo(-b*.5,18); ctx.lineTo(-b,-L*.55); ctx.lineTo(0,-L); ctx.lineTo(b,-L*.55); ctx.lineTo(b*.5,18); ctx.closePath(); ctx.fill(); ctx.shadowColor='transparent'; ctx.fillStyle='#e9bf55'; ctx.beginPath(); ctx.moveTo(-b*.28,-8); ctx.lineTo(-b*.42,-L*.54); ctx.lineTo(0,-L*.8); ctx.lineTo(b*.42,-L*.54); ctx.lineTo(b*.28,-8); ctx.closePath(); ctx.fill(); });
    aguja(-TAU*.012,70,8); aguja(-TAU/60,102,5.5);
    ctx.fillStyle=oroD(ctx,cx-11,cy-11,cx+11,cy+11); ctx.beginPath(); ctx.arc(cx,cy,11,0,TAU); ctx.fill(); ctx.fillStyle='#1b130a'; ctx.beginPath(); ctx.arc(cx,cy,4.2,0,TAU); ctx.fill();
    // reflejo del vidrio
    pasa(ctx,()=>{ ctx.beginPath(); ctx.arc(cx,cy,r-31,0,TAU); ctx.clip(); ctx.fillStyle='rgba(255,255,255,.2)'; ctx.beginPath(); ctx.ellipse(cx-46,cy-86,112,56,-.5,0,TAU); ctx.fill(); });
    // dos copas brindando, a la izquierda del reloj
    const copa=(x,y,ang,k)=>pasa(ctx,()=>{ ctx.translate(x,y); ctx.rotate(ang); ctx.scale(k,k); const v=new Path2D('M-23 -150C-27 -96 -17 -70 0 -64C17 -70 27 -96 23 -150Z'); ctx.fillStyle='rgba(255,250,230,.13)'; ctx.fill(v);
      pasa(ctx,()=>{ ctx.clip(v); ctx.fillStyle=lineal(ctx,0,-128,0,-64,'#fff0b0','#f0b63c'); ctx.fillRect(-30,-127,60,66); ctx.fillStyle='rgba(255,255,255,.75)'; ctx.fillRect(-30,-129,60,3.5); for(let i=0;i<14;i++){ ctx.beginPath(); ctx.arc(-15+((i*37)%31),-70-((i*23)%52),1+((i*7)%3)*.5,0,TAU); ctx.fill(); } });
      ctx.strokeStyle='#fbe7ae'; ctx.lineWidth=2.6; ctx.stroke(v); ctx.fillStyle='rgba(255,255,255,.6)'; ctx.beginPath(); ctx.ellipse(-14,-112,2.4,20,-.05,0,TAU); ctx.fill();
      ctx.strokeStyle='#f0cd6e'; ctx.lineWidth=3.4; ctx.beginPath(); ctx.moveTo(0,-64); ctx.lineTo(0,-6); ctx.stroke(); ctx.fillStyle=oro(ctx,-8,2); ctx.beginPath(); ctx.ellipse(0,-3,22,5,0,0,TAU); ctx.fill(); });
    const vx=cx-r-104, vy=H-50; copa(vx-61,vy,.2,1.14); copa(vx+61,vy,-.2,1.14); brillo(ctx,vx,vy-168,40,'255,232,150',.85); destello(ctx,vx,vy-168,20,'#fffbe6'); for(const [a,b,s] of [[-26,-196,3],[22,-202,4],[2,-222,2.6],[40,-186,2.4],[-44,-182,2.2]]){ ctx.fillStyle='#ffe9a8'; ctx.beginPath(); ctx.arc(vx+a,vy+b,s,0,TAU); ctx.fill(); }
    // el año, en letra de gala
    ctx.textAlign='left'; ctx.textBaseline='alphabetic'; ctx.font=`400 158px ${LIME}`; const y1=H-72; pasa(ctx,()=>{ ctx.shadowColor='rgba(0,0,0,.6)'; ctx.shadowBlur=16; ctx.shadowOffsetY=6; ctx.fillStyle=oro(ctx,y1-118,y1); ctx.fillText(anio,52,y1); });
    ctx.strokeStyle='rgba(255,246,214,.55)'; ctx.lineWidth=1; ctx.strokeText(anio,52,y1);
    ctx.fillStyle=oro(ctx,H-7,H+1); ctx.fillRect(0,H-6,W,6); },
  titulo(ctx,y){ return oro(ctx,y-26,y+30); },
  tarjeta(ctx,x,y,w,h,a,cab){ pasa(ctx,()=>{ ctx.shadowColor='rgba(120,84,10,.18)'; ctx.shadowBlur=14; ctx.shadowOffsetY=4; ctx.fillStyle='#fffdf6'; chaflan(ctx,x,y,w,h,16); ctx.fill(); });
    pasa(ctx,()=>{ chaflan(ctx,x,y,w,h,16); ctx.clip(); ctx.fillStyle=a.barra==='#d2a03a'?oro(ctx,y,y+h):a.barra; ctx.fillRect(x,y,9,h); });
    ctx.strokeStyle='#cfa345'; ctx.lineWidth=2; chaflan(ctx,x,y,w,h,16); ctx.stroke(); ctx.strokeStyle='rgba(207,163,69,.5)'; ctx.lineWidth=1; chaflan(ctx,x+14,y+6,w-20,h-12,12); ctx.stroke();
    // filete con rombo bajo el nombre de la campaña
    const ly=y+cab-3, x0=x+30, x1=x+w-22, xm=(x0+x1)/2; ctx.fillStyle='#dcbc6c'; ctx.fillRect(x0,ly-.75,xm-x0-12,1.5); ctx.fillRect(xm+12,ly-.75,x1-xm-12,1.5); ctx.fillStyle='#c9952d'; ctx.beginPath(); ctx.moveTo(xm,ly-5); ctx.lineTo(xm+7,ly); ctx.lineTo(xm,ly+5); ctx.lineTo(xm-7,ly); ctx.closePath(); ctx.fill(); },
  numero(ctx,n,cx,cy,r,color){ const q=r+2.5; const rombo=k=>{ ctx.beginPath(); ctx.moveTo(cx,cy-k); ctx.lineTo(cx+k,cy); ctx.lineTo(cx,cy+k); ctx.lineTo(cx-k,cy); ctx.closePath(); }; ctx.fillStyle=color; rombo(q); ctx.fill(); ctx.strokeStyle='#d9ab49'; ctx.lineWidth=1.4; rombo(q-3.5); ctx.stroke(); return {tam:16,color:'#ffe9ac'}; },
  riel(ctx,x,y,w,h,a){ ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); chaflan(ctx,x,y,w,h,12); ctx.fill(); ctx.strokeStyle='#d2a03a'; ctx.lineWidth=1.6; chaflan(ctx,x+4,y+4,w-8,h-8,9); ctx.stroke();
    pasa(ctx,()=>{ chaflan(ctx,x+5,y+5,w-10,h-10,8); ctx.clip(); if(h>letrero(ctx,a,this.rielFuente)+68){ abanico(ctx,x+w/2,y+5,20,0,Math.PI,'rgba(240,205,110,.8)',3,1.2); abanico(ctx,x+w/2,y+h-5,20,Math.PI,TAU,'rgba(240,205,110,.8)',3,1.2); } }); },
  pie(ctx,x,y){ abanico(ctx,x,y+9,15,Math.PI,TAU,'#c9952d',3,1.6); }
};

// ═════════ B · Se quiso robar el año ═════════
const FIESTA=['#ffd23f','#ff4d8d','#36c5f0','#3ddc97','#ff8a3d','#a66bff'];
const confetiEn=(ctx,R,x,y,k=1)=>{ const c=FIESTA[Math.floor(R()*6)], t=R(); pasa(ctx,()=>{ ctx.translate(x,y); ctx.rotate(R()*TAU); ctx.fillStyle=c; if(t<.55) ctx.fillRect(-5*k,-2.4*k,10*k,4.8*k); else if(t<.8){ ctx.beginPath(); ctx.arc(0,0,3.4*k,0,TAU); ctx.fill(); } else { ctx.strokeStyle=c; ctx.lineWidth=2.6*k; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(-9*k,0); ctx.bezierCurveTo(-5*k,-8*k,-1*k,8*k,3*k,0); ctx.quadraticCurveTo(6*k,-6*k,9*k,0); ctx.stroke(); } }); };
const rayasEn=(ctx,x,y,w,h,c1,c2,p=9)=>pasa(ctx,()=>{ ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip(); ctx.fillStyle=c1; ctx.fillRect(x,y,w,h); ctx.fillStyle=c2; for(let q=x-h-p*2;q<x+w+h;q+=p*2){ ctx.beginPath(); ctx.moveTo(q,y+h); ctx.lineTo(q+p,y+h); ctx.lineTo(q+p+h,y); ctx.lineTo(q+h,y); ctx.closePath(); ctx.fill(); } });
const globoNum=(ctx,d,x,y,k,ang)=>pasa(ctx,()=>{ ctx.translate(x,y); ctx.rotate(ang); ctx.scale(k,k); ctx.translate(-50,-80); const p=new Path2D(TRAZO[d]); ctx.lineCap='round'; ctx.lineJoin='round';
  pasa(ctx,()=>{ ctx.shadowColor='rgba(60,0,60,.45)'; ctx.shadowBlur=22; ctx.shadowOffsetY=14; ctx.strokeStyle='#8a4a04'; ctx.lineWidth=41; ctx.stroke(p); });
  ctx.strokeStyle=lineal(ctx,0,-10,30,170,[0,'#fff3b8'],[.22,'#ffd44a'],[.5,'#f3a51c'],[.75,'#ffcf47'],[1,'#c4730a']); ctx.lineWidth=36; ctx.stroke(p);
  ctx.strokeStyle='rgba(255,236,150,.55)'; ctx.lineWidth=20; pasa(ctx,()=>{ ctx.translate(-3,-4); ctx.stroke(p); });
  ctx.strokeStyle='rgba(255,176,40,.55)'; ctx.lineWidth=10; pasa(ctx,()=>{ ctx.translate(4,6); ctx.stroke(p); });
  ctx.strokeStyle='rgba(255,255,255,.92)'; ctx.lineWidth=5; ctx.setLineDash([34,26,10,70]); pasa(ctx,()=>{ ctx.translate(-8,-9); ctx.stroke(p); }); ctx.setLineDash([]); });
const robo={
  nombre:'Se quiso robar el año', banda:276, rielColor:'#ffffff', pieTexto:'¡Feliz Año Nuevo!',
  paleta:{azul:'#3b0a6e', azul2:'#ff4d8d', texto:'#22083f', gris:'#7a5f8c', borde:'#f0d9ec', linea:'#f6e8f3', fondo:'#fff9f4', zona:['#fdeef6','#b0126a'], marcaInnova:'#ffd23f', pie:'#a088ad', chipAus:['#f8ebf6','#5f4170'],
    campo:{color:'#e11d74', barra:'#e11d74', claro:'#ff7db1', fondo:['#7a1fd1','#ff3d86']}, plantel:{color:'#e8700a', barra:'#e8700a', claro:'#ffc04d', fondo:['#ff5a36','#ffb01f']}, aus:['#5b1f9e','#8a5fb5']},
  // La mascota del login se copia, se posa con su propio esqueleto (green-actor.js) y se convierte en imagen: cara de susto,
  // un brazo estirado por los globos y la maleta en la otra mano
  async preparar(){ await letra('Caveat','assets/fuentes/caveat-600.woff2','600'); if(this.img) return; if(typeof window.GreenActor!=='function') await guion('js/green-actor.js'); const base=document.querySelector('#loginScreen .nv-mascota svg'); if(!base||typeof window.GreenActor!=='function') return;
    const pf='pan-', caja=document.createElement('div'); caja.setAttribute('aria-hidden','true'); caja.style.cssText='position:fixed;left:-9999px;top:0;width:10px;height:10px;overflow:hidden';
    caja.innerHTML=base.outerHTML.replace(/\bid="/g,'id="'+pf).replace(/url\((&quot;|["'])?#/g,'url($1#'+pf).replace(/href="#/g,'href="#'+pf); document.body.appendChild(caja);
    let act=null; try{ const svg=caja.querySelector('svg'), n=id=>svg.querySelector('#'+pf+id); act=new window.GreenActor(svg,{embedded:true,idPrefix:pf,initialScene:'idle'}); act.play('tap1'); act.pause(); for(let t=0;t<=.5;t+=1/40){ act.elapsed=t; act.render(t,1/40); }
      const brazo=(l,d,x,y,g)=>{ for(const q of ['outline','curve','light']) n('arm-'+l+'-'+q)?.setAttribute('d',d); n('hand-'+l)?.setAttribute('transform',`translate(${x} ${y}) rotate(${g})`); };
      brazo('right','M444 580C500 566 566 528 592 462C606 424 612 384 614 340',614,340,178); brazo('left','M352 580C318 604 286 634 274 676C268 698 266 716 264 738',264,738,8);
      svg.removeAttribute('aria-labelledby'); svg.removeAttribute('style'); svg.removeAttribute('class'); svg.setAttribute('width','800'); svg.setAttribute('height','1067'); const t=new XMLSerializer().serializeToString(svg); this.img=await new Promise(r=>{ const i=new Image(); i.onload=()=>r(i); i.onerror=()=>r(null); i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(t); setTimeout(()=>r(null),6000); }); }
    catch(e){ console.warn('mascota',e); } try{ act&&act.destroy(); }catch(e){} caja.remove(); },
  fondo(ctx,W,alto,H){ ctx.fillStyle=this.paleta.fondo; ctx.fillRect(0,0,W,alto); const R=azar(311); pasa(ctx,()=>{ ctx.globalAlpha=.55; for(let i=0;i<W*(alto-H)/9500;i++) confetiEn(ctx,R,R()*W,H+14+R()*(alto-H-80),.8+R()*.5); }); },
  async encabezado(ctx,W,H,libre,anio){ const R=azar(53), X=W-1080;
    ctx.fillStyle=lineal(ctx,0,0,W,H*1.05,[0,'#3a0a86'],[.36,'#7a18b8'],[.66,'#e0317f'],[1,'#ff9a3a']); ctx.fillRect(0,0,W,H);
    const cx=W-205, cy=150; pasa(ctx,()=>{ ctx.beginPath(); ctx.rect(0,0,W,H); ctx.clip(); ctx.translate(cx,cy); for(let k=0;k<22;k++){ const a=TAU*k/22; ctx.fillStyle='rgba(255,255,255,.075)'; ctx.beginPath(); ctx.moveTo(0,0); ctx.lineTo(Math.cos(a-.07)*W*1.4,Math.sin(a-.07)*W*1.4); ctx.lineTo(Math.cos(a+.07)*W*1.4,Math.sin(a+.07)*W*1.4); ctx.fill(); } brillo(ctx,0,0,300,'255,236,170',.5); });
    // la ciudad abajo, vista desde el aire
    const casas=(base,hm,hM,col,luz)=>{ let x=-10; while(x<W+10){ const w=34+R()*48, h=hm+R()*(hM-hm); ctx.fillStyle=col; ctx.fillRect(x,base-h,w,h+4); if(R()<.2) ctx.fillRect(x+w/2-1.2,base-h-14,2.4,14); if(luz) for(let yy=base-h+8;yy<base-6;yy+=12) for(let xx=x+6;xx<x+w-8;xx+=10) if(R()<.32){ ctx.fillStyle=R()<.7?'rgba(255,224,130,.9)':'rgba(160,230,255,.8)'; ctx.fillRect(xx,yy,4,6); ctx.fillStyle=col; } x+=w-.6; } };
    casas(H,46,96,'rgba(70,8,110,.42)',false); casas(H,18,62,'#35076a',true);
    // serpentinas y confeti (sin pasar por encima del texto)
    const serp=(x,y,n,k,c)=>{ ctx.strokeStyle=c; ctx.lineWidth=5; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(x,y); for(let i=0;i<n;i++) ctx.bezierCurveTo(x+(i*.5+1)*14*k,y+i*24+4,x-(1)*16*k,y+i*24+18,x+6*k,y+(i+1)*24); ctx.stroke(); };
    serp(W-404,232,5,1,'#36c5f0'); serp(W-30,250,6,-1,'#ffd23f'); serp(W-346,268,3,-1,'#3ddc97'); if(X>0) for(let x=700;x<W-440;x+=170) serp(x,60+R()*120,4,x%2?1:-1,FIESTA[Math.floor(R()*6)]);
    for(let i=0;i<W/7;i++){ const x=R()*W, y=8+R()*(H-60); if(x<libre+14&&y<208) continue; if(x<570&&y>228&&y<392||x>W-190&&y<78) continue; confetiEn(ctx,R,x,y,.75+R()*.75); }
    // saludo a mano
    pasa(ctx,()=>{ ctx.translate(58,338); ctx.rotate(-.055); ctx.textBaseline='alphabetic'; ctx.font='600 84px "Caveat","Plus Jakarta Sans",cursive'; ctx.lineJoin='round'; ctx.strokeStyle='rgba(50,4,96,.55)'; ctx.lineWidth=10; ctx.strokeText('¡Feliz Año Nuevo!',0,3); ctx.fillStyle='#ffe15c'; ctx.fillText('¡Feliz Año Nuevo!',0,0); ctx.strokeStyle='#fff'; ctx.lineWidth=5; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(8,24); ctx.bezierCurveTo(140,12,300,34,470,14); ctx.stroke(); });
    // los globos del año, sus cordones y la mascota colgada: la mano (614,330 de su dibujo) queda en «mano»
    const mano={x:W-158,y:302}, gx=[-338,-248,-158,-70], gy=[156,146,158,144], an=[-.1,-.03,.04,.1], k=.25;
    ctx.lineWidth=2.2; ctx.strokeStyle='rgba(255,255,255,.95)'; ctx.lineCap='round'; gx.forEach((d,i)=>{ const x=W+d, y=gy[i]+56; ctx.beginPath(); ctx.moveTo(x,y); ctx.quadraticCurveTo(x+(mano.x-x)*.45,y+34,mano.x,mano.y-2); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(mano.x,mano.y+4); ctx.quadraticCurveTo(mano.x+13,mano.y+20,mano.x+7,mano.y+38); ctx.stroke();
    if(this.img) pasa(ctx,()=>{ ctx.translate(mano.x,mano.y); ctx.rotate(.09); ctx.scale(k,k); ctx.translate(-614,-330);
      pasa(ctx,()=>{ ctx.shadowColor='rgba(50,0,70,.45)'; ctx.shadowBlur=14; ctx.shadowOffsetY=8; ctx.drawImage(this.img,0,0,800,1067); });
      // maleta en la otra mano
      pasa(ctx,()=>{ ctx.translate(262,776); ctx.rotate(.12); ctx.shadowColor='rgba(50,0,70,.4)'; ctx.shadowBlur=14; ctx.shadowOffsetY=8; ctx.strokeStyle='#5a2a0c'; ctx.lineWidth=15; ctx.lineCap='round'; ctx.beginPath(); ctx.arc(0,18,30,Math.PI,TAU); ctx.stroke(); ctx.fillStyle='#c8702a'; ctx.beginPath(); ctx.roundRect(-104,16,208,148,20); ctx.fill(); ctx.shadowColor='transparent'; ctx.strokeStyle='#6e3410'; ctx.lineWidth=8; ctx.stroke(); ctx.fillStyle='#8a4315'; ctx.fillRect(-64,18,22,144); ctx.fillRect(42,18,22,144); ctx.fillStyle='#ffd23f'; ctx.fillRect(-60,82,14,18); ctx.fillRect(46,82,14,18); ctx.fillStyle='#fff3d0'; ctx.beginPath(); ctx.arc(0,92,27,0,TAU); ctx.fill(); ctx.fillStyle='#e11d74'; ctx.beginPath(); for(let q=0;q<10;q++){ const a=TAU*q/10-Math.PI/2, z=q%2?8:19; ctx.lineTo(Math.cos(a)*z,92+Math.sin(a)*z); } ctx.closePath(); ctx.fill(); });
      // gorrito de fiesta
      ctx.translate(376,238); ctx.rotate(-.2); const g=new Path2D('M-74 22Q0 54 74 22L4 -164Z'); ctx.fillStyle='#ff4d8d'; ctx.fill(g); pasa(ctx,()=>{ ctx.clip(g); ctx.fillStyle='#ffd23f'; for(let i=-3;i<3;i++){ ctx.beginPath(); ctx.moveTo(-120,i*56+40); ctx.lineTo(120,i*56-26); ctx.lineTo(120,i*56-2); ctx.lineTo(-120,i*56+64); ctx.fill(); } ctx.fillStyle='rgba(120,0,60,.24)'; ctx.beginPath(); ctx.moveTo(8,-164); ctx.lineTo(74,22); ctx.lineTo(28,44); ctx.fill(); });
      ctx.strokeStyle='#8e0f4d'; ctx.lineWidth=6; ctx.lineJoin='round'; ctx.stroke(g); for(let i=0;i<12;i++){ const a=TAU*i/12; ctx.strokeStyle=FIESTA[i%6]; ctx.lineWidth=11; ctx.lineCap='round'; ctx.beginPath(); ctx.moveTo(4,-166); ctx.lineTo(4+Math.cos(a)*32,-166+Math.sin(a)*32); ctx.stroke(); } });
    gx.forEach((d,i)=>globoNum(ctx,anio[i],W+d,gy[i],.69,an[i]));
    ctx.clearRect(0,H,W,8); ctx.fillStyle=this.paleta.fondo; ctx.fillRect(0,H,W,8);
    rayasEn(ctx,0,H-9,W,9,'#ffd23f','#ff4d8d',12); },
  tarjeta(ctx,x,y,w,h,a,cab){ const ly=y+cab-3, r=18, q=9; const forma=()=>{ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.lineTo(x+w,ly-q); ctx.arc(x+w,ly,q,-Math.PI/2,Math.PI/2,true); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.lineTo(x,ly+q); ctx.arc(x,ly,q,Math.PI/2,-Math.PI/2,true); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); };
    pasa(ctx,()=>{ ctx.shadowColor='rgba(122,20,120,.2)'; ctx.shadowBlur=16; ctx.shadowOffsetY=5; ctx.fillStyle='#fff'; forma(); ctx.fill(); });
    pasa(ctx,()=>{ forma(); ctx.clip(); rayasEn(ctx,x,y,w,10,a.barra,a.claro||'#ffd23f',10); ctx.fillStyle=a.barra; ctx.globalAlpha=.07; ctx.fillRect(x,y+10,w,ly-y-10); }); ctx.strokeStyle=a.barra; ctx.globalAlpha=.5; ctx.lineWidth=2; forma(); ctx.stroke(); ctx.globalAlpha=1;
    pasa(ctx,()=>{ ctx.setLineDash([7,7]); ctx.strokeStyle=a.barra; ctx.globalAlpha=.55; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(x+q+7,ly); ctx.lineTo(x+w-q-7,ly); ctx.stroke(); }); },
  numero(ctx,n,cx,cy,r,color){ const c=color==='#e8700a'?'#ffb01f':'#ff6aa6'; ctx.strokeStyle='rgba(90,40,110,.55)'; ctx.lineWidth=1.6; ctx.beginPath(); ctx.moveTo(cx,cy+r+1); ctx.quadraticCurveTo(cx-5,cy+r+5,cx+1,cy+r+9); ctx.stroke(); ctx.fillStyle=color; ctx.beginPath(); ctx.moveTo(cx-5,cy+r+3); ctx.lineTo(cx,cy+r-3); ctx.lineTo(cx+5,cy+r+3); ctx.fill();
    const g=ctx.createRadialGradient(cx-6,cy-8,2,cx,cy,r+3); g.addColorStop(0,c); g.addColorStop(.55,color); g.addColorStop(1,color); ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(cx,cy-1,r,r+1,0,0,TAU); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.75)'; ctx.lineWidth=2.4; ctx.lineCap='round'; ctx.beginPath(); ctx.arc(cx,cy-1,r-4.5,Math.PI*1.08,Math.PI*1.42); ctx.stroke(); return {tam:17,color:'#fff'}; },
  riel(ctx,x,y,w,h,a,rrect){ pasa(ctx,()=>{ rrect(x,y,w,h,16); ctx.clip(); ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); ctx.fillRect(x,y,w,h); ctx.globalAlpha=.16; ctx.fillStyle='#fff'; for(let q=y-w-40;q<y+h+40;q+=34){ ctx.beginPath(); ctx.moveTo(x,q+w); ctx.lineTo(x+w,q); ctx.lineTo(x+w,q+17); ctx.lineTo(x,q+w+17); ctx.fill(); } }); if(h>letrero(ctx,a)+92){ const R=azar(Math.round(y)+7); for(let i=0;i<7;i++){ confetiEn(ctx,R,x+8+R()*(w-16),y+10+R()*30,.62); confetiEn(ctx,R,x+8+R()*(w-16),y+h-10-R()*30,.62); } } },
  pie(ctx,x,y){ this.numero(ctx,'',x,y-3,11,'#e11d74'); }
};

// ═════════ C · El cielo escribe el año ═════════
const LUZ=[['255,214,96','#ffd660'],['255,92,150','#ff5c96'],['92,206,255','#5cceff'],['120,255,176','#78ffb0'],['200,130,255','#c882ff'],['255,150,70','#ff9646']];
const estallido=(ctx,R,x,y,r,c1,c2)=>{ const n=26+Math.round(R()*10); brillo(ctx,x,y,r*1.7,LUZ[c1][0],.42); ctx.lineCap='round'; for(let k=0;k<n;k++){ const a=TAU*k/n+R()*.1, L=r*(.76+R()*.26), cae=L*L*.0011; const x1=x+Math.cos(a)*L, y1=y+Math.sin(a)*L+cae*8; ctx.strokeStyle=lineal(ctx,x,y,x1,y1,[0,`rgba(${LUZ[c1][0]},0)`],[.3,`rgba(${LUZ[c1][0]},.35)`],[1,LUZ[c1][1]]); ctx.lineWidth=2.1; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*r*.16,y+Math.sin(a)*r*.16); ctx.quadraticCurveTo(x+Math.cos(a)*L*.6,y+Math.sin(a)*L*.6,x1,y1); ctx.stroke(); ctx.fillStyle=k%3?LUZ[c2][1]:'#fff'; ctx.beginPath(); ctx.arc(x1,y1,1.7+R()*1.5,0,TAU); ctx.fill(); } brillo(ctx,x,y,r*.3,'255,255,255',.95); };
const cielo={
  nombre:'El cielo escribe el año', banda:262, rielColor:'#ffffff', pieTexto:'¡Feliz Año Nuevo!',
  paleta:{azul:'#1a1040', azul2:'#ff5c96', texto:'#170c33', gris:'#6a5f88', borde:'#e6def5', linea:'#efe9fa', fondo:'#0a0822', zona:['#f3ecff','#6a27c4'], marcaInnova:'#ffd660', pie:'#b7addd', chipAus:['#efe9fb','#4c3f73'], ausT:'#ffffff',
    campo:{color:'#e0286f', barra:'#e0286f', luz:0, fondo:['#e0286f','#ff8a4a'], sombra:'255,92,150'}, plantel:{color:'#0f8fc9', barra:'#0f8fc9', fondo:['#1486d8','#2fd6a8'], sombra:'92,206,255'}, aus:['#6a4bd0','#a06bff']},
  async preparar(){},
  // toda la hoja es la noche: cielo arriba, el lago de ahí para abajo
  fondo(ctx,W,alto,H,anio,libre){ const R=azar(97), X=W-1080, ag=H-34;
    ctx.fillStyle=lineal(ctx,0,0,0,ag,[0,'#050418'],[.4,'#140d3c'],[.72,'#3a1762'],[.9,'#7d2b6c'],[1,'#c9546a']); ctx.fillRect(0,0,W,ag+1);
    for(let i=0;i<W/5;i++){ ctx.fillStyle=`rgba(255,255,255,${(.25+R()*.65).toFixed(2)})`; const x=R()*W, y=R()*ag*.72, q=.5+R()*1.2; if(x<libre&&y<206||x>W-190&&y<76) continue; ctx.beginPath(); ctx.arc(x,y,q,0,TAU); ctx.fill(); }
    ctx.fillStyle=lineal(ctx,0,ag,0,alto,[0,'#6d2a66'],[.05,'#3b1a5c'],[.2,'#1c1246'],[.55,'#0d0b2c'],[1,'#080620']); ctx.fillRect(0,ag,W,alto-ag);
    // pólvora chica a la izquierda y el año escrito a la derecha
    const luces=[]; const chicos=[[104,300,46,3,0],[226,262,30,1,4],[474,270,38,5,0]]; for(let x=560;x<W-560;x+=150) chicos.push([x,190+R()*120,34+R()*26,Math.floor(R()*6),Math.floor(R()*6)]);
    pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; chicos.forEach(([x,y,r,a,b])=>{ ctx.strokeStyle=`rgba(${LUZ[a][0]},.35)`; ctx.lineWidth=1.6; ctx.setLineDash([2,6]); ctx.beginPath(); ctx.moveTo(x,y+r*.5); ctx.quadraticCurveTo(x-8,(y+ag)/2,x+4,ag-30); ctx.stroke(); ctx.setLineDash([]); estallido(ctx,R,x,y,r,a,b); luces.push([x,LUZ[a][0],r*.9]); }); });
    const k=1.05, an=122, x0=W-42-an*4+8, y0=180; pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; ctx.lineCap='round';
      for(let i=0;i<4;i++){ const col=LUZ[i%4], ox=x0+i*an, oy=y0+(i%2?8:-4), ps=puntos(TRAZO[anio[i]],3.1); brillo(ctx,ox+50*k,oy+80*k,128,col[0],.34); luces.push([ox+50*k,col[0],48]);
        ps.forEach((p,j)=>{ const x=ox+p.x*k, y=oy+p.y*k; if(j%3===0) brillo(ctx,x,y,17,col[0],.3);
          for(const s of [-1,1]) if(R()<.72){ const a=p.ang+s*Math.PI/2+(R()-.5)*1.1, L=6+Math.pow(R(),2.2)*30, x1=x+Math.cos(a)*L, y1=y+Math.sin(a)*L+L*.12; ctx.strokeStyle=lineal(ctx,x,y,x1,y1,[0,`rgba(${col[0]},.95)`],[1,`rgba(${col[0]},0)`]); ctx.lineWidth=1.5; ctx.beginPath(); ctx.moveTo(x,y); ctx.lineTo(x1,y1); ctx.stroke(); if(R()<.34){ ctx.fillStyle=`rgba(${col[0]},.95)`; ctx.beginPath(); ctx.arc(x1,y1,1.3,0,TAU); ctx.fill(); } } });
        ps.forEach((p,j)=>{ const x=ox+p.x*k+(R()-.5)*3.4, y=oy+p.y*k+(R()-.5)*3.4; ctx.fillStyle=j%3?col[1]:'#fff'; ctx.beginPath(); ctx.arc(x,y,2+R()*1.6,0,TAU); ctx.fill(); });
        // brasas que caen
        for(let q=0;q<22;q++){ const p=ps[Math.floor(R()*ps.length)], x=ox+p.x*k+(R()-.5)*20, y=oy+p.y*k+12+R()*46; ctx.fillStyle=`rgba(${col[0]},${(.25+R()*.55).toFixed(2)})`; ctx.beginPath(); ctx.arc(x,y,.8+R()*1.1,0,TAU); ctx.fill(); } } });
    // el volcán (dos cumbres) y los cerros, con la ciudad encendida a sus pies
    const cerro=(pts,c)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(-10,ag+2); pts.forEach(p=>p.length===2?ctx.lineTo(...p):ctx.bezierCurveTo(...p)); ctx.lineTo(W+10,ag+2); ctx.closePath(); ctx.fill(); };
    cerro([[-10,ag-30],[X-40,ag-34,X+60,ag-40,X+150,ag-62],[X+226,ag-80,X+282,ag-132,X+318,ag-140],[X+344,ag-142,X+356,ag-112,X+388,ag-104],[X+420,ag-92,X+434,ag-100,X+474,ag-101],[X+504,ag-95,X+520,ag-97,X+546,ag-100],[X+620,ag-80,X+720,ag-50,X+860,ag-40],[X+960,ag-32,W,ag-34,W+10,ag-30]],lineal(ctx,0,ag-140,0,ag,'#22103f','#3a1654'));
    cerro([[-10,ag-16],[X+80,ag-30,X+190,ag-18,X+300,ag-22],[X+460,ag-34,X+640,ag-20,X+780,ag-30],[X+900,ag-40,W-40,ag-24,W+10,ag-34]],'#170a36');
    pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; for(let i=0;i<W/3.4;i++){ const x=R()*W, y=ag-2-Math.pow(R(),1.9)*24, c=R(); ctx.fillStyle=c<.7?`rgba(255,206,110,${(.5+R()*.5).toFixed(2)})`:c<.88?'rgba(255,255,255,.8)':'rgba(120,214,255,.8)'; ctx.fillRect(x,y,1.6+R()*1.6,1.6+R()*1.6); if(R()<.1) brillo(ctx,x,y,8,'255,206,110',.5); } });
    // reflejos en el agua: rayitas que se abren y se apagan hacia abajo
    pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; ctx.beginPath(); ctx.rect(0,ag+1,W,alto-ag); ctx.clip(); const fin=Math.max(ag+700,alto); luces.forEach(([x,c,an2])=>{ pasa(ctx,()=>{ ctx.translate(x,ag); ctx.scale(1,(fin-ag)/110); brillo(ctx,0,0,95,c,.3); }); for(let y=ag+3;y<fin;y+=4+R()*3){ const t=(y-ag)/(fin-ag), a=(.12+.68*(1-t)*(1-t))*(.35+R()*.65), w=an2*(.5+t*1.3)*(.3+R()*.7); ctx.fillStyle=`rgba(${c},${a.toFixed(3)})`; ctx.fillRect(x-w/2+(R()-.5)*(10+t*46),y,w,1.5+t*1.6); } });
      for(let i=0;i<(alto-ag)*W/5200;i++){ const y=ag+4+Math.pow(R(),1.25)*(alto-ag), w=14+R()*70; ctx.fillStyle=`rgba(150,130,255,${(.03+R()*.08).toFixed(3)})`; ctx.fillRect(R()*W-20,y,w,1.4); } }); },
  async encabezado(){},
  tarjeta(ctx,x,y,w,h,a,cab,rrect){ pasa(ctx,()=>{ ctx.shadowColor=`rgba(${a.sombra||'200,130,255'},.75)`; ctx.shadowBlur=26; ctx.fillStyle='#fff'; rrect(x,y,w,h,20); ctx.fill(); }); ctx.fillStyle=lineal(ctx,x,y,x+w,y+h,'#ffffff','#fbf8ff'); rrect(x,y,w,h,20); ctx.fill();
    pasa(ctx,()=>{ rrect(x,y,w,h,20); ctx.clip(); ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); ctx.fillRect(x,y,9,h); ctx.globalAlpha=.1; ctx.fillStyle=lineal(ctx,x,0,x+w,0,...a.fondo); ctx.fillRect(x,y,w,cab-4); });
    ctx.strokeStyle=lineal(ctx,x,y,x+w,y,...a.fondo); ctx.lineWidth=2.5; rrect(x,y,w,h,20); ctx.stroke(); ctx.fillStyle=lineal(ctx,x+30,0,x+w-22,0,a.fondo[0],'rgba(200,180,240,.25)'); ctx.fillRect(x+30,y+cab-4,w-52,2); },
  numero(ctx,n,cx,cy,r,color){ const c2=color==='#0f8fc9'?'#2fd6a8':'#ff9a4a'; ctx.lineCap='round'; for(let k=0;k<16;k++){ const a=TAU*k/16; ctx.strokeStyle=k%2?color:c2; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(cx+Math.cos(a)*(r-2),cy+Math.sin(a)*(r-2)); ctx.lineTo(cx+Math.cos(a)*(r+(k%2?2:4)),cy+Math.sin(a)*(r+(k%2?2:4))); ctx.stroke(); } ctx.fillStyle=lineal(ctx,cx-r,cy-r,cx+r,cy+r,color,color); ctx.beginPath(); ctx.arc(cx,cy,r-3.5,0,TAU); ctx.fill(); return {tam:16,color:'#fff'}; },
  riel(ctx,x,y,w,h,a,rrect){ pasa(ctx,()=>{ ctx.shadowColor=`rgba(${a.sombra||'200,130,255'},.8)`; ctx.shadowBlur=22; ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); rrect(x,y,w,h,16); ctx.fill(); }); ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1.5; rrect(x+4,y+4,w-8,h-8,12); ctx.stroke();
    if(h>letrero(ctx,a)+86) for(const [yy,r] of [[y+26,11],[y+h-26,11]]){ ctx.lineCap='round'; for(let k=0;k<12;k++){ const q=TAU*k/12, L=k%2?r:r*.66; ctx.strokeStyle='rgba(255,255,255,.92)'; ctx.lineWidth=1.8; ctx.beginPath(); ctx.moveTo(x+w/2+Math.cos(q)*3.4,yy+Math.sin(q)*3.4); ctx.lineTo(x+w/2+Math.cos(q)*L,yy+Math.sin(q)*L); ctx.stroke(); } } },
  pie(ctx,x,y){ ctx.lineCap='round'; for(let k=0;k<12;k++){ const a=TAU*k/12, L=k%2?13:9; ctx.strokeStyle=LUZ[k%6][1]; ctx.lineWidth=2.2; ctx.beginPath(); ctx.moveTo(x+Math.cos(a)*4,y+Math.sin(a)*4); ctx.lineTo(x+Math.cos(a)*L,y+Math.sin(a)*L); ctx.stroke(); } }
};
export const ESTILOS={A:gala,B:robo,C:cielo};
