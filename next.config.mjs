/** KALLPA: las páginas se prerenderizan como estáticas (funcionan sin señal).
 *  En el servidor corren /api y las tiendas públicas, que leen de Neon. */
const config = {
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false,
  async redirects() {
    return [
      // Las tiendas pasaron de /t/<slug> a /tienda/<slug>. El prefijo corto se repartió
      // en enlaces y códigos QR, así que redirige permanente en vez de romperse.
      { source: '/t/:slug', destination: '/tienda/:slug', permanent: true },
      { source: '/t/:slug/:resto*', destination: '/tienda/:slug/:resto*', permanent: true }
    ];
  }
};
export default config;
