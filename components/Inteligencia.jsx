'use client';
// Pantalla /ia: muestra cómo razona Yanapa (sistema experto, lógica difusa, red neuronal, regresión, algoritmo genético, buscador y Bayes) y corre sus pruebas en vivo.
import { useEffect } from 'react';
import Link from 'next/link';
import { MotionConfig } from 'motion/react';
import { reglas } from '@/lib/datos';
import { fechaCorta } from '@/lib/util';
import { Logo } from './Logo';
import { Saltar } from './ui';
import IaExperto from './IaExperto';
import IaDifusa from './IaDifusa';
import IaBuscador from './IaBuscador';
import IaAprende from './IaAprende';
import IaPruebas from './IaPruebas';
import IaNegocio from './IaNegocio';

const PARTES = [['experto', 'Reglas'], ['difusa', 'Difusa'], ['red', 'Red'], ['genetico', 'Genético'], ['grupos', 'Grupos'], ['buscador', 'Preguntas'], ['aprende', 'Aprende'], ['pruebas', 'Pruebas']];

export default function Inteligencia() {
  useEffect(() => {
    // Quien entra directo a esta pantalla también la puede abrir luego sin señal
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return (
    <MotionConfig reducedMotion="user">
      <Saltar />
      <header className="sticky top-0 z-40 border-b border-line bg-bg">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 px-4 pt-2.5 md:pb-2.5">
          <Logo />
          <Link href="/" className="ml-auto inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-bold text-brand-ink no-underline hover:bg-brand-2 md:order-3 md:ml-0">Abrir la app</Link>
          <nav aria-label="Partes" className="sin-barra -mx-2 flex w-[calc(100%+1rem)] justify-between overflow-x-auto md:order-2 md:mx-auto md:w-auto">
            {PARTES.map(([id, t]) => <Link key={id} href={'#' + id} prefetch={false} className="inline-flex min-h-11 shrink-0 items-center px-1 text-[0.95rem] min-[360px]:px-2 text-ink-2 no-underline hover:text-brand hover:underline sm:px-3">{t}</Link>)}
          </nav>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="mx-auto grid max-w-6xl grid-cols-1 outline-none gap-20 px-4 pb-20 pt-8 lg:gap-28 lg:pt-12">
        <IaExperto />
        <IaDifusa />
        <IaNegocio />
        <IaBuscador />
        <IaAprende />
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
