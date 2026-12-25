// La verificación de Google (App Check) con mala señal (js/verificacion.js): nunca se queda esperando para siempre
import test from 'node:test';
import assert from 'node:assert/strict';
import { reintentarVerificacion, insistir, conLimite } from '../js/verificacion.js';

// Una página de mentira: guarda los archivos que se piden y deja decidir cuál falla
function pagina() {
  const oye = {}, pedidos = [], relojes = [];
  const w = {
    addEventListener: (t, f) => { (oye[t] ||= []).push(f); },
    setTimeout: (f, ms) => { relojes.push({ f, ms, vivo: true }); return relojes.length; },
    clearTimeout: n => { if (relojes[n - 1]) relojes[n - 1].vivo = false; },
    document: { createElement: () => ({ tagName: 'SCRIPT', remove() { this.fuera = true; } }), head: { appendChild: s => pedidos.push(s) } },
  };
  return {
    w, pedidos, relojes,
    falla: s => oye.error.forEach(f => f({ target: s })),
    pasa: () => { const r = relojes.find(x => x.vivo); if (r) { r.vivo = false; r.f(); } return r && r.ms; },
    online: () => oye.online.forEach(f => f()),
  };
}
const archivo = (src, onload) => ({ tagName: 'SCRIPT', src, onload, integrity: 'sha384-x', crossOrigin: 'anonymous', remove() { this.fuera = true; } });
const API = 'https://www.google.com/recaptcha/api.js';

test('un archivo de Google que falla se vuelve a pedir, con lo que Firebase esperaba hacer al bajar', () => {
  const p = pagina(); reintentarVerificacion(p.w);
  const alBajar = () => {}, uno = archivo(API, alBajar);
  p.falla(uno); assert.equal(p.pedidos.length, 0, 'no lo pide en seguida: primero espera un poco');
  const esperas = [p.pasa()];
  assert.equal(p.pedidos.length, 1); assert.equal(p.pedidos[0].src, API); assert.equal(p.pedidos[0].onload, alBajar);
  assert.equal(p.pedidos[0].integrity, 'sha384-x'); assert.equal(p.pedidos[0].crossOrigin, 'anonymous'); assert.ok(uno.fuera);
  for (let i = 0; i < 6; i++) { p.falla(p.pedidos.at(-1)); esperas.push(p.pasa()); }
  assert.equal(p.pedidos.length, 7, 'insiste sin rendirse');
  assert.ok(esperas.every((x, i) => !i || x >= esperas[i - 1]) && esperas.at(-1) <= 20000, 'cada vez espera más, hasta 20 s: ' + esperas);
});
test('si vuelve el internet no espera más, y no lo pide dos veces', () => {
  const p = pagina(); reintentarVerificacion(p.w);
  p.falla(archivo(API)); p.online(); assert.equal(p.pedidos.length, 1);
  p.pasa(); p.online(); assert.equal(p.pedidos.length, 1);
});
test('las fallas de otros archivos no se tocan', () => {
  const p = pagina(); reintentarVerificacion(p.w);
  p.falla(archivo('https://x/js/navidad.js')); p.falla({ tagName: 'IMG', src: API }); p.falla(null);
  assert.equal(p.relojes.length, 0);
});
test('conLimite: contesta la respuesta o, si tarda, lo que se le diga', async () => {
  assert.equal(await conLimite(Promise.resolve('a'), 50, null), 'a');
  assert.equal(await conLimite(new Promise(() => {}), 10, 'tarde'), 'tarde');
  await assert.rejects(conLimite(Promise.reject(new Error('no')), 50, null), /no/);
});
test('si Google no contesta se le vuelve a preguntar; vale la primera respuesta', async () => {
  let n = 0; const w = { grecaptcha: { execute() {} } };
  const pr = insistir({ getToken: () => (++n < 3 ? new Promise(() => {}) : Promise.resolve('clave')) }, 5, w);
  assert.equal(await pr.getToken(), 'clave'); assert.equal(n, 3);
  await new Promise(r => setTimeout(r, 25)); assert.equal(n, 3, 'al contestar deja de preguntar');
});
test('no insiste mientras el archivo no ha bajado, y un error se devuelve tal cual', async () => {
  let n = 0, si; const w = {};
  const espera = insistir({ getToken: () => { n++; return new Promise(r => { si = r; }); } }, 5, w).getToken();
  await new Promise(r => setTimeout(r, 25)); assert.equal(n, 1); si('ok'); assert.equal(await espera, 'ok');
  await assert.rejects(insistir({ getToken: () => Promise.reject(new Error('sin red')) }, 5, w).getToken(), /sin red/);
});
