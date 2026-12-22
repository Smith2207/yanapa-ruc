// Lo que comparten las rutas con correo y cuenta: secretos, límites, sesión y respuestas. Solo del lado del servidor.
import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { cookies } from 'next/headers';
import nodemailer from 'nodemailer';
import { db } from './db';
import Y from './engine';
import crearAvisos from './avisos';
import reglas from '@/data/reglas.json';
import crono from '@/data/cronograma.json';

export const motor = Y.crearMotor(reglas);
export const A = crearAvisos(Y, Y.crearCronograma(crono));

export const responder = (datos, status = 200) => Response.json(datos, { status, headers: { 'Cache-Control': 'no-store' } });
export const fallo = (error, status) => responder({ ok: false, error }, status);

// Sin estas claves no hay correos: la pantalla lo dice en vez de fallar
export const configurado = () => !!process.env.CRON_SECRET && (!!process.env.CORREO_SMTP || (!!process.env.GMAIL_USER && !!process.env.GMAIL_APP_PASSWORD));

// Solo desde la propia página. Devuelve el cuerpo, o null si no vale
export async function leerCuerpo(request, max = 2000) {
  if (request.headers.get('origin') !== request.nextUrl.origin) return null;
  const texto = await request.text();
  if (texto.length > max) return null;
  try { const x = JSON.parse(texto); return x && typeof x === 'object' && !Array.isArray(x) ? x : null; } catch { return null; }
}

// En producción la dirección es fija: así nadie puede colar otra en un correo
export const inicioDe = (request) => (process.env.VERCEL_ENV === 'production' ? 'https://yanapa-ruc.vercel.app' : request.nextUrl.origin);

/* ---------- huellas y enlaces firmados ---------- */
export const huella = (uso, x) => createHmac('sha256', process.env.CRON_SECRET).update(uso + ':' + x).digest('base64url');
export const iguales = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && timingSafeEqual(x, y); };

// El enlace lleva los datos firmados y va detrás de «#»: no llega a los registros de ningún servidor
export function firmar(uso, datos) {
  const c = Buffer.from(JSON.stringify(datos)).toString('base64url');
  return c + '.' + huella(uso, c);
}
export function abrirFirma(uso, token) {
  const [c, f, sobra] = typeof token === 'string' && token.length < 800 ? token.split('.') : [];
  if (!c || !f || sobra !== undefined || !iguales(f, huella(uso, c))) return null;
  try { const x = JSON.parse(Buffer.from(c, 'base64url')); return !x.vence || x.vence > Date.now() ? x : null; } catch { return null; }
}

/* ---------- correo ---------- */
let cartero = null;
export function enviar(para, m, extra) {
  cartero ??= nodemailer.createTransport(process.env.CORREO_SMTP || { service: 'gmail', pool: true, maxConnections: 3, auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD } });
  return cartero.sendMail({ from: { name: 'Yanapa RUC', address: process.env.GMAIL_USER || 'prueba@localhost' }, to: para, subject: m.asunto, text: m.texto, html: m.html, ...extra });
}

// Cuenta un correo pedido. Dice si todavía se puede: pocos por persona y un tope al día para todos
export async function permitido(correo) {
  const sumar = async (clave) => (await db().query('INSERT INTO limites (clave) VALUES ($1) ON CONFLICT (dia, clave) DO UPDATE SET n = limites.n + 1 RETURNING n', [clave])).rows[0].n;
  if (await sumar(huella('limite', correo)) > 5) return false;
  return await sumar('total') <= 150;
}

/* ---------- cuenta y sesión ---------- */
const GALLETA = 'yanapa_sesion';
const DIAS = 30;
export async function abrirSesion(cuenta, request) {
  const x = randomBytes(32).toString('base64url');
  await db().query("INSERT INTO sesiones (huella, cuenta, vence) VALUES ($1, $2, now() + $3 * interval '1 day')", [huella('sesion', x), cuenta, DIAS]);
  /* path '/' y no '/api': las pantallas del panel se arman en el servidor, y para saber
   * quién entra necesitan la galleta también en una navegación normal. Sigue siendo
   * httpOnly, secure y sameSite strict: lo único que cambia es a qué rutas viaja. */
  (await cookies()).set(GALLETA, x, { httpOnly: true, secure: request.nextUrl.protocol === 'https:', sameSite: 'strict', path: '/', maxAge: DIAS * 86400 });
}
export async function cuentaActual() {
  const x = (await cookies()).get(GALLETA)?.value;
  if (!x || !process.env.CRON_SECRET) return null;
  const { rows } = await db().query('SELECT c.id, c.correo FROM sesiones s JOIN cuentas c ON c.id = s.cuenta WHERE s.huella = $1 AND s.vence > now()', [huella('sesion', x)]);
  return rows[0] || null;
}
export async function cerrarSesion() {
  const g = await cookies(), x = g.get(GALLETA)?.value;
  if (x && process.env.CRON_SECRET) await db().query('DELETE FROM sesiones WHERE huella = $1', [huella('sesion', x)]);
  // Se borran las dos: las sesiones abiertas antes de este cambio viven en '/api'
  g.delete({ name: GALLETA, path: '/' });
  g.delete({ name: GALLETA, path: '/api' });
}
// Todo lo que la persona guardó. avisos: si pidió que le escribamos antes de sus fechas
export const leerCuenta = async (id) => (await db().query('SELECT correo, nombre, celular, foto, (clave IS NOT NULL) AS "conClave", (google IS NOT NULL) AS google, negocios, logo, avisar, negocio, rev, EXISTS (SELECT 1 FROM avisos a WHERE a.correo = cuentas.correo) AS avisos FROM cuentas WHERE id = $1', [id])).rows[0] || null;

/* ---------- enlaces que llegan al correo ---------- */
// Se guarda solo la huella: con la tabla no se puede usar ninguno. Cada enlace sirve una sola vez
export async function crearEnlace(uso, correo, datos, horas) {
  const x = randomBytes(32).toString('base64url');
  await db().query('DELETE FROM enlaces WHERE correo = $1 AND uso = $2', [correo, uso]);
  await db().query("INSERT INTO enlaces (huella, uso, correo, datos, vence) VALUES ($1, $2, $3, $4, now() + $5 * interval '1 hour')", [huella('enlace', x), uso, correo, JSON.stringify(datos), horas]);
  return x;
}
export async function usarEnlace(uso, x) {
  if (typeof x !== 'string' || x.length > 100) return null;
  return (await db().query('DELETE FROM enlaces WHERE huella = $1 AND uso = $2 AND vence > now() RETURNING correo, datos', [huella('enlace', x), uso])).rows[0] || null;
}

// Un error de la base o del correo no muestra detalles ni escribe datos de nadie en el registro
export const conCuidado = (nombre, f) => async (request) => {
  try { return await f(request); } catch (e) { console.error(nombre + ':', e.code || e.name); return fallo('servicio', 503); }
};
