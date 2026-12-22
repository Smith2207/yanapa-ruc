/* La marca, en un solo lugar.
 *
 * El producto se llama KALLPA. Hoy todavía quedan 60 y pico de archivos con el nombre
 * anterior escrito a mano; el cambio se hace de una sola pasada cuando no haya trabajo
 * a medio guardar encima. Mientras tanto, todo lo nuevo lee de aquí: así el rótulo se
 * cambia en un sitio y no en sesenta.
 *
 * Sin 'server-only': el nombre y el eslogan también se pintan en el navegador.
 */

export const marca = {
  nombre: 'KALLPA',
  descriptor: 'Plataforma inteligente de gestión empresarial',
  eslogan: 'Mucho más que administrar. Inteligencia para crecer.',
  descripcion:
    'Ventas, inventario, finanzas y tienda en línea para emprendedores y MYPES del Perú, ' +
    'con orientación tributaria respaldada en documentos de SUNAT.',
  mercado: 'Puno y Juliaca, Perú',
  moneda: 'PEN',
  simboloMoneda: 'S/',
  zonaHoraria: 'America/Lima',
  idioma: 'es-PE'
} as const;

/* Los colores de la marca. Las pantallas usan las variables de app/globals.css
 * (bg-brand, text-ink-2…), nunca estos valores: aquí están para el manifiesto,
 * el themeColor y cualquier sitio que exija un hexadecimal literal. */
export const colores = {
  azulNoche: '#101C2C',
  dorado: '#D5A85D',
  blancoHumo: '#F4F6F8',
  pizarra: '#26384B',
  grisNeutro: '#5A6B7D'
} as const;

/* De dónde cuelgan las tiendas públicas.
 *
 * Primera implementación: <dominio>/tienda/<slug>, una sola app en Vercel.
 * No se crea un proyecto ni un subdominio *.vercel.app por negocio: Vercel no da
 * subdominios arbitrarios dentro de un mismo proyecto. Los dominios propios quedan
 * preparados (tabla `dominios`) pero no son obligatorios para abrir una tienda. */
export const tiendas = {
  base: '/tienda',
  /** El enlace público y permanente de una tienda. */
  enlace(slug: string, origen = ''): string {
    return `${origen}${tiendas.base}/${slug}`;
  },
  /** Mismo patrón que valida la base: minúsculas, números y guiones, de 3 a 32. */
  patron: /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/
} as const;
