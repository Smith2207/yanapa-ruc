/* Yanapa RUC · alta de dominios propios en el proveedor donde vive la plataforma.
 * El cliente nunca ve el nombre del proveedor: para él es «tu dominio».
 * Necesita dos variables del servidor: VERCEL_TOKEN y VERCEL_PROJECT_ID (y VERCEL_TEAM_ID si el proyecto es de un equipo).
 * Nunca lanza: devuelve { ok, estado, detalle } para que la cola del panel pueda guardar el resultado. */
import 'server-only';

const API = 'https://api.vercel.com';
const ESTADOS = ['pedido', 'dns_pendiente', 'verificado', 'activo', 'fallo'];

const listo = () => !!process.env.VERCEL_TOKEN && !!process.env.VERCEL_PROJECT_ID;
const equipo = () => (process.env.VERCEL_TEAM_ID ? '?teamId=' + encodeURIComponent(process.env.VERCEL_TEAM_ID) : '');

async function pedir(ruta, opciones) {
  const r = await fetch(API + ruta + equipo(), {
    ...opciones,
    headers: { Authorization: 'Bearer ' + process.env.VERCEL_TOKEN, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10000)
  });
  const cuerpo = await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, cuerpo };
}

// Un dominio escrito por una persona: sin protocolo, sin barra, en minúsculas y con al menos un punto
export function limpio(dominio) {
  const d = String(dominio || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/\.$/, '');
  return /^(?!-)[a-z0-9-]{1,63}(\.(?!-)[a-z0-9-]{1,63})+$/.test(d) && d.length <= 253 ? d : '';
}

/* Lo agrega al proyecto. Devuelve el estado en el que queda:
 * dns_pendiente (falta que apunte el DNS), activo (ya resuelve) o fallo (lo tiene otro, o faltan las claves). */
export async function agregar(dominio) {
  const d = limpio(dominio);
  if (!d) return { ok: false, estado: 'fallo', detalle: 'Ese dominio no se entiende.' };
  if (!listo()) return { ok: false, estado: 'pedido', detalle: 'Faltan las claves del proveedor (VERCEL_TOKEN y VERCEL_PROJECT_ID).' };
  try {
    const r = await pedir('/v10/projects/' + encodeURIComponent(process.env.VERCEL_PROJECT_ID) + '/domains', { method: 'POST', body: JSON.stringify({ name: d }) });
    if (!r.ok) {
      const codigo = r.cuerpo?.error?.code || '';
      if (codigo === 'domain_already_in_use') return { ok: false, estado: 'fallo', detalle: 'Ese dominio ya está en uso por otro proyecto.' };
      if (codigo === 'forbidden') return { ok: false, estado: 'fallo', detalle: 'Las claves del proveedor no alcanzan para este proyecto.' };
      return { ok: false, estado: 'fallo', detalle: 'El proveedor lo rechazó (' + (codigo || r.status) + ').' };
    }
    return r.cuerpo?.verified
      ? { ok: true, estado: 'activo', detalle: 'Ya resuelve.' }
      : { ok: true, estado: 'dns_pendiente', detalle: comoApuntar(d, r.cuerpo?.verification) };
  } catch {
    return { ok: false, estado: 'pedido', detalle: 'No se pudo hablar con el proveedor. Se reintenta luego.' };
  }
}

// Vuelve a preguntar si ya apunta. Se llama desde la cola del panel, no en cada visita
export async function revisar(dominio) {
  const d = limpio(dominio);
  if (!d || !listo()) return { ok: false, estado: 'pedido', detalle: 'Sin claves del proveedor.' };
  try {
    const r = await pedir('/v9/projects/' + encodeURIComponent(process.env.VERCEL_PROJECT_ID) + '/domains/' + encodeURIComponent(d) + '/verify', { method: 'POST' });
    if (!r.ok) return { ok: false, estado: 'dns_pendiente', detalle: 'Todavía no apunta.' };
    return { ok: true, estado: r.cuerpo?.verified ? 'activo' : 'verificado', detalle: r.cuerpo?.verified ? 'Ya resuelve.' : 'Verificado; falta que propague.' };
  } catch {
    return { ok: false, estado: 'dns_pendiente', detalle: 'No se pudo comprobar ahora.' };
  }
}

export async function quitar(dominio) {
  const d = limpio(dominio);
  if (!d || !listo()) return { ok: false };
  try {
    const r = await pedir('/v9/projects/' + encodeURIComponent(process.env.VERCEL_PROJECT_ID) + '/domains/' + encodeURIComponent(d), { method: 'DELETE' });
    return { ok: r.ok };
  } catch { return { ok: false }; }
}

// Lo que hay que escribirle al cliente para que apunte su dominio, sin nombrar al proveedor
export function comoApuntar(dominio, verificacion) {
  const raiz = dominio.split('.').length === 2;
  const v = Array.isArray(verificacion) && verificacion[0];
  if (v) return 'En tu dominio, agrega un registro ' + v.type + ' con nombre «' + v.domain + '» y valor «' + v.value + '».';
  return raiz
    ? 'En tu dominio, apunta el registro A de «@» a 76.76.21.21.'
    : 'En tu dominio, apunta el CNAME de «' + dominio.split('.')[0] + '» a cname.yanaparuc.pe.';
}

export { ESTADOS };
