/* Indexar el corpus del asistente: de `data/fragmentos.json` a la base.
 *
 *   Ensayo (no escribe nada):  npm run indexar
 *   De verdad:                 npm run indexar -- --aplicar
 *
 * La lógica vive en `lib/corpus.ts` y se prueba con datos de mentira en
 * `tests/corpus.ts`. Esto es solo el recorrido: un documento, una transacción.
 *
 * Se puede correr las veces que haga falta. Un documento se reconoce por su enlace;
 * si su texto cambió, cambia el hash y se vuelven a trocear SUS fragmentos, nada más.
 * Los slugs se conservan porque son lo que guardan las opiniones de la gente: si un
 * reindexado los cambiara, «esta respuesta me sirvió» quedaría apuntando a otra cosa.
 *
 * Los embeddings quedan nulos. No hay proveedor conectado y no se inventa uno: la
 * búsqueda por palabras clave funciona sin modelo, que es como funciona hoy.
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generado/prisma/client.ts';
import { agrupar, type FragmentoFuente } from '../lib/corpus.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const APLICAR = process.argv.includes('--aplicar');
const url = process.env['DATABASE_URL_UNPOOLED'] ?? process.env['DATABASE_URL'];
if (!url) { console.error('Falta DATABASE_URL_UNPOOLED'); process.exit(1); }

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });

console.log(APLICAR ? '— INDEXADO DE VERDAD —\n' : '— ENSAYO: no se escribe nada (añade -- --aplicar) —\n');

const semilla = JSON.parse(readFileSync(join(RAIZ, 'data/fragmentos.json'), 'utf8')) as {
  actualizado: string;
  fragmentos: FragmentoFuente[];
};
const docs = agrupar(semilla.fragmentos);
console.log(`semilla del ${semilla.actualizado}: ${semilla.fragmentos.length} fragmentos en ${docs.length} documentos\n`);

let nuevos = 0, actualizados = 0, iguales = 0, fragmentos = 0;

for (const doc of docs) {
  const antes = await prisma.documentoSunat.findFirst({
    where: { url: doc.url },
    select: { id: true, hash: true, _count: { select: { fragmentos: true } } }
  });

  if (antes && antes.hash === doc.hash) {
    iguales++;
    console.log(`  = ${doc.entidad.padEnd(11)} ${doc.titulo.slice(0, 54)} (${antes._count.fragmentos})`);
    continue;
  }

  const que = antes ? 'cambió' : 'nuevo';
  console.log(`  ${antes ? '~' : '+'} ${doc.entidad.padEnd(11)} ${doc.titulo.slice(0, 54)} (${doc.fragmentos.length}) ${que}`);
  fragmentos += doc.fragmentos.length;
  if (antes) actualizados++; else nuevos++;

  if (!APLICAR) continue;

  /* Todo el documento en una transacción: o queda entero con sus fragmentos nuevos, o
   * se queda como estaba. A medias sería un documento sin fragmentos, que para el
   * buscador es un documento que no responde nada. */
  await prisma.$transaction(async (tx) => {
    const id = antes
      ? (await tx.documentoSunat.update({
          where: { id: antes.id },
          data: { titulo: doc.titulo, entidad: doc.entidad, hash: doc.hash, baseLegal: doc.baseLegal, activo: true },
          select: { id: true }
        })).id
      : (await tx.documentoSunat.create({
          data: { titulo: doc.titulo, entidad: doc.entidad, url: doc.url, hash: doc.hash, baseLegal: doc.baseLegal },
          select: { id: true }
        })).id;

    // Se trocea de nuevo entero: mantener a mano qué fragmento cambió es más frágil
    if (antes) await tx.fragmentoSunat.deleteMany({ where: { documentoId: id } });
    await tx.fragmentoSunat.createMany({
      data: doc.fragmentos.map((f) => ({
        documentoId: id, orden: f.orden, slug: f.slug, titulo: f.titulo,
        accion: f.accion, texto: f.texto, claves: f.claves, tokens: f.tokens
      }))
    });
  });
}

console.log(`\nnuevos ${nuevos} · cambiados ${actualizados} · iguales ${iguales} · fragmentos escritos ${APLICAR ? fragmentos : 0}`);
if (!APLICAR) console.log('\nEnsayo: no se escribió nada. Para hacerlo: npm run indexar -- --aplicar');
console.log('\nEmbeddings: ninguno. No hay proveedor conectado; la búsqueda va por palabras clave.');

await prisma.$disconnect();
