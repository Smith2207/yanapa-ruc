/** Yanapa RUC: las páginas se prerenderizan como estáticas (funcionan sin señal).
 *  Lo único que corre en el servidor es /api/opinion (votos anónimos en Neon). */
const config = {
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false
};
export default config;
