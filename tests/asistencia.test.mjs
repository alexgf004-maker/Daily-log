// Conteo de incidencias del mes (js/asistencia.js): lo usan la oficina y el técnico
import test from 'node:test';
import assert from 'node:assert/strict';
import { resumenMesEmpleado, resumenMesTodos, regsDelMes, asistenciaDia, diasHabilesAnteriores, altaDe } from '../js/asistencia.js';
import { completarMarca, fechaSV, horaSV, marcaNoCuadra } from '../js/marcaje.js';

const m = (estado, minDiff = 0, horaStr = '07:00') => ({ ts: 1, estado, minDiff, horaStr });
const marcajes = {
  '2026-11-02': { entrada: m('a_tiempo'), salida: m('a_tiempo') },
  '2026-11-03': { entrada: m('tarde', 12, '07:12'), salida: m('a_tiempo') },
  '2026-11-04': { entrada: m('a_tiempo') },                                // olvidó la salida
  '2026-11-05': { salida: m('salida_temprana', 30, '16:30') },             // olvidó la entrada y salió antes
  '2026-11-09': { entrada: m('tarde', 15, '07:15'), salida: m('a_tiempo') },
  '2026-11-10': { entrada: m('a_tiempo') },                                // hoy: aún puede marcar la salida
};
marcajes['2026-11-09'].entrada.justificado = { nota: 'tráfico' };
const regs = { '2026-11-06': { tipoDia: 'permiso' } };

test('cuenta tarde, salidas antes, días sin marcar y marcas olvidadas', () => {
  const r = resumenMesEmpleado('2026-11', 'u1', marcajes, regs, {}, '2026-11-10');
  assert.equal(r.diasTarde, 1);          // el del 9 está justificado
  assert.equal(r.minTarde, 12);
  assert.equal(r.salidasTemp, 1);
  assert.equal(r.minTemp, 30);
  assert.equal(r.noMarco, 0);            // el 6 tiene permiso
  assert.equal(r.olvidoMarca, 2);        // 4 (sin salida) y 5 (sin entrada); el 10 es hoy
  assert.deepEqual(r.detalle.filter(d => d.olvido).map(d => [d.fecha, d.olvido]), [['2026-11-04', 'salida'], ['2026-11-05', 'entrada']]);
});

test('un día hábil sin ninguna marca cuenta como no marcó, no como marca olvidada', () => {
  const r = resumenMesEmpleado('2026-11', 'u1', {}, {}, {}, '2026-11-05');
  assert.equal(r.noMarco, 3);            // 2, 3 y 4; hoy (5) todavía puede marcar
  assert.equal(r.olvidoMarca, 0);
  assert.equal(r.detalle.at(-1).tipo, 'hoy');
});

test('una marca olvidada que la oficina justificó se muestra pero no cuenta', () => {
  const ts = 1;
  const r = resumenMesEmpleado('2026-11', 'u1', {
    '2026-11-02': { entrada: { ts, estado: 'a_tiempo', horaStr: '06:55' }, salida: { justificado: { nota: 'se le murió el cel' } } },
    '2026-11-03': { entrada: { ts, estado: 'a_tiempo', horaStr: '06:55' } },
  }, {}, {}, '2026-11-04');
  assert.equal(r.olvidoMarca, 1);
  assert.deepEqual(r.detalle.filter(d => d.olvido).map(d => [d.fecha, d.olvido, !!d.olvidoJust]), [['2026-11-02', 'salida', true], ['2026-11-03', 'salida', false]]);
  assert.equal(r.detalle[0].salida, null);
});

test('un asueto del calendario no es ausencia aunque nadie haya creado el registro, y no se evalúa la hora', () => {
  const asuetos = [{ fecha: '2026-11-02', nombre: 'Difuntos' }];
  const sin = resumenMesEmpleado('2026-11', 'u1', {}, {}, {}, '2026-11-04', asuetos);
  assert.equal(sin.noMarco, 1);          // solo el 3
  assert.deepEqual(sin.detalle[0], { fecha: '2026-11-02', tipo: 'justificado', tipoDia: 'asueto' });
  const fue = resumenMesEmpleado('2026-11', 'u1', { '2026-11-02': { entrada: m('tarde', 90, '08:30'), salida: m('salida_temprana', 60, '16:00') } }, {}, {}, '2026-11-03', asuetos);
  assert.deepEqual([fue.diasTarde, fue.minTarde, fue.salidasTemp, fue.minTemp], [0, 0, 0, 0]);
  assert.equal(fue.detalle[0].asueto, true);
});

test('una ausencia rechazada no justifica el día; pendiente o aprobada, sí', () => {
  const cuenta = est => resumenMesEmpleado('2026-11', 'u1', {}, regsDelMes([{ fecha: '2026-11-03', tipoDia: 'permiso', estadoEspecial: est }], '2026-11'), {}, '2026-11-04').noMarco;
  assert.equal(cuenta('rechazado'), 2);  // 2 y 3
  assert.equal(cuenta('pendiente'), 1);
  assert.equal(cuenta('aprobado'), 1);
});

test('las vacaciones cuentan en su rango, no en el día en que se pidieron', () => {
  const pedida = { fecha: '2026-11-03', tipoDia: 'vacaciones', vacIni: '2026-11-09', vacFin: '2026-11-11', estadoEspecial: 'aprobado' };
  const r = resumenMesEmpleado('2026-11', 'u1', {}, regsDelMes([pedida], '2026-11'), {}, '2026-11-13');
  assert.deepEqual(r.detalle.filter(d => d.tipo === 'justificado').map(d => d.fecha), ['2026-11-09', '2026-11-10', '2026-11-11']);
  assert.ok(r.detalle.some(d => d.fecha === '2026-11-03' && d.tipo === 'no_marco'));
  // y si la rechazan no justifica nada
  assert.equal(resumenMesEmpleado('2026-11', 'u1', {}, regsDelMes([{ ...pedida, estadoEspecial: 'rechazado' }], '2026-11'), {}, '2026-11-13').detalle.filter(d => d.tipo === 'justificado').length, 0);
});

