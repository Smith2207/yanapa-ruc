'use client';
// «¿Te sirvió?»: voto anónimo. Solo se envía sí o no y a qué respuesta o régimen se refiere.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ThumbsDown, ThumbsUp } from 'lucide-react';
import { useMemoria } from '@/lib/memoria';
import { cx } from './ui';

export function Opinion({ tipo, clave, pregunta = '¿Te sirvió?', className }) {
  // Un voto por tema en cada visita: al volver a la pantalla sigue marcado y no se cuenta dos veces
  const [enviado, setEnviado] = useMemoria('voto:' + tipo + ':' + clave, null);
  const [estado, setEstado] = useState(enviado === null ? null : 'listo'); // null | 'enviando' | 'listo' | 'error'
  const [voto, setVoto] = useState(enviado);

  const votar = async (util) => {
    if (estado === 'enviando' || estado === 'listo') return;
    setVoto(util);
    setEstado('enviando');
    try {
      const r = await fetch('/api/opinion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, clave, util })
      });
      setEstado(r.ok ? 'listo' : 'error');
      if (r.ok) setEnviado(util);
    } catch {
      setEstado('error');
    }
  };

  const boton = (util, Icono, texto) => {
    const elegido = voto === util && estado !== 'error';
    return (
      <motion.button type="button" whileTap={{ scale: 0.92 }} onClick={() => votar(util)} disabled={estado === 'enviando' || estado === 'listo'}
        aria-pressed={elegido}
        className={cx('inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 text-sm font-bold transition-colors cursor-pointer disabled:cursor-default',
          elegido ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-ink-2 hover:border-brand hover:text-brand disabled:opacity-50 disabled:hover:border-line disabled:hover:text-ink-2')}>
        <Icono className="size-4" strokeWidth={2} aria-hidden="true" />{texto}
      </motion.button>
    );
  };

  return (
    <div className={cx('flex flex-wrap items-center gap-2', className)}>
      <span className="text-sm font-semibold text-ink-2">{pregunta}</span>
      {boton(true, ThumbsUp, 'Sí')}
      {boton(false, ThumbsDown, 'No')}
      <span role="status" className="text-sm text-ink-2">
        <AnimatePresence mode="wait">
          {estado === 'listo' && <motion.span key="ok" initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }}>¡Gracias! Es anónimo.</motion.span>}
          {estado === 'error' && <motion.span key="err" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-danger">No se pudo enviar. Prueba otra vez.</motion.span>}
        </AnimatePresence>
      </span>
    </div>
  );
}
