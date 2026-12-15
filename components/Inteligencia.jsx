'use client';
// Pantalla /ia: muestra cómo razona Yanapa (sistema experto, lógica difusa, buscador) y corre sus pruebas en vivo.
import { useEffect } from 'react';
import { MotionConfig } from 'motion/react';
import { reglas } from '@/lib/datos';
import { fechaCorta } from '@/lib/util';
import { Logo } from './Logo';
import IaExperto from './IaExperto';
import IaDifusa from './IaDifusa';
import IaBuscador from './IaBuscador';
import IaPruebas from './IaPruebas';

const PARTES = [['experto', 'Reglas'], ['difusa', 'Lógica difusa'], ['buscador', 'Preguntas'], ['pruebas', 'Pruebas']];

export default function Inteligencia() {
  useEffect(() => {
    // Quien entra directo a esta pantalla también la puede abrir luego sin señal
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <a href="#experto" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">Saltar al contenido</a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 pt-2.5 md:pb-2.5">
          <Logo href="/" />
          <a href="/" className="ml-auto inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-bold text-brand-ink no-underline hover:bg-brand-2 md:order-3 md:ml-0">Abrir la app</a>
          <nav aria-label="Partes" className="-mx-2 flex w-[calc(100%+1rem)] justify-between md:order-2 md:mx-auto md:w-auto">
            {PARTES.map(([id, t]) => <a key={id} href={'#' + id} className="inline-flex min-h-11 shrink-0 items-center px-2 text-[0.95rem] text-ink-2 no-underline hover:text-brand hover:underline sm:px-3">{t}</a>)}
          </nav>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl grid-cols-1 gap-20 px-4 pb-20 pt-8 lg:gap-28 lg:pt-12">
        <IaExperto />
        <IaDifusa />
        <IaBuscador />
        <IaPruebas />
      </main>
      <footer className="border-t border-line">
        <p className="mx-auto max-w-6xl px-4 py-6 text-sm text-ink-2"><strong className="text-ink">{reglas.aviso}</strong> Reglas al {fechaCorta(reglas.actualizado)}. Lo que escribes en esta pantalla no sale de tu dispositivo.</p>
      </footer>
    </MotionConfig>
  );
}

// Encabezado de cada parte: título y una o dos frases
export function Encabezado({ titulo, children, nivel: H = 'h2' }) {
  return (
    <div className="grid max-w-[62ch] gap-3">
      <H className={H === 'h1' ? 'text-4xl font-extrabold leading-[1.05] sm:text-5xl' : 'text-3xl font-extrabold leading-tight sm:text-4xl'}>{titulo}</H>
      <p className="text-ink-2">{children}</p>
    </div>
  );
}
