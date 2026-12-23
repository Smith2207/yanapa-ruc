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
import MenuPanel, { type EntradaMenu } from '@/components/MenuPanel';
import { adminActual, contadoresDelPanel } from '@/lib/adminServidor';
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

const SECCIONES: EntradaMenu[] = [
  { href: '/admin', titulo: 'Resumen', icono: 'Gauge' },
  { href: '/admin/empresas', titulo: 'Negocios', icono: 'Building2' },
  { href: '/admin/gente', titulo: 'Gente', icono: 'Users' },
  { href: '/admin/planes', titulo: 'Planes', icono: 'CreditCard' },
  { href: '/admin/documentos', titulo: 'Documentos', icono: 'BookOpenCheck' },
  { href: '/admin/movimientos', titulo: 'Movimientos', icono: 'History' },
  { href: '/admin/sistema', titulo: 'Sistema', icono: 'Activity' }
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!(await adminActual())) notFound();
  const cuantos = await contadoresDelPanel();
  const secciones = SECCIONES.map((e) =>
    e.href === '/admin/empresas' ? { ...e, cuenta: cuantos.empresas }
    : e.href === '/admin/gente' ? { ...e, cuenta: cuantos.gente }
    : e
  );

  return (
    /* La misma estructura que el panel del negocio: barra lateral en pantalla ancha, tira
     * que se desliza en el celular. Eran dos paneles del mismo producto con dos formas
     * distintas, y el del sistema desperdiciaba media pantalla en un monitor. */
    <div className="min-h-dvh bg-bg text-ink lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-surface lg:min-h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:py-5">
          <div className="min-w-0">
            <p className="truncate font-[family-name:var(--font-manrope)] text-sm font-semibold">Panel del sistema</p>
            <p className="truncate text-xs text-ink-2">toda la plataforma</p>
          </div>
          <Link
            href="/app"
            className="shrink-0 rounded-lg px-2 py-1 text-xs text-ink-2 no-underline underline-offset-2 hover:underline lg:mt-3 lg:inline-block"
          >
            Volver a {marca.nombre}
          </Link>
        </div>

        <MenuPanel entradas={secciones} raiz="/admin" etiqueta="Secciones del sistema" />
      </aside>

      {/* min-w-0: sin esto una tabla ancha empuja la página entera, porque una pista
        * 1fr de grid no baja del ancho mínimo de lo que lleva dentro. Se veía a 1024 px,
        * justo donde aparece la barra lateral. */}
      <main className="min-w-0 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
