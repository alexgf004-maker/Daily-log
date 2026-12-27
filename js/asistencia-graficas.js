// Gráficas del Excel de asistencia, dibujadas en un lienzo que nunca se pone en la pantalla.
// Antes se armaban con HTML dentro de la propia página (900 px de ancho) y se les tomaba una foto con html2canvas: en
// el celular la página se encogía para que cupieran, se veían las gráficas al lado y todo se congelaba hasta minutos.
// Aquí cada una tarda milésimas y sale igual desde un celular que desde una computadora.
// Si cambia el diseño de las gráficas en index.html (agVistaGrupo, agDiaPersona, agSemana), se cambia también aquí.
const ESC=2;                                   // el doble de puntos: nítidas al acercarse o imprimir
const C={ok:'#10b981',tarde:'#ef4444',temp:'#f59e0b',aus:'#8b5cf6',asu:'#94a3b8',txt:'#0f172a',txt2:'#5b6a80',azul:'#1e3a5f',borde:'#e8edf4',linea:'#e2e8f0',pista:'#94a3b8'};
const letra=(peso,px)=>`${peso} ${px}px 'Plus Jakarta Sans',system-ui,sans-serif`;
const DIA=['dom','lun','mar','mié','jue','vie','sáb'], DIA_L=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'], DIA_C=['Dom','Lun','Mar','Mié','Jue','Vie','Sáb'];
const dow=fe=>new Date(fe+'T12:00:00').getDay(), num=fe=>parseInt(fe.slice(8)), diaTxt=fe=>`${DIA[dow(fe)]} ${num(fe)}`;
const corto=n=>String(n||'').trim().split(/\s+/).slice(0,2).join(' ');
const pct=(a,b)=>b?Math.round(a/b*100):0;

