// js/verificacion.js — la verificación de Google (App Check) sin dejar la app esperando para siempre
//
// La base solo contesta cuando Google confirma que quien pregunta es la app de verdad (App Check con reCAPTCHA).
// Para eso, al abrir se bajan dos archivos de Google. Si uno fallaba, Firebase no lo volvía a pedir ni avisaba:
// con mala señal bastaba UNA falla para quedarse en la pantalla del logo, o tocar «Ingresar» y que no pasara
// nada, hasta cerrar y volver a abrir la app.

const ESPERAS = [800, 1500, 3000, 6000, 12000];   // después, cada 20 s
const deGoogle = s => /\/recaptcha\//.test(s || '');

/**
 * Un archivo de reCAPTCHA que no bajó se vuelve a pedir hasta que baje (y en cuanto regresa el internet).
 * Hay que llamarla ANTES de initializeAppCheck.
 */
export function reintentarVerificacion(w = window) {
  let fallas = 0;
  const pendientes = new Set();
  w.addEventListener('error', e => {
    const viejo = e.target;
    if (!viejo || viejo.tagName !== 'SCRIPT' || !deGoogle(viejo.src)) return;
    let reloj = 0;
    const otra = () => {
      w.clearTimeout(reloj); pendientes.delete(otra);
      const s = w.document.createElement('script');
      // El mismo archivo y lo que Firebase espera hacer cuando baje (onload)
      for (const a of ['type', 'charset', 'crossOrigin', 'integrity', 'nonce']) if (viejo[a]) s[a] = viejo[a];
      s.async = true; s.onload = viejo.onload; s.src = viejo.src;
      viejo.remove();
      w.document.head.appendChild(s);
    };
    pendientes.add(otra);
    reloj = w.setTimeout(otra, ESPERAS[fallas] || 20000);
    fallas++;
  }, true);   // las fallas de descarga no «suben»: solo se ven en la captura
  w.addEventListener('online', () => { fallas = 0; for (const f of [...pendientes]) f(); });
}

/** La respuesta de `pr`, o `si` cuando tarda más de `ms`. */
export function conLimite(pr, ms, si) {
  let t; return Promise.race([pr, new Promise(r => { t = setTimeout(() => r(si), ms); })]).finally(() => clearTimeout(t));
}

/** Si Google no contesta al pedir la clave, se le vuelve a preguntar (vale la primera respuesta). */
export function insistir(proveedor, cada = 20000, w = window) {
  const pedir = proveedor.getToken.bind(proveedor);
  proveedor.getToken = () => new Promise((si, no) => {
    let t = 0;
    const preguntar = () => pedir().then(x => { clearInterval(t); si(x); }, e => { clearInterval(t); no(e); });
    // Si el archivo de Google todavía no baja no hay a quién preguntarle: de eso se encarga reintentarVerificacion
    t = setInterval(() => { if (w.grecaptcha && w.grecaptcha.execute) preguntar(); }, cada);
    preguntar();
  });
  return proveedor;
}
