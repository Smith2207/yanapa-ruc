/* Yanapa RUC · entrar con Google: comprueba que la credencial la firmó Google, que es para Yanapa y que no venció.
 * Trae lo que Google ya tiene: nombre, correo y foto. Solo usa Node, para poder probarlo. */
'use strict';
const { createPublicKey, verify } = require('node:crypto');

const LLAVES = 'https://www.googleapis.com/oauth2/v3/certs';
let guardadas = { hasta: 0, keys: [] };
async function llaves(nuevas) {
  if (!nuevas && guardadas.hasta > Date.now()) return guardadas.keys;
  const r = await fetch(LLAVES, { signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error('llaves');
  guardadas = { hasta: Date.now() + 3600000, keys: (await r.json()).keys };
  return guardadas.keys;
}

const leer = (x) => JSON.parse(Buffer.from(x, 'base64url').toString('utf8'));

// { id, correo, nombre, foto, suya } o null. suya: Google es dueño de ese correo (Gmail o una empresa en Google)
async function comprobar(credencial, cliente, { traer = llaves, ahora = Date.now() } = {}) {
  if (!cliente || typeof credencial !== 'string' || credencial.length > 4000) return null;
  const [a, b, f, sobra] = credencial.split('.');
  if (!a || !b || !f || sobra !== undefined) return null;
  let cabeza, x;
  try { cabeza = leer(a); x = leer(b); } catch { return null; }
  if (cabeza.alg !== 'RS256' || typeof cabeza.kid !== 'string') return null;
  const buscar = (l) => l.find((k) => k.kid === cabeza.kid && k.kty === 'RSA');
  const llave = buscar(await traer()) || buscar(await traer(true));
  if (!llave || !verify('RSA-SHA256', Buffer.from(a + '.' + b), createPublicKey({ key: llave, format: 'jwk' }), Buffer.from(f, 'base64url'))) return null;
  const s = Math.floor(ahora / 1000);
  if (!['https://accounts.google.com', 'accounts.google.com'].includes(x.iss) || x.aud !== cliente || !(x.exp > s) || !(x.iat <= s + 300) || x.email_verified !== true || !x.sub) return null;
  const correo = String(x.email).toLowerCase();
  const foto = typeof x.picture === 'string' && /^https:\/\/[\w.-]*googleusercontent\.com\//.test(x.picture) ? x.picture.slice(0, 300) : null;
  return { id: String(x.sub), correo, nombre: String(x.name || ''), foto, suya: /@(gmail|googlemail)\.com$/.test(correo) || !!x.hd };
}

module.exports = { comprobar };
