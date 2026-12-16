/** Yanapa RUC: las páginas se prerenderizan como estáticas (funcionan sin señal).
 *  En el servidor solo corre /api: votos anónimos, avisos por correo y cuenta del asesor (Neon). */
const config = {
  trailingSlash: false,
  images: { unoptimized: true },
  reactStrictMode: true,
  poweredByHeader: false
};
export default config;
