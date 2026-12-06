/** Yanapa RUC se publica como sitio estático (funciona sin servidor y sin señal). */
const config = {
  output: 'export',
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false
};
export default config;
