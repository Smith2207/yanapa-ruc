'use client';
// Videos animados: escenas hechas con Motion (no son archivos de video), así pesan poco y funcionan sin señal.
// Cada escena tiene su subtítulo; la voz del dispositivo puede leerlo (no se envía nada).
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useMotionValue } from 'motion/react';
import { CLIPS, duracion, mmss } from './Clips';
import { Boton, cx, resorte, suave, useApp } from './ui';
import { paraVoz } from '@/lib/util';

function hablar(texto, alTerminar) {
  const voz = window.speechSynthesis;
  voz.cancel();
  const u = new SpeechSynthesisUtterance(paraVoz(texto));
  u.lang = 'es-PE';
  u.rate = 0.98;
  const es = voz.getVoices().filter((v) => /^es/i.test(v.lang));
  if (es.length) u.voice = es.find((v) => /es-(PE|MX|US|419)/i.test(v.lang)) || es[0];
  u.onend = u.onerror = alTerminar;
  voz.speak(u);
}

function Segmento({ estado, prog }) {
  return (
    <span className="h-1 flex-1 overflow-hidden rounded-full bg-white/30">
      {estado === 'actual'
        ? <motion.span className="block h-full origin-left rounded-full bg-white" style={{ scaleX: prog }} />
        : <span className={cx('block h-full rounded-full bg-white transition-transform origin-left', estado === 'hecho' ? 'scale-x-100' : 'scale-x-0')} />}
    </span>
  );
}

export function Reproductor({ clip, autoplay, onSiguiente, siguiente }) {
  const { ir } = useApp();
  const escenas = clip.escenas;
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(!!autoplay);
  const [fin, setFin] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [voz, setVoz] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const [seg, setSeg] = useState(0);
  const prog = useMotionValue(0);
  const trans = useRef(0);
  const hablando = useRef(false);
  const total = duracion(clip);
  const inicio = escenas.slice(0, i).reduce((s, e) => s + e.dur, 0);

  useEffect(() => { setHayVoz('speechSynthesis' in window); }, []);

  const irA = useCallback((n) => {
    trans.current = 0;
    prog.set(0);
    hablando.current = false;
    setFin(false);
    const m = Math.max(0, Math.min(escenas.length - 1, n));
    setSeg(Math.floor(escenas.slice(0, m).reduce((s, e) => s + e.dur, 0)));
    setI(m);
  }, [escenas, prog]);

  const reiniciar = () => { irA(0); setVuelta((v) => v + 1); setPlay(true); };

  // Reloj del video: avanza la barra y pasa a la siguiente escena (espera a que termine la voz)
  useEffect(() => {
    if (!play || fin) return;
    let raf, previo = performance.now();
    const paso = (ahora) => {
      trans.current += Math.min(ahora - previo, 100);
      previo = ahora;
      const dur = escenas[i].dur * 1000;
      prog.set(Math.min(trans.current / dur, 1));
      const s = Math.floor((inicio * 1000 + Math.min(trans.current, dur)) / 1000);
      setSeg((x) => (x === s ? x : s));
      if (trans.current >= dur && (!hablando.current || trans.current > dur + 9000)) {
        if (i < escenas.length - 1) irA(i + 1);
        else { setFin(true); setPlay(false); }
        return;
      }
      raf = requestAnimationFrame(paso);
    };
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [play, fin, i, escenas, inicio, irA, prog]);

  // Voz: lee el subtítulo de cada escena mientras se reproduce
  useEffect(() => {
    if (!play || !voz || !hayVoz) return;
    hablando.current = true;
    hablar(escenas[i].texto, () => { hablando.current = false; });
    return () => { hablando.current = false; window.speechSynthesis.cancel(); };
  }, [play, voz, hayVoz, i, vuelta, escenas]);

  // Si la persona cambia de app o de pestaña, se pausa
  useEffect(() => {
    const f = () => { if (document.hidden) setPlay(false); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const alternar = () => { if (fin) reiniciar(); else setPlay((p) => !p); };
  const tecla = (e) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === ' ' || e.key === 'k') { e.preventDefault(); alternar(); }
    if (e.key === 'ArrowRight') { e.preventDefault(); irA(i + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); irA(i - 1); }
  };

  const Escena = escenas[i].Escena;
  return (
    <div role="region" aria-label={'Video: ' + clip.titulo + '. Espacio para pausar, flechas para cambiar de escena.'} tabIndex={0} onKeyDown={tecla}
      className="grid gap-3 rounded-[26px] outline-none focus-visible:ring-4 focus-visible:ring-accent/50">
      <div className="hero-fondo @container relative aspect-[16/10] w-full overflow-hidden rounded-[22px] shadow-suave select-none">
        <div className="absolute inset-x-3 top-3 z-20 flex gap-1.5" aria-hidden="true">
          {escenas.map((e, n) => <Segmento key={n} estado={n < i || fin ? 'hecho' : n === i ? 'actual' : 'pendiente'} prog={prog} />)}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={clip.id + '-' + i + '-' + vuelta} className="absolute inset-0" aria-hidden="true"
            initial={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }}>
            <Escena />
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={alternar} aria-label={fin ? 'Ver otra vez' : play ? 'Pausar' : 'Reproducir'}
          className="absolute inset-0 z-10 grid place-items-center cursor-pointer focus-visible:outline-none">
          <AnimatePresence>
            {!play && !fin && (
              <motion.span initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 1.2 }} transition={resorte}
                className="grid size-[18cqw] place-items-center rounded-full bg-white/90 shadow-2xl" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="ml-[8%] size-1/2 text-[var(--hero-2)]"><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
              </motion.span>
            )}
          </AnimatePresence>
        </button>
        <AnimatePresence>
          {fin && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="absolute inset-0 z-30 grid place-items-center bg-[#0b0820]/70 p-4 backdrop-blur-sm">
              <motion.div initial={{ y: 16, scale: 0.96 }} animate={{ y: 0, scale: 1 }} transition={resorte} className="grid w-full max-w-sm gap-2 text-center text-white">
                <p className="font-display text-[clamp(1.1rem,5cqw,1.8rem)] font-extrabold leading-tight">{clip.cierre}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  <Boton chico onClick={() => ir(clip.cta.vista)}>{clip.cta.texto}</Boton>
                  <Boton chico variante="claro" onClick={reiniciar}>↺ Ver otra vez</Boton>
                </div>
                {siguiente && <button type="button" onClick={onSiguiente} className="mt-1 cursor-pointer text-sm font-bold text-white underline underline-offset-4">Siguiente: {siguiente.titulo} ›</button>}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={i + '-' + vuelta} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={suave}
          className="min-h-[3.2em] rounded-2xl bg-surface-2 px-4 py-2.5 text-center font-semibold leading-snug" aria-live="polite">
          {escenas[i].texto}
        </motion.p>
      </AnimatePresence>

      <div className="flex flex-wrap items-center gap-2">
        <Boton chico ancho={false} variante="suave" onClick={() => irA(i - 1)} disabled={i === 0} aria-label="Escena anterior">‹</Boton>
        <Boton chico ancho={false} onClick={alternar} aria-label={fin ? 'Ver otra vez' : play ? 'Pausar' : 'Reproducir'} className="min-w-28">
          {fin ? '↺ Otra vez' : play ? '❚❚ Pausa' : '▶ Ver'}
        </Boton>
        <Boton chico ancho={false} variante="suave" onClick={() => irA(i + 1)} disabled={i === escenas.length - 1} aria-label="Escena siguiente">›</Boton>
        <span className="text-sm font-bold text-ink-2 tabular-nums" aria-label={'Tiempo ' + mmss(fin ? total : seg) + ' de ' + mmss(total)}>{mmss(fin ? total : seg)} / {mmss(total)}</span>
        {hayVoz && (
          <Boton chico ancho={false} variante={voz ? 'primario' : 'secundario'} className="ml-auto" aria-pressed={voz} onClick={() => setVoz((v) => !v)}>
            <span aria-hidden="true">{voz ? '🔊' : '🔈'}</span> Voz {voz ? 'activada' : 'apagada'}
          </Boton>
        )}
      </div>
    </div>
  );
}

