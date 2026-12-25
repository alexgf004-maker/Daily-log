// Horas extra (js/utils.js) y calculadora de descuentos (js/calculadora.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularHE } from '../js/utils.js';
import { calcularDescuentos } from '../js/calculadora.js';

test('horas extra: solo las que caen fuera del horario y dentro de la jornada', () => {
  const LUN = '2026-12-28', VIE = '2026-12-18', SAB = '2026-12-19', DOM = '2026-12-20';
  const he = (f, e, s) => { const r = calcularHE(f, e, s); return [r.minHE, r.heIni, r.heFin]; };
  assert.deepEqual(he(LUN, '07:00', '17:00'), [0, '', '']);
  assert.deepEqual(he(LUN, '07:00', '19:30'), [150, '17:00', '19:30']);
  assert.deepEqual(he(LUN, '05:00', '17:00'), [120, '05:00', '07:00']);
  assert.deepEqual(he(LUN, '06:00', '18:00'), [120, '06:00', '18:00']);
  assert.deepEqual(he(LUN, '18:00', '22:00'), [240, '18:00', '22:00']);   // antes daba 300
  assert.deepEqual(he(LUN, '03:00', '06:00'), [180, '03:00', '06:00']);   // antes daba 240
  assert.deepEqual(he(VIE, '07:00', '17:00'), [60, '16:00', '17:00']);
  assert.deepEqual(he(SAB, '06:00', '14:00'), [480, '06:00', '14:00']);
  assert.deepEqual(he(DOM, '08:00', '10:00'), [120, '08:00', '10:00']);
  assert.deepEqual(he(LUN, '17:00', '07:00'), [0, '', '']);
});

test('calculadora: ISSS, AFP y Renta a centavos', () => {
  const r = s => { const x = calcularDescuentos({ salario: s }); return [x.isss, x.afp, x.renta, x.liquidoARecibir]; };
  assert.deepEqual(r(750), [22.5, 54.38, 29.98, 643.14]);                 // 7.25 % de 750 = 54.375
  assert.deepEqual(r(408.8), [12.26, 29.64, 0, 366.9]);
  assert.deepEqual(r(1000), [30, 72.5, 60.45, 837.05]);
  const v = calcularDescuentos({ salario: 500, extras: 50, viaticos: 40 });
  assert.deepEqual([v.baseGravable, v.totalDevengado], [550, 590]);       // los viáticos no pagan descuentos
});
