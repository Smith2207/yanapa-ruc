/* El panel del emprendedor. Todo lo de aquí dentro ya pasó por la sesión.
 *
 * La comprobación vive en el layout, en el servidor, y no en cada pantalla: así no
 * puede olvidarse en una ruta nueva. Cada pantalla vuelve a exigir SU módulo y SU
 * acción, porque el layout solo dice «hay sesión y hay empresa», no «puede esto».
 */
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { Boxes, FileText, LayoutDashboard, MessageCircleQuestion, Package, Receipt, ShoppingCart, Store, Users, Wallet, TrendingUp } from 'lucide-react';
import { contexto } from '@/lib/empresa';
import { adminActual } from '@/lib/adminServidor';
import { cerradoPorPlan, menuDe } from '@/lib/navegacion';
import { marca } from '@/lib/marca';
import { ROL, nombrar } from '@/lib/etiquetas';

export const dynamic = 'force-dynamic';

const ICONOS = { LayoutDashboard, Receipt, Package, ShoppingCart, Users, Boxes, Wallet, FileText, Store, MessageCircleQuestion, TrendingUp } as const;

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const ctx = await contexto();
  // Sin sesión o sin empresa: a la portada, que es donde se entra
  if (!ctx) redirect('/asistente#entrar');

  const menu = menuDe(ctx);
  const cerrado = cerradoPorPlan(ctx);
  /* El enlace al panel del sistema solo existe para quien manda. Esconderlo no es la
   * seguridad —esa está en el servidor, en app/admin/layout.tsx— pero enseñárselo a
   * todos contaría que hay un panel, y la dirección contesta 404 justamente para no
   * contarlo. */
  const admin = await adminActual();

  return (
    <div className="min-h-dvh bg-bg text-ink lg:grid lg:grid-cols-[15rem_1fr]">
      <aside className="border-b border-line bg-surface lg:min-h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center justify-between gap-3 px-4 py-3 lg:block lg:py-5">
          <div className="min-w-0">
            <p className="truncate font-[family-name:var(--font-manrope)] text-sm font-semibold">{ctx.empresa.nombre}</p>
            <p className="truncate text-xs text-ink-2">{nombrar(ROL, ctx.rol)} · plan {ctx.plan.id}</p>
          </div>
          <Link href="/" className="shrink-0 rounded-lg px-2 py-1 text-xs text-ink-2 underline-offset-2 hover:underline lg:mt-3 lg:inline-block">
            Volver a {marca.nombre}
          </Link>
        </div>

        <nav aria-label="Secciones del panel" className="px-2 pb-3 lg:pb-6">
          <ul className="flex gap-1 overflow-x-auto lg:block lg:space-y-0.5 lg:overflow-visible">
            {menu.map((e) => {
              const Icono = ICONOS[e.icono as keyof typeof ICONOS];
              return (
                <li key={e.href} className="shrink-0">
                  <Link
                    href={e.href}
                    className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-2 transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <Icono aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.75} />
                    <span className="whitespace-nowrap">{e.titulo}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          {cerrado.length > 0 && (
            <div className="mt-4 hidden border-t border-line px-3 pt-3 lg:block">
              {/* No se esconde lo que el plan no abre: se dice, y se dice cuál lo abre */}
              <p className="text-xs text-ink-2">Con un plan mayor también tendrías</p>
              <p className="mt-1 text-xs text-ink-2">{cerrado.map((e) => e.titulo).join(' · ')}</p>
              <Link href="/planes" className="mt-2 inline-block text-xs font-medium text-brand underline-offset-2 hover:underline">
                Ver los planes
              </Link>
            </div>
          )}
        </nav>
      </aside>

      <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {admin && (
          <p className="mb-4 text-xs text-ink-2">
            <Link href="/admin" className="underline underline-offset-2">Panel del sistema</Link>
          </p>
        )}
        {children}
      </main>
    </div>
  );
}
