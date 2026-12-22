/* El asistente tributario: que conteste con documentos, o que no conteste.
 *
 * Lo que de verdad se vigila aquí no es que acierte, sino que NO PUEDA INVENTARSE una
 * norma. Tres propiedades, y las tres se comprueban contra el corpus entero:
 *
 *   1. Si dice que encontró algo, hay cita con enlace. Siempre.
 *   2. El texto que devuelve está guardado tal cual en el corpus. No redacta.
 *   3. Si no encuentra respaldo, lo dice y no rellena el hueco.
 *
 * Las tablas del corpus se crean aquí a mano porque la migración 008 pide pgvector y
 * pglite no lo trae, así que se salta: se replican sin la columna `embedding`, que hoy
 * está nula de todos modos. Así el camino de la base se prueba de verdad y no se da por
 * bueno porque compile.
 *
 * Uso: node --conditions=react-server tests/asistente.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, cerrarCon, cierto, igual, levantarBase, prueba } from './baseDePrueba.ts';
import { agrupar, aplanar, contarTokens, entidadDe, huellaDe, type FragmentoFuente } from '../lib/corpus.ts';

const PUERTO = 54338;
const { prisma, cerrar } = await levantarBase(PUERTO);
process.env['DATABASE_URL'] = `postgresql://postgres@127.0.0.1:${PUERTO}/postgres`;
// Que no haya proveedor es el estado real; se fija aquí para que la prueba no dependa del entorno
delete process.env['IA_PROVEEDOR'];
delete process.env['IA_API_KEY'];
delete process.env['EMBEDDINGS_MODELO'];

const semilla = JSON.parse(readFileSync(join(RAIZ, 'data/fragmentos.json'), 'utf8')) as {
  fragmentos: FragmentoFuente[];
  enlace_sunat: string;
};

console.log('\nEl asistente tributario\n');

/* ---------- 1. la forma del corpus, sin base ---------- */

await prueba('De qué entidad es cada documento, por su dominio', async () => {
  igual(entidadDe('https://www.sunat.gob.pe/legislacion/x.pdf'), 'SUNAT', 'sunat.gob.pe');
  igual(entidadDe('https://orientacion.sunat.gob.pe/3100'), 'SUNAT', 'un subdominio de sunat');
  igual(entidadDe('https://busquedas.elperuano.pe/dispositivo/NL/1'), 'El Peruano', 'el diario oficial');
  igual(entidadDe('https://www.gob.pe/280'), 'gob.pe', 'el portal del Estado');
  // Lo que no se reconoce se queda con su dominio: adivinar sería peor
  igual(entidadDe('https://ejemplo.com/x'), 'ejemplo.com', 'un dominio cualquiera');
  igual(entidadDe('no es una url'), 'Desconocida', 'y lo que ni siquiera es una dirección');
});

await prueba('La huella cambia si cambia el texto, no si cambian las claves', async () => {
  igual(huellaDe(['uno', 'dos']), huellaDe(['uno', 'dos']), 'el mismo texto, la misma huella');
  cierto(huellaDe(['uno', 'dos']) !== huellaDe(['uno', 'DOS']), 'otro texto, otra huella');
  cierto(huellaDe(['uno', 'dos']) !== huellaDe(['dos', 'uno']), 'el orden también cuenta');
});

