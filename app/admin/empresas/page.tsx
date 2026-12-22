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
        <ul className="space-y-2">
          {lista.map((e) => (
            <li key={e.id}>
              <Link
                href={`/admin/empresas/${e.id}`}
                className="block rounded-xl border border-line bg-surface p-4 no-underline hover:border-borde"
              >
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                  <span className="min-w-0 font-medium">{e.nombre}</span>
                  <span className="text-xs text-ink-2">/{e.slug}</span>
                  {e.planId && (
                    <span className="ml-auto rounded-full bg-surface-2 px-2 py-0.5 text-xs whitespace-nowrap">
                      {e.planId}
                      {e.estado && e.estado !== 'ACTIVA' && <span className="text-warn"> · {e.estado.toLowerCase()}</span>}
                    </span>
                  )}
                  {!e.planId && <span className="ml-auto text-xs text-warn whitespace-nowrap">sin plan</span>}
                </div>
                <p className="mt-1.5 text-xs text-ink-2">
                  {numero(e.ventas)} {e.ventas === 1 ? 'venta' : 'ventas'} · {numero(e.productos)}{' '}
                  {e.productos === 1 ? 'producto' : 'productos'} · {numero(e.personas)}{' '}
                  {e.personas === 1 ? 'persona' : 'personas'} · alta {fecha(e.creada)}
                  {e.ultimaVenta ? ` · última venta ${fecha(e.ultimaVenta)}` : ' · sin ventas todavía'}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
