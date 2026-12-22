/* De `cuentas.negocio` (jsonb) a las tablas de empresa.
 *
 * Vive aquí, y no dentro del script, para poder probarlo: `tests/traspaso.ts` le pasa
 * un negocio inventado y comprueba fila por fila lo que sale. El script `tools/traspaso.ts`
 * es solo el envoltorio que recorre las cuentas.
 *
 * Reglas, y son las de siempre:
 *   · NO se escribe en `cuentas`. Ni una vez. El jsonb queda intacto.
 *   · Es repetible: lo que ya pasó no se duplica.
 *   · No se inventan números. El IGV NO se reparte aquí: el jsonb guarda el total y el
 *     desglose depende del régimen, que sabe el motor de reglas. Guardar un IGV
 *     calculado a ojo sería inventarse una cifra tributaria.
 */
import type { PrismaClient } from './generado/prisma/client.ts';
import Planes from './planes.js';

/** El cliente dentro de una transacción: lo mismo, sin poder abrir otra. */
export type Tx = Omit<PrismaClient, '$transaction' | '$connect' | '$disconnect' | '$extends' | '$on'>;

export type CuentaHeredada = {
  id: bigint;
  correo: string;
  nombre: string | null;
  plan: string | null;
  slug: string | null;
  tienda: unknown;
  negocio: unknown;
};

export type Resumen = {
  empresaId: bigint;
  creada: boolean;
  productos: number;
  ventas: number;
  compras: number;
  gastos: number;
  proveedores: number;
  porCobrar: number;
  porPagar: number;
  pagos: number;
};

const REGIMENES = ['NRUS', 'RER', 'RMT', 'RG'] as const;
const COMPROBANTES: Record<string, 'NINGUNO' | 'BOLETA' | 'FACTURA'> = { ninguno: 'NINGUNO', boleta: 'BOLETA', factura: 'FACTURA' };

const monto = (n: unknown): string => (typeof n === 'number' && Number.isFinite(n) ? n : 0).toFixed(2);
const cantidad = (n: unknown): string => (typeof n === 'number' && Number.isFinite(n) ? n : 0).toFixed(3);
const esMes = (s: string): boolean => /^\d{4}-\d{2}$/.test(s);
const esFecha = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
/** Un día del mes, para lo que no trae fecha: el primero. */
const diaDe = (fecha: unknown, mes: string): Date => new Date(`${esFecha(fecha) ? fecha : `${mes}-01`}T00:00:00Z`);

export function regimenDe(n: any): 'NRUS' | 'RER' | 'RMT' | 'RG' | 'SIN_RUC' | null {
  const crudo = String(n?.regimen ?? '');
  // «RER_RMT» es una indecisión entre dos: manda el que de hecho paga
  if (crudo === 'RER_RMT') {
    const paga = String(n?.regPago ?? '');
    return (REGIMENES as readonly string[]).includes(paga) ? (paga as any) : 'RER';
  }
  if ((REGIMENES as readonly string[]).includes(crudo)) return crudo as any;
  return n?.empresa?.ruc ? null : 'SIN_RUC';
}

/** Un enlace libre. Si el que traía está ocupado por otra, se le pone sufijo; nunca se le quita a nadie. */
export async function slugLibre(tx: Tx, base: string, propia: bigint | null): Promise<string> {
  const raiz = base || 'negocio';
  for (let i = 0; i < 50; i++) {
    const intento = i === 0 ? raiz : `${raiz}-${i + 1}`;
    const hay = await tx.empresa.findUnique({ where: { slug: intento }, select: { id: true } });
    if (!hay || (propia !== null && hay.id === propia)) return intento;
  }
  return `${raiz}-${Date.now()}`;
}

