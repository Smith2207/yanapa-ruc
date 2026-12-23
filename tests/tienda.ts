/* La tienda pública: su enlace, qué sale y qué nunca sale.
 *
 * Uso: node --conditions=react-server tests/tienda.ts
 */
import { cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';
import { tiendas } from '../lib/marca.ts';

const { prisma, cerrar } = await levantarBase(54341);

console.log('\nLa tienda pública\n');

const bodega = await prisma.empresa.create({ data: { slug: 'bodega-rosa', nombre: 'Bodega Rosa', direccion: 'Jr. Puno 123' } });
const ferre = await prisma.empresa.create({ data: { slug: 'ferreteria-julio', nombre: 'Ferretería Julio' } });

const [arroz, aceite, oculto, sinPrecio, borrado] = await Promise.all([
  prisma.producto.create({ data: { empresaId: bodega.id, sku: 'B1', nombre: 'Arroz 5 kg', costo: '18.50', precio: '22.90', enTienda: true } }),
  prisma.producto.create({ data: { empresaId: bodega.id, sku: 'B2', nombre: 'Aceite 1 L', costo: '7.00', precio: '9.50', enTienda: true } }),
  prisma.producto.create({ data: { empresaId: bodega.id, sku: 'B3', nombre: 'Lo que no enseño', costo: '1.00', precio: '5.00', enTienda: false } }),
  prisma.producto.create({ data: { empresaId: bodega.id, sku: 'B4', nombre: 'Sin precio aún', costo: '1.00', precio: '0', enTienda: true } }),
  prisma.producto.create({ data: { empresaId: bodega.id, sku: 'B5', nombre: 'Dado de baja', costo: '1.00', precio: '3.00', enTienda: true, borradoEl: new Date() } })
]);
await prisma.producto.create({ data: { empresaId: ferre.id, sku: 'F1', nombre: 'Martillo', costo: '12.00', precio: '19.00', enTienda: true } });

await prisma.tienda.create({ data: { empresaId: bodega.id, slug: 'bodega-rosa', publicada: true, descripcion: 'Abarrotes en Juliaca', whatsapp: '951234567' } });

/* La misma consulta que hace la página pública. Si la página cambia y esta no, las
 * pruebas dejan de decir la verdad: por eso mira lo mismo, con los mismos filtros. */
const loQueSeVe = async (slug: string) =>
  prisma.tienda.findFirst({
    where: { slug, publicada: true, empresa: { borradoEl: null } },
    select: {
      empresa: {
        select: {
          nombre: true,
          productos: {
            where: { enTienda: true, activo: true, borradoEl: null, precio: { gt: 0 } },
            select: { sku: true }, orderBy: { sku: 'asc' }
          }
        }
      }
    }
  });

await prueba('La tienda enseña solo lo marcado, con precio y sin dar de baja', async () => {
  const t = await loQueSeVe('bodega-rosa');
  cierto(t !== null, 'la tienda publicada se encuentra');
  igual(t!.empresa.productos.map((p) => p.sku), ['B1', 'B2'], 'solo los marcados con precio');
});

await prueba('Lo que no se enseña no viaja a la página pública', async () => {
  const t = await loQueSeVe('bodega-rosa');
  const skus = t!.empresa.productos.map((p) => p.sku);
  for (const [sku, porque] of [['B3', 'no está marcado'], ['B4', 'no tiene precio'], ['B5', 'está dado de baja']]) {
    cierto(!skus.includes(sku!), `${sku} no debe salir: ${porque}`);
  }
});

await prueba('La tienda de un negocio nunca enseña productos de otro', async () => {
  const t = await loQueSeVe('bodega-rosa');
  const nombres = t!.empresa.productos.map((p) => p.sku);
  cierto(!nombres.includes('F1'), 'el martillo de la ferretería no puede salir en la bodega');
});

await prueba('Sin publicar, la tienda no existe para nadie', async () => {
  await prisma.tienda.update({ where: { empresaId: bodega.id }, data: { publicada: false } });
  igual(await loQueSeVe('bodega-rosa'), null, 'despublicada no se encuentra');

  // y lo guardado sigue ahí: despublicar no es borrar
  const t = await prisma.tienda.findUniqueOrThrow({ where: { empresaId: bodega.id } });
  igual(t.descripcion, 'Abarrotes en Juliaca', 'el texto sigue guardado');
  igual(t.whatsapp, '951234567', 'el WhatsApp sigue guardado');
  // Cuatro marcados: los dos que se ven, el que no tiene precio y el dado de baja.
  // Despublicar no desmarca ninguno; por eso al volver a publicar sale lo mismo.
  const cuantos = await prisma.producto.count({ where: { empresaId: bodega.id, enTienda: true } });
  igual(cuantos, 4, 'los productos marcados siguen marcados');

  await prisma.tienda.update({ where: { empresaId: bodega.id }, data: { publicada: true } });
});

await prueba('Dos negocios no pueden tener el mismo enlace', async () => {
  let fallo = '';
  try {
    await prisma.tienda.create({ data: { empresaId: ferre.id, slug: 'bodega-rosa', publicada: true } });
  } catch (e) {
    fallo = String((e as Error).message);
  }
  cierto(fallo !== '', 'la base debe rechazar el slug repetido');
});

await prueba('Un negocio borrado deja de tener tienda, aunque estuviera publicada', async () => {
  await prisma.empresa.update({ where: { id: bodega.id }, data: { borradoEl: new Date() } });
  igual(await loQueSeVe('bodega-rosa'), null, 'sin negocio no hay tienda');
  await prisma.empresa.update({ where: { id: bodega.id }, data: { borradoEl: null } });
});

await prueba('El patrón del enlace acepta lo razonable y rechaza lo peligroso', () => {
  for (const bueno of ['bodega-rosa', 'mi-tienda-2026', 'abc']) {
    cierto(tiendas.patron.test(bueno), `debería aceptar «${bueno}»`);
  }
  for (const malo of ['ab', '-empieza-mal', 'termina-mal-', 'CON MAYUS', 'con espacio', 'con/barra', '../../etc', 'a'.repeat(40)]) {
    cierto(!tiendas.patron.test(malo), `debería rechazar «${malo}»`);
  }
});

await prueba('El enlace que se copia es el que la tienda responde', () => {
  igual(tiendas.enlace('bodega-rosa'), '/tienda/bodega-rosa', 'camino sin origen');
  igual(tiendas.enlace('bodega-rosa', 'https://ejemplo.com'), 'https://ejemplo.com/tienda/bodega-rosa', 'con origen');
});

/* El prompt del sistema lo pide explícitamente, y es fácil de romper sin darse cuenta:
 * basta con seleccionar un campo de más en la consulta de la página pública. */
await prueba('La tienda no enseña stock, ni costos, ni margen', async () => {
  const fs = await import('node:fs');
  const { join } = await import('node:path');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const t = fs.readFileSync(join(RAIZ, 'app/tienda/[slug]/page.jsx'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
  for (const prohibido of ['costo', 'stock', 'margen', 'movimientos', 'ganancia']) {
    cierto(!new RegExp('\\b' + prohibido, 'i').test(t), `la página pública no puede nombrar «${prohibido}»`);
  }
});

/* Los precios de una página pública llevan sus dos decimales. El `miles()` del motor
 * viejo partía el número por el punto y pegaba un decimal suelto: S/ 9.50 salía
 * «S/ 9,5». Parece un error del negocio, y lo veía cualquiera. */
await prueba('Los precios de la tienda salen con sus dos decimales', async () => {
  const fs = await import('node:fs');
  const { join } = await import('node:path');
  const { RAIZ } = await import('./baseDePrueba.ts');
  const t = fs.readFileSync(join(RAIZ, 'app/tienda/[slug]/page.jsx'), 'utf8');
  cierto(!/\bmiles\b/.test(t.replace(/\/\*[\s\S]*?\*\//g, '')), 'la tienda no debe usar miles() para el dinero');

  const f = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  igual(f.format(9.5), '9.50', 'nueve con cincuenta');
  igual(f.format(22.9), '22.90', 'veintidós con noventa');
  igual(f.format(5), '5.00', 'cinco exactos');
  igual(f.format(1234.5), '1,234.50', 'con separador de miles');
});

await cerrar();
cerrarCon('tienda');
