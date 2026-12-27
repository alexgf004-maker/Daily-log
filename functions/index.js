/**
 * functions/index.js
 * Servidor de Registro de Planilla (Cloud Functions de Firebase).
 *
 * Antes el login descargaba la lista de usuarios con sus PIN cifrados y los
 * revisaba en el teléfono, y la base no exigía haber iniciado sesión. Ahora:
 *   - login:          el servidor revisa usuario + PIN (con límite de intentos)
 *                     y entrega un token; la app entra con él a Firebase Auth.
 *   - cambiarPin:     el propio usuario cambia su PIN (revisa el actual); con { revisar } solo dice si el suyo es muy corto.
 *   - guardarUsuario: el admin crea o edita usuarios (y su PIN).
 *   - migrarPines:    el admin pasa todos los PIN a la rama protegida.
 *   - Avisos al celular (ver avisos.js): recordatorioMarcaje (entrada y salida, cada 5 min),
 *     avisarAprobacion (al revisar HE, viáticos o días especiales), avisarProgramacion
 *     (botón "Avisar al equipo" en Programar), probarAviso (botón en el perfil),
 *     avisoCierreMes (pendientes antes del cierre de mes) y probarAvisoCierre (botón del admin).
 *
 * Al cambiar un PIN se cierran las demás sesiones de esa persona: `sesiones/{uid}` = { desde, salvo } (segundos). Una sesión
 * vale si empezó en `desde` o después, o si es la que hizo el cambio (`salvo`). Lo exigen las reglas de la base y quienLlama.
 *
 * Los PIN viven en `pins/{uid}` = { hash, salt, actualizado, largo, anteriores } (sha256(salt + pin)). Las
 * reglas de la base deben negar `pins`, `pins_viejos` y `seguridad_intentos` a la app.
 * Los PIN viejos estaban en `users/{uid}/pin` como sha256('INNOVA_SALT_2025_' + pin)
 * o en texto (muy antiguos); se migran al primer login correcto.
 */

const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { onValueUpdated } = require('firebase-functions/v2/database');
const { setGlobalOptions } = require('firebase-functions/v2');
const admin = require('firebase-admin');
const crypto = require('crypto');

admin.initializeApp();
const avisos = require('./avisos');
const { nuevosHorarios } = require('./horario');
setGlobalOptions({ region: 'us-central1', maxInstances: 5 });

const rtdb = () => admin.database();

const MAX_FALLOS_USUARIO = 5;
const MAX_FALLOS_IP = 20;
const VENTANA_MS = 15 * 60 * 1000;
const BLOQUEO_MS = 15 * 60 * 1000;
const ROLES = ['admin', 'asistente', 'empleado'];
const SAL_VIEJA = 'INNOVA_SALT_2025_';

const sha256 = t => crypto.createHash('sha256').update(String(t), 'utf8').digest('hex');
const nuevaSal = () => crypto.randomBytes(16).toString('hex');
const normUsuario = u => String(u || '').trim().toLowerCase();
const pinValido = p => /^\d{4,8}$/.test(String(p || ''));
const { pinDebil, largoMinimo } = require('./pin');
const activo = u => u && (u.activo === true || u.activo === 'true');
// Claves de la base: sin . # $ [ ] / ni vacías
const claveSegura = t => sha256(t);

