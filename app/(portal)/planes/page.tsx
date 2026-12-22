/* Los planes, leídos de la tabla.
 *
 * Dos cosas que esta página no hace, y las dos a propósito:
 *
 *  1. No escribe los precios en el código. Salen de la tabla `planes`, que el panel
 *     administrativo edita; si los precios de aquí y los que cobra el sistema pudieran
 *     separarse, alguien acabaría pagando algo distinto de lo que leyó.
 *  2. No tiene botón de pagar. No hay ningún proveedor de pagos conectado, y un botón
 *     que no cobra es peor que no tener botón: hace creer que ya se paga.
 *
 * Y el listado de cada plan sale de sus módulos de verdad, no de una lista escrita a
 * mano: una lista a mano se separa de lo que el plan abre, y nadie lo nota hasta que
 * alguien paga por algo que no se le abre.
 */
import Link from 'next/link';
import { Check, Clock } from 'lucide-react';
import { planes } from '@/lib/planesServidor';
import { modulosDe } from '@/lib/modulos';
import { marca } from '@/lib/marca';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Planes',
  description: `Los planes de ${marca.nombre}: qué abre cada uno y cuántos productos y personas admite. Hoy no se cobra nada.`
};

const tope = (n: number | null, uno: string, varios: string) =>
  n === null ? `${varios} sin límite` : `${n.toLocaleString('es-PE')} ${n === 1 ? uno : varios}`;

export default async function Planes() {
  const lista = (await planes()).filter((p) => p.activo);

  return (
    <div className="space-y-10">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-3xl font-extrabold tracking-tight sm:text-4xl">
          Planes
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-2">
          Cuatro, pensados para los momentos por los que pasa un negocio: desde querer saber qué te toca hasta
          despachar y trabajar con tu contador.
        </p>
      </header>

      {/* Lo primero, antes que cualquier precio */}
      <div className="rounded-xl border border-warn bg-warn-soft p-5">
        <h2 className="font-medium">Hoy no se cobra nada</h2>
        <p className="mt-1.5 leading-relaxed text-ink-2">
          Todo está abierto y no hay ningún medio de pago conectado. Los precios de abajo son una propuesta
          que todavía no ha aceptado ningún emprendedor: están aquí para que se puedan discutir, no para
          cobrarlos.
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {lista.map((p) => {
          const modulos = modulosDe(p.modulos);
          const pendientes = modulos.filter((m) => !m.listo).length;
          return (
            <article key={p.id} className="flex flex-col rounded-xl border border-line bg-surface p-6">
              <h2 className="font-[family-name:var(--font-manrope)] text-xl font-bold tracking-tight">{p.nombre}</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{p.descripcion}</p>

              <p className="mt-4">
                <span className="text-3xl font-semibold tabular-nums whitespace-nowrap">
                  {p.precioMensual === 0 ? 'Gratis' : `${marca.simboloMoneda}\u00a0${p.precioMensual}`}
                </span>
                {p.precioMensual > 0 && <span className="ml-1.5 text-sm text-ink-2">al mes, propuesto</span>}
              </p>

              <ul className="mt-4 space-y-1.5 text-sm">
                {modulos.map((m) => (
                  <li key={m.clave} className="flex items-start gap-2">
                    {m.listo
                      ? <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ok" strokeWidth={2.25} />
                      : <Clock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-ink-2" strokeWidth={2} />}
                    <span className={m.listo ? '' : 'text-ink-2'}>
                      {m.nombre}
                      {m.detalle && <span className="block text-xs text-ink-2">{m.detalle}</span>}
                    </span>
                  </li>
                ))}
              </ul>

              {pendientes > 0 && (
                <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-2">
                  <Clock aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={2} />
                  <span>
                    {pendientes === 1 ? 'Uno de estos todavía no se puede abrir' : `${pendientes} de estos todavía no se pueden abrir`}: están
                    marcados con el reloj.
                  </span>
                </p>
              )}

              <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-line pt-4 text-sm">
                <div>
                  <dt className="text-xs text-ink-2">Productos</dt>
                  <dd className="tabular-nums">{tope(p.limites.productos, 'producto', 'productos')}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-2">Personas</dt>
                  <dd className="tabular-nums">{tope(p.limites.usuarios, 'persona', 'personas')}</dd>
                </div>
              </dl>

              <Link
                href="/asistente"
                className={`mt-5 block rounded-lg px-4 py-2.5 text-center text-sm font-medium no-underline ${
                  p.precioMensual === 0 ? 'bg-brand text-brand-ink hover:bg-brand-2' : 'border border-borde text-ink hover:bg-surface-2'
                }`}
              >
                {p.precioMensual === 0 ? 'Empezar gratis' : 'Probarlo ahora, sin pagar'}
              </Link>
            </article>
          );
        })}
      </div>

      {/* La regla que más tranquiliza a quien duda si subir de plan */}
      <section className="rounded-xl border border-line bg-surface p-6">
        <h2 className="font-[family-name:var(--font-manrope)] text-xl font-bold tracking-tight">
          Bajar de plan no borra nada
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-2">
          Si algún día cambias a un plan menor, tu inventario, tus ventas y tu historial siguen donde están.
          Lo que se cierra son las pantallas, no los datos; al volver a subir, está todo dentro, tal cual.
        </p>
      </section>

      <p className="text-sm leading-relaxed text-ink-2">
        ¿Falta un plan que te calce, o sobra algo que no usarías?{' '}
        <Link href="/asistente#preguntar" className="underline underline-offset-2">Dilo desde el asistente</Link>: estos
        cuatro son una hipótesis y se cambian con lo que digan los negocios de verdad.
      </p>
    </div>
  );
}