await prueba('Agrupar junta por documento y numera los fragmentos', async () => {
  const falsos: FragmentoFuente[] = [
    { id: 'a', claves: ['x'], texto: 'Primero', fuente: 'Doc uno', url: 'https://www.gob.pe/1', titulo: '¿A?' },
    { id: 'b', claves: ['y'], texto: 'Segundo', fuente: 'Doc uno', url: 'https://www.gob.pe/1', titulo: '¿B?', accion: 'regimen' },
    { id: 'c', claves: ['z'], texto: 'Tercero', fuente: 'Doc dos', url: 'https://www.sunat.gob.pe/2', titulo: '¿C?' }
  ];
  const docs = agrupar(falsos);
  igual(docs.length, 2, 'dos documentos');
  igual(docs[0]!.fragmentos.map((f) => f.orden), [0, 1], 'numerados desde cero dentro de su documento');
  igual(docs[1]!.fragmentos.map((f) => f.orden), [0], 'y cada documento empieza de cero');
  igual(docs[0]!.entidad, 'gob.pe', 'con su entidad');
  igual(docs[1]!.entidad, 'SUNAT', 'cada uno la suya');
  igual(docs[0]!.fragmentos[1]!.accion, 'regimen', 'la acción se conserva');
  igual(docs[0]!.fragmentos[0]!.accion, '', 'y la que no hay queda vacía, no inventada');
  // La base legal no se deduce de la dirección: si el documento no la trae, va vacía
  igual(docs[0]!.baseLegal, '', 'la base legal no se inventa');
  igual(contarTokens('  dos   palabras '), 2, 'contar palabras no se marea con los espacios');
});

await prueba('Indexar dos veces da exactamente lo mismo', async () => {
  /* Si no fuera así, cada reindexado creería que todo cambió y volvería a trocear el
   * corpus entero, perdiendo de vista qué cambió de verdad. */
  const a = agrupar(semilla.fragmentos).map((d) => d.url + ':' + d.hash).sort();
  const b = agrupar(semilla.fragmentos).map((d) => d.url + ':' + d.hash).sort();
  igual(a, b, 'las mismas huellas');
});

await prueba('Aplanar devuelve lo que el buscador espera, sin perder nada', async () => {
  const vuelta = aplanar(agrupar(semilla.fragmentos));
  igual(vuelta.length, semilla.fragmentos.length, 'ni un fragmento de menos');
  igual(new Set(vuelta.map((f) => f.id)).size, semilla.fragmentos.length, 'los ids siguen siendo únicos');
  const perdidos = semilla.fragmentos.filter((f) => !vuelta.some((v) => v.id === f.id && v.texto === f.texto && v.url === f.url));
  igual(perdidos.map((f) => f.id), [], 'fragmentos que cambiaron al ir y volver');
});

/* ---------- 2. el asistente, con el corpus de la semilla ---------- */

const A = await import('../lib/asistenteServidor.ts');
const TEXTOS = new Set(semilla.fragmentos.map((f) => f.texto));

await prueba('No hay proveedor de IA ni embeddings, y se dice', async () => {
  /* Si esto empezara a dar true sin que nadie haya conectado nada, querría decir que
   * alguien escribió una clave en el código. */
  cierto(!A.hayGenerador(), 'ningún generador conectado');
  cierto(!A.hayEmbeddings(), 'ningún modelo de embeddings');
});