function lienzo(w,h){
  const c=document.createElement('canvas'); c.width=Math.round(w*ESC); c.height=Math.round(h*ESC);
  const x=c.getContext('2d',{willReadFrequently:true}); x.scale(ESC,ESC); x.fillStyle='#fff'; x.fillRect(0,0,w,h); x.textBaseline='alphabetic';
  return {c,x,w,h};
}
const base=(arriba,alto,px)=>arriba+(alto-1.26*px)/2+1.038*px;   // línea de las letras dentro de un renglón, como en CSS
function caja(x,l,t,w,h,r){
  const q=Array.isArray(r)?r:[r,r,r,r], m=Math.min(w,h)/2, [a,b,c,d]=q.map(v=>Math.max(0,Math.min(v,m)));
  x.beginPath(); x.moveTo(l+a,t); x.lineTo(l+w-b,t); x.arcTo(l+w,t,l+w,t+b,b); x.lineTo(l+w,t+h-c); x.arcTo(l+w,t+h,l+w-c,t+h,c);
  x.lineTo(l+d,t+h); x.arcTo(l,t+h,l,t+h-d,d); x.lineTo(l,t+a); x.arcTo(l,t,l+a,t,a); x.closePath();
}
// Un cuadro de color; «sin» (sin marcar) es blanco con borde punteado
function bloque(x,tipo,l,t,w,h,r=4){
  if(tipo==='sin'||tipo==='falta'){ x.save(); caja(x,l+.75,t+.75,Math.max(.5,w-1.5),Math.max(.5,h-1.5),Math.max(0,r-.75)); x.fillStyle='#fff'; x.fill(); x.setLineDash(Math.min(w,h)<12?[2.6,1.9]:[4,2.6]); x.lineWidth=1.3; x.strokeStyle=C.pista; x.stroke(); x.restore(); return; }
  caja(x,l,t,w,h,r); x.fillStyle=C[tipo]; x.fill();
}
function txt(x,t,l,b,fuente,color,alin='left'){ x.font=fuente; x.fillStyle=color; x.textAlign=alin; x.fillText(t,l,b); }
// Frase con partes en negrita entre asteriscos; baja de renglón si no cabe. Devuelve cuántos renglones usó
function frase(x,t,l,arriba,ancho,px=11.5){
  const alto=px*1.45, pal=[]; let b=false;
  t.split('*').forEach((p,i)=>{ b=i%2===1; p.split(/(\s+)/).forEach(w=>{ if(w) pal.push([w,b]); }); });
  let cx=l, r=0;
  pal.forEach(([w,neg])=>{ x.font=letra(neg?700:400,px); const an=x.measureText(w).width; if(cx+an>l+ancho&&w.trim()&&cx>l){ cx=l; r++; } if(!w.trim()&&cx===l) return; x.fillStyle=neg?C.txt:C.txt2; x.textAlign='left'; x.fillText(w,cx,base(arriba+r*alto,alto,px)); cx+=an; });
  return r+1;
}
const renglones=(t,ancho,px=11.5)=>{ const x=document.createElement('canvas').getContext('2d'); return frase(x,t,0,0,ancho,px); };
function tarjeta(x,l,t,w,h){ caja(x,l+.5,t+.5,w-1,h-1,16); x.fillStyle='#fff'; x.fill(); x.lineWidth=1; x.strokeStyle=C.borde; x.stroke(); }
// Leyenda: [[tipo, texto, redondo]]. Devuelve la altura que ocupa
function leyenda(x,items,l,arriba,ancho,pinta=true){
  const px=11, alto=13.9; let cx=l, y=arriba; x.font=letra(400,px);
  items.forEach(([tipo,t,redondo])=>{
    const cua=tipo?14:0, an=cua+x.measureText(t).width;
    if(cx+an>l+ancho&&cx>l){ cx=l; y+=alto+6; }
    if(pinta){
      if(tipo==='just'){ x.beginPath(); x.arc(cx+4.5,y+alto/2,3.4,0,7); x.fillStyle='#fff'; x.fill(); x.lineWidth=2.2; x.strokeStyle=C.pista; x.stroke(); }
      else if(tipo&&redondo){ x.beginPath(); x.arc(cx+4.5,y+alto/2,4.5,0,7); x.fillStyle=C[tipo]; x.fill(); }
      else if(tipo) bloque(x,tipo,cx,y+alto/2-4.5,9,9,3);
      txt(x,t,cx+cua,base(y,alto,px),letra(400,px),C.txt2);
    }
    cx+=an+12;
  });
  return y+alto-arriba;
}
const ANCHO=880, PAD=17;
function cabeza(x,titulo,sub,l,t,w){ txt(x,titulo,l+PAD,base(t+15,17.6,14),letra(800,14),C.txt); return 15+17.6+2+frase(x,sub,l+PAD,t+15+17.6+2,w-2*PAD)*16.7; }

// ── Las cuatro cifras ──
function cifras(k,a){
  const h=60, {c,x,w}=lienzo(ANCHO,h), gap=8, an=(w-gap*3)/4;
  const T=[
    ['#007a52','#069563','#fff',k.ent?pct(k.ent-k.tarde,k.ent)+'%':'—','Entradas a tiempo'],
    ['#1e3a5f','#2563eb','#fff',k.pl===null?'—':a.hora(420+k.pl),'Llegada promedio'+(k.pl===null?'':' · '+a.dif(k.pl,'antes','tarde'))],
    ['#dc2626','#ef4444','#fff',String(k.tarde),'Llegadas tarde'+(k.minTarde?' · '+a.hm(k.minTarde):'')],
    ['#f59e0b','#fbb034','#3f1d02',String(k.temp),'Salidas antes'+(k.minTemp?' · '+a.hm(k.minTemp):'')]
  ];
  T.forEach(([c1,c2,col,v,l],i)=>{
    const L=i*(an+gap), g=x.createLinearGradient(L,0,L+an*.75,h*1.6); g.addColorStop(0,c1); g.addColorStop(1,c2);
    caja(x,L,0,an,h,14); x.fillStyle=g; x.fill();
    txt(x,v,L+12,base(11,22,20),letra(800,20),col); x.globalAlpha=.93; txt(x,l,L+12,base(35,13.9,11),letra(600,11),col); x.globalAlpha=1;
  });
  return {c,x,w,h,finos:true};   // degradados: con 256 colores se verían las franjas
}

