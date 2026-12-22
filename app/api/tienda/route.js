/* La tienda del negocio y su dominio propio. Todo pide sesión: cada quien solo toca la suya.
 * El enlace gratis es /tienda/<slug>; el dominio propio entra a una cola que revisa quien administra. */
import { db } from '@/lib/db';
import Planes from '@/lib/planes';
import { puede } from '@/lib/planesServidor';
import { limpio } from '@/lib/dominios';
import { conCuidado, cuentaActual, fallo, leerCuerpo, responder } from '@/lib/servidor';

const RESERVADOS = ['www', 'api', 'admin', 'app', 'mail', 'correo', 'ayuda', 'soporte', 'yanapa', 'cuenta', 'tienda', 'blog', 'ia'];
const slugVale = (s) => /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(s) && !RESERVADOS.includes(s);

/* Mientras no se cobre nada, el plan sale del régimen del negocio: así nadie pierde lo que ya usaba.
 * El día que haya cobros, manda la columna «plan» y esta regla se cae sola.
 *
 * Qué abre cada plan ya NO se decide con las constantes del código: lo dice la tabla
 * `planes`, que el panel edita sin desplegar (`lib/planesServidor.ts`). De `lib/planes.js`
 * queda solo lo que no depende de la base: `sugerido`, que es una heurística. */
const mio = async () => {
  const c = await cuentaActual();
  if (!c) return null;
  const { rows } = await db().query('SELECT id, correo, plan, slug, tienda, negocio FROM cuentas WHERE id = $1', [c.id]);
  const x = rows[0];
  if (!x) return null;
  const n = x.negocio || {};
  x.plan = x.plan && x.plan !== 'radar' ? x.plan : Planes.sugerido(n.regimen || n.regPago || null, n.empresa || {});
  return x;
};

export const GET = conCuidado('tienda', async () => {
  const c = await mio();
  if (!c) return fallo('sesion', 401);
  const { rows } = await db().query('SELECT dominio, estado, detalle, pedida FROM dominios WHERE cuenta = $1 ORDER BY pedida DESC LIMIT 5', [c.id]);
  const [puedeTienda, puedeDominio] = await Promise.all([puede(c.plan, 'tienda'), puede(c.plan, 'dominio')]);
  return responder({ ok: true, plan: c.plan, slug: c.slug, tienda: c.tienda || {}, dominios: rows, puede: puedeTienda, puedeDominio });
});

export const POST = conCuidado('tienda', async (request) => {
  const x = await leerCuerpo(request, 3000);
  const c = await mio();
  if (!x) return fallo('datos', 400);
  if (!c) return fallo('sesion', 401);

  if (x.accion === 'guardar') {
    if (!(await puede(c.plan, 'tienda'))) return fallo('plan', 403);
    const slug = String(x.slug || '').trim().toLowerCase();
    if (!slugVale(slug)) return fallo('slug', 400);
    const tienda = {
      activa: x.activa === true,
      saludo: String(x.saludo || '').trim().slice(0, 200),
      whatsapp: /^9\d{8}$/.test(String(x.whatsapp || '')) ? String(x.whatsapp) : ''
    };
    const libre = (await db().query('SELECT id FROM cuentas WHERE slug = $1 AND id <> $2', [slug, c.id])).rows[0];
    if (libre) return fallo('ocupado', 409);
    await db().query('UPDATE cuentas SET slug = $2, tienda = $3 WHERE id = $1', [c.id, slug, JSON.stringify(tienda)]);
    return responder({ ok: true, slug, tienda });
  }

  if (x.accion === 'dominio') {
    if (!(await puede(c.plan, 'dominio'))) return fallo('plan', 403);
    const d = limpio(x.dominio);
    if (!d) return fallo('dominio', 400);
    const n = (await db().query('SELECT count(*)::int n FROM dominios WHERE cuenta = $1', [c.id])).rows[0].n;
    if (n >= 3) return fallo('limite', 429);
    const hay = (await db().query('SELECT cuenta FROM dominios WHERE dominio = $1', [d])).rows[0];
    if (hay) return fallo(hay.cuenta === c.id ? 'repetido' : 'ocupado', 409);
    await db().query('INSERT INTO dominios (cuenta, dominio) VALUES ($1, $2)', [c.id, d]);
    return responder({ ok: true, dominio: d, estado: 'pedido' });
  }
  return fallo('datos', 400);
});
