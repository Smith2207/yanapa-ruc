/* La inteligencia del negocio: que ningún número aparezca de la nada.
 *
 * Lo que se vigila aquí no es que los cálculos sean bonitos, sino cuatro cosas de las
 * que depende que esto no se convierta en un oráculo:
 *
 *   1. Todo número trae las cuentas con las que salió, y esas cuentas dan ese número.
 *      Se comprueba de verdad: el valor del hallazgo tiene que aparecer en su `porque`.
 *   2. Con pocos datos no se calcula. Tres ventas no son un ritmo, y se dice.
 *   3. Una predicción nunca se presenta como un dato.
 *   4. Ningún consejo ejecuta nada.
 *
 * La primera parte no toca la base: `lib/inteligencia.ts` es pura a propósito. La
 * segunda sí la levanta, con dos empresas, porque lo que hay que comprobar de verdad es
 * que la inteligencia de un negocio se calcule SOLO con las filas de ese negocio: esta
 * pantalla lee de seis tablas, y cualquiera de ellas mal acotada mezcla dos empresas.
 *
 * Uso: node --conditions=react-server tests/inteligencia.ts
 */
import {
  consejos, duracionDelStock, MARGEN_FLACO, panorama, porProducto, proyectarMes,
  SUFICIENTE, type Hallazgo, type LineaVendida, type ParaConsejos
} from '../lib/inteligencia.ts';
import type { Ambito } from '../lib/permisos.ts';
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';

const linea = (x: Partial<LineaVendida> = {}): LineaVendida => ({
  productoId: '1', nombre: 'Arroz', cantidad: 1, precioUnitario: 10, costoUnitario: 6, costoDeHoy: 0, total: 10, ...x
});

/* El número que enseña un hallazgo tiene que estar escrito en sus cuentas. */
function cuentasCuadran(h: Hallazgo): boolean {
  if (h.valor === undefined) return true;
  const texto = h.porque.join(' ');
  const v = h.valor;
  // Se busca el número tal cual, y con separador de miles, que es como lo escribe `soles`
  const formas = [
    String(v),
    v.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
    v.toFixed(2),
    String(Math.round(v))
  ];
  return formas.some((f) => texto.includes(f));
}

/* El primer número del trozo, sin «S/», sin separador de miles y sin la unidad que venga
 * detrás. Quitar solo los símbolos no basta: «8 días» daba NaN y la comprobación se
 * saltaba la línea sin decir nada, que es la peor manera de fallar. */
function aNumero(x: string): number {
  const m = /-?\d[\d,]*(?:\.\d+)?/.exec(x.replace(/S\/|\s/g, ''));
  return m ? Number(m[0].replace(/,/g, '')) : NaN;
}

/* Y además, las cuentas tienen que SALIR.
 *
 * Que el número aparezca escrito no basta: si el hallazgo construye su explicación a
 * partir del mismo número que enseña, una cifra inflada queda citada en los dos sitios y
 * la mentira es consistente consigo misma. (Comprobado: inflar la proyección por 1.5 no
 * hacía saltar la comprobación de arriba.) Así que aquí se resuelve la aritmética que el
 * hallazgo enseña y se mira si da lo que dice que da. */
function laAritmeticaSale(h: Hallazgo): string | null {
  for (const linea of h.porque) {
    if (!linea.includes('=')) continue;
    const [izq, der] = linea.split('=') as [string, string];
    const esperado = aNumero(der);
    if (!Number.isFinite(esperado)) continue;
    // Se resuelve de izquierda a derecha, que es como está escrito
    const trozos = izq.split(/([÷×])/).map((x) => x.trim()).filter((x) => x !== '');
    let acum = aNumero(trozos[0] ?? '');
    if (!Number.isFinite(acum)) continue;
    for (let i = 1; i < trozos.length; i += 2) {
      const op = trozos[i];
      const n = aNumero(trozos[i + 1] ?? '');
      if (!Number.isFinite(n)) return null;
      acum = op === '÷' ? acum / n : acum * n;
    }
    // Margen por el redondeo de cada paso al escribirlo
    const holgura = Math.max(1, Math.abs(esperado) * 0.02);
    if (Math.abs(acum - esperado) > holgura) {
      return `«${linea.trim()}» no sale: da ${acum.toFixed(2)}`;
    }
  }
  return null;
}

