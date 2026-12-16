'use client';
// Piezas de interfaz reutilizables: botones, tarjetas, campos, hojas, avisos y números animados.
import { createContext, useContext, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, animate, useReducedMotion } from 'motion/react';
import { soles } from '@/lib/util';
import Voz from '@/lib/voz';
import { Check, ChevronDown, ChevronRight, Square, Volume2, X } from 'lucide-react';

export const AppCtx = createContext(null);
export const useApp = () => useContext(AppCtx);

export const resorte = { type: 'spring', stiffness: 420, damping: 34 };
export const suave = { duration: 0.35, ease: [0.2, 0.8, 0.2, 1] };

export function cx(...c) { return c.filter(Boolean).join(' '); }

const VARIANTES = {
  primario: 'boton-luz relative overflow-hidden bg-brand text-brand-ink shadow-[0_8px_20px_-8px_rgb(29_78_216/0.6)] hover:bg-brand-2',
  secundario: 'bg-surface text-brand border-2 border-brand/30 hover:border-brand',
  suave: 'bg-brand-soft text-brand hover:bg-brand-soft/70',
  fantasma: 'bg-transparent text-ink-2 underline underline-offset-4 hover:text-ink',
  ok: 'bg-ok-solid text-on-ok shadow-[0_8px_20px_-8px_rgb(11_122_61/0.6)]',
  claro: 'bg-white/15 text-white border border-white/30 hover:bg-white/25 backdrop-blur'
};

export function Boton({ variante = 'primario', chico, ancho = true, className, children, ...p }) {
  const reduce = useReducedMotion();
  return (
    <motion.button
      type="button"
      whileTap={reduce ? undefined : { scale: 0.97 }}
      whileHover={reduce ? undefined : { y: -1 }}
      transition={resorte}
      className={cx(
        'inline-flex items-center justify-center gap-2 rounded-2xl font-bold cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed transition-colors',
        chico ? 'min-h-10 px-4 text-sm' : 'min-h-[52px] px-5',
        ancho && !chico ? 'w-full' : '',
        VARIANTES[variante],
        className
      )}
      {...p}
    >
      {children}
    </motion.button>
  );
}

// Tarjeta que aparece suavemente (y escalonada si va dentro de <Lista>)
export const aparecer = {
  oculto: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: suave }
};
export function Lista({ children, className, retraso = 0.06 }) {
  return (
    <motion.div className={cx('grid-cols-1 min-w-0', className)} initial="oculto" animate="visible" variants={{ visible: { transition: { staggerChildren: retraso } } }}>
      {children}
    </motion.div>
  );
}
export function Tarjeta({ children, className, titulo, extra, id, destacada, ...p }) {
  return (
    <motion.section
      id={id}
      variants={aparecer}
      className={cx('min-w-0 rounded-3xl bg-surface border p-5 sm:p-6 grid grid-cols-1 gap-4 shadow-suave', destacada ? 'border-brand/50 ring-4 ring-brand/10' : 'border-line', className)}
      {...p}
    >
      {(titulo || extra) && (
        <div className="flex items-start justify-between gap-3">
          {titulo && <h2 className="text-xl font-bold leading-tight">{titulo}</h2>}
          {extra}
        </div>
      )}
      {children}
    </motion.section>
  );
}

export function Chip({ tono = 'neutro', children, className }) {
  const t = {
    neutro: 'bg-surface-2 text-ink-2',
    marca: 'bg-brand-soft text-brand',
    ok: 'bg-ok-soft text-ok',
    aviso: 'bg-warn-soft text-warn',
    peligro: 'bg-danger-soft text-danger',
    acento: 'bg-accent-soft text-accent-ink'
  }[tono];
  return <span className={cx('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold', t, className)}>{children}</span>;
}

export function Alerta({ tono = 'aviso', children }) {
  const t = { aviso: 'bg-warn-soft text-warn', peligro: 'bg-danger-soft text-danger', ok: 'bg-ok-soft text-ok', info: 'bg-brand-soft text-brand' }[tono];
  return (
    <motion.p initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} transition={suave} className={cx('rounded-2xl px-4 py-3 font-semibold', t)} role={tono === 'peligro' ? 'alert' : undefined}>
      {children}
    </motion.p>
  );
}

