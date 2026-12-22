/* Pruebas de aislamiento entre empresas, roles y planes.
 *
 * Van aparte de `tests/run-tests.js` porque necesitan una base de verdad: se levanta
 * una pglite en memoria, se le aplican las mismas migraciones que a Neon y Prisma se
 * conecta por su socket. No toca Neon ni ~/.yanapa-local. No deja nada.
 *
 * Uso: node tests/aislamiento.ts
 */
import { PERMISOS, Rol, SinPermiso, deEmpresa, enEmpresa, exigir, puedeHacer, type Accion, type Ambito } from '../lib/permisos.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const { prisma, cerrar } = await levantarBase(54330);

/** Corre `fn` y devuelve el SinPermiso que lanzó, o falla si no lanzó ninguno. */
function niega(fn: () => void, msg: string): SinPermiso {
  try { fn(); } catch (e) { if (e instanceof SinPermiso) return e; throw e; }
  throw new Error('debía negar: ' + msg);
}

console.log('\nAislamiento entre empresas, roles y planes\n');

// ---------- dos negocios que no se conocen ----------
const bodega = await prisma.empresa.create({ data: { slug: 'bodega-rosa', nombre: 'Bodega Rosa' } });
const ferre = await prisma.empresa.create({ data: { slug: 'ferreteria-julio', nombre: 'Ferretería Julio' } });

await prisma.producto.createMany({
  data: [
    { empresaId: bodega.id, sku: 'B1', nombre: 'Arroz 5 kg', costo: '18.50', precio: '22.90' },
    { empresaId: bodega.id, sku: 'B2', nombre: 'Aceite 1 L', costo: '7.00', precio: '9.50' },
    { empresaId: ferre.id, sku: 'F1', nombre: 'Martillo', costo: '12.00', precio: '19.00' }
  ]
});

const ambitoDe = (empresaId: bigint, rol: Rol, modulos: string[], idPlan = 'impulso'): Ambito =>
  ({ empresa: { id: empresaId }, rol, plan: { id: idPlan, modulos } });

const TODO = ['orientacion', 'productos', 'ventas', 'tienda', 'compras', 'inventario', 'clientes', 'finanzas', 'impuestos'];
const enBodega = ambitoDe(bodega.id, Rol.PROPIETARIO, TODO);
const enFerre = ambitoDe(ferre.id, Rol.PROPIETARIO, TODO);

await prueba('Una empresa solo ve sus productos; los de la otra no existen para ella', async () => {
  const mios = await prisma.producto.findMany({ where: enEmpresa(enBodega), orderBy: { sku: 'asc' } });
  igual(mios.map((p) => p.sku), ['B1', 'B2'], 'la bodega ve los suyos');
  const suyos = await prisma.producto.findMany({ where: enEmpresa(enFerre) });
  igual(suyos.map((p) => p.sku), ['F1'], 'la ferretería ve los suyos');
});

await prueba('Un empresaId que llega de fuera no cambia de empresa: enEmpresa lo pisa', async () => {
  // Como si el cuerpo de la petición trajera la empresa ajena a propósito
  const colado = enEmpresa(enBodega, { empresaId: ferre.id, sku: 'F1' });
  igual(colado.empresaId, bodega.id, 'manda la empresa del contexto, no la que llegó');
  const r = await prisma.producto.findMany({ where: colado });
  igual(r.length, 0, 'no devuelve el producto ajeno');
});

await prueba('Lo que se crea nace con su empresa puesta, aunque pidan otra', async () => {
  const p = await prisma.producto.create({
    data: deEmpresa(enBodega, { empresaId: ferre.id, sku: 'B3', nombre: 'Fideos', costo: '2.00', precio: '3.50' })
  });
  igual(p.empresaId, bodega.id, 'quedó en la bodega');
  await prisma.producto.delete({ where: { id: p.id } });
});

await prueba('Buscar por id ajeno no devuelve nada si se pide dentro de la empresa', async () => {
  const ajeno = await prisma.producto.findFirst({ where: enEmpresa(enFerre), select: { id: true } });
  const intento = await prisma.producto.findFirst({ where: enEmpresa(enBodega, { id: ajeno!.id }) });
  igual(intento, null, 'el id de la otra empresa no alcanza');
});

// ---------- roles ----------
await prueba('Cada rol abre solo lo suyo, y lo que no está enumerado queda cerrado', () => {
  const esperado: Array<[Rol, Accion, boolean]> = [
    [Rol.PROPIETARIO, 'eliminarEmpresa', true],
    [Rol.PROPIETARIO, 'suscripcion', true],
    [Rol.ADMIN, 'usuarios', true],
    [Rol.ADMIN, 'suscripcion', false],        // el dinero de la suscripción es del dueño
    [Rol.ADMIN, 'eliminarEmpresa', false],
    [Rol.VENDEDOR, 'vender', true],
    [Rol.VENDEDOR, 'finanzas', false],
    [Rol.VENDEDOR, 'configurar', false],
    [Rol.ALMACEN, 'inventario', true],
    [Rol.ALMACEN, 'vender', false],
    [Rol.CONTADOR, 'impuestos', true],
    [Rol.CONTADOR, 'vender', false],          // mira, no registra
    [Rol.SOLO_LECTURA, 'leer', true],
    [Rol.SOLO_LECTURA, 'productos', false]
  ];
  const malos = esperado.filter(([rol, accion, puede]) => puedeHacer(rol, accion) !== puede);
  igual(malos.map(([r, a]) => r + ':' + a), [], 'permisos que no coinciden');
});

