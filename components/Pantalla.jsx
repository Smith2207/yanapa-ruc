'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Play } from 'lucide-react';
import { cx, suave } from './ui';
import { Animacion } from './Animacion';

// Cabecera de cada pantalla gratis: título claro sobre el fondo, sin bloque de color, y debajo el video corto
// que muestra cómo funciona (se ve primero, como pidió el usuario; se puede ocultar). children: un dibujo que
// necesita fondo oscuro (la escalera de regímenes), que va en su propio recuadro.
export function Hero({ previo, titulo, texto, children, compacto, enfocar, animacion }) {
  const [oculta, setOculta] = useState(false);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={suave} className="grid gap-4">
      <div>
        {previo && <p className="mb-1 font-semibold text-brand">{previo}</p>}
        <h1 tabIndex={enfocar ? -1 : undefined} data-foco={enfocar ? '1' : undefined}
          className={cx('font-bold leading-[1.1] outline-none', compacto ? 'text-[1.75rem] sm:text-4xl' : 'text-[2.1rem] sm:text-5xl')}>
          {titulo}
        </h1>
        {texto && <p className="mt-2 max-w-prose text-lg text-ink-2">{texto}</p>}
      </div>
      {animacion && !oculta && (
        <div className="grid gap-1">
          <Animacion id={animacion} enHoja />
          <button type="button" onClick={() => setOculta(true)} className="justify-self-center min-h-10 cursor-pointer px-3 text-sm font-semibold text-ink-2 underline underline-offset-4 hover:text-ink">Ocultar el video</button>
        </div>
      )}
      {animacion && oculta && (
        <button type="button" onClick={() => setOculta(false)} className="inline-flex min-h-11 items-center gap-2 justify-self-start rounded-2xl bg-brand-soft px-4 text-sm font-bold text-brand cursor-pointer">
          <Play className="size-4" fill="currentColor" aria-hidden="true" />Ver el video
        </button>
      )}
      {children && <div className="hero-fondo rounded-3xl p-5 sm:p-6">{children}</div>}
    </motion.div>
  );
}

// El encabezado de las pantallas del negocio: sin panel de color, directo a los datos. children: lo que se hace ahí
export function Encabezado({ titulo, texto, volver, children }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        {volver && <button type="button" onClick={volver} className="mb-1 inline-flex min-h-11 cursor-pointer items-center gap-1 font-bold text-brand"><ArrowLeft className="size-4" aria-hidden="true" />Volver</button>}
        <h1 className="text-[1.7rem] font-extrabold leading-tight sm:text-3xl">{titulo}</h1>
        {texto && <p className="mt-0.5 text-ink-2">{texto}</p>}
      </div>
      {children}
    </div>
  );
}

// lado: lo secundario. En el celular va al final; en pantallas grandes, debajo del panel de marca, para no alargar
export function Pantalla({ hero, lado, children }) {
  return (
    <div className={cx('grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]', lado ? 'lg:grid-rows-[auto_1fr] lg:gap-x-10' : 'lg:gap-10')}>
      <div className={cx('min-w-0', !lado && 'lg:sticky lg:top-24')}>{hero}</div>
      <div className={cx('grid min-w-0 grid-cols-1 gap-5', lado && 'lg:col-start-2 lg:row-span-2 lg:row-start-1')}>{children}</div>
      {lado && <div className="min-w-0">{lado}</div>}
    </div>
  );
}
