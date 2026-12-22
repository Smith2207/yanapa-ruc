/* El asistente tributario, en el servidor. Modo estricto: responde con documentos o no responde.
 *
 * ─── Por qué esto no puede inventarse una norma ───
 *
 * No es que se le pida que no invente: es que no tiene con qué. Lo único que devuelve
 * cuando encuentra algo es el TEXTO GUARDADO de un fragmento, copiado de un documento
 * oficial, con el enlace al lado. No hay ningún paso donde se redacte, se resuma ni se
 * complete. Un modelo de lenguaje que redactara la respuesta podría equivocarse en una
 * tasa o en una fecha y sonaría igual de seguro; esto no puede, porque no escribe.
 *
 * De ahí que `encontrado: false` sea una respuesta normal y no un fallo. Decir «esto no
 * lo tengo» es correcto. Rellenar el hueco sería lo incorrecto, y a quien pregunta
 * cuánto tiene que pagar le costaría dinero.
 *
 * ─── El modo general, que todavía no existe ───
 *
 * El documento pide dos modos: estricto (con citas) y general. El general necesita un
 * proveedor de IA, y no hay ninguno conectado: `IA_PROVEEDOR` e `IA_API_KEY` están
 * documentadas en ARQUITECTURA.md y vacías. `hayGenerador()` dice la verdad sobre eso y
 * la pantalla lo enseña. No se simula: un modo general fingido sería texto inventado con
 * aspecto de respuesta oficial, que es lo peor que puede hacer esto.
 *
 * ─── De dónde sale el corpus ───
 *
 * De la base (`documentos_sunat` + `fragmentos_sunat`) y, si está vacía o no contesta,
 * de `data/fragmentos.json`, que es la semilla. Igual que con los planes: que la base
 * falle no puede dejar sin asistente a quien pregunta. El buscador es el mismo en los
 * dos casos —el de `lib/engine.js`, que ya estaba probado— porque dos buscadores
 * distintos darían dos respuestas distintas a la misma pregunta y nadie lo notaría.
 */
import 'server-only';
import Y from './engine.js';
import type { Asistente } from './engine.js';
import semilla from '../data/fragmentos.json' with { type: 'json' };
import { aplanar, type ParaBuscar } from './corpus.ts';
import { prisma } from './prisma.ts';

export type Cita = {
  /** Cómo se llama el documento: «Cuadro de regímenes tributarios (SUNAT en gob.pe)». */
  fuente: string;
  /** El enlace, para que quien lo lea pueda comprobarlo él mismo. */
  url: string;
  entidad: string;
};

export type Respuesta = {
  encontrado: boolean;
  /** Si `encontrado`, el texto del fragmento tal cual. Si no, la frase que dice que no. */
  texto: string;
  /** Nunca es null cuando `encontrado` es true. Una respuesta sin fuente no sale de aquí. */
  cita: Cita | null;
  slug: string | null;
  accion: string | null;
  parecidas: { slug: string; titulo: string }[];
  /** Siempre 'estricto' mientras no haya proveedor de IA conectado. */
  modo: 'estricto';
  deDonde: Origen;
};

export type Origen = 'base' | 'semilla';

const VIGENCIA = 5 * 60 * 1000;
type Cargado = { asistente: Asistente; origen: Origen; entidades: Map<string, string>; fragmentos: ParaBuscar[] };
let cache: (Cargado & { cuando: number }) | null = null;

/** Vacía la caché del corpus. La llama quien reindexa. */
export function olvidarCorpus(): void {
  cache = null;
}

/** ¿Hay un proveedor de IA conectado? Hoy no. No se finge que sí. */
export function hayGenerador(): boolean {
  return Boolean(process.env['IA_PROVEEDOR']?.trim() && process.env['IA_API_KEY']?.trim());
}

/** ¿Hay un modelo de embeddings? Mientras no, la búsqueda va por palabras clave. */
export function hayEmbeddings(): boolean {
  return Boolean(process.env['EMBEDDINGS_MODELO']?.trim() && process.env['IA_API_KEY']?.trim());
}

const ENLACE = (semilla as { enlace_sunat: string }).enlace_sunat;

function deLaSemilla(): { fragmentos: ParaBuscar[]; entidades: Map<string, string> } {
  const fragmentos = (semilla as { fragmentos: ParaBuscar[] }).fragmentos;
  // La semilla no guarda la entidad: se deduce del enlace, igual que al indexar
  const entidades = new Map<string, string>();
  return { fragmentos, entidades };
}

async function deLaBase(): Promise<{ fragmentos: ParaBuscar[]; entidades: Map<string, string> } | null> {
  const docs = await prisma.documentoSunat.findMany({
    where: { activo: true },
    orderBy: { id: 'asc' },
    select: {
      titulo: true, url: true, entidad: true,
      fragmentos: {
        orderBy: { orden: 'asc' },
        select: { slug: true, titulo: true, accion: true, texto: true, claves: true, orden: true, tokens: true }
      }
    }
  });
  if (!docs.length) return null;

  const fragmentos = aplanar(
    docs.map((d) => ({
      titulo: d.titulo, entidad: d.entidad, url: d.url, baseLegal: '', hash: '',
      fragmentos: d.fragmentos.map((f) => ({
        slug: f.slug, titulo: f.titulo, accion: f.accion, texto: f.texto,
        claves: f.claves, tokens: f.tokens, orden: f.orden
      }))
    }))
  );
  if (!fragmentos.length) return null;

  const entidades = new Map(docs.map((d) => [d.url, d.entidad]));
  return { fragmentos, entidades };
}