const base: ParaConsejos = {
  duraciones: [], rentables: [], deudas: [], plataParada: 0,
  proyeccion: proyectarMes(1000, 20, 30)
};

/* ---------- 1. con pocos datos no se calcula ---------- */

await prueba('sin ventas en la ventana no dice cuánto dura el stock', () => {
  const d = duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 50, vendidas: 0, diasConVenta: 0 });
  igual(d.dias, null, 'no inventa días');
  cierto((d.falta ?? '').includes('no se ha vendido'), 'y dice por qué: ' + d.falta);
});

await prueba('con dos días de venta todavía no habla de ritmo', () => {
  const d = duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 50, vendidas: 40, diasConVenta: 2 });
  igual(d.dias, null, 'no da días aunque se vendió bastante');
  cierto((d.falta ?? '').includes('ritmo'), 'explica que no hay ritmo');
});

await prueba('con tres días sí, y la división es la que dice', () => {
  const d = duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 60, vendidas: 30, diasConVenta: 3 });
  igual(d.porDia, 1, '30 en 30 días es 1 al día');
  igual(d.dias, 60, '60 ÷ 1 = 60 días');
});

await prueba('a principio de mes no se proyecta el cierre', () => {
  const p = proyectarMes(500, 3, 31);
  igual(p.proyectado, null, 'no multiplica por diez una buena mañana');
  igual(p.vendido, 500, 'pero lo vendido sí lo dice: eso es un dato');
  cierto((p.falta ?? '').includes('3 días'), 'y dice cuántos días van');
});

await prueba('pasada la raya sí proyecta, con la cuenta a la vista', () => {
  const p = proyectarMes(1200, 12, 30);
  igual(p.proyectado, 3000, '1200 ÷ 12 × 30');
});

await prueba('la raya está donde dice SUFICIENTE, no en un número suelto', () => {
  igual(proyectarMes(100, SUFICIENTE.diasDelMes - 1, 30).proyectado, null, 'un día antes, no');
  cierto(proyectarMes(100, SUFICIENTE.diasDelMes, 30).proyectado !== null, 'justo en la raya, sí');
});

/* ---------- 2. el margen solo sobre lo que tiene costo ---------- */

await prueba('una línea sin costo no entra, y se cuenta', () => {
  const r = porProducto([
    linea({ costoUnitario: 6, total: 10, precioUnitario: 10 }),
    linea({ costoUnitario: 0, costoDeHoy: 0, total: 10, precioUnitario: 10 })
  ]);
  igual(r.length, 1, 'un producto');
  igual(r[0]!.lineasConCosto, 1, 'solo una línea sirvió');
  igual(r[0]!.lineasTotales, 2, 'de dos que hay');
  igual(r[0]!.ganancia, 4, 'la ganancia es solo la de la línea que sí tenía costo');
});

await prueba('sin costo propio usa el de hoy, que es lo que hace margenDelMes', () => {
  const r = porProducto([linea({ costoUnitario: 0, costoDeHoy: 7, precioUnitario: 10, total: 10 })]);
  igual(r[0]!.ganancia, 3, '10 − 7');
  igual(r[0]!.lineasConCosto, 1, 'y cuenta como calculada');
});

await prueba('ordena por lo que más ganancia deja, no por lo que más se vende', () => {
  const r = porProducto([
    linea({ productoId: '1', nombre: 'Fideos', cantidad: 100, precioUnitario: 2, costoUnitario: 1.9, total: 200 }),
    linea({ productoId: '2', nombre: 'Aceite', cantidad: 5, precioUnitario: 20, costoUnitario: 10, total: 100 })
  ]);
  igual(r[0]!.nombre, 'Aceite', 'vende menos pero deja más');
  igual(r[0]!.ganancia, 50, '5 × (20 − 10)');
});