function iguales(a, b) {
  const x = Buffer.from(String(a || ''), 'utf8'), y = Buffer.from(String(b || ''), 'utf8');
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

// ── Límite de intentos ────────────────────────────
const errorBloqueo = hasta => new HttpsError('resource-exhausted', `Demasiados intentos. Espera ${Math.max(1, Math.ceil((hasta - Date.now()) / 60000))} min e intenta de nuevo.`);
async function revisarBloqueo(clave) {
  const v = (await rtdb().ref(`seguridad_intentos/${clave}`).once('value')).val();
  if (v && v.bloqueadoHasta && v.bloqueadoHasta > Date.now()) throw errorBloqueo(v.bloqueadoHasta);
}
const sumarFallo = (v, maximo) => {
  const ahora = Date.now();
  if (!v || !v.desde || ahora - v.desde > VENTANA_MS) v = { fallos: 0, desde: ahora };
  v.fallos = (v.fallos || 0) + 1;
  v.ultimo = ahora;
  if (v.fallos >= maximo) { v.bloqueadoHasta = ahora + BLOQUEO_MS; v.fallos = 0; v.desde = ahora; }
  return v;
};
// Devuelve un intento apartado que no era de alguien adivinando (un PIN que esa persona ya cambió). Cuenta neutra:
// si fue el que completó el límite, quita el bloqueo pero deja los demás fallos.
const devolverIntento = (clave, maximo) => rtdb().ref(`seguridad_intentos/${clave}`).transaction(v => {
  if (!v) return v;
  const { bloqueadoHasta, ...x } = v;
  return bloqueadoHasta > Date.now() ? { ...x, fallos: maximo - 1 } : { ...v, fallos: Math.max(0, (v.fallos || 0) - 1) };
}).catch(() => {});
const anotarFallo = (clave, maximo) => rtdb().ref(`seguridad_intentos/${clave}`).transaction(v => sumarFallo(v, maximo));
// Aparta un intento ANTES de revisar el PIN: "¿está bloqueado?" y "súmalo" en una sola operación. Antes se
// preguntaba, se revisaba el PIN y se anotaba el fallo al final: con cientos de solicitudes a la vez, todas
// preguntaban antes de que se anotara el primer fallo y el límite no frenaba nada. Si el PIN era el correcto,
// se borra con limpiarFallos. Devuelve cuántos intentos quedan (0 = con este se bloqueó).
async function apartarIntento(clave, maximo, vuelta = 0) {
  let hasta = 0, r;
  try {
    r = await rtdb().ref(`seguridad_intentos/${clave}`).transaction(v => {
      hasta = v && v.bloqueadoHasta > Date.now() ? v.bloqueadoHasta : 0;
      return hasta ? undefined : sumarFallo(v, maximo);   // undefined = no se toca nada
    });
  } catch (e) {
    // Otro ingreso correcto de la misma persona (doble toque) borró el contador a media operación: se repite
    if (vuelta < 3) return apartarIntento(clave, maximo, vuelta + 1);
    throw e;
  }
  if (!r.committed) throw errorBloqueo(hasta || Date.now() + BLOQUEO_MS);
  const v = r.snapshot.val() || {};
  return v.bloqueadoHasta > Date.now() ? 0 : Math.max(0, maximo - (v.fallos || 0));
}
const limpiarFallos = clave => rtdb().ref(`seguridad_intentos/${clave}`).remove().catch(() => {});

// ── PIN guardado ──────────────────────────────────
// Devuelve una función que revisa un PIN, y si el PIN venía del formato viejo
async function pinGuardado(uid, usuario) {
  const p = (await rtdb().ref(`pins/${uid}`).once('value')).val();
  const es = (x, pin) => iguales(sha256((x.salt || '') + pin), x.hash);
  if (p && p.hash) return {
    revisar: pin => es(p, pin), viejo: false,
    // ¿Es un PIN que ya cambió? → { hasta, por } (el navegador suele rellenar el viejo)
    anterior: pin => { const a = (p.anteriores || []).find(x => x && x.hash && es(x, pin)); return a ? { hasta: a.hasta || 0, por: a.por || '' } : null; },
  };
  const viejo = (usuario && usuario.pin) || (await rtdb().ref(`pins_viejos/${uid}`).once('value')).val();
  if (!viejo) return null;
  const s = String(viejo);
  return { revisar: pin => s.length === 64 ? iguales(sha256(SAL_VIEJA + pin), s) : iguales(String(pin), s), viejo: true, anterior: () => null };
}
// Guarda el PIN en la rama protegida y lo borra de la ficha del usuario. Los últimos 3 que tuvo quedan (cifrados
// igual) solo para poder decirle «ese es tu PIN anterior». por: 'persona' (lo cambió ella) u 'oficina'.
// Si de verdad cambió, se cierran las demás sesiones: menos `sigue` ({ sesion, telefono }), que es desde donde se cambió.
async function guardarPin(uid, pin, por, sigue = {}) {
  const salt = nuevaSal(), ahora = Date.now();
  const antes = (await rtdb().ref(`pins/${uid}`).once('value')).val();
  const igual = antes && antes.hash && iguales(sha256((antes.salt || '') + pin), antes.hash);   // le ponen el mismo: no es un cambio
  const anteriores = [...(antes && antes.hash && !igual ? [{ hash: antes.hash, salt: antes.salt || '', hasta: ahora, por }] : []), ...((antes && antes.anteriores) || [])].slice(0, 3);
  await rtdb().ref().update({
    [`pins/${uid}`]: { hash: sha256(salt + pin), salt, actualizado: ahora, largo: pin.length, ...(anteriores.length ? { anteriores } : {}) },
    [`users/${uid}/pin`]: null,
    [`pins_viejos/${uid}`]: null,
    // 5 s de margen: el reloj de este servidor y el del que da el acceso no son el mismo
    ...(por && !igual ? { [`sesiones/${uid}`]: { desde: Math.floor(ahora / 1000) - 5, ...(sigue.sesion ? { salvo: sigue.sesion } : {}) } } : {}),
  });
  if (por && !igual) await soltarAvisos(uid, sigue.telefono).catch(e => console.warn('avisos de las otras sesiones:', e.message));
}
// Los teléfonos cuya sesión se cerró dejan de recibir los avisos de esa persona (al entrar otra vez se anotan solos)
async function soltarAvisos(uid, menos) {
  const toks = (await rtdb().ref(`avisos_tokens/${uid}`).once('value')).val() || {}, quitar = {};
  for (const id of Object.keys(toks)) if (id !== menos) quitar[id] = null;
  if (Object.keys(quitar).length) await rtdb().ref(`avisos_tokens/${uid}`).update(quitar);
}

// Lo que se le pide a un PIN según el puesto (de 6 a 8 números en la oficina, de 4 a 8 los técnicos, y que no sea de los fáciles)
function exigirPin(pin, rol, cual = 'El PIN') {
  const min = largoMinimo(rol);
  if (!pinValido(pin) || pin.length < min) throw new HttpsError('invalid-argument', `${cual} debe tener de ${min} a 8 números.`);
  const debil = pinDebil(pin, min);
  if (debil) throw new HttpsError('invalid-argument', `Ese PIN es muy fácil de adivinar (${debil}). Elige otro.`);
}
// ¿El PIN de esta persona tiene menos números de los que pide su puesto? El largo se anota al guardarlo; a los de antes de
// esta regla se les busca una sola vez (0.1 s) y queda anotado: así no se le pide cambiarlo a quien ya tenía uno de 6.
async function pinCorto(yo) {
  const min = largoMinimo(yo.role);
  if (min <= 4) return false;
  const p = (await rtdb().ref(`pins/${yo.uid}`).once('value')).val();
  if (!p || !p.hash) return false;   // sin cifra que comparar: se le pide al entrar
  let largo = p.largo;
  if (!largo) {
    largo = min;   // «el mínimo o más»
    for (let n = 4; n < min && largo === min; n++) for (let i = 0; i < 10 ** n; i++) {
      if (sha256((p.salt || '') + String(i).padStart(n, '0')) === p.hash) { largo = n; break; }
    }
    // Si mientras tanto lo cambió en otro teléfono, no se toca
    await rtdb().ref(`pins/${yo.uid}`).transaction(v => (v && v.hash !== p.hash ? undefined : v && { ...v, largo }));
  }
  return largo < min;
}

// Si hubiera dos fichas con el mismo usuario (p. ej. por un doble toque al crearlo), gana la activa
async function usuarioPorNombre(username) {
  const snap = await rtdb().ref('users').orderByChild('username').equalTo(username).once('value');
  let res = null;
  snap.forEach(c => {
    const u = { uid: c.key, ...c.val() };
    if (!res || (!activo(res) && activo(u))) res = u;
  });
  return res;
}

// Aparta un nombre de usuario mientras se guarda, para que dos solicitudes al mismo tiempo no creen
// dos fichas (las dos verían que no existe). Devuelve la función para soltarlo, o null si ya está apartado.
const APARTADO_MS = 60 * 1000;
async function apartarUsuario(username) {
  const ref = rtdb().ref(`creando_usuario/${claveSegura(username)}`);
  const ahora = Date.now();
  const r = await ref.transaction(v => (v && v.en > ahora - APARTADO_MS ? undefined : { en: ahora }));
  if (!r.committed) return null;
  return () => ref.remove().catch(() => {});
}

async function quienLlama(req) {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Inicia sesión de nuevo.');
  const [ficha, cierre] = await Promise.all([rtdb().ref(`users/${req.auth.uid}`).once('value'), rtdb().ref(`sesiones/${req.auth.uid}`).once('value')]);
  const u = ficha.val();
  if (!activo(u)) throw new HttpsError('permission-denied', 'Usuario sin acceso.');
  const inicio = Number(req.auth.token.auth_time) || 0, c = cierre.val();
  if (c && c.desde && inicio < c.desde && inicio !== c.salvo) throw new HttpsError('unauthenticated', 'Tu PIN cambió. Entra otra vez con el nuevo.');
  return { ...u, uid: req.auth.uid, sesion: inicio };
}

// ── login ─────────────────────────────────────────
exports.login = onCall(async req => {
  // La app llama con { despertar: true } al abrir el login: así el servidor ya está
  // listo cuando la persona termina de escribir el PIN (no revisa nada ni cuenta intentos)
  if (req.data?.despertar === true) return { ok: true };
  const username = normUsuario(req.data?.username);
  let pin = String(req.data?.pin || ''), nuevoPin = req.data?.nuevoPin != null ? String(req.data.nuevoPin) : null;
  if (!username || !pin) throw new HttpsError('invalid-argument', 'Escribe tu usuario y tu PIN.');

  const ip = String(req.rawRequest?.ip || req.rawRequest?.headers?.['x-forwarded-for'] || 'sin-ip').split(',')[0].trim();
  const claveU = 'u_' + claveSegura(username), claveIp = 'ip_' + claveSegura(ip);
  // Todo lo que no depende de otra cosa se lee al mismo tiempo
  const [, u, mantSnap] = await Promise.all([
    revisarBloqueo(claveIp),
    username.length <= 100 ? usuarioPorNombre(username) : null,
    rtdb().ref('config/mantenimiento').once('value'),
  ]);
  // El PIN se revisa hasta que el intento ya quedó apartado (también si el usuario no existe)
  const [guardado, quedan] = await Promise.all([u ? pinGuardado(u.uid, u) : null, apartarIntento(claveU, MAX_FALLOS_USUARIO)]);

  // Además del mensaje va por qué no entró: { quedan } o { anterior: { hasta, por } } (la app lo explica)
  const incorrecto = async anterior => {
    if (anterior) await devolverIntento(claveU, MAX_FALLOS_USUARIO);   // no es alguien adivinando: no lo acerca al bloqueo
    else await anotarFallo(claveIp, MAX_FALLOS_IP);                    // el del usuario ya quedó anotado al apartarlo
    throw new HttpsError('permission-denied', 'Usuario o PIN incorrecto', anterior ? { anterior } : { quedan });
  };

  if (!u || !guardado) return incorrecto();
  if (!guardado.revisar(pin)) {
    const anterior = guardado.anterior(pin);
    // Se cortó la señal justo al guardar el PIN nuevo y la app lo vuelve a mandar: si ya estaba guardado, entra.
    // Solo si `pin` era el de antes (si no, cada solicitud probaría dos PIN con un intento), y si el nuevo no es,
    // cuenta como cualquier fallo: con un PIN viejo conocido se podría adivinar el de ahora sin límite.
    if (!anterior || nuevoPin === null || !pinValido(nuevoPin)) return incorrecto(anterior);
    if (!guardado.revisar(nuevoPin)) return incorrecto(null);
    pin = nuevoPin; nuevoPin = null;
  }
  await limpiarFallos(claveU);   // el PIN era el correcto: el intento apartado no cuenta

  if (!activo(u)) throw new HttpsError('permission-denied', 'Usuario inactivo. Pide a David que lo revise.');
  if (!ROLES.includes(u.role)) throw new HttpsError('permission-denied', 'Usuario sin rol asignado.');
  if (mantSnap.val() === true && u.role !== 'admin') throw new HttpsError('failed-precondition', 'App en mantenimiento. Por ahora solo puede entrar el administrador.');

  // PIN demasiado fácil (1234, 1111, 1990…) o, en la oficina, de menos de 6 números: no entra hasta elegir uno nuevo.
  // La app vuelve a llamar con { username, pin, nuevoPin }; el PIN actual se revisa igual que siempre (mismos límites).
  const minimo = largoMinimo(u.role), motivo = pinDebil(pin, minimo) || (pin.length < minimo ? `tiene menos de ${minimo} números` : null);
  if (motivo && nuevoPin === null) return { cambiarPin: true, motivo, minimo };
  if (nuevoPin !== null) {
    if (nuevoPin === pin) throw new HttpsError('invalid-argument', 'El PIN nuevo debe ser diferente al actual.');
    exigirPin(nuevoPin, u.role, 'El PIN nuevo');
  }

  try {
    const [token] = await Promise.all([
      admin.auth().createCustomToken(u.uid, { role: u.role }),
      nuevoPin !== null ? guardarPin(u.uid, nuevoPin, 'persona') : guardado.viejo ? guardarPin(u.uid, pin) : null,
    ]);
    return { token };
  } catch (e) {
    console.error('No se pudo crear el token de acceso:', e.code || '', e.message);
    throw new HttpsError('internal', 'No se pudo iniciar sesión, intenta de nuevo en un momento.');
  }
});

// ── cambiarPin (el propio usuario) ────────────────
exports.cambiarPin = onCall(async req => {
  const yo = await quienLlama(req);
  // La app pregunta, con la sesión ya abierta, si el PIN es más corto de lo que pide su puesto (no cambia nada)
  if (req.data?.revisar === true) return { corto: await pinCorto(yo), minimo: largoMinimo(yo.role) };
  const actual = String(req.data?.actual || ''), nuevo = String(req.data?.nuevo || '');
  if (nuevo === actual) throw new HttpsError('invalid-argument', 'El PIN nuevo debe ser diferente al actual.');
  exigirPin(nuevo, yo.role, 'El PIN nuevo');
  const clave = 'c_' + claveSegura(yo.uid);
  await apartarIntento(clave, MAX_FALLOS_USUARIO);
  const guardado = await pinGuardado(yo.uid, yo);
  if (!guardado || !guardado.revisar(actual)) {
    // Mismo caso del login: el cambio ya se había guardado y la respuesta se perdió
    if (guardado && guardado.anterior(actual) && guardado.revisar(nuevo)) { await limpiarFallos(clave); return { ok: true }; }
    throw new HttpsError('permission-denied', 'El PIN actual es incorrecto.');
  }
  await limpiarFallos(clave);
  await guardarPin(yo.uid, nuevo, 'persona', { sesion: yo.sesion, telefono: String(req.data?.telefono || '') });
  return { ok: true };
});

// ── guardarUsuario (solo admin): crear o editar, con PIN opcional al editar ──
exports.guardarUsuario = onCall(async req => {
  const yo = await quienLlama(req);
  if (yo.role !== 'admin') throw new HttpsError('permission-denied', 'Solo el admin gestiona usuarios.');
  const d = req.data || {};
  const uid = d.uid ? String(d.uid) : null;
  const username = normUsuario(d.username);
  const texto = t => String(t || '').replace(/[<>]/g, '').trim().slice(0, 120);   // sin < >: igual que las reglas de la base
  const nombre = texto(d.nombre);
  const role = String(d.role || '');
  const pin = String(d.pin || '');
  if (!nombre || !username) throw new HttpsError('invalid-argument', 'Completa nombre y usuario.');
  if (username.length < 2 || username.length > 40 || /\s/.test(username)) throw new HttpsError('invalid-argument', 'El usuario debe tener de 2 a 40 letras, sin espacios.');
  if (!ROLES.includes(role)) throw new HttpsError('invalid-argument', 'Rol no válido.');
  if (uid === yo.uid && role !== 'admin') throw new HttpsError('failed-precondition', 'No puedes quitarte a ti el rol de administrador.');
  // A un técnico se le puede poner uno fácil para empezar (lo cambia al entrar); a alguien de la oficina, no
  if (!uid || pin) {
    if (role !== 'empleado') exigirPin(pin, role);
    else if (!pinValido(pin)) throw new HttpsError('invalid-argument', 'El PIN debe tener de 4 a 8 números.');
  }
  const soltar = await apartarUsuario(username);
  if (!soltar) throw new HttpsError('already-exists', 'Ese usuario ya existe.');
  try {
    const otro = await usuarioPorNombre(username);
    if (otro && otro.uid !== uid) throw new HttpsError('already-exists', 'Ese usuario ya existe.');

    const datos = {
      nombre, nombreCorto: texto(d.nombreCorto), cargo: texto(d.cargo),
      username, role,
      empleadosAsig: role === 'asistente' && Array.isArray(d.empleadosAsig) ? d.empleadosAsig.map(String) : [],
      sede: role === 'empleado' ? String(d.sede || '') : '',
    };
    let id = uid;
    const ficha = uid ? (await rtdb().ref(`users/${uid}`).once('value')).val() : null;
    if (uid && !ficha) throw new HttpsError('not-found', 'No existe ese usuario.');
    // Horario propio (solo si el admin lo tocó): ver functions/horario.js
    if (d.horario && role === 'empleado') {
      try { datos.horarios = nuevosHorarios(ficha && ficha.horarios, d.horario, avisos.ahoraSV().fecha); }
      catch (e) { throw new HttpsError('invalid-argument', e.message); }
    }
    if (uid) {
      await rtdb().ref(`users/${uid}`).update(datos);
    } else {
      const ref = rtdb().ref('users').push();
      id = ref.key;
      await ref.set({ ...datos, activo: true, creadoEn: Date.now() });   // desde cuándo está: no se le anotan asuetos anteriores
    }
    // Con un PIN nuevo puesto por el admin, la persona entra ya (sin esperar los 15 min si se había bloqueado)
    if (pin) { await guardarPin(id, pin, 'oficina', id === yo.uid ? { sesion: yo.sesion, telefono: String(d.telefono || '') } : {}); await limpiarFallos('u_' + claveSegura(username)); }
    return { uid: id };
  } finally { await soltar(); }
});

// ── migrarPines (admin): saca todos los PIN de las fichas de usuario ──
exports.migrarPines = onCall(async req => {
  const yo = await quienLlama(req);
  if (yo.role !== 'admin') throw new HttpsError('permission-denied', 'Solo el admin.');
  const users = (await rtdb().ref('users').once('value')).val() || {};
  const pins = (await rtdb().ref('pins').once('value')).val() || {};
  const upd = {};
  let movidos = 0;
  for (const [uid, u] of Object.entries(users)) {
    if (!u || !u.pin) continue;
    // Solo se puede mover tal cual el formato viejo: se guarda marcado como "viejo"
    // y el login lo convierte al formato nuevo la primera vez que esa persona entra.
    if (!pins[uid]) upd[`pins_viejos/${uid}`] = String(u.pin);
    upd[`users/${uid}/pin`] = null;
    movidos++;
  }
  if (movidos) await rtdb().ref().update(upd);
  return { movidos };
});

// ── Avisos al celular ─────────────────────────────
// Recordatorios de marcar entrada y salida (5 min antes y 5 min después de la hora oficial):
// lunes a sábado, cada 5 min de 4 a.m. a 10 p.m. (hay quien tiene otro horario; si a nadie le toca, no hace nada)
exports.recordatorioMarcaje = onSchedule({ schedule: '*/5 4-21 * * 1-6', timeZone: 'America/El_Salvador' }, async () => {
  const r = await avisos.revisarMarcajes();
  if (r.revisados) console.log('Recordatorio de marcaje', r);
});

// Antes del cierre de mes (3 días antes del último y el último, 08:00): pendientes a la admin
exports.avisoCierreMes = onSchedule({ schedule: '0 8 * * *', timeZone: 'America/El_Salvador' }, async () => {
  const r = await avisos.avisarCierreMes(avisos.ahoraSV().fecha);
  if (r.toca) console.log('Aviso de cierre de mes', r);
});

// Al revisar un registro (HE, viático o día especial), avisar a su dueño
exports.avisarAprobacion = onValueUpdated('/registros/{uid}/{key}', async ev => {
  const lista = avisos.avisosDeRevision(ev.data.before.val(), ev.data.after.val());
  for (const a of lista) await avisos.enviarA(ev.params.uid, a);
});

// Botón "Avisar al equipo" en Programar (admin o asistente)
exports.avisarProgramacion = onCall(async req => {
  const yo = await quienLlama(req);
  if (yo.role !== 'admin' && yo.role !== 'asistente') throw new HttpsError('permission-denied', 'Solo la oficina puede avisar la programación.');
  const fecha = String(req.data?.fecha || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) throw new HttpsError('invalid-argument', 'Fecha no válida.');
  return avisos.avisarProgramacion(fecha);
});

// Botón "Probar aviso" del perfil: manda un aviso de prueba a mis teléfonos
exports.probarAviso = onCall(async req => {
  const yo = await quienLlama(req);
  const telefonos = await avisos.enviarA(yo.uid, {
    titulo: 'Avisos activados',
    cuerpo: `Hola ${yo.nombreCorto || (yo.nombre || '').split(' ')[0] || ''}, así te van a llegar los avisos de la planilla.`,
    tag: 'prueba',
  });
  return { telefonos };
});

// Botón "Probar aviso de cierre" del perfil del admin: el mismo aviso, ahora y solo a mis teléfonos
exports.probarAvisoCierre = onCall(async req => {
  const yo = await quienLlama(req);
  if (yo.role !== 'admin') throw new HttpsError('permission-denied', 'Solo el admin.');
  const r = await avisos.avisarCierreMes(avisos.ahoraSV().fecha, { forzar: true, soloA: yo.uid });
  if (!r.enviado) return { enviado: false, mensaje: 'No hay pendientes' };
  return { enviado: true, he: r.he, sol: r.sol, telefonos: r.telefonos };
});
