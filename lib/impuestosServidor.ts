/* Lo tributario, calculado por el motor que ya existía.
 *
 * REGLA DE ESTE ARCHIVO: aquí NO se calcula ningún impuesto. Aquí se suman filas de
 * las tablas y se le entregan al motor (`lib/engine.js`), que es quien conoce las
 * tasas, los topes y los regímenes, con sus fuentes en `data/reglas.json`. Si mañana
 * cambia el IGV, este archivo no se toca. Si alguna vez una tasa aparece escrita
 * aquí, es un error: va en las reglas.
 *
 * Y todo lo que sale de aquí es una ESTIMACIÓN. Se calcula con lo que el negocio
 * anotó, que no es necesariamente todo lo que hizo; no sabe de percepciones,
 * retenciones ni detracciones, y no reemplaza a un contador. La pantalla lo dice con
 * esas palabras: dar una cifra sin decir de dónde sale es la manera más rápida de que
 * alguien pague de menos y se entere tarde.
 */
import 'server-only';
import Y, { type Liquidacion, type Regimen, type Vencimiento } from './engine.js';
import reglas from '../data/reglas.json' with { type: 'json' };
import crono from '../data/cronograma.json' with { type: 'json' };
import { enEmpresa, type Ambito } from './permisos.ts';
import { prisma } from './prisma.ts';
import { fechaLarga } from './formato.ts';
import Ventas from './ventas.js';

const motor = Y.crearMotor(reglas);
const cronograma = Y.crearCronograma(crono);

/* El aviso y la fecha salen del archivo de reglas, no de la pantalla: así dicen
 * siempre lo mismo y envejecen a la vez que los datos. */
export const AVISO: string = (reglas as { aviso?: string }).aviso ?? '';
export const REGLAS_AL: string = (reglas as { actualizado?: string }).actualizado ?? '';

const num = (x: unknown) => Number(x ?? 0);
const REGIMENES: Regimen[] = ['NRUS', 'RER', 'RMT', 'RG'];

/** Los totales de un mes, tal como los pide el motor: con IGV incluido. */
export type TotalesDelMes = {
  clave: string;
  ventas: number;
  compras: number;
  /** Solo lo comprado con FACTURA da derecho a crédito fiscal. Una boleta no. */
  comprasConFactura: number;
  comprasSinFactura: number;
  hayDatos: boolean;
};

export async function totalesDelMes(a: Ambito, clave: string): Promise<TotalesDelMes> {
  const desde = new Date(`${clave}-01T00:00:00Z`);
  const hasta = new Date(Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth() + 1, 1));
  const rango = { gte: desde, lt: hasta };

  const [ventas, notas, compras] = await Promise.all([
    prisma.venta.aggregate({
      where: enEmpresa(a, { fecha: rango, estado: 'EMITIDA' as const, comprobante: { not: 'NOTA_CREDITO' as const } }), _sum: { total: true }
    }),
    prisma.venta.aggregate({
      where: enEmpresa(a, { fecha: rango, estado: 'EMITIDA' as const, comprobante: 'NOTA_CREDITO' as const }), _sum: { total: true }
    }),
    prisma.compra.groupBy({
      by: ['comprobante'], where: enEmpresa(a, { fecha: rango, estado: { not: 'ANULADA' as const } }), _sum: { total: true }
    })
  ]);

  const conFactura = compras.filter((c) => c.comprobante === 'FACTURA').reduce((s, c) => s + num(c._sum.total), 0);
  const todas = compras.reduce((s, c) => s + num(c._sum.total), 0);
  // Una nota de crédito deshace una venta: resta, no suma
  const vendido = Math.max(0, num(ventas._sum.total) - num(notas._sum.total));

  return {
    clave, ventas: vendido, compras: todas,
    comprasConFactura: conFactura, comprasSinFactura: todas - conFactura,
    hayDatos: vendido > 0 || todas > 0
  };
}

/* El saldo a favor del IGV se arrastra de un mes al siguiente (Ley del IGV, art. 25).
 * Se encadena desde enero del año del periodo, como hace el motor con el jsonb, y un
 * mes sin nada anotado corta la cadena: suponer que siguió igual sería inventar. */