/* ---------- 3. cada número con sus cuentas ---------- */

await prueba('todo hallazgo trae cuentas, y nunca vacías', () => {
  const d: ParaConsejos = {
    ...base,
    plataParada: 1500,
    rentables: porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 6, total: 100 })]),
    duraciones: [duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 3, vendidas: 30, diasConVenta: 10 })],
    deudas: [{ quien: 'Rosa', saldo: 50, dias: 60 }]
  };
  const todos = [...panorama(d), ...consejos(d)];
  cierto(todos.length > 0, 'hay hallazgos que revisar');
  for (const h of todos) {
    cierto(h.porque.length > 0, 'sin cuentas: ' + h.titulo);
    cierto(h.porque.every((x) => x.trim() !== ''), 'cuenta vacía en: ' + h.titulo);
  }
});

await prueba('el número que enseña está en sus cuentas', () => {
  const d: ParaConsejos = {
    ...base,
    plataParada: 1500,
    rentables: porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 6, total: 100 })]),
    duraciones: [duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 3, vendidas: 30, diasConVenta: 10 })],
    deudas: [{ quien: 'Rosa', saldo: 50, dias: 60 }],
    proyeccion: proyectarMes(1200, 12, 30)
  };
  for (const h of [...panorama(d), ...consejos(d)]) {
    // La plata parada se explica en palabras, no con una suma: es la única excepción
    if (h.titulo.includes('parado en mercadería')) continue;
    cierto(cuentasCuadran(h), 'el valor no aparece en sus cuentas: ' + h.titulo + ' → ' + h.porque.join(' | '));
    const mal = laAritmeticaSale(h);
    igual(mal, null, 'en «' + h.titulo + '»: ' + mal);
  }
});

/* ---------- 4. los grados no se mezclan ---------- */

await prueba('una proyección es predicción, nunca dato', () => {
  const con = panorama({ ...base, proyeccion: proyectarMes(1200, 12, 30) });
  const p = con.find((h) => h.titulo.includes('cerraría'));
  cierto(p !== undefined, 'está la proyección');
  igual(p!.grado, 'prediccion', 'y va marcada como predicción');
  cierto((p!.salvedad ?? '').length > 0, 'con su salvedad');
});

await prueba('lo vendido hasta hoy sí es dato', () => {
  const con = panorama({ ...base, proyeccion: proyectarMes(500, 3, 31) });
  const p = con.find((h) => h.titulo.includes('Llevas vendido'));
  igual(p!.grado, 'dato', 'es un dato: ya pasó');
});

await prueba('un margen calculado a medias es estimación, no dato', () => {
  const rentables = porProducto([
    linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 6, total: 100 }),
    linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 0, costoDeHoy: 0, total: 100 })
  ]);
  const h = panorama({ ...base, rentables }).find((x) => x.titulo.includes('más ganancia'));
  igual(h!.grado, 'estimacion', 'no cubre todas las ventas, así que es estimación');
  cierto((h!.salvedad ?? '').includes('1 de 2'), 'y dice sobre cuántas: ' + h!.salvedad);
});

await prueba('cuando sí cubre todo, es dato', () => {
  const rentables = porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 6, total: 100 })]);
  const h = panorama({ ...base, rentables }).find((x) => x.titulo.includes('más ganancia'));
  igual(h!.grado, 'dato', 'todas las ventas tenían costo');
});

/* ---------- 5. los consejos no ejecutan ---------- */

