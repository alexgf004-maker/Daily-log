// Lo que la oficina tiene en memoria (js/espejo.js), con una base de mentira
import test from 'node:test';
import assert from 'node:assert/strict';
import { crearEspejo, sumarDias, FIN } from '../js/espejo.js';

const HOY = '2026-12-25', SIEMPRE = [{ campo: 'estadoHE', igual: 'pendiente' }, { campo: 'tipoDia', igual: 'vacaciones' }];
// Base de mentira: contesta cuando se le dice (entregar) y manda de nuevo lo que cambia
function baseFalsa(datos) {
  const oyen = [], pedidos = []; let auto = true;
  const filtra = (uid, t) => Object.fromEntries(Object.entries(datos[uid] || {}).filter(([, r]) => t.campo ? r[t.campo] === t.igual : (!t.desde || r.fecha >= t.desde) && (!t.hasta || r.fecha <= t.hasta)));
  return {
    pedidos, oyen, pausar() { auto = false; }, entregar() { auto = true; oyen.forEach(o => { if (!o.listo && !o.off) { o.listo = true; o.ok(filtra(o.uid, o.t)); } }); },
    escuchar(uid, t, ok, mal) {
      const o = { uid, t, ok, mal, off: false, listo: false }; oyen.push(o); pedidos.push(uid + ' ' + (t.campo || `${t.desde || ''}..${t.hasta || ''}`));
      if (auto) queueMicrotask(() => { if (!o.off && !o.listo) { o.listo = true; ok(filtra(uid, t)); } });
      return () => { o.off = true; };
    },
    cambia(uid, clave, r) { datos[uid] ||= {}; if (r) datos[uid][clave] = r; else delete datos[uid][clave]; oyen.forEach(o => { if (o.uid === uid && !o.off && o.listo) o.ok(filtra(uid, o.t)); }); },
  };
}
const reg = (fecha, mas = {}) => ({ fecha, tipoDia: 'normal', estadoHE: 'na', ...mas });
const DATOS = () => ({
  ana: { a1: reg('2026-12-24'), a2: reg('2026-12-01'), a3: reg('2026-09-10'), a4: reg('2026-07-02', { estadoHE: 'pendiente' }) },
  luis: { b1: reg('2026-12-25'), b2: reg('2026-08-03', { tipoDia: 'vacaciones', vacIni: '2026-12-20', vacFin: '2026-12-31' }), b3: reg('2026-11-02'), b4: reg('2026-11-20') },
});
const nuevo = (datos = DATOS(), mas = {}) => { const b = baseFalsa(datos), e = crearEspejo({ escuchar: b.escuchar, siempre: SIEMPRE, reintento: 5, ...mas }); e.abrir(HOY); return { b, e }; };
const claves = (e, u) => Object.keys(e.de(u)).join();

test('al entrar solo pide los últimos días y lo que importa de cualquier fecha', async () => {
  const { b, e } = nuevo(); e.personas(['ana', 'luis']); await e.cubrir(HOY);
  assert.deepEqual(b.pedidos.filter(p => p.startsWith('ana')).sort(), ['ana 2026-12-19..', 'ana estadoHE', 'ana tipoDia']);
  assert.equal(claves(e, 'ana'), 'a1,a4', 'lo de ayer y la hora extra pendiente de julio');
  assert.equal(claves(e, 'luis'), 'b1,b2', 'lo de hoy y las vacaciones pedidas en agosto');
});

