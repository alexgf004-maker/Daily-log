// Horario de entrada y salida de cada quien, en el servidor. Igual que js/horario.js y js/utils.js (horarioBase) de la app
const DIAS = ['d1', 'd2', 'd3', 'd4', 'd5'];
const RANGO = /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;
const FECHA = /^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function horasPropias(horarios, fecha, dow) {
  const f = Object.keys(horarios || {}).filter(k => k <= fecha).sort().pop();
  const h = f && horarios[f], t = h && !h.normal && h['d' + dow];
  if (!t || !RANGO.test(t)) return null;
  const [entrada, salida] = t.split('-');
  return { entrada, salida };
}
// general: hora a la que ese día salieron todos (config/salidasGenerales/{fecha}/hora), si la oficina puso una
function horarioOficial(fecha, horarios, general) {
  const h = horarioDeSiempre(fecha, horarios);
  return h && general && general < h.salida && general > h.entrada ? { ...h, salida: general } : h;
}
function horarioDeSiempre(fecha, horarios) {
  const dow = new Date(fecha + 'T12:00:00').getDay();
  if (dow === 0) return null;
  if (dow === 6) return { entrada: '06:00', salida: '14:00' };
  return horasPropias(horarios, fecha, dow) || (dow === 5 ? { entrada: '07:00', salida: '16:00' } : { entrada: '07:00', salida: '17:00' });
}
// Lo que pide el admin → lo que queda guardado. Lo de antes de `desde` no se toca; lo de esa fecha en adelante se reemplaza.
// pedido: { desde, normal:true } o { desde, dias:{ d1:'06:00-16:00', … } } · Lanza Error con el texto para la persona
function nuevosHorarios(antes, pedido, hoy) {
  const desde = String((pedido || {}).desde || '');
  if (!FECHA.test(desde)) throw new Error('Elige desde qué fecha vale el horario.');
  if (desde < hoy.slice(0, 8) + '01') throw new Error('El horario solo puede empezar desde este mes: lo de meses anteriores ya se cerró.');
  if (desde > `${+hoy.slice(0, 4) + 1}${hoy.slice(4)}`) throw new Error('Esa fecha está muy lejos.');
  const out = Object.fromEntries(Object.entries(antes || {}).filter(([f]) => f < desde));
  if (pedido.normal) return Object.keys(antes || {}).length ? { ...out, [desde]: { normal: true } } : null;
  const dias = {};
  for (const k of DIAS) {
    const t = String((pedido.dias || {})[k] || '');
    if (!RANGO.test(t)) throw new Error('Faltan horas en el horario.');
    if (t.slice(6) <= t.slice(0, 5)) throw new Error('En el horario, la salida debe ser después de la entrada.');
    dias[k] = t;
  }
  return { ...out, [desde]: dias };
}
module.exports = { horarioOficial, nuevosHorarios };
