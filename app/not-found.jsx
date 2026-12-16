// Página para direcciones que no existen
import Link from 'next/link';

export const metadata = { title: 'Página no encontrada · Yanapa RUC' };

export default function NoEncontrada() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl place-content-center gap-5 px-6 text-center">
      <div className="hero-fondo mx-auto grid size-24 place-items-center rounded-3xl font-display text-4xl font-extrabold">404</div>
      <h1 className="text-3xl font-extrabold">Esta página no existe</h1>
      <p className="text-ink-2">Puede que el enlace esté mal escrito o que la página haya cambiado de lugar.</p>
      <Link href="/" className="justify-self-center rounded-2xl bg-brand px-6 py-3 font-bold text-brand-ink no-underline">Ir a Yanapa RUC</Link>
    </main>
  );
}