// ── ¿Quién llega tarde (o sale antes) más seguido? ──
function ranking(D,ent){
  const SEG=ent?['tarde','sin','ok','aus','asu']:['temp','sin','ok','aus','asu'], malo=SEG[0], de=p=>ent?p.cE:p.cS;
  const lista=[...D.personas].sort((a,b)=>de(b)[malo]-de(a)[malo]||de(b).sin-de(a).sin||a.nombre.localeCompare(b.nombre));
  const ley=[[malo,ent?'Llegó tarde':'Salió antes'],['sin','Sin marcar'],['ok',ent?'A tiempo':'A su hora'],['aus','Ausencia justificada'],['asu','Asueto']];
  const h=51.3+14+lista.length*27-7+12+13.9+13, {c,x,w}=lienzo(ANCHO,h);
  tarjeta(x,0,0,w,h); let y=cabeza(x,ent?'¿Quién llega tarde más seguido?':'¿Quién sale antes más seguido?','Cada barra son los días del mes de una persona.',0,0,w)+14;
  const bl=PAD+130, ba=w-PAD-64-10-bl;
  lista.forEach(p=>{
    const q=de(p), hay=SEG.filter(s=>q[s]), tot=SEG.reduce((a,s)=>a+q[s],0)||1, libre=ba-2*(hay.length-1);
    let nom=corto(p.nombre); x.font=letra(700,12); while(x.measureText(nom).width>120&&nom.length>4) nom=nom.slice(0,-2)+'…';
    txt(x,nom,PAD,base(y,20,12),letra(700,12),C.txt);
    let bx=bl; hay.forEach(s=>{ const an=libre*q[s]/tot; bloque(x,s,bx,y,an,20); bx+=an+2; });
    const de2=` de ${tot}`; x.font=letra(400,11.5); const ad=x.measureText(de2).width; txt(x,de2,w-PAD,base(y,20,11.5)+1,letra(400,11.5),C.txt2,'right'); txt(x,String(q[malo]),w-PAD-ad,base(y,20,14),letra(700,14),C.txt,'right');
    y+=27;
  });
  leyenda(x,ley,PAD,y-7+12,w-2*PAD);
  return {c,x,w,h};
}

// ── El grupo, día por día ──
function porDia(D,ent){
  const pd=ent?D.porDiaE:D.porDiaS, f=D.fechas, malo=ent?'tarde':'temp', SEG=['ok',malo,'sin','aus','asu'];
  const max=Math.max(1,...f.map(fe=>SEG.reduce((a,s)=>a+pd[fe][s],0))), peor=f.reduce((m,fe)=>pd[fe][malo]>m.v?{fe,v:pd[fe][malo]}:m,{fe:null,v:0});
  const h=270, {c,x,w}=lienzo(ANCHO,h); tarjeta(x,0,0,w,h);
  let y=cabeza(x,ent?'Entradas del grupo, día por día':'Salidas del grupo, día por día',peor.fe?`El día con más ${ent?'llegadas tarde':'salidas antes'} fue el *${diaTxt(peor.fe)}* (${peor.v} ${peor.v===1?'persona':'personas'}).`:`Nadie ${ent?'llegó tarde':'salió antes'} este mes.`,0,0,w)+14;
  const gap=3, an=(w-2*PAD-gap*(f.length-1))/f.length, A=149;
  f.forEach((fe,i)=>{
    const hay=SEG.filter(s=>pd[fe][s]), L=PAD+i*(an+gap), tot=hay.reduce((a,s)=>a+pd[fe][s],0), alto=tot/max*A-2*(hay.length-1); let ab=y+A;
    hay.forEach(s=>{ const hh=Math.max(3,alto*pd[fe][s]/tot); bloque(x,s,L,ab-hh,an,hh,3); ab-=hh+2; });
    txt(x,String(num(fe)),L+an/2,base(y+150+4,12.6,10),letra(700,10),C.txt2,'center');
  });
  x.fillStyle=C.linea; x.fillRect(PAD,y+A,w-2*PAD,1);
  leyenda(x,[['ok',ent?'A tiempo':'A su hora'],[malo,ent?'Llegó tarde':'Salió antes'],['sin','Sin marcar'],['aus','Ausencia justificada'],['asu','Asueto']],PAD,y+150+4+12.6+12,w-2*PAD);
  return {c,x,w,h};
}

