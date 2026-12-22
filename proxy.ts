/* KALLPA · proxy (antes `middleware`; Next 16 renombró la convención y el proxy
 * siempre corre en Node, nunca en el Edge).
 *
 * Qué hace: resolver por qué host entró la visita y, si es el de una tienda, reescribir
 * la dirección hacia la página de esa tienda. Solo reescribe; quién es el negocio lo
 * resuelve la página contra la base.
 *
 * No toca /api, los archivos de Next ni el dominio principal.
 *
 * Las tiendas cuelgan de <dominio>/tienda/<slug> (primera implementación, un solo
 * proyecto en Vercel). El prefijo corto /t/<slug> sigue respondiendo porque ya hay
 * enlaces repartidos: se mantiene hasta que el traspaso de rutas termine.
 */
import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { tiendas } from '@/lib/marca';

/* Los dominios donde vive la plataforma, no una tienda. Se configuran por entorno
 * para que cambiar de dominio no obligue a tocar el código. */
const PRINCIPALES = new Set(
  (process.env.DOMINIOS_PRINCIPALES ?? 'yanaparuc.pe,www.yanaparuc.pe,localhost,127.0.0.1')
    .split(',')
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean)
);

/* El sufijo bajo el cual <negocio>.<dominio> es la tienda de ese negocio. */
const SUFIJO = (process.env.DOMINIO_TIENDAS ?? 'yanaparuc.pe').toLowerCase();

/* Prefijos que ya son una ruta de tienda: no se vuelven a reescribir. */
const YA_ES_TIENDA = [`${tiendas.base}/`, '/t/'];

export function proxy(request: NextRequest): NextResponse {
  const host = (request.headers.get('host') ?? '').toLowerCase().split(':')[0] ?? '';
  // Sin host, el dominio de la plataforma y cualquier *.vercel.app entran derecho a la app
  if (!host || PRINCIPALES.has(host) || host.endsWith('.vercel.app')) return NextResponse.next();

  const url = request.nextUrl.clone();
  if (YA_ES_TIENDA.some((p) => url.pathname.startsWith(p))) return NextResponse.next();

  const resto = url.pathname === '/' ? '' : url.pathname;

  // <negocio>.<dominio> → la tienda de ese negocio
  const sub = host.endsWith(`.${SUFIJO}`) ? host.slice(0, -(SUFIJO.length + 1)) : null;
  if (sub && tiendas.patron.test(sub)) {
    url.pathname = `${tiendas.base}/${sub}${resto}`;
    return NextResponse.rewrite(url);
  }

  /* Dominio propio: todavía no existe.
   *
   * Aquí había una reescritura a `tienda/_dominio/<host>`, una página que nunca se
   * construyó, así que CUALQUIER host desconocido acababa en 404. Eso incluye el
   * dominio bueno de la plataforma el día que se le ponga uno en Vercel: la portada,
   * el panel y todas las tiendas caían de golpe por una variable sin configurar.
   *
   * Mientras el módulo «dominio propio» no esté hecho, un host que no reconocemos es
   * mucho más probable que sea la plataforma que la tienda de alguien, así que entra
   * derecho. Cuando esa pantalla exista, aquí vuelve la reescritura. */
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|icon.svg|manifest.json|apple-icon.png|sw.js).*)']
};