await prueba('Todos los roles pueden leer, y solo el dueño toca la suscripción', () => {
  const sinLeer = (Object.keys(PERMISOS) as Rol[]).filter((r) => !puedeHacer(r, 'leer'));
  igual(sinLeer, [], 'roles que no pueden leer');
  const conDinero = (Object.keys(PERMISOS) as Rol[]).filter((r) => puedeHacer(r, 'suscripcion'));
  igual(conDinero, [Rol.PROPIETARIO], 'quién toca la suscripción');
});

// ---------- las dos puertas ----------
await prueba('El plan cierra el módulo aunque el rol lo permita', () => {
  const sinInventario = ambitoDe(bodega.id, Rol.PROPIETARIO, ['orientacion', 'ventas'], 'arranque');
  const e = niega(() => exigir(sinInventario, 'inventario', 'inventario'), 'inventario sin plan');
  igual([e.motivo, e.status], ['plan', 403], 'motivo y código');
});

await prueba('El rol cierra la acción aunque el plan abra el módulo', () => {
  const vendedor = ambitoDe(bodega.id, Rol.VENDEDOR, TODO);
  const e = niega(() => exigir(vendedor, 'finanzas', 'finanzas'), 'finanzas siendo vendedor');
  igual([e.motivo, e.status], ['rol', 403], 'motivo y código');
  exigir(vendedor, 'vender', 'ventas'); // esto sí: no debe lanzar
});

await prueba('Sin sesión es 401; con sesión pero sin derecho es 403', () => {
  igual(new SinPermiso('sesion').status, 401, 'sin sesión');
  igual([new SinPermiso('empresa').status, new SinPermiso('rol').status, new SinPermiso('plan').status], [403, 403, 403], 'los demás');
});

// ---------- membresías ----------
await prueba('Una persona entra en varias empresas, con un rol en cada una y una sola vez', async () => {
  const persona = await prisma.usuario.create({ data: { correo: 'rosa@ejemplo.pe', nombre: 'Rosa' } });
  await prisma.membresia.create({ data: { usuarioId: persona.id, empresaId: bodega.id, rol: Rol.PROPIETARIO } });
  await prisma.membresia.create({ data: { usuarioId: persona.id, empresaId: ferre.id, rol: Rol.CONTADOR } });

  const suyas = await prisma.membresia.findMany({ where: { usuarioId: persona.id }, orderBy: { empresaId: 'asc' }, select: { empresaId: true, rol: true } });
  igual(suyas.map((m) => m.rol), [Rol.PROPIETARIO, Rol.CONTADOR], 'un rol distinto en cada una');

  let repitio = false;
  try { await prisma.membresia.create({ data: { usuarioId: persona.id, empresaId: bodega.id, rol: Rol.ADMIN } }); }
  catch { repitio = true; }
  cierto(repitio, 'la misma persona no entra dos veces en la misma empresa');
});

// ---------- la promesa de los planes ----------
await prueba('Bajar de plan cierra módulos y no borra ni una fila', async () => {
  // Los planes no se inventan aquí: son los que sembró la migración 007, tal cual
  const arranque = await prisma.plan.findUniqueOrThrow({ where: { id: 'arranque' } });
  const impulso = await prisma.plan.findUniqueOrThrow({ where: { id: 'impulso' } });
  cierto(impulso.modulos.includes('inventario'), 'Impulso abre inventario');
  cierto(!arranque.modulos.includes('inventario'), 'Arranque no abre inventario');
  await prisma.suscripcion.create({ data: { empresaId: bodega.id, planId: 'impulso' } });

  const antes = await prisma.producto.count({ where: enEmpresa(enBodega) });
  await prisma.suscripcion.update({ where: { empresaId: bodega.id }, data: { planId: 'arranque' } });
  const despues = await prisma.producto.count({ where: enEmpresa(enBodega) });

  igual(despues, antes, 'los productos siguen ahí después de bajar de plan');
  cierto(antes > 0, 'había productos que conservar');

  const bajo = ambitoDe(bodega.id, Rol.PROPIETARIO, arranque.modulos, 'arranque');
  igual(niega(() => exigir(bajo, 'inventario', 'inventario'), 'inventario tras bajar').motivo, 'plan', 'el módulo quedó cerrado');
});

await prueba('Borrar una empresa no se lleva por delante los datos de la otra', async () => {
  await prisma.empresa.delete({ where: { id: ferre.id } });
  const quedan = await prisma.producto.findMany({ where: enEmpresa(enBodega), orderBy: { sku: 'asc' } });
  igual(quedan.map((p) => p.sku), ['B1', 'B2'], 'la bodega quedó intacta');
  igual(await prisma.producto.count({ where: { empresaId: ferre.id } }), 0, 'lo de la ferretería se fue con ella');
});

await cerrar();
cerrarCon('aislamiento');
