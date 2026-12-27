import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
let src = readFileSync(new URL('../js/corregir.js', import.meta.url), 'utf8').replace('./utils.js?v=2', new URL('../js/utils.js', import.meta.url).href);
const { corregir, valores, moverHora, paraBorrar, largo, hora } = await import('data:text/javascript,' + encodeURIComponent(src));
const R = { tipoDia: 'normal', fecha: '2026-12-22', horaEntrada: '07:00', horaSalida: '19:00', he: true, minHE: 120, heInicio: '17:00', heFin: '19:00', heJustif: 'x', estadoHE: 'aprobado', minHEAprobado: 90, heAjustada: true, viatico: true, estadoViatico: 'aprobado', actividades: 'Cortes' };
const con = (x, a, r = R) => corregir(r, { ...valores(r), ...x }, a);

test('sin cambios no escribe nada', () => { const c = con({}); assert.deepEqual([c.upd, c.lista, c.campos, c.minHE], [{}, [], 0, 120]); });
test('quitar las horas extra al corregir la salida', () => {
  const c = con({ horaSalida: '17:00' }); assert.equal(c.campos, 1); assert.equal(c.minHE, 0);
  assert.deepEqual(c.lista, [{ q: 'Salida', a: '7:00 p.m.', n: '5:00 p.m.' }, { q: 'Horas extra', a: '2 h', n: 'Ninguna', solo: true }]);
  assert.deepEqual([c.upd.he, c.upd.minHE, c.upd.estadoHE, c.upd.minHEAprobado, c.upd.heAjustada, c.upd.heJustif], [false, 0, 'na', null, null, '']);
});
test('si quedan otras horas extra, hay que aprobarlas de nuevo', () => { const c = con({ horaSalida: '18:00' }); assert.deepEqual([c.upd.estadoHE, c.upd.minHE, c.upd.heInicio, c.upd.heFin, c.upd.minHEAprobado], ['pendiente', 60, '17:00', '18:00', null]); assert.ok(!('heJustif' in c.upd)); });
test('mismas horas extra: no se pierde lo aprobado', () => { const c = con({ fecha: '2026-12-21' }); assert.deepEqual(c.upd, { fecha: '2026-12-21', heInicio: '17:00', heFin: '19:00' }); });
test('cambiar la fecha recalcula: viernes, sábado y asueto', () => {
  assert.equal(con({ fecha: '2026-12-18' }).minHE, 180); assert.equal(con({ fecha: '2026-12-19' }).minHE, 720); assert.equal(con({ fecha: '2026-12-21' }, true).minHE, 720);
});
test('horas que no cuadran', () => { const c = con({ horaSalida: '06:00' }); assert.ok(c.mal && !('he' in c.upd)); assert.ok(con({ horaSalida: '' }).mal); });
test('viático: quitar, poner y recuperar uno anulado', () => {
  assert.deepEqual([con({ viatico: false }).upd.viatico, con({ viatico: false }).upd.estadoViatico], [false, 'na']);
  const an = { ...R, estadoViatico: 'rechazado', motivoRechazoViatico: 'm' }; assert.equal(valores(an).viatico, false);
  const c = con({ viatico: true }, false, an); assert.deepEqual([c.lista[0].a, c.upd.estadoViatico, c.upd.motivoRechazoViatico], ['Anulado', 'aprobado', null]);
});
test('actividades: los espacios no cuentan', () => { assert.equal(con({ actividades: ' Cortes ' }).campos, 0); assert.equal(con({ actividades: 'Otra' }).upd.actividades, 'Otra'); });
test('día especial: fecha y nota, sin horas extra', () => { const e = { tipoDia: 'permiso', fecha: '2026-12-22', nota: 'a' }, c = con({ fecha: '2026-12-23', nota: 'b' }, true, e); assert.deepEqual([c.upd, c.campos], [{ fecha: '2026-12-23', nota: 'b' }, 2]); });
test('la hora se mueve por cuartos y no sale del día', () => { assert.deepEqual(['06:48', '07:00', '23:45'].map(t => moverHora(t, 1)), ['07:00', '07:15', '23:45']); assert.deepEqual(['06:48', '07:00', '00:00'].map(t => moverHora(t, -1)), ['06:45', '06:45', '00:00']); });
test('textos', () => { assert.deepEqual([largo(0), largo(45), largo(120), largo(135), hora('00:05'), hora('12:00')], ['Ninguna', '45 min', '2 h', '2 h 15 min', '12:05 a.m.', '12:00 p.m.']); });
test('borrar vacaciones borra la solicitud y sus días, y nada más', () => {
  const v = { tipoDia: 'vacaciones', vacIni: '2026-12-20', vacFin: '2026-12-22', estadoEspecial: 'aprobado' }, regs = [{ ...v, key: 's', fecha: '2026-12-20' }, { tipoDia: 'vacaciones', autoGenerado: true, fecha: '2026-12-21', key: 'd1' }, { tipoDia: 'vacaciones', autoGenerado: true, fecha: '2026-11-02', key: 'otro' }, { tipoDia: 'normal', fecha: '2026-12-21', key: 'n' }];
  assert.deepEqual(paraBorrar(regs[1], 'd1', regs), { keys: ['d1', 's'], ini: '2026-12-20', fin: '2026-12-22' }); assert.deepEqual(paraBorrar(regs[0], 's', regs).keys.sort(), ['d1', 's']);
  assert.deepEqual(paraBorrar(regs[3], 'n', regs).keys, ['n']); assert.deepEqual(paraBorrar(regs[2], 'otro', regs).keys, ['otro']);
});
