'use client';
import { motion } from 'motion/react';
import { cx, suave } from './ui';

// Panel de marca de cada pantalla (fijo a la izquierda en pantallas grandes)
export function Hero({ previo, titulo, texto, children, compacto, enfocar }) {
  return (
    <motion.div initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} transition={suave}
      className={cx('hero-fondo rounded-[28px] shadow-suave', compacto ? 'p-5 sm:p-7' : 'p-6 sm:p-8')}>
      {previo && <p className="mb-1 font-bold text-white/80">{previo}</p>}
      <h1 tabIndex={enfocar ? -1 : undefined} data-foco={enfocar ? '1' : undefined}
        className={cx('font-extrabold leading-[1.05] text-white outline-none', compacto ? 'text-[1.6rem] sm:text-4xl' : 'text-[2.1rem] sm:text-5xl')}>
        {titulo}
      </h1>
      {texto && <p className="mt-3 max-w-prose text-white/85">{texto}</p>}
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
