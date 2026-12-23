/* La gente del sistema: quién tiene cuenta, cómo entra y en qué negocios está.
 *
 * Lo que NO sale aquí, a propósito: la huella de la contraseña, el identificador de
 * Google y los datos del negocio de cada quien. Poder ver todo el sistema no es poder
 * leerle los papeles a nadie; para el tamaño de un negocio está su ficha.
 */
import Link from 'next/link';
import { fecha } from '@/lib/formato';
import { genteDelSistema } from '@/lib/adminServidor';

export const metadata = { title: 'Gente' };

export default async function Gente({ searchParams }: { searchParams: Promise<{ busca?: string }> }) {
  const { busca = '' } = await searchParams;
  const lista = await genteDelSistema({ busca });
  const conSesion = lista.filter((p) => p.sesionesVivas > 0).length;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Gente</h1>
        <p className="mt-1 text-sm text-ink-2">
          Quién tiene cuenta y en qué negocios está. Lo que cada quien anota en su negocio no se lee desde aquí.
        </p>
      </header>

      <form method="get" className="flex flex-wrap gap-2">
        <label htmlFor="busca" className="sr-only">Buscar por nombre o correo</label>
        <input
          id="busca"
          name="busca"
          defaultValue={busca}
          placeholder="Nombre o correo"
          className="min-w-0 flex-1 rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
        />
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-2">Buscar</button>
        {busca && (
          <Link href="/admin/gente" className="self-center text-sm text-ink-2 no-underline underline-offset-2 hover:underline">Quitar el filtro</Link>
        )}
      </form>

      {lista.length > 0 && (
        <p className="text-sm text-ink-2">
          {lista.length} {lista.length === 1 ? 'persona' : 'personas'}
          {busca ? ' que calzan' : ''} · {conSesion} con la sesión abierta ahora
        </p>
      )}

      {lista.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-6 text-sm text-ink-2">
          {busca ? `Nadie calza con «${busca}».` : 'Todavía no hay ninguna cuenta.'}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-line bg-surface">
          <table className="w-full min-w-[46rem] text-sm">
            <thead className="bg-surface-2 text-left text-xs text-ink-2">
              <tr>
                <th scope="col" className="px-4 py-2.5 font-medium">Persona</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Negocios</th>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Entra con</th>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Alta</th>
                <th scope="col" className="px-4 py-2.5 font-medium whitespace-nowrap">Ahora</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {lista.map((p) => (
                <tr key={p.id} className="hover:bg-surface-2">
                  <td className="px-4 py-2.5">
                    <span className="block font-medium">{p.nombre || 'Sin nombre'}</span>
                    <span className="block text-xs text-ink-2">{p.correo}</span>
                  </td>
                  <td className="px-4 py-2.5">
                    {p.empresas.length === 0 ? (
                      <span className="text-xs text-warn">sin ninguno</span>
                    ) : (
                      <ul className="flex flex-wrap gap-1">
                        {p.empresas.map((e) => (
                          <li key={e.id}>
                            <Link
                              href={`/admin/empresas/${e.id}`}
                              className="inline-block rounded-full bg-surface-2 px-2 py-0.5 text-xs no-underline hover:bg-line"
                            >
                              {e.nombre} <span className="text-ink-2">· {e.rol.toLowerCase().replace('_', ' ')}</span>
                              {e.estado !== 'ACTIVA' && <span className="text-warn"> · {e.estado.toLowerCase()}</span>}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-2">{p.entraCon}</td>
                  <td className="px-4 py-2.5 text-xs whitespace-nowrap text-ink-2">{fecha(p.creada)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">
                    {p.sesionesVivas > 0 ? (
                      <span className="rounded-full bg-ok-soft px-2 py-0.5 text-xs text-ok">dentro</span>
                    ) : (
                      <span className="text-xs text-ink-2">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
