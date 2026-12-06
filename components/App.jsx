'use client';
// Estructura de Yanapa RUC: navegación, transiciones entre pantallas, hojas, avisos y estado compartido.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, LayoutGroup, MotionConfig, motion, useScroll, useSpring } from 'motion/react';
import { AppCtx, Avisos, Hoja, cx, resorte } from './ui';
import Regimen from './Regimen';
import Riesgo from './Riesgo';
import Fechas from './Fechas';
import Preguntar from './Preguntar';
import Contador from './Contador';
import Asesor from './Asesor';
import { PlanesContenido } from './Planes';
import { VideosContenido } from './Video';
import { DetalleRegimen, Guia } from './Hojas';
import { motor, reglas } from '@/lib/datos';
import { fechaCorta } from '@/lib/util';
import { usePerfil } from '@/lib/perfil';

const PESTANAS = [
  { id: 'regimen', texto: 'Mi régimen', icono: 'M3 20h5v-5h5v-5h5V5h3' },
  { id: 'riesgo', texto: 'Riesgo', icono: 'M3 17l5-6 4 3 8-9M15 5h5v5' },
  { id: 'fechas', texto: 'Fechas', icono: 'M5 5h14a1.5 1.5 0 0 1 1.5 1.5v12A1.5 1.5 0 0 1 19 20H5a1.5 1.5 0 0 1-1.5-1.5v-12A1.5 1.5 0 0 1 5 5zM3.5 10h17M8 3v4M16 3v4' },
  { id: 'preguntar', texto: 'Preguntar', icono: 'M4 5h16v11H11l-4 4v-4H4z' },
  { id: 'contador', texto: 'Mi contador', icono: 'M5 7.5h14a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 19 19.5H5A1.5 1.5 0 0 1 3.5 18V9A1.5 1.5 0 0 1 5 7.5zM9 7.5V6a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 6v1.5M3.5 13h17' }
];
const VISTAS = PESTANAS.map((p) => p.id).concat(['asesor']);
const PADRE = { asesor: 'contador' };
const ORDEN = { regimen: 0, riesgo: 1, fechas: 2, preguntar: 3, contador: 4, asesor: 5 };

// Las pantallas entran desde el lado de la pestaña elegida
const deslizar = {
  entra: (dir) => ({ opacity: 0, x: dir * 36, filter: 'blur(6px)' }),
  quieto: { opacity: 1, x: 0, filter: 'blur(0px)', transitionEnd: { filter: 'none' } },
  sale: (dir) => ({ opacity: 0, x: dir * -28, filter: 'blur(4px)' })
};

// Barra fina que muestra cuánto has bajado en la página
function Progreso() {
  const { scrollYProgress } = useScroll();
  const x = useSpring(scrollYProgress, { stiffness: 200, damping: 30, restDelta: 0.001 });
  return <motion.div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-[3px] origin-left bg-gradient-to-r from-brand to-accent" style={{ scaleX: x }} />;
}

