/* La cabecera y el pie que comparten todas las páginas abiertas a cualquiera.
 *
 * Son de servidor y sin estado: el portal se sirve estático para que abra rápido con
 * datos móviles, que es como entra casi toda la gente a la que va dirigido.
 *
 * Por eso la cabecera NO dice si hay sesión abierta: para saberlo habría que leer la
 * galleta en cada visita y la página dejaría de ser estática. Se enseñan las dos
 * puertas siempre, que además es lo que necesita quien llega por primera vez.
 */
import Link from 'next/link';
import { marca } from '@/lib/marca';

const ENLACES = [
  { href: '/funcionalidades', texto: 'Qué hace' },
  { href: '/planes', texto: 'Planes' },
  { href: '/ia', texto: 'Cómo decide' }
];

export function Cabecera() {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
        <Link href="/" className="font-[family-name:var(--font-manrope)] text-lg font-extrabold tracking-tight no-underline text-ink">
          {marca.nombre}
        </Link>
        <nav aria-label="Secciones" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto text-sm sm:order-none sm:mx-0 sm:w-auto">
          {ENLACES.map((e) => (
            <Link key={e.href} href={e.href} className="whitespace-nowrap rounded-lg px-2 py-1 text-ink-2 no-underline hover:bg-surface-2 hover:text-ink">
              {e.texto}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2 text-sm">
          <Link href="/app" className="whitespace-nowrap rounded-lg px-2 py-1.5 text-ink-2 no-underline hover:bg-surface-2 hover:text-ink">
            Entrar
          </Link>
          <Link
            href="/asistente"
            className="whitespace-nowrap rounded-lg bg-brand px-3 py-1.5 font-medium text-brand-ink no-underline hover:bg-brand-2"
          >
            Probar gratis
          </Link>
        </div>
      </div>
    </header>
  );
}

export function Pie() {
  return (
    <footer className="mt-12 border-t border-line bg-surface">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 text-sm">
        <div className="grid gap-6 sm:grid-cols-3">
          <div>
            <p className="font-[family-name:var(--font-manrope)] font-extrabold tracking-tight">{marca.nombre}</p>
            <p className="mt-1 text-ink-2">{marca.descriptor}</p>
            <p className="mt-1 text-xs text-ink-2">{marca.mercado}</p>
          </div>
          <nav aria-label="Producto">
            <p className="font-medium">Producto</p>
            <ul className="mt-2 space-y-1 text-ink-2">
              <li><Link href="/funcionalidades" className="no-underline text-ink-2 hover:text-ink hover:underline underline-offset-2">Qué hace</Link></li>
              <li><Link href="/planes" className="no-underline text-ink-2 hover:text-ink hover:underline underline-offset-2">Planes</Link></li>
              <li><Link href="/asistente" className="no-underline text-ink-2 hover:text-ink hover:underline underline-offset-2">El asistente</Link></li>
              <li><Link href="/ia" className="no-underline text-ink-2 hover:text-ink hover:underline underline-offset-2">Cómo decide</Link></li>
            </ul>
          </nav>
          <div>
            <p className="font-medium">Lo que conviene saber</p>
            {/* Estas tres no son letra pequeña: son lo que la gente da por supuesto y no es
                cierto todavía. Van en todas las páginas, no escondidas en una de términos. */}
            <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-ink-2">
              <li>Las boletas y facturas son de prueba: se ven, se imprimen y se anotan, pero no se envían a SUNAT.</li>
              <li>La declaración se prepara; presentarla sigue siendo cosa tuya o de tu contador.</li>
              <li>Nunca se te pide la Clave SOL.</li>
            </ul>
          </div>
        </div>
        <p className="border-t border-line pt-4 text-xs text-ink-2">
          Hecho en Puno. Las reglas tributarias y sus fuentes están a la vista en cada respuesta.
        </p>
      </div>
    </footer>
  );
}
