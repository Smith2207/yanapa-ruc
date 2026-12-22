/* Impuestos. Todo lo que se ve aquí lo calcula el motor de `lib/engine.js` con sus
 * fuentes; esta pantalla no sabe ni una tasa. Y nada se presenta como una deuda
 * cierta: es la estimación de lo anotado, dicho con esas palabras. */
import Link from 'next/link';
import { exigirContexto } from '@/lib/empresa';
import { AVISO, REGLAS_AL, tributario } from '@/lib/impuestosServidor';
import { fecha, fechaLarga, hoyISO, mesActual, money } from '@/lib/formato';
import { Cerrado, revisar } from '../_acceso';

export const dynamic = 'force-dynamic';

const NOMBRE: Record<string, string> = {
  NRUS: 'Nuevo RUS', RER: 'Régimen Especial (RER)',
  RMT: 'Régimen MYPE Tributario (RMT)', RG: 'Régimen General'
};

const mesLargo = (clave: string) =>
  new Date(`${clave}-01T00:00:00Z`).toLocaleDateString('es-PE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export default async function Impuestos({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'impuestos', 'impuestos');
  if (cerrado) return <Cerrado e={cerrado} />;

  const pedido = (await searchParams).m ?? '';
  const clave = /^\d{4}-\d{2}$/.test(pedido) ? pedido : mesActual();
  const { estimacion, fechas, falta } = await tributario(ctx, clave, hoyISO());

  return (
    <div className="space-y-5">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Impuestos</h1>
        <p className="mt-1 text-sm text-ink-2">{mesLargo(clave)}</p>
      </header>

      {/* Lo que falta se dice primero y con el enlace para arreglarlo: una pantalla
          que calla lo que le falta deja a la persona creyendo que ya está todo */}
      {falta.length > 0 && (
        <div className="rounded-xl border border-warn bg-warn-soft p-4 text-sm">
          <p className="font-medium">Falta un dato del negocio para poder calcular</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-2">
            {falta.includes('regimen') && <li>Tu régimen tributario: sin él no se puede saber qué te toca pagar.</li>}
            {falta.includes('ruc') && <li>Tu RUC: el cronograma de SUNAT depende de su último dígito.</li>}
          </ul>
          <Link href="/app/configuracion" className="mt-3 inline-block underline underline-offset-2">
            Completar los datos del negocio
          </Link>
        </div>
      )}

      {estimacion && (
        <section className="space-y-3">
          <div className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs text-ink-2">Estimación de lo que pagarías por {mesLargo(clave)}</p>
            {estimacion.liquidacion.excedido ? (
              <p className="mt-2 text-sm leading-relaxed text-danger">{estimacion.liquidacion.notas[0]}</p>
            ) : (
              <>
                <p className="mt-1 text-3xl font-semibold tabular-nums whitespace-nowrap">
                  {money(estimacion.liquidacion.total ?? 0)}
                </p>
                <p className="mt-1 text-sm text-ink-2">
                  En {NOMBRE[estimacion.regimen] ?? estimacion.regimen}
                  {estimacion.liquidacion.categoria && `, categoría ${estimacion.liquidacion.categoria}`}
                </p>
              </>
            )}

            {estimacion.liquidacion.lineas.length > 0 && (
              <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
                {estimacion.liquidacion.lineas.map((l, i) => (
                  <li key={i} className={`flex items-baseline justify-between gap-3 py-2 ${l.fuerte ? 'font-medium' : 'text-ink-2'}`}>
                    <span className="min-w-0">{l.concepto}</span>
                    <span className="shrink-0 tabular-nums whitespace-nowrap">{money(l.monto)}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-xs text-ink-2">Vendiste</p>
              <p className="mt-1 text-lg font-semibold tabular-nums whitespace-nowrap">{money(estimacion.totales.ventas)}</p>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <p className="text-xs text-ink-2">Compraste con factura</p>
              <p className="mt-1 text-lg font-semibold tabular-nums whitespace-nowrap">{money(estimacion.totales.comprasConFactura)}</p>
              {estimacion.totales.comprasSinFactura > 0 && (
                <p className="mt-0.5 text-xs text-ink-2">
                  {money(estimacion.totales.comprasSinFactura)} sin factura no te dan crédito fiscal
                </p>
              )}
            </div>
            {/* Si el mes deja crédito, se dice: un saldo a favor que nadie ve es un saldo
                a favor que no se usa, y se paga de más al mes siguiente */}
            {(estimacion.liquidacion.saldoFavor ?? 0) > 0 ? (
              <div className="rounded-xl border border-line bg-surface p-4">
                <p className="text-xs text-ink-2">Saldo a favor que te queda</p>
                <p className="mt-1 text-lg font-semibold tabular-nums whitespace-nowrap text-ok">
                  {money(estimacion.liquidacion.saldoFavor ?? 0)}
                </p>
                <p className="mt-0.5 text-xs text-ink-2">Se descuenta del IGV del mes siguiente</p>
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-surface p-4">
                <p className="text-xs text-ink-2">Saldo a favor que traías</p>
                <p className="mt-1 text-lg font-semibold tabular-nums whitespace-nowrap">{money(estimacion.saldoAnterior)}</p>
                <p className="mt-0.5 text-xs text-ink-2">Del mes anterior, si lo hubo</p>
              </div>
            )}
          </div>

          {estimacion.liquidacion.notas.length > 0 && (
            <ul className="space-y-1.5 rounded-xl border border-line bg-surface p-4 text-sm leading-relaxed text-ink-2">
              {estimacion.liquidacion.notas.map((n, i) => <li key={i}>{n}</li>)}
            </ul>
          )}

          {estimacion.tareas.items.length > 0 && (
            <div className="rounded-xl border border-line bg-surface p-4">
              <h2 className="text-sm font-medium">Lo que te toca hacer</h2>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-ink-2">
                {estimacion.tareas.items.map((t, i) => <li key={i}>{t}</li>)}
              </ul>
              {estimacion.tareas.fuente?.url && (
                <a
                  href={estimacion.tareas.fuente.url} target="_blank" rel="noopener noreferrer"
                  className="mt-3 inline-block text-sm underline underline-offset-2"
                >
                  {estimacion.tareas.fuente.texto ?? 'Lo que dice SUNAT'}
                </a>
              )}
            </div>
          )}
        </section>
      )}

      {fechas && (
        <section className="rounded-xl border border-line bg-surface p-4">
          <h2 className="text-sm font-medium">Tus fechas</h2>
          <p className="mt-0.5 text-xs text-ink-2">
            Tu RUC acaba en {fechas.digito}, así que vas en el grupo {fechas.grupo} del cronograma de SUNAT.
          </p>
          <ul className="mt-3 divide-y divide-line border-t border-line text-sm">
            {fechas.proximos.map((v) => (
              <li key={v.clave} className="flex items-baseline justify-between gap-3 py-2">
                <span>{v.periodo}</span>
                <span className="shrink-0 text-right">
                  <span className="block tabular-nums">{fecha(new Date(`${v.fecha}T00:00:00Z`))}</span>
                  <span className={`block text-xs ${v.dias <= 3 ? 'text-warn' : 'text-ink-2'}`}>
                    {v.dias === 0 ? 'Es hoy' : v.dias === 1 ? 'Mañana' : `En ${v.dias} días`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="rounded-xl border border-line bg-surface-2 p-4 text-xs leading-relaxed text-ink-2">
        {AVISO} Se calcula con lo que anotaste en KALLPA, que puede no ser todo lo que hiciste, y no incluye
        percepciones, retenciones ni detracciones. Las reglas y fuentes que usa son del {fechaLarga(REGLAS_AL) ?? REGLAS_AL}.
      </p>
    </div>
  );
}
