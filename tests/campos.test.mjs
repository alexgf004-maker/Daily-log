import test from 'node:test'; import assert from 'node:assert/strict';
import { fechaTexto, diasDelMes, sinTildes, iniciales, filaPersona, horaTexto, aRuedas, deRuedas } from '../js/campos.js';
test('fechaTexto: día en mayúscula, corto y con año solo si queda lejos', () => {
  assert.equal(fechaTexto('2027-01-15', false, '2026-12-28'), 'Viernes 15 de enero'); assert.equal(fechaTexto('2027-01-15', true, '2026-12-28'), 'Vie 15 ene');
  assert.equal(fechaTexto('2028-05-01', false, '2026-12-28'), 'Lunes 1 de mayo 2028'); assert.equal(fechaTexto(''), ''); assert.equal(fechaTexto('0002-01-1'), '');
});
test('diasDelMes: empieza en lunes, bisiestos y límites', () => {
  const e = diasDelMes('2027-01'); assert.equal(e.huecos, 4); assert.equal(e.dias.length, 31); assert.equal(diasDelMes('2027-02').huecos, 0); assert.equal(diasDelMes('2028-02').dias.length, 29); assert.equal(diasDelMes('2026-11').huecos, 6);
  const m = diasDelMes('2027-01', { min: '2027-01-10', max: '2027-01-20' }).dias.filter(d => !d.no); assert.deepEqual([m[0].f, m.at(-1).f], ['2027-01-10', '2027-01-20']);
  assert.deepEqual(diasDelMes('2027-01', { dia: '6' }).dias.filter(d => !d.no).map(d => d.n), [2, 9, 16, 23, 30]);
});
test('buscar sin tildes, iniciales y nombres como texto', () => {
  assert.equal(sinTildes(' Óscar Peña '), 'oscar pena'); assert.equal(iniciales('Óscar Alexander Rivas'), 'ÓA'); assert.equal(iniciales(''), ''); assert.ok(!filaPersona('<img src=x>', '<b>').includes('<img'));
});
test('horas: medianoche, mediodía y las 1440 van y vuelven igual', () => {
  assert.equal(horaTexto('00:05'), '12:05 a.m.'); assert.equal(horaTexto('12:00'), '12:00 p.m.'); assert.equal(horaTexto('17:05'), '5:05 p.m.'); assert.equal(horaTexto(''), '');
  for (let i = 0; i < 1440; i++) { const t = `${String(Math.floor(i / 60)).padStart(2, '0')}:${String(i % 60).padStart(2, '0')}`; assert.equal(deRuedas(aRuedas(t)), t); }
});
