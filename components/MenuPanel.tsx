'use client';
/* El menú de los dos paneles: el del negocio y el del sistema.
 *
 * Es de cliente por una sola razón: `usePathname`. Ninguno de los dos marcaba en qué
 * sección estabas, y en un panel con ocho entradas eso se nota al tercer clic: vuelves
 * a pulsar donde ya estás porque nada te dice que ya llegaste.
 *
 * Los iconos se resuelven aquí, por nombre, porque un componente no puede cruzar la
 * frontera servidor→cliente como dato. Es la misma tabla que ya existía en el layout.
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity, BookOpenCheck, Boxes, Building2, CreditCard, FileText, Gauge, History, LayoutDashboard,
  MessageCircleQuestion, Package, Receipt, ShoppingCart, Store, TrendingUp, Users, Wallet
} from 'lucide-react';

const ICONOS = {
  Activity, BookOpenCheck, Boxes, Building2, CreditCard, FileText, Gauge, History, LayoutDashboard,
  MessageCircleQuestion, Package, Receipt, ShoppingCart, Store, TrendingUp, Users, Wallet
} as const;

export type EntradaMenu = {
  href: string;
  titulo: string;
  icono: keyof typeof ICONOS;
  /** Cuántos hay, para verlo sin entrar. Opcional: el panel del negocio no lleva. */
  cuenta?: number;
};

/* Cuál está abierta.
 *
 * El prefijo cuenta, para que /admin/empresas/7 siga marcando «Negocios»: estar dentro
 * de la ficha de un negocio es estar en esa sección. Pero la raíz del panel solo se
 * marca si es exactamente ella, o sería la única entrada siempre encendida. */
export function estaAqui(href: string, ruta: string, raiz: string): boolean {
  if (href === raiz) return ruta === raiz;
  return ruta === href || ruta.startsWith(href + '/');
}

export default function MenuPanel({ entradas, raiz, etiqueta }: { entradas: readonly EntradaMenu[]; raiz: string; etiqueta: string }) {
  const ruta = usePathname() ?? '';
  return (
    <nav aria-label={etiqueta} className="px-2 pb-3 lg:pb-6">
      <ul className="flex gap-1 overflow-x-auto lg:block lg:space-y-0.5 lg:overflow-visible">
        {entradas.map((e) => {
          const Icono = ICONOS[e.icono];
          const aqui = estaAqui(e.href, ruta, raiz);
          return (
            <li key={e.href} className="shrink-0">
              <Link
                href={e.href}
                aria-current={aqui ? 'page' : undefined}
                className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm no-underline transition-colors ${
                  aqui ? 'bg-brand-soft font-medium text-brand' : 'text-ink-2 hover:bg-surface-2 hover:text-ink'
                }`}
              >
                <Icono aria-hidden="true" className="size-4 shrink-0" strokeWidth={aqui ? 2 : 1.75} />
                <span className="whitespace-nowrap">{e.titulo}</span>
                {e.cuenta !== undefined && (
                  <span className="ml-auto hidden rounded-full bg-surface-2 px-1.5 text-xs tabular-nums text-ink-2 lg:inline">
                    {e.cuenta}
                  </span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
