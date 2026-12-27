import test from 'node:test';
import assert from 'node:assert/strict';
import { contar, vistaComportamiento, nombreCorto } from '../js/comportamiento.js';

const dia = (ce, cs, min = 0, ent = '06:50') => ({ ce, cs, c: ce, dE: ce === 'sin' ? null : min, dS: cs === 'sin' ? null : 0, d: { entrada: ce === 'sin' ? null : { horaStr: ent, minDiff: min }, salida: cs === 'sin' ? null : { horaStr: '17:02', minDiff: 0 } } });
const D = { fechas: ['2026-12-01', '2026-12-02', '2026-12-03'], personas: [
  { uid: 'a', nombre: 'Ana <b>López</b>', dias: { '2026-12-01': dia('tarde', 'ok', 12, '07:12'), '2026-12-02': dia('ok', 'ok'), '2026-12-03': dia('tarde', 'ok', 3, '07:03') } },
  { uid: 'b', nombre: 'Beto Juan Ruiz Paz', dias: { '2026-12-01': dia('tarde', 'sin', 30, '07:30'), '2026-12-02': dia('sin', 'sin') } },
  { uid: 'c', nombre: 'Carla', dias: {} }] };

test('cuenta las llegadas tarde, los minutos y los días sin marcar', () => {
  const c = contar(D, 'ent');
  assert.deepEqual([c.n, c.de, c.min, c.sinMarca], [3, 4, 45, 1]);
  assert.deepEqual(c.P.map(p => p.uid), ['a', 'b', 'c']);
  assert.equal(c.dia['2026-12-01'].length, 2);
  assert.equal(contar(D, 'sal').n, 0);
});
test('la vista no rompe con nombres raros, sin marcas ni con quien no está', () => {
  for (const uid of [null, 'a', 'b', 'c']) for (const foco of ['ent', 'sal']) {
    const h = vistaComportamiento(D, { uid, foco, todos: false, entra: true });
    assert.doesNotMatch(h, /undefined|NaN|Infinity|<b>López/);
  }
  assert.match(vistaComportamiento({ fechas: [], personas: [] }, { uid: null, foco: 'ent' }), /Nadie llegó tarde/);
  assert.equal(nombreCorto('Beto Juan Ruiz Paz'), 'Beto Ruiz');
});
