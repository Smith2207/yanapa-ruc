// Avisos por correo: pedir (manda un enlace), confirmar (recién ahí se guarda) y darse de baja.
import { db } from '@/lib/db';
import { A, abrirFirma, conCuidado, configurado, enviar, fallo, firmar, inicioDe, leerCuerpo, permitido, responder } from '@/lib/servidor';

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
  if (x.accion === 'activar') {
    const p = A.pedido(abrirFirma('activar', x.token));
    if (!p) return fallo('enlace', 400);
    await db().query('INSERT INTO avisos (correo, digito, nrus) VALUES ($1, $2, $3) ON CONFLICT (correo) DO UPDATE SET digito = $2, nrus = $3', [p.correo, p.digito, p.nrus]);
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
