/* El panel del sistema: solo para el correo de ADMIN_CORREO, comprobado aquí, en el servidor.
 * Para cualquier otra persona esta dirección no existe: contesta 404, sin decir que hay un panel. */
import { db } from '@/lib/db';
import { conCuidado, cuentaActual, fallo, leerCuerpo, responder } from '@/lib/servidor';
import { agregar, revisar } from '@/lib/dominios';

const esAdmin = (correo) => {
  const a = (process.env.ADMIN_CORREO || '').trim().toLowerCase();
  return !!a && correo.toLowerCase() === a;
};
const guardia = async () => {
  const c = await cuentaActual();
  return c && esAdmin(c.correo) ? c : null;
};
const n = (x) => Number(x || 0);

// Lo que se ve de un negocio sin abrir cada anotación: su ficha y cuánto movió cada mes
function resumirNegocio(x) {
  if (!x || typeof x !== 'object') return null;
  const cuentas = x.cuentas || {}, docs = x.docs || {};
  const meses = Object.keys(cuentas).sort().slice(-12).map((k) => {
    const l = cuentas[k] || [];
    const suma = (t) => Math.round(l.filter((e) => e.tipo === t && !e.resta).reduce((a, e) => a + Number(e.monto || 0), 0));
    return { mes: k, anotaciones: l.length, ventas: suma('venta'), compras: suma('compra') };
  });
  return {
    empresa: x.empresa || {}, regimen: x.regimen || null, regPago: x.regPago || null, digito: x.digito ?? null,
    productos: (x.productos || []).length, fijos: (x.fijos || []).length,
    comprobantes: Object.values(docs).reduce((a, l) => a + (l || []).length, 0),
    declarados: Object.keys(x.estados || {}).length, meses
  };
}

export const GET = conCuidado('admin', async (request) => {
  if (!await guardia()) return fallo('nada', 404);
  const q = request.nextUrl.searchParams, ver = q.get('ver') || 'resumen';

  if (ver === 'resumen') {
    const c = (await db().query(`SELECT count(*)::int total,
      count(*) FILTER (WHERE negocio IS NOT NULL)::int "conNegocio",
      count(*) FILTER (WHERE google IS NOT NULL)::int "conGoogle",
      count(*) FILTER (WHERE clave IS NOT NULL)::int "conClave",
      count(*) FILTER (WHERE avisar)::int avisan,
      count(*) FILTER (WHERE creada > current_date - 7)::int semana FROM cuentas`)).rows[0];
    const a = (await db().query('SELECT count(*)::int total, count(*) FILTER (WHERE nrus)::int nrus FROM avisos')).rows[0];
    const o = (await db().query('SELECT tipo, count(*) FILTER (WHERE util)::int si, count(*) FILTER (WHERE NOT util)::int no FROM opiniones GROUP BY tipo ORDER BY tipo')).rows;
    const s = (await db().query('SELECT count(*)::int abiertas FROM sesiones WHERE vence > now()')).rows[0];
    const e = (await db().query('SELECT dia, count(*)::int n FROM enviados GROUP BY dia ORDER BY dia DESC LIMIT 14')).rows;
    return responder({ ok: true, cuentas: c, avisos: a, opiniones: o, sesiones: s, enviados: e });
  }

  if (ver === 'cuentas') {
    const { rows } = await db().query(`SELECT c.id, c.correo, c.nombre, c.creada, c.avisar, c.rev,
      (c.negocio IS NOT NULL) AS negocio, (c.google IS NOT NULL) AS google, (c.clave IS NOT NULL) AS "conClave",
      c.negocio->'empresa'->>'nombre' AS empresa,
      (SELECT max(vence) FROM sesiones s WHERE s.cuenta = c.id) AS sesion,
      (SELECT count(*)::int FROM avisos v WHERE v.correo = c.correo) AS "avisoCorreo"
      FROM cuentas c ORDER BY c.creada DESC, c.id DESC LIMIT 300`);
    return responder({ ok: true, cuentas: rows });
  }

  /* Todo el sistema junto: cuánto se ha movido en todas las cuentas y qué pasó últimamente.
   * Son sumas, no comprobantes: el detalle de cada negocio vive en su propia ficha. */
  if (ver === 'todo') {
    const { rows } = await db().query("SELECT id, correo, nombre, creada, negocio FROM cuentas WHERE negocio IS NOT NULL ORDER BY creada DESC LIMIT 300");
    const regimen = {}, movimiento = [];
    let ventas = 0, compras = 0, anotaciones = 0, comprobantes = 0, declarados = 0, productos = 0;
    rows.forEach((c) => {
      const x = c.negocio || {}, cuentas = x.cuentas || {};
      const reg = x.regimen || x.regPago || 'sin decir';
      regimen[reg] = (regimen[reg] || 0) + 1;
      productos += (x.productos || []).length;
      declarados += Object.keys(x.estados || {}).length;
      comprobantes += Object.values(x.docs || {}).reduce((a, l) => a + (l || []).length, 0);
      let suyas = 0, suyasV = 0, suyasC = 0, ultimo = '';
      Object.keys(cuentas).forEach((k) => (cuentas[k] || []).forEach((e) => {
        const m = Number(e.monto || 0) * (e.resta ? -1 : 1);
        suyas++;
        if (e.tipo === 'venta') suyasV += m; else suyasC += m;
        if (e.fecha && e.fecha > ultimo) ultimo = e.fecha;
      }));
      ventas += suyasV; compras += suyasC; anotaciones += suyas;
      movimiento.push({ id: c.id, negocio: (x.empresa || {}).nombre || c.nombre || c.correo, correo: c.correo, reg, anotaciones: suyas, ventas: Math.round(suyasV), compras: Math.round(suyasC), ultimo });
    });
    movimiento.sort((a, b) => (b.ultimo || '').localeCompare(a.ultimo || '') || b.ventas - a.ventas);
    return responder({ ok: true,
      totales: { negocios: rows.length, ventas: Math.round(ventas), compras: Math.round(compras), anotaciones, comprobantes, declarados, productos },
      regimen: Object.keys(regimen).sort().map((k) => ({ reg: k, n: regimen[k] })),
      movimiento: movimiento.slice(0, 50) });
  }

  // La cola de dominios propios: quién lo pidió, en qué va y qué falta
  if (ver === 'dominios') {
    const { rows } = await db().query(`SELECT d.id, d.dominio, d.estado, d.detalle, d.pedida, d.movida, c.correo, c.slug,
      c.negocio->'empresa'->>'nombre' AS negocio FROM dominios d JOIN cuentas c ON c.id = d.cuenta ORDER BY d.pedida DESC LIMIT 100`);
    return responder({ ok: true, dominios: rows, proveedor: !!process.env.VERCEL_TOKEN && !!process.env.VERCEL_PROJECT_ID });
  }

  if (ver === 'opiniones') {
    const { rows } = await db().query(`SELECT tipo, clave, count(*) FILTER (WHERE util)::int si, count(*) FILTER (WHERE NOT util)::int no
      FROM opiniones GROUP BY tipo, clave ORDER BY count(*) DESC LIMIT 80`);
    return responder({ ok: true, opiniones: rows });
  }

  if (ver === 'negocio') {
    const id = Number(q.get('id'));
    if (!Number.isInteger(id) || id <= 0) return fallo('datos', 400);
    const { rows } = await db().query('SELECT correo, nombre, negocio FROM cuentas WHERE id = $1', [id]);
    if (!rows[0]) return fallo('nada', 404);
    return responder({ ok: true, correo: rows[0].correo, nombre: rows[0].nombre, negocio: resumirNegocio(rows[0].negocio) });
  }
  return fallo('datos', 400);
});

