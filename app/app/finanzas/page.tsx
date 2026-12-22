/* Finanzas: a quién le debes, quién te debe, en qué se te va el dinero.
 *
 * Nada de proyecciones. Es lo que ya pasó, ordenado para que se entienda. */
import { exigirContexto } from '@/lib/empresa';
import { finanzas, resumenDelMes } from '@/lib/consultas';
import { fecha, mesActual, money, numero } from '@/lib/formato';
import Link from 'next/link';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

function Deudas({ titulo, filas, vacio, tono }: { titulo: string; filas: { id: bigint; quien: string; saldo: number; desde: Date | null }[]; vacio: string; tono: 'warn' | 'danger' }) {
  const suma = filas.reduce((s, d) => s + d.saldo, 0);
  return (
    <section aria-label={titulo} className="rounded-xl border border-line bg-surface">
      <header className="flex items-baseline justify-between gap-3 border-b border-line px-4 py-3">
        <h2 className="font-[family-name:var(--font-manrope)] text-base font-semibold">{titulo}</h2>
        <span className={`text-sm font-semibold tabular-nums ${tono === 'warn' ? 'text-warn' : 'text-danger'}`}>{money(suma)}</span>
      </header>
      {filas.length === 0 ? (
        <p className="px-4 py-5 text-center text-sm text-ink-2">{vacio}</p>
      ) : (
        <ul className="divide-y divide-line">
          {filas.map((d) => (
            <li key={String(d.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="min-w-0">
                <span className="block truncate">{d.quien}</span>
                <span className="block text-xs text-ink-2">desde {fecha(d.desde)}</span>
              </span>
              <span className="shrink-0 tabular-nums">{money(d.saldo)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default async function Finanzas() {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'finanzas', 'finanzas');
  if (cerrado) return <Cerrado e={cerrado} />;

  const mes = mesActual();
  const [f, r] = await Promise.all([finanzas(ctx, mes), resumenDelMes(ctx, mes)]);
  const mayor = f.gastoPorCategoria[0]?.monto ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Finanzas</h1>
          <p className="mt-1 text-sm text-ink-2">Mes de {mes}</p>
        </div>
        <Link href="/app/finanzas/gasto" className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-brand-ink">
          Anotar un gasto
        </Link>
      </header>

      {/* Tres columnas solo desde sm: a 320 px una cifra de miles no cabe en un tercio,
          y como no puede partirse (el menos quedaría colgando) se cortaría. Apiladas, caben. */}
      <section aria-label="Entró y salió" className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Entró</p>
          <p className="mt-1 font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums text-ok">{money(r.ventasNetas)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Salió</p>
          <p className="mt-1 font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums">{money(r.compras + r.gastos)}</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Quedó</p>
          <p className={`mt-1 font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums ${r.resultado >= 0 ? 'text-ok' : 'text-danger'}`}>{money(r.resultado)}</p>
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Deudas titulo="Te deben" filas={f.porCobrar} tono="warn" vacio="Nadie te debe nada ahora mismo." />
        <Deudas titulo="Debes" filas={f.porPagar} tono="danger" vacio="No le debes nada a ningún proveedor." />
      </div>

      {f.gastoPorCategoria.length > 0 && (
        <section aria-label="En qué se va el dinero">
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">En qué se te va</h2>
          <ul className="mt-2 space-y-2">
            {f.gastoPorCategoria.map((g) => (
              <li key={g.categoria}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="capitalize">{g.categoria}</span>
                  <span className="tabular-nums">{money(g.monto)}</span>
                </div>
                {/* La barra es la misma cifra, vista de un golpe; no añade ningún dato */}
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full rounded-full bg-dorado" style={{ width: `${mayor > 0 ? Math.max(3, (g.monto / mayor) * 100) : 0}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {f.gastos.length > 0 && (
        <section aria-label="Gastos del mes">
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Gastos del mes</h2>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {f.gastos.map((g) => (
              <li key={String(g.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{g.descripcion}</span>
                  <span className="block text-xs text-ink-2">
                    {fecha(g.fecha)} · <span className="capitalize">{g.categoria}</span>{g.fijo && ' · fijo'}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{money(g.monto)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {f.caja.length > 0 && (
        <section aria-label="Cobros y pagos del mes">
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Cobros y pagos</h2>
          <p className="mt-1 text-sm text-ink-2">{numero(f.caja.length)} {f.caja.length === 1 ? 'movimiento' : 'movimientos'} de plata que entró o salió después de la operación.</p>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {f.caja.map((p) => (
              <li key={String(p.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span>
                  <span className="block">{p.tipo === 'COBRO' ? 'Te pagaron' : 'Pagaste'}</span>
                  <span className="block text-xs text-ink-2">{fecha(p.fecha)} · de una {p.referenciaTipo || 'operación'}</span>
                </span>
                <span className={`shrink-0 tabular-nums ${p.tipo === 'COBRO' ? 'text-ok' : ''}`}>{money(p.monto)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
