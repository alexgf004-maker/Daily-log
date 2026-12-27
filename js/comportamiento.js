// Asistencia · Comportamiento: una dona y barras. Solo arma el HTML con lo que ya calculó agDatos (sin lecturas extra).
// Los toques llaman a agVer(uid), agVerFoco('ent'|'sal') y agVerTodos(), que viven en index.html.
const esc=t=>String(t??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const DC=['dom','lun','mar','mié','jue','vie','sáb'], DL=['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'], DP=['domingos','lunes','martes','miércoles','jueves','viernes','sábados'];
const dow=f=>new Date(f+'T12:00:00').getDay(), num=f=>+f.slice(8), pl=(n,a,b)=>n===1?a:b;
const dur=m=>{ m=Math.round(m); return m<60?`${m} min`:`${Math.floor(m/60)} h${m%60?` ${m%60} min`:''}`; };
const hora=h=>{ const [a,b]=String(h).split(':').map(Number); return `${a>12?a-12:a}:${String(b||0).padStart(2,'0')}`; };
export const nombreCorto=n=>{ const w=String(n||'').trim().split(/\s+/); return w.length>3?`${w[0]} ${w[2]}`:w.join(' '); };
const iniciales=n=>{ const w=nombreCorto(n).split(' '); return ((w[0]?.[0]||'')+(w[1]?.[0]||'')).toUpperCase(); };
const tip=(...l)=>` data-tip="${esc(l.filter(Boolean).join('|'))}"`;
const FOCO={
  ent:{mal:'tarde', cl:'ce', k:'dE', marca:'entrada', ok:'A tiempo', no:'Tarde', quien:'¿Quién llega tarde?', verbo:['llegó tarde','llegaron tarde'], semana:'llegan tarde', dias:'Días que llegó tarde', min:'Minutos tarde cada día', sin:'sin marcar la entrada', cero:'sin llegar tarde', fin:'tarde', h:'Hora a la que entró'},
  sal:{mal:'temp', cl:'cs', k:'dS', marca:'salida', ok:'A su hora', no:'Antes de hora', quien:'¿Quién sale antes?', verbo:['salió antes','salieron antes'], semana:'salen antes', dias:'Días que salió antes', min:'Minutos antes de hora cada día', sin:'sin marcar la salida', cero:'sin salir antes', fin:'antes', h:'Hora a la que salió'}};

// Lo que cuenta de cada persona según se miren las entradas o las salidas
export function contar(D,foco){
  const F=FOCO[foco], esMal=x=>x&&x[F.cl]===F.mal;
  const P=D.personas.map(p=>{
    const fs=Object.keys(p.dias).sort(), l=fs.filter(f=>esMal(p.dias[f])).map(f=>{ const m=p.dias[f].d[F.marca]||{}; return {f, min:m.minDiff||Math.abs(p.dias[f][F.k]||0), hora:m.horaStr||''}; });
    const de=fs.filter(f=>p.dias[f][F.k]!=null).length;
    return {...p, nom:nombreCorto(p.nombre), ini:iniciales(p.nombre), l, n:l.length, de, min:l.reduce((a,x)=>a+x.min,0), sinMarca:fs.filter(f=>p.dias[f][F.cl]==='sin').length};
  }).sort((a,b)=>b.n-a.n||b.min-a.min||a.nom.localeCompare(b.nom));
  const s=k=>P.reduce((a,p)=>a+p[k],0), dia={}, sem={};
  D.fechas.forEach(f=>{ dia[f]=P.filter(p=>esMal(p.dias[f])); const w=dow(f); sem[w]=(sem[w]||0)+dia[f].length; });
  return {P, n:s('n'), de:s('de'), min:s('min'), sinMarca:s('sinMarca'), dia, sem};
}
// El mayor, solo si no hay empate
const mayor=l=>{ const o=[...l].sort((a,b)=>b[1]-a[1]); return o[0]&&o[0][1]>0&&(!o[1]||o[0][1]>o[1][1])?o[0][0]:null; };

const segmento=foco=>`<div class="ag-mini cp-seg">${[['ent','Entradas'],['sal','Salidas']].map(([k,t])=>`<button class="${foco===k?'on':''}" aria-pressed="${foco===k}" onclick="agVerFoco('${k}')">${t}</button>`).join('')}</div>`;
function dona(c,F){
  const r=42, L=2*Math.PI*r, p=c.de?(c.de-c.n)/c.de:0, a=p*L, h=p>0&&p<1?2.6:0, pct=c.de?Math.round(p*100)+'%':'—';
  return `<section class="ag-card cp-dona"><span class="cp-do" role="img" aria-label="${pct} ${F.ok.toLowerCase()}"><svg viewBox="0 0 100 100"><circle class="${c.de?'no':'nada'}" cx="50" cy="50" r="${r}" stroke-dasharray="${c.de?Math.max(0,L-a-h*2):L} ${L}" stroke-dashoffset="${c.de?-(a+h):0}"/>${a?`<circle class="ok" cx="50" cy="50" r="${r}" stroke-dasharray="${a} ${L}"/>`:''}</svg><span><b>${pct}</b><small>${F.ok.toLowerCase()}</small></span></span>
    <div class="cp-ley"><div><i class="ok"></i><span><b>${c.de-c.n}</b>${F.ok}</span></div><div><i class="no"></i><span><b>${c.n}</b>${F.no}${c.n?`<small>${dur(c.min)} en total</small>`:''}</span></div>${c.sinMarca?`<p>${c.sinMarca} ${pl(c.sinMarca,'día','días')} ${F.sin}</p>`:''}</div></section>`;
}
function semana(c,F,uno){
  const ws=[1,2,3,4,5,6].filter(w=>w in c.sem&&(w<6||c.sem[w])), mx=Math.max(uno?3:1,...ws.map(w=>c.sem[w])), p=mayor(ws.map(w=>[w,c.sem[w]]));
  return `<section class="ag-card"><h3>${p&&!uno?`Los ${DP[p]} es cuando más ${F.semana}`:'Por día de la semana'}</h3><p class="cp-s">Cuántas veces ${F.verbo[uno?0:1]} en el mes.</p>
    <div class="cp-sem">${ws.map((w,i)=>`<div class="${w===p?'mas':''}" style="--i:${i}"><b>${c.sem[w]}</b><i style="height:${Math.max(4,Math.round(c.sem[w]/mx*112))}px"></i><em>${DL[w].slice(0,3)}</em></div>`).join('')}</div></section>`;
}
// Barras del mes, una por día laboral: [{f, v, clase, tip}]
const porDia=(l,mx)=>`<div class="cp-dias" style="--n:${l.length}">${l.map((x,i)=>`<div class="${x.clase}" style="--i:${i}"${x.tip}><b>${x.v||''}</b><i style="height:${x.v?Math.max(8,Math.round(x.v/mx*104)):6}px"></i><em>${dow(x.f)===1||(i===0&&!l.slice(1,3).some(y=>dow(y.f)===1))?num(x.f):''}</em></div>`).join('')}</div>`;

function grupo(D,foco,todos){
  const F=FOCO[foco], c=contar(D,foco), con=c.P.filter(p=>p.n), cero=c.P.filter(p=>!p.n), ver=todos||con.length<=8?con:con.slice(0,6), mx=Math.max(1,con[0]?.n||1);
  const fs=D.fechas, md=Math.max(3,...fs.map(f=>c.dia[f].length)), pd=mayor(fs.map(f=>[f,c.dia[f].length]));
  return `${segmento(foco)}<div class="cp-g">${dona(c,F)}${semana(c,F)}</div>
    <section class="ag-card cp-quien"><h3>${F.quien}</h3><p class="cp-s">${con.length?`Cuántas veces en el mes. Toca a alguien para ver sus días.`:`Nadie ${F.verbo[0]} este mes.`}</p>
      ${con.length?`<div class="cp-l">${ver.map((p,i)=>`<button onclick="agVer('${p.uid}')" style="--i:${Math.min(i,8)}"><span class="ag-av">${esc(p.ini)}</span><span class="cp-n"><b>${esc(p.nom)}</b><u><i style="width:${p.n/mx*100}%"></i></u></span><strong>${p.n}<small>${pl(p.n,'vez','veces')}</small></strong></button>`).join('')}</div>`:''}
      ${con.length>8?`<button class="cp-mas" onclick="agVerTodos()">${todos?'Ver menos':`Ver a los otros ${con.length-6}`}</button>`:''}</section>
    <section class="ag-card"><h3>Día por día</h3><p class="cp-s">${pd?`El ${DL[dow(pd)].toLowerCase()} ${num(pd)} fue cuando más ${F.verbo[1]}. Toca una barra para ver quiénes.`:c.n?`Personas que ${F.verbo[1]} cada día. Toca una barra para ver quiénes.`:`Nadie ${F.verbo[0]} este mes.`}</p>
      ${porDia(fs.map(f=>{ const g=c.dia[f], n=g.length; return {f, v:n, clase:n?(f===pd?'no mas':'no'):'nada', tip:tip(`${DL[dow(f)]} ${num(f)}`, n?`${n} ${pl(n,...F.verbo)}`:`Nadie ${F.verbo[0]}`, ...g.map(p=>p.nom).slice(0,8), n>8?`y ${n-8} más`:'')}; }),md)}</section>
    ${cero.length?`<details class="ag-card cp-det"${cero.length<=8?' open':''}><summary><h3>${cero.length} ${pl(cero.length,'persona','personas')} ${F.cero}</h3><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.500l6 6 6-6"/></svg></summary><div class="cp-cero">${cero.sort((a,b)=>a.nom.localeCompare(b.nom)).map(p=>`<button onclick="agVer('${p.uid}')"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg><span>${esc(p.nom)}${p.de?'':'<small>Sin marcas este mes</small>'}</span></button>`).join('')}</div></details>`:''}`;
}

const NOTA={asu:'Asueto',aus:'Ausencia justificada',sin:'Sin marcar'};
function persona(D,uid,foco){
  const F=FOCO[foco], C=contar(D,foco), p=C.P.find(x=>x.uid===uid), sem={}; D.fechas.forEach(f=>{ const w=dow(f); sem[w]=(sem[w]||0)+(p.l.some(x=>x.f===f)?1:0); });
  const fs=D.fechas.filter(f=>p.dias[f]), mal=Object.fromEntries(p.l.map(x=>[x.f,x])), mx=Math.max(20,...p.l.map(x=>x.min)), hay=new Set();
  const dias=fs.map(f=>{ const x=p.dias[f], m=mal[f], cl=m?'no':x[F.cl]==='sin'?'sin':x[F.cl]==='ok'?'ok':'libre'; hay.add(cl); const h=x.d[F.marca]?.horaStr;
    return {f, v:m?Math.round(m.min):0, clase:cl, tip:tip(`${DL[dow(f)]} ${num(f)}`, h?`${foco==='ent'?'Entró':'Salió'} a las ${hora(h)}`:'', m?`${dur(m.min)} ${F.fin}`:NOTA[x[F.cl]]||(x.d[F.marca]?.justificado?'Justificado':F.ok))}; });
  return `<button class="cp-vol" onclick="agVer(null)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.500 8 12l6.500 6.500"/></svg>Todo el grupo</button>
    <section class="ag-per cp-per"><span class="ag-av">${esc(p.ini)}</span><span><h2>${esc(p.nom)}</h2><button onclick="abrirAsistEmp('${p.uid}')">Ver sus marcas<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 5.500 16 12l-6.500 6.500"/></svg></button></span></section>
    ${segmento(foco)}<div class="cp-g">${dona(p,F)}${p.n?semana({sem},F,true):''}</div>
    ${p.n?`<section class="ag-card"><h3>${F.min}</h3><p class="cp-s">Toca una barra para ver a qué hora ${foco==='ent'?'entró':'salió'}.</p>${porDia(dias,mx)}
      <div class="ag-ley cp-ref">${[['no',F.no],['ok',F.ok],['sin','Sin marcar'],['libre','Asueto o ausencia']].filter(x=>hay.has(x[0])).map(x=>`<span><i class="${x[0]}"></i>${x[1]}</span>`).join('')}</div></section>`:''}
    <section class="ag-card"><h3>${F.dias}</h3>${p.n?`<ul class="cp-li">${p.l.map((x,i)=>`<li style="--i:${Math.min(i,8)}"><span class="cp-f"><b>${num(x.f)}</b>${DC[dow(x.f)]}</span><span class="cp-h"><b>${hora(x.hora)}</b><small>${F.h}</small></span><span class="cp-m">${dur(x.min)} ${F.fin}</span></li>`).join('')}</ul>`:`<p class="cp-bien"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.500 4.500L19 7.500"/></svg>${p.de?'Ninguno este mes':'Todavía no tiene marcas este mes'}</p>`}</section>`;
}
export const vistaComportamiento=(D,{uid,foco,todos,entra})=>`<div class="cp ${foco}${entra?' entra':''}">${uid?persona(D,uid,foco):grupo(D,foco,todos)}</div>`;
