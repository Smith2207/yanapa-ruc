/* Resumen del negocio. Cada cifra sale de sumar filas, aquí, en el servidor.
 *
 * Tres reglas que no se negocian:
 *   · Lo que es dato se muestra. Lo que es estimación lo dice en la propia tarjeta.
 *   · Si no hay con qué calcular algo, se dice que falta, no se rellena con un cero.
 *   · Ninguna cifra la escribe un modelo de lenguaje.
 */
import Link from 'next/link';
import { AlertTriangle, ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { exigirContexto } from '@/lib/empresa';
import { catalogo, deudas, hayMovimiento, margenDelMes, resumenDelMes, ventasDelDia } from '@/lib/consultas';
import { fechaCorta, hoyISO, mesActual, money, numero } from '@/lib/formato';
import { COMPROBANTE, nombrar } from '@/lib/etiquetas';
import { ventas as listarVentas } from '@/lib/consultas';

export const dynamic = 'force-dynamic';

function Tarjeta({ titulo, valor, pie, tono = 'normal' }: { titulo: string; valor: string; pie?: string; tono?: 'normal' | 'bien' | 'mal' | 'aviso' }) {
  const color = tono === 'bien' ? 'text-ok' : tono === 'mal' ? 'text-danger' : tono === 'aviso' ? 'text-warn' : 'text-ink';
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-xs font-medium text-ink-2">{titulo}</p>
      <p className={`mt-1 font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums min-[360px]:text-xl sm:text-2xl ${color}`}>{valor}</p>
      {pie && <p className="mt-1 text-xs leading-snug text-ink-2">{pie}</p>}
    </div>
  );
}

export default async function Resumen() {
  const ctx = await exigirContexto();
  const mes = mesActual();
  const hoy = hoyISO();

  const [resumen, dia, margen, deuda, hay, productos, ultimas] = await Promise.all([
    resumenDelMes(ctx, mes),
    ventasDelDia(ctx, hoy),
    margenDelMes(ctx, mes),
    deudas(ctx),
    hayMovimiento(ctx),
    catalogo(ctx),
    listarVentas(ctx, { porPagina: 5 })
  ]);

  const bajos = productos.filter((p) => p.bajo);
  const cobertura = resumen.ventasNetas > 0 ? Math.round((margen.ventaCubierta / resumen.ventasNetas) * 100) : 0;

  if (!hay) {
    return (
      <div className="mx-auto max-w-lg py-8 text-center">
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Todavía no hay ventas registradas</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          Este resumen se arma con lo que anotes. Cuando registres tu primera venta vas a ver aquí cuánto
          vendiste, cuánto gastaste y qué te quedó, sin que tengas que sacar cuentas.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-2">
          Si ya venías anotando en {' '}
          <Link href="/" className="font-medium text-brand underline-offset-2 hover:underline">la pantalla de cuentas</Link>,
          esos movimientos se pasan solos a este panel.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Resumen</h1>
        <p className="mt-1 text-sm text-ink-2">
          Mes de {mes} · {numero(resumen.operaciones)} {resumen.operaciones === 1 ? 'operación registrada' : 'operaciones registradas'}
        </p>
      </header>

      <section aria-label="Indicadores del mes" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Tarjeta
          titulo="Ventas del mes"
          valor={money(resumen.ventasNetas)}
          pie={resumen.notasCredito > 0 ? `Ya se descontaron ${money(resumen.notasCredito)} en notas de crédito` : undefined}
        />
        <Tarjeta titulo="Hoy" valor={money(dia.total)} pie={`${numero(dia.cuantas)} ${dia.cuantas === 1 ? 'venta' : 'ventas'}`} />
        <Tarjeta titulo="Compras y gastos" valor={money(resumen.compras + resumen.gastos)} pie={`${money(resumen.compras)} en mercadería`} />
        <Tarjeta
          titulo="Lo que quedó"
          valor={money(resumen.resultado)}
          tono={resumen.resultado >= 0 ? 'bien' : 'mal'}
          pie="Ventas menos compras y gastos. Es caja, no utilidad para SUNAT."
        />
      </section>

      <section aria-label="Margen y deudas" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Margen estimado</p>
          {margen.lineasConCosto > 0 ? (
            <>
              <p className="mt-1 font-[family-name:var(--font-manrope)] text-xl font-semibold tabular-nums">{money(margen.margen)}</p>
              {/* Decir sobre cuánta venta se calculó es parte del número: sin eso, engaña */}
              <p className="mt-1 text-xs leading-snug text-ink-2">
                Estimación sobre {cobertura}&nbsp;% de tus ventas.
                {margen.lineasConCostoDeHoy > 0 && ` En ${numero(margen.lineasConCostoDeHoy)} de ${numero(margen.lineasConCosto)} ${margen.lineasConCosto === 1 ? 'línea' : 'líneas'} se usó el costo actual del producto, porque esa venta no guardó el costo de aquel día.`}
              </p>
            </>
          ) : (
            <p className="mt-1 text-sm leading-snug text-ink-2">
              No se puede calcular todavía: ninguna venta de este mes tiene el costo del producto anotado.
              En cuanto pongas costos, aparece.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Te deben</p>
          <p className="mt-1 flex items-center gap-1.5 font-[family-name:var(--font-manrope)] text-xl font-semibold tabular-nums">
            {deuda.porCobrar > 0 && <ArrowUpRight aria-hidden="true" className="size-4 text-warn" strokeWidth={2} />}
            {money(deuda.porCobrar)}
          </p>
          <p className="mt-1 text-xs text-ink-2">{numero(deuda.clientesDeben)} {deuda.clientesDeben === 1 ? 'venta al fiado' : 'ventas al fiado'}</p>
        </div>

        <div className="rounded-xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-ink-2">Debes</p>
          <p className="mt-1 flex items-center gap-1.5 font-[family-name:var(--font-manrope)] text-xl font-semibold tabular-nums">
            {deuda.porPagar > 0 && <ArrowDownRight aria-hidden="true" className="size-4 text-danger" strokeWidth={2} />}
            {money(deuda.porPagar)}
          </p>
          <p className="mt-1 text-xs text-ink-2">A tus proveedores</p>
        </div>
      </section>

      {bajos.length > 0 && (
        <section aria-label="Productos por acabarse" className="rounded-xl border border-warn/40 bg-warn-soft p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <AlertTriangle aria-hidden="true" className="size-4 shrink-0" strokeWidth={2} />
            {bajos.length === 1 ? 'Un producto está por acabarse' : `${numero(bajos.length)} productos están por acabarse`}
          </h2>
          <ul className="mt-2 space-y-1 text-sm">
            {bajos.slice(0, 6).map((p) => (
              <li key={String(p.id)} className="flex justify-between gap-3">
                <span className="truncate">{p.nombre}</span>
                <span className="shrink-0 tabular-nums">quedan {numero(p.stock)} · mínimo {numero(p.stockMinimo)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ultimas.filas.length > 0 && (
        <section aria-label="Últimas ventas">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Últimas ventas</h2>
            <Link href="/app/ventas" className="text-sm font-medium text-brand underline-offset-2 hover:underline">Ver todas</Link>
          </div>
          <ul className="mt-2 divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
            {ultimas.filas.map((v) => (
              <li key={String(v.id)} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate">{v.notas || v.cliente || 'Venta'}</span>
                  <span className="block text-xs text-ink-2">{fechaCorta(v.fecha)} · {nombrar(COMPROBANTE, v.comprobante)}</span>
                </span>
                <span className="shrink-0 tabular-nums">{money(v.total)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