/** Pasa una cuenta entera. Quien llama se encarga de la transacción. */
export async function traspasarCuenta(tx: Tx, c: CuentaHeredada): Promise<Resumen | null> {
  const n = (c.negocio ?? {}) as any;
  const e = n.empresa ?? {};
  const nombre = String(e.nombre ?? '').trim() || String(c.nombre ?? '').trim();
  if (!nombre) return null; // todavía no hay negocio que pasar

  const ya = await tx.empresa.findUnique({ where: { deCuentaId: c.id }, select: { id: true, slug: true } });
  const slug = ya?.slug ?? (await slugLibre(tx, c.slug ?? Planes.slugDe(nombre), null));
  // El plan: igual que en la app, quien no eligió recibe el que le calza por su régimen
  const plan = c.plan && c.plan !== 'radar' ? c.plan : Planes.sugerido(n.regimen ?? n.regPago ?? null, e);

  const empresa = await tx.empresa.upsert({
    where: { deCuentaId: c.id },
    update: { nombre },
    create: {
      deCuentaId: c.id, slug, nombre, nombreComercial: nombre,
      tipoDocumento: e.ruc ? 'RUC' : 'SIN_DOCUMENTO',
      documento: String(e.ruc ?? ''),
      regimen: regimenDe(n),
      rubro: String(e.rubro ?? ''),
      // `ciudad` del jsonb es un campo libre; entra como provincia y queda anotado tal cual
      provincia: String(e.ciudad ?? ''),
      direccion: String(e.direccion ?? ''),
      correo: c.correo,
      ajustes: { vende: e.vende ?? '', canales: e.canales ?? [], ciudadOriginal: e.ciudad ?? '', fijos: n.fijos ?? [], cajaInicial: n.caja ?? null }
    },
    select: { id: true }
  });
  const empresaId = empresa.id;
  const r: Resumen = { empresaId, creada: !ya, productos: 0, ventas: 0, compras: 0, gastos: 0, proveedores: 0, porCobrar: 0, porPagar: 0, pagos: 0 };

  await tx.membresia.upsert({
    where: { usuarioId_empresaId: { usuarioId: c.id, empresaId } },
    update: {},
    create: { usuarioId: c.id, empresaId, rol: 'PROPIETARIO', estado: 'ACTIVA', aceptadaEl: new Date() }
  });
  await tx.suscripcion.upsert({
    where: { empresaId }, update: { planId: plan }, create: { empresaId, planId: plan, estado: 'ACTIVA' }
  });

  const t = (c.tienda ?? {}) as any;
  if (c.slug || t.activa) {
    await tx.tienda.upsert({
      where: { empresaId },
      update: { publicada: t.activa === true },
      create: { empresaId, slug, publicada: t.activa === true, descripcion: String(t.saludo ?? ''), whatsapp: String(t.whatsapp ?? '') }
    });
  }

  /* ---------- catálogo ---------- */
  const catalogo: any[] = Array.isArray(n.productos) ? n.productos : [];
  const conStock = catalogo.filter((p) => typeof p?.stock === 'number');
  let almacenId: bigint | null = null;
  if (conStock.length) {
    const a = await tx.almacen.upsert({
      where: { empresaId_nombre: { empresaId, nombre: 'Principal' } },
      update: {}, create: { empresaId, nombre: 'Principal', principal: true }, select: { id: true }
    });
    almacenId = a.id;
  }

  /** sku del jsonb → id de la fila, para enlazar los items de venta y compra */
  const porSku = new Map<string, bigint>();
  for (const p of catalogo) {
    if (!p?.nombre || typeof p.precio !== 'number') continue;
    const sku = String(p.id ?? '').slice(0, 40);
    if (!sku) continue;
    const existe = await tx.producto.findUnique({ where: { empresaId_sku: { empresaId, sku } }, select: { id: true } });
    if (existe) { porSku.set(sku, existe.id); continue; }

    const nuevo = await tx.producto.create({
      data: {
        empresaId, sku, nombre: String(p.nombre).slice(0, 200),
        costo: monto(p.costo), precio: monto(p.precio), stockMinimo: cantidad(p.minimo), enTienda: true
      },
      select: { id: true }
    });
    porSku.set(sku, nuevo.id);
    r.productos++;

    // El stock que tenía entra como primer movimiento del kárdex, no como un número suelto
    if (almacenId !== null && typeof p.stock === 'number' && p.stock !== 0) {
      await tx.movimientoInventario.create({
        data: {
          empresaId, productoId: nuevo.id, almacenId, tipo: 'AJUSTE',
          cantidad: cantidad(p.stock), costoUnitario: monto(p.costo), saldo: cantidad(p.stock),
          motivo: 'Saldo inicial al pasar el negocio a tablas', referenciaTipo: 'traspaso'
        }
      });
    }
  }

  /* ---------- proveedores, que salen de las propias compras ---------- */
  const porProveedor = new Map<string, bigint>();
  async function proveedorDe(ruc: string, nom: string): Promise<bigint | null> {
    const clave = ruc || nom;
    if (!clave) return null;
    const visto = porProveedor.get(clave);
    if (visto !== undefined) return visto;
    const hay = await tx.proveedor.findFirst({
      where: { empresaId, ...(ruc ? { documento: ruc } : { nombre: nom }) },
      select: { id: true }
    });
    if (hay) { porProveedor.set(clave, hay.id); return hay.id; }
    const nuevo = await tx.proveedor.create({
      data: { empresaId, nombre: nom || ruc, tipoDocumento: ruc ? 'RUC' : 'SIN_DOCUMENTO', documento: ruc },
      select: { id: true }
    });
    porProveedor.set(clave, nuevo.id);
    r.proveedores++;
    return nuevo.id;
  }

  /* ---------- los movimientos, mes por mes ---------- */
  const meses: Record<string, any[]> = (n.cuentas && typeof n.cuentas === 'object' ? n.cuentas : {}) as any;
  for (const mes of Object.keys(meses).filter(esMes).sort()) {
    for (const x of Array.isArray(meses[mes]) ? meses[mes]! : []) {
      if (!x || typeof x.monto !== 'number') continue;
      const fecha = diaDe(x.fecha, mes);
      const comprobante = COMPROBANTES[String(x.comprobante)] ?? 'NINGUNO';
      // El número lo pone el traspaso: en el jsonb el id solo es único dentro de su mes
      const numero = `${mes}-${x.id}`;

      if (x.tipo === 'venta') {
        const existe = await tx.venta.findUnique({ where: { empresaId_serie_numero: { empresaId, serie: '', numero } }, select: { id: true } });
        if (existe) continue;
        const item = x.producto !== undefined ? porSku.get(String(x.producto)) : undefined;
        const venta = await tx.venta.create({
          data: {
            empresaId, numero, serie: '', fecha,
            // El total es lo que guardó el jsonb. El desglose de IGV no se inventa aquí
            subtotal: monto(x.monto), igv: '0.00', total: monto(x.monto),
            // Una nota de crédito es una venta en negativo del mundo real: se marca, no se resta aquí
            comprobante: x.resta === true ? 'NOTA_CREDITO' : comprobante,
            metodoPago: x.debe === true ? 'FIADO' : 'EFECTIVO',
            notas: String(x.nota ?? '').slice(0, 200),
            ...(item !== undefined && typeof x.cant === 'number'
              ? { items: { create: [{ productoId: item, descripcion: String(x.nota ?? '').slice(0, 200) || 'Venta', cantidad: cantidad(x.cant), precioUnitario: monto(x.monto / (x.cant || 1)), total: monto(x.monto) }] } }
              : {})
          },
          select: { id: true }
        });
        r.ventas++;

        if (x.debe === true) {
          await tx.cuentaPorCobrar.create({ data: { empresaId, ventaId: venta.id, monto: monto(x.monto), saldo: monto(x.monto), estado: 'PENDIENTE' } });
          r.porCobrar++;
        } else if (esFecha(x.cobro)) {
          // Se cobró después: queda el día en que entró la plata
          await tx.pago.create({ data: { empresaId, tipo: 'COBRO', monto: monto(x.monto), fecha: diaDe(x.cobro, mes), referenciaTipo: 'venta', referenciaId: venta.id } });
          r.pagos++;
        }
        continue;
      }

      if (x.tipo !== 'compra') continue;

      // Una «compra» con categoría de gasto es un gasto (alquiler, luz); si no, es mercadería
      if (typeof x.gasto === 'string' && x.gasto) {
        const existe = await tx.gasto.findFirst({ where: { empresaId, fecha, monto: monto(x.monto), categoria: x.gasto }, select: { id: true } });
        if (existe) continue;
        await tx.gasto.create({
          data: {
            empresaId, categoria: x.gasto, descripcion: String(x.nota ?? '').slice(0, 200) || x.gasto,
            monto: monto(x.monto), fecha, comprobante,
            proveedorId: await proveedorDe(String(x.ruc ?? ''), String(x.prov ?? '')),
            metodoPago: x.efectivo === true ? 'EFECTIVO' : 'TRANSFERENCIA',
            fijo: x.fijo !== undefined
          }
        });
        r.gastos++;
        continue;
      }

      /* El número con el que QUEDA la fila: si la compra trae el de su factura, manda ese.
       * Hay que calcularlo antes de buscar repetidos, o la segunda pasada no se reconoce
       * a sí misma y duplica la compra. */
      const numCompra = String(x.num ?? numero).slice(0, 40);
      const existe = await tx.compra.findFirst({ where: { empresaId, numero: numCompra, fecha }, select: { id: true } });
      if (existe) continue;
      const item = x.producto !== undefined ? porSku.get(String(x.producto)) : undefined;
      const compra = await tx.compra.create({
        data: {
          empresaId, numero: numCompra, fecha,
          subtotal: monto(x.monto), igv: '0.00', total: monto(x.monto),
          comprobante, estado: 'RECIBIDA',
          proveedorId: await proveedorDe(String(x.ruc ?? ''), String(x.prov ?? '')),
          metodoPago: x.efectivo === true ? 'EFECTIVO' : 'TRANSFERENCIA',
          // Bancarización: una factura de S/ 2 000 o más pagada en efectivo no da derecho al IGV
          notas: x.efectivo === true && x.monto >= 2000 && comprobante === 'FACTURA' ? 'Pagada en efectivo: revisar bancarización' : String(x.nota ?? '').slice(0, 200),
          ...(item !== undefined && typeof x.cant === 'number'
            ? { items: { create: [{ productoId: item, descripcion: String(x.nota ?? '').slice(0, 200) || 'Compra', cantidad: cantidad(x.cant), costoUnitario: monto(x.monto / (x.cant || 1)), total: monto(x.monto) }] } }
            : {})
        },
        select: { id: true }
      });
      r.compras++;

      if (x.debe === true) {
        await tx.cuentaPorPagar.create({ data: { empresaId, compraId: compra.id, monto: monto(x.monto), saldo: monto(x.monto), estado: 'PENDIENTE' } });
        r.porPagar++;
      } else if (esFecha(x.cobro)) {
        await tx.pago.create({ data: { empresaId, tipo: 'PAGO', monto: monto(x.monto), fecha: diaDe(x.cobro, mes), referenciaTipo: 'compra', referenciaId: compra.id } });
        r.pagos++;
      }
    }
  }

  return r;
}
