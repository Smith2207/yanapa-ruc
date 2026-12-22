/* Inteligencia del negocio: cada número con su grado y con sus cuentas a la vista.
 *
 * Lo que distingue esta pantalla de un panel cualquiera es que no esconde de qué tipo es
 * cada cosa. Un dato, una estimación y una predicción se ven distintos, porque valen
 * distinto: comprar mercadería con una predicción creyendo que es un dato es la manera
 * de quedarse con el almacén lleno y la caja vacía.
 *
 * Los consejos no hacen nada. No cambian un precio ni encargan mercadería: dicen qué
 * mirar, enseñan de dónde sale, y dejan el botón que lleva a hacerlo a mano.
 */
import { exigirContexto } from '@/lib/empresa';
import { inteligencia } from '@/lib/inteligenciaServidor';
import type { Grado, Hallazgo } from '@/lib/inteligencia';
import { money, numero } from '@/lib/formato';
import Link from 'next/link';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Inteligencia' };

/* El grado, dicho en palabras de la calle. «Estimación» y «predicción» no se explican
 * solas, y la diferencia es justo lo que hay que entender. */
const GRADOS: Record<Grado, { etiqueta: string; que: string; clase: string }> = {
  dato: { etiqueta: 'Dato', que: 'Pasó. Está en tus registros.', clase: 'border-ok text-ok' },
  estimacion: { etiqueta: 'Estimación', que: 'Pasó, pero el cálculo supone algo.', clase: 'border-brand text-brand' },
  prediccion: { etiqueta: 'Predicción', que: 'No ha pasado. Es lo que daría si todo sigue igual.', clase: 'border-warn text-warn' },
  consejo: { etiqueta: 'Para mirar', que: 'Una sugerencia. Decides tú.', clase: 'border-accent text-accent' }
};

function valorDe(h: Hallazgo): string | null {
  if (h.valor === undefined) return null;
  if (h.unidad === 'soles') return money(h.valor);
  if (h.unidad === 'porcentaje') return h.valor + ' %';
  if (h.unidad === 'dias') return h.valor + (h.valor === 1 ? ' día' : ' días');
  return numero(h.valor);
}

function Tarjeta({ h }: { h: Hallazgo }) {
  const g = GRADOS[h.grado];
  const valor = valorDe(h);
  return (
    <article className="rounded-xl border border-line bg-surface p-4">
      <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${g.clase}`} title={g.que}>
        {g.etiqueta}
      </span>
      <h3 className="mt-2 font-[family-name:var(--font-manrope)] text-sm font-semibold">{h.titulo}</h3>
      {valor && <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>}
      <details className="mt-2">
        <summary className="cursor-pointer text-xs text-ink-2 underline-offset-2 hover:underline">De dónde sale</summary>
        <ul className="mt-2 space-y-1 border-l-2 border-line pl-3 text-xs text-ink-2">
          {h.porque.map((x) => (
            <li key={x} className="tabular-nums">{x}</li>
          ))}
        </ul>
      </details>
      {h.salvedad && <p className="mt-2 text-xs text-ink-2">{h.salvedad}</p>}
      {h.aDonde && (
        <Link
          href={h.aDonde.href}
          className="mt-3 inline-block rounded-lg border border-borde px-3 py-1.5 text-xs font-semibold no-underline hover:bg-surface-2"
        >
          {h.aDonde.texto}
        </Link>
      )}
    </article>
  );
}

export default async function Pagina() {
  const ctx = await exigirContexto();
  /* La acción es `finanzas`, no `leer`: aquí se ven márgenes, costos y quién debe. Quien
   * atiende el mostrador no tiene por qué ver cuánto gana el negocio en cada cosa. */
  const no = revisar(ctx, 'finanzas', 'inteligencia');
  if (no) return <Cerrado e={no} />;

  const r = await inteligencia(ctx, new Date());

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-xl font-semibold">Inteligencia del negocio</h1>
        <p className="mt-1 text-sm text-ink-2">
          Tus números, calculados de lo que anotaste. Cada uno dice si es un dato, una estimación o una predicción, y
          enseña las cuentas con las que salió.
        </p>
      </header>

      {r.sinDatos ? (
        <p className="rounded-xl border border-line bg-surface px-4 py-8 text-center text-sm text-ink-2">{r.sinDatos}</p>
      ) : (
        <>
          <section aria-label="Panorama" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {r.panorama.map((h) => (
              <Tarjeta key={h.titulo} h={h} />
            ))}
          </section>

          <section aria-label="Para mirar" className="space-y-3">
            <h2 className="font-[family-name:var(--font-manrope)] text-base font-semibold">Para mirar</h2>
            {r.consejos.length === 0 ? (
              <p className="rounded-xl border border-line bg-surface px-4 py-6 text-sm text-ink-2">
                No hay nada que avisarte hoy: no hay stock por acabarse, ningún producto te está dejando casi nada y
                nadie te debe desde hace mucho.
              </p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {r.consejos.map((h) => (
                  <Tarjeta key={h.titulo} h={h} />
                ))}
              </div>
            )}
          </section>

          {r.rentables.length > 0 && (
            <section aria-label="Ganancia por producto" className="rounded-xl border border-line bg-surface">
              <header className="border-b border-line px-4 py-3">
                <h2 className="font-[family-name:var(--font-manrope)] text-base font-semibold">Qué te deja cada cosa</h2>
                <p className="mt-0.5 text-xs text-ink-2">Este mes, de lo que tiene costo anotado.</p>
              </header>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="text-left text-xs text-ink-2">
                    <tr className="border-b border-line">
                      <th scope="col" className="px-4 py-2 font-medium">Producto</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Vendido</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Te quedó</th>
                      <th scope="col" className="px-4 py-2 text-right font-medium">Margen</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {r.rentables.slice(0, 12).map((p) => (
                      <tr key={p.productoId}>
                        <td className="px-4 py-2">
                          <span className="block">{p.nombre}</span>
                          {p.lineasConCosto < p.lineasTotales && (
                            <span className="block text-xs text-ink-2">
                              sobre {p.lineasConCosto} de {p.lineasTotales} ventas
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right tabular-nums">{money(p.vendido)}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{money(p.ganancia)}</td>
                        <td className="px-4 py-2 text-right tabular-nums">{p.margen} %</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {r.duraciones.some((d) => d.dias === null) && (
            <section aria-label="Sin ritmo todavía" className="rounded-xl border border-line bg-surface px-4 py-4">
              <h2 className="font-[family-name:var(--font-manrope)] text-sm font-semibold">De estos no puedo decirte cuánto duran</h2>
              <ul className="mt-2 space-y-1 text-xs text-ink-2">
                {r.duraciones.filter((d) => d.dias === null).slice(0, 8).map((d) => (
                  <li key={d.productoId}>
                    <span className="text-ink">{d.nombre}</span>: {d.falta}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="text-xs text-ink-2">
        Ninguna de estas cifras la escribe una inteligencia artificial: todas salen de sumar lo que anotaste, y por eso
        puedes rehacerlas a mano. Las sugerencias no ejecutan nada por su cuenta.
      </p>
    </div>
  );
}