// ── Por día de la semana ──
function semana(sem){
  const ds=[1,2,3,4,5,6].filter(d=>sem[d]&&(sem[d].n||sem[d].ns)), V=ds.map(d=>({d,t:pct(sem[d].t,sem[d].n),s:pct(sem[d].s,sem[d].ns)}));
  const maxP=Math.max(10,...V.map(v=>Math.max(v.t,v.s))), peor=V.reduce((m,v)=>v.t>m.t?v:m,{t:0,d:null});
  const w0=430, h=51.3+14+Math.max(1,V.length)*41-10+12+13.9+13, {c,x,w}=lienzo(w0,h); tarjeta(x,0,0,w,h);
  let y=cabeza(x,'Por día de la semana',peor.d?`Los *${DIA_L[peor.d]}* es cuando más llegan tarde.`:'Nadie llegó tarde este mes.',0,0,w)+14;
  const bl=PAD+42, ba=w-PAD-bl;
  if(!V.length) txt(x,'Sin marcas',PAD,y+18,letra(400,11.5),C.txt2);
  V.forEach(v=>{
    const p=v.d===peor.d; txt(x,DIA_C[v.d],PAD,base(y,31,12),letra(p?800:700,12),p?C.txt:C.txt2);
    [[v.t,'tarde'],[v.s,'temp']].forEach(([q,s],i)=>{ const t=y+i*17, an=Math.max(2,q/maxP*.82*ba); caja(x,bl,t+2.5,an,9,[0,4,4,0]); x.fillStyle=C[s]; x.fill(); txt(x,q+'%',bl+an+6,base(t,14,11),letra(700,11),C.txt2); });
    y+=41;
  });
  leyenda(x,[['tarde','% de entradas tarde'],['temp','% de salidas antes de hora']],PAD,y-10+12,w-2*PAD);
  return {c,x,w,h};
}

