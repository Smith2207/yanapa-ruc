/* El inventario: lo que hay, lo que se está acabando y el libro de movimientos.
 * El stock no es una columna que alguien pueda tocar: se suma del kárdex cada vez. */
import Link from 'next/link';
import { exigirContexto } from '@/lib/empresa';
import { catalogo, kardex } from '@/lib/consultas';
import { fecha, money, numero } from '@/lib/formato';
import { unidades } from '@/lib/etiquetas';
import { puedeHacer } from '@/lib/permisos';
import { Cerrado, revisar } from '../_acceso';
import Ajuste from './Ajuste';

export const dynamic = 'force-dynamic';

const POR_PAGINA = 30;
const cant = (n: number) => n.toLocaleString('es-PE', { maximumFractionDigits: 3 });

export default async function Inventario({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'inventario', 'inventario');
  if (cerrado) return <Cerrado e={cerrado} />;

  const pagina = Math.max(1, Number((await searchParams).p ?? 1) || 1);
  const [productos, { filas, total }] = await Promise.all([catalogo(ctx), kardex(ctx, { pagina, porPagina: POR_PAGINA })]);
  const paginas = Math.max(1, Math.ceil(total / POR_PAGINA));

  const bajos = productos.filter((p) => p.bajo);
  const sinStock = productos.filter((p) => p.stock <= 0);
  const valorado = productos.reduce((s, p) => s + Math.max(0, p.stock) * p.costo, 0);
  const puedeAjustar = puedeHacer(ctx.rol, 'inventario');

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Inventario</h1>
        <p className="mt-1 text-sm text-ink-2">
          {numero(productos.length)} {productos.length === 1 ? 'producto activo' : 'productos activos'}
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Valor de la mercadería</p>
          <p className="mt-1 text-xl font-semibold tabular-nums whitespace-nowrap">{money(valorado)}</p>
          <p className="mt-0.5 text-xs text-ink-2">A lo que te costó, no a lo que vendes</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Por acabarse</p>
          <p className={`mt-1 text-xl font-semibold tabular-nums ${bajos.length > 0 ? 'text-warn' : ''}`}>{numero(bajos.length)}</p>
          <p className="mt-0.5 text-xs text-ink-2">Llegaron a su mínimo</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Sin nada</p>
          <p className={`mt-1 text-xl font-semibold tabular-nums ${sinStock.length > 0 ? 'text-danger' : ''}`}>{numero(sinStock.length)}</p>
          <p className="mt-0.5 text-xs text-ink-2">No queda ni uno</p>
        </div>
      </div>

      {bajos.length > 0 && (
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-sm font-medium">Conviene reponer</h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {bajos.map((p) => (
              <li
                key={String(p.id)}
                className="inline-flex items-center gap-2 rounded-lg border border-borde px-2.5 py-1 text-xs"
              >
                <span className="max-w-36 truncate">{p.nombre}</span>
                <span className={`font-semibold tabular-nums whitespace-nowrap ${p.stock <= 0 ? 'text-danger' : 'text-warn'}`}>
                  {cant(p.stock)} {unidades(p.stock, p.unidad)}
                </span>
              </li>
            ))}
          </ul>
          <Link href="/app/compras/nueva" className="mt-3 inline-block text-sm underline underline-offset-2">
            Registrar una compra
          </Link>
        </section>
      )}

      {puedeAjustar && <Ajuste productos={productos.map((p) => ({ id: String(p.id), nombre: p.nombre, stock: p.stock, unidad: p.unidad }))} />}

      <section className="space-y-2">
        <div>
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Kárdex</h2>
          <p className="mt-0.5 text-sm text-ink-2">
            Cada entrada y cada salida, con lo que quedaba después. {numero(total)} {total === 1 ? 'movimiento' : 'movimientos'}.
          </p>
        </div>

        {filas.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-2">
            Todavía no hay movimientos. Se van anotando solos al registrar ventas y compras.
          </p>
        ) : (
          <>
            <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:hidden">
              {filas.map((m) => (
                <li key={String(m.id)} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-medium">{m.producto}</span>
                      <span className="block text-xs text-ink-2">{fecha(m.cuando)} · {m.motivo}</span>
                    </span>
                    <span className={`shrink-0 text-sm font-semibold tabular-nums whitespace-nowrap ${m.tipo === 'SALIDA' ? 'text-danger' : 'text-ok'}`}>
                      {m.tipo === 'SALIDA' ? '\u2212' : '+'}{cant(m.cantidad)}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-ink-2">Quedaron {cant(m.saldo)} {unidades(m.saldo, m.unidad)}{m.porAjuste && ' · corrección por conteo'}</p>
                </li>
              ))}
            </ul>

            <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
              <table className="w-full text-sm">
                <caption className="sr-only">Movimientos de inventario, del más reciente al más antiguo</caption>
                <thead className="border-b border-line text-left text-xs text-ink-2">
                  <tr>
                    <th scope="col" className="px-4 py-2 font-medium">Fecha</th>
                    <th scope="col" className="px-4 py-2 font-medium">Producto</th>
                    <th scope="col" className="px-4 py-2 font-medium">Motivo</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Movimiento</th>
                    <th scope="col" className="px-4 py-2 text-right font-medium">Quedaron</th>
                    <th scope="col" className="px-4 py-2 font-medium">Quién</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filas.map((m) => (
                    <tr key={String(m.id)}>
                      <td className="whitespace-nowrap px-4 py-2 text-ink-2">{fecha(m.cuando)}</td>
                      <td className="max-w-44 truncate px-4 py-2">{m.producto}</td>
                      <td className="max-w-48 truncate px-4 py-2 text-ink-2">
                        {m.motivo}{m.porAjuste && <span className="ml-1 text-xs">(conteo)</span>}
                      </td>
                      <td className={`whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums ${m.tipo === 'SALIDA' ? 'text-danger' : 'text-ok'}`}>
                        {m.tipo === 'SALIDA' ? '\u2212' : '+'}{cant(m.cantidad)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-ink-2">{cant(m.saldo)}</td>
                      <td className="max-w-32 truncate px-4 py-2 text-ink-2">{m.quien || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {paginas > 1 && (
              <nav aria-label="Páginas del kárdex" className="flex items-center justify-between gap-3 text-sm">
                {pagina > 1
                  ? <Link href={`/app/inventario?p=${pagina - 1}`} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Anteriores</Link>
                  : <span />}
                <span className="text-ink-2">Página {numero(pagina)} de {numero(paginas)}</span>
                {pagina < paginas
                  ? <Link href={`/app/inventario?p=${pagina + 1}`} className="rounded-lg border border-borde px-3 py-1.5 hover:bg-surface-2">Siguientes</Link>
                  : <span />}
              </nav>
            )}
          </>
        )}
      </section>
    </div>
  );
}
