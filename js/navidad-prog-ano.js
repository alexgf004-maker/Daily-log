// Imagen «Compartir imagen» de Programación con el tema de Año Nuevo: «El cielo escribe el año».
// Toda la hoja es la noche: la pólvora escribe el año nuevo sobre el volcán y se refleja en el lago, con las tarjetas encima.
// El acomodo, los textos y los datos los pone index.html (progGenerarImagen); aquí solo se dibuja, directo en el canvas.
// Los adornos salen siempre iguales (azar con semilla) y no pasan por encima de los textos.
const TAU=Math.PI*2;
const azar=s=>()=>{ s=(s*16807)%2147483647; return (s-1)/2147483646; };
export const BANDA=262;   // alto extra del encabezado para el paisaje
export const paleta={azul:'#1a1040', azul2:'#ff5c96', texto:'#170c33', gris:'#6a5f88', borde:'#e6def5', linea:'#efe9fa', fondo:'#0a0822', zona:['#f3ecff','#6a27c4'], marcaInnova:'#ffd660', pie:'#b7addd',
  chipAus:['#efe9fb','#4c3f73'], ausT:'#ffffff',   // ausT: «Vacaciones:», «Permiso:»… van directo sobre la noche
  campo:{color:'#e0286f', barra:'#e0286f', fondo:['#e0286f','#ff8a4a'], brillo:'255,92,150'}, plantel:{color:'#0f8fc9', barra:'#0f8fc9', fondo:['#1486d8','#2fd6a8'], brillo:'92,206,255'}, aus:['#6a4bd0','#a06bff']};
const MORADO='200,130,255';
const LUZ=[['255,214,96','#ffd660'],['255,92,150','#ff5c96'],['92,206,255','#5cceff'],['120,255,176','#78ffb0'],[MORADO,'#c882ff'],['255,150,70','#ff9646']];
// Los números como trazo (caja de 100×160): la pólvora corre por la línea
const TRAZO=['M50 12C14 12 10 50 10 80C10 110 14 148 50 148C86 148 90 110 90 80C90 50 86 12 50 12Z','M22 40L56 12L56 148','M12 44C12 4 88 2 88 46C88 80 40 104 12 148L90 148',
  'M14 34C18 16 34 12 50 12C72 12 84 24 84 42C84 62 68 74 46 76C72 78 88 92 88 112C88 136 70 148 48 148C30 148 16 140 10 122','M66 148L66 12L10 106L92 106','M82 14L26 14L20 72C34 62 88 56 88 104C88 136 66 148 46 148C30 148 16 142 10 128',
  'M78 16C40 26 12 60 12 104C12 132 30 148 50 148C72 148 88 132 88 108C88 84 72 70 50 70C30 70 16 84 12 104','M12 14L88 14C70 52 48 96 42 148',
  'M50 78C20 74 14 56 14 44C14 22 30 12 50 12C70 12 86 22 86 44C86 56 80 74 50 78C18 82 10 100 10 114C10 136 28 148 50 148C72 148 90 136 90 114C90 100 82 82 50 78Z','M86 50C86 26 70 12 50 12C28 12 14 28 14 50C14 72 28 86 50 86C72 86 86 72 86 50C88 90 78 130 36 148'];
