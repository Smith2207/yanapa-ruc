/* El panel del sistema: quien lleva KALLPA, no quien lleva un negocio.
 *
 * ESTE ARCHIVO ES LA EXCEPCIÓN AL AISLAMIENTO ENTRE EMPRESAS, y es el único.
 * Todo lo demás consulta con `enEmpresa(a, …)`, que mete el `empresaId` del contexto
 * en cada `where` para que una empresa no pueda ver a otra ni equivocándose. Aquí se
 * consulta a propósito por encima de todas. Por eso:
 *
 *  1. Toda función de aquí empieza por `exigirAdmin()`. No se confía en que la pantalla
 *     que llama ya lo haya comprobado: si una pantalla nueva se olvida, la consulta
 *     tiene que negarse igual. La comprobación está en dos sitios porque uno se olvida.
 *
 *  2. Se devuelven cuentas y fichas, no contenidos. Cuántas ventas lleva una empresa,
 *     qué plan tiene y cuándo se movió por última vez: sí. Qué le vendió a quién y por
 *     cuánto: no. Administrar la plataforma no es leerle los libros a nadie, y
 *     «no utilices información de una empresa en el contexto de otra» no deja de valer
 *     porque quien mira sea el administrador.
 *
 *  3. Quién es administrador sale de ADMIN_CORREO, una variable de entorno. No está
 *     escrito en el código ni se decide en el navegador, y no hay forma de dárselo a
 *     alguien desde ninguna pantalla: se cambia la variable y se vuelve a desplegar.
 *     Es a propósito: el permiso más alto del sistema no debería poder regalarse con
 *     un clic.
 */
import 'server-only';
import { prisma } from './prisma.ts';
import { usuarioActual, type Usuario } from './empresa.ts';
import { cambio, olvidarPlanes, type Limites, type PlanVivo } from './planesServidor.ts';
import { NoEsAdmin as NoEs, esAdmin as es } from './admin.ts';

/* La decisión vive en `lib/admin.ts`, que no importa nada de Next y por eso se puede
 * probar suelta. Aquí se le añade lo que sí necesita servidor: leer la sesión. */
export { NoEsAdmin, esAdmin } from './admin.ts';

/** El administrador, o `null`. No lanza: sirve para decidir si se enseña un enlace. */
export async function adminActual(): Promise<Usuario | null> {
  const u = await usuarioActual();
  return u && es(u.correo) ? u : null;
}

/** El administrador, o se acabó. Lo llama cada consulta de este archivo. */
export async function exigirAdmin(): Promise<Usuario> {
  const u = await adminActual();
  if (!u) throw new NoEs();
  return u;
}

/* ─────────────── lo que se ve ─────────────── */

export type ResumenSistema = {
  empresas: number;
  empresasNuevas7d: number;
  usuarios: number;
  porPlan: { planId: string; nombre: string; empresas: number }[];
  porEstado: { estado: string; empresas: number }[];
  /** Cuántas empresas anotaron algo en los últimos 30 días. */
  activas30d: number;
  /** Negocios con tienda publicada. */
  tiendas: number;
};

export async function resumenDelSistema(): Promise<ResumenSistema> {
  await exigirAdmin();
  const hace7 = new Date(Date.now() - 7 * 86_400_000);
  const hace30 = new Date(Date.now() - 30 * 86_400_000);

  const [empresas, nuevas, usuarios, porPlanFilas, porEstadoFilas, activas, tiendas, planesFilas] = await Promise.all([
    prisma.empresa.count({ where: { borradoEl: null } }),
    prisma.empresa.count({ where: { borradoEl: null, creada: { gte: hace7 } } }),
    prisma.usuario.count(),
    prisma.suscripcion.groupBy({ by: ['planId'], _count: { _all: true } }),
    prisma.suscripcion.groupBy({ by: ['estado'], _count: { _all: true } }),
    // «Activa» = anotó una venta. Es la señal más honesta de que el negocio lo usa.
    prisma.venta.findMany({ where: { creada: { gte: hace30 } }, distinct: ['empresaId'], select: { empresaId: true } }),
    prisma.tienda.count({ where: { publicada: true } }),
    prisma.plan.findMany({ select: { id: true, nombre: true } })
  ]);

  const nombreDe = new Map(planesFilas.map((p) => [p.id, p.nombre]));
  return {
    empresas,
    empresasNuevas7d: nuevas,
    usuarios,
    porPlan: porPlanFilas
      .map((f) => ({ planId: f.planId, nombre: nombreDe.get(f.planId) ?? f.planId, empresas: f._count._all }))
      .sort((a, b) => b.empresas - a.empresas),
    porEstado: porEstadoFilas
      .map((f) => ({ estado: f.estado, empresas: f._count._all }))
      .sort((a, b) => b.empresas - a.empresas),
    activas30d: activas.length,
    tiendas
  };
}

