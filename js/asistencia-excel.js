// Arma el archivo de Excel de la asistencia (con ExcelJS) a partir de datos ya listos: no lee la base ni toca la pantalla.
// Corre en segundo plano (Worker) para que la app no se trabe mientras tanto. Si el navegador no puede, la misma función
// corre en la página: la carga exportarAsistencia (index.html) con cargarScript y queda en window.armarExcelAsistencia.
(function(G){
'use strict';
const AZUL='FF1E3A5F', solido=c=>({type:'pattern',pattern:'solid',fgColor:{argb:c}});
function cabecera(row,alto=30){
  row.eachCell(c=>{ c.font={bold:true,color:{argb:'FFFFFFFF'}}; c.fill=solido(AZUL); c.alignment={vertical:'middle',horizontal:'center',wrapText:true}; });
  row.height=alto;
}
function titulo(ws,txt,sub,cols){
  ws.mergeCells(1,1,1,cols); ws.mergeCells(2,1,2,cols);
  const t=ws.getCell(1,1); t.value=txt; t.font={bold:true,size:16,color:{argb:'FFFFFFFF'}}; t.fill=solido(AZUL); t.alignment={vertical:'middle',indent:1};
  const s=ws.getCell(2,1); s.value=sub; s.font={size:10,color:{argb:'FF475569'}}; s.alignment={indent:1};
  ws.getRow(1).height=30;
}
// Pone una imagen y devuelve la fila siguiente libre (filas de 20 px)
function imagen(wb,ws,img,fila){
  if(!img) return fila;
  ws.addImage(wb.addImage({buffer:img.png,extension:'png'}),{tl:{col:0,row:fila},ext:{width:img.w,height:img.h},editAs:'oneCell'});
  return fila+Math.ceil(img.h/20)+2;
}
const respiro=()=>new Promise(r=>setTimeout(r,0));

// d: {nomMes, cifras, fechas, grupo:[imagen], mapa:[{nombre,dias:[null|{c,nota}],tot:[4]}], personas:[{nombre,frase,img}], resumen:[[…]], detalle:[[…]]}
G.armarExcelAsistencia=async function(d,avance){
  const paso=async(t,f)=>{ avance&&avance(t,f); await respiro(); };
  const wb=new G.ExcelJS.Workbook(); wb.creator='INNOVA · Registro de Planilla'; wb.created=new Date();
  await paso('Armando las hojas',.1);

  // ── Gráficas del grupo ──
  const wsG=wb.addWorksheet('Gráficas',{views:[{showGridLines:false}]});
  wsG.columns=Array.from({length:14},()=>({width:10}));
  titulo(wsG,`Asistencia · ${d.nomMes}`,d.cifras,14);
  let f=3; for(const img of d.grupo) f=imagen(wb,wsG,img,f);

  // ── Mapa del mes (celdas de colores) ──
  const wsM=wb.addWorksheet('Mapa del mes',{views:[{state:'frozen',xSplit:1,ySplit:4}]});
  const F=d.fechas, n=F.length, nc=n+5, TOT=['Tarde','Salió antes','Sin marcar','Marca olvidada'];
  titulo(wsM,`Mapa del mes · ${d.nomMes}`,'T = llegó tarde · S = salió antes · X = sin marcar · J = ausencia justificada · F = asueto · vacío = a tiempo',nc);
  wsM.getColumn(1).width=28;
  F.forEach((_,i)=>{ wsM.getColumn(i+2).width=4.3; }); TOT.forEach((_,i)=>{ wsM.getColumn(n+2+i).width=11; });
  const r3=wsM.getRow(3), r4=wsM.getRow(4);
  r3.getCell(1).value='Colaborador'; r4.getCell(1).value='';
  F.forEach((fe,i)=>{ r3.getCell(i+2).value=parseInt(fe.slice(8)); r4.getCell(i+2).value=['D','L','M','M','J','V','S'][new Date(fe+'T12:00:00').getDay()]; });
  TOT.forEach((t,i)=>{ r3.getCell(n+2+i).value=t; });
  cabecera(r3,22);
  for(let c=1;c<=nc;c++){ const x=r4.getCell(c); x.font={bold:true,size:9,color:{argb:'FF475569'}}; x.alignment={horizontal:'center'}; x.fill=solido('FFE9EEF6'); }
  const COL={ok:['FF10B981',''],tarde:['FFEF4444','T'],temp:['FFF59E0B','S'],aus:['FF8B5CF6','J'],asu:['FF94A3B8','F'],falta:['FFFFFFFF','X']};
  const blanco={style:'thin',color:{argb:'FFFFFFFF'}}, raya={style:'dashed',color:{argb:'FF94A3B8'}}, borde=b=>({top:b,bottom:b,left:b,right:b});
  d.mapa.forEach((p,k)=>{
    const row=wsM.getRow(5+k); row.height=18;
    row.getCell(1).value=p.nombre; row.getCell(1).font={bold:true};
    p.dias.forEach((it,i)=>{
      const cell=row.getCell(i+2); cell.alignment={horizontal:'center',vertical:'middle'};
      if(!it){ cell.fill=solido('FFF8FAFC'); return; }
      const [color,letra]=COL[it.c], falta=it.c==='falta';
      cell.value=letra||null; cell.fill=solido(color); cell.font={bold:true,size:9,color:{argb:falta?'FF64748B':'FFFFFFFF'}}; cell.border=borde(falta?raya:blanco);
      if(it.nota) cell.note=it.nota;
    });
    p.tot.forEach((v,i)=>{ const c=row.getCell(n+2+i); c.value=v; c.alignment={horizontal:'center'}; if(v) c.font={bold:true}; });
  });
  await paso('Armando las hojas',.35);

  // ── Por persona ──
  const wsP=wb.addWorksheet('Por persona',{views:[{showGridLines:false}]});
  wsP.columns=Array.from({length:15},()=>({width:10}));
  titulo(wsP,`Asistencia por persona · ${d.nomMes}`,'Hora de entrada y de salida de cada día contra la hora oficial (línea punteada).',15);
  let fp=3;
  d.personas.forEach(p=>{
    wsP.mergeCells(fp+1,1,fp+1,15); wsP.mergeCells(fp+2,1,fp+2,15);
    const nom=wsP.getCell(fp+1,1); nom.value=p.nombre; nom.font={bold:true,size:13,color:{argb:AZUL}}; wsP.getRow(fp+1).height=22;
    const fr=wsP.getCell(fp+2,1); fr.value=p.frase; fr.font={size:10,color:{argb:'FF334155'}}; fr.alignment={wrapText:true,vertical:'top'}; wsP.getRow(fp+2).height=30;
    fp+=3; fp=p.img?imagen(wb,wsP,p.img,fp):fp+1;
  });

  // ── Resumen ──
  const wsR=wb.addWorksheet('Resumen',{views:[{state:'frozen',ySplit:1}]});
  wsR.columns=[['Empleado',30],['Días tarde',11],['Min. tarde',11],['Salidas anticipadas',13],['Min. anticipados',13],['No marcó',10],['Marcas olvidadas',12],['% entradas a tiempo',13],['Llegada promedio',12]].map(([header,width])=>({header,width}));
  d.resumen.forEach(r=>wsR.addRow(r));
  cabecera(wsR.getRow(1)); wsR.getColumn(8).numFmt='0%'; wsR.autoFilter={from:'A1',to:'I1'};

  // ── Detalle día por día ──
  const wsD=wb.addWorksheet('Detalle',{views:[{state:'frozen',ySplit:1}]});
  wsD.columns=[['Empleado',30],['Fecha',12],['Entrada',9],['Estado entrada',14],['Min. tarde',10],['Salida',9],['Estado salida',14],['Min. antic.',10],['Observación',16]].map(([header,width])=>({header,width}));
  d.detalle.forEach(r=>wsD.addRow(r));
  cabecera(wsD.getRow(1)); wsD.autoFilter={from:'A1',to:'I1'};

  await paso('Guardando el archivo',.55);
  // Compresión ligera: las imágenes ya vienen comprimidas y la fuerte solo hacía esperar más
  const b=await wb.xlsx.writeBuffer({zip:{compression:'DEFLATE',compressionOptions:{level:2}}});
  avance&&avance('Guardando el archivo',1);
  return b.buffer.byteLength===b.byteLength?b.buffer:b.buffer.slice(b.byteOffset,b.byteOffset+b.byteLength);
};

// Imagen de 256 colores: las gráficas son planas, se ven igual, pesan la tercera parte y el Excel sale antes.
// px son los puntos del lienzo (un entero por punto). Los colores más usados quedan exactos.
const CRC=new Uint32Array(256).map((_,n)=>{ for(let k=0;k<8;k++) n=n&1?0xedb88320^(n>>>1):n>>>1; return n; });
function trozo(tipo,datos){
  const n=datos.length, b=new Uint8Array(12+n), v=new DataView(b.buffer); v.setUint32(0,n);
  for(let i=0;i<4;i++) b[4+i]=tipo.charCodeAt(i);
  b.set(datos,8); let c=-1; for(let i=4;i<8+n;i++) c=CRC[(c^b[i])&255]^(c>>>8);
  v.setUint32(8+n,~c>>>0); return b;
}
async function pngLigero({px,an,al}){
  const P=new Uint32Array(px), n=P.length, cuenta=new Map();
  for(let i=0,j;i<n;i=j){ const c=P[i]; j=i+1; while(j<n&&P[j]===c) j++; cuenta.set(c,(cuenta.get(c)||0)+j-i); }
  const pal=[], indice=new Map();
  [...cuenta].sort((a,b)=>b[1]-a[1]).forEach(([c])=>{
    const r=c&255, g=c>>>8&255, b=c>>>16&255; let cual=0, menor=1e9;
    for(let k=0;k<pal.length&&menor;k++){ const q=pal[k], d=(q[0]-r)**2+(q[1]-g)**2+(q[2]-b)**2; if(d<menor){ menor=d; cual=k; } }
    if(menor>30&&pal.length<256){ cual=pal.length; pal.push([r,g,b]); }
    indice.set(c,cual);
  });
  const filas=new Uint8Array((an+1)*al); let c=-1, k=0;
  for(let y=0,i=0,o=0;y<al;y++){ o++; for(let x=0;x<an;x++,i++){ if(P[i]!==c){ c=P[i]; k=indice.get(c); } filas[o++]=k; } }
  const z=new Uint8Array(await new Response(new Blob([filas]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
  const cab=new Uint8Array(13), v=new DataView(cab.buffer); v.setUint32(0,an); v.setUint32(4,al); cab[8]=8; cab[9]=3;
  return new Blob([new Uint8Array([137,80,78,71,13,10,26,10]),trozo('IHDR',cab),trozo('PLTE',new Uint8Array(pal.flat())),trozo('IDAT',z),trozo('IEND',new Uint8Array(0))]).arrayBuffer();
}

// En segundo plano: atiende lo que le pide la página (armadorExcel en index.html)
if(typeof importScripts==='function'){
  const LIB='lib/exceljs-4.4.0.min.js'; let bajando=null;
  G.onmessage=async({data:{id,hacer,datos}})=>{
    try{
      let ok=null;
      if(hacer==='preparar') bajando=fetch(LIB).then(r=>r.blob()).catch(()=>{});   // la librería baja mientras la página dibuja
      else if(hacer==='png') ok=await pngLigero(datos);
      else{ await bajando; if(!G.ExcelJS) importScripts(LIB); ok=await G.armarExcelAsistencia(datos,(t,f)=>G.postMessage({id,avance:[t,f]})); }
      G.postMessage({id,ok},ok?[ok]:[]);
    }catch(err){ G.postMessage({id,error:String(err&&err.message||err)}); }
  };
}
})(typeof self!=='undefined'?self:window);
