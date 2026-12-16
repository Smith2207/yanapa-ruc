// Avisos por correo: pedir (manda un enlace), confirmar (recién ahí se guarda) y darse de baja.
import { db } from '@/lib/db';
import { A, abrirFirma, conCuidado, configurado, cuentaActual, enviar, fallo, firmar, inicioDe, leerCuerpo, permitido, responder } from '@/lib/servidor';

const guardar = (p) => db().query('INSERT INTO avisos (correo, digito, nrus) VALUES ($1, $2, $3) ON CONFLICT (correo) DO UPDATE SET digito = $2, nrus = $3', [p.correo, p.digito, p.nrus]);

export const POST = conCuidado('avisos', async (request) => {
  const x = await leerCuerpo(request);
  if (!x) return fallo('datos', 400);
  if (!configurado()) return fallo('apagado', 503);

  if (x.accion === 'pedir') {
    const p = A.pedido(x);
    if (!p) return fallo('datos', 400);
    if (!await permitido(p.correo)) return fallo('limite', 429);
    await enviar(p.correo, A.confirmar(inicioDe(request) + '/avisos#activar=' + firmar('activar', { ...p, vence: Date.now() + 86400000 })));
    return responder({ ok: true });
  }
  // Con la cuenta abierta el correo ya está comprobado: se prende y se apaga aquí mismo
  if (x.accion === 'mios') {
    const c = await cuentaActual();
    if (!c) return fallo('sesion', 401);
    if (x.si === false) { await db().query('DELETE FROM avisos WHERE correo = $1', [c.correo]); return responder({ ok: true }); }
    const p = A.pedido({ ...x, correo: c.correo });
    if (!p) return fallo('datos', 400);
    await guardar(p);
    return responder({ ok: true });
  }
  if (x.accion === 'activar') {
    const p = A.pedido(abrirFirma('activar', x.token));
    if (!p) return fallo('enlace', 400);
    await guardar(p);
    return responder({ ok: true, digito: p.digito });
  }
  if (x.accion === 'baja') {
    const p = abrirFirma('baja', x.token);
    if (!p) return fallo('enlace', 400);
    await db().query('DELETE FROM avisos WHERE id = $1', [p.id]);
    return responder({ ok: true });
  }
  return fallo('datos', 400);
});