test('dos registros el mismo día: manda la ausencia que vale', () => {
  const permiso = { fecha: '2026-11-03', tipoDia: 'permiso', estadoEspecial: 'aprobado' }, normal = { fecha: '2026-11-03', tipoDia: 'normal' }, rechazo = { ...permiso, estadoEspecial: 'rechazado' };
  assert.equal(regsDelMes([normal, permiso], '2026-11')['2026-11-03'], permiso);
  assert.equal(regsDelMes([permiso, normal], '2026-11')['2026-11-03'], permiso);
  assert.equal(regsDelMes([rechazo, normal], '2026-11')['2026-11-03'], normal);
});

test('la revisión de ayer salta asuetos y fines de semana', () => {
  const asuetos = [{ fecha: '2026-12-25' }];
  assert.deepEqual(diasHabilesAnteriores('2026-12-28', {}, asuetos), ['2026-12-24']);
  assert.deepEqual(diasHabilesAnteriores('2026-12-28', { '2026-12-26': { empleados: ['u1'] } }, asuetos), ['2026-12-24', '2026-12-26']);
  assert.deepEqual(diasHabilesAnteriores('2026-12-23', {}, asuetos), ['2026-12-22']);
  assert.deepEqual(diasHabilesAnteriores('2026-12-21', {}, []), ['2026-12-18']);
});

test('en asueto no sale nadie como «sin marcar», y las listas llevan el id de cada persona', () => {
  const emps = [{ id: 'u1', nombre: 'Ana', sede: 'plantel' }, { id: 'u2', nombre: 'Ana', sede: 'plantel' }];
  assert.equal(asistenciaDia(emps, {}, '2026-12-25', {}, [{ fecha: '2026-12-25' }]).noMarcoEntrada.length, 0);
  assert.deepEqual(asistenciaDia(emps, {}, '2026-12-24', {}, []).noMarcoEntrada.map(x => x.uid), ['u1', 'u2']);
});

test('una marca que se cortó a medias se completa con la hora del servidor, en hora de El Salvador', () => {
  const ts = Date.UTC(2026, 11, 28, 13, 40);           // 7:40 a. m. en El Salvador
  assert.equal(fechaSV(ts), '2026-12-28'); assert.equal(horaSV(ts), '07:40');
  assert.deepEqual(completarMarca({ ts }, 'entrada', '2026-12-28'), { ts, horaStr: '07:40', estado: 'tarde', minDiff: 40 });
  const completa = { ts, horaStr: '07:40', estado: 'a_tiempo', minDiff: 0 };   // la corrigió la oficina: no se toca
  assert.equal(completarMarca(completa, 'entrada', '2026-12-28'), completa);
  assert.equal(completarMarca({ justificado: { nota: 'x' } }, 'salida', '2026-12-28').estado, undefined);
  assert.equal(completarMarca({ ts }, 'entrada', '2026-12-27').estado, 'normal');   // quedó en un día que no es: no se evalúa
});

test('avisa si el día o la hora guardados no son los que vio el servidor', () => {
  const ts = Date.UTC(2026, 11, 28, 13, 40);           // lunes 28, 7:40 a. m.
  assert.equal(marcaNoCuadra({ ts, horaStr: '07:40' }, '2026-12-28'), '');
  assert.equal(marcaNoCuadra({ ts, horaStr: '07:42' }, '2026-12-28'), '');               // un par de minutos de diferencia es normal
  assert.equal(marcaNoCuadra({ ts, horaStr: '06:55' }, '2026-12-28'), '07:40');
  assert.equal(marcaNoCuadra({ ts, horaStr: '07:40' }, '2026-12-25'), '2026-12-28 07:40');
  assert.equal(marcaNoCuadra({ justificado: { nota: 'x' } }, '2026-12-28'), '');
});

test('a quien entra a mitad de mes no se le cuentan los días en que no tenía usuario', async () => {
  const nuevo = { id: 'n1', nombre: 'Nuevo', creadoEn: Date.parse('2026-11-09T09:30:00-06:00') }, viejo = { id: 'v1', nombre: 'Viejo' };
  assert.equal(altaDe(nuevo), '2026-11-09'); assert.equal(altaDe(viejo), ''); assert.equal(altaDe(undefined), '');
  assert.equal(altaDe({ creadoEn: Date.parse('2026-11-09T20:00:00-06:00') }), '2026-11-09');   // de noche sigue siendo ese día
  const filas = await resumenMesTodos('2026-11', [nuevo, viejo], async () => ({}), async () => ({}), {}, '2026-11-11', []);
  const de = n => filas.find(f => f.nombre === n);
  assert.equal(de('Nuevo').noMarco, 2);    // 9 y 10 (el 11 es hoy)
  assert.equal(de('Viejo').noMarco, 7);    // 2 al 6, 9 y 10
  const dia = f => asistenciaDia([nuevo, viejo], {}, f, {}, []).noMarcoEntrada.map(x => x.nombre);
  assert.deepEqual(dia('2026-11-06'), ['Viejo']); assert.deepEqual(dia('2026-11-09'), ['Nuevo', 'Viejo']);
});
