// Guarda la cartera, el logo y la preferencia de avisos de la cuenta abierta.
import { db } from '@/lib/db';
import { A, conCuidado, cuentaActual, fallo, leerCuerpo, responder } from '@/lib/servidor';

export const PUT = conCuidado('cartera', async (request) => {
  const x = await leerCuerpo(request, A.MAX_LOGO + 20000);
  const negocios = x && A.negocios(x.negocios);
  if (!negocios || typeof x.avisar !== 'boolean' || (x.logo !== null && !A.logo(x.logo))) return fallo('datos', 400);
  const c = await cuentaActual();
  if (!c) return fallo('sesion', 401);
  await db().query('UPDATE cuentas SET negocios = $2, logo = $3, avisar = $4 WHERE id = $1', [c.id, JSON.stringify(negocios), x.logo, x.avisar]);
  return responder({ ok: true });
});