await prueba('ningún consejo hace nada: solo lleva a una pantalla', () => {
  const d: ParaConsejos = {
    ...base,
    duraciones: [duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 3, vendidas: 30, diasConVenta: 10 })],
    rentables: porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 9.5, total: 100 })]),
    deudas: [{ quien: 'Rosa', saldo: 50, dias: 60 }]
  };
  const lista = consejos(d);
  cierto(lista.length >= 3, 'salieron los tres tipos de consejo');
  for (const h of lista) {
    igual(h.grado, 'consejo', 'va marcado como consejo: ' + h.titulo);
    if (h.aDonde) {
      cierto(h.aDonde.href.startsWith('/app/'), 'lleva a una pantalla de la app: ' + h.aDonde.href);
      cierto(!/\?|=/.test(h.aDonde.href), 'y sin parámetros que disparen nada: ' + h.aDonde.href);
    }
  }
});

await prueba('avisa de lo que se acaba, con la división escrita', () => {
  const d = duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 3, vendidas: 30, diasConVenta: 10 });
  const h = consejos({ ...base, duraciones: [d] })[0]!;
  cierto(h.titulo.includes('Repón'), 'propone reponer');
  cierto(h.porque.some((x) => x.includes('÷')), 'y enseña la división: ' + h.porque.join(' | '));
  cierto((h.salvedad ?? '').includes('estimación'), 'avisa de que es estimación');
});

await prueba('no avisa de lo que no se está acabando', () => {
  const d = duracionDelStock({ productoId: '1', nombre: 'Arroz', unidad: 'kg', stock: 300, vendidas: 30, diasConVenta: 10 });
  igual(consejos({ ...base, duraciones: [d] }).length, 0, 'tiene para meses: no molesta');
});

await prueba('un margen flaco se avisa; uno sano, no', () => {
  const flaco = porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 9.5, total: 100 })]);
  const sano = porProducto([linea({ cantidad: 10, precioUnitario: 10, costoUnitario: 5, total: 100 })]);
  cierto(flaco[0]!.margen < MARGEN_FLACO, 'el flaco está por debajo de la raya');
  cierto(consejos({ ...base, rentables: flaco }).length === 1, 'se avisa del flaco');
  igual(consejos({ ...base, rentables: sano }).length, 0, 'del sano no');
});

await prueba('una deuda vieja se nombra con su gente y sus días', () => {
  const h = consejos({ ...base, deudas: [{ quien: 'Rosa', saldo: 50, dias: 60 }, { quien: 'Luis', saldo: 20, dias: 5 }] })[0]!;
  cierto(h.titulo.includes('Rosa'), 'nombra a quien debe desde hace tiempo');
  cierto(!h.porque.some((x) => x.includes('Luis')), 'y no mete al que debe de hace 5 días');
  igual(h.valor, 50, 'el total es solo el de las viejas');
});

/* ---------- 6. nada de esto pasa por un modelo ---------- */

await prueba('el módulo no importa ningún cliente de IA', async () => {
  const { readFileSync } = await import('node:fs');
  const { join } = await import('node:path');
  const { RAIZ } = await import('./baseDePrueba.ts');
  for (const f of ['lib/inteligencia.ts', 'lib/inteligenciaServidor.ts', 'app/app/inteligencia/page.tsx']) {
    const t = readFileSync(join(RAIZ, f), 'utf8');
    cierto(!/openai|anthropic|@google\/|generativeai|IA_API_KEY/i.test(t), 'hay rastro de un modelo en ' + f);
  }
});

/* ---------- 7. y que no se mezclen dos negocios ---------- */

const { prisma, cerrar } = await levantarBase(54339);
process.env['DATABASE_URL'] = `postgresql://postgres@127.0.0.1:54339/postgres`;
const { inteligencia } = await import('../lib/inteligenciaServidor.ts');
const { Rol } = await import('../lib/permisos.ts');

const HOY = new Date('2026-12-22T12:00:00Z');