// Borrar una cuenta cuando su dueño lo pide. Se lleva su negocio, sus avisos y sus sesiones
export const POST = conCuidado('admin', async (request) => {
  const yo = await guardia();
  if (!yo) return fallo('nada', 404);
  const x = await leerCuerpo(request, 500);
  if (!x) return fallo('datos', 400);

  // Conectar un dominio, o volver a preguntar si ya apunta
  if (x.accion === 'dominio') {
    const id = Number(x.id);
    if (!Number.isInteger(id) || id <= 0) return fallo('datos', 400);
    const { rows } = await db().query('SELECT dominio, estado FROM dominios WHERE id = $1', [id]);
    if (!rows[0]) return fallo('nada', 404);
    if (x.hacer === 'rechazar') {
      await db().query("UPDATE dominios SET estado = 'fallo', detalle = $2, movida = now() WHERE id = $1", [id, String(x.detalle || 'No se va a conectar.').slice(0, 500)]);
      return responder({ ok: true, estado: 'fallo' });
    }
    const r = rows[0].estado === 'pedido' ? await agregar(rows[0].dominio) : await revisar(rows[0].dominio);
    await db().query('UPDATE dominios SET estado = $2, detalle = $3, movida = now() WHERE id = $1', [id, r.estado, String(r.detalle || '').slice(0, 500)]);
    return responder({ ok: true, estado: r.estado, detalle: r.detalle });
  }

  if (x.accion !== 'borrar') return fallo('datos', 400);
  const id = Number(x.id);
  if (!Number.isInteger(id) || id <= 0) return fallo('datos', 400);
  if (id === yo.id) return fallo('tuya', 400); // la del panel no se borra desde aquí
  const { rows } = await db().query('SELECT correo FROM cuentas WHERE id = $1', [id]);
  if (!rows[0]) return fallo('nada', 404);
  await db().query('DELETE FROM avisos WHERE correo = $1', [rows[0].correo]);
  await db().query('DELETE FROM enlaces WHERE correo = $1', [rows[0].correo]);
  await db().query('DELETE FROM cuentas WHERE id = $1', [id]);
  return responder({ ok: true, borrada: n(id) });
});
