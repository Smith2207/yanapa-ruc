import localFont from 'next/font/local';
import { Bricolage_Grotesque } from 'next/font/google';
import { Tema } from '@/components/Tema';
import './globals.css';

// Atkinson Hyperlegible: hecha para leer sin esfuerzo (se sirve desde la app, funciona sin señal)
const atkinson = localFont({
  src: './fonts/atkinson-latin.woff2',
  weight: '200 800',
  variable: '--font-atkinson',
  display: 'swap'
});
// Bricolage Grotesque: títulos con personalidad
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], weight: ['600', '700', '800'], variable: '--font-bricolage', display: 'swap' });

export const metadata = {
  title: 'Yanapa RUC',
  description: 'Qué régimen te corresponde, qué comprobantes emitir, cuándo declarar y cuánto pagar. Para emprendedores y MYPES de Puno. Funciona sin señal.',
  manifest: '/manifest.json',
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
  appleWebApp: { capable: true, title: 'Yanapa RUC', statusBarStyle: 'default' }
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#1d4ed8' },
    { media: '(prefers-color-scheme: dark)', color: '#0b1220' }
  ]
};

export default function RootLayout({ children }) {
  return (
    <html lang="es" suppressHydrationWarning className={`${atkinson.variable} ${bricolage.variable}`}>
      <body><Tema />{children}</body>
    </html>
  );
}
