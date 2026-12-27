// Corregir un registro desde la oficina (solo admin): qué se escribe en la base y qué queda anotado.
// Solo cálculo, sin pantalla ni base: lo usa la ventana del detalle (index.html, corPintar/corGuardar) y tests/corregir.test.mjs.
import { calcularHE, toMins } from './utils.js?v=3';

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'], MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const dia = f => { const d = new Date(f + 'T12:00:00'); return `${DIAS[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`; };
export const hora = t => { if (!t) return 'sin hora'; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a.m.' : 'p.m.'}`; };
export const largo = m => { const h = Math.floor(m / 60), r = m % 60; return !m ? 'Ninguna' : [h && `${h} h`, r && `${r} min`].filter(Boolean).join(' '); };
const corto = t => { t = String(t || '').trim(); return !t ? 'vacío' : t.length > 280 ? t.slice(0, 280) + '…' : t; };

export const esNormal = r => (r.tipoDia || 'normal') === 'normal';
// Con viático = lo marcó y no se lo han anulado
export const conViatico = r => !!r.viatico && r.estadoViatico !== 'rechazado';
// Lo que se puede corregir de un registro, tal como está
export const valores = r => esNormal(r)
  ? { fecha: r.fecha, horaEntrada: r.horaEntrada || '', horaSalida: r.horaSalida || '', viatico: conViatico(r), actividades: r.actividades || '' }
  : { fecha: r.fecha, nota: r.nota || '' };
// Suma o quita minutos cayendo en cuartos de hora (6:48 + 15 → 7:00), sin salirse del día
export const moverHora = (t, d, paso = 15) => {
  const m = toMins(t), v = d > 0 ? (Math.floor(m / paso) + 1) * paso : (Math.ceil(m / paso) - 1) * paso, x = Math.min(24 * 60 - paso, Math.max(0, v));
  return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`;
};

// r: registro como está · n: valores nuevos · asueto: si la fecha nueva es asueto (todo cuenta como extra) · horarios: los propios de esa persona
// → { upd: lo que se escribe, lista: [{ q, a, n }] qué cambió, campos: cuántas cosas, minHE, mal: si las horas no cuadran }
export function corregir(r, n, asueto = false, horarios = null) {
  const v = valores(r), upd = {}, lista = [], cambia = k => n[k] !== undefined && n[k] !== v[k]; let campos = 0, minHE = r.he ? r.minHE || 0 : 0;
  if (cambia('fecha')) { upd.fecha = n.fecha; lista.push({ q: 'Fecha', a: dia(v.fecha), n: dia(n.fecha) }); campos++; }
  if (!esNormal(r)) {
    if (cambia('nota')) { upd.nota = n.nota.trim(); lista.push({ q: 'Nota', a: corto(v.nota), n: corto(n.nota) }); campos++; }
    return { upd, lista, campos, minHE: 0, mal: false };
  }
  const ent = cambia('horaEntrada'), sal = cambia('horaSalida');
  if (ent) { upd.horaEntrada = n.horaEntrada; lista.push({ q: 'Entrada', a: hora(v.horaEntrada), n: hora(n.horaEntrada) }); }
  if (sal) { upd.horaSalida = n.horaSalida; lista.push({ q: 'Salida', a: hora(v.horaSalida), n: hora(n.horaSalida) }); }
  if (ent || sal) campos++;
  const mal = (ent || sal) && (!n.horaEntrada || !n.horaSalida || toMins(n.horaSalida) <= toMins(n.horaEntrada));
  // Las horas extra salen de la fecha y las horas, igual que cuando el técnico registra. Si cambian, hay que revisarlas otra vez.
  if ((ent || sal || upd.fecha) && !mal && n.horaEntrada && n.horaSalida) {
    const h = asueto ? { he: true, minHE: toMins(n.horaSalida) - toMins(n.horaEntrada), heIni: n.horaEntrada, heFin: n.horaSalida } : calcularHE(n.fecha, n.horaEntrada, n.horaSalida, horarios), antes = minHE;
    minHE = h.he ? h.minHE : 0;
    if (minHE !== antes) {
      Object.assign(upd, { he: h.he, minHE, heInicio: h.heIni, heFin: h.heFin, estadoHE: h.he ? 'pendiente' : 'na', minHEAprobado: null, heAjustada: null, notaAjusteHE: null, motivoRechazoHE: null, revisadoHEEn: null });
      if (!h.he) upd.heJustif = '';
      lista.push({ q: 'Horas extra', a: largo(antes), n: largo(minHE), solo: true });   // consecuencia, no cuenta como otra corrección
    } else if (h.he) Object.assign(upd, { heInicio: h.heIni, heFin: h.heFin });
  }
  if (cambia('viatico')) {
    Object.assign(upd, { viatico: n.viatico, estadoViatico: n.viatico ? 'aprobado' : 'na', motivoRechazoViatico: null, revisadoViaticEn: null });
    lista.push({ q: 'Viático', a: r.viatico && !v.viatico ? 'Anulado' : v.viatico ? 'Sí' : 'No', n: n.viatico ? 'Sí' : 'No' }); campos++;
  }
  if (n.actividades !== undefined && n.actividades.trim() !== v.actividades.trim()) { upd.actividades = n.actividades.trim(); lista.push({ q: 'Actividades', a: corto(v.actividades), n: corto(n.actividades) }); campos++; }
  return { upd, lista, campos, minHE, mal };
}

// Lo que se borra con un registro. Unas vacaciones son un registro por día más la solicitud: se borran completas (si se
// quitara solo un día, la app lo volvería a anotar). regs: los de esa persona, con su key.
export function paraBorrar(r, key, regs) {
  if (r.tipoDia !== 'vacaciones') return { keys: [key], ini: r.fecha, fin: r.fecha };
  const vac = regs.filter(x => x.tipoDia === 'vacaciones'), s = r.vacIni && r.vacFin ? r : vac.find(x => x.vacIni && x.vacFin && x.vacIni <= r.fecha && x.vacFin >= r.fecha && x.estadoEspecial !== 'rechazado');
  if (!s) return { keys: [key], ini: r.fecha, fin: r.fecha };
  const keys = vac.filter(x => x.vacIni ? x.vacIni === s.vacIni && x.vacFin === s.vacFin : x.autoGenerado && x.fecha >= s.vacIni && x.fecha <= s.vacFin).map(x => x.key);
  return { keys: [...new Set([key, ...keys])], ini: s.vacIni, fin: s.vacFin };
}
