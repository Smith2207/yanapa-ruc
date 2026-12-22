/* Las compras y lo que se le debe a cada proveedor. */
import Link from 'next/link';
import { exigirContexto } from '@/lib/empresa';
import { compras } from '@/lib/consultas';
import { fecha, money, numero } from '@/lib/formato';
import { COMPROBANTE, PAGO, nombrar } from '@/lib/etiquetas';
import { puedeHacer } from '@/lib/permisos';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

const POR_PAGINA = 25;

export default async function Compras({ searchParams }: { searchParams: Promise<{ p?: string; q?: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'comprar', 'compras');
  if (cerrado) return <Cerrado e={cerrado} />;

  const sp = await searchParams;
  const pagina = Math.max(1, Number(sp.p ?? 1) || 1);
  const busca = (sp.q ?? '').trim().slice(0, 60);
  const { filas, total } = await compras(ctx, { pagina, porPagina: POR_PAGINA, busca });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const enlace = (p: number) => `/app/compras?p=${p}${busca ? `&q=${encodeURIComponent(busca)}` : ''}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Compras</h1>
          <p className="mt-1 text-sm text-ink-2">
            {numero(total)} {total === 1 ? 'compra registrada' : 'compras registradas'}{busca && ` con «${busca}»`}
          </p>
        </div>
        <div className="flex items-center gap-2">
        {puedeHacer(ctx.rol, 'comprar') && (
          <Link href="/app/compras/nueva" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-brand-ink">
            Registrar una compra
          </Link>
        )}
        <form action="/app/compras" className="flex gap-2">
          <label htmlFor="q" className="sr-only">Buscar por número, proveedor o nota</label>
          <input id="q" name="q" type="search" defaultValue={busca} placeholder="Número, proveedor o nota"
            className="w-48 rounded-lg border border-borde bg-surface px-3 py-1.5 text-sm placeholder:text-ink-2 focus:border-brand focus:outline-none sm:w-60" />
          <button type="submit" className="rounded-lg border border-borde px-3 py-1.5 text-sm font-medium hover:bg-surface-2">Buscar</button>
        </form>
        </div>
      </header>

      {filas.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-2">
          {busca ? 'Ninguna compra coincide con esa búsqueda.' : 'Todavía no hay compras registradas en este negocio.'}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:hidden">
            {filas.map((c) => (
              <li key={String(c.id)} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-medium">{c.proveedor ?? (c.notas || 'Compra')}</span>
                    <span className="block text-xs text-ink-2">{fecha(c.fecha)} · {nombrar(COMPROBANTE, c.comprobante)}</span>
                  </span>
                  <span className={`shrink-0 text-sm font-semibold tabular-nums ${c.estado === 'ANULADA' ? 'text-ink-2 line-through' : ''}`}>{money(c.total)}</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">{nombrar(PAGO, c.metodoPago)} · n.º {c.numero}</p>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Compras registradas, de la más reciente a la más antigua</caption>
              <thead className="border-b border-line text-left text-xs text-ink-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Fecha</th>
                  <th scope="col" className="px-4 py-2 font-medium">Número</th>
                  <th scope="col" className="px-4 py-2 font-medium">Proveedor</th>
                  <th scope="col" className="px-4 py-2 font-medium">Comprobante</th>
                  <th scope="col" className="px-4 py-2 font-medium">Pago</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filas.map((c) => (
                  <tr key={String(c.id)} className={c.estado === 'ANULADA' ? 'text-ink-2' : ''}>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{fecha(c.fecha)}</td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{c.numero}</td>
                    <td className="max-w-xs truncate px-4 py-2">
                      {c.proveedor ?? <span className="text-ink-2">{c.notas || '—'}</span>}
                      {c.estado === 'ANULADA' && <span className="ml-2 text-xs">anulada</span>}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{nombrar(COMPROBANTE, c.comprobante)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{nombrar(PAGO, c.metodoPago)}</td>
                    <td className={`whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums ${c.estado === 'ANULADA' ? 'line-through' : ''}`}>{money(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {paginas > 1 && (
            <nav aria-label="Páginas de compras" className="flex items-center justify-between gap-3 text-sm">
              {pagina > 1 ? <Link href={enlace(pagina - 1)} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Anteriores</Link> : <span />}
              <span className="text-ink-2">Página {numero(pagina)} de {numero(paginas)}</span>
              {pagina < paginas ? <Link href={enlace(pagina + 1)} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Siguientes</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