await prueba('Responde una pregunta que sí sabe, con su enlace', async () => {
  const r = await A.preguntar('¿Hasta cuánto puedo vender en el Nuevo RUS?');
  cierto(r.encontrado, 'la encontró');
  cierto(r.cita !== null, 'con cita');
  cierto(/^https:\/\//.test(r.cita!.url), 'y la cita lleva un enlace de verdad: ' + r.cita!.url);
  cierto(r.texto.includes('96'), 'y el texto es el del documento: ' + r.texto.slice(0, 60));
  igual(r.modo, 'estricto', 'en modo estricto');
});

await prueba('NUNCA contesta sin cita: las treinta preguntas del corpus', async () => {
  /* La propiedad que sostiene todo lo demás. Si una sola respuesta saliera sin enlace,
   * sería una afirmación sobre impuestos que nadie puede comprobar. */
  const sinCita: string[] = [];
  for (const f of semilla.fragmentos) {
    const r = await A.preguntar(f.titulo);
    if (r.encontrado && (!r.cita || !r.cita.url)) sinCita.push(f.id);
  }
  igual(sinCita, [], 'respuestas afirmadas sin enlace que las respalde');
});

await prueba('El texto que devuelve está guardado tal cual: no lo redacta', async () => {
  /* La otra mitad: aunque hubiera cita, si el texto no fuera el del documento, la cita
   * estaría respaldando algo que el documento no dice. */
  const inventados: string[] = [];
  for (const f of semilla.fragmentos) {
    const r = await A.preguntar(f.titulo);
    if (!r.encontrado) continue;
    // El motor une los montos con espacio fino para que no se partan de renglón
    const limpio = r.texto.replace(/\u00a0/g, ' ');
    const estaGuardado = [...TEXTOS].some((t) => t.replace(/\u00a0/g, ' ') === limpio);
    if (!estaGuardado) inventados.push(f.id + ': ' + r.texto.slice(0, 50));
  }
  igual(inventados, [], 'textos que no salen de ningún documento guardado');
});

await prueba('Lo que no sabe, lo dice, y no se lo inventa', async () => {
  for (const q of ['¿Cómo preparo un ceviche?', '¿Quién ganó el partido de ayer?', '¿Cuál es la capital de Francia?']) {
    const r = await A.preguntar(q);
    cierto(!r.encontrado, 'no contesta: ' + q);
    igual(r.cita, null, 'y sin cita, porque no hay nada que citar: ' + q);
  }
});

await prueba('Una pregunta tributaria que el corpus no cubre tampoco se rellena', async () => {
  /* Esta es la peligrosa: suena a lo que el asistente sabe, así que la tentación de
   * contestar «más o menos» es máxima. Con impuestos, «más o menos» es una multa. */
  const r = await A.preguntar('¿Cuánto es la tasa del impuesto selectivo al consumo para cerveza artesanal?');
  if (r.encontrado) {
    cierto(r.cita !== null, 'si contesta, que sea con documento');
    const limpio = r.texto.replace(/\u00a0/g, ' ');
    cierto([...TEXTOS].some((t) => t.replace(/\u00a0/g, ' ') === limpio), 'y con texto guardado, no redactado');
  } else {
    cierto(/no encontré|no tengo/i.test(r.texto), 'lo dice claro: ' + r.texto.slice(0, 70));
  }
});

await prueba('Una pregunta vacía no se trata como una pregunta', async () => {
  for (const q of ['', '  ', '¿?']) {
    const r = await A.preguntar(q);
    cierto(!r.encontrado, 'no inventa respuesta para «' + q + '»');
    igual(r.cita, null, 'ni cita');
  }
});

await prueba('Ofrece preguntas que sí sabe responder', async () => {
  const lista = await A.preguntasQueSabe(5);
  igual(lista.length, 5, 'ofrece cinco');
  // Y cada una tiene que funcionar de verdad: ofrecer algo que no responde sería peor que no ofrecer
  for (const p of lista) {
    const r = await A.preguntar(p.titulo);
    cierto(r.encontrado && r.cita !== null, 'la pregunta ofrecida se responde: ' + p.titulo);
  }
});

/* ---------- 3. el mismo asistente, con el corpus en la base ---------- */

/* Las dos tablas, sin la columna `embedding`: la migración 008 la trae con pgvector y
 * pglite no lo tiene. Hoy esa columna está nula en todas las filas, así que su ausencia
 * no cambia nada de lo que se prueba aquí. */
await prisma.$executeRawUnsafe(`
  CREATE TABLE documentos_sunat (
    id BIGSERIAL PRIMARY KEY, titulo TEXT NOT NULL, entidad TEXT NOT NULL DEFAULT 'SUNAT',
    url TEXT NOT NULL, base_legal TEXT NOT NULL DEFAULT '', publicado DATE,
    descargado DATE NOT NULL DEFAULT CURRENT_TIMESTAMP, vigencia_desde DATE, vigencia_hasta DATE,
    hash TEXT NOT NULL DEFAULT '', activo BOOLEAN NOT NULL DEFAULT true)`);
await prisma.$executeRawUnsafe(`
  CREATE TABLE fragmentos_sunat (
    id BIGSERIAL PRIMARY KEY,
    documento_id BIGINT NOT NULL REFERENCES documentos_sunat(id) ON DELETE CASCADE,
    orden INTEGER NOT NULL, slug TEXT NOT NULL DEFAULT '', titulo TEXT NOT NULL DEFAULT '',
    accion TEXT NOT NULL DEFAULT '', texto TEXT NOT NULL, claves TEXT[], tokens INTEGER NOT NULL DEFAULT 0)`);

// Se indexa con la misma lógica que `tools/indexar.ts`
for (const doc of agrupar(semilla.fragmentos)) {
  const d = await prisma.documentoSunat.create({
    data: { titulo: doc.titulo, entidad: doc.entidad, url: doc.url, hash: doc.hash, baseLegal: doc.baseLegal },
    select: { id: true }
  });
  await prisma.fragmentoSunat.createMany({
    data: doc.fragmentos.map((f) => ({
      documentoId: d.id, orden: f.orden, slug: f.slug, titulo: f.titulo,
      accion: f.accion, texto: f.texto, claves: f.claves, tokens: f.tokens
    }))
  });
}
A.olvidarCorpus();

await prueba('Con el corpus en la base, el asistente lo lee de ahí', async () => {
  const e = await A.estadoDelCorpus();
  igual(e.origen, 'base', 'lee de la base');
  igual(e.fragmentos, semilla.fragmentos.length, 'con todos los fragmentos');
  igual(e.conEmbedding, 0, 'y ninguno con embedding, que es la verdad');
  cierto(!e.generador, 'sin generador');
});

await prueba('La base y la semilla contestan LO MISMO a las mismas preguntas', async () => {
  /* Dos caminos para el mismo corpus son dos sitios donde las respuestas pueden
   * separarse. Si un día se separan, nadie lo notaría salvo esta prueba: el buscador
   * tiene que ser el mismo, venga el corpus de donde venga. */
  const desdeBase = new Map<string, string>();
  for (const f of semilla.fragmentos) {
    const r = await A.preguntar(f.titulo);
    desdeBase.set(f.id, (r.encontrado ? 'SÍ:' + r.texto + '|' + r.cita!.url : 'NO'));
  }

  // Y ahora con la semilla, vaciando la base
  await prisma.$executeRawUnsafe('DELETE FROM fragmentos_sunat');
  await prisma.$executeRawUnsafe('DELETE FROM documentos_sunat');
  A.olvidarCorpus();
  igual((await A.estadoDelCorpus()).origen, 'semilla', 'ahora lee de la semilla');

  const distintas: string[] = [];
  for (const f of semilla.fragmentos) {
    const r = await A.preguntar(f.titulo);
    const ahora = r.encontrado ? 'SÍ:' + r.texto + '|' + r.cita!.url : 'NO';
    if (ahora !== desdeBase.get(f.id)) distintas.push(f.id);
  }
  igual(distintas, [], 'preguntas que se contestan distinto según de dónde salga el corpus');
});

await prueba('Si la base se cae, el asistente sigue contestando', async () => {
  /* Que la base falle no puede dejar sin respuesta a quien pregunta cuándo declara.
   * Se simula tirando la tabla: cargar() tiene que caer en la semilla, no reventar. */
  await prisma.$executeRawUnsafe('DROP TABLE fragmentos_sunat');
  await prisma.$executeRawUnsafe('DROP TABLE documentos_sunat');
  A.olvidarCorpus();
  const r = await A.preguntar('¿Hasta cuánto puedo vender en el Nuevo RUS?');
  cierto(r.encontrado, 'sigue respondiendo');
  cierto(r.cita !== null, 'y con su cita');
  igual(r.deDonde, 'semilla', 'desde la semilla');
});

await cerrar();
cerrarCon('asistente');
