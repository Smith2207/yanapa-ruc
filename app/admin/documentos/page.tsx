/* El corpus del asistente, visto desde el panel del sistema.
 *
 * Lo que importa de esta pantalla no es la lista: es lo que dice al pie. El asistente
 * solo puede responder lo que está indexado, así que el corpus no es un detalle técnico,
 * es exactamente el alcance del producto. Si una pregunta frecuente no tiene documento,
 * la respuesta es «no lo sé» hasta que alguien añada ese documento.
 */
import { BookOpenCheck, ExternalLink } from 'lucide-react';
import { fecha, numero } from '@/lib/formato';
import { corpusDelAsistente } from '@/lib/adminServidor';
import { estadoDelCorpus } from '@/lib/asistenteServidor';

export const metadata = { title: 'Documentos del asistente' };

export default async function Documentos() {
  const [docs, estado] = await Promise.all([corpusDelAsistente(), estadoDelCorpus()]);
  const porEntidad = new Map<string, DocumentoLista[]>();
  for (const d of docs) porEntidad.set(d.entidad, [...(porEntidad.get(d.entidad) ?? []), d]);

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Documentos del asistente</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">
          Lo único que el asistente puede responder. Lo que no esté aquí, contesta que no lo sabe.
        </p>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Documentos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{numero(estado.documentos)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Fragmentos</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{numero(estado.fragmentos)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Con embedding</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">{numero(estado.conEmbedding)}</p>
          <p className="mt-0.5 text-xs text-ink-2">{estado.embeddings ? 'con modelo' : 'sin modelo conectado'}</p>
        </div>
      </div>

      {estado.origen === 'semilla' ? (
        <p className="rounded-xl border border-warn bg-warn-soft p-5 text-sm leading-relaxed">
          El corpus no está en la base todavía: el asistente está leyendo la semilla de{' '}
          <code className="text-xs">data/fragmentos.json</code>, que responde igual. Para pasarlo a la base:{' '}
          <code className="text-xs">npm run indexar -- --aplicar</code>.
        </p>
      ) : (
        [...porEntidad.entries()].map(([entidad, lista]) => (
          <section key={entidad} aria-labelledby={`e-${entidad}`}>
            <h2 id={`e-${entidad}`} className="font-[family-name:var(--font-manrope)] text-lg font-semibold">{entidad}</h2>
            <ul className="mt-3 space-y-2">
              {lista.map((d) => (
                <li key={d.id} className="rounded-xl border border-line bg-surface p-4">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="min-w-0 text-sm font-medium">{d.titulo}</span>
                    {!d.activo && <span className="text-xs text-warn">apagado</span>}
                    <span className="ml-auto text-xs whitespace-nowrap text-ink-2">
                      {numero(d.fragmentos)} {d.fragmentos === 1 ? 'fragmento' : 'fragmentos'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-2">
                    Indexado el {fecha(d.descargado)} ·{' '}
                    <a href={d.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline underline-offset-2">
                      la fuente
                      <ExternalLink aria-hidden="true" className="size-3" strokeWidth={2} />
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      <footer className="flex items-start gap-2 border-t border-line pt-4 text-xs leading-relaxed text-ink-2">
        <BookOpenCheck aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
        <span>
          El asistente contesta con el texto guardado de estos documentos, nunca redactando. Ampliar lo que
          sabe responder es añadir documentos aquí, no ajustar un modelo: hoy no hay ninguno conectado.
        </span>
      </footer>
    </div>
  );
}

type DocumentoLista = Awaited<ReturnType<typeof corpusDelAsistente>>[number];
