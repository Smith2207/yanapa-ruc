/* La tienda del negocio, abierta a cualquiera: su catálogo con precios, sin cuenta y sin datos de nadie.
 * Se arma en el servidor con lo que el negocio publicó. No muestra stock, ni costos, ni su margen.
 *
 * Lee de `tiendas` y `productos`, que es donde el panel guarda. Antes leía el jsonb viejo
 * de `cuentas`, y eso dejaba un hueco callado: un negocio daba de alta sus productos en el
 * panel y su tienda seguía vacía, sin que nada dijera por qué. */
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { prisma } from '@/lib/prisma';
import { money } from '@/lib/formato';
import { tiendas } from '@/lib/marca';

export const dynamic = 'force-dynamic';

/* El dinero se escribe como en todo el sistema, con `money()`.
 *
 * Esta página usaba el `miles()` del motor viejo, que parte el número por el punto y
 * pega un decimal suelto: S/ 9.50 salía «S/ 9,5». En una página de precios abierta a
 * cualquiera eso parece un error del negocio. */

async function tiendaDe(slug) {
  if (!tiendas.patron.test(slug)) return null;

  const t = await prisma.tienda.findFirst({
    where: { slug, publicada: true, empresa: { borradoEl: null } },
    select: {
      descripcion: true, whatsapp: true, politicas: true,
      empresa: {
        select: {
          id: true, nombre: true, nombreComercial: true, direccion: true,
          /* Solo lo marcado, con precio y sin borrar. El filtro va en la consulta y no
           * después: traer productos que no se van a enseñar los pondría en el HTML de
           * una página pública aunque no se pinten. */
          productos: {
            where: { enTienda: true, activo: true, borradoEl: null, precio: { gt: 0 } },
            select: { id: true, nombre: true, precio: true },
            orderBy: { nombre: 'asc' },
            take: 200
          }
        }
      }
    }
  });
  if (!t) return null;

  const e = t.empresa;
  return {
    nombre: e.nombreComercial || e.nombre,
    direccion: e.direccion,
    saludo: t.descripcion,
    politicas: t.politicas,
    whatsapp: /^9\d{8}$/.test(t.whatsapp) ? t.whatsapp : '',
    productos: e.productos.map((p) => ({ id: String(p.id), nombre: p.nombre, precio: Number(p.precio) }))
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const t = await tiendaDe(slug).catch(() => null);
  return t ? { title: t.nombre + ' · Catálogo', description: t.saludo || 'Catálogo y precios.' } : { title: 'Tienda no encontrada' };
}

export default async function Tienda({ params }) {
  const { slug } = await params;
  let t = null;
  try { t = await tiendaDe(slug); } catch { t = null; }
  // notFound() para que esto responda 404 y no 200: antes, cualquier slug inventado
  // devolvía una página válida, y un buscador las indexaba una por una. El texto que se
  // ve está en not-found.jsx, al lado.
  if (!t) notFound();

  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
      <header className="grid gap-1">
        <h1 className="text-3xl font-bold leading-tight">{t.nombre}</h1>
        {t.direccion && <p className="text-ink-2">{t.direccion}</p>}
        {t.saludo && <p className="max-w-prose">{t.saludo}</p>}
        {t.whatsapp && (
          <a href={'https://wa.me/51' + t.whatsapp} target="_blank" rel="noopener noreferrer"
            className="mt-2 inline-flex min-h-12 items-center justify-center gap-2 justify-self-start rounded-full bg-brand px-5 font-bold text-brand-ink no-underline">
            Escribir por WhatsApp
          </a>
        )}
      </header>

      {t.productos.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {t.productos.map((p) => (
            <li key={p.id} className="flex items-baseline justify-between gap-3 rounded-3xl bg-surface p-4 ring-1 ring-borde">
              <span className="min-w-0 font-semibold">{p.nombre}</span>
              <b className="whitespace-nowrap">{money(p.precio)}</b>
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-2">Todavía no hay productos publicados.</p>}

      {t.politicas && (
        <section className="rounded-3xl bg-surface p-4 ring-1 ring-borde">
          <h2 className="font-semibold">Condiciones</h2>
          <p className="mt-1 whitespace-pre-line text-sm text-ink-2">{t.politicas}</p>
        </section>
      )}

      <footer className="border-t border-line pt-4 text-sm text-ink-2">
        <p>Precios referenciales; confírmalos con el negocio. Página hecha con <Link href="/">KALLPA</Link>.</p>
      </footer>
    </main>
  );
}