// Control segmentado con indicador que se desliza
export function Segmentado({ opciones, valor, onCambio, etiqueta, envolver }) {
  const id = useId();
  const sinElegir = !opciones.some(([v]) => v === valor); // aún sin elegir, todas se ven como botones
  return (
    <div role="group" aria-label={etiqueta} className={cx('gap-1 rounded-2xl bg-surface-2 p-1 border border-line', envolver ? 'grid grid-cols-2 sm:grid-cols-4' : 'flex')}>
      {opciones.map(([v, t]) => {
        const activo = v === valor;
        return (
          <button key={v} type="button" aria-pressed={activo} onClick={() => onCambio(v)}
            className={cx('relative flex-1 min-w-0 min-h-11 rounded-xl px-2 sm:px-3 py-2 text-[0.8rem] sm:text-sm leading-tight font-bold cursor-pointer transition-colors', activo ? 'text-ink' : sinElegir ? 'bg-surface text-ink hover:text-brand' : 'text-ink-2 hover:text-ink')}>
            {activo && <motion.span layoutId={'seg-' + id} transition={resorte} className="absolute inset-0 rounded-xl bg-surface shadow-suave" />}
            <span className="relative">{t}</span>
          </button>
        );
      })}
    </div>
  );
}

// enFila: el nombre a la izquierda y la casilla a la derecha, como un renglón de cuaderno
export function Campo({ id, etiqueta, ayuda, prefijo, sufijo, error, enFila, className, ...p }) {
  return (
    <div className={cx('grid', enFila ? 'grid-cols-[minmax(0,1fr)_minmax(0,10.5rem)] items-center gap-x-3 gap-y-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,15rem)] [&>p]:col-span-2' : 'min-w-0 gap-1.5', className)}>
      {etiqueta && <label htmlFor={id} className={cx('font-bold', enFila && 'leading-tight')}>{etiqueta}</label>}
      <div className="flex items-center rounded-2xl border-2 border-line bg-surface focus-within:border-brand has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent transition-colors overflow-hidden">
        {prefijo && <span className="pl-4 font-bold text-ink-2">{prefijo}</span>}
        <input id={id} autoComplete="off" size={1} className="w-0 flex-1 min-w-0 min-h-14 bg-transparent px-4 text-xl font-bold outline-none! placeholder:text-ink-2/50" {...p} />
        {sufijo && <span className="pr-4 font-bold text-ink-2">{sufijo}</span>}
      </div>
      {ayuda && <p className="text-sm text-ink-2">{ayuda}</p>}
      {error && <p className="text-sm font-bold text-danger" role="alert">{error}</p>}
    </div>
  );
}

// Un correo: letra normal y el teclado con @ del celular
export function CampoCorreo({ onChange, ...p }) {
  return <Campo etiqueta="Tu correo" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={120} placeholder="nombre@correo.com" onChange={(e) => onChange(e.target.value)} {...p} />;
}

export function Selector({ id, etiqueta, opciones, value, onChange, className }) {
  return (
    <div className={cx('grid min-w-0 gap-1.5', className)}>
      {etiqueta && <label htmlFor={id} className="font-bold">{etiqueta}</label>}
      <span className="relative grid">
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
          className="min-h-14 w-full min-w-0 appearance-none rounded-2xl border-2 border-line bg-surface pl-4 pr-10 font-semibold outline-none focus:border-brand cursor-pointer">
          {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-5 -translate-y-1/2 text-ink-2" aria-hidden="true" />
      </span>
    </div>
  );
}

// Último dígito del RUC: diez botones grandes
export function Digitos({ valor, onElegir }) {
  const id = useId();
  return (
    <div role="group" aria-label="Último dígito de tu RUC" className="grid grid-cols-5 gap-2 sm:grid-cols-10">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
        <motion.button key={d} type="button" whileTap={{ scale: 0.92 }} onClick={() => onElegir(d)} aria-pressed={valor === d} aria-label={'Termina en ' + d}
          className={cx('relative min-h-14 rounded-2xl border-2 text-xl font-extrabold cursor-pointer', valor === d ? 'border-brand text-brand-ink' : 'border-line bg-surface hover:border-brand/50')}>
          {valor === d && <motion.span layoutId={'dig-' + id} transition={resorte} className="absolute inset-0 rounded-[14px] bg-brand" />}
          <span className="relative">{d}</span>
        </motion.button>
      ))}
    </div>
  );
}

