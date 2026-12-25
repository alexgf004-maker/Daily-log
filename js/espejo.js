// ── Lo que la oficina tiene a la mano: registros y marcas de todos, siempre al día ──
// Antes se bajaba el historial COMPLETO de todos al entrar: pasaba de 1 MB y crecía cada mes, y con poca señal el
// Dashboard tardaba 10 segundos en decir algo. Ahora se escucha por fechas, una escucha por persona y por tramo:
//   «cerca»    los últimos días y lo que venga → es lo que enseña el Dashboard, y llega primero
//   «lejos»    hasta 40 días atrás → el mes actual, los viáticos recientes y los días que la app anota sola
//   «AAAA-MM»  un mes más viejo → solo si alguien lo abre (y si es de una sola persona, solo el de ella)
//   «todo»     todo lo anterior → solo para la auditoría
//   siempre    lo que hace falta sin importar la fecha (pendientes de aprobar, vacaciones)
// Firebase manda cada tramo una vez y después solo lo que cambia, incluido lo propio al instante. No guarda nada en el
// teléfono. No depende de Firebase: recibe `escuchar` (así se puede probar en tests/espejo.test.mjs).

export const FIN = '9999-12-31';
export const sumarDias = (f, n) => {
  const d = new Date(f + 'T12:00:00'); d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const mesSiguiente = m => { const [y, n] = m.split('-').map(Number); return n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, '0')}`; };
// Mismo orden en que los entrega la base: así las listas que no se ordenan salen igual que siempre
const enOrden = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));

/**
 * escuchar(uid, tramo, alLlegar, alFallar) → función para dejar de escuchar. El tramo es {desde, hasta} (cualquiera de los
 * dos puede faltar) o uno de `siempre`, tal como se dio. alLlegar recibe {clave: dato} cada vez que algo cambia.
 */
export function crearEspejo({ escuchar, siempre = [], cerca = 6, lejos = 40, reintento = 1000 }) {
  let abierto = false, vuelta = 0, inicio = '', borde = '', uids = new Set(), hayPersonas, avisarPersonas;
  const tramos = new Map(), armado = new Map();   // armado: lo de cada persona ya junto, hasta que algo suyo cambia

  function oir(tr, uid) {
    if (tr.partes.has(uid)) return tr.partes.get(uid);
    const p = { datos: null, vivo: true, off: null }; tr.partes.set(uid, p);
    p.llego = new Promise((si, no) => {
      // Si la base la corta (p. ej. al reconectar con la sesión vencida) se olvida y se vuelve a pedir la próxima vez
      const falla = e => { if (!p.vivo) return; p.vivo = false; if (tr.partes.get(uid) === p) tr.partes.delete(uid); armado.delete(uid); no(e); };
      try { p.off = escuchar(uid, tr.t, v => { if (p.vivo) { p.datos = v || {}; armado.delete(uid); si(); } }, falla); } catch (e) { falla(e); }
    });
    p.llego.catch(() => {});
    return p;
  }
  function tramo(n, t, deTodos) {
    if (!tramos.has(n)) tramos.set(n, { t, partes: new Map(), deTodos: false });
    const tr = tramos.get(n);
    if (deTodos && !tr.deTodos) { tr.deTodos = true; uids.forEach(u => oir(tr, u)); }
    return tr;
  }
  const limites = n => {
    const tope = sumarDias(borde, -1);
    return n === 'cerca' ? { desde: inicio } : n === 'lejos' ? { desde: borde, hasta: sumarDias(inicio, -1) }
      : n === 'todo' ? { hasta: tope } : { desde: n + '-01', hasta: n + '-31' < tope ? n + '-31' : tope };
  };
  // Tramos que hacen falta para esas fechas. Sin `desde`, todo lo anterior también
  function nombres(desde, hasta) {
    const ns = [];
    if (hasta >= inicio) ns.push('cerca');
    if (desde < inicio && hasta >= borde) ns.push('lejos');
    if (desde < borde) {
      const fin = (hasta < borde ? hasta : sumarDias(borde, -1)).slice(0, 7);
      if (!desde || tramos.get('todo')?.deTodos) ns.push('todo');
      else for (let m = desde.slice(0, 7); m <= fin; m = mesSiguiente(m)) ns.push(m);
    }
    return ns;
  }

  const api = {
    get activo() { return abierto; },
    /** Empieza a escuchar. Falta decirle de quiénes: personas(lista). */
    abrir(hoy) {
      api.cerrar(); abierto = true; inicio = sumarDias(hoy, -cerca); borde = sumarDias(hoy, -lejos);
      uids = new Set(); hayPersonas = new Promise(r => { avisarPersonas = r; });
      siempre.forEach((t, i) => tramo('siempre' + i, t, true)); tramo('cerca', limites('cerca'), true);
    },
    /** Las personas que hay. Se puede llamar otra vez: solo cuentan las nuevas. */
    personas(lista) {
      if (!abierto) return;
      lista.forEach(u => { if (!uids.has(u)) { uids.add(u); tramos.forEach(tr => { if (tr.deTodos) oir(tr, u); }); } });
      avisarPersonas();
    },
    /** Espera a tener esas fechas (AAAA-MM-DD) de todos, o solo de `quienes`. Con '' en `desde`, el historial completo. */
    async cubrir(desde, hasta = desde, quienes = null) {
      const mia = vuelta, sigue = () => { if (!abierto || mia !== vuelta) throw new Error('No hay sesión de oficina'); };
      sigue(); if (!quienes) { await hayPersonas; sigue(); }
      const trs = [...siempre.map((t, i) => tramo('siempre' + i, t, !quienes)), ...nombres(desde, hasta).map(n => tramo(n, limites(n), !quienes))];
      const llegaron = () => Promise.all(trs.flatMap(tr => [...(quienes || uids)].map(u => oir(tr, u).llego)));
      try { await llegaron(); }
      catch (e) { await new Promise(r => setTimeout(r, reintento)); sigue(); await llegaron(); }
    },
    /** Lo que hay de una persona: {clave: dato}. Puede traer más fechas de las pedidas: quien lo usa filtra (y no lo cambia). */
    de(uid) {
      if (!armado.has(uid)) {
        const out = {};
        tramos.forEach(tr => { const p = tr.partes.get(uid); if (p?.datos) Object.assign(out, p.datos); });
        armado.set(uid, enOrden(out));
      }
      return armado.get(uid);
    },
    todos() { return Object.fromEntries([...uids].sort().map(u => [u, api.de(u)])); },
    /** Al cerrar sesión. Lo que se estaba esperando ya no llega (y no abre nada en la sesión de quien entre después). */
    cerrar() {
      abierto = false; vuelta++;
      tramos.forEach(tr => tr.partes.forEach(p => { p.vivo = false; try { p.off?.(); } catch (_) {} }));
      tramos.clear(); armado.clear();
    },
  };
  return api;
}
