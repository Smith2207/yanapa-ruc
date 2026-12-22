/* Inteligencia del negocio: cuentas, no adivinanzas.
 *
 * ─── La escalera, que es lo que sostiene todo ───
 *
 * Cada cosa que se le dice a alguien sobre su negocio es de uno de cuatro tipos, y
 * confundirlos es la manera más fácil de mentir sin decir una sola mentira:
 *
 *   dato        Lo que pasó. Se cuenta de las filas. «Vendiste S/ 212.90 este mes.»
 *   estimacion  Lo que pasó, calculado con un supuesto. «Tu margen fue 31 %» ya es una
 *               estimación si una de cada tres ventas no guardó su costo.
 *   prediccion  Lo que pasaría si todo sigue igual. Nunca pasa todo igual.
 *   consejo     Qué conviene hacer. Es de quien lee, no de aquí: se explica y ya.
 *
 * Una predicción pintada como dato es lo que hace que alguien compre mercadería que no
 * va a vender. Por eso el grado viaja con cada hallazgo y la pantalla lo enseña.
 *
 * ─── Dos reglas más ───
 *
 * 1. Todo número trae `porque`: las cifras con las que se sacó, para que quien lo lea
 *    pueda rehacerlo a mano. Un número que no se puede comprobar no se enseña.
 *
 * 2. Con pocos datos no se calcula: se dice que faltan. Tres ventas no son una
 *    tendencia, y «te quedan 4 días de arroz» sacado de tres ventas es una cifra
 *    inventada con pinta de cálculo. `SUFICIENTE` dice dónde está esa raya y por qué.
 *
 * Aquí no entra ningún modelo de lenguaje. Los números salen de sumar filas, y esta
 * parte no toca la base: se prueba entera con datos de mentira.
 */

export type Grado = 'dato' | 'estimacion' | 'prediccion' | 'consejo';

export type Hallazgo = {
  grado: Grado;
  titulo: string;
  /** El número que importa, ya en soles o en días. */
  valor?: number;
  unidad?: 'soles' | 'dias' | 'unidades' | 'porcentaje';
  /** Las cifras de las que sale, para poder rehacerlo a mano. Nunca vacío. */
  porque: string[];
  /** Qué puede estar mal en este número. */
  salvedad?: string;
  /** Adónde ir a hacer algo. Esto NO lo hace: lo propone. */
  aDonde?: { href: string; texto: string };
};

/* Cuándo hay bastante para decir algo.
 *
 * Los dos números son un criterio, no una ley, y por eso están aquí arriba con su
 * motivo: un producto que se vendió en tres días distintos ya tiene un ritmo del que
 * fiarse a medias; con menos, lo que se calcule es ruido con dos decimales. */
export const SUFICIENTE = {
  /** Días distintos con venta de ese producto para hablar de su ritmo. */
  diasConVenta: 3,
  /** Días de historia mirados hacia atrás. */
  ventana: 30,
  /** Días del mes transcurridos para proyectar el mes entero. */
  diasDelMes: 10
} as const;

const redondear = (n: number, d = 2): number => Math.round(n * 10 ** d) / 10 ** d;
const soles = (n: number): string => 'S/ ' + redondear(n).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- qué producto te deja más ---------- */

export type LineaVendida = {
  productoId: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number;
  /** El costo que guardó la venta. 0 si no lo guardó. */
  costoUnitario: number;
  /** El costo de hoy del producto, para las ventas que no guardaron el suyo. */
  costoDeHoy: number;
  total: number;
};

export type ProductoRentable = {
  productoId: string;
  nombre: string;
  /** Ganancia de ese producto en el periodo. */
  ganancia: number;
  vendido: number;
  unidades: number;
  /** Margen sobre lo vendido, en porcentaje. */
  margen: number;
  /** De cuántas líneas se pudo calcular, de cuántas hay. */
  lineasConCosto: number;
  lineasTotales: number;
};

/* La ganancia por producto. Igual que `margenDelMes`: solo entra lo que tiene costo con
 * el que calcular, y se cuenta cuántas líneas quedaron fuera. Un margen que presume de
 * cubrir todo el negocio cuando cubre la mitad es peor que no dar margen. */
export function porProducto(lineas: readonly LineaVendida[]): ProductoRentable[] {
  const por = new Map<string, ProductoRentable>();
  for (const l of lineas) {
    let p = por.get(l.productoId);
    if (!p) {
      p = { productoId: l.productoId, nombre: l.nombre, ganancia: 0, vendido: 0, unidades: 0, margen: 0, lineasConCosto: 0, lineasTotales: 0 };
      por.set(l.productoId, p);
    }
    p.lineasTotales++;
    const costo = l.costoUnitario > 0 ? l.costoUnitario : l.costoDeHoy;
    if (costo <= 0) continue;
    p.lineasConCosto++;
    p.unidades += l.cantidad;
    p.vendido += l.total;
    p.ganancia += (l.precioUnitario - costo) * l.cantidad;
  }
  const lista = [...por.values()];
  for (const p of lista) {
    p.ganancia = redondear(p.ganancia);
    p.vendido = redondear(p.vendido);
    p.margen = p.vendido > 0 ? redondear((p.ganancia / p.vendido) * 100, 1) : 0;
  }
  return lista.sort((a, b) => b.ganancia - a.ganancia);
}

