/* Los clientes del negocio. Casi todos nacen solos: una venta al fiado tiene que
 * saber a quién se le fió, así que la crea al vuelo. Aquí se ven juntos. */
import Link from 'next/link';
import { exigirContexto } from '@/lib/empresa';
import { clientes, deudaSinDueno } from '@/lib/consultas';
import { fecha, money, numero } from '@/lib/formato';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

export default async function Clientes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'clientes', 'clientes');
  if (cerrado) return <Cerrado e={cerrado} />;

  const busca = ((await searchParams).q ?? '').trim().slice(0, 60);
  const [filas, huerfana] = await Promise.all([clientes(ctx, { busca }), deudaSinDueno(ctx)]);
  const deben = filas.filter((c) => c.debe > 0);
  const totalDeuda = deben.reduce((s, c) => s + c.debe, 0);

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Clientes</h1>
          <p className="mt-1 text-sm text-ink-2">
            {numero(filas.length)} {filas.length === 1 ? 'cliente' : 'clientes'}
            {busca && ` con «${busca}»`}
          </p>
        </div>
        <form action="/app/clientes" className="flex gap-2">
          <label htmlFor="q" className="sr-only">Buscar por nombre o documento</label>
          <input
            id="q" name="q" type="search" defaultValue={busca} placeholder="Buscar por nombre o DNI"
            className="w-48 rounded-lg border border-borde bg-surface px-3 py-1.5 text-sm placeholder:text-ink-2 focus:border-brand focus:outline-none sm:w-60"
          />
          <button type="submit" className="rounded-lg border border-borde px-3 py-1.5 text-sm font-medium hover:bg-surface-2">Buscar</button>
        </form>
      </header>

      {/* Lo primero que quiere saber una bodega: quién le debe y cuánto */}
      {deben.length === 0 && huerfana.total > 0 && (
        <p className="rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-2">
          Te deben {money(huerfana.total)}, pero en {huerfana.cuantas === 1 ? 'ese fiado' : 'esos fiados'} no quedó
          apuntado a quién. Para poder cobrarlos, al registrar un fiado escribe el nombre.
        </p>
      )}

      {deben.length > 0 && (
        <div className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-sm font-medium">Te deben {money(totalDeuda)}</h2>
          <p className="mt-0.5 text-xs text-ink-2">
            {numero(deben.length)} {deben.length === 1 ? 'persona con deuda pendiente' : 'personas con deuda pendiente'}
          </p>
          {huerfana.total > 0 && (
            <p className="mt-2 text-xs leading-relaxed text-ink-2">
              Además te deben {money(huerfana.total)} de {huerfana.cuantas === 1 ? 'un fiado' : `${numero(huerfana.cuantas)} fiados`} sin
              nombre apuntado, así que no salen aquí. Aparecen en <Link href="/app/finanzas" className="underline underline-offset-2">finanzas</Link>.
              Para poder cobrarlos, al fiar escribe a quién.
            </p>
          )}
          <ul className="mt-3 flex flex-wrap gap-2">
            {deben.slice(0, 12).map((c) => (
              <li key={String(c.id)}>
                <Link
                  href={`/app/clientes/${c.id}`}
                  className="inline-flex items-center gap-2 rounded-lg border border-borde px-2.5 py-1 text-xs hover:bg-surface-2"
                >
                  <span className="max-w-32 truncate">{c.nombre}</span>
                  <span className="font-semibold tabular-nums whitespace-nowrap">{money(c.debe)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {filas.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm leading-relaxed text-ink-2">
          {busca
            ? 'Ningún cliente coincide con esa búsqueda.'
            : 'Todavía no hay clientes. Se van creando solos cuando registras una venta al fiado y escribes a quién se la hiciste.'}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface sm:hidden">
            {filas.map((c) => (
              <li key={String(c.id)}>
                <Link href={`/app/clientes/${c.id}`} className="block px-4 py-3 hover:bg-surface-2">
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 text-sm">
                      <span className="block truncate font-medium">{c.nombre}</span>
                      <span className="block text-xs text-ink-2">
                        {c.compras === 0 ? 'Sin compras aún' : `${numero(c.compras)} ${c.compras === 1 ? 'compra' : 'compras'} · ${money(c.gastado)}`}
                      </span>
                    </span>
                    {c.debe > 0 && <span className="shrink-0 text-sm font-semibold tabular-nums text-danger whitespace-nowrap">{money(c.debe)}</span>}
                  </div>
                </Link>
              </li>
            ))}
          </ul>

          <div className="hidden overflow-x-auto rounded-xl border border-line bg-surface sm:block">
            <table className="w-full text-sm">
              <caption className="sr-only">Clientes del negocio, en orden alfabético</caption>
              <thead className="border-b border-line text-left text-xs text-ink-2">
                <tr>
                  <th scope="col" className="px-4 py-2 font-medium">Nombre</th>
                  <th scope="col" className="px-4 py-2 font-medium">Documento</th>
                  <th scope="col" className="px-4 py-2 font-medium">Teléfono</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Compras</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Gastado</th>
                  <th scope="col" className="px-4 py-2 text-right font-medium">Debe</th>
                  <th scope="col" className="px-4 py-2 font-medium">Última</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filas.map((c) => (
                  <tr key={String(c.id)}>
                    <td className="max-w-48 truncate px-4 py-2">
                      <Link href={`/app/clientes/${c.id}`} className="font-medium underline-offset-2 hover:underline">{c.nombre}</Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{c.documento || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2 tabular-nums text-ink-2">{c.telefono || '—'}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums text-ink-2">{numero(c.compras)}</td>
                    <td className="whitespace-nowrap px-4 py-2 text-right tabular-nums">{money(c.gastado)}</td>
                    <td className={`whitespace-nowrap px-4 py-2 text-right font-medium tabular-nums ${c.debe > 0 ? 'text-danger' : 'text-ink-2'}`}>
                      {c.debe > 0 ? money(c.debe) : '—'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2 text-ink-2">{c.ultima ? fecha(c.ultima) : '—'}</td>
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