async function saldoQueViene(a: Ambito, reg: Regimen, clave: string, reducido: boolean): Promise<number> {
  if (reg === 'NRUS') return 0;
  const anio = clave.slice(0, 4);
  const meses: string[] = [];
  for (let m = 1; m < 13; m++) {
    const k = `${anio}-${String(m).padStart(2, '0')}`;
    if (k >= clave) break;
    meses.push(k);
  }

  let saldo = 0;
  for (const k of meses) {
    const t = await totalesDelMes(a, k);
    if (!t.hayDatos) { saldo = 0; continue; }
    const liq = motor.liquidar(reg, {
      ventas: t.ventas, comprasConFactura: t.comprasConFactura,
      saldoAnterior: saldo, tasaIgv: motor.tasaIgv(reducido, k)
    });
    saldo = liq.saldoFavor ?? 0;
  }
  return saldo;
}

export type Estimacion = {
  clave: string;
  regimen: Regimen;
  totales: TotalesDelMes;
  liquidacion: Liquidacion;
  saldoAnterior: number;
  /** Lo que hay que hacer este mes, en palabras del motor, con su fuente. */
  tareas: { items: string[]; fuente: { texto?: string; url?: string } | null };
};

export type Fechas = {
  digito: number;
  grupo: string;
  proximos: Vencimiento[];
};

export type Tributario = {
  /** null cuando falta el dato que lo haría posible; `falta` dice cuál. */
  estimacion: Estimacion | null;
  fechas: Fechas | null;
  falta: string[];
  regimen: Regimen | null;
};

/* El último dígito del RUC, que es el que manda en el cronograma de SUNAT.
 *
 * Se exige un RUC VÁLIDO, no once números: el dígito verificador existe justo para
 * cazar el error de tecleo, y un RUC mal escrito daría fechas de vencimiento de otro
 * contribuyente. Mejor no decir nada que decir una fecha equivocada. La comprobación
 * es la de `lib/ventas.js`, que ya la usaban las facturas. */
export function digitoDeRuc(documento: string): number | null {
  const limpio = String(documento ?? '').replace(/\D/g, '');
  if (!Ventas.rucValido(limpio)) return null;
  return Number(limpio.slice(-1));
}

export async function tributario(a: Ambito, clave: string, hoy: string): Promise<Tributario> {
  const empresa = await prisma.empresa.findUniqueOrThrow({
    where: { id: a.empresa.id }, select: { regimen: true, documento: true, tipoDocumento: true, ajustes: true }
  });

  const falta: string[] = [];
  const regimen = REGIMENES.includes(empresa.regimen as Regimen) ? (empresa.regimen as Regimen) : null;
  if (!regimen) falta.push('regimen');

  const digito = empresa.tipoDocumento === 'RUC' ? digitoDeRuc(empresa.documento) : null;
  if (digito === null) falta.push('ruc');

  // La tasa especial de restaurantes y hoteles es una marca del negocio, no una suposición
  const ajustes = (empresa.ajustes ?? {}) as { igvReducido?: unknown };
  const reducido = ajustes.igvReducido === true;

  let estimacion: Estimacion | null = null;
  if (regimen) {
    const totales = await totalesDelMes(a, clave);
    const saldoAnterior = await saldoQueViene(a, regimen, clave, reducido);
    const liquidacion = motor.liquidar(regimen, {
      ventas: totales.ventas,
      compras: totales.compras,
      comprasConFactura: totales.comprasConFactura,
      saldoAnterior,
      tasaIgv: motor.tasaIgv(reducido, clave)
    });
    // El motor la mete dentro de una frase, así que va en palabras y no en AAAA-MM-DD
    const cuando = digito === null ? null : fechaLarga(cronograma.proximos(digito, hoy, 1).proximos[0]?.fecha);
    estimacion = {
      clave, regimen, totales, liquidacion, saldoAnterior,
      tareas: motor.tareas(regimen, cuando, null, liquidacion.igvPagar ?? null)
    };
  }

  const fechas = digito === null ? null : (() => {
    const p = cronograma.proximos(digito, hoy, 3);
    return { digito, grupo: p.grupo, proximos: p.proximos };
  })();

  return { estimacion, fechas, falta, regimen };
}
