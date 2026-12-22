/* La ficha de un negocio, y el historial de sus cambios de plan.
 *
 * El historial está aquí y no escondido porque es la prueba de la regla que más
 * tranquiliza a quien duda si bajar de plan: se ve qué módulos se cerraron y se ve que
 * la lista de lo borrado no existe, porque no se borra nada.
 */
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { fecha, numero } from '@/lib/formato';
import { fichaEmpresa } from '@/lib/adminServidor';
import { planesParaEditar } from '@/lib/adminServidor';
import { nombreModulo } from '@/lib/modulos';
import { tiendas } from '@/lib/marca';
import { MoverDePlan } from './Plan';

export const metadata = { title: 'Ficha del negocio' };

function Dato({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-2">{k}</dt>
      <dd className="mt-0.5 text-sm">{v || '—'}</dd>
    </div>
  );
}

export default async function Ficha({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await fichaEmpresa(id);
  if (!f) notFound();
  const planes = await planesParaEditar();
  const { empresa: e } = f;

  return (
    <div className="space-y-8">
      <header>
        <Link href="/admin/empresas" className="text-sm text-ink-2 no-underline underline-offset-2 hover:underline">← Negocios</Link>
        <h1 className="mt-2 font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">{e.nombre}</h1>
        <p className="mt-1 text-sm text-ink-2">
          Alta el {fecha(e.creada)} · plan {e.planId ?? 'sin plan'}
          {e.estado && e.estado !== 'ACTIVA' && ` · ${e.estado.toLowerCase()}`}
        </p>
      </header>

      <section aria-labelledby="ficha" className="rounded-xl border border-line bg-surface p-5">
        <h2 id="ficha" className="font-[family-name:var(--font-manrope)] text-lg font-semibold">La ficha</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          <Dato k="Documento" v={e.documento} />
          <Dato k="Régimen" v={f.regimen ?? ''} />
          <Dato k="Rubro" v={f.rubro} />
          <Dato k="Personas" v={numero(e.personas)} />
          <Dato k="Productos" v={numero(e.productos)} />
          <Dato k="Ventas anotadas" v={numero(e.ventas)} />
          <Dato k="Última venta" v={e.ultimaVenta ? fecha(e.ultimaVenta) : 'ninguna'} />
          <Dato k="Enlace" v={`/${e.slug}`} />
        </dl>
        {f.tienda && (
          <p className="mt-4 text-sm text-ink-2">
            Tienda{' '}
            {f.tienda.publicada ? (
              <Link href={tiendas.enlace(f.tienda.slug)} className="font-medium underline underline-offset-2">publicada en {tiendas.enlace(f.tienda.slug)}</Link>
            ) : (
              <span>creada pero sin publicar</span>
            )}
          </p>
        )}
        {/* Decir qué NO se ve desde aquí es parte de la ficha: deja claro dónde está el límite */}
        <p className="mt-4 border-t border-line pt-3 text-xs leading-relaxed text-ink-2">
          Desde aquí no se ve qué vendió, a quién ni por cuánto. Administrar la plataforma no es
          leerle los libros a nadie.
        </p>
      </section>

      <MoverDePlan empresaId={e.id} actual={e.planId} planes={planes.map((p) => ({ id: p.id, nombre: p.nombre }))} />

      <section aria-labelledby="cambios">
        <h2 id="cambios" className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Cambios de plan</h2>
        {f.cambios.length === 0 ? (
          <p className="mt-2 text-sm text-ink-2">No ha cambiado de plan desde que se dio de alta.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {f.cambios.map((c, i) => (
              <li key={i} className="rounded-xl border border-line bg-surface p-4 text-sm">
                <p>
                  <span className="text-ink-2">{fecha(c.cuando)}</span> · {c.dePlan} → <strong className="font-medium">{c.aPlan}</strong>
                </p>
                {c.motivo && <p className="mt-1 text-ink-2">{c.motivo}</p>}
                {c.abiertos.length > 0 && (
                  <p className="mt-1.5 text-xs text-ok">
                    {c.abiertos.length === 1 ? 'Se abrió' : 'Se abrieron'}: {c.abiertos.map(nombreModulo).join(', ')}
                  </p>
                )}
                {c.cerrados.length > 0 && (
                  /* Sin salto de línea antes del punto: el salto se vuelve un espacio y
                     quedaba «…Consejos del negocio .» */
                  <p className="mt-1 text-xs text-ink-2">
                    {c.cerrados.length === 1 ? 'Se cerró' : 'Se cerraron'}:{' '}
                    {`${c.cerrados.map(nombreModulo).join(', ')}. Los datos siguieron guardados.`}
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
