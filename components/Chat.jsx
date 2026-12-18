'use client';
// Conversación reutilizable: Preguntar (SUNAT con fuente) y Tu contador (con los números del negocio).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Boton, Escuchar, Fuente, cx, resorte } from './ui';
import { Opinion } from './Opinion';

export default function Chat({ mensajes, onPreguntar, sugerencias, placeholder, accion, saludo }) {
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const fin = useRef(null);
  useEffect(() => { if (mensajes.length) fin.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [mensajes.length]);

  const enviar = (t) => {
    const q = String(t).trim();
    if (!q || pensando) return;
    setTexto('');
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce) { onPreguntar(q); return; }
    setPensando(true);
    setTimeout(() => { onPreguntar(q); setPensando(false); }, 420);
  };

  return (
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div className="grid min-w-0 grid-cols-1 gap-3" aria-live="polite">
        {saludo && <div className="grid max-w-[94%] gap-2 rounded-3xl rounded-bl-lg border border-line bg-surface px-4 py-3">{saludo}</div>}
        <AnimatePresence initial={false}>
          {mensajes.map((m) => (
            <motion.div key={m.id} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={resorte} className="grid gap-2">
              <div className="max-w-[88%] justify-self-end rounded-3xl rounded-br-lg bg-brand px-4 py-3 font-semibold text-brand-ink">{m.yo}</div>
              <div className={cx('max-w-[94%] grid gap-2 rounded-3xl rounded-bl-lg border px-4 py-3', m.resp.intencion === 'fuera' ? 'border-warn/40 bg-warn-soft/40' : 'border-line bg-surface')}>
                <p>{m.resp.texto}</p>
                {m.resp.fuente && <Fuente fuente={m.resp.fuente} />}
                <div className="flex flex-wrap gap-2">
                  {(m.resp.acciones || []).map((a, i) => accion(a, m, i))}
                  <Escuchar soloIcono variante="fantasma" texto={m.resp.texto} className="min-w-11 px-2!" />
                </div>
                {m.resp.parecidas?.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm text-ink-2">¿O buscabas esto?</span>
                    {m.resp.parecidas.map((p) => <button key={p.id} type="button" onClick={() => enviar(p.titulo)} className="min-h-10 rounded-full border border-line px-3 py-1.5 text-left text-sm font-semibold text-brand hover:border-brand cursor-pointer">{p.titulo}</button>)}
                  </div>
                )}
                {m.resp.opinion && <Opinion tipo="respuesta" clave={m.resp.opinion} className="border-t border-line pt-2" />}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        <AnimatePresence>
          {pensando && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="flex w-20 items-center justify-center gap-1.5 rounded-3xl rounded-bl-lg border border-line bg-surface px-4 py-4" aria-label="Escribiendo">
              {[0, 1, 2].map((i) => <motion.span key={i} className="size-2 rounded-full bg-ink-2" animate={{ y: [0, -5, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }} />)}
            </motion.div>
          )}
        </AnimatePresence>
        <div ref={fin} />
      </div>

      <form onSubmit={(e) => { e.preventDefault(); enviar(texto); }} className="flex min-w-0 gap-2">
        <label htmlFor="chat-texto" className="sr-only">Tu pregunta</label>
        <input id="chat-texto" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={placeholder} autoComplete="off"
          className="min-h-14 w-0 min-w-0 flex-1 rounded-2xl border-2 border-line bg-surface px-4 font-semibold outline-none focus:border-brand" />
        <Boton type="submit" ancho={false} disabled={pensando}>Enviar</Boton>
      </form>
      {/* Al empezar se ven todas; ya en la conversación pasan a una sola fila para no alejar la respuesta */}
      <div className={cx('flex gap-2', mensajes.length ? 'sin-barra -mx-5 overflow-x-auto px-5 py-1' : 'flex-wrap')}>
        {sugerencias.map((s) => (
          <motion.button key={s} type="button" whileTap={{ scale: 0.96 }} onClick={() => enviar(s)}
            className={cx('min-h-10 rounded-full border border-line bg-surface px-4 py-2 text-left text-sm font-semibold hover:border-brand hover:text-brand cursor-pointer transition-colors', mensajes.length > 0 && 'shrink-0 whitespace-nowrap')}>
            {s}
          </motion.button>
        ))}
      </div>
    </div>
  );
}