// Casilla grande con tachado animado; plana: una preferencia, que no se tacha
export function Casilla({ checked, onChange, children, disabled, plana }) {
  return (
    <label className={cx('flex items-start gap-3 rounded-2xl px-4 py-3 cursor-pointer transition-colors', checked ? 'bg-ok-soft' : 'bg-surface-2 hover:bg-brand-soft/60')}>
      <span className="relative mt-0.5 grid place-items-center">
        <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="peer size-6 appearance-none rounded-lg border-2 border-ink-2/40 bg-surface checked:border-ok-solid checked:bg-ok-solid cursor-pointer" />
        <motion.svg viewBox="0 0 24 24" className="pointer-events-none absolute size-4 text-on-ok" initial={false} animate={{ opacity: checked ? 1 : 0, scale: checked ? 1 : 0.5 }} transition={resorte} aria-hidden="true">
          <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </motion.svg>
      </span>
      <span className={cx('transition-colors', checked && !plana && 'text-ink-2 line-through decoration-ok-solid/50')}>{children}</span>
    </label>
  );
}

export function Marca({ ok = true }) {
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...resorte, delay: 0.1 }} aria-hidden="true"
      className={cx('grid size-7 shrink-0 place-items-center rounded-full text-sm font-extrabold', ok ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger')}>
      {ok ? <Check className="size-4" strokeWidth={3} /> : <X className="size-4" strokeWidth={3} />}
    </motion.span>
  );
}

export function Fuente({ fuente }) {
  if (!fuente) return null;
  return (
    <p className="text-sm text-ink-2 imprimir-fuente">
      Fuente: <a href={fuente.url} target="_blank" rel="noopener noreferrer">{fuente.texto}</a>
    </p>
  );
}

// Varias reglas pueden venir de la misma página: cada fuente se muestra una sola vez
export function Fuentes({ lista }) {
  const unicas = lista.filter((f, i) => f && lista.findIndex((g) => g && g.url === f.url) === i);
  if (!unicas.length) return null;
  return (
    <p className="text-sm text-ink-2 imprimir-fuente">
      {unicas.length > 1 ? 'Fuentes: ' : 'Fuente: '}
      {unicas.map((f, i) => <span key={f.url}>{i > 0 && ' · '}<a href={f.url} target="_blank" rel="noopener noreferrer">{f.texto}</a></span>)}
    </p>
  );
}

// Renglón que lleva a otra pantalla; hace juego con Acordeon
export function Enlace({ Icono, titulo, detalle, onClick }) {
  return (
    <button type="button" onClick={onClick} className="flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left font-bold cursor-pointer hover:border-brand/50 transition-colors">
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><Icono className="size-5" strokeWidth={1.75} /></span>
        <span className="grid min-w-0 leading-tight"><span>{titulo}</span>{detalle && <span className="text-sm font-semibold text-ink-2">{detalle}</span>}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-ink-2" aria-hidden="true" />
    </button>
  );
}

// Número que sube contando hasta el monto
export function Monto({ valor, className }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const previo = useRef(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = soles(valor); previo.current = valor; return; }
    const c = animate(previo.current, valor, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = soles(v); } });
    previo.current = valor;
    return () => c.stop();
  }, [valor, reduce]);
  return <span ref={ref} className={className}>{soles(valor)}</span>;
}

// Botón "Escuchar": cuenta el resultado con entonación. El texto puede tener tus datos, así que solo lo lee
// una voz instalada en el dispositivo; si no hay ninguna en español, el botón no aparece.
// texto: una cadena, o una lista de [tono, frase] (ver lib/voz.js), o una función que devuelva una de las dos.
export function Escuchar({ texto, chico = true, variante = 'suave', ...p }) {
  const [hablando, setHablando] = useState(false);
  const [hay, setHay] = useState(false);
  const parar = useRef(null);
  useEffect(() => {
    const ver = () => setHay(Voz.puedeLeerTusDatos());
    ver();
    const s = window.speechSynthesis;
    s?.addEventListener?.('voiceschanged', ver);
    return () => { s?.removeEventListener?.('voiceschanged', ver); parar.current?.(); };
  }, []);
  if (!hay) return null;
  const clic = () => {
    if (hablando) { parar.current?.(); return; }
    const t = typeof texto === 'function' ? texto() : texto;
    const fin = () => setHablando(false);
    setHablando(true);
    parar.current = Voz.contar(Array.isArray(t) ? t : Voz.frasear(t), { local: true, alTerminar: fin, alCortar: fin, alFallar: fin });
  };
  return (
    <Boton variante={variante} chico={chico} ancho={false} onClick={clic} aria-pressed={hablando} {...p}>
      {hablando ? <Square className="size-4" fill="currentColor" aria-hidden="true" /> : <Volume2 className="size-[1.1rem]" aria-hidden="true" />} {hablando ? 'Detener' : 'Escuchar'}
    </Boton>
  );
}