function Icono({ d }) {
  return (
    <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

function Logo() {
  return (
    <a href="./" className="flex items-center gap-2.5 no-underline text-ink" aria-label="Yanapa RUC, ir al inicio">
      <svg viewBox="0 0 64 64" className="size-9 rounded-xl" aria-hidden="true">
        <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#1f1560" /><stop offset="1" stopColor="#5136e8" /></linearGradient></defs>
        <rect width="64" height="64" rx="16" fill="url(#lg)" />
        <path d="M12 50V41h10v-9h10v-9h10v-7h10v34z" fill="#fff" fillOpacity=".22" />
        <path d="M42 50V23h10v27z" fill="#2bd4c5" />
        <path d="M32 50V32h10v18z" fill="#fff" fillOpacity=".8" />
        <path d="M22 50v-9h10v9z" fill="#fff" fillOpacity=".5" />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight">Yanapa <span className="text-brand">RUC</span></span>
    </a>
  );
}

function Esqueleto() {
  return (
    <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-[5fr_7fr]" aria-busy="true" aria-label="Cargando">
      <div className="brillo h-64 rounded-3xl" />
      <div className="grid gap-4"><div className="brillo h-10 w-2/3 rounded-2xl" /><div className="brillo h-16 rounded-2xl" /><div className="brillo h-16 rounded-2xl" /></div>
    </div>
  );
}

export default function App() {
  const [listo, setListo] = useState(false);
  const [vista, setVista] = useState('regimen');
  const [dir, setDir] = useState(1);
  const actual = useRef('regimen');
  actual.current = vista;
  const [hoja, setHoja] = useState(null);
  const [avisos, setAvisos] = useState([]);
  const [sinSenal, setSinSenal] = useState(false);
  const [instalar, setInstalar] = useState({ evento: null, ios: false });
  const [wizard, setWizard] = useState({ hechos: {}, orden: [], dir: 1 });
  const [riesgo, setRiesgo] = useState({ regimen: 'NRUS', ventas: '', crec: '' });
  const perfil = usePerfil();
  const vivo = useRef(null);

  // Todo se monta en el navegador: así las fechas y los datos guardados nunca chocan con el HTML inicial
  useEffect(() => {
    setListo(true);
    const h = location.hash.replace('#', '');
    if (VISTAS.includes(h)) setVista(h);
    const red = () => setSinSenal(navigator.onLine === false);
    red();
    window.addEventListener('online', red);
    window.addEventListener('offline', red);
    const bip = (e) => { e.preventDefault(); setInstalar((x) => ({ ...x, evento: e })); };
    window.addEventListener('beforeinstallprompt', bip);
    setInstalar((x) => ({ ...x, ios: /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone }));
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
      // Pide guardar todo lo que la página ya cargó, para que funcione sin señal desde ya
      navigator.serviceWorker.ready.then((reg) => {
        const urls = performance.getEntriesByType('resource').map((x) => x.name)
          .filter((u) => u.startsWith(location.origin)).map((u) => u.slice(location.origin.length));
        reg.active?.postMessage({ tipo: 'guardar', urls: ['/'].concat(urls) });
      }).catch(() => {});
    }
    if ('speechSynthesis' in window) window.speechSynthesis.getVoices();
    return () => { window.removeEventListener('online', red); window.removeEventListener('offline', red); window.removeEventListener('beforeinstallprompt', bip); };
  }, []);

  const ir = useCallback((v) => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setDir((ORDEN[v] ?? 0) >= (ORDEN[actual.current] ?? 0) ? 1 : -1);
    setVista(v);
    setHoja(null);
    try { history.replaceState(null, '', '#' + v); } catch (e) { /* sin historial */ }
    window.scrollTo({ top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, []);

  const aviso = useCallback((texto) => {
    const id = Date.now() + Math.random();
    setAvisos((l) => [...l.slice(-2), { id, texto }]);
    if (vivo.current) { vivo.current.textContent = ''; setTimeout(() => { if (vivo.current) vivo.current.textContent = texto; }, 50); }
    setTimeout(() => setAvisos((l) => l.filter((a) => a.id !== id)), 2600);
  }, []);

  const abrir = useCallback((tipo, datos) => setHoja({ tipo, datos }), []);
  const cerrar = useCallback(() => setHoja(null), []);

  const activarContador = useCallback((hechos) => {
    const r = motor.evaluar(hechos);
    if (r.estado !== 'completo') { ir('regimen'); return; }
    perfil.activar(hechos, r);
    ir('contador');
  }, [perfil, ir]);

  const ctx = useMemo(() => ({ ir, aviso, abrir, cerrar, wizard, setWizard, riesgo, setRiesgo, perfil, activarContador }),
    [ir, aviso, abrir, cerrar, wizard, riesgo, perfil, activarContador]);

  const pestana = PADRE[vista] || vista;
  const Pantalla = { regimen: Regimen, riesgo: Riesgo, fechas: Fechas, preguntar: Preguntar, contador: Contador, asesor: Asesor }[vista];

  const titulosHoja = { detalle: hoja?.datos?.nombre, guia: 'Sacar tu RUC (persona natural)', planes: 'Elige cómo te ayudamos', videos: 'Aprende en menos de un minuto' };

  return (
    <MotionConfig reducedMotion="user">
      <AppCtx.Provider value={ctx}>
        <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-xl focus:bg-brand focus:px-4 focus:py-2 focus:text-brand-ink">Saltar al contenido</a>
        <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl no-imprimir">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Logo />
            <LayoutGroup id="nav-alto">
              <nav aria-label="Secciones" className="mx-auto hidden lg:flex gap-1 rounded-2xl bg-surface-2 p-1 border border-line">
                {PESTANAS.map((p) => (
                  <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={pestana === p.id ? 'page' : undefined}
                    className={cx('relative rounded-xl px-4 py-2 font-bold cursor-pointer transition-colors', pestana === p.id ? 'text-brand-ink' : 'text-ink-2 hover:text-ink')}>
                    {pestana === p.id && <motion.span layoutId="pildora-alta" transition={resorte} className="absolute inset-0 rounded-xl bg-brand" />}
                    <span className="relative">{p.texto}</span>
                  </button>
                ))}
              </nav>
            </LayoutGroup>
            <div className="ml-auto lg:ml-0 flex items-center gap-2">
              {sinSenal && <span className="rounded-full bg-warn-soft px-3 py-1 text-sm font-bold text-warn" role="status">Sin señal</span>}
              <motion.button type="button" onClick={() => abrir('videos', { id: PADRE[vista] || vista })} whileTap={{ scale: 0.94 }} aria-label="Ver videos de ayuda"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-line bg-surface px-3 py-2 font-bold text-brand cursor-pointer hover:border-brand/50">
                <svg viewBox="0 0 24 24" className="size-5" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" opacity=".15" /><path d="M10 8.2v7.6l6-3.8z" fill="currentColor" /></svg>
                <span className="hidden sm:inline">Videos</span>
              </motion.button>
              <motion.button type="button" onClick={() => abrir('planes')} whileTap={{ scale: 0.96 }}
                className="rounded-full bg-gradient-to-r from-brand to-[var(--hero-3)] px-4 py-2 font-bold text-white shadow-[0_8px_20px_-8px_rgb(81_54_232/0.7)] cursor-pointer">
                Planes
              </motion.button>
            </div>
          </div>
          <Progreso />
        </header>

        <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-8 pt-5 lg:pb-16 lg:pt-8 outline-none">
          {!listo ? <Esqueleto /> : (
            <AnimatePresence mode="wait" initial={false} custom={dir}>
              <motion.div key={vista} custom={dir} variants={deslizar} initial="entra" animate="quieto" exit="sale" transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
                <Pantalla />
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        <footer className="mx-auto grid max-w-6xl gap-1.5 px-4 pb-32 lg:pb-10 text-ink-2">
          <p className="font-bold text-ink">Es una orientación, la decisión es tuya o de tu contador.</p>
          <p className="text-sm">Reglas actualizadas el {fechaCorta(reglas.actualizado)}. Se revisan al inicio de cada año (la UIT y el cronograma cambian).</p>
          <p className="text-sm">No pedimos tu DNI ni tu RUC completo y nunca guardamos tus preguntas. Tus datos del negocio solo se guardan en tu dispositivo si activas “Recordar” en Mi contador.</p>
          {listo && instalar.evento && (
            <button type="button" className="mt-2 justify-self-start rounded-full bg-brand-soft px-4 py-2 font-bold text-brand cursor-pointer"
              onClick={async () => { instalar.evento.prompt(); await instalar.evento.userChoice; setInstalar((x) => ({ ...x, evento: null })); }}>
              Instalar Yanapa RUC en este dispositivo
            </button>
          )}
          {listo && instalar.ios && <p className="text-sm">En iPhone o iPad: toca Compartir y luego “Agregar a inicio” para instalarla.</p>}
        </footer>

        {/* Barra de pestañas del celular con indicador que se desliza */}
        <LayoutGroup id="nav-bajo">
          <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-line/70 bg-bg/85 backdrop-blur-xl pb-[env(safe-area-inset-bottom)] no-imprimir">
            <div className="mx-auto grid max-w-xl grid-cols-5 px-1">
              {PESTANAS.map((p) => {
                const activo = pestana === p.id;
                return (
                  <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={activo ? 'page' : undefined}
                    className={cx('relative grid min-h-16 place-items-center content-center gap-0.5 py-2 text-[0.72rem] font-bold cursor-pointer transition-colors', activo ? 'text-brand' : 'text-ink-2')}>
                    {activo && <motion.span layoutId="pildora-baja" transition={resorte} className="absolute inset-x-2 inset-y-1.5 rounded-2xl bg-brand-soft" />}
                    <motion.span className="relative" animate={activo ? { y: [0, -3, 0] } : { y: 0 }} transition={{ duration: 0.35 }}><Icono d={p.icono} /></motion.span>
                    <span className="relative whitespace-nowrap">{p.texto}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </LayoutGroup>

        <Hoja abierta={!!hoja} onCerrar={cerrar} titulo={hoja ? titulosHoja[hoja.tipo] : ''} ancha={hoja?.tipo === 'planes' ? true : hoja?.tipo === 'videos' ? 'media' : false}>
          {hoja?.tipo === 'detalle' && <DetalleRegimen {...hoja.datos} />}
          {hoja?.tipo === 'guia' && <Guia />}
          {hoja?.tipo === 'planes' && <PlanesContenido />}
          {hoja?.tipo === 'videos' && <VideosContenido inicial={hoja.datos?.id} />}
        </Hoja>
        <Avisos lista={avisos} />
        <p ref={vivo} className="sr-only" role="status" aria-live="polite" />
      </AppCtx.Provider>
    </MotionConfig>
  );
}
