// Prueba después de publicar (la corre GitHub Actions, no se sube a Firebase):
// crea un usuario temporal, entra con el login del servidor y lo borra.
const admin = require('firebase-admin');
const crypto = require('crypto');
const PROYECTO = 'daily-e4f86';
admin.initializeApp({ projectId: PROYECTO, databaseURL: `https://${PROYECTO}-default-rtdb.firebaseio.com` });
const db = admin.database();
const sha = t => crypto.createHash('sha256').update(t).digest('hex');
const { pinDebil } = require('./pin');
const URL = `https://us-central1-${PROYECTO}.cloudfunctions.net/login`;
const API_KEY = 'AIzaSyCOSdaBxZzAJTio8JDbamR8AP0SDFW1SZE'; // la misma que usa la app (es pública)
const llamar = data => fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) }).then(r => r.json());

(async () => {
  const uid = 'prueba-despliegue-uid', username = 'prueba-despliegue-github';
  // un PIN al azar que no sea de los fáciles (esos piden cambiarlo antes de dar el token)
  let pin; do { pin = String(1000 + crypto.randomInt(9000)); } while (pinDebil(pin));
  const salt = crypto.randomBytes(8).toString('hex');
  let fallo = false;
  try {
    const malo = await llamar({ username: 'usuario-que-no-existe-xyz', pin: '0000' });
    if (malo?.error?.status !== 'PERMISSION_DENIED') throw new Error('El login no rechazó un usuario inventado: ' + JSON.stringify(malo));
    console.log('Rechaza un usuario inventado: bien.');
    await db.ref().update({
      [`users/${uid}`]: { nombre: 'Prueba automatica (se borra sola)', username, role: 'empleado', activo: true },
      [`pins/${uid}`]: { hash: sha(salt + pin), salt },
    });
    // Los permisos recién dados pueden tardar unos minutos en aplicarse: se reintenta
    let r;
    for (let i = 0; i < 6; i++) {
      r = await llamar({ username, pin });
      if (r?.result?.token || r?.error?.status !== 'INTERNAL') break;
      console.log('Aún sin token (los permisos pueden tardar), reintento en 30 s…');
      await new Promise(res => setTimeout(res, 30000));
    }
    // Con la app en mantenimiento el servidor revisa el PIN y luego frena al empleado: también vale
    if (!r?.result?.token && r?.error?.status !== 'FAILED_PRECONDITION') throw new Error('El login correcto no entregó el token: ' + JSON.stringify(r));
    console.log('Login correcto: el servidor entregó el token de acceso.');
    // PIN fácil: sin token hasta elegir uno nuevo; con el nuevo, entra y queda guardado
    if (r?.result?.token) {
      await db.ref(`pins/${uid}`).set({ hash: sha(salt + '1234'), salt });
      const pide = await llamar({ username, pin: '1234' });
      if (!pide?.result?.cambiarPin || pide?.result?.token) throw new Error('Con PIN 1234 debió pedir cambiarlo: ' + JSON.stringify(pide));
      const rechaza = await llamar({ username, pin: '1234', nuevoPin: '1111' });
      if (rechaza?.error?.status !== 'INVALID_ARGUMENT') throw new Error('Debió rechazar 1111 como PIN nuevo: ' + JSON.stringify(rechaza));
      const cambia = await llamar({ username, pin: '1234', nuevoPin: pin });
      if (!cambia?.result?.token) throw new Error('Con un PIN nuevo válido debió entrar: ' + JSON.stringify(cambia));
      const despues = await llamar({ username, pin });
      if (!despues?.result?.token) throw new Error('El PIN nuevo no quedó guardado: ' + JSON.stringify(despues));
      console.log('PIN fácil: pide cambiarlo, rechaza otro fácil y entra con el nuevo: bien.');
      // En la oficina son 6 números: con uno de 4 (el correcto) no da acceso y no acepta uno de 5. Nunca llega a entrar así.
      await db.ref(`users/${uid}/role`).set('asistente');
      const corto = await llamar({ username, pin }), cinco = await llamar({ username, pin, nuevoPin: '48261' });
      await db.ref(`users/${uid}/role`).set('empleado');
      if (!corto?.result?.cambiarPin || corto.result.minimo !== 6 || corto.result.token) throw new Error('En la oficina debió pedir un PIN de 6: ' + JSON.stringify(corto));
      if (cinco?.error?.status !== 'INVALID_ARGUMENT') throw new Error('En la oficina debió rechazar uno de 5: ' + JSON.stringify(cinco));
      console.log('Oficina: con un PIN de 4 pide uno de 6 y rechaza uno de 5: bien.');
    }
    // Canjear el token como lo hace la app (sin esto nadie podría entrar): prueba que Auth está activo
    if (r?.result?.token) {
      const canje = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${API_KEY}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Referer: 'https://alexgf004-maker.github.io/Daily-log/' },
        body: JSON.stringify({ token: r.result.token, returnSecureToken: true }),
      }).then(x => x.json());
      if (!canje.idToken) throw new Error('La app no podría entrar con el token (¿Authentication activo en Firebase?): ' + JSON.stringify(canje.error || canje));
      console.log('La app puede entrar con el token: bien.');
    }
  } catch (e) {
    fallo = true;
    console.error('::error::' + e.message);
  } finally {
    await db.ref().update({ [`users/${uid}`]: null, [`pins/${uid}`]: null, [`sesiones/${uid}`]: null, [`seguridad_intentos/u_${sha('usuario-que-no-existe-xyz')}`]: null }).catch(() => {});
    await admin.auth().deleteUser(uid).catch(() => {});
    process.exit(fallo ? 1 : 0);
  }
})();
