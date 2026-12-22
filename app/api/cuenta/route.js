// La cuenta: se crea confirmando el correo con un enlace, o con Google. Se entra con correo y contraseña, o con Google.
import { after } from 'next/server';
import { db } from '@/lib/db';
import Claves from '@/lib/claves';
import Copia from '@/lib/copia';
import Google from '@/lib/google';
import { A, abrirSesion, cerrarSesion, conCuidado, configurado, crearEnlace, cuentaActual, enviar, fallo, huella, inicioDe, leerCuenta, leerCuerpo, permitido, responder, usarEnlace } from '@/lib/servidor';

const INTENTOS = 10; // contraseñas equivocadas por correo y día. Con el enlace de «Olvidé mi contraseña» se puede entrar igual

const entrar = async (id, request) => { await abrirSesion(id, request); return responder({ ok: true, cuenta: await leerCuenta(id) }); };
const buscar = async (correo) => (await db().query('SELECT id, clave, google FROM cuentas WHERE correo = $1', [correo])).rows[0];

export const GET = conCuidado('cuenta', async () => {
  const c = await cuentaActual();
  return responder({ ok: true, cuenta: c && await leerCuenta(c.id) });
});

// Corregir sus datos: nombre, celular y foto
export const PUT = conCuidado('cuenta', async (request) => {
  const x = await leerCuerpo(request, 100000), p = x && A.persona(x);
  if (!p || (x.foto != null && !A.logo(x.foto))) return fallo('datos', 400);
  const c = await cuentaActual();
  if (!c) return fallo('sesion', 401);
  await db().query('UPDATE cuentas SET nombre = $2, celular = $3, foto = $4 WHERE id = $1', [c.id, p.nombre, p.celular, x.foto || null]);
  return responder({ ok: true, ...p, foto: x.foto || null });
});

export const POST = conCuidado('cuenta', async (request) => {
  const x = await leerCuerpo(request, 6000);
  if (!x) return fallo('datos', 400);

  if (x.accion === 'salir') { await cerrarSesion(); return responder({ ok: true }); }
  if (x.accion === 'borrar') {
    const c = await cuentaActual();
    if (!c) return fallo('sesion', 401);
    await db().query('DELETE FROM avisos WHERE correo = $1', [c.correo]);
    await db().query('DELETE FROM enlaces WHERE correo = $1', [c.correo]);
    await db().query('DELETE FROM cuentas WHERE id = $1', [c.id]); // las sesiones se borran con ella
    await cerrarSesion();
    return responder({ ok: true });
  }
  if (!configurado()) return fallo('apagado', 503);

  if (x.accion === 'google') {
    const g = await Google.comprobar(x.credencial, process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID), correo = g && A.correo(g.correo);
    if (!correo) return fallo('google', 400);
    const suya = (await db().query('SELECT id FROM cuentas WHERE google = $1', [g.id])).rows[0];
    if (suya) return entrar(suya.id, request);
    const hay = await buscar(correo);
    // Se une a la cuenta que ya existe solo si Google es dueño de ese correo
    if (hay && (hay.google || !g.suya)) return fallo('usaclave', 400);
    const c = hay || (await db().query('INSERT INTO cuentas (correo, nombre) VALUES ($1, $2) RETURNING id', [correo, (A.persona(g) || { nombre: '' }).nombre])).rows[0];
    // Lo que Google ya sabe de la persona: su nombre y su foto. No se pisa lo que ella haya escrito
    await db().query("UPDATE cuentas SET google = $2, nombre = CASE WHEN nombre = '' THEN $3 ELSE nombre END, foto = COALESCE(foto, $4) WHERE id = $1",
      [c.id, g.id, (A.persona(g) || { nombre: '' }).nombre, g.foto]);
    return entrar(c.id, request);
  }

  // Los enlaces del correo
  if (x.accion === 'verificar') {
    const e = await usarEnlace('verificar', x.token);
    if (!e) return fallo('enlace', 400);
    const c = (await db().query('INSERT INTO cuentas (correo, clave, nombre, celular) VALUES ($1, $2, $3, $4) ON CONFLICT (correo) DO NOTHING RETURNING id', [e.correo, e.datos.clave, e.datos.nombre, e.datos.celular])).rows[0];
    if (!c) return fallo('enlace', 400);
    await abrirSesion(c.id, request);
    return responder({ ok: true, cuenta: await leerCuenta(c.id), hechos: e.datos.hechos }); // lo que contestó en el cuestionario
  }
  if (x.accion === 'nueva') {
    if (Claves.revisar(x.clave, '')) return fallo('facil', 400); // antes de gastar el enlace
    const e = await usarEnlace('clave', x.token), c = e && await buscar(e.correo);
    if (!c) return fallo('enlace', 400);
    await db().query('UPDATE cuentas SET clave = $2 WHERE id = $1', [c.id, await Claves.guardar(x.clave)]);
    await db().query('DELETE FROM sesiones WHERE cuenta = $1', [c.id]); // quien haya entrado con la contraseña anterior, sale
    await db().query('DELETE FROM limites WHERE clave = $1', [huella('intento', e.correo)]);
    return entrar(c.id, request);
  }

  const correo = A.correo(x.correo);
  if (!correo) return fallo('datos', 400);

  if (x.accion === 'entrar') {
    // Cada intento se cuenta antes de comparar
    const intento = huella('intento', correo);
    const { n } = (await db().query('INSERT INTO limites (clave) VALUES ($1) ON CONFLICT (dia, clave) DO UPDATE SET n = limites.n + 1 RETURNING n', [intento])).rows[0];
    if (n > INTENTOS) return fallo('intentos', 429);
    const c = await buscar(correo);
    if (!await Claves.comprobar(x.clave, c?.clave)) return fallo('clave', 400); // no dice si el correo existe
    await db().query('DELETE FROM limites WHERE clave = $1', [intento]);
    return entrar(c.id, request);
  }

  // Crear y recuperar contestan siempre lo mismo: así nadie averigua qué correos están registrados
  if (x.accion === 'crear' || x.accion === 'olvide') {
    const p = x.accion === 'crear' && A.persona(x);
    if (x.accion === 'crear' && !p) return fallo('datos', 400);
    if (p && Claves.revisar(x.clave, correo)) return fallo('facil', 400);
    if (!await permitido(correo)) return fallo('limite', 429);
    const clave = p && await Claves.guardar(x.clave), hay = await buscar(correo), dir = inicioDe(request) + '/confirmar#';
    if (p && !hay) await enviar(correo, A.verificar(p.nombre, dir + 'verificar=' + await crearEnlace('verificar', correo, { ...p, clave, hechos: Copia.limpiar({ hechos: x.hechos })?.hechos || null }, 24)));
    else if (hay) { const url = dir + 'clave=' + await crearEnlace('clave', correo, {}, 1); if (p) await enviar(correo, A.yaTienes(url)); else after(() => enviar(correo, A.recuperar(url)).catch(() => console.error('cuenta: correo'))); }
    return responder({ ok: true });
  }
  return fallo('datos', 400);
});
