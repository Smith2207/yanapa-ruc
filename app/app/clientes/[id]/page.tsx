/* La ficha de un cliente: lo que compró y lo que debe, con el cobro a mano.
 * Si el id no es de esta empresa, fichaCliente devuelve null y aquí sale un 404:
 * así un id ajeno no revela siquiera que exista. */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { exigirContexto } from '@/lib/empresa';
import { fichaCliente } from '@/lib/consultas';
import { fecha, hoyISO, money, numero } from '@/lib/formato';
import { COMPROBANTE, PAGO, nombrar } from '@/lib/etiquetas';
import { puedeHacer } from '@/lib/permisos';
import { Cerrado, revisar } from '../../_acceso';
import Cobro from './Cobro';

export const dynamic = 'force-dynamic';

const ESTADO: Record<string, string> = {
  PENDIENTE: 'Pendiente', PARCIAL: 'Pagada a medias', PAGADA: 'Saldada',
  VENCIDA: 'Vencida', INCOBRABLE: 'Dada por perdida'
};

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'clientes', 'clientes');
  if (cerrado) return <Cerrado e={cerrado} />;

  const { id } = await params;
  if (!/^\d{1,19}$/.test(id)) notFound();
  const f = await fichaCliente(ctx, BigInt(id));
  if (!f) notFound();

  const pendientes = f.deudas.filter((d) => d.saldo > 0 && d.estado !== 'INCOBRABLE');
  const puedeCobrar = puedeHacer(ctx.rol, 'finanzas') && ctx.plan.modulos.includes('finanzas');

  return (
    <div className="space-y-5">
      <div>
        <Link href="/app/clientes" className="text-sm text-ink-2 underline-offset-2 hover:underline">← Volver a clientes</Link>
        <h1 className="mt-2 font-[family-name:var(--font-manrope)] text-2xl font-semibold">{f.cliente.nombre}</h1>
        <p className="mt-1 text-sm text-ink-2">
          {[f.cliente.documento, f.cliente.telefono, f.cliente.correo].filter(Boolean).join(' · ') || 'Sin datos de contacto'}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Te ha comprado</p>
          <p className="mt-1 text-xl font-semibold tabular-nums whitespace-nowrap">{money(f.gastado)}</p>
          <p className="mt-0.5 text-xs text-ink-2">
            {(() => {
              const n = f.ventas.filter((v) => v.comprobante !== 'NOTA_CREDITO').length;
              return `en ${numero(n)} ${n === 1 ? 'compra' : 'compras'}`;
            })()}
          </p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs text-ink-2">Te debe</p>
          <p className={`mt-1 text-xl font-semibold tabular-nums whitespace-nowrap ${f.debe > 0 ? 'text-danger' : ''}`}>
            {money(f.debe)}
          </p>
          <p className="mt-0.5 text-xs text-ink-2">
            {pendientes.length === 0 ? 'Está al día' : `${numero(pendientes.length)} ${pendientes.length === 1 ? 'deuda pendiente' : 'deudas pendientes'}`}
          </p>
        </div>
      </div>

      {f.deudas.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Lo que debe</h2>
          <ul className="space-y-2">
            {f.deudas.map((d) => (
              <li key={String(d.id)} className="rounded-xl border border-line bg-surface p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm">
                    <span className="font-medium">{money(d.saldo)}</span>
                    <span className="text-ink-2"> de {money(d.monto)} · {ESTADO[d.estado] ?? d.estado}</span>
                  </span>
                  <span className="text-xs text-ink-2">{d.desde ? `Desde ${fecha(d.desde)}` : ''}</span>
                </div>
                {d.saldo > 0 && d.estado !== 'INCOBRABLE' && (
                  puedeCobrar
                    ? <div className="mt-2"><Cobro deudaId={String(d.id)} saldo={d.saldo} hoy={hoyISO()} /></div>
                    : <p className="mt-2 text-xs text-ink-2">Para registrar un pago hace falta acceso a finanzas.</p>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Lo que te compró</h2>
        {f.ventas.length === 0 ? (
          <p className="rounded-xl border border-line bg-surface p-6 text-center text-sm text-ink-2">
            Todavía no hay ventas registradas a este cliente.
          </p>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {f.ventas.map((v) => (
              <li key={String(v.id)} className="flex items-start justify-between gap-3 px-4 py-3">
                <span className="min-w-0 text-sm">
                  <span className="block truncate">{v.notas || `Venta ${v.numero}`}</span>
                  <span className="block text-xs text-ink-2">
                    {fecha(v.fecha)} · {nombrar(COMPROBANTE, v.comprobante)} · {nombrar(PAGO, v.metodoPago)}
                  </span>
                </span>
                <span className="shrink-0 text-sm font-semibold tabular-nums whitespace-nowrap">{money(v.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
