// Guarda «Mi contador» en la cuenta abierta. null lo borra.
import { db } from '@/lib/db';
import Copia from '@/lib/copia';
import { conCuidado, cuentaActual, fallo, leerCuenta, leerCuerpo, responder } from '@/lib/servidor';

export const PUT = conCuidado('negocio', async (request) => {
  const x = await leerCuerpo(request, 1000000);
  const negocio = x && x.negocio !== null ? Copia.paraCuenta(x.negocio) : null;
  if (!x || !Number.isInteger(x.rev) || (x.negocio !== null && !negocio)) return fallo('datos', 400);
  const c = await cuentaActual();
  if (!c) return fallo('sesion', 401);
  const { rows } = await db().query('UPDATE cuentas SET negocio = $2, rev = rev + 1 WHERE id = $1 AND rev = $3 RETURNING rev', [c.id, negocio && JSON.stringify(negocio), x.rev]);
  if (!rows[0]) { // otro dispositivo guardó primero: la persona elige
    const hay = await leerCuenta(c.id);
    return responder({ ok: false, error: 'cambio', negocio: hay.negocio, rev: hay.rev }, 409);
  }
  // Si cambió el dígito del RUC, sus avisos siguen al nuevo
  if (negocio && negocio.digito !== null) await db().query('UPDATE avisos SET digito = $2 WHERE correo = $1 AND digito <> $2', [c.correo, negocio.digito]);
  return responder({ ok: true, rev: rows[0].rev });
});
