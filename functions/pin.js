// ¿Qué tan fácil de adivinar es un PIN? Lo usan login, cambiarPin y la prueba de despliegue.
// Devuelve el motivo (para mostrarlo) o null si está bien. La app tiene la misma regla en js/pin.js
// (para avisar mientras se escribe); tests/pin.test.mjs revisa que las dos digan lo mismo.
const COMUNES = new Set(['2580', '0852', '1004', '2468', '1357', '1379', '6969', '1123', '5683', '1342', '0007', '9876', '147258', '159753', '112233', '102030']);
function pinDebil(pin) {
  const p = String(pin || '');
  if (!/^\d{4,8}$/.test(p)) return null;   // el largo lo revisa pinValido
  if (/^(\d)\1+$/.test(p)) return 'repite el mismo número';
  const d = [...p].map(Number), paso = d[1] - d[0];
  if ((paso === 1 || paso === -1) && d.every((x, i) => i === 0 || x - d[i - 1] === paso)) return 'son números seguidos';
  for (const n of [2, 3, 4]) if (p.length > n && p.length % n === 0 && p === p.slice(0, n).repeat(p.length / n)) return 'repite el mismo grupo de números';
  if (/^(\d)\1(\d)\2$/.test(p)) return 'son dos parejas de números';
  if (p.length === 4 && +p >= 1940 && +p <= 2035) return 'parece un año';
  if (COMUNES.has(p)) return 'es de los PIN más usados';
  return null;
}
module.exports = { pinDebil };
