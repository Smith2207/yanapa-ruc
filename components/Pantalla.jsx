'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Play } from 'lucide-react';
import { cx, suave } from './ui';
import { Animacion } from './Animacion';

// Panel de marca de cada pantalla (fijo a la izquierda en pantallas grandes).
// La animación espera detrás de un botón: primero va lo que la persona vino a hacer
export function Hero({ previo, titulo, texto, children, compacto, enfocar, animacion }) {
  const [abierta, setAbierta] = useState(false);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={suave}
      className={cx('hero-fondo rounded-3xl', compacto ? 'p-5 sm:p-7' : 'p-6 sm:p-8')}>
      {/* En tablet (md hasta lg) el texto va a la izquierda y la animación a la derecha, para no alargar la pantalla */}
      <div className={cx(animacion && abierta && 'md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:max-lg:items-center md:max-lg:gap-6')}>
      <div>
      {previo && <p className="mb-1 font-bold text-white/80">{previo}</p>}
      <h1 tabIndex={enfocar ? -1 : undefined} data-foco={enfocar ? '1' : undefined}
        className={cx('font-extrabold leading-[1.05] text-white outline-none', compacto ? 'text-[1.6rem] sm:text-4xl' : 'text-[2.1rem] sm:text-5xl', animacion && 'md:max-xl:text-4xl')}>
        {titulo}
      </h1>
      {texto && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...suave, delay: 0.2 }} className="mt-3 max-w-prose text-white/85">{texto}</motion.p>}
      </div>
      {animacion && abierta && <Animacion id={animacion} className="md:max-lg:mt-0" />}
      {animacion && !abierta && (
        <button type="button" onClick={() => setAbierta(true)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-2xl border border-white/30 px-4 text-sm font-bold text-white cursor-pointer hover:bg-white/10">
          <Play className="size-4" fill="currentColor" aria-hidden="true" />Ver un ejemplo
        </button>
      )}
      </div>
      {children}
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
