/* El corpus del asistente: de los fragmentos escritos a mano a filas de la base.
 *
 * Qué es el corpus y de dónde sale. `data/fragmentos.json` son treinta trozos de
 * documentos oficiales —SUNAT, gob.pe, El Peruano— copiados con su enlace. No los
 * escribió un modelo ni se resumieron: son lo que dice la fuente. Esa es la razón de que
 * el asistente no pueda inventarse una obligación: lo único que contesta es el texto
 * guardado de un fragmento, con el enlace al lado para que cualquiera lo compruebe.
 *
 * Aquí solo se agrupa y se da forma. No se interpreta, no se resume, no se completa:
 * si un documento no dice su base legal, se queda vacía. Inventarla sería exactamente
 * lo que no puede pasar en algo que la gente va a usar para decidir cuánto paga.
 *
 * Sin dependencias: se prueba con datos de mentira, sin base ni red.
 */
import { createHash } from 'node:crypto';

export type FragmentoFuente = {
  id: string;
  claves: string[];
  texto: string;
  fuente: string;
  url: string;
  titulo: string;
  accion?: string;
};

export type FragmentoListo = {
  slug: string;
  titulo: string;
  accion: string;
  texto: string;
  claves: string[];
  tokens: number;
  orden: number;
};

export type DocumentoListo = {
  titulo: string;
  entidad: string;
  url: string;
  baseLegal: string;
  hash: string;
  fragmentos: FragmentoListo[];
};

/* De qué entidad es un documento, según el dominio. Solo se reconocen las tres que hay;
 * cualquier otra se queda con su dominio tal cual, que es más honesto que adivinar. */
export function entidadDe(url: string): string {
  let host: string;
  try { host = new URL(url).hostname.toLowerCase(); } catch { return 'Desconocida'; }
  if (host === 'sunat.gob.pe' || host.endsWith('.sunat.gob.pe')) return 'SUNAT';
  if (host === 'elperuano.pe' || host.endsWith('.elperuano.pe')) return 'El Peruano';
  if (host === 'gob.pe' || host.endsWith('.gob.pe')) return 'gob.pe';
  return host;
}

/** Cuántas palabras tiene un texto. Aproximado y a propósito: es para ordenar, no para cobrar. */
export function contarTokens(texto: string): number {
  return texto.trim().split(/\s+/).filter(Boolean).length;
}

/* La huella del documento: si el texto de sus fragmentos cambia, cambia el hash, y eso
 * es lo que dice que hay que volver a trocearlo. Va sobre el texto y no sobre las claves
 * de búsqueda: afinar la búsqueda no es que el documento haya cambiado. */
export function huellaDe(textos: readonly string[]): string {
  return createHash('sha256').update(textos.join('\n')).digest('hex').slice(0, 32);
}

/** Agrupa los fragmentos por documento, en el orden en que vienen. */
export function agrupar(fragmentos: readonly FragmentoFuente[]): DocumentoListo[] {
  const porUrl = new Map<string, DocumentoListo>();

  for (const f of fragmentos) {
    let doc = porUrl.get(f.url);
    if (!doc) {
      doc = {
        // El «título» del documento es cómo se llama la fuente: «Cuadro de regímenes…»
        titulo: f.fuente,
        entidad: entidadDe(f.url),
        url: f.url,
        // Vacía mientras el fragmento no la traiga. No se deduce de la URL.
        baseLegal: '',
        hash: '',
        fragmentos: []
      };
      porUrl.set(f.url, doc);
    }
    doc.fragmentos.push({
      slug: f.id,
      titulo: f.titulo,
      accion: f.accion ?? '',
      texto: f.texto,
      claves: f.claves.slice(),
      tokens: contarTokens(f.texto),
      orden: doc.fragmentos.length
    });
  }

  for (const doc of porUrl.values()) doc.hash = huellaDe(doc.fragmentos.map((x) => x.texto));
  return [...porUrl.values()];
}

/** Lo que una fila de la base tiene que volver a ser para que el buscador la entienda. */
export type ParaBuscar = {
  id: string;
  claves: string[];
  texto: string;
  fuente: string;
  url: string;
  titulo: string;
  accion?: string;
};

/* El camino de vuelta: de documentos con fragmentos a la lista plana que espera
 * `crearAsistente`. Que exista este camino es lo que permite que el buscador sea el
 * mismo, venga el corpus de la base o del archivo. Un buscador distinto para cada
 * origen daría respuestas distintas a la misma pregunta, y eso no se nota hasta que
 * alguien se queja. */
export function aplanar(docs: readonly DocumentoListo[]): ParaBuscar[] {
  const lista: ParaBuscar[] = [];
  for (const d of docs) {
    for (const f of d.fragmentos) {
      lista.push({
        id: f.slug,
        claves: f.claves,
        texto: f.texto,
        fuente: d.titulo,
        url: d.url,
        titulo: f.titulo,
        ...(f.accion ? { accion: f.accion } : {})
      });
    }
  }
  return lista;
}