test('el mes actual, un mes viejo y todo el historial se piden una sola vez y solo cuando hacen falta', async () => {
  const { b, e } = nuevo(); e.personas(['ana', 'luis']);
  await e.cubrir('2026-12-01', '2026-12-31'); assert.equal(claves(e, 'ana'), 'a1,a2,a4');
  assert.ok(b.pedidos.includes('ana 2026-11-15..2026-12-18'));
  await e.cubrir('2026-11-01', '2026-11-30');
  assert.ok(b.pedidos.includes('luis 2026-11-01..2026-11-14'), 'de noviembre falta solo la primera quincena');
  assert.equal(claves(e, 'luis'), 'b1,b2,b3,b4');
  const n = b.pedidos.length; await e.cubrir('2026-11-01', '2026-12-31'); assert.equal(b.pedidos.length, n, 'nada se pide dos veces');
  await e.cubrir('2026-08-15', '2026-10-05'); assert.deepEqual(b.pedidos.slice(n).filter(p => p.startsWith('ana')), ['ana 2026-08-01..2026-08-31', 'ana 2026-09-01..2026-09-31', 'ana 2026-10-01..2026-10-31']);
  await e.cubrir('', FIN); assert.equal(b.pedidos.at(-1), 'luis ..2026-11-14'); assert.equal(claves(e, 'ana'), 'a1,a2,a3,a4');
  const m = b.pedidos.length; await e.cubrir('2026-05-01', '2026-05-31'); assert.equal(b.pedidos.length, m, 'con todo el historial ya no pide meses');
});

test('un mes viejo de una sola persona no baja el de los demás, y luego se puede pedir el de todos', async () => {
  const { b, e } = nuevo(); e.personas(['ana', 'luis']); await e.cubrir(HOY); const n = b.pedidos.length;
  await e.cubrir('2026-09-01', '2026-09-30', ['ana']); assert.deepEqual(b.pedidos.slice(n), ['ana 2026-09-01..2026-09-31']); assert.equal(claves(e, 'ana'), 'a1,a3,a4');
  e.personas(['eva']); assert.ok(!b.pedidos.includes('eva 2026-09-01..2026-09-31'), 'nadie pidió septiembre de todos');
  await e.cubrir('2026-09-01', '2026-09-30'); assert.deepEqual(b.pedidos.filter(p => p.includes('2026-09-01')), ['ana', 'luis', 'eva'].map(u => u + ' 2026-09-01..2026-09-31'));
  const s = nuevo(); await s.e.cubrir('2026-12-01', '2026-12-31', ['luis']); assert.equal(claves(s.e, 'luis'), 'b1,b2,b4', 'sin esperar la lista de personas');
  assert.ok(s.b.pedidos.every(p => p.startsWith('luis'))); assert.deepEqual(s.e.todos(), {});
});

test('los tramos no dejan huecos ni se enciman, sea el día que sea', async () => {
  for (const hoy of ['2026-12-25', '2027-01-01', '2027-03-01', '2028-02-29', '2026-08-31']) {
    const { b, e } = nuevo({ x: {} }); e.abrir(hoy); e.personas(['x']); await e.cubrir(sumarDias(hoy, -400), FIN);
    const ts = b.pedidos.filter(p => p.includes('..')).slice(-20).map(p => p.slice(2).split('..')).sort(), vistos = ts.filter((t, i) => ts.findIndex(q => q[0] === t[0]) === i);
    for (let i = 1; i < vistos.length; i++) { const sig = sumarDias(vistos[i - 1][1].slice(0, 8) + String(Math.min(+vistos[i - 1][1].slice(8), new Date(+vistos[i - 1][1].slice(0, 4), +vistos[i - 1][1].slice(5, 7), 0).getDate())).padStart(2, '0'), 1); assert.equal(vistos[i][0], sig, `${hoy}: ${vistos[i - 1]} → ${vistos[i]}`); }
    assert.equal(vistos.at(-1)[1], '', 'el último queda abierto: entra lo que venga');
  }
});

test('lo que cambia llega solo, y lo aprobado deja de estar pendiente', async () => {
  const { b, e } = nuevo(); e.personas(['ana', 'luis']); await e.cubrir('2026-12-01', '2026-12-31');
  b.cambia('ana', 'a9', reg('2026-12-25')); assert.ok(e.de('ana').a9);
  b.cambia('ana', 'a1', null); assert.ok(!e.de('ana').a1);
  b.cambia('ana', 'a4', reg('2026-07-02', { estadoHE: 'aprobado' })); assert.ok(!e.de('ana').a4, 'era de julio y ya no está pendiente');
  b.cambia('luis', 'z', reg('2027-02-10', { tipoDia: 'permiso' })); assert.ok(e.de('luis').z, 'una ausencia de un mes que viene');
});