export type EmpresaDelSistema = {
  id: string;
  slug: string;
  nombre: string;
  documento: string;
  creada: Date;
  planId: string | null;
  estado: string | null;
  personas: number;
  productos: number;
  ventas: number;
  /** Cuándo se anotó la última venta. `null` si nunca. */
  ultimaVenta: Date | null;
};

/** Las empresas, con su plan y cuánto se mueven. Nunca con el detalle de sus filas. */
export async function empresasDelSistema({ busca = '', limite = 100 } = {}): Promise<EmpresaDelSistema[]> {
  await exigirAdmin();
  const texto = busca.trim();
  const filas = await prisma.empresa.findMany({
    where: {
      borradoEl: null,
      ...(texto
        ? {
            OR: [
              { nombre: { contains: texto, mode: 'insensitive' as const } },
              { slug: { contains: texto, mode: 'insensitive' as const } },
              { documento: { contains: texto } }
            ]
          }
        : {})
    },
    orderBy: { creada: 'desc' },
    take: Math.min(limite, 300),
    select: {
      id: true,
      slug: true,
      nombre: true,
      documento: true,
      creada: true,
      suscripcion: { select: { planId: true, estado: true } },
      _count: { select: { miembros: true, productos: true, ventas: true } }
    }
  });

  // La última venta de cada una, en una sola consulta en vez de una por empresa
  const ultimas = await prisma.venta.groupBy({
    by: ['empresaId'],
    where: { empresaId: { in: filas.map((f) => f.id) } },
    _max: { creada: true }
  });
  const ultimaDe = new Map(ultimas.map((u) => [String(u.empresaId), u._max.creada]));

  return filas.map((f) => ({
    id: String(f.id),
    slug: f.slug,
    nombre: f.nombre,
    documento: f.documento,
    creada: f.creada,
    planId: f.suscripcion?.planId ?? null,
    estado: f.suscripcion?.estado ?? null,
    personas: f._count.miembros,
    productos: f._count.productos,
    ventas: f._count.ventas,
    ultimaVenta: ultimaDe.get(String(f.id)) ?? null
  }));
}

export type FichaEmpresa = {
  empresa: EmpresaDelSistema;
  regimen: string | null;
  rubro: string;
  tienda: { slug: string; publicada: boolean } | null;
  /** Los cambios de plan, con qué se cerró y qué se abrió. Nunca se borró nada. */
  cambios: { cuando: Date; dePlan: string; aPlan: string; motivo: string; cerrados: string[]; abiertos: string[] }[];
};

/** La ficha de una empresa: su plan y su tamaño. Ni una venta, ni un cliente, ni un precio. */
export async function fichaEmpresa(id: string): Promise<FichaEmpresa | null> {
  await exigirAdmin();
  let idBig: bigint;
  try { idBig = BigInt(id); } catch { return null; }

  const e = await prisma.empresa.findFirst({
    where: { id: idBig, borradoEl: null },
    select: {
      id: true, slug: true, nombre: true, documento: true, creada: true, regimen: true, rubro: true,
      suscripcion: { select: { planId: true, estado: true } },
      tienda: { select: { slug: true, publicada: true } },
      _count: { select: { miembros: true, productos: true, ventas: true } }
    }
  });
  if (!e) return null;

  const [ultima, cambios] = await Promise.all([
    prisma.venta.aggregate({ where: { empresaId: idBig }, _max: { creada: true } }),
    prisma.cambioSuscripcion.findMany({
      where: { empresaId: idBig },
      orderBy: { cuando: 'desc' },
      take: 20,
      select: { cuando: true, dePlan: true, aPlan: true, motivo: true, cerrados: true, abiertos: true }
    })
  ]);

  return {
    empresa: {
      id: String(e.id), slug: e.slug, nombre: e.nombre, documento: e.documento, creada: e.creada,
      planId: e.suscripcion?.planId ?? null, estado: e.suscripcion?.estado ?? null,
      personas: e._count.miembros, productos: e._count.productos, ventas: e._count.ventas,
      ultimaVenta: ultima._max.creada
    },
    regimen: e.regimen,
    rubro: e.rubro,
    tienda: e.tienda,
    cambios
  };
}

export type DocumentoDelCorpus = {
  id: string;
  titulo: string;
  entidad: string;
  url: string;
  fragmentos: number;
  activo: boolean;
  descargado: Date;
};

/* El corpus del asistente, para verlo. Qué documentos hay y de qué entidad.
 *
 * No es una empresa ni es de nadie: son documentos públicos de SUNAT. Está aquí porque
 * cubrir el corpus es el cuello de botella del asistente —lo que no está indexado, no se
 * puede responder— y quien lleva la plataforma necesita ver qué falta. */
