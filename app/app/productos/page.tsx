/* El catálogo con su stock. El stock no es un número guardado: se suma del kárdex,
 * así que siempre cuadra con los movimientos que lo explican. */
import { exigirContexto } from '@/lib/empresa';
import { catalogo } from '@/lib/consultas';
import { money, numero } from '@/lib/formato';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

export default async function Productos() {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'leer', 'productos');
  if (cerrado) return <Cerrado e={cerrado} />;

  const filas = await catalogo(ctx);
  const bajos = filas.filter((p) => p.bajo).length;
  const valorado = filas.reduce((s, p) => s + p.stock * p.costo, 0);
  const conCosto = filas.filter((p) => p.costo > 0).length;

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Productos</h1>
        <p className="mt-1 text-sm text-ink-2">
          {numero(filas.length)} {filas.length === 1 ? 'producto' : 'productos'}
          {bajos > 0 && ` · ${numero(bajos)} por acabarse`}
        </p>
      </header>

      {filas.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-2">
          Todavía no hay productos en el catálogo de este negocio.
        </p>
      ) : (
        <>
          {conCosto > 0 && (
            <p className="rounded-xl border border-line bg-surface px-4 py-3 text-sm text-ink-2">
              Lo que tienes en mercadería vale aproximadamente <strong className="font-semibold text-ink tabular-nums">{money(valorado)}</strong>
              {conCosto < filas.length && `, contando solo los ${numero(conCosto)} productos que tienen costo anotado`}.
            </p>
          )}

          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:hidden">
            {filas.map((p) => (
              <li key={String(p.id)} className="px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 truncate text-sm font-medium">{p.nombre}</span>
                  <span className="shrink-0 text-sm tabular-nums">{money(p.precio)}</span>
                </div>
                <p className={`mt-1 text-xs tabular-nums ${p.bajo ? 'font-medium text-warn' : 'text-ink-2'}`}>
                  Quedan {numero(p.stock)}{p.stockMinimo > 0 && ` · mínimo ${numero(p.stockMinimo)}`}
                </p>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Catálogo con precio, costo y stock</caption>
              <thead className="border-b border-line text-left text-xs text-ink-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Producto</th>
                  <th scope="col" className="px-4 py-2 font-medium">Código</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Costo</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Precio</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filas.map((p) => (
                  <tr key={String(p.id)}>
                    <td className="max-w-xs truncate px-4 py-2 font-medium">{p.nombre}</td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{p.sku}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-ink-2">{p.costo > 0 ? money(p.costo) : '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{money(p.precio)}</td>
                    <td className={`whitespace-nowrap px-4 py-2 text-right tabular-nums ${p.bajo ? 'font-medium text-warn' : ''}`}>
                      {numero(p.stock)}
                      {p.stockMinimo > 0 && <span className="text-ink-2"> / {numero(p.stockMinimo)}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
