'use client';
// La escalera de regímenes: cuatro escalones con los límites oficiales de ingresos al año.
// Marca dónde caen tus ventas, qué régimen te toca (turquesa) y cuáles quedaron descartados (punteado).
// Cada escalón se puede tocar para leer cómo funciona.
import { motion } from 'motion/react';
import { motor } from '@/lib/datos';
import { cx, resorte, useApp } from './ui';
import { Check, ChevronDown, X } from 'lucide-react';

const ALTURAS = [30, 50, 72, 94];

export default function Escalera({ ventasMes, estados, compacta, anima = true }) {
  const { abrir } = useApp();
  const pasos = motor.escalera;
  const marca = ventasMes != null ? motor.escalonPorVentas(ventasMes) : null;
  return (
    <div className={compacta ? 'mt-3' : 'mt-5'}>
      <div className={cx('grid grid-cols-4 items-end gap-2 sm:gap-3', compacta ? 'h-24' : 'h-48')}>
        {pasos.map((p, i) => {
          const e = estados ? estados[p.clave] : null;
          const estilo = e === 'recomendado'
            ? 'bg-gradient-to-t from-[var(--accent)] to-[#8af3e8] text-[#06302c] shadow-[0_0_30px_-6px_var(--accent)]'
            : e === 'no' ? 'border-2 border-dashed border-white/55 bg-transparent text-white/80'
              : e === 'neutro' ? 'bg-white/35 text-white' : 'bg-white/20 text-white';
          return (
            <button key={p.clave} type="button" onClick={() => abrir('detalle', { clave: p.clave, estado: e, nombre: motor.ficha(p.clave).nombre })}
              aria-label={p.nombre + ': ver cómo funciona' + (e === 'recomendado' ? '. Te corresponde' : e === 'no' ? '. Descartado para tu caso' : '')}
              className="group relative flex h-full flex-col items-stretch justify-end cursor-pointer focus-visible:outline-white">
              {marca === p.clave && (
                <motion.span layoutId="marca-ventas" transition={resorte} className="mb-1.5 text-center text-xs font-bold text-white">
                  Tus ventas<ChevronDown className="mx-auto block size-4" strokeWidth={3} aria-hidden="true" />
                </motion.span>
              )}
              <motion.span
                initial={anima ? { height: '6%', opacity: 0.4 } : false}
                animate={{ height: ALTURAS[i] + '%', opacity: 1 }}
                transition={{ ...resorte, stiffness: 260, damping: 22, delay: anima ? 0.08 * i : 0 }}
                className={cx('relative grid place-items-start justify-center rounded-t-2xl rounded-b-lg pt-2 text-xl font-extrabold transition-transform group-hover:-translate-y-1', estilo)}>
                {e === 'recomendado' && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...resorte, delay: 0.45 + 0.08 * i }} aria-hidden="true"><Check className="size-5" strokeWidth={3} /></motion.span>}
                {e === 'no' && <X className="size-5" strokeWidth={2.5} aria-hidden="true" />}
              </motion.span>
            </button>
          );
        })}
      </div>
      <div className="mt-2 grid grid-cols-4 gap-2 sm:gap-3 text-center text-white">
        {pasos.map((p) => (
          <div key={p.clave} className="leading-tight">
            <div className="font-display text-sm sm:text-base font-extrabold">{p.corto}</div>
            <div className="text-[0.72rem] sm:text-xs text-white/75">{p.limite}</div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-white/75">{compacta ? 'Toca un escalón para ver cómo funciona.' : 'Límite de ingresos al año de cada régimen. Toca un escalón para ver cómo funciona.'}</p>
    </div>
  );
}