export async function corpusDelAsistente(): Promise<DocumentoDelCorpus[]> {
  await exigirAdmin();
  const filas = await prisma.documentoSunat.findMany({
    orderBy: [{ entidad: 'asc' }, { titulo: 'asc' }],
    select: {
      id: true, titulo: true, entidad: true, url: true, activo: true, descargado: true,
      _count: { select: { fragmentos: true } }
    }
  }).catch(() => []);
  return filas.map((f) => ({
    id: String(f.id), titulo: f.titulo, entidad: f.entidad, url: f.url,
    fragmentos: f._count.fragmentos, activo: f.activo, descargado: f.descargado
  }));
}

/* ─────────────── lo que se cambia ─────────────── */

export class CambioInvalido extends Error {
  motivo: string;
  constructor(motivo: string, mensaje: string) {
    super(mensaje);
    this.name = 'CambioInvalido';
    this.motivo = motivo;
  }
}

/** Los planes tal cual están en la tabla, para editarlos. */
export async function planesParaEditar(): Promise<PlanVivo[]> {
  await exigirAdmin();
  const filas = await prisma.plan.findMany({ orderBy: { orden: 'asc' } });
  return filas.map((p) => ({
    id: p.id,
    nombre: p.nombre,
    descripcion: p.descripcion,
    precioMensual: Number(p.precioMensual),
    moneda: p.moneda,
    nivel: p.nivel,
    modulos: p.modulos,
    limites: (p.limites ?? {}) as unknown as Limites,
    activo: p.activo,
    orden: p.orden
  }));
}

/** Cambiar el precio o el nombre de un plan, sin desplegar. No toca sus módulos. */
export async function guardarPrecio(id: string, precioMensual: number, nombre: string, descripcion: string): Promise<void> {
  await exigirAdmin();
  if (!Number.isFinite(precioMensual) || precioMensual < 0) {
    throw new CambioInvalido('precio', 'El precio no puede ser negativo.');
  }
  if (precioMensual > 9999) {
    /* Un tope por si se escribe de más. No es una regla de negocio: es que un cero de
     * sobra en el precio lo vería todo el mundo en la página de planes. */
    throw new CambioInvalido('precio', 'Ese precio parece un error: revísalo.');
  }
  const existe = await prisma.plan.findUnique({ where: { id }, select: { id: true } });
  if (!existe) throw new CambioInvalido('plan', 'Ese plan no existe.');

  await prisma.plan.update({
    where: { id },
    data: { precioMensual, nombre: nombre.trim().slice(0, 80), descripcion: descripcion.trim().slice(0, 300) }
  });
  // Si no se olvida la caché, la página de planes seguiría enseñando el precio viejo
  olvidarPlanes();
}

/** Abrir o cerrar un plan a nuevas altas. No toca a quien ya lo tiene. */
export async function activarPlan(id: string, activo: boolean): Promise<void> {
  await exigirAdmin();
  const existe = await prisma.plan.findUnique({ where: { id }, select: { id: true } });
  if (!existe) throw new CambioInvalido('plan', 'Ese plan no existe.');
  await prisma.plan.update({ where: { id }, data: { activo } });
  olvidarPlanes();
}

/** Mover una empresa de plan. Registra el cambio y NO borra nada, nunca. */
export async function moverDePlan(empresaId: string, aPlan: string, motivo: string): Promise<{ cerrados: string[]; abiertos: string[] }> {
  const yo = await exigirAdmin();
  let idBig: bigint;
  try { idBig = BigInt(empresaId); } catch { throw new CambioInvalido('empresa', 'Esa empresa no existe.'); }

  const [empresa, plan] = await Promise.all([
    prisma.empresa.findFirst({ where: { id: idBig, borradoEl: null }, select: { id: true, suscripcion: { select: { planId: true } } } }),
    prisma.plan.findUnique({ where: { id: aPlan }, select: { id: true } })
  ]);
  if (!empresa) throw new CambioInvalido('empresa', 'Esa empresa no existe.');
  if (!plan) throw new CambioInvalido('plan', 'Ese plan no existe.');

  const dePlan = empresa.suscripcion?.planId ?? '';
  if (dePlan === aPlan) throw new CambioInvalido('igual', 'La empresa ya está en ese plan.');

  const { abre, cierra } = await cambio(dePlan, aPlan);

  /* En una sola transacción: la suscripción y el registro del cambio. Si una falla no
   * queda una empresa movida de plan sin constancia de quién la movió. */
  await prisma.$transaction(async (tx) => {
    await tx.suscripcion.upsert({
      where: { empresaId: idBig },
      create: { empresaId: idBig, planId: aPlan },
      update: { planId: aPlan }
    });
    await tx.cambioSuscripcion.create({
      data: {
        empresaId: idBig,
        dePlan: dePlan || '(sin plan)',
        aPlan,
        motivo: motivo.trim().slice(0, 300),
        cerrados: cierra,
        abiertos: abre,
        porUsuarioId: yo.id
      }
    });
  });

  return { cerrados: cierra, abiertos: abre };
}