// Recorre el trazo (M, L, C y Z) y deja un punto cada «paso», con la dirección que lleva ahí
function puntos(d,paso){ const t=d.match(/[MLCZ]|-?[\d.]+/g), r=[]; let i=0, x=0, y=0, x0=0, y0=0, falta=0; const num=()=>+t[i++];
  const tramo=(f,k)=>{ let ax=x, ay=y; for(let j=1;j<=k;j++){ const [bx,by]=f(j/k), L=Math.hypot(bx-ax,by-ay), ang=Math.atan2(by-ay,bx-ax); for(;L&&falta<=L;falta+=paso) r.push({x:ax+(bx-ax)*falta/L,y:ay+(by-ay)*falta/L,ang}); falta-=L; ax=bx; ay=by; } x=ax; y=ay; };
  const recta=(bx,by)=>{ const ax=x, ay=y; tramo(q=>[ax+(bx-ax)*q,ay+(by-ay)*q],1); };
  while(i<t.length){ const o=t[i++]; if(o==='M'){ x0=x=num(); y0=y=num(); } else if(o==='L') recta(num(),num()); else if(o==='Z') recta(x0,y0);
    else { do{ const ax=x, ay=y, p=[num(),num(),num(),num(),num(),num()]; tramo(q=>{ const u=1-q, m=(a,b,c,e)=>u*u*u*a+3*u*u*q*b+3*u*q*q*c+q*q*q*e; return [m(ax,p[0],p[2],p[4]),m(ay,p[1],p[3],p[5])]; },24); }while(i<t.length&&!/[MLCZ]/.test(t[i])); } }
  return r; }
const lineal=(ctx,x0,y0,x1,y1,...c)=>{ const g=ctx.createLinearGradient(x0,y0,x1,y1); c.forEach((k,i)=>Array.isArray(k)?g.addColorStop(k[0],k[1]):g.addColorStop(i/(c.length-1),k)); return g; };
const brillo=(ctx,x,y,r,color,a)=>{ const g=ctx.createRadialGradient(x,y,0,x,y,r); g.addColorStop(0,`rgba(${color},${a})`); g.addColorStop(.35,`rgba(${color},${a*.42})`); g.addColorStop(1,`rgba(${color},0)`); ctx.fillStyle=g; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); };
const punto=(ctx,x,y,r,c)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.arc(x,y,r,0,TAU); ctx.fill(); };
const rayo=(ctx,x0,y0,x1,y1)=>{ ctx.beginPath(); ctx.moveTo(x0,y0); ctx.lineTo(x1,y1); ctx.stroke(); };
const pasa=(ctx,f)=>{ ctx.save(); f(); ctx.restore(); };

// Un estallido: rayos que caen un poco en la punta, con su puntito
function estallido(ctx,R,x,y,r,a,b){ const [rgb,hex]=LUZ[a], n=26+Math.round(R()*10); brillo(ctx,x,y,r*1.7,rgb,.42); ctx.lineCap='round'; ctx.lineWidth=2.1;
  for(let k=0;k<n;k++){ const q=TAU*k/n+R()*.1, L=r*(.76+R()*.26), x1=x+Math.cos(q)*L, y1=y+Math.sin(q)*L+L*L*.0088;
    ctx.strokeStyle=lineal(ctx,x,y,x1,y1,[0,`rgba(${rgb},0)`],[.3,`rgba(${rgb},.35)`],[1,hex]); ctx.beginPath(); ctx.moveTo(x+Math.cos(q)*r*.16,y+Math.sin(q)*r*.16); ctx.quadraticCurveTo(x+Math.cos(q)*L*.6,y+Math.sin(q)*L*.6,x1,y1); ctx.stroke();
    punto(ctx,x1,y1,1.7+R()*1.5,k%3?LUZ[b][1]:'#fff'); }
  brillo(ctx,x,y,r*.3,'255,255,255',.95); }