// ── Una persona: hora de cada día contra la hora oficial ──
function datosDia(p,fechas,ent,a){
  const key=ent?'dE':'dS', difs=fechas.map(fe=>p.dias[fe]?.[key]).filter(v=>v!=null);
  let lim=Math.max(30,Math.ceil(Math.max(0,...difs.map(Math.abs))/15)*15); if(lim>45) lim=Math.ceil(lim/30)*30; lim=Math.min(ent?60:90,lim);
  let peor=null; fechas.forEach(fe=>{ const v=p.dias[fe]?.[key]; if(v==null) return; if(ent?(v>0&&(!peor||v>peor.v)):(v<0&&(!peor||v<peor.v))) peor={fe,v}; });
  const malos=ent?p.tarde:p.temp, n=difs.length, cual=q=>`*${p.dias[q.fe].d[ent?'entrada':'salida'].horaStr} el ${diaTxt(q.fe)}*`;
  const sub=!n?'Sin marcas este mes.':ent?`Llegó tarde *${malos} de ${n}* días${peor?`; lo más tarde fue ${cual(peor)}`:''}.`:`Salió antes de su hora *${malos} de ${n}* días${peor?`; lo más temprano fue ${cual(peor)}`:''}.`;
  const sab=fechas.some(fe=>dow(fe)===6&&p.dias[fe]?.[key]!=null);
  const ley=[['ok',ent?'A tiempo':'A su hora o después',1],[ent?'tarde':'temp',ent?'Tarde':'Antes de su hora',1],['just','Justificado',1],['sin','Sin marcar']]; if(sab) ley.push(['',`Sábados: contra su hora (${ent?'6:00':'14:00'})`]);
  const etq=m=>ent&&!p.mixto?a.hora((p.ref??420)+m):m===0?'Hora':(m<0?'−':'+')+(Math.abs(m)>=60?(Math.abs(m)/60)+' h':Math.abs(m)+' min');
  return {key,lim,peor,sub,ley,etq,ent};
}
function tarjetaPersona(x,p,fechas,q,l,w,h,rSub){
  const {ent,key,lim,peor}=q; tarjeta(x,l,0,w,h);
  cabeza(x,ent?'Hora de entrada cada día':'Hora de salida cada día',q.sub,l,0,w); let y=15+17.6+2+rSub*16.7+10;
  // píldoras: qué significa arriba y abajo de la línea
  const pil=ent?[['▲ TARDE','#fef2f2','#dc2626'],['▼ A TIEMPO','#f0fdf4','#047857']]:[['▲ DESPUÉS DE SU HORA','#f0fdf4','#047857'],['▼ ANTES DE SU HORA','#fffbeb','#b45309']];
  let px=l+w-PAD; [...pil].reverse().forEach(([t,f,c])=>{ x.font=letra(800,10); const an=x.measureText(t).width+16; caja(x,px-an,y,an,18.6,9.3); x.fillStyle=f; x.fill(); txt(x,t,px-an+8,base(y,18.6,10),letra(800,10),c); px-=an+6; });
  y+=18.6-4+14; const L=l+PAD+50, A=w-2*PAD-50, H=170, Y=d=>y+H-(Math.max(-lim,Math.min(lim,d))+lim)/(2*lim)*H;
  caja(x,L,y,A,H/2,[8,8,0,0]); x.fillStyle=ent?'#fef2f2':'#f0fdf4'; x.fill(); caja(x,L,y+H/2,A,H/2,[0,0,8,8]); x.fillStyle=ent?'#f0fdf4':'#fffbeb'; x.fill();
  const paso=lim<=45?15:30, M=[0]; for(let m=paso;m<=lim;m+=paso) M.push(m,-m);
  M.forEach(m=>{ if(m){ x.fillStyle='rgba(148,163,184,.28)'; x.fillRect(L,Y(m),A,1); } txt(x,q.etq(m),L-7,Y(m)+3.8,letra(m?400:800,10),m?C.txt2:C.azul,'right'); });
  x.save(); x.setLineDash([6,4]); x.lineWidth=2; x.strokeStyle=C.azul; x.beginPath(); x.moveTo(L,Y(0)); x.lineTo(L+A,Y(0)); x.stroke(); x.restore();
  const n=fechas.length, X=i=>L+(i+.5)/n*A;
  // línea que une los días seguidos con marca
  x.lineWidth=1.5; x.lineJoin='round'; x.strokeStyle=C.pista; let tr=[]; const suelta=()=>{ if(tr.length>1){ x.beginPath(); tr.forEach(([a,b],i)=>i?x.lineTo(a,b):x.moveTo(a,b)); x.stroke(); } tr=[]; };
  fechas.forEach((fe,i)=>{ const it=p.dias[fe]; if(it&&it[key]!=null) tr.push([X(i),Y(it[key])]); else if(it) suelta(); }); suelta();
  fechas.forEach((fe,i)=>{
    const it=p.dias[fe]; txt(x,String(num(fe)),X(i),base(y+H+20,12.6,10),letra(700,10),C.txt2,'center'); if(!it) return;
    if(it[key]==null){ bloque(x,it.c==='aus'||it.c==='asu'?it.c:'sin',X(i)-5,y+H+4,10,10,3); return; }
    const v=it[key], mal=ent?v>0:v<0, just=mal&&it.d[ent?'entrada':'salida'].justificado, cy=Y(v);
    x.save(); x.shadowColor='rgba(15,23,42,.28)'; x.shadowBlur=3*ESC; x.shadowOffsetY=ESC; x.beginPath(); x.arc(X(i),cy,7,0,7); x.fillStyle='#fff'; x.fill(); x.restore();
    x.beginPath(); if(just){ x.arc(X(i),cy,4.25,0,7); x.fillStyle='#fff'; x.fill(); x.lineWidth=2.5; x.strokeStyle=C.pista; x.stroke(); } else { x.arc(X(i),cy,5.5,0,7); x.fillStyle=mal?C[ent?'tarde':'temp']:C.ok; x.fill(); }
  });
  if(peor){   // la hora del peor día, escrita junto al punto
    const i=fechas.indexOf(peor.fe), t=p.dias[peor.fe].d[ent?'entrada':'salida'].horaStr, xp=(i+.5)/n*100, yp=(y+H-Y(peor.v))/H*100; x.font=letra(800,10.5); const an=x.measureText(t).width+6;
    const tx=xp>88?X(i)+9.5-an:xp<12?X(i)-9.5:X(i)-an/2, ty=yp>78?Y(peor.v)+8.5:Y(peor.v)-8.5-13.2; caja(x,tx,ty,an,13.2,4); x.fillStyle='rgba(255,255,255,.94)'; x.fill(); txt(x,t,tx+3,base(ty,13.2,10.5),letra(800,10.5),C.txt);
  }
  leyenda(x,q.ley,l+PAD,y+H+20+12.6+12,w-2*PAD);
}
function persona(p,a){
  const w=980, gap=12, an=(w-gap)/2, fechas=Object.keys(p.dias).sort(), E=datosDia(p,fechas,true,a), S=datosDia(p,fechas,false,a);
  const rSub=Math.max(renglones(E.sub,an-2*PAD),renglones(S.sub,an-2*PAD)), m=document.createElement('canvas').getContext('2d'), hl=Math.max(leyenda(m,E.ley,0,0,an-2*PAD,false),leyenda(m,S.ley,0,0,an-2*PAD,false));
  const h=15+17.6+2+rSub*16.7+10+18.6-4+14+170+20+12.6+12+hl+13, {c,x}=lienzo(w,h);
  tarjetaPersona(x,p,fechas,E,0,an,h,rSub); tarjetaPersona(x,p,fechas,S,an+gap,an,h,rSub);
  return {c,x,w,h};
}

