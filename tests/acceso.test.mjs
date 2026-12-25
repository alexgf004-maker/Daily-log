// La sesión de Planilla no se mezcla con la de STC-innova (misma dirección, mismo localStorage) y el navegador
// guarda el PIN con la marca de Planilla (js/acceso.js)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { guardarSesion, borrarSesion, leerSesion, conMarca, sinMarca, tieneMarca } from '../js/acceso.js';

const telefono = datos => {
  const m = new Map(Object.entries(datos || {}).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  globalThis.localStorage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  return k => { const v = m.get(k); try { return JSON.parse(v); } catch (_) { return v; } };
};
const PLANILLA = { id: 'emp1', username: 'carlos.perez', nombre: 'Carlos', role: 'empleado' };
const STC = { uid: 'x9', username: 'carlos.perez', displayName: 'Carlos', role: 'tecnico' };

test('entrar a STC no toca la sesión de Planilla', () => {
  const ver = telefono(); guardarSesion(PLANILLA);
  localStorage.setItem('innova_session', JSON.stringify(STC));
  assert.equal(leerSesion('emp1').id, 'emp1');
  assert.deepEqual(ver('innova_session'), STC);
});
test('salir de Planilla no saca de STC', () => {
  const ver = telefono({ planilla_session: PLANILLA, innova_session: STC }); borrarSesion();
  assert.equal(ver('planilla_session'), undefined);
  assert.deepEqual(ver('innova_session'), STC);
  assert.equal(leerSesion(null), null);
});
test('la sesión de la versión anterior se conserva y deja libre el nombre de STC', () => {
  const ver = telefono({ innova_session: PLANILLA });
  assert.equal(leerSesion('emp1').id, 'emp1');
  assert.equal(ver('planilla_session').id, 'emp1');
  assert.equal(ver('innova_session'), undefined);
});
test('si STC ya la había pisado, se recupera una sola vez', () => {
  const ver = telefono({ innova_session: STC });
  assert.deepEqual(leerSesion('emp1'), { id: 'emp1' });
  assert.equal(leerSesion('emp1'), null);   // después de salir ya no vuelve sola
  assert.deepEqual(ver('innova_session'), STC);
});
test('sin nadie dentro en Firebase no se recupera nada', () => {
  telefono({ innova_session: STC }); assert.equal(leerSesion(null), null);
  telefono(); assert.equal(leerSesion('emp1'), null);
  telefono({ planilla_session: 'no es json', innova_session: '{' }); assert.equal(leerSesion('emp1'), null);
});
test('borrar la sesión también quita la que dejó la versión anterior', () => {
  const ver = telefono({ innova_session: PLANILLA }); borrarSesion(); assert.equal(ver('innova_session'), undefined);
});
test('el usuario con la marca de Planilla', () => {
  assert.equal(conMarca('carlos.perez'), 'carlos.perez (Planilla)');
  assert.equal(conMarca(''), '(Planilla)');
  for (const v of ['carlos.perez', 'carlos.perez (Planilla)', ' carlos.perez (planilla) ']) assert.equal(sinMarca(v), 'carlos.perez');
  assert.equal(sinMarca('(Planilla)'), ''); assert.equal(sinMarca(null), '');
  assert.ok(tieneMarca('a.b (Planilla)')); assert.ok(!tieneMarca('a.b')); assert.ok(!tieneMarca(''));
});
test('ningún otro archivo usa el nombre de sesión de STC', () => {
  const js = new URL('../js/', import.meta.url), otros = readdirSync(js).filter(f => f.endsWith('.js') && f !== 'acceso.js').map(f => new URL(f, js));
  for (const f of [new URL('../index.html', import.meta.url), ...otros]) assert.ok(!readFileSync(f, 'utf8').includes('innova_session'), f.pathname);
});
