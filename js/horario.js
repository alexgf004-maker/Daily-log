// Horario propio de una persona (users/{uid}/horarios, lo pone el admin en Usuarios). Solo cálculo: lo usan js/utils.js (horas
// extra), js/marcaje.js (tarde / antes de su hora) y la ventana de Usuarios. functions/horario.js hace lo mismo en el servidor.
// { 'AAAA-MM-DD': { d1:'06:00-16:00', …, d5:'06:00-15:00' } | { normal:true } } — cada uno vale desde su fecha hasta la del
// siguiente: así, al cambiarlo, los días anteriores se quedan como estaban. d1 = lunes … d5 = viernes; sábado y domingo, como todos.
export const DIAS_H = ['d1', 'd2', 'd3', 'd4', 'd5'];
export const NORMAL_H = { d1: '07:00-17:00', d2: '07:00-17:00', d3: '07:00-17:00', d4: '07:00-17:00', d5: '07:00-16:00' };
const RANGO = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

// El que vale ese día, o null si es el normal
export function horarioVigente(horarios, fecha) {
  if (!horarios) return null;
  const f = Object.keys(horarios).filter(k => k <= fecha).sort().pop(), h = f && horarios[f];
  return h && !h.normal ? h : null;
}
// Sus horas de ese día ({ini, fin}), o null si ese día va con el horario normal
export function horasPropias(horarios, fecha) {
  const dow = new Date(fecha + 'T12:00:00').getDay(), t = horarioVigente(horarios, fecha)?.['d' + dow];
  if (!t || !RANGO.test(t)) return null;
  const [ini, fin] = t.split('-');
  return { ini, fin };
}
// Lo último que se puso: { desde, propio, dias } (desde '' si nunca ha tenido uno propio)
export function ultimoHorario(horarios) {
  const desde = Object.keys(horarios || {}).sort().pop() || '', h = desde && horarios[desde];
  return { desde, propio: !!h && !h.normal, dias: { ...NORMAL_H, ...(h && !h.normal ? Object.fromEntries(DIAS_H.filter(k => h[k]).map(k => [k, h[k]])) : {}) } };
}
