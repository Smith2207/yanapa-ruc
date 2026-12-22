/* Las ventas registradas. Se lee de las tablas, acotado por empresa en cada consulta. */
import Link from 'next/link';
import { exigirContexto } from '@/lib/empresa';
import { ventas } from '@/lib/consultas';
import { fecha, money, numero } from '@/lib/formato';
import { COMPROBANTE, PAGO, nombrar } from '@/lib/etiquetas';
import { puedeHacer } from '@/lib/permisos';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

const POR_PAGINA = 25;

export default async function Ventas({ searchParams }: { searchParams: Promise<{ p?: string; q?: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'leer', 'ventas');
  if (cerrado) return <Cerrado e={cerrado} />;

  const sp = await searchParams;
  const pagina = Math.max(1, Number(sp.p ?? 1) || 1);
  const busca = (sp.q ?? '').trim().slice(0, 60);
  const { filas, total } = await ventas(ctx, { pagina, porPagina: POR_PAGINA, busca });
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));
  const enlace = (p: number) => `/app/ventas?p=${p}${busca ? `&q=${encodeURIComponent(busca)}` : ''}`;

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Ventas</h1>
          <p className="mt-1 text-sm text-ink-2">
            {numero(total)} {total === 1 ? 'venta registrada' : 'ventas registradas'}{busca && ` con «${busca}»`}
          </p>
        </div>
        <div className="flex items-center gap-2">
        {/* El botón solo aparece si su rol permite vender: un contador mira, no anota */}
        {puedeHacer(ctx.rol, 'vender') && (
          <Link href="/app/ventas/nueva" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-brand-ink">
            Registrar una venta
          </Link>
        )}
        <form action="/app/ventas" className="flex gap-2">
          <label htmlFor="q" className="sr-only">Buscar por número o nota</label>
          <input
            id="q" name="q" type="search" defaultValue={busca} placeholder="Buscar por número o nota"
            className="w-48 rounded-lg border border-borde bg-surface px-3 py-1.5 text-sm placeholder:text-ink-2 focus:border-brand focus:outline-none sm:w-60"
          />
          <button type="submit" className="rounded-lg border border-borde px-3 py-1.5 text-sm font-medium hover:bg-surface-2">Buscar</button>
        </form>
        </div>
      </header>

      {filas.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-2">
          {busca ? 'Ninguna venta coincide con esa búsqueda.' : 'Todavía no hay ventas registradas en este negocio.'}
        </p>
      ) : (
        <>
          {/* En pantalla angosta, tarjetas; desde sm, tabla. Una tabla a 320 px no se lee */}
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:hidden">
            {filas.map((v) => (
              <li key={String(v.id)} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-sm">
                    <span className="block truncate font-medium">{v.notas || v.cliente || 'Venta'}</span>
                    <span className="block text-xs text-ink-2">{fecha(v.fecha)} · {nombrar(COMPROBANTE, v.comprobante)}</span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{money(v.total)}</span>
                </div>
                <p className="mt-1 text-xs text-ink-2">{nombrar(PAGO, v.metodoPago)} · n.º {v.numero}</p>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Ventas registradas, de la más reciente a la más antigua</caption>
              <thead className="border-b border-line text-left text-xs text-ink-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Fecha</th>
                  <th scope="col" className="px-4 py-2 font-medium">Número</th>
                  <th scope="col" className="px-4 py-2 font-medium">Detalle</th>
                  <th scope="col" className="px-4 py-2 font-medium">Comprobante</th>
                  <th scope="col" className="px-4 py-2 font-medium">Pago</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filas.map((v) => (
                  <tr key={String(v.id)}>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{fecha(v.fecha)}</td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{v.numero}</td>
                    <td className="max-w-xs truncate px-4 py-2">{v.notas || v.cliente || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{nombrar(COMPROBANTE, v.comprobante)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{nombrar(PAGO, v.metodoPago)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums">{money(v.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {paginas > 1 && (
            <nav aria-label="Páginas de ventas" className="flex items-center justify-between gap-3 text-sm">
              {pagina > 1
                ? <Link href={enlace(pagina - 1)} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Anteriores</Link>
                : <span />}
              <span className="text-ink-2">Página {numero(pagina)} de {numero(paginas)}</span>
              {pagina < paginas
                ? <Link href={enlace(pagina + 1)} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Siguientes</Link>
                : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
