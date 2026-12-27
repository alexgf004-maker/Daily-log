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
// Lo mismo que entrega agDatos, a partir de los días de cada quien
const suma = (o, k) => { o[k]++; }, cero = () => ({ ok: 0, tarde: 0, temp: 0, sin: 0, aus: 0, asu: 0 });
const datos = X => { const D = { ...X, porDiaE: {}, porDiaS: {}, sem: {}, lleg: [], k: { ent: 0, tarde: 0, minTarde: 0, sal: 0, temp: 0, minTemp: 0, falta: 0 } };
  D.personas = X.personas.map(p => { const q = { ...p, dl: [], ds: [], tarde: 0, temp: 0, minT: 0, minS: 0, noMarco: 0, olvidoMarca: 0, sem: {}, cE: cero(), cS: cero(), pl: null };
    for (const [f, x] of Object.entries(p.dias)) { const w = new Date(f + 'T12:00:00').getDay(); suma(q.cE, x.ce); suma(q.cS, x.cs); suma(D.porDiaE[f] ||= cero(), x.ce); suma(D.porDiaS[f] ||= cero(), x.cs);
      for (const s of [D.sem, q.sem]) { s[w] ||= { n: 0, t: 0, ns: 0, s: 0 }; s[w].n += x.dE != null; s[w].t += x.ce === 'tarde'; s[w].ns += x.dS != null; }
      if (x.dE != null) { q.dl.push(x.dE); D.lleg.push(x.dE); D.k.ent++; } if (x.ce === 'tarde') { q.tarde++; q.minT += x.dE; D.k.tarde++; D.k.minTarde += x.dE; } if (x.d.tipo === 'no_marco') q.noMarco++; else if (x.d.olvido) q.olvidoMarca++; }
    if (q.dl.length) q.pl = q.dl.reduce((a, b) => a + b, 0) / q.dl.length; return q; });
  return D; };
test('la vista no rompe con nombres raros, sin marcas ni con quien no está', () => {
  const G = datos(D);
  for (const uid of [null, 'a', 'b', 'c', 'nadie']) for (const foco of ['ent', 'sal', 'sin']) assert.doesNotMatch(vistaComportamiento(G, { uid, foco, entra: true }).replace('agVer(null)', ''), /undefined|NaN|Infinity|null|<b>López/);
  assert.match(vistaComportamiento(datos({ fechas: [], personas: [] }), { uid: null, foco: 'ent' }), /Nadie llegó tarde/);
  assert.equal(nombreCorto('Beto Juan Ruiz Paz'), 'Beto Ruiz');
});
test('en el grupo salen todas las personas, primero quien más llega tarde', () => {
  const l = vistaComportamiento(datos(D), { uid: null, foco: 'ent' }).split('class="gz-l"')[1].split('</div>')[0];
  assert.deepEqual([...l.matchAll(/agVer\('(\w)'\)/g)].map(m => m[1]), ['a', 'b', 'c']);
  assert.match(l, /2 veces<\/b> · 15 min[\s\S]*1 vez<\/b> · 30 min[\s\S]*Sin marcas este mes/);
});
test('la persona ve la hora de cada llegada tarde y lo que no marcó', () => {
  const G = datos(D), a = vistaComportamiento(G, { uid: 'a', foco: 'ent' }), b = vistaComportamiento(G, { uid: 'b', foco: 'ent' });
  assert.match(a, /ag-per/); assert.match(a, /Llegó tarde 2 de 3 días/); assert.match(a, /<b>7:12<\/b><small>12 min[\s\S]*<b>7:03<\/b><small>3 min/); assert.match(a, /No le falta ninguna marca/);
  assert.match(b, /No marcó 1 día y olvidó la entrada o la salida 1 vez/);
});
test('sin marcar: el día entero, o la entrada o la salida que faltó', () => {
  const c = contar(D, 'sin');
  assert.deepEqual([c.n, c.de], [2, 5]);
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
