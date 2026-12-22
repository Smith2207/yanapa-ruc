/* Consultas tributarias: lo que dicen los documentos, con el enlace para comprobarlo.
 *
 * Es un formulario GET y no una acción: así la pregunta queda en la dirección y se puede
 * compartir, volver atrás o guardar, y la pantalla no necesita JavaScript para funcionar.
 *
 * Lo que sale aquí NUNCA está redactado. O es el texto de un documento oficial, copiado,
 * con su enlace; o es que no se encontró respaldo. Esa segunda respuesta no es un fallo
 * de la pantalla: es la respuesta correcta cuando no hay documento, y decirla vale más
 * que rellenar el hueco con algo que suene bien.
 */
import Link from 'next/link';
import { BookOpenCheck, CircleHelp, ExternalLink, Search } from 'lucide-react';
import { contexto } from '@/lib/empresa';
import { estadoDelCorpus, preguntar, preguntasQueSabe } from '@/lib/asistenteServidor';
import { Cerrado, revisar } from '../_acceso';

export const metadata = { title: 'Consultas' };

/* A qué pantalla lleva cada acción que un fragmento puede sugerir. Solo las que existen:
 * una sugerencia que lleva a una ruta vacía es peor que no sugerir nada. */
const A_DONDE: Record<string, { href: string; texto: string }> = {
  regimen: { href: '/app/impuestos', texto: 'Ver qué te toca este mes' },
  fechas: { href: '/app/impuestos', texto: 'Ver tus fechas' },
  limite: { href: '/app/impuestos', texto: 'Ver cuánto te falta para el límite' }
};

export default async function Asistente({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await contexto();
  if (!ctx) return null;
  const no = revisar(ctx, 'leer', 'orientacion');
  if (no) return <Cerrado e={no} />;

  const { q = '' } = await searchParams;
  const pregunta = q.trim();
  const [r, todas, estado] = await Promise.all([
    pregunta ? preguntar(pregunta) : null,
    // Una de más, por si hay que quitar la que se acaba de responder
    preguntasQueSabe(7),
    estadoDelCorpus()
  ]);
  // «Otras» tiene que ser otras de verdad: la que se acaba de contestar se cae de la lista
  const sugeridas = todas.filter((p) => p.slug !== r?.slug).slice(0, 6);
  const siguiente = r?.accion ? A_DONDE[r.accion] : undefined;

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Consultas</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">
          Te respondo con lo que dicen los documentos de SUNAT que tengo, y te dejo el enlace para que lo
          compruebes. Lo que no esté en un documento, te digo que no lo sé.
        </p>
      </header>

      <form method="get" className="flex flex-wrap gap-2">
        <label htmlFor="q" className="sr-only">Tu pregunta</label>
        <input
          id="q"
          name="q"
          defaultValue={pregunta}
          placeholder="¿Cuánto puedo vender en el Nuevo RUS?"
          className="min-w-0 flex-1 rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
        />
        <button type="submit" className="flex items-center gap-1.5 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-2">
          <Search aria-hidden="true" className="size-4" strokeWidth={2} />
          Preguntar
        </button>
      </form>

      {r && r.encontrado && r.cita && (
        <article className="rounded-xl border border-line bg-surface p-5">
          <p className="leading-relaxed">{r.texto}</p>
          <div className="mt-4 border-t border-line pt-3">
            <p className="flex items-start gap-2 text-xs leading-relaxed text-ink-2">
              <BookOpenCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
              <span>
                {r.cita.fuente} · {r.cita.entidad}
                <a
                  href={r.cita.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-1.5 inline-flex items-center gap-1 underline underline-offset-2"
                >
                  Leerlo en la fuente
                  <ExternalLink aria-hidden="true" className="size-3" strokeWidth={2} />
                </a>
              </span>
            </p>
          </div>
          {siguiente && (
            <Link href={siguiente.href} className="mt-4 inline-block rounded-lg border border-borde px-4 py-2 text-sm font-medium text-ink no-underline hover:bg-surface-2">
              {siguiente.texto}
            </Link>
          )}
          {r.parecidas.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-ink-2">También tengo</p>
              <ul className="mt-1.5 space-y-1">
                {r.parecidas.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/app/asistente?q=${encodeURIComponent(p.titulo)}`} className="text-sm underline underline-offset-2">
                      {p.titulo}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>
      )}

      {r && !r.encontrado && (
        /* Que esto se vea tan claro como una respuesta es a propósito: no es un error ni
           una pantalla vacía, es lo que hay que contestar cuando no hay documento. */
        <article className="rounded-xl border border-warn bg-warn-soft p-5">
          <p className="flex items-start gap-2 leading-relaxed">
            <CircleHelp aria-hidden="true" className="mt-1 size-5 shrink-0" strokeWidth={1.75} />
            <span>{r.texto}</span>
          </p>
        </article>
      )}

      <section aria-labelledby="sabe">
        <h2 id="sabe" className="text-sm font-medium">
          {r ? 'Otras que sí sé responder' : 'Lo que sí sé responder'}
        </h2>
        <ul className="mt-2 space-y-1.5">
          {sugeridas.map((p) => (
            <li key={p.slug}>
              <Link href={`/app/asistente?q=${encodeURIComponent(p.titulo)}`} className="text-sm underline underline-offset-2">
                {p.titulo}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* Lo que esto es y lo que no. Va al pie y no escondido: quien pregunta por
          impuestos merece saber de dónde sale lo que lee y qué no le estoy dando. */}
      <footer className="space-y-1.5 border-t border-line pt-4 text-xs leading-relaxed text-ink-2">
        <p>
          {`Busco en ${estado.fragmentos} fragmentos de ${estado.documentos} ${
            estado.documentos === 1 ? 'documento oficial' : 'documentos oficiales'
          }.`}{' '}
          No redacto respuestas: lo que lees está copiado del documento que se cita.
        </p>
        {!estado.generador && (
          <p>
            No hay ninguna inteligencia artificial conectada, así que no puedo conversar ni opinar sobre tu
            caso. Para eso está tu contador.
          </p>
        )}
        <p>Esto es orientación, no asesoría tributaria, y no reemplaza a SUNAT ni a un contador.</p>
      </footer>
    </div>
  );
}
