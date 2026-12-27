// Asistencia · Comportamiento: una dona y barras. Solo arma el HTML con lo que ya calculó agDatos (sin lecturas extra).
// Los toques llaman a agVer(uid), agVerFoco('ent'|'sal'|'sin'), agVerTodos() y agOrdenar('n'|'min'), que viven en index.html.
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DC=['dom','lun','mar','mié','jue','vie','sáb'], DL=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], DP=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'];
const MS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'], mesDe=m=>MS[+m.slice(5,7)-1], May=t=>t[0].toUpperCase()+t.slice(1);
const dow=f=>new Date(f+'T12:00:00').getDay(), num=f=>+f.slice(8), pl=(n,a,b)=>n===1?a:b;
const dur=m=>{ m=Math.round(m); return m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?` ${m%60} min`:''}`; };
const hora=h=>{ const [a,b]=String(h).split(':').map(Number); return `${a>12?a-12:a}:${String(b||0).padStart(2,'0')}`; };
export const nombreCorto=n=>{ const w=String(n||'').trim().split(/\s+/); return w.length>3?`${w[0]} ${w[2]}`:w.join(' '); };
const iniciales=n=>{ const w=nombreCorto(n).split(' '); return ((w[0]?.[0]||'')+(w[1]?.[0]||'')).toUpperCase(); };
const tip=(...l)=>` data-tip="${esc(l.filter(Boolean).join('|'))}"`;
const FOCO={
  ent:{mal:'tarde', cl:'ce', k:'dE', marca:'entrada', ok:'A tiempo', no:'Tarde', quien:'¿Quién llega tarde?', verbo:['llegó tarde','llegaron tarde'], semana:'llegan tarde', dias:'Días que llegó tarde', min:'Minutos tarde cada día', cto:'a tiempo', comp:'llegadas tarde', sede:'llegan tarde', unid:'De cada 100 llegadas, cuántas fueron tarde.', cero:'sin llegar tarde', fin:'tarde', h:'Hora a la que entró'},
  sal:{mal:'temp', cl:'cs', k:'dS', marca:'salida', ok:'A su hora', no:'Antes de hora', quien:'¿Quién sale antes?', verbo:['salió antes','salieron antes'], semana:'salen antes', dias:'Días que salió antes', min:'Minutos antes de hora cada día', cto:'a su hora', comp:'salidas antes', sede:'salen antes', unid:'De cada 100 salidas, cuántas fueron antes de hora.', cero:'sin salir antes', fin:'antes', h:'Hora a la que salió'},
  sin:{ok:'Días completos', cto:'completos', no:'Días sin marcar', quien:'¿A quién le faltan marcas?', verbo:['no marcó','no marcaron'], semana:'faltan marcas', dias:'Días que le faltó marcar', comp:'días sin marcar', sede:'faltan marcas', unid:'De cada 100 días, en cuántos faltó una marca.', cero:'con todas sus marcas'}};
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
// El mayor, solo si no hay empate
const mayor=l=>{ const o=[...l].sort((a,b)=>b[1]-a[1]); return o[0]&&o[0][1]>0&&(!o[1]||o[0][1]>o[1][1])?o[0][0]:null; };

const segmento=(D,foco,uid)=>`<div class="ag-mini cp-seg">${[['ent','Llegó tarde','Llegadas tarde'],['sal','Salió antes','Salidas antes'],['sin','Sin marcar','Sin marcar']].map(([k,uno,g])=>{ const c=contar(D,k), n=uid?c.P.find(p=>p.uid===uid).n:c.n; return `<button class="${foco===k?'on':''}" aria-pressed="${foco===k}" onclick="agVerFoco('${k}')"><b class="${n?k:'cero'}">${n}</b>${uid?uno:g}</button>`; }).join('')}</div>`;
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
// Por plantel, en proporción: así no sale peor el que solo tiene más gente
function planteles(c,F,foco){
  const g={}; c.P.forEach(p=>{ if(!p.sede||!p.de) return; const s=g[p.sede]||(g[p.sede]={n:0,de:0,q:0}); s.n+=p.n; s.de+=p.de; s.q++; });
  const l=Object.entries(g).map(([k,s])=>({k,...s,v:s.n/s.de*100})).sort((a,b)=>b.v-a.v||a.k.localeCompare(b.k)); if(l.length<2) return '';
  const mx=Math.max(1,l[0].v), p=Math.round(l[0].v)>Math.round(l[1].v)?l[0].k:null;
  return `<section class="ag-card"><h3>${p?`En ${esc(p)} es donde más ${F.sede}`:'Por plantel'}</h3><p class="cp-s">${F.unid}</p><div class="cp-sede">${l.map((s,i)=>`<div class="${s.k===p?'mas':''}" style="--i:${i}"><span><b>${esc(s.k)}</b><small>${s.q} ${pl(s.q,'persona','personas')} · ${s.n} ${pl(s.n,'vez','veces')}</small></span><u><i style="width:${s.v/mx*100}%"></i></u><strong>${Math.round(s.v)}</strong></div>`).join('')}</div></section>`;
}
function dona(c,F){
  const r=42, L=2*Math.PI*r, p=c.de?(c.de-c.n)/c.de:0, a=p*L, h=p>0&&p<1?2.6:0, pct=c.de?Math.round(p*100)+'%':'—';
  return `<section class="ag-card cp-dona"><span class="cp-do" role="img" aria-label="${pct} ${F.ok.toLowerCase()}"><svg viewBox="0 0 100 100"><circle class="${c.de?'no':'nada'}" cx="50" cy="50" r="${r}" stroke-dasharray="${c.de?Math.max(0,L-a-h*2):L} ${L}" stroke-dashoffset="${c.de?-(a+h):0}"/>${a?`<circle class="ok" cx="50" cy="50" r="${r}" stroke-dasharray="${a} ${L}"/>`:''}</svg><span><b>${pct}</b><small>${F.cto}</small></span></span>
    <div class="cp-ley"><div><i class="ok"></i><span><b>${c.de-c.n}</b>${F.ok}</span></div><div><i class="no"></i><span><b>${c.n}</b>${F.no}${c.min?`<small>${dur(c.min)} en total</small>`:''}</span></div></div></section>`;
}
function semana(c,F,uno){
  const ws=[1,2,3,4,5,6].filter(w=>w in c.sem&&(w<6||c.sem[w])), mx=Math.max(uno?3:1,...ws.map(w=>c.sem[w])), p=mayor(ws.map(w=>[w,c.sem[w]]));
  return `<section class="ag-card"><h3>${p&&!uno?`Los ${DP[p]} es cuando más ${F.semana}`:'Por día de la semana'}</h3><p class="cp-s">Cuántas veces ${F.verbo[uno?0:1]} en el mes.</p>
    <div class="cp-sem">${ws.map((w,i)=>`<div class="${w===p?'mas':''}" style="--i:${i}"><b>${c.sem[w]}</b><i style="height:${Math.max(4,Math.round(c.sem[w]/mx*112))}px"></i><em>${DL[w].slice(0,3)}</em></div>`).join('')}</div></section>`;
}
// Barras del mes, una por día laboral: [{f, v, clase, tip}]
const porDia=(l,mx)=>`<div class="cp-dias" style="--n:${l.length}">${l.map((x,i)=>`<div class="${x.clase}" style="--i:${i}"${x.tip}><b>${x.v||''}</b><i style="height:${x.v?Math.max(8,Math.round(x.v/mx*104)):6}px"></i><em>${dow(x.f)===1||(i===0&&!l.slice(1,3).some(y=>dow(y.f)===1))?num(x.f):''}</em></div>`).join('')}</div>`;

function grupo(D,foco,todos,orden,comp){
  const F=FOCO[foco], c=contar(D,foco), conMin=foco!=='sin', T=conMin&&orden==='min', con=c.P.filter(p=>p.n).sort((a,b)=>T?b.min-a.min||b.n-a.n:0), cero=c.P.filter(p=>!p.n), ver=todos||con.length<=8?con:con.slice(0,6), mx=Math.max(1,(T?con[0]?.min:con[0]?.n)||1);
  const fs=D.fechas, md=Math.max(3,...fs.map(f=>c.dia[f].length)), pd=mayor(fs.map(f=>[f,c.dia[f].length]));
  return `${segmento(D,foco)}<div class="cp-g">${dona(c,F)}${comp}</div>
    <section class="ag-card cp-quien"><div class="cp-tit"><h3>${F.quien}</h3>${conMin&&con.length>1?`<div class="ag-mini" role="group" aria-label="Ordenar">${[['n','Veces'],['min','Tiempo']].map(([k,t])=>`<button class="${(T?'min':'n')===k?'on':''}" aria-pressed="${(T?'min':'n')===k}" onclick="agOrdenar('${k}')">${t}</button>`).join('')}</div>`:''}</div><p class="cp-s">${con.length?`${T?'Cuánto tiempo suma cada quien':conMin?'Cuántas veces en el mes y cuánto tiempo suman':'Días que no marcó, o que olvidó la entrada o la salida'}. Toca a alguien para ver sus días.`:`Nadie ${F.verbo[0]} este mes.`}</p>
      ${con.length?`<div class="cp-l">${ver.map((p,i)=>`<button onclick="agVer('${p.uid}')" style="--i:${Math.min(i,8)}"><span class="ag-av">${esc(p.ini)}</span><span class="cp-n"><b>${esc(p.nom)}</b><u><i style="width:${(T?p.min:p.n)/mx*100}%"></i></u></span><strong>${T?`${dur(p.min)}<small>${p.n} ${pl(p.n,'vez','veces')}</small>`:conMin?`${p.n} ${pl(p.n,'vez','veces')}<small>${dur(p.min)}</small>`:`${p.n} ${pl(p.n,'día','días')}`}</strong></button>`).join('')}</div>`:''}
      ${con.length>8?`<button class="cp-mas" onclick="agVerTodos()">${todos?'Ver menos':`Ver a los otros ${con.length-6}`}</button>`:''}</section>
    <div class="cp-g">${semana(c,F)}${planteles(c,F,foco)}</div>
    <section class="ag-card"><h3>Día por día</h3><p class="cp-s">${pd?`El ${DL[dow(pd)].toLowerCase()} ${num(pd)} fue cuando más ${F.verbo[1]}. Toca una barra para ver quiénes.`:c.n?`Personas que ${F.verbo[1]} cada día. Toca una barra para ver quiénes.`:`Nadie ${F.verbo[0]} este mes.`}</p>
      ${porDia(fs.map(f=>{ const g=c.dia[f], n=g.length; return {f, v:n, clase:n?(f===pd?'no mas':'no'):'nada', tip:tip(`${DL[dow(f)]} ${num(f)}`, n?`${n} ${pl(n,...F.verbo)}`:`Nadie ${F.verbo[0]}`, ...g.map(p=>p.nom).slice(0,8), n>8?`y ${n-8} más`:'')}; }),md)}</section>
    ${cero.length?`<details class="ag-card cp-det"${cero.length<=8?' open':''}><summary><h3>${cero.length} ${pl(cero.length,'persona','personas')} ${F.cero}</h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></summary><div class="cp-cero">${cero.sort((a,b)=>a.nom.localeCompare(b.nom)).map(p=>`<button onclick="agVer('${p.uid}')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg><span>${esc(p.nom)}${p.de?'':'<small>Sin marcas este mes</small>'}</span></button>`).join('')}</div></details>`:''}`;
}