async function sembrar(slug: string, nombre: string, producto: string, precio: number, costo: number) {
  const e = await prisma.empresa.create({ data: { slug, nombre } });
  const alm = await prisma.almacen.create({ data: { empresaId: e.id, nombre: 'Principal' } });
  const p = await prisma.producto.create({
    data: { empresaId: e.id, sku: slug + '-1', nombre: producto, unidad: 'und', precio, costo }
  });
  await prisma.movimientoInventario.create({
    data: { empresaId: e.id, productoId: p.id, almacenId: alm.id, tipo: 'ENTRADA', cantidad: 100, saldo: 100, costoUnitario: costo }
  });
  // Ventas en días distintos, para que haya ritmo del que fiarse
  for (let i = 1; i <= 5; i++) {
    const f = new Date(HOY); f.setDate(f.getDate() - i);
    const v = await prisma.venta.create({
      data: { empresaId: e.id, numero: 'V-' + i, fecha: f, total: precio * 2, subtotal: precio * 2 }
    });
    await prisma.ventaItem.create({
      data: { ventaId: v.id, productoId: p.id, descripcion: producto, cantidad: 2, precioUnitario: precio, costoUnitario: costo, total: precio * 2 }
    });
    await prisma.movimientoInventario.create({
      data: { empresaId: e.id, productoId: p.id, almacenId: alm.id, tipo: 'SALIDA', cantidad: 2, saldo: 0, referenciaTipo: 'venta', referenciaId: v.id }
    });
  }
  return e;
}

const uno = await sembrar('bodega-rosa', 'Bodega Rosa', 'Arroz', 10, 6);
const otro = await sembrar('ferreteria-julio', 'Ferretería Julio', 'Clavos', 50, 20);

/* Sin `as`: el tipo de Ambito es justo lo que tiene que avisar si la forma está mal.
 * La primera versión de esto llevaba un `as never` que se tragó una forma equivocada y
 * dejó que cinco pruebas reventaran en ejecución por algo que tsc sabía. */
const ambito = (id: bigint): Ambito => ({
  empresa: { id },
  rol: Rol.PROPIETARIO,
  plan: { id: 'impulso', modulos: ['inteligencia', 'finanzas', 'productos', 'ventas'] }
});

await prueba('la inteligencia de un negocio no nombra ni un producto del otro', async () => {
  const r = await inteligencia(ambito(uno.id), HOY);
  const texto = JSON.stringify(r);
  cierto(texto.includes('Arroz'), 'habla de lo suyo');
  cierto(!texto.includes('Clavos'), 'y no se le cuela lo de la ferretería');
  igual(r.rentables.length, 1, 'un solo producto, el suyo');
});

await prueba('y cada una saca sus propias cuentas, no las sumadas', async () => {
  const a = await inteligencia(ambito(uno.id), HOY);
  const b = await inteligencia(ambito(otro.id), HOY);
  igual(a.rentables[0]!.ganancia, 40, '5 ventas × 2 × (10 − 6)');
  igual(b.rentables[0]!.ganancia, 300, '5 ventas × 2 × (50 − 20)');
  cierto(a.rentables[0]!.nombre !== b.rentables[0]!.nombre, 'cada una la suya');
});

await prueba('la plata parada es la del propio almacén', async () => {
  const a = await inteligencia(ambito(uno.id), HOY);
  const parada = a.panorama.find((h) => h.titulo.includes('parado en mercadería'));
  // 100 entraron, 10 salieron en ventas, quedan 90 a S/ 6
  igual(parada!.valor, 540, '90 × 6');
});

await prueba('con cinco días de venta sí hay ritmo, y sale la duración', async () => {
  const a = await inteligencia(ambito(uno.id), HOY);
  const d = a.duraciones[0]!;
  cierto(d.dias !== null, 'se puede decir cuánto dura: ' + JSON.stringify(d));
  igual(d.stock, 90, 'el stock que de verdad queda');
});

await prueba('un negocio recién abierto recibe un aviso, no un informe de ceros', async () => {
  const vacia = await prisma.empresa.create({ data: { slug: 'recien-abierta', nombre: 'Recién abierta' } });
  const r = await inteligencia(ambito(vacia.id), HOY);
  cierto(r.sinDatos !== null, 'se le dice que todavía no hay nada');
  igual(r.consejos.length, 0, 'y no se le inventan consejos');
});

await cerrar();
cerrarCon('inteligencia');