test('espera a saber quiénes son, y una persona nueva entra en lo que ya se escuchaba', async () => {
  const { b, e } = nuevo(); let listo = false; const p = e.cubrir('2026-12-01', '2026-12-31').then(() => { listo = true; });
  await new Promise(r => setTimeout(r, 10)); assert.equal(listo, false);
  e.personas(['ana']); await p; assert.equal(claves(e, 'ana'), 'a1,a2,a4');
  e.personas(['ana', 'luis']); assert.equal(claves(e, 'luis'), '', 'lo de luis viene en camino'); await e.cubrir(HOY);
  assert.deepEqual(b.pedidos.filter(x => x.startsWith('luis')).length, 4); assert.equal(claves(e, 'luis'), 'b1,b2,b4');
  assert.deepEqual(Object.keys(e.todos()), ['ana', 'luis']);
});

test('si la base corta una escucha, se vuelve a pedir; si sigue fallando, avisa', async () => {
  const { b, e } = nuevo(); e.personas(['ana', 'luis']); await e.cubrir(HOY);
  b.oyen.filter(o => o.uid === 'ana').forEach(o => o.mal(new Error('permission_denied')));
  assert.equal(claves(e, 'ana'), '', 'lo que ya no está al día no se usa');
  await e.cubrir(HOY); assert.equal(claves(e, 'ana'), 'a1,a4');
  let veces = 0; const malo = crearEspejo({ escuchar: (u, t, ok, mal) => { veces++; mal(new Error('permission_denied')); return () => {}; }, reintento: 1 });
  malo.abrir(HOY); malo.personas(['ana']); await assert.rejects(malo.cubrir(HOY), /permission_denied/); assert.ok(veces >= 2);
});

test('al salir se deja de escuchar y lo que estaba en camino no aparece en la sesión siguiente', async () => {
  const { b, e } = nuevo(); b.pausar(); e.personas(['ana']); let listo = false; e.cubrir(HOY).then(() => { listo = true; }, () => { listo = true; });
  await new Promise(r => setTimeout(r, 5)); e.cerrar(); b.entregar(); await new Promise(r => setTimeout(r, 10));
  assert.equal(listo, false); assert.ok(b.oyen.every(o => o.off)); await assert.rejects(e.cubrir(HOY));
  e.abrir(HOY); assert.deepEqual(e.todos(), {}); e.personas(['luis']); await e.cubrir(HOY); assert.deepEqual(Object.keys(e.todos()), ['luis']);
});

test('un reintento que quedó a medias no abre nada si mientras tanto entró otra persona', async () => {
  const oidos = []; let falla = true; const e = crearEspejo({ escuchar: (u, t, ok, mal) => { oidos.push(u); if (falla) mal(new Error('se cortó')); else ok({}); return () => {}; }, reintento: 15 });
  e.abrir(HOY); e.personas(['ana']); const viejo = e.cubrir(HOY); await new Promise(r => setTimeout(r, 5));
  falla = false; oidos.length = 0; e.abrir(HOY); e.personas(['luis']); await e.cubrir(HOY); await assert.rejects(viejo, /No hay sesión/);
  assert.deepEqual(oidos, ['luis'], 'de ana no se volvió a pedir nada');
});

test('sale en el mismo orden en que lo da la base', async () => {
  const { e } = nuevo({ x: { m: reg('2026-07-01', { estadoHE: 'pendiente' }), c: reg('2026-12-25'), z: reg('2026-12-24'), a: reg('2026-08-01', { tipoDia: 'vacaciones' }) }, b: {} }); e.personas(['x', 'b']); await e.cubrir(HOY);
  assert.equal(claves(e, 'x'), 'a,c,m,z'); assert.deepEqual(Object.keys(e.todos()), ['b', 'x']);
});
