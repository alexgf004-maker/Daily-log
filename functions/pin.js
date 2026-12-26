// ¿Qué tan fácil de adivinar es un PIN? Lo usan login, cambiarPin, guardarUsuario y la prueba de despliegue.
// Devuelve el motivo (para mostrarlo) o null si está bien. La app tiene la misma regla en js/pin.js
// (para avisar mientras se escribe); tests/pin.test.mjs revisa que las dos digan lo mismo.
const COMUNES = new Set(['2580', '0852', '1004', '2468', '1357', '1379', '6969', '1123', '5683', '1342', '0007', '9876', '147258', '159753', '102030',
  '789456', '456123', '123654', '321654', '123321', '147852', '258369', '369258', '741852', '852963', '963852', '159357', '357159', '951753', '753951',
  '147369', '100200', '246810', '135790', '314159', '101112', '123789', '111222', '12344321', '14725836']);
const FECHA = /^(0[1-9]|[12]\d|3[01])(0[1-9]|1[0-2])(\d\d|(19|20)\d\d)$/;   // 150890, 15081990
// Cuántos números lleva como mínimo, según el puesto: desde la oficina se ve la información de todos, por eso el suyo es más largo
function largoMinimo(rol) { return rol === 'admin' || rol === 'asistente' ? 6 : 4; }
function pinDebil(pin, minimo = 4) {
  const p = String(pin || '');
  if (!/^\d{4,8}$/.test(p)) return null;   // el largo lo revisa pinValido
  if (/^(\d)\1+$/.test(p)) return 'repite el mismo número';
  const d = [...p].map(Number), paso = d[1] - d[0];
  if ((paso === 1 || paso === -1) && d.every((x, i) => i === 0 || x - d[i - 1] === paso)) return 'son números seguidos';
  for (const n of [2, 3, 4]) if (p.length > n && p.length % n === 0 && p === p.slice(0, n).repeat(p.length / n)) return 'repite el mismo grupo de números';
  if (/^(?:(\d)\1)+$/.test(p)) return p.length === 4 ? 'son dos parejas de números' : 'son parejas de números';
  if (p.length >= 6 && d.some(x => d.filter(y => y === x).length >= p.length - 1)) return 'es casi todo el mismo número';
  if (p.length === 4 && +p >= 1940 && +p <= 2035) return 'parece un año';
  if (minimo > 4 && FECHA.test(p)) return 'parece una fecha';   // solo en la oficina: un cumpleaños lo sabe cualquier compañero
  if (COMUNES.has(p)) return 'es de los PIN más usados';
  return null;
}
module.exports = { pinDebil, largoMinimo };