// Las letras tienen que estar cargadas antes de dibujar (si no llegan en 3 s, salen con las del teléfono)
export async function letrasListas(){
  if(!document.fonts?.load) return;
  await Promise.race([Promise.all([400,600,700,800].map(p=>document.fonts.load(`${p} 14px 'Plus Jakarta Sans'`))).catch(()=>{}),new Promise(r=>setTimeout(r,3000))]);
}
// Imagen lista para el Excel. comprimir(px,an,al) la hace en segundo plano; si no se puede, la hace el navegador aquí.
// Suelta el lienzo enseguida para no llenar la memoria del celular
export async function aImagen({c,x,w,h,finos},comprimir){
  let png=finos?null:await comprimir(x.getImageData(0,0,c.width,c.height).data.buffer,c.width,c.height).catch(()=>null);
  if(!png){ const b=await new Promise((ok,mal)=>c.toBlob(q=>q?ok(q):mal(new Error('no se pudo dibujar una gráfica')),'image/png')); png=await b.arrayBuffer(); }
  c.width=c.height=0;
  return {png, w:Math.round(w), h:Math.round(h)};
}
// D = agDatos(); a = {hora, dif, hm}: cómo escribe la app las horas y los minutos
export const delGrupo=(D,a)=>[()=>cifras({...D.k,pl:D.prom(D.lleg)},a),()=>ranking(D,true),()=>ranking(D,false),()=>porDia(D,true),()=>porDia(D,false),()=>semana(D.sem)];
export const dePersona=(p,a)=>persona(p,a);