// Hoja de videos: reproductor arriba y la lista de videos abajo
export function VideosContenido({ inicial }) {
  const [id, setId] = useState(inicial && CLIPS.some((c) => c.id === inicial) ? inicial : CLIPS[0].id);
  const n = CLIPS.findIndex((c) => c.id === id);
  const clip = CLIPS[n];
  const siguiente = CLIPS[n + 1] || null;
  return (
    <div className="grid gap-5">
      <Reproductor key={id} clip={clip} autoplay onSiguiente={() => siguiente && setId(siguiente.id)} siguiente={siguiente} />
      <div>
        <h3 className="mb-2 text-lg font-bold">Más videos cortos</h3>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {CLIPS.map((c) => (
            <motion.button key={c.id} type="button" onClick={() => setId(c.id)} aria-pressed={c.id === id} whileTap={{ scale: 0.98 }}
              className={cx('flex items-center gap-3 rounded-2xl border-2 p-2 pr-3 text-left cursor-pointer transition-colors', c.id === id ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-brand/50')}>
              <span className="hero-fondo grid size-14 shrink-0 place-items-center rounded-xl text-2xl" aria-hidden="true">{c.icono}</span>
              <span className="grid min-w-0">
                <span className="font-bold leading-tight">{c.titulo}</span>
                <span className="text-sm text-ink-2">{mmss(duracion(c))} · {c.escenas.length} escenas</span>
              </span>
            </motion.button>
          ))}
        </div>
      </div>
      <p className="text-sm text-ink-2">Son animaciones hechas en la app: no gastan datos y se ven aunque no tengas señal. La voz es la de tu dispositivo.</p>
    </div>
  );
}

// Botón “Mira cómo funciona” para el panel de cada pantalla
export function VerVideo({ id }) {
  const { abrir } = useApp();
  const clip = CLIPS.find((c) => c.id === id);
  if (!clip) return null;
  return (
    <motion.button type="button" onClick={() => abrir('videos', { id })} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }} transition={resorte}
      className="group mt-4 inline-flex items-center gap-2.5 rounded-full border border-white/30 bg-white/15 py-1.5 pl-1.5 pr-4 font-bold text-white backdrop-blur cursor-pointer hover:bg-white/25">
      <span className="relative grid size-8 place-items-center rounded-full bg-white text-[var(--hero-2)]" aria-hidden="true">
        <span className="absolute inset-0 animate-ping rounded-full bg-white/50 [animation-duration:2.4s]" />
        <svg viewBox="0 0 24 24" className="relative ml-0.5 size-4"><path d="M7 4.5v15l12-7.5z" fill="currentColor" /></svg>
      </span>
      Mira cómo funciona · {mmss(duracion(clip))}
    </motion.button>
  );
}