// Un número escrito con pólvora: halo, chispas hacia los lados, la línea de luz y brasas que caen. Todo va por tandas del
// mismo color (un solo trazo por tanda): así se arma rápido también en teléfonos modestos
function numeroPolvora(ctx,R,d,x0,y0,k,[rgb,hex]){ const ps=puntos(TRAZO[d],3.1).map(p=>({x:x0+p.x*k,y:y0+p.y*k,ang:p.ang})), chispas=[], puntas=[]; brillo(ctx,x0+50*k,y0+80*k,128,rgb,.34);
  pasa(ctx,()=>{ const linea=new Path2D(TRAZO[d]); ctx.translate(x0,y0); ctx.scale(k,k); ctx.lineCap=ctx.lineJoin='round'; ctx.strokeStyle=`rgba(${rgb},.02)`; for(let w=5;w<=35;w+=2){ ctx.lineWidth=w; ctx.stroke(linea); } });
  ps.forEach(({x,y,ang})=>{ for(const s of [-1,1]) if(R()<.72){ const a=ang+s*Math.PI/2+(R()-.5)*1.1, L=6+Math.pow(R(),2.2)*30, dx=Math.cos(a)*L, dy=Math.sin(a)*L+L*.12; chispas.push([x,y,dx,dy]); if(R()<.34) puntas.push([x+dx,y+dy,1.3]); } });
  ctx.lineCap='butt'; for(const [q0,q1,a,w] of [[0,.3,.85,1.6],[.3,.6,.55,1.5],[.6,.85,.28,1.4],[.85,1,.1,1.3]]){ ctx.strokeStyle=`rgba(${rgb},${a})`; ctx.lineWidth=w; ctx.beginPath(); chispas.forEach(([x,y,dx,dy])=>{ ctx.moveTo(x+dx*q0,y+dy*q0); ctx.lineTo(x+dx*q1,y+dy*q1); }); ctx.stroke(); }
  const tanda=(l,c)=>{ ctx.fillStyle=c; ctx.beginPath(); l.forEach(([x,y,r])=>{ ctx.moveTo(x+r,y); ctx.arc(x,y,r,0,TAU); }); ctx.fill(); };
  tanda(puntas,`rgba(${rgb},.95)`); const linea=ps.map(({x,y})=>[x+(R()-.5)*3.4,y+(R()-.5)*3.4,2+R()*1.6]); tanda(linea.filter((_,j)=>j%3),hex); tanda(linea.filter((_,j)=>j%3===0),'#fff');
  for(const a of ['.3','.5','.75']) tanda(Array.from({length:8},()=>{ const p=ps[Math.floor(R()*ps.length)]; return [p.x+(R()-.5)*20,p.y+12+R()*46,.8+R()*1.1]; }),`rgba(${rgb},${a})`); }

