'use client';
import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cx, suave } from './ui';

// Sección plegable con apertura animada
export default function Acordeon({ titulo, abierto: inicial = false, children, className }) {
  const [abierto, setAbierto] = useState(inicial);
  const id = useId();
  return (
    <div className={cx('rounded-2xl border border-line bg-surface', className)}>
      <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)}
        className="flex w-full min-h-14 items-center justify-between gap-3 px-5 py-3 text-left font-bold cursor-pointer">
        <span>{titulo}</span>
        <motion.span animate={{ rotate: abierto ? 45 : 0 }} transition={suave} className="grid size-8 place-items-center rounded-full bg-surface-2 text-xl" aria-hidden="true">+</motion.span>
      </button>
      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={suave} className="overflow-hidden">
            <div className="grid gap-3 px-5 pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
