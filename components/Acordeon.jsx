'use client';
import { useId, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { cx, suave } from './ui';

// Sección plegable con apertura animada. Icono y detalle son opcionales: con ellos parece un renglón de menú
// que dice, aun cerrado, cómo va esa parte ("2 de 5 hechas").
export default function Acordeon({ titulo, detalle, Icono, abierto: inicial = false, children, className }) {
  const [abierto, setAbierto] = useState(inicial);
  const id = useId();
  return (
    <div className={cx('min-w-0 rounded-2xl border border-line bg-surface', className)}>
      <button type="button" aria-expanded={abierto} aria-controls={id} onClick={() => setAbierto(!abierto)}
        className={cx('flex w-full min-h-14 items-center justify-between gap-3 py-3 text-left font-bold cursor-pointer', Icono ? 'px-4' : 'px-5')}>
        <span className="flex min-w-0 items-center gap-3">
          {Icono && <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><Icono className="size-5" strokeWidth={1.75} /></span>}
          <span className="grid min-w-0 leading-tight"><span>{titulo}</span>{detalle && <span className="text-sm font-semibold text-ink-2">{detalle}</span>}</span>
        </span>
        <motion.span animate={{ rotate: abierto ? 45 : 0 }} transition={suave} className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-2 text-xl" aria-hidden="true">+</motion.span>
      </button>
      <AnimatePresence initial={false}>
        {abierto && (
          <motion.div id={id} initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={suave} className="overflow-hidden">
            <div className="grid grid-cols-1 gap-3 px-5 pb-5">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
