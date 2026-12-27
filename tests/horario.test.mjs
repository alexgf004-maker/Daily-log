import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { horasPropias, ultimoHorario, NORMAL_H } from '../js/horario.js';
import { calcularHE, horarioBase } from '../js/utils.js';
import { horarioOficial, completarMarca, marcasMes } from '../js/marcaje.js';
const srv = createRequire(import.meta.url)('../functions/horario.js');

const DIAS = { d1: '06:00-16:00', d2: '06:00-16:00', d3: '06:00-16:00', d4: '06:00-16:00', d5: '06:00-15:00' };
const H = { '2026-12-28': DIAS }, LUN = '2026-12-28', VIE = '2027-01-01', SAB = '2027-01-02', ANTES = '2026-12-21';

test('vale desde su fecha; antes, sábado y domingo van como todos', () => {
  assert.deepEqual(horasPropias(H, LUN), { ini: '06:00', fin: '16:00' });
  assert.deepEqual(horasPropias(H, VIE), { ini: '06:00', fin: '15:00' });
  assert.equal(horasPropias(H, ANTES), null); assert.equal(horasPropias(H, SAB), null); assert.equal(horasPropias(undefined, LUN), null);
  assert.deepEqual(horarioBase(ANTES, H), { ini: '07:00', fin: '17:00' }); assert.equal(horarioBase(SAB, H), null);
  assert.deepEqual(horarioOficial(SAB, H), { entrada: '06:00', salida: '14:00' }); assert.equal(horarioOficial('2027-01-03', H), null);
});
test('al volver al normal, los días de en medio conservan el suyo', () => {
  const h = { ...H, '2027-01-11': { normal: true } };
  assert.deepEqual(horasPropias(h, '2027-01-08'), { ini: '06:00', fin: '15:00' }); assert.equal(horasPropias(h, '2027-01-11'), null);
  assert.deepEqual(ultimoHorario(h), { desde: '2027-01-11', propio: false, dias: NORMAL_H });
});
test('horas extra contra su horario', () => {
  const he = (f, e, s, h) => { const r = calcularHE(f, e, s, h); return [r.minHE, r.heIni, r.heFin]; };
  assert.deepEqual(he(LUN, '06:00', '16:00', H), [0, '', '']); assert.deepEqual(he(LUN, '06:00', '16:00'), [60, '06:00', '07:00']);
  assert.deepEqual(he(LUN, '06:00', '17:30', H), [90, '16:00', '17:30']); assert.deepEqual(he(VIE, '06:00', '16:00', H), [60, '15:00', '16:00']);
  assert.deepEqual(he(SAB, '06:00', '14:00', H), [480, '06:00', '14:00']); assert.deepEqual(he(ANTES, '07:00', '17:00', H), [0, '', '']);
});
test('tarde y antes de su hora contra su horario, aunque la marca se guardara con el normal', () => {
  const m = (horaStr, estado, minDiff = 0) => ({ ts: 1, horaStr, estado, minDiff });
  const v = (x, t, f = LUN, h = H) => { const r = completarMarca(x, t, f, h); return [r.estado, r.minDiff]; };
  assert.deepEqual(v(m('06:20', 'a_tiempo'), 'entrada'), ['tarde', 20]); assert.deepEqual(v(m('16:02', 'salida_temprana', 58), 'salida'), ['a_tiempo', 0]);
  assert.deepEqual(v(m('06:20', 'a_tiempo'), 'entrada', ANTES), ['a_tiempo', 0]); assert.deepEqual(v(m('06:20', 'a_tiempo'), 'entrada', LUN, null), ['a_tiempo', 0]);
  assert.deepEqual(v(m('09:00', 'normal'), 'entrada'), ['normal', 0], 'en asueto no se evalúa');
  const just = completarMarca({ ...m('06:20', 'a_tiempo'), justificado: { nota: 'x' } }, 'entrada', LUN, H); assert.deepEqual(just.justificado, { nota: 'x' });
  assert.equal(marcasMes({ [LUN]: { salida: m('16:00', 'salida_temprana', 60) } }, '2026-12', H)[0].salida.estado, 'a_tiempo');
});
test('el servidor calcula lo mismo que la app', () => {
  for (const h of [undefined, H, { ...H, '2027-01-04': { normal: true } }]) for (let d = new Date('2026-12-15T12:00:00Z'), i = 0; i < 40; i++, d.setUTCDate(d.getUTCDate() + 1)) {
    const f = d.toISOString().slice(0, 10); assert.deepEqual(srv.horarioOficial(f, h), horarioOficial(f, h), f);
  }
});
test('lo que se guarda: no toca lo anterior y rechaza lo que no cuadra', () => {
  const g = (antes, p) => srv.nuevosHorarios(antes, p, '2026-12-26');
  assert.deepEqual(g(undefined, { desde: LUN, dias: DIAS }), H);
  assert.deepEqual(g(H, { desde: '2027-01-11', normal: true }), { ...H, '2027-01-11': { normal: true } });
  assert.deepEqual(g(H, { desde: '2026-12-26', normal: true }), { '2026-12-26': { normal: true } }); assert.equal(g(null, { desde: LUN, normal: true }), null);
  for (const [p, t] of [[{ dias: DIAS }, /fecha/], [{ desde: '2026-11-30', dias: DIAS }, /este mes/], [{ desde: '2028-01-01', dias: DIAS }, /lejos/], [{ desde: LUN, dias: { ...DIAS, d3: '' } }, /Faltan/], [{ desde: LUN, dias: { ...DIAS, d3: '16:00-06:00' } }, /después/], [{ desde: LUN, dias: { ...DIAS, d3: '25:00-26:00' } }, /Faltan/]]) assert.throws(() => g(null, p), t);
});
