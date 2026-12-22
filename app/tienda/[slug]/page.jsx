/* La tienda del negocio, abierta a cualquiera: su catálogo con precios, sin cuenta y sin datos de nadie.
 * Se arma en el servidor con lo que el negocio publicó. No muestra stock, ni costos, ni su margen. */
import Link from 'next/link';
import { db } from '@/lib/db';
import { miles } from '@/lib/util';

export const dynamic = 'force-dynamic';
const soles = (n) => 'S/\u00a0' + miles(Math.round(n * 100) / 100);

async function tiendaDe(slug) {
  if (!/^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/.test(slug)) return null;
  const { rows } = await db().query("SELECT nombre, negocio, tienda FROM cuentas WHERE slug = $1 AND tienda->>'activa' = 'true'", [slug]);
  if (!rows[0]) return null;
  const n = rows[0].negocio || {}, t = rows[0].tienda || {};
  return {
    empresa: n.empresa || {},
    saludo: typeof t.saludo === 'string' ? t.saludo.slice(0, 200) : '',
    whatsapp: /^9\d{8}$/.test(String(t.whatsapp || '')) ? String(t.whatsapp) : '',
    productos: (n.productos || []).filter((p) => p && p.precio > 0).map((p) => ({ id: p.id, nombre: String(p.nombre || '').slice(0, 60), precio: p.precio })).slice(0, 200)
  };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const t = await tiendaDe(slug).catch(() => null);
  return t ? { title: (t.empresa.nombre || slug) + ' · Catálogo', description: t.saludo || 'Catálogo y precios.' } : { title: 'Tienda no encontrada' };
}

export default async function Tienda({ params }) {
  const { slug } = await params;
  let t = null;
  try { t = await tiendaDe(slug); } catch { t = null; }
  if (!t) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-3 px-4 text-center">
        <h1 className="text-2xl font-bold">Esta tienda no está abierta</h1>
        <p className="text-ink-2">Puede que el enlace esté mal escrito, o que el negocio todavía no la publique.</p>
        <Link href="/" className="justify-self-center font-bold">Ir a Yanapa RUC</Link>
      </main>
    );
  }
  const e = t.empresa;
  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-8">
      <header className="grid gap-1">
        <h1 className="text-3xl font-bold leading-tight">{e.nombre || slug}</h1>
        {e.ciudad && <p className="text-ink-2">{e.ciudad}</p>}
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
              <b className="whitespace-nowrap">{soles(p.precio)}</b>
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-2">Todavía no hay productos publicados.</p>}

      <footer className="border-t border-line pt-4 text-sm text-ink-2">
        <p>Precios referenciales; confírmalos con el negocio. Página hecha con <Link href="/">Yanapa RUC</Link>.</p>
      </footer>
    </main>
  );
}
