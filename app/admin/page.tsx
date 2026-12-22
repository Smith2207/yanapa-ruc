/* El resumen: cuántos negocios hay, en qué plan están y cuántos lo usan de verdad.
 *
 * «Activo» se mide por haber anotado una venta en 30 días, no por haber entrado. Entrar
 * no dice nada: lo que dice si el sistema le sirve a alguien es que anote su trabajo en él.
 */
import Link from 'next/link';
import { numero } from '@/lib/formato';
import { resumenDelSistema } from '@/lib/adminServidor';

export const metadata = { title: 'Resumen del sistema' };

function Cifra({ titulo, valor, nota }: { titulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl border border-line bg-surface p-4">
      <p className="text-xs text-ink-2">{titulo}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{valor}</p>
      {nota && <p className="mt-0.5 text-xs text-ink-2">{nota}</p>}
    </div>
  );
}

export default async function ResumenSistema() {
  const r = await resumenDelSistema();
  const sinUsar = r.empresas - r.activas30d;

  return (
    <div className="space-y-8">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Resumen</h1>
        <p className="mt-1 text-sm text-ink-2">Cuentas de toda la plataforma. El detalle de cada negocio es suyo y no se lee desde aquí.</p>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Cifra titulo="Negocios" valor={numero(r.empresas)} nota={r.empresasNuevas7d > 0 ? `${numero(r.empresasNuevas7d)} esta semana` : 'ninguno esta semana'} />
        <Cifra titulo="Personas" valor={numero(r.usuarios)} />
        <Cifra titulo="Anotaron algo" valor={numero(r.activas30d)} nota="en los últimos 30 días" />
        <Cifra titulo="Tiendas publicadas" valor={numero(r.tiendas)} />
      </div>

      {r.empresas > 0 && sinUsar > 0 && (
        /* La cifra incómoda, dicha y no escondida: cuántos se registraron y no volvieron.
         * Es la que dice si el producto sirve, y la que más fácil sería no enseñar. */
        <p className="rounded-xl border border-line bg-surface-2 p-4 text-sm leading-relaxed text-ink-2">
          <strong className="font-medium text-ink">{numero(sinUsar)}</strong> de {numero(r.empresas)}{' '}
          {sinUsar === 1 ? 'negocio no ha anotado nada' : 'negocios no han anotado nada'} en 30 días. Haberse
          registrado no es haberlo usado.
        </p>
      )}

      <section aria-labelledby="planes">
        <h2 id="planes" className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Por plan</h2>
        {r.porPlan.length === 0 ? (
          <p className="mt-2 text-sm text-ink-2">Todavía no hay ningún negocio con plan.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {r.porPlan.map((p) => (
              <li key={p.planId} className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
                <span className="min-w-0 flex-1 truncate text-sm">{p.nombre}</span>
                <span className="text-sm tabular-nums">{numero(p.empresas)}</span>
                {/* La barra es proporcional al mayor, no al total: comparar entre planes es lo útil */}
                <span aria-hidden="true" className="hidden h-1.5 w-32 overflow-hidden rounded-full bg-surface-2 sm:block">
                  <span className="block h-full rounded-full bg-brand" style={{ width: `${Math.round((p.empresas / (r.porPlan[0]?.empresas || 1)) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {r.porEstado.length > 0 && (
        <section aria-labelledby="estados">
          <h2 id="estados" className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Por estado</h2>
          <p className="mt-2 text-sm text-ink-2">
            {r.porEstado.map((e) => `${e.estado.toLowerCase()}: ${numero(e.empresas)}`).join(' · ')}
          </p>
        </section>
      )}

      <p className="text-sm text-ink-2">
        <Link href="/admin/empresas" className="font-medium text-brand underline-offset-2 hover:underline">Ver los negocios uno por uno</Link>
      </p>
    </div>
  );
}
