// js/acceso.js — lo que este teléfono guarda para entrar: la sesión y el PIN del navegador
//
// INNOVA tiene varias apps en la misma dirección (alexgf004-maker.github.io): Registro de Planilla,
// STC-innova, NetTracker… Para el navegador son UN solo sitio, y eso mezclaba dos cosas:
//   - localStorage es compartido. Planilla y STC guardaban su sesión con el mismo nombre
//     ('innova_session'): entrar a una sacaba de la otra. Planilla usa 'planilla_session' y ya no toca
//     la de STC.
//   - Las contraseñas guardadas también. Con el mismo usuario en las dos apps el navegador guarda UN solo
//     PIN: al entrar a STC cambiaba el de Planilla, y al volver a Planilla rellenaba el de STC y salía
//     «incorrecto». Planilla se guarda con su propio nombre, «carlos.perez (Planilla)»: lo lleva un campo
//     oculto del formulario (autocomplete="username"); la persona sigue viendo y escribiendo carlos.perez.
// Regla: ninguna clave nueva de localStorage con un nombre que otra app pueda usar (empezar con 'planilla_').

export const SESION = 'planilla_session';
const COMPARTIDA = 'innova_session';            // la de STC; hasta dic 2026 también la de Planilla
const REVISADA = 'planilla_sesion_revisada';    // el rescate de abajo se intenta una sola vez por teléfono

const leer = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (_) { return null; } };
const poner = (k, v) => { try { localStorage.setItem(k, v); } catch (_) {} };
const quitar = k => { try { localStorage.removeItem(k); } catch (_) {} };
// La de Planilla lleva `id`; la de STC lleva `uid`
const esDePlanilla = s => !!(s && s.id && !s.uid);

export const guardarSesion = me => poner(SESION, JSON.stringify(me));
export function borrarSesion() {
  quitar(SESION);
  if (esDePlanilla(leer(COMPARTIDA))) quitar(COMPARTIDA);
}
/**
 * La sesión guardada de Planilla ({ id, … }) o null.
 * @param {string|null} uid  usuario que Firebase tiene dentro en este teléfono
 */
export function leerSesion(uid) {
  const mia = leer(SESION);
  if (mia && mia.id) return mia;
  const compartida = leer(COMPARTIDA);
  // La que dejó una versión anterior de Planilla: se pasa a su nombre nuevo
  if (esDePlanilla(compartida)) { guardarSesion(compartida); quitar(COMPARTIDA); return compartida; }
  // STC ya la había pisado, pero en Firebase la persona sigue dentro de Planilla: se recupera (una vez)
  let revisada = true;
  try { revisada = !!localStorage.getItem(REVISADA); } catch (_) {}
  poner(REVISADA, '1');
  return !revisada && uid && compartida && compartida.uid ? { id: uid } : null;
}

// ── El usuario, como lo guarda el navegador ───────
const MARCA = '(Planilla)';
export const conMarca = usuario => (usuario ? usuario + ' ' : '') + MARCA;
export const tieneMarca = v => /\(planilla\)\s*$/i.test(String(v || ''));
export const sinMarca = v => String(v || '').replace(/\s*\(planilla\)\s*$/i, '').trim();

// ¿El valor de este campo lo puso el navegador (y nadie lo ha tocado)?
export function loPusoElNavegador(campo) {
  for (const s of [':autofill', ':-webkit-autofill']) { try { if (campo.matches(s)) return true; } catch (_) {} }
  return false;
}

// Le dice al navegador cuál es el PIN de ahora (Chrome, Edge, Samsung…). Si ya tenía uno guardado con ese usuario lo
// cambia solo; si no, pregunta «¿Guardar?». En los demás no hace nada: ellos lo ofrecen al entrar con el PIN a mano.
export function recordarEnNavegador(usuario, pin) {
  try {
    if (!usuario || !pin || !window.PasswordCredential || !navigator.credentials?.store) return;
    navigator.credentials.store(new window.PasswordCredential({ id: conMarca(usuario), name: 'Registro de Planilla', password: pin })).catch(() => {});
  } catch (_) {}
}

/**
 * Une el campo que ve la persona con el que lee el navegador.
 * @param {HTMLInputElement} visible  usuario, como lo escribe la persona
 * @param {HTMLInputElement} oculto   el mismo usuario con la marca de Planilla (autocomplete="username")
 */
export function unirUsuario(visible, oculto) {
  if (!visible || !oculto) return () => {};
  const alOculto = () => { oculto.value = conMarca(sinMarca(visible.value).toLowerCase()); };
  visible.addEventListener('input', () => {
    // Algunos teléfonos rellenan el campo que se ve
    if (sinMarca(visible.value) !== visible.value.trim()) visible.value = sinMarca(visible.value);
    alOculto();
  });
  for (const t of ['input', 'change']) oculto.addEventListener(t, () => {
    const u = sinMarca(oculto.value);
    if (!u || u === visible.value) return;
    visible.value = u;
    visible.dispatchEvent(new Event('change', { bubbles: true }));   // los temas miran este campo
  });
  alOculto();
  return alOculto;   // para cuando la app cambia el usuario visible por código
}
