/* Los negocios de la plataforma. Metadatos y tamaño: ni una venta, ni un cliente.
 *
 * Es la lista por la que se busca cuando alguien escribe pidiendo ayuda. Por eso el
 * buscador mira nombre, slug y documento: son las tres cosas con las que una persona
 * se identifica en un correo.
 */
import Link from 'next/link';
import { fecha, numero } from '@/lib/formato';
import { empresasDelSistema } from '@/lib/adminServidor';

export const metadata = { title: 'Negocios' };

export default async function Negocios({ searchParams }: { searchParams: Promise<{ busca?: string }> }) {
  const { busca = '' } = await searchParams;
  const lista = await empresasDelSistema({ busca });

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Negocios</h1>
        <p className="mt-1 text-sm text-ink-2">Qué plan tienen y cuánto se mueven. Lo que anotan es suyo y no se lee desde aquí.</p>
      </header>

      {/* Un GET, no una acción: así la búsqueda queda en la dirección y se puede compartir */}
      <form method="get" className="flex flex-wrap gap-2">
        <label htmlFor="busca" className="sr-only">Buscar por nombre, enlace o documento</label>
        <input
          id="busca"
          name="busca"
          defaultValue={busca}
          placeholder="Nombre, enlace de tienda o RUC"
          className="min-w-0 flex-1 rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-2">Buscar</button>
        {busca && (
          <Link href="/admin/empresas" className="self-center text-sm text-ink-2 no-underline underline-offset-2 hover:underline">Quitar el filtro</Link>
        )}
      </form>

      {lista.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-2">
          {busca ? `Ningún negocio calza con «${busca}».` : 'Todavía no hay ningún negocio.'}
        </p>
      ) : (
        /* Tabla y no tarjetas: en una consola lo que se hace es comparar filas —quién
         * vende, quién no, quién paga más— y para comparar hacen falta columnas. */
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[48rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Negocio</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Plan</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Ventas</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Productos</th>
                <th scope="col" className="px-4 py-2.5 text-right font-medium">Personas</th>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Última venta</th>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Alta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lista.map((e) => (
                <tr key={e.id} className="hover:bg-surface-2">
                  <td className="px-4 py-2.5">
                    <Link href={`/admin/empresas/${e.id}`} className="font-medium no-underline underline-offset-2 hover:underline">
                      {e.nombre}
                    </Link>
                    <span className="block text-xs text-ink-2">/{e.slug}</span>
                  </td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {e.planId ? (
                      <>
                        {e.planId}
                        {e.estado && e.estado !== 'ACTIVA' && <span className="block text-xs text-warn">{e.estado.toLowerCase()}</span>}
                      </>
                    ) : (
                      <span className="text-warn">sin plan</span>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{numero(e.ventas)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{numero(e.productos)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{numero(e.personas)}</td>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-2">
                    {e.ultimaVenta ? fecha(e.ultimaVenta) : 'nunca'}
                  </td>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-2">{fecha(e.creada)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