const NOTA={asu:'Asueto',aus:'Ausencia justificada',sin:'Sin marcar'};
function faltante(d){ const m=k=>d[k]?.horaStr; return d.tipo==='no_marco'?['No marcó','Ni la entrada ni la salida']:d.olvido==='salida'?['Olvidó la salida',m('entrada')?`Entró a las ${hora(m('entrada'))}`:'']:['Olvidó la entrada',m('salida')?`Salió a las ${hora(m('salida'))}`:'']; }
function persona(D,uid,foco,comp){
  const F=FOCO[foco], C=contar(D,foco), p=C.P.find(x=>x.uid===uid), sem={}; D.fechas.forEach(f=>{ const w=dow(f); sem[w]=(sem[w]||0)+(p.l.some(x=>x.f===f)?1:0); });
  const conMin=foco!=='sin', llega=p.pl==null?'':`Llega en promedio a las <b>${hora(`${Math.floor((420+Math.round(p.pl))/60)}:${(420+Math.round(p.pl))%60}`)}</b>`;
  const fs=conMin?D.fechas.filter(f=>p.dias[f]):[], mal=Object.fromEntries(p.l.map(x=>[x.f,x])), mx=Math.max(20,...p.l.map(x=>x.min)), hay=new Set();
  const dias=fs.map(f=>{ const x=p.dias[f], m=mal[f], cl=m?'no':x[F.cl]==='sin'?'sin':x[F.cl]==='ok'?'ok':'libre'; hay.add(cl); const h=x.d[F.marca]?.horaStr;
    return {f, v:m?Math.round(m.min):0, clase:cl, tip:tip(`${DL[dow(f)]} ${num(f)}`, h?`${foco==='ent'?'Entró':'Salió'} a las ${hora(h)}`:'', m?`${dur(m.min)} ${F.fin}`:NOTA[x[F.cl]]||(x.d[F.marca]?.justificado?'Justificado':F.ok))}; });
  return `<button class="cp-vol" onclick="agVer(null)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.500 8 12l6.500 6.500"/></svg>Todo el grupo</button>
    <section class="ag-per cp-per"><span class="ag-av">${esc(p.ini)}</span><span><h2>${esc(p.nom)}</h2>${llega?`<p>${llega}</p>`:''}<button onclick="abrirAsistEmp('${p.uid}')">Ver sus marcas<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 5.500 16 12l-6.500 6.500"/></svg></button></span></section>
    ${segmento(D,foco,uid)}<div class="cp-g">${dona(p,F)}${comp}</div>
    <section class="ag-card"><h3>${F.dias}</h3>${p.n?`<ul class="cp-li">${p.l.map((x,i)=>`<li style="--i:${Math.min(i,8)}"><span class="cp-f"><b>${num(x.f)}</b>${DC[dow(x.f)]}</span>${conMin?`<span class="cp-h"><b>${hora(x.hora)}</b><small>${F.h}</small></span><span class="cp-m">${dur(x.min)} ${F.fin}</span>`:(([t,s])=>`<span class="cp-h f"><b>${t}</b><small>${s}</small></span>`)(faltante(x.d))}</li>`).join('')}</ul>`:`<p class="cp-bien"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>${p.de?'Ninguno este mes':'Todavía no tiene marcas este mes'}</p>`}</section>
    ${p.n&&conMin?`<section class="ag-card"><h3>${F.min}</h3><p class="cp-s">Toca una barra para ver a qué hora ${foco==='ent'?'entró':'salió'}.</p>${porDia(dias,mx)}
      <div class="ag-ley cp-ref">${[['no',F.no],['ok',F.ok],['sin','Sin marcar'],['libre','Asueto o ausencia']].filter(x=>hay.has(x[0])).map(x=>`<span><i class="${x[0]}"></i>${x[1]}</span>`).join('')}</div></section>`:''}
    ${p.n>1?semana({sem},F,true):''}`;
}
export const vistaComportamiento=(D,{uid,foco,todos,orden,entra,comp=''})=>`<div class="cp ${foco}${entra?' entra':''}">${uid?persona(D,uid,foco,comp):grupo(D,foco,todos,orden,comp)}</div>`;
