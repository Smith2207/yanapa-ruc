/* Quién cambió qué y cuándo, desde el panel.
 *
 * El alcance se dice arriba y en voz alta: esto son los cambios hechos DESDE AQUÍ. Lo
 * que cada negocio hace en el suyo no está, y dejar creer que sí sería peor que no
 * tener la pantalla, porque alguien la miraría buscando algo que nunca va a aparecer.
 */
import Link from 'next/link';
import { movimientosDelPanel } from '@/lib/adminServidor';

export const metadata = { title: 'Movimientos' };

const cuandoFue = (d: Date): string =>
  new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Lima' }).format(d);

export default async function Movimientos() {
  const lista = await movimientosDelPanel();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Movimientos</h1>
        <p className="mt-1 text-sm text-ink-2">
          Lo que se ha cambiado desde este panel: planes, precios y suscripciones. Lo que cada negocio hace en el suyo
          no sale aquí.
        </p>
      </header>

      {lista.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-2">
          Todavía no se ha cambiado nada desde el panel. En cuanto muevas un plan o un precio, queda anotado aquí con
          tu nombre y la hora.
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Cuándo</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Quién</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Qué hizo</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Sobre</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Detalle</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lista.map((m, i) => (
                <tr key={`${m.cuando.toISOString()}-${i}`} className="hover:bg-surface-2">
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-2 tabular-nums">{cuandoFue(m.cuando)}</td>
                  <td className="px-4 py-2.5">{m.quien}</td>
                  <td className="px-4 py-2.5 font-medium whitespace-nowrap">{m.que}</td>
                  <td className="px-4 py-2.5">
                    {m.href ? (
                      <Link href={m.href} className="no-underline underline-offset-2 hover:underline">{m.sobre}</Link>
                    ) : (
                      m.sobre
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs text-ink-2">{m.detalle || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <p className="text-xs text-ink-2">
        Un apunte no se borra ni se corrige: si algo se hizo mal, lo que queda es el apunte de haberlo deshecho. Un
        historial que se puede editar no sirve de historial.
      </p>
    </div>
  );
}
