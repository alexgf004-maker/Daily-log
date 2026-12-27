// Asistencia · Comportamiento: todas las personas en una barra cada una, y los días de quien se toque.
// Solo arma el HTML con lo que ya calculó agDatos (sin lecturas extra). Los toques llaman a agVer(uid) y agVerFoco('ent'|'sal'), de index.html.
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DC=['dom','lun','mar','mié','jue','vie','sáb'], DL=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'], mesDe=m=>MS[+m.slice(5,7)-1], May=t=>t[0].toUpperCase()+t.slice(1);
const dow=f=>new Date(f+'T12:00:00').getDay(), num=f=>+f.slice(8), pl=(n,a,b)=>n===1?a:b;
const dur=m=>{ m=Math.round(m); return m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?` ${m%60} min`:''}`; };
const hora=h=>{ const [a,b]=String(h).split(':').map(Number); return `${a>12?a-12:a}:${String(b||0).padStart(2,'0')}`; };
export const nombreCorto=n=>{ const w=String(n||'').trim().split(/\s+/); return w.length>3?`${w[0]} ${w[2]}`:w.join(' '); };
const iniciales=n=>{ const w=nombreCorto(n).split(' '); return ((w[0]?.[0]||'')+(w[1]?.[0]||'')).toUpperCase(); };
const tip=(...l)=>` data-tip="${esc(l.filter(Boolean).join('|'))}"`;
const FOCO={ent:{mal:'tarde', cl:'ce', k:'dE', marca:'entrada', comp:'llegadas tarde'}, sal:{mal:'temp', cl:'cs', k:'dS', marca:'salida', comp:'salidas antes'}, sin:{comp:'días sin marcar'}};
// Igual que en «Por colaborador»: no marcó en todo el día, u olvidó la entrada o la salida. Hoy no cuenta
const falto=x=>x.d.tipo==='no_marco'||(!!x.d.olvido&&!x.d.olvidoJust);

// Lo que cuenta de cada persona según se miren las entradas o las salidas
export function contar(D,foco){
  const F=FOCO[foco], sin=foco==='sin', esMal=x=>!!x&&(sin?falto(x):x[F.cl]===F.mal);
  const P=D.personas.map(p=>{
    const fs=Object.keys(p.dias).sort(), l=fs.filter(f=>esMal(p.dias[f])).map(f=>{ if(sin) return {f, min:0, d:p.dias[f].d}; const m=p.dias[f].d[F.marca]||{}; return {f, min:m.minDiff||Math.abs(p.dias[f][F.k]||0), hora:m.horaStr||''}; });
    const de=fs.filter(f=>sin?esMal(p.dias[f])||!['aus','asu'].includes(p.dias[f].c):p.dias[f][F.k]!=null).length;
    return {...p, nom:nombreCorto(p.nombre), ini:iniciales(p.nombre), l, n:l.length, de, min:l.reduce((a,x)=>a+x.min,0)};
  }).sort((a,b)=>b.n-a.n||b.min-a.min||a.nom.localeCompare(b.nom));
  const s=k=>P.reduce((a,p)=>a+p[k],0), dia={}, sem={};
  D.fechas.forEach(f=>{ dia[f]=P.filter(p=>esMal(p.dias[f])); const w=dow(f); sem[w]=(sem[w]||0)+dia[f].length; });
  return {P, n:s('n'), de:s('de'), min:s('min'), dia, sem};
}
// `contar` y `comparar` ya no los usa la página: se quedan una publicación para quien tenga abierta la anterior.
// Este mes contra el anterior. Con el mes a medias, los dos se cuentan hasta el mismo día
export function comparar(D,antes,{uid,foco,mes,mesAntes,corta}){
  const F=FOCO[foco], ant=mesDe(mesAntes), abre=h=>`<section class="ag-card cp-comp"><h3>${h}</h3>`;
  if(antes===undefined) return `${abre(`Comparado con ${ant}`)}<div class="cp-carga"></div></section>`;
  if(!antes) return `${abre(`Comparado con ${ant}`)}<p class="cp-s">No se pudo cargar ${ant}. Vuelve a abrir esta pestaña para intentarlo.</p></section>`;
  const hasta=corta&&D.fechas.length?num(D.fechas[D.fechas.length-1]):31, A={...antes, fechas:antes.fechas.filter(f=>num(f)<=hasta), personas:antes.personas.map(p=>({...p, dias:Object.fromEntries(Object.entries(p.dias).filter(([f])=>num(f)<=hasta))}))};
  const de=(X)=>{ const c=contar(X,foco); return uid?c.P.find(p=>p.uid===uid):c; }, x=de(A), y=de(D);
  if(!x||!x.de) return `${abre(`Comparado con ${ant}`)}<p class="cp-s">No hay marcas de ${ant} para comparar.</p></section>`;
  const d=y.n-x.n, casi=!uid&&Math.abs(d)<=Math.max(2,x.n*.1), mx=Math.max(1,x.n,y.n), cual=uid?pl(Math.abs(d),'vez','veces'):F.comp;
  const fila=(m,c,cl)=>`<div class="${cl}"><span>${May(mesDe(m))}</span><u><i style="width:${c.n/mx*100}%"></i></u><b>${c.n}</b></div>`;
  return `${abre(!d||casi?`${d?'Casi igual':'Igual'} que en ${ant}`:`${Math.abs(d)} ${cual} ${d>0?'más':'menos'} que en ${ant}`)}<p class="cp-s">${May(F.comp)}${corta&&hasta<28?`, contando del 1 al ${hasta} de cada mes`:' de cada mes'}.</p><div class="cp-cmp">${fila(mesAntes,x,'')}${fila(mes,y,'ya')}</div></section>`;
}

const IC={ok:'<path d="M5 12.5l4.5 4.5L19 7.5"/>', hora:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>', tarde:'<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.01"/>', sale:'<path d="M10 5H5v14h5M14 8l4 4-4 4M18 12H9"/>', todos:'<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0113 0M16 4.5a3.5 3.5 0 010 7M18 14a6 6 0 013.5 6"/>', ir:'<path d="M9.5 5.5 16 12l-6.5 6.5"/>'};
const svg=k=>`<svg viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`, reloj=m=>{ m=Math.round(m); return hora(`${Math.floor(m/60)}:${m%60}`); };
const LEY={tarde:'Llegó tarde', temp:'Salió antes', ok:'A tiempo', sin:'Sin marcar', aus:'Ausencia justificada', asu:'Asueto'};
const leyenda=(l,ent)=>`<div class="gz-ley">${l.map(x=>`<span><i class="${x}"></i>${x==='ok'&&!ent?'A su hora':x==='just'?'Justificado':LEY[x]}</span>`).join('')}</div>`;

const gente=(D,uid)=>`<div class="gz-gente"><button class="${uid?'':'on'}" aria-pressed="${!uid}" onclick="agVer(null)"><span class="gz-ani gr">${svg('todos')}</span>Todos</button>${[...D.personas].sort((a,b)=>a.nombre.localeCompare(b.nombre)).map(p=>`<button class="${p.uid===uid?'on':''}" aria-pressed="${p.uid===uid}" onclick="agVer('${p.uid}')"><span class="gz-ani${p.dl.length?'':' nada'}" style="--p:${p.dl.length?p.tarde/p.dl.length*100:0}%"><span>${esc(iniciales(p.nombre))}</span></span>${esc(nombreCorto(p.nombre)).replace(' ','<br>')}</button>`).join('')}</div>`;
// k: {ent, tarde, minTarde, temp, minTemp}; prom: minutos de diferencia con la hora, en promedio; hora: la de entrada (minutos)
function totales(k,prom,hora=420){
  const m=prom==null?0:Math.round(prom), c=(cl,ic,t,v,s)=>`<div class="${cl}"><span>${svg(ic)}${t}</span><b>${v}</b><small>${s}</small></div>`;
  return `<div class="gz-tot">${c('v','ok','Entradas a tiempo',k.ent?Math.round((k.ent-k.tarde)/k.ent*100)+'%':'—',k.ent?`${k.ent-k.tarde} de ${k.ent}`:'Sin entradas')}${c('z','hora','Llegada promedio',prom==null?'—':reloj(hora+m),prom==null?'Sin entradas':m?`${dur(Math.abs(m))} ${m<0?'antes':'tarde'}`:'En punto')}${c('r','tarde','Llegadas tarde',k.tarde,k.tarde?`${dur(k.minTarde)} en total`:'Ninguna')}${c('a','sale','Salidas antes',k.temp,k.temp?`${dur(k.minTemp)} en total`:'Ninguna')}</div>`;
}
// El mes de una persona en una barra: lo que falló primero, y los números adentro
function barra(o,mal,ent){
  const l=[mal,'sin','ok','aus','asu'].filter(x=>o[x]), n=l.reduce((a,x)=>a+o[x],0);
  return `<u role="img" aria-label="${l.map(x=>`${o[x]} ${LEY[x].toLowerCase()}`).join(', ')}">${l.map(x=>`<i class="${x}" style="flex:${o[x]}">${x==='asu'||(x==='ok'&&o.ok/n<.12)?'':o[x]}${x==='ok'&&o.ok/n>.45?`<s>${ent?'a tiempo':'a su hora'}</s>`:''}</i>`).join('')}</u>`;
}
function semana(sem,ent,uno){
  const l=[1,2,3,4,5,6].filter(w=>sem[w]&&(ent?sem[w].n:sem[w].ns)).map(w=>({w,v:ent?sem[w].t:sem[w].s})), mx=Math.max(1,...l.map(x=>x.v)), p=l.filter(x=>x.v===mx);
  return `<section class="ag-card"><h3>Por día de la semana</h3><p class="gz-s">Cuántas veces ${ent?uno?'llegó tarde':'llegaron tarde':'salieron antes'}.</p><div class="gz-sem">${l.map((x,i)=>`<div class="${p.length===1&&p[0]===x?'mas':''}" style="--i:${i}"><span>${DL[x.w]}</span><u><i style="width:${x.v?Math.max(14,x.v/mx*100):0}%">${x.v||''}</i>${x.v?'':'<em>0</em>'}</u></div>`).join('')}</div></section>`;
}
const lunes=(fs,i)=>dow(fs[i])===1||(!i&&!fs.slice(1,3).some(f=>dow(f)===1))?num(fs[i]):'';
function grupo(D,foco){
  const ent=foco!=='sal', mal=ent?'tarde':'temp', cc=ent?'cE':'cS', ck=ent?'ce':'cs', n=p=>p[cc][mal], min=p=>ent?p.minT:p.minS, fs=D.fechas, pd=ent?D.porDiaE:D.porDiaS, hizo=ent?['llegó tarde','llegaron tarde']:['salió antes','salieron antes'];
  const P=[...D.personas].sort((a,b)=>n(b)-n(a)||min(b)-min(a)||a.nombre.localeCompare(b.nombre)), v=f=>pd[f]?.[mal]||0, mx=Math.max(1,...fs.map(v)), peor=fs.filter(f=>v(f)===mx);
  const quienes=f=>D.personas.filter(p=>p.dias[f]?.[ck]===mal).map(p=>nombreCorto(p.nombre)), hay=x=>D.personas.some(p=>p[cc][x]);
  return `${totales(D.k,D.lleg.length?D.lleg.reduce((a,b)=>a+b,0)/D.lleg.length:null)}
    <section class="ag-card"><div class="gz-tit"><h3>${ent?'¿Quién llega tarde más seguido?':'¿Quién sale antes más seguido?'}</h3><div class="ag-mini" role="group" aria-label="Qué mirar">${[['ent','Entradas'],['sal','Salidas']].map(([k,t])=>`<button class="${(k==='ent')===ent?'on':''}" aria-pressed="${(k==='ent')===ent}" onclick="agVerFoco('${k}')">${t}</button>`).join('')}</div></div>
      <p class="gz-s">Cada barra es el mes de una persona, con sus días adentro. Toca a alguien para ver sus horas.</p>
      <div class="gz-l">${P.map((p,i)=>`<button onclick="agVer('${p.uid}')" style="--i:${Math.min(i,10)}"><b>${esc(nombreCorto(p.nombre))}</b>${Object.keys(p.dias).length?`<span class="${n(p)?'':'cero'}"><b>${n(p)} ${pl(n(p),'vez','veces')}</b>${n(p)?` · ${dur(min(p))}`:''}</span>${barra(p[cc],mal,ent)}`:'<span>Sin marcas este mes</span><u></u>'}</button>`).join('')}</div>${leyenda([mal,'sin','ok','aus','asu'].filter(hay),ent)}</section>
    <div class="gz-2"><section class="ag-card"><h3>${ent?'Llegadas tarde':'Salidas antes'}, día por día</h3><p class="gz-s">${D.k[mal]?`${peor.length===1?`El ${DL[dow(peor[0])].toLowerCase()} ${num(peor[0])} fue cuando más ${hizo[1]}`:`Cuántas personas ${hizo[1]} cada día`}. Toca un día para ver quiénes.`:`Nadie ${hizo[0]} este mes.`}</p>
      <div class="gz-dias">${fs.map((f,i)=>{ const x=v(f), q=x?quienes(f):[]; return `<div class="${x&&peor.length===1&&x===mx?'mas':''}" style="--i:${i}"${tip(`${DL[dow(f)]} ${num(f)}`,x?`${x} ${pl(x,...hizo)}`:`Nadie ${hizo[0]}`,...q.slice(0,8),x>8?`y ${x-8} más`:'')}><b>${x||''}</b><u><i style="height:${x?Math.max(11,x/mx*100):0}%"></i></u><em>${lunes(fs,i)}</em></div>`; }).join('')}</div></section>${semana(D.sem,ent)}</div>`;
}
// La hora de cada día contra la hora oficial (la línea): hacia arriba es después, hacia abajo es antes
function horas(p,fs,ent){
  const k=ent?'dE':'dS', ck=ent?'ce':'cs', marca=ent?'entrada':'salida', mal=ent?'tarde':'temp', X=fs.map(f=>({f,x:p.dias[f],v:p.dias[f]?.[k],m:p.dias[f]?.d[marca]})), con=X.filter(o=>o.v!=null), M=X.filter(o=>o.x?.[ck]===mal);
  const lim=Math.min(ent?60:120,Math.max(30,Math.ceil(Math.max(0,...con.map(o=>Math.abs(o.v)))/30)*30)), alto=v=>v?Math.max(7,Math.min(1,Math.abs(v)/lim)*50):0, sab=con.some(o=>dow(o.f)===6), hay=new Set();
  const eje=ent&&!p.mixto?[lim,0,-lim].map(x=>reloj((p.ref??420)+x)):[`+${dur(lim)}`,'Su hora',`−${dur(lim)}`];
  const col=X.map((o,i)=>{ const malo=o.x?.[ck]===mal, just=!malo&&o.v!=null&&(ent?o.v>0:o.v<0)&&!!o.m?.justificado, cl=!o.x?'':o.v==null?(o.x[ck]==='ok'?'sin':o.x[ck]):malo?mal:just?'just':'ok'; if(cl) hay.add(cl==='just'?'just':cl);
    const dif=o.v==null?(LEY[cl]||''):!Math.round(o.v)?'En punto':`${dur(Math.abs(o.v))} ${ent?o.v>0?'tarde':'antes':o.v<0?'antes de su hora':'después de su hora'}`;
    return `<div style="--i:${i}"${cl?tip(`${DL[dow(o.f)]} ${num(o.f)}`,o.m?.horaStr?`${ent?'Entró':'Salió'} a las ${hora(o.m.horaStr)}`:'',dif,just?'Justificado':''):''}><u>${cl?`<i class="${cl} ${o.v==null||!Math.round(o.v)?'raya':o.v>0?'sube':'baja'}"${o.v!=null&&Math.round(o.v)?` style="height:${alto(o.v)}%"`:''}></i>`:''}</u><em>${lunes(fs,i)}</em></div>`; }).join('');
  return `<section class="ag-card${ent?'':' sal'}"><h3>${ent?'A qué hora entró cada día':'A qué hora salió cada día'}</h3><p class="gz-s">${!con.length?`Sin ${ent?'entradas':'salidas'} este mes.`:M.length?`${ent?'Llegó tarde':'Salió antes'} ${M.length} de ${con.length} días.`:`${ent?'Nunca llegó tarde':'Nunca salió antes'} este mes.`}${sab&&con.length?` Los sábados cuentan contra las ${ent?'6:00':'2:00'}.`:''}</p>
    ${con.length?`<div class="gz-hrs"><div class="gz-eje">${eje.map(x=>`<span>${x}</span>`).join('')}</div><div class="gz-cols">${col}</div></div>${leyenda([mal,'ok','just','sin','aus','asu'].filter(x=>hay.has(x)),ent)}`:''}
    ${M.length?`<ul class="gz-malos">${M.map(o=>`<li><span>${DC[dow(o.f)]} ${num(o.f)}</span><b>${hora(o.m.horaStr)}</b><small>${dur(ent?o.m.minDiff||o.v:o.m.minDiff||-o.v)}</small></li>`).join('')}</ul>`:''}</section>`;
}
function persona(D,p){
  const fs=Object.keys(p.dias).sort(), falta=[p.noMarco?`No marcó ${p.noMarco} ${pl(p.noMarco,'día','días')}`:'', p.olvidoMarca?`${p.noMarco?'olvidó':'Olvidó'} la entrada o la salida ${p.olvidoMarca} ${pl(p.olvidoMarca,'vez','veces')}`:''].filter(Boolean).join(' y ');
  return `<section class="ag-per gz-per"><div><h2>${esc(p.nombre)}</h2><p>${!fs.length?'Todavía no tiene marcas este mes':falta||'No le falta ninguna marca'}.</p></div><button onclick="abrirAsistEmp('${p.uid}')">Ver sus marcas${svg('ir')}</button></section>
    ${totales({ent:p.dl.length,tarde:p.tarde,minTarde:p.minT,temp:p.temp,minTemp:p.minS},p.pl,p.ref)}
    ${fs.length?`<div class="gz-2 igual">${horas(p,fs,true)}<div class="gz-2 una">${horas(p,fs,false)}${p.tarde>1?semana(p.sem,true,true):''}</div></div>`:''}`;
}
export function vistaComportamiento(D,{uid,foco,entra}){
  const p=uid&&D.personas.find(x=>x.uid===uid);
  return `<div class="gz${p||foco!=='sal'?'':' sal'}${entra?' entra':''}">${gente(D,p?uid:null)}${p?persona(D,p):grupo(D,foco)}</div>`;
}
