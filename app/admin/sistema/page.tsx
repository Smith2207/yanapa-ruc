/* La salud del sistema: qué está conectado y qué se rompe si falta.
 *
 * Enseña SI cada pieza está puesta, nunca su valor. Un panel que imprime la cadena de
 * conexión o una clave convierte una pantalla de administración en una filtración: basta
 * con que alguien mire la pantalla por encima del hombro.
 *
 * Y dice qué deja de funcionar cuando falta cada una, que es lo que hace falta saber
 * cuando algo no anda y no se sabe por dónde empezar.
 */
import { numero } from '@/lib/formato';
import { saludDelSistema } from '@/lib/adminServidor';

export const metadata = { title: 'Sistema' };

export default async function Sistema() {
  const s = await saludDelSistema();
  const faltan = s.piezas.filter((p) => !p.listo && !p.dice.startsWith('Opcional'));

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Sistema</h1>
        <p className="mt-1 text-sm text-ink-2">
          Qué está conectado. Se ve si cada pieza está puesta, nunca su valor: una clave en pantalla ya es una clave
          filtrada.
        </p>
      </header>

      {faltan.length > 0 && (
        <p className="rounded-xl border border-danger bg-danger-soft px-4 py-3 text-sm">
          Falta algo que no es opcional: {faltan.map((p) => p.nombre).join(', ')}.
        </p>
      )}

      <section aria-label="Piezas" className="rounded-xl border border-line bg-surface">
        <ul className="divide-y divide-line">
          {s.piezas.map((p) => (
            <li key={p.nombre} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 py-3">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${
                  p.listo ? 'bg-ok-soft text-ok' : p.dice.startsWith('Opcional') ? 'bg-surface-2 text-ink-2' : 'bg-danger-soft text-danger'
                }`}
              >
                {p.listo ? 'puesto' : p.dice.startsWith('Opcional') ? 'sin poner' : 'FALTA'}
              </span>
              <span className="font-medium">{p.nombre}</span>
              <span className="w-full text-xs text-ink-2 sm:w-auto sm:flex-1">{p.dice}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-label="Estado de la base" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { que: 'Migraciones', valor: numero(s.migraciones.cuantas), pie: 'última: ' + s.migraciones.ultima },
          {
            que: 'Corpus del asistente',
            valor: numero(s.corpus.fragmentos),
            pie: s.corpus.documentos === 0 ? 'sin indexar: lee la semilla' : `fragmentos, en ${numero(s.corpus.documentos)} documentos`
          },
          { que: 'Sesiones abiertas', valor: numero(s.sesionesVivas), pie: 'que todavía no vencen' },
          { que: 'Negocios borrados', valor: numero(s.empresasBorradas), pie: 'siguen en la base, no se eliminan' }
        ].map((x) => (
          <article key={x.que} className="rounded-xl border border-line bg-surface p-4">
            <p className="text-xs text-ink-2">{x.que}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{x.valor}</p>
            <p className="mt-0.5 text-xs text-ink-2">{x.pie}</p>
          </article>
        ))}
      </section>

      <p className="text-xs text-ink-2">
        Un negocio borrado conserva sus filas: en un sistema que lleva plata, borrar de verdad es perder el rastro de lo
        que pasó.
      </p>
    </div>
  );
}
