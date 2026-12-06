'use client';
// Animación automática de cada pantalla: las escenas pasan solas y en bucle, sin botón de play ni tiempo.
// La voz del dispositivo la narra con tono alegre la primera vuelta (los navegadores solo dejan hablar
// después de que la persona toca la página). Se detiene sola si no está a la vista o cambias de app.
// Tocarla la pausa (y otro toque la sigue), para quien necesite leer con calma.
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { CLIPS } from './Clips';
import { cx, resorte, suave, useApp } from './ui';
import { decir } from '@/lib/util';
import { Volume2, VolumeX } from 'lucide-react';

const narradas = new Set();

export function Animacion({ id, className, enHoja }) {
  const { voz, setVoz, tocado } = useApp();
  const clip = CLIPS.find((c) => c.id === id);
  const escenas = clip ? clip.escenas : [];
  const ref = useRef(null);
  const visible = useInView(ref, { amount: 0.35 });
  const [i, setI] = useState(0);
  const [vuelta, setVuelta] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [oculta, setOculta] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const trans = useRef(0);
  const hablando = useRef(false);
  const corre = visible && !oculta && !pausa;

  useEffect(() => {
    setHayVoz('speechSynthesis' in window);
    const f = () => setOculta(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  // Reloj: cada escena dura lo suyo y, si la voz sigue hablando, la espera
  useEffect(() => {
    if (!corre || !escenas.length) return;
    let raf, previo = performance.now();
    const paso = (ahora) => {
      trans.current += Math.min(ahora - previo, 100);
      previo = ahora;
      const dur = escenas[i].dur * 1000;
      if (trans.current >= dur && (!hablando.current || trans.current > dur + 9000)) {
        trans.current = 0;
        if (i < escenas.length - 1) setI(i + 1);
        else { setI(0); setVuelta((v) => v + 1); }
        return;
      }
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [corre, i, escenas]);

  // Voz: narra cada escena una sola vez por visita; después la animación sigue en silencio
  useEffect(() => {
    if (!corre || !voz || !tocado || !hayVoz || !clip) return;
    const clave = clip.id + ':' + i;
    if (narradas.has(clave)) return;
    narradas.add(clave);
    hablando.current = true;
    decir(escenas[i].texto, { alTerminar: () => { hablando.current = false; } });
    return () => { hablando.current = false; window.speechSynthesis.cancel(); };
  }, [corre, voz, tocado, hayVoz, i, clip, escenas]);

  if (!clip) return null;
  const Escena = escenas[i].Escena;
  const alternarVoz = () => {
    if (voz) { window.speechSynthesis?.cancel(); hablando.current = false; setVoz(false); }
    else { escenas.forEach((_, n) => narradas.delete(clip.id + ':' + n)); setVoz(true); }
  };

  return (
    <div ref={ref} className={cx(enHoja ? 'grid gap-2' : 'mt-4 grid gap-2', className)}>
      <p className="sr-only">{'Animación: ' + clip.titulo + '. ' + escenas.map((e) => e.texto).join(' ')}</p>
      <div className={cx('relative @container aspect-[16/10] w-full overflow-hidden rounded-[22px] select-none', enHoja ? 'hero-fondo shadow-suave' : 'bg-[#0b1220]/25 ring-1 ring-white/15')}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={i + '-' + vuelta} className="absolute inset-0" aria-hidden="true"
            initial={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
            {visible ? <Escena /> : null}
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={() => setPausa((p) => !p)} aria-pressed={pausa} aria-label={pausa ? 'Seguir la animación' : 'Pausar la animación'}
          className="absolute inset-0 z-[5] cursor-pointer rounded-[22px] focus-visible:outline-offset-[-3px]" />
        <AnimatePresence>
          {pausa && (
            <motion.span initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={resorte}
              className="pointer-events-none absolute left-3 top-3 z-10 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#0f172a]" aria-hidden="true">
              En pausa · toca para seguir
            </motion.span>
          )}
        </AnimatePresence>
        {hayVoz && (
          <button type="button" onClick={alternarVoz} aria-pressed={voz} aria-label={voz ? 'Apagar la voz' : 'Encender la voz'}
            className="absolute right-2.5 top-2.5 z-10 grid size-10 place-items-center rounded-full bg-white/15 text-lg backdrop-blur hover:bg-white/25 cursor-pointer">
            {voz ? <Volume2 className="size-5 text-white" aria-hidden="true" /> : <VolumeX className="size-5 text-white" aria-hidden="true" />}
          </button>
        )}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={i + '-' + vuelta} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={suave}
          className={cx('min-h-[2.8em] px-1 text-center text-sm font-semibold leading-snug sm:text-[0.95rem]', enHoja ? 'text-ink' : 'text-white/90')} aria-hidden="true">
          {escenas[i].texto}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}