async function cargar(): Promise<Cargado> {
  if (cache && Date.now() - cache.cuando < VIGENCIA) return cache;

  let fragmentos: ParaBuscar[];
  let entidades: Map<string, string>;
  let origen: Origen;
  try {
    const base = await deLaBase();
    if (base) {
      ({ fragmentos, entidades } = base);
      origen = 'base';
    } else {
      // La base está, pero el corpus no se ha indexado todavía
      ({ fragmentos, entidades } = deLaSemilla());
      origen = 'semilla';
    }
  } catch (e) {
    console.error('asistente: se usa la semilla ·', (e as Error).message);
    ({ fragmentos, entidades } = deLaSemilla());
    origen = 'semilla';
  }

  const asistente = Y.crearAsistente({ fragmentos, enlace_sunat: ENLACE });
  cache = { asistente, origen, entidades, fragmentos, cuando: Date.now() };
  return cache;
}

/* La frase de cuando no hay nada que decir. Se escribe aquí, entera, para que se vea:
 * no promete buscar más, no sugiere que quizá exista la respuesta, y manda a quien sí
 * puede responder. */
const SIN_RESPALDO =
  'No encontré respaldo suficiente en los documentos que tengo para responder eso. ' +
  'No voy a contestarte de memoria: en impuestos, una respuesta inventada te puede costar una multa. ' +
  'Pregúntale a SUNAT o a un contador.';

/**
 * Responder en modo estricto. O sale un documento con su enlace, o sale que no se sabe.
 *
 * Nunca devuelve `encontrado: true` sin cita: esa combinación no se puede construir
 * desde aquí, y hay una prueba que lo comprueba contra las treinta preguntas del corpus.
 */
export async function preguntar(pregunta: string): Promise<Respuesta> {
  const texto = (pregunta ?? '').trim();
  const { asistente, origen, entidades } = await cargar();

  const base = { modo: 'estricto' as const, deDonde: origen };

  if (texto.length < 3) {
    return { ...base, encontrado: false, texto: 'Escribe tu pregunta y te busco en los documentos.', cita: null, slug: null, accion: null, parecidas: [] };
  }

  const r = asistente.responder(texto);

  /* La condición de salida: hay respuesta SOLO si el buscador encontró un fragmento Y
   * ese fragmento trae enlace. Sin enlace no hay cita, y sin cita no se contesta, por
   * mucho que el buscador crea que acertó. */
  if (!r.encontrado || !r.url || !r.id) {
    return {
      ...base,
      encontrado: false,
      texto: r.encontrado ? SIN_RESPALDO : r.texto || SIN_RESPALDO,
      cita: null,
      slug: null,
      accion: r.accion ?? null,
      parecidas: []
    };
  }

  return {
    ...base,
    encontrado: true,
    texto: r.texto,
    cita: { fuente: r.fuente, url: r.url, entidad: entidades.get(r.url) ?? entidadDeEnlace(r.url) },
    slug: r.id,
    accion: r.accion ?? null,
    parecidas: r.parecidas.map((p) => ({ slug: p.id, titulo: p.titulo }))
  };
}

/* Se repite lo de corpus.ts a propósito en vez de importarlo: aquel es la forma de
 * indexar y este es el camino de la semilla, que no pasa por indexar. Si un día se
 * separan, el que manda es el de corpus.ts. */
function entidadDeEnlace(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host === 'sunat.gob.pe' || host.endsWith('.sunat.gob.pe')) return 'SUNAT';
    if (host === 'elperuano.pe' || host.endsWith('.elperuano.pe')) return 'El Peruano';
    if (host === 'gob.pe' || host.endsWith('.gob.pe')) return 'gob.pe';
    return host;
  } catch { return 'Desconocida'; }
}

export type EstadoCorpus = {
  origen: Origen;
  documentos: number;
  fragmentos: number;
  conEmbedding: number;
  generador: boolean;
  embeddings: boolean;
};

/** En qué estado está el corpus. Lo enseña el panel del sistema. */
export async function estadoDelCorpus(): Promise<EstadoCorpus> {
  const { origen } = await cargar();
  const comun = { origen, generador: hayGenerador(), embeddings: hayEmbeddings() };

  if (origen === 'semilla') {
    const { fragmentos: f } = await cargar();
    return { ...comun, documentos: new Set(f.map((x) => x.url)).size, fragmentos: f.length, conEmbedding: 0 };
  }

  const [documentos, fragmentos, conEmbedding] = await Promise.all([
    prisma.documentoSunat.count({ where: { activo: true } }),
    prisma.fragmentoSunat.count(),
    /* `embedding` es de un tipo que Prisma no modela, así que se cuenta a mano.
     * Hoy da 0 siempre: no hay proveedor que los calcule. */
    prisma.$queryRaw<{ n: bigint }[]>`SELECT count(*)::bigint AS n FROM fragmentos_sunat WHERE embedding IS NOT NULL`
      .then((r) => Number(r[0]?.n ?? 0))
      .catch(() => 0)
  ]);
  return { ...comun, documentos, fragmentos, conEmbedding };
}

/* Las preguntas que el corpus sí sabe responder.
 *
 * Ofrecerlas no es un adorno: delante de una caja de texto vacía, quien no sabe qué
 * puede preguntar prueba una vez, no acierta y no vuelve. Y escribir una de estas tal
 * cual abre su documento directo, porque el buscador compara el título exacto. */
export async function preguntasQueSabe(cuantas = 6): Promise<{ slug: string; titulo: string }[]> {
  const { fragmentos } = await cargar();
  return fragmentos
    .filter((f) => f.titulo)
    .slice(0, cuantas)
    .map((f) => ({ slug: f.id, titulo: f.titulo }));
}