// La hoja completa. H: alto del encabezado; libre: hasta dónde llega el texto de la fecha (ahí no van estrellas)
export function fondo(ctx,W,alto,H,anio,libre){ const R=azar(97), X=W-1080, ag=H-34;   // ag: donde empieza el agua
  ctx.fillStyle=lineal(ctx,0,0,0,ag,[0,'#050418'],[.4,'#140d3c'],[.72,'#3a1762'],[.9,'#7d2b6c'],[1,'#c9546a']); ctx.fillRect(0,0,W,ag+1);
  for(let i=0;i<W/5;i++){ const x=R()*W, y=R()*ag*.72, r=.5+R()*1.2, a=.25+R()*.65; if(x<libre&&y<206||x>W-190&&y<76) continue; punto(ctx,x,y,r,`rgba(255,255,255,${a.toFixed(2)})`); }
  // pólvora a la izquierda (más si la hoja es ancha) y el año a la derecha
  const luces=[], chicos=[[172,300,46,3,0],[290,256,30,1,4],[474,270,38,5,0]]; for(let x=600;x<W-620;x+=150) chicos.push([x,190+R()*120,34+R()*26,Math.floor(R()*6),Math.floor(R()*6)]);
  pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter';
    chicos.forEach(([x,y,r,a,b])=>{ ctx.strokeStyle=`rgba(${LUZ[a][0]},.35)`; ctx.lineWidth=1.6; ctx.setLineDash([2,6]); ctx.beginPath(); ctx.moveTo(x,y+r*.5); ctx.quadraticCurveTo(x-8,(y+ag)/2,x+4,ag-30); ctx.stroke(); ctx.setLineDash([]); estallido(ctx,R,x,y,r,a,b); luces.push([x,LUZ[a][0],r*.9]); });
    const an=122, x0=W-34-an*anio.length; [...anio].forEach((d,i)=>{ numeroPolvora(ctx,R,d,x0+i*an,180+(i%2?8:-4),1.05,LUZ[i%4]); luces.push([x0+i*an+52,LUZ[i%4][0],48]); }); });
  // el volcán y la orilla con la ciudad encendida
  const cerro=(pts,c)=>{ ctx.fillStyle=c; ctx.beginPath(); ctx.moveTo(-10,ag+2); pts.forEach((p,i)=>i?ctx.bezierCurveTo(X+p[0],ag-p[1],X+p[2],ag-p[3],X+p[4],ag-p[5]):ctx.lineTo(-10,ag-p[0])); ctx.lineTo(W+10,ag+2); ctx.closePath(); ctx.fill(); };
  cerro([[30],[-40,34,60,40,150,62],[226,80,282,132,318,140],[344,142,356,112,388,104],[420,92,434,100,474,101],[504,95,520,97,546,100],[620,80,720,50,860,40],[960,32,1080,34,1090,30]],lineal(ctx,0,ag-140,0,ag,'#22103f','#3a1654'));
  cerro([[16],[80,30,190,18,300,22],[460,34,640,20,780,30],[900,40,1040,24,1090,34]],'#170a36');
  pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; for(let i=0;i<W/3.4;i++){ const x=R()*W, y=ag-2-Math.pow(R(),1.9)*24, c=R(); ctx.fillStyle=c<.7?`rgba(255,206,110,${(.5+R()*.5).toFixed(2)})`:c<.88?'rgba(255,255,255,.8)':'rgba(120,214,255,.8)'; ctx.fillRect(x,y,1.6+R()*1.6,1.6+R()*1.6); if(R()<.1) brillo(ctx,x,y,8,'255,206,110',.5); } });
  // el lago: el color del agua y el resplandor de cada luz se pintan en chiquito y se estiran (es lo mismo a la vista y mucho más rápido)
  const agua=document.createElement('canvas'), A=agua.getContext('2d'), z=8, hA=(alto-ag)/z; agua.width=Math.ceil(W/z); agua.height=Math.ceil(hA);
  A.fillStyle=lineal(A,0,0,0,hA,[0,'#6d2a66'],[.05,'#3b1a5c'],[.2,'#1c1246'],[.55,'#0d0b2c'],[1,'#080620']); A.fillRect(0,0,agua.width,agua.height); A.globalCompositeOperation='lighter';
  luces.forEach(([x,c])=>pasa(A,()=>{ A.translate(x/z,0); A.scale(1/z,Math.min(7,(alto-ag)/95)/z); brillo(A,0,0,95,c,.34); }));
  ctx.drawImage(agua,0,0,W/z,hA,0,ag,W,alto-ag);
  // y encima las olitas: apretadas en la orilla, más grandes, separadas y tenues hacia abajo
  pasa(ctx,()=>{ ctx.globalCompositeOperation='lighter'; ctx.beginPath(); ctx.rect(0,ag+1,W,alto-ag); ctx.clip(); const fin=Math.max(ag+700,alto), hasta=Math.min(fin,alto), ola=(x,y,w,h)=>{ ctx.moveTo(x+w,y); ctx.ellipse(x,y,w,h,0,0,TAU); };
    luces.forEach(([x,c,an])=>{ const tandas=Array.from({length:12},()=>[]);
      for(let y=ag+3,t=0;y<hasta;y+=3+t*8+R()*(2+t*7)){ t=(y-ag)/(fin-ag); const w=an*(.42+t*1.25)*(.35+R()*.65), a=(.24+.56*Math.pow(1-t,2.2))*(.45+R()*.55); const ox=x+(R()-.5)*(9+t*60), q=Math.min(11,Math.floor(a*14)); tandas[q].push([ox,y,w/2,.9+t*1.5]); if(R()<.3+t*.6) tandas[q>>1].push([ox+(R()<.5?-1:1)*w*(.5+R()*.45),y+(R()-.5)*(4+t*12),w*(.12+R()*.22),.8+t]); }
      tandas.forEach((l,q)=>{ if(!l.length) return; ctx.fillStyle=`rgba(${c},${((q+.5)/14).toFixed(3)})`; ctx.beginPath(); l.forEach(o=>ola(...o)); ctx.fill(); }); });
    for(const a of [.04,.06,.09]){ ctx.fillStyle=`rgba(150,130,255,${a})`; ctx.beginPath(); for(let i=0;i<(alto-ag)*W/27000;i++) ola(R()*W,ag+4+Math.pow(R(),1.25)*(alto-ag),8+R()*38,.9); ctx.fill(); } }); }

