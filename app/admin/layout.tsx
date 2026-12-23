/* El panel del sistema: quien lleva KALLPA.
 *
 * La puerta está aquí, en el servidor, y es la misma que ya usaba el panel heredado:
 * solo el correo de ADMIN_CORREO. Para cualquier otra cuenta esta dirección NO EXISTE
 * —`notFound()`, un 404 igual que el de una ruta inventada—, no un «no tienes permiso».
 * Un 403 confirma que hay algo ahí; un 404 no cuenta nada.
 *
 * Esto no sustituye a la comprobación de cada consulta: `lib/adminServidor.ts` vuelve a
 * exigirlo por su cuenta, porque una pantalla nueva puede olvidarse de pasar por aquí
 * y una consulta que mira a través de todas las empresas no puede fiarse de eso.
 */
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { Activity, BookOpenCheck, Building2, CreditCard, Gauge, Users } from 'lucide-react';
import { adminActual } from '@/lib/adminServidor';
import { marca } from '@/lib/marca';

export const dynamic = 'force-dynamic';

/* Sin `title` a propósito. Un título aquí se lo ponía también al 404 que ve quien no es
 * administrador, y ese 404 quedaba titulado distinto al de una ruta inventada: comparando
 * los dos se podía saber que /admin existe, que es justo lo que el 404 evita. El título de
 * cada pantalla lo pone la pantalla. */
export const metadata = {
  // Que no lo indexe nadie, aunque solo conteste al administrador
  robots: { index: false, follow: false }
};

const SECCIONES = [
  { href: '/admin', titulo: 'Resumen', Icono: Gauge },
  { href: '/admin/empresas', titulo: 'Negocios', Icono: Building2 },
  { href: '/admin/gente', titulo: 'Gente', Icono: Users },
  { href: '/admin/planes', titulo: 'Planes', Icono: CreditCard },
  { href: '/admin/documentos', titulo: 'Documentos', Icono: BookOpenCheck },
  { href: '/admin/sistema', titulo: 'Sistema', Icono: Activity }
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await adminActual())) notFound();

  return (
    <div className="min-h-dvh bg-bg text-ink">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3">
          <p className="font-[family-name:var(--font-manrope)] text-sm font-semibold">Panel del sistema</p>
          <nav aria-label="Secciones" className="order-3 -mx-1 flex w-full gap-1 overflow-x-auto text-sm sm:order-none sm:mx-0 sm:w-auto">
            {SECCIONES.map(({ href, titulo, Icono }) => (
              <Link
                key={href}
                href={href}
                className="flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1 text-ink-2 no-underline hover:bg-surface-2 hover:text-ink"
              >
                <Icono aria-hidden="true" className="size-4" strokeWidth={1.75} />
                <span className="whitespace-nowrap">{titulo}</span>
              </Link>
            ))}
          </nav>
          <Link href="/app" className="ml-auto shrink-0 text-xs text-ink-2 no-underline underline-offset-2 hover:underline">
            Volver a {marca.nombre}
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
    </div>
  );
}
