// «Hay una versión nueva»: la página y version.json deben decir lo mismo al publicar
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { esNueva } from '../js/version.js';
const leer = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('index.html y version.json tienen la misma versión', () => {
  const v = JSON.parse(leer('version.json')).version;
  assert.match(v, /^\d{4}-\d\d-\d\d\.\d+$/);
  assert.equal(leer('index.html').match(/<meta name="version-app" content="([^"]+)">/)[1], v, 'si no son iguales, el aviso sale siempre o no sale nunca');
});
test('solo avisa cuando la publicada es más nueva', () => {
  for (const [pub, mia, r] of [['2026-12-27.2', '2026-12-27.1', true], ['2026-12-27.10', '2026-12-27.9', true], ['2027-01-02.1', '2026-12-31.4', true], ['2026-12-27.1', '2026-12-27.1', false], ['2026-12-26.9', '2026-12-27.1', false], [null, '2026-12-27.1', false], ['<html>', '2026-12-27.1', false], [undefined, '2026-12-27.1', false]])
    assert.equal(esNueva(pub, mia), r, `${pub} contra ${mia}`);
});
