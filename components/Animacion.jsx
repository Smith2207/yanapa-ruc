'use client';
// Animación automática de cada pantalla: un cuento corto que pasa solo y en bucle, sin botón de play ni tiempo.
// La voz del dispositivo lo cuenta una vez por visita, frase por frase y con entonación (lib/voz.js); el texto
// de abajo sigue a la voz. Los navegadores solo dejan hablar después de que la persona toca la página.
// Se detiene sola si no está a la vista o cambias de app. Tocarla la cuenta; mientras cuenta, la pausa.
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { ESCENAS } from './Clips';
import { cx, resorte, suave, useApp } from './ui';
import { GUIONES } from '@/lib/datos';
import Voz from '@/lib/voz';
import { Volume2, VolumeX } from 'lucide-react';

const narradas = new Set();
const MINIMO = 4800;   // lo que necesita cada dibujo para terminar de moverse
const ESPERA = 650;    // deja que la pantalla termine de entrar antes de hablar

export function Animacion({ id, className, enHoja }) {
  const { voz, setVoz, tocado } = useApp();
  const { titulo, escenas } = GUIONES[id];
  const ref = useRef(null);
  const visible = useInView(ref, { amount: 0.35 });
  const [pos, setPos] = useState({ escena: 0, frase: 0, vuelta: 0 });
  const [pausa, setPausa] = useState(false);
  const [oculta, setOculta] = useState(false);
  const [hayVoz, setHayVoz] = useState(false);
  const [contando, setContando] = useState(false); // la voz está contando el cuento
  const inicioEscena = useRef(0);
  const callada = useRef(false); // el navegador no dejó hablar u otra voz la cortó: espera a que la toquen
  const corre = visible && !oculta && !pausa;

  useEffect(() => {
    setHayVoz(Voz.hayVoz());
    const f = () => setOculta(document.hidden);
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);

  const contar = useCallback(() => {
    setPausa(false);
    setContando(true);
    setPos((p) => ({ escena: 0, frase: 0, vuelta: p.vuelta + 1 }));
  }, []);

  // Empieza sola desde el principio, una vez por visita
  useEffect(() => {
    if (!corre || !voz || !tocado || !hayVoz || contando || callada.current || narradas.has(id)) return;
    const t = setTimeout(contar, ESPERA);
    return () => clearTimeout(t);
  }, [corre, voz, tocado, hayVoz, contando, id, contar]);

  useEffect(() => { inicioEscena.current = performance.now(); }, [pos.escena, pos.vuelta]);

  // Una frase a la vez: con voz, pasa cuando la voz termina; sin voz, cuando da tiempo de leerla
  useEffect(() => {
    if (!corre) return;
    const frases = escenas[pos.escena];
    const [tono, texto] = frases[pos.frase];
    let vivo = true, t = null;
    const avanzar = () => {
      if (!vivo) return;
      if (pos.frase < frases.length - 1) { setPos((p) => ({ ...p, frase: p.frase + 1 })); return; }
      t = setTimeout(() => {
        if (pos.escena < escenas.length - 1) { setPos((p) => ({ ...p, escena: p.escena + 1, frase: 0 })); return; }
        if (contando) { narradas.add(id); setContando(false); }
        setPos((p) => ({ escena: 0, frase: 0, vuelta: p.vuelta + 1 }));
      }, Math.max(0, MINIMO - (performance.now() - inicioEscena.current)));
    };
    if (!contando) {
      t = setTimeout(avanzar, Voz.tiempoLectura(texto));
      return () => { vivo = false; clearTimeout(t); };
    }
    const callarse = () => { callada.current = true; if (vivo) setContando(false); };
    const desde = escenas.slice(0, pos.escena).reduce((n, e) => n + e.length, pos.frase);
    const parar = Voz.contar([[tono, texto]], { desde, alTerminar: avanzar, alFallar: callarse, alCortar: callarse });
    return () => { vivo = false; clearTimeout(t); parar(); };
  }, [corre, contando, pos, escenas, id]);

  const Escena = ESCENAS[id][pos.escena];
  const frase = escenas[pos.escena][pos.frase][1];
  const puedeContar = hayVoz && voz && !contando;
  const tocar = () => {
    if (pausa) setPausa(false);
    else if (puedeContar) { callada.current = false; contar(); }
    else setPausa(true);
  };
  const alternarVoz = () => {
    if (voz) { setVoz(false); setContando(false); } else { setVoz(true); callada.current = false; contar(); }
  };
  const invita = puedeContar && !pausa && !narradas.has(id);

  return (
    <div ref={ref} className={cx(enHoja ? 'grid gap-2' : 'mt-4 grid gap-2', className)}>
      <p className="sr-only">{'Animación «' + titulo + '». ' + escenas.flat().map((f) => f[1]).join(' ')}</p>
      <div className={cx('relative @container aspect-[16/10] w-full overflow-hidden rounded-3xl select-none', enHoja ? 'hero-fondo shadow-alta ring-1 ring-borde' : 'bg-[#0a1516]/25 ring-1 ring-white/15')}>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div key={pos.escena + '-' + pos.vuelta} className="absolute inset-0" aria-hidden="true"
            initial={{ opacity: 0, scale: 1.04, filter: 'blur(6px)' }} animate={{ opacity: 1, scale: 1, filter: 'blur(0px)' }}
            exit={{ opacity: 0, scale: 0.98, filter: 'blur(4px)' }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }}>
            {visible ? <Escena /> : null}
          </motion.div>
        </AnimatePresence>
        <button type="button" onClick={tocar} aria-pressed={pausa} aria-label={pausa ? 'Seguir la animación' : puedeContar ? 'Escuchar la historia' : 'Pausar la animación'}
          className="absolute inset-0 z-[5] cursor-pointer rounded-[22px] focus-visible:outline-offset-[-3px]" />
        <AnimatePresence>
          {(pausa || invita) && (
            <motion.span key={pausa ? 'pausa' : 'invita'} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={resorte}
              className="pointer-events-none absolute left-3 top-3 z-10 inline-flex items-center gap-1.5 rounded-full bg-white/90 px-3 py-1 text-xs font-bold text-[#0f172a]" aria-hidden="true">
              {pausa ? 'En pausa · toca para seguir' : <><Volume2 className="size-3.5" />Toca y te lo cuento</>}
            </motion.span>
          )}
        </AnimatePresence>
        {hayVoz && (
          <button type="button" onClick={alternarVoz} aria-pressed={voz} aria-label={voz ? 'Apagar la voz' : 'Encender la voz'}
            className="absolute right-2.5 top-2.5 z-10 grid size-10 place-items-center rounded-full bg-white/15 text-lg text-white backdrop-blur hover:bg-white/25 cursor-pointer">
            {contando && corre ? <Ondas /> : voz ? <Volume2 className="size-5" aria-hidden="true" /> : <VolumeX className="size-5" aria-hidden="true" />}
          </button>
        )}
      </div>
      <div className="grid min-h-[2.8em] px-1 text-center text-sm font-semibold leading-snug sm:text-[0.95rem]" aria-hidden="true">
        <AnimatePresence mode="wait" initial={false}>
          <motion.p key={pos.escena + '-' + pos.frase + '-' + pos.vuelta} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.07 } }} transition={{ ...suave, duration: 0.18 }}
            className={enHoja ? 'text-ink' : 'text-white/90'}>
            {frase}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
}

// Tres barras que suben y bajan mientras la voz habla
function Ondas() {
  return (
    <span className="flex h-4 items-center gap-[3px]" aria-hidden="true">
      {[0, 1, 2].map((k) => (
        <motion.i key={k} className="block w-[3px] rounded-full bg-white" animate={{ height: ['35%', '100%', '50%', '85%', '35%'] }} transition={{ duration: 0.9, repeat: Infinity, delay: k * 0.15, ease: 'easeInOut' }} />
      ))}
    </span>
  );
}
