import test from 'node:test';
import assert from 'node:assert/strict';
import { contar, comparar, vistaComportamiento, nombreCorto } from '../js/comportamiento.js';

const dia = (ce, cs, min = 0, ent = '06:50') => ({ ce, cs, c: ce, dE: ce === 'sin' ? null : min, dS: cs === 'sin' ? null : 0, d: { entrada: ce === 'sin' ? null : { horaStr: ent, minDiff: min }, salida: cs === 'sin' ? null : { horaStr: '17:02', minDiff: 0 }, ...(ce === 'sin' && cs === 'sin' ? { tipo: 'no_marco' } : cs === 'sin' ? { olvido: 'salida' } : ce === 'sin' ? { olvido: 'entrada' } : {}) } });
const D = { fechas: ['2026-12-01', '2026-12-02', '2026-12-03'], personas: [
  { uid: 'a', nombre: 'Ana <b>López</b>', dias: { '2026-12-01': dia('tarde', 'ok', 12, '07:12'), '2026-12-02': dia('ok', 'ok'), '2026-12-03': dia('tarde', 'ok', 3, '07:03') } },
  { uid: 'b', nombre: 'Beto Juan Ruiz Paz', dias: { '2026-12-01': dia('tarde', 'sin', 30, '07:30'), '2026-12-02': dia('sin', 'sin') } },
  { uid: 'c', nombre: 'Carla', dias: {} }] };

test('cuenta las llegadas tarde, los minutos y los días sin marcar', () => {
  const c = contar(D, 'ent');
  assert.deepEqual([c.n, c.de, c.min], [3, 4, 45]);
  assert.deepEqual(c.P.map(p => p.uid), ['a', 'b', 'c']);
  assert.equal(c.dia['2026-12-01'].length, 2);
  assert.equal(contar(D, 'sal').n, 0);
});
test('la vista no rompe con nombres raros, sin marcas ni con quien no está', () => {
  for (const uid of [null, 'a', 'b', 'c']) for (const foco of ['ent', 'sal', 'sin']) for (const orden of ['n', 'min']) {
    const h = vistaComportamiento(D, { uid, foco, todos: false, orden, entra: true });
    assert.doesNotMatch(h, /undefined|NaN|Infinity|<b>López/);
  }
  assert.match(vistaComportamiento({ fechas: [], personas: [] }, { uid: null, foco: 'ent' }), /Nadie llegó tarde/);
  assert.equal(nombreCorto('Beto Juan Ruiz Paz'), 'Beto Ruiz');
});
test('sin marcar: el día entero, o la entrada o la salida que faltó', () => {
  const c = contar(D, 'sin'), h = vistaComportamiento(D, { uid: 'b', foco: 'sin' });
  assert.deepEqual([c.n, c.de], [2, 5]);
  assert.match(h, /Olvidó la salida[\s\S]*Entró a las 7:30[\s\S]*No marcó/);
});
test('compara con el mes anterior hasta el mismo día', () => {
  const antes = { fechas: ['2026-11-02', '2026-11-03', '2026-11-20'], personas: [{ uid: 'a', nombre: 'Ana', dias: { '2026-11-02': dia('tarde', 'ok', 5), '2026-11-03': dia('ok', 'ok'), '2026-11-20': dia('tarde', 'ok', 5) } }] };
  const o = { uid: 'a', foco: 'ent', mes: '2026-12', mesAntes: '2026-11' };
  assert.match(comparar(D, antes, { ...o, corta: true }), /1 vez más que en noviembre[\s\S]*del 1 al 3 de cada mes/);
  assert.match(comparar(D, antes, { ...o, corta: false }), /Igual que en noviembre/);
  assert.match(comparar(D, antes, { ...o, uid: 'b' }), /No hay marcas de noviembre/);
  assert.match(comparar(D, null, o), /No se pudo cargar/);
  assert.match(comparar(D, undefined, o), /cp-carga/);
});
