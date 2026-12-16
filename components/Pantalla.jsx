'use client';
import { useState } from 'react';
import { motion } from 'motion/react';
import { Play } from 'lucide-react';
import { cx, suave } from './ui';
import { Animacion } from './Animacion';

// Panel de marca de cada pantalla (fijo a la izquierda en pantallas grandes).
// plegada: en el celular, si la persona ya trae datos, la animación espera detrás de un botón para no tapar su respuesta
export function Hero({ previo, titulo, texto, children, compacto, enfocar, animacion, plegada }) {
  const [abierta, setAbierta] = useState(!plegada);
  const palabras = typeof titulo === 'string' ? titulo.split(' ') : null;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={suave}
      className={cx('hero-fondo rounded-[28px] shadow-suave', compacto ? 'p-5 sm:p-7' : 'p-6 sm:p-8')}>
      {/* En tablet (md hasta lg) el texto va a la izquierda y la animación a la derecha, para no alargar la pantalla */}
      <div className={cx(animacion && 'md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:max-lg:items-center md:max-lg:gap-6')}>
      <div>
      {previo && <p className="mb-1 font-bold text-white/80">{previo}</p>}
      <h1 tabIndex={enfocar ? -1 : undefined} data-foco={enfocar ? '1' : undefined}
        className={cx('font-extrabold leading-[1.05] text-white outline-none', compacto ? 'text-[1.6rem] sm:text-4xl' : 'text-[2.1rem] sm:text-5xl', animacion && 'md:max-xl:text-4xl')}>
        {palabras ? (
          <>
            <span className="sr-only">{titulo}</span>
            {/* El título entra palabra por palabra */}
            <span aria-hidden="true">
              {palabras.map((w, i) => (
                <motion.span key={titulo + i} className="inline-block mr-[0.25em]" initial={{ opacity: 0, y: '0.45em', filter: 'blur(4px)' }}
                  animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }} transition={{ ...suave, delay: 0.06 * i }}>{w}</motion.span>
              ))}
            </span>
          </>
        ) : titulo}
      </h1>
      {texto && <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ ...suave, delay: 0.2 }} className="mt-3 max-w-prose text-white/85">{texto}</motion.p>}
      </div>
      {animacion && <Animacion id={animacion} className={cx('md:max-lg:mt-0', !abierta && 'max-md:hidden')} />}
      {animacion && !abierta && (
        <button type="button" onClick={() => setAbierta(true)} className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-full border border-white/30 bg-white/15 px-4 text-sm font-bold text-white cursor-pointer md:hidden">
          <Play className="size-4" fill="currentColor" aria-hidden="true" />Ver la historia
        </button>
      )}
      </div>
      {children}
    </motion.div>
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
