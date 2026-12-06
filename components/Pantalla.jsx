'use client';
import { motion } from 'motion/react';
import { cx, suave } from './ui';
import { Animacion } from './Animacion';

// Panel de marca de cada pantalla (fijo a la izquierda en pantallas grandes)
export function Hero({ previo, titulo, texto, children, compacto, enfocar, animacion }) {
  const palabras = typeof titulo === 'string' ? titulo.split(' ') : null;
  return (
    <motion.div initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={suave}
      className={cx('hero-fondo rounded-[28px] shadow-suave', compacto ? 'p-5 sm:p-7' : 'p-6 sm:p-8')}>
      {/* En tablet (md hasta lg) el texto va a la izquierda y la animación a la derecha, para no alargar la pantalla */}
      <div className={cx(animacion && 'md:max-lg:grid md:max-lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:max-lg:items-center md:max-lg:gap-6')}>
      <div>
      {previo && <p className="mb-1 font-bold text-white/80">{previo}</p>}
      <h1 tabIndex={enfocar ? -1 : undefined} data-foco={enfocar ? '1' : undefined}
        className={cx('font-extrabold leading-[1.05] text-white outline-none', compacto ? 'text-[1.6rem] sm:text-4xl' : 'text-[2.1rem] sm:text-5xl')}>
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
      {animacion && <Animacion id={animacion} className="md:max-lg:mt-0" />}
      </div>
      {children}
    </motion.div>
  );
}

export function Pantalla({ hero, children }) {
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
      <div className="lg:sticky lg:top-24">{hero}</div>
      <div className="grid min-w-0 grid-cols-1 gap-5">{children}</div>
    </div>
  );
}