/* ---------- cuánto te dura lo que tienes ---------- */

export type RitmoProducto = {
  productoId: string;
  nombre: string;
  unidad: string;
  stock: number;
  /** Unidades vendidas en la ventana. */
  vendidas: number;
  /** En cuántos días DISTINTOS hubo venta. Es lo que dice si hay ritmo o hubo un golpe. */
  diasConVenta: number;
};

export type Duracion = {
  productoId: string;
  nombre: string;
  unidad: string;
  stock: number;
  /** Días que duraría al ritmo de la ventana. `null` si no hay con qué decirlo. */
  dias: number | null;
  /** Por qué no se puede decir, cuando `dias` es null. */
  falta?: string;
  porDia: number;
};

/* Cuánto dura el stock al ritmo de los últimos días.
 *
 * Es una ESTIMACIÓN, no un dato: supone que se seguirá vendiendo al mismo ritmo, y en
 * una bodega eso cambia con la quincena, la fiesta del pueblo y la lluvia. Cuando no hay
 * suficientes días con venta devuelve `dias: null` y dice qué falta, en vez de dividir
 * igualmente y soltar un número que parece saber algo. */
export function duracionDelStock(r: RitmoProducto, ventana = SUFICIENTE.ventana): Duracion {
  const base = { productoId: r.productoId, nombre: r.nombre, unidad: r.unidad, stock: redondear(r.stock, 3) };
  if (r.diasConVenta < SUFICIENTE.diasConVenta) {
    return {
      ...base, dias: null, porDia: 0,
      falta: r.diasConVenta === 0
        ? 'no se ha vendido en los últimos ' + ventana + ' días'
        : 'solo se vendió en ' + r.diasConVenta + (r.diasConVenta === 1 ? ' día' : ' días') + ' de los últimos ' + ventana + ': con eso no hay ritmo del que fiarse'
    };
  }
  const porDia = r.vendidas / ventana;
  if (porDia <= 0) return { ...base, dias: null, porDia: 0, falta: 'no se vendió nada en la ventana' };
  return { ...base, dias: Math.floor(r.stock / porDia), porDia: redondear(porDia, 3) };
}

/* ---------- si sigues así ---------- */

export type Proyeccion = {
  /** Lo vendido hasta hoy en el mes. Esto sí es un dato. */
  vendido: number;
  diasPasados: number;
  diasDelMes: number;
  /** Lo que daría el mes al ritmo de ahora. `null` si es muy pronto para decirlo. */
  proyectado: number | null;
  falta?: string;
};

/* Proyectar el mes. Con pocos días no se proyecta: a día 3, multiplicar por diez lo que
 * se lleva convierte una buena mañana en un mes récord, y alguien compra con eso. */
export function proyectarMes(vendido: number, diasPasados: number, diasDelMes: number): Proyeccion {
  const base = { vendido: redondear(vendido), diasPasados, diasDelMes };
  if (diasPasados < SUFICIENTE.diasDelMes) {
    return { ...base, proyectado: null, falta: 'van ' + diasPasados + (diasPasados === 1 ? ' día' : ' días') + ' del mes: muy pronto para decir cómo va a cerrar' };
  }
  if (vendido <= 0) return { ...base, proyectado: null, falta: 'todavía no hay ventas este mes' };
  return { ...base, proyectado: redondear((vendido / diasPasados) * diasDelMes) };
}

/* ---------- los consejos ---------- */

export type ParaConsejos = {
  duraciones: readonly Duracion[];
  rentables: readonly ProductoRentable[];
  /** Deudas sin cobrar, con sus días desde que nacieron. */
  deudas: readonly { quien: string; saldo: number; dias: number }[];
  /** Lo que hay parado en inventario, al costo. */
  plataParada: number;
  proyeccion: Proyeccion;
};

/** Margen por debajo del cual conviene mirar el precio. No es una regla: es un aviso. */
export const MARGEN_FLACO = 10;
/** Días a partir de los cuales una deuda al fiado ya es vieja. */
export const DEUDA_VIEJA = 30;
/** Días de stock por debajo de los cuales conviene reponer. */
export const POCOS_DIAS = 7;

/* Qué conviene mirar. Ninguno de estos hace nada: no cambia un precio, no encarga
 * mercadería, no manda un mensaje. Propone y enseña de dónde sale. Decidir es de quien
 * lleva el negocio, que es quien sabe si la semana que viene hay fiesta. */
