// Cuenta de cualquier persona: se entra con correo y contraseña.
// Crear la cuenta y cambiar la contraseña son lo mismo: un código al correo prueba que es suyo y guarda la contraseña nueva.
import { randomInt } from 'node:crypto';
import { db } from '@/lib/db';
import Claves from '@/lib/claves';
import { A, abrirSesion, cerrarSesion, conCuidado, configurado, cuentaActual, enviar, fallo, huella, iguales, leerCuenta, leerCuerpo, permitido, responder } from '@/lib/servidor';

const INTENTOS = 10; // contraseñas equivocadas por correo y día. Con un código se puede entrar igual

export const GET = conCuidado('cuenta', async () => {
  const c = await cuentaActual();
  return responder({ ok: true, cuenta: c && await leerCuenta(c.id) });
});

export const POST = conCuidado('cuenta', async (request) => {
  const x = await leerCuerpo(request);
  if (!x) return fallo('datos', 400);

  if (x.accion === 'salir') { await cerrarSesion(); return responder({ ok: true }); }
  if (x.accion === 'borrar') {
    const c = await cuentaActual();
    if (!c) return fallo('sesion', 401);
    await db().query('DELETE FROM avisos WHERE correo = $1', [c.correo]);
    await db().query('DELETE FROM cuentas WHERE id = $1', [c.id]); // las sesiones se borran con ella
    await cerrarSesion();
    return responder({ ok: true });
  }

  const correo = A.correo(x.correo);
  if (!correo) return fallo('datos', 400);
  if (!configurado()) return fallo('apagado', 503);
  const intento = huella('intento', correo);

  if (x.accion === 'entrar') {
    // Cada intento se cuenta antes de comparar
    const { n } = (await db().query('INSERT INTO limites (clave) VALUES ($1) ON CONFLICT (dia, clave) DO UPDATE SET n = limites.n + 1 RETURNING n', [intento])).rows[0];
    if (n > INTENTOS) return fallo('intentos', 429);
    const c = (await db().query('SELECT id, clave FROM cuentas WHERE correo = $1', [correo])).rows[0];
    if (!await Claves.comprobar(x.clave, c?.clave)) return fallo('clave', 400); // no dice si el correo existe
    await db().query('DELETE FROM limites WHERE clave = $1', [intento]);
    await abrirSesion(c.id, request);
    return responder({ ok: true, cuenta: await leerCuenta(c.id) });
  }

  if (x.accion === 'codigo') {
    if (!await permitido(correo)) return fallo('limite', 429);
    const codigo = String(randomInt(1000000)).padStart(6, '0');
    await db().query("INSERT INTO codigos (correo, huella, vence) VALUES ($1, $2, now() + interval '10 minutes') ON CONFLICT (correo) DO UPDATE SET huella = $2, vence = now() + interval '10 minutes', intentos = 0", [correo, huella('codigo', correo + codigo)]);
    await enviar(correo, A.codigo(codigo));
    return responder({ ok: true });
  }

  if (x.accion === 'nueva') {
    if (Claves.revisar(x.clave, correo)) return fallo('facil', 400);
    // Cinco intentos por código
    const { rows } = await db().query('UPDATE codigos SET intentos = intentos + 1 WHERE correo = $1 AND vence > now() AND intentos < 5 RETURNING huella', [correo]);
    if (!rows[0] || !/^\d{6}$/.test(x.codigo) || !iguales(rows[0].huella, huella('codigo', correo + x.codigo))) return fallo('codigo', 400);
    const guardada = await Claves.guardar(x.clave);
    const usado = await db().query('DELETE FROM codigos WHERE correo = $1 AND huella = $2', [correo, rows[0].huella]);
    if (!usado.rowCount) return fallo('codigo', 400); // un código sirve una sola vez
    const c = (await db().query('INSERT INTO cuentas (correo, clave) VALUES ($1, $2) ON CONFLICT (correo) DO UPDATE SET clave = $2 RETURNING id', [correo, guardada])).rows[0];
    await db().query('DELETE FROM sesiones WHERE cuenta = $1', [c.id]); // quien haya entrado con la contraseña anterior, sale
    await db().query('DELETE FROM limites WHERE clave = $1', [intento]);
    await abrirSesion(c.id, request);
    return responder({ ok: true, cuenta: await leerCuenta(c.id) });
  }
  return fallo('datos', 400);
});
