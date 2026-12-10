// PIN demasiado fáciles: la regla del servidor (functions/pin.js) y la de la app (js/pin.js) deben coincidir
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { pinDebil as deApp } from '../js/pin.js';
const { pinDebil: delServidor } = createRequire(import.meta.url)('../functions/pin.js');

const debiles = ['1111', '0000', '999999', '1234', '4321', '0123', '9876', '123456', '87654321', '1212', '2323', '123123', '12341234', '1122', '7744', '1990', '2001', '1985', '2580', '1004', '6969'];
const buenos = ['4829', '7310', '0571', '9152', '6083', '3907', '2754', '58271', '840163', '1236', '1032'];

test('reconoce los PIN fáciles de adivinar', () => {
  for (const p of debiles) assert.ok(delServidor(p), p + ' debería ser débil');
});
test('deja pasar PIN razonables', () => {
  for (const p of buenos) assert.equal(delServidor(p), null, p + ' debería estar bien');
});
test('la app y el servidor dicen lo mismo en todos los PIN de 4 dígitos', () => {
  for (let i = 0; i < 10000; i++) { const p = String(i).padStart(4, '0'); assert.equal(deApp(p), delServidor(p), p); }
  for (const p of [...debiles, ...buenos]) assert.equal(deApp(p), delServidor(p), p);
});
test('cuántos PIN de 4 dígitos quedan prohibidos (que no sea casi todo)', () => {
  let n = 0; for (let i = 0; i < 10000; i++) if (delServidor(String(i).padStart(4, '0'))) n++;
  assert.ok(n < 400, 'prohíbe ' + n);   // hoy: 309 (un 3 %), solo los obvios
  console.log('PIN de 4 dígitos prohibidos:', n, 'de 10000');
});