export function consejos(d: ParaConsejos): Hallazgo[] {
  const lista: Hallazgo[] = [];

  // Lo que se va a acabar pronto
  const porAcabarse = d.duraciones
    .filter((x) => x.dias !== null && x.dias <= POCOS_DIAS)
    .sort((a, b) => (a.dias ?? 0) - (b.dias ?? 0));
  for (const x of porAcabarse.slice(0, 3)) {
    lista.push({
      grado: 'consejo',
      titulo: `Repón ${x.nombre}: te queda para ${x.dias} ${x.dias === 1 ? 'día' : 'días'}`,
      valor: x.dias ?? undefined,
      unidad: 'dias',
      porque: [
        `Tienes ${x.stock} ${x.unidad}`,
        `Vendes ${x.porDia} al día, según los últimos ${SUFICIENTE.ventana} días`,
        `${x.stock} ÷ ${x.porDia} = ${x.dias} días`
      ],
      salvedad: 'Es una estimación: supone que vas a seguir vendiendo al mismo ritmo.',
      aDonde: { href: '/app/compras/nueva', texto: 'Anotar una compra' }
    });
  }

  // Lo que deja muy poco
  const flacos = d.rentables.filter((p) => p.lineasConCosto > 0 && p.vendido > 0 && p.margen < MARGEN_FLACO);
  for (const p of flacos.slice(0, 2)) {
    lista.push({
      grado: 'consejo',
      titulo: `${p.nombre} te deja ${p.margen} % y quizá no lo sabías`,
      valor: p.margen,
      unidad: 'porcentaje',
      porque: [
        `Vendiste ${soles(p.vendido)} de ${p.nombre}`,
        `Te quedaron ${soles(p.ganancia)} después del costo`,
        `${soles(p.ganancia)} ÷ ${soles(p.vendido)} = ${p.margen} %`
      ],
      salvedad: p.lineasConCosto < p.lineasTotales
        ? `Calculado sobre ${p.lineasConCosto} de ${p.lineasTotales} ventas: las otras no guardaron su costo.`
        : 'Mira si el costo que tienes anotado es el de verdad antes de cambiar el precio.',
      aDonde: { href: '/app/productos', texto: 'Ver el producto' }
    });
  }

  // Lo que te deben desde hace mucho
  const viejas = d.deudas.filter((x) => x.dias >= DEUDA_VIEJA).sort((a, b) => b.dias - a.dias);
  if (viejas.length) {
    const total = redondear(viejas.reduce((a, x) => a + x.saldo, 0));
    const primera = viejas[0]!;
    lista.push({
      grado: 'consejo',
      titulo: viejas.length === 1
        ? `${primera.quien} te debe desde hace ${primera.dias} días`
        : `${viejas.length} personas te deben desde hace más de ${DEUDA_VIEJA} días`,
      valor: total,
      unidad: 'soles',
      porque: viejas.slice(0, 4).map((x) => `${x.quien}: ${soles(x.saldo)}, hace ${x.dias} días`),
      salvedad: 'Es plata tuya que está en la calle, no en tu caja.',
      aDonde: { href: '/app/clientes', texto: 'Ver quién te debe' }
    });
  }

  return lista;
}

/* Lo que se puede decir con seguridad, lo que se estima y lo que se proyecta, cada cosa
 * con su grado. Es lo que la pantalla pinta arriba, antes de los consejos. */
export function panorama(d: ParaConsejos): Hallazgo[] {
  const lista: Hallazgo[] = [];

  lista.push({
    grado: 'dato',
    titulo: 'Tienes parado en mercadería',
    valor: redondear(d.plataParada),
    unidad: 'soles',
    porque: ['Cada producto por lo que te costó, sumado'],
    salvedad: 'Al costo que tienes anotado, no a lo que lo venderías.'
  });

  const mejor = d.rentables.find((p) => p.ganancia > 0);
  if (mejor) {
    const parcial = mejor.lineasConCosto < mejor.lineasTotales;
    lista.push({
      grado: parcial ? 'estimacion' : 'dato',
      titulo: `Lo que más ganancia te deja: ${mejor.nombre}`,
      valor: mejor.ganancia,
      unidad: 'soles',
      porque: [
        `Vendiste ${soles(mejor.vendido)}`,
        `Te quedaron ${soles(mejor.ganancia)} después del costo`,
        `Eso es ${mejor.margen} % de lo que vendiste`
      ],
      ...(parcial
        ? { salvedad: `Sobre ${mejor.lineasConCosto} de ${mejor.lineasTotales} ventas: las demás no guardaron su costo, así que es una estimación.` }
        : {})
    });
  }

  const p = d.proyeccion;
  lista.push(
    p.proyectado === null
      ? {
          grado: 'dato',
          titulo: 'Llevas vendido este mes',
          valor: p.vendido,
          unidad: 'soles',
          porque: [`${p.diasPasados} ${p.diasPasados === 1 ? 'día' : 'días'} de ${p.diasDelMes}`],
          salvedad: p.falta
        }
      : {
          grado: 'prediccion',
          titulo: 'Si sigues a este ritmo, el mes cerraría en',
          valor: p.proyectado,
          unidad: 'soles',
          porque: [
            `Llevas ${soles(p.vendido)} en ${p.diasPasados} días`,
            `${soles(p.vendido)} ÷ ${p.diasPasados} × ${p.diasDelMes} = ${soles(p.proyectado)}`
          ],
          salvedad: 'Es una proyección, no una promesa: supone que el resto del mes va como lo que llevas.'
        }
  );

  return lista;
}