const salida = { duration: 0.18, ease: 'easeIn' }; // irse siempre es más rápido que llegar

// Para quien navega con teclado: lleva el foco al contenido sin sumar un paso al botón Atrás
export function Saltar() {
  return <a href="#contenido" onClick={(e) => { e.preventDefault(); document.getElementById('contenido')?.focus(); }} className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">Saltar al contenido</a>;
}

// Hoja modal (abajo en celular, centrada en pantalla grande) con foco atrapado y Esc para cerrar
export function Hoja({ abierta, onCerrar, titulo, ancha, children }) {
  const ref = useRef(null);
  const previo = useRef(null);
  useEffect(() => {
    if (!abierta) return;
    previo.current = document.activeElement;
    const t = setTimeout(() => { ref.current?.querySelector('button, a, input, select, textarea')?.focus(); }, 50);
    const tecla = (e) => {
      if (e.key === 'Escape') onCerrar();
      if (e.key === 'Tab' && ref.current) {
        const f = ref.current.querySelectorAll('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const a = f[0], z = f[f.length - 1];
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); }
      }
    };
    document.addEventListener('keydown', tecla);
    document.body.style.overflow = 'hidden';
    return () => { clearTimeout(t); document.removeEventListener('keydown', tecla); document.body.style.overflow = ''; previo.current?.focus?.(); };
  }, [abierta, onCerrar]);
  return (
    <AnimatePresence>
      {abierta && (
        <motion.div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center no-imprimir" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: salida }}>
          <motion.div className="absolute inset-0 bg-[#0b1220]/60 backdrop-blur-sm" onClick={onCerrar} />
          <motion.div ref={ref} role="dialog" aria-modal="true" aria-label={titulo}
            initial={{ y: 60, opacity: 0, scale: 0.98 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0, transition: salida }} transition={resorte}
            className={cx('relative w-full max-h-[92dvh] overflow-auto rounded-t-[28px] sm:rounded-[28px] bg-surface p-5 sm:p-7 shadow-2xl', ancha ? 'sm:max-w-5xl' : 'sm:max-w-xl')}>
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-line sm:hidden" aria-hidden="true" />
            <div className="mb-4 flex items-start justify-between gap-4">
              <h2 className="text-2xl font-extrabold leading-tight">{titulo}</h2>
              <button type="button" onClick={onCerrar} aria-label="Cerrar" className="grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-lg font-bold hover:bg-brand-soft cursor-pointer"><X className="size-5" aria-hidden="true" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Avisos breves en pantalla
export function Avisos({ lista }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-28 lg:bottom-8 z-[60] flex flex-col items-center gap-2 px-4" aria-hidden="true">
      <AnimatePresence>
        {lista.map((a) => (
          <motion.div key={a.id} layout initial={{ opacity: 0, y: 20, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 10, scale: 0.95 }} transition={resorte}
            className="rounded-full bg-ink px-5 py-3 font-bold text-bg shadow-2xl">
            {a.texto}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function celebrar() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const capa = document.createElement('div');
  capa.className = 'confeti';
  capa.setAttribute('aria-hidden', 'true');
  const colores = ['#1d4ed8', '#00b8a9', '#12a150', '#ffc566', '#60a5fa'];
  for (let i = 0; i < 34; i++) {
    const p = document.createElement('i');
    p.style.left = Math.round(Math.random() * 100) + '%';
    p.style.background = colores[i % colores.length];
    p.style.animationDelay = Math.round(Math.random() * 250) + 'ms';
    p.style.setProperty('--giro', Math.round(Math.random() * 720 - 360) + 'deg');
    capa.appendChild(p);
  }
  document.body.appendChild(capa);
  setTimeout(() => capa.remove(), 1700);
}
