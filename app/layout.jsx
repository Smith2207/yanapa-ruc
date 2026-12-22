import { Inter, Manrope } from 'next/font/google';
import { Tema } from '@/components/Tema';
import { colores, marca } from '@/lib/marca';
import './globals.css';

/* Inter para leer y Manrope para los títulos. next/font las descarga durante el build y
 * las sirve desde la propia app: ninguna petición sale hacia otro sitio, y la CSP de
 * vercel.json lo deja en piedra con `font-src 'self'`.
 *
 * Antes aquí iba Atkinson Hyperlegible, elegida porque está hecha para leer con menos
 * esfuerzo. El archivo sigue en app/fonts por si se decide volver: es una línea. */
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const manrope = Manrope({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-manrope', display: 'swap' });

export const metadata = {
  title: { default: `${marca.nombre} · ${marca.descriptor}`, template: `%s · ${marca.nombre}` },
  description: marca.descripcion,
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
  appleWebApp: { capable: true, title: marca.nombre, statusBarStyle: 'default' }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: colores.azulNoche },
    { media: '(prefers-color-scheme: dark)', color: '#0a1119' }
  ]
};

export default function RootLayout({ children }) {
  return (
    <html lang="es-PE" suppressHydrationWarning className={`${inter.variable} ${manrope.variable}`}>
      <body><Tema />{children}</body>
    </html>
  );
}