// Resplandor alrededor de una caja: varios bordes anchos y tenues, uno sobre otro (se ve como una sombra de color y cuesta mucho menos)
const aura=(ctx,x,y,w,h,r,color,rrect)=>{ ctx.strokeStyle=`rgba(${color},.058)`; for(let g=4;g<=22;g+=2){ ctx.lineWidth=g; rrect(x,y,w,h,r); ctx.stroke(); } };
// Tarjeta de campaña: blanca, con borde de luz del color del área. cab: alto de la cabecera
export function tarjeta(ctx,x,y,w,h,a,cab,rrect){
  aura(ctx,x,y,w,h,20,a.brillo||MORADO,rrect); ctx.fillStyle='#ffffff'; rrect(x,y,w,h,20); ctx.fill();
  pasa(ctx,()=>{ rrect(x,y,w,h,20); ctx.clip(); ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); ctx.fillRect(x,y,9,h); ctx.globalAlpha=.1; ctx.fillStyle=lineal(ctx,x,0,x+w,0,...a.fondo); ctx.fillRect(x,y,w,cab-4); });
  ctx.strokeStyle=lineal(ctx,x,y,x+w,y,...a.fondo); ctx.lineWidth=2.5; rrect(x,y,w,h,20); ctx.stroke(); ctx.fillStyle=lineal(ctx,x+30,0,x+w-22,0,a.fondo[0],'rgba(200,180,240,.25)'); ctx.fillRect(x+30,y+cab-4,w-52,2); }
// El número del grupo como un estallido (el texto lo pone index.html)
export function numero(ctx,cx,cy,r,color){ const c2=color===paleta.plantel.color?'#2fd6a8':'#ff9a4a'; ctx.lineCap='round'; ctx.lineWidth=2.2;
  for(const s of [0,1]){ ctx.strokeStyle=s?color:c2; ctx.beginPath(); for(let k=s;k<16;k+=2){ const a=TAU*k/16, L=r+(s?2:4); ctx.moveTo(cx+Math.cos(a)*(r-2),cy+Math.sin(a)*(r-2)); ctx.lineTo(cx+Math.cos(a)*L,cy+Math.sin(a)*L); } ctx.stroke(); } punto(ctx,cx,cy,r-3.5,color); }
// Barra del área; los dos estallidos solo si caben sin tocar el nombre (letrero: lo que mide)
export function riel(ctx,x,y,w,h,a,letrero,rrect){
  aura(ctx,x,y,w,h,16,a.brillo||MORADO,rrect); ctx.fillStyle=lineal(ctx,0,y,0,y+h,...a.fondo); rrect(x,y,w,h,16); ctx.fill(); ctx.strokeStyle='rgba(255,255,255,.35)'; ctx.lineWidth=1.5; rrect(x+4,y+4,w-8,h-8,12); ctx.stroke();
  if(h>letrero+86) for(const yy of [y+26,y+h-26]){ ctx.lineCap='round'; ctx.strokeStyle='rgba(255,255,255,.92)'; ctx.lineWidth=1.8; for(let k=0;k<12;k++){ const q=TAU*k/12, L=k%2?11:7.3; rayo(ctx,x+w/2+Math.cos(q)*3.4,yy+Math.sin(q)*3.4,x+w/2+Math.cos(q)*L,yy+Math.sin(q)*L); } } }
export function pie(ctx,x,y){ ctx.lineCap='round'; ctx.lineWidth=2.2; for(let k=0;k<12;k++){ const a=TAU*k/12, L=k%2?13:9; ctx.strokeStyle=LUZ[k%6][1]; rayo(ctx,x+Math.cos(a)*4,y+Math.sin(a)*4,x+Math.cos(a)*L,y+Math.sin(a)*L); } }
