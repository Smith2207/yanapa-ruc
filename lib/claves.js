/* Yanapa RUC · contraseñas: cuáles se aceptan, cómo se guardan y cómo se comprueban.
 * Solo usa Node, para poder probarlo. Nunca se guarda la contraseña: solo su huella scrypt, con una sal distinta en cada cuenta. */
'use strict';
const { randomBytes, scrypt, timingSafeEqual } = require('node:crypto');

const MIN = 8, MAX = 128;
const COSTO = { N: 16384, r: 8, p: 5 }; // lo que recomienda OWASP para scrypt con 16 MB
const FACILES = ['12345678', '123456789', '1234567890', '87654321', '11111111', '00000000', 'password', 'contraseña', 'contrasena', 'qwertyui', 'abcd1234', 'yanaparuc', 'yanapa123'];

// null si sirve; si no, qué le falta: 'corta' | 'facil'
function revisar(clave, correo) {
  if (typeof clave !== 'string' || clave.length < MIN || clave.length > MAX) return 'corta';
  const c = clave.toLowerCase();
  return FACILES.includes(c) || /^(.)\1*$/.test(c) || c === correo || c === String(correo).split('@')[0] ? 'facil' : null;
}

const derivar = (clave, sal) => new Promise((ok, mal) => scrypt(clave.normalize('NFKC'), sal, 32, COSTO, (e, x) => (e ? mal(e) : ok(x))));

async function guardar(clave) {
  const sal = randomBytes(16);
  return 's1.' + sal.toString('base64url') + '.' + (await derivar(clave, sal)).toString('base64url');
}

// Sin cuenta o sin contraseña tarda lo mismo: así nadie averigua qué correos están registrados
const NADIE = 's1.' + randomBytes(16).toString('base64url') + '.' + randomBytes(32).toString('base64url');
async function comprobar(clave, guardada) {
  const [tipo, sal, huella] = (guardada || NADIE).split('.');
  const valida = typeof clave === 'string' && clave.length <= MAX;
  const x = await derivar(valida ? clave : '', Buffer.from(sal, 'base64url')), y = Buffer.from(huella, 'base64url');
  return tipo === 's1' && !!guardada && valida && x.length === y.length && timingSafeEqual(x, y);
}

module.exports = { revisar, guardar, comprobar, MIN, MAX };
