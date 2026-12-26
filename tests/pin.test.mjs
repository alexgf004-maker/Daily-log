// PIN demasiado fáciles: la regla del servidor (functions/pin.js) y la de la app (js/pin.js) deben coincidir
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pinDebil as deApp, largoMinimo as largoApp } from '../js/pin.js';
const { pinDebil: delServidor, largoMinimo: largoServidor } = createRequire(import.meta.url)('../functions/pin.js');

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
test('la oficina lleva 6 números y los técnicos 4', () => {
  for (const [rol, n] of [['admin', 6], ['asistente', 6], ['empleado', 4], [undefined, 4], ['', 4]]) { assert.equal(largoServidor(rol), n, String(rol)); assert.equal(largoApp(rol), n, String(rol)); }
});
test('en la oficina tampoco sirve una fecha; a los técnicos no se les pide nada nuevo', () => {
  for (const p of ['150890', '010299', '311299', '15081990']) { assert.equal(delServidor(p, 6), 'parece una fecha', p); assert.equal(delServidor(p), null, p); }
  for (const p of ['482613', '735182', '320890', '151390', '906417', '4826139']) assert.equal(delServidor(p, 6), null, p);
});
test('los de 6 números más obvios no sirven para nadie', () => {
  for (const p of ['111112', '100000', '000001', '778899', '11223344', '789456', '123321', '147852', '101112', '123654']) { assert.ok(delServidor(p), p); assert.ok(delServidor(p, 6), p); }
});
test('la app y el servidor dicen lo mismo en los de 5 a 8 dígitos, y no se prohíbe casi todo', () => {
  let n = 0;
  for (let i = 0; i < 1000000; i += 7) { const p = String(i).padStart(6, '0'), x = delServidor(p, 6); assert.equal(deApp(p, 6), x, p); assert.equal(deApp(p), delServidor(p), p); if (x) n++; }
  for (let i = 0; i < 100000000; i += 9973) { const p = String(i).padStart(8, '0'); assert.equal(deApp(p, 6), delServidor(p, 6), p); }
  assert.ok(n < 1000000 / 7 * .05, 'prohíbe ' + n);   // hoy: un 4 %, casi todo fechas
});
test('nadie vuelve a poner type=password en los campos de «Cambiar PIN»', () => {
  // Con type=password Chrome ofrece ahí «Usar contraseña segura» (letras y símbolos) y la guarda: después no sirve para
  // entrar. Se tapan con taparPin(); type=password es solo para los campos del login, que el navegador sí debe rellenar.
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fijos = [...html.matchAll(/<input[^>]*type="password"[^>]*id="(\w+)"/g)].map(m => m[1]).sort();
  assert.deepEqual(fijos, ['loginPin', 'maintPin']);
  const cambios = html.split('\n').filter(l => /\.type\s*=\s*[^=]*'password'/.test(l) && !/function taparPin/.test(l) && !/getElementById\('loginPin'\)/.test(l));
  assert.deepEqual(cambios, []);
});
