'use client';
// Estructura de Yanapa RUC: navegación, transiciones entre pantallas, hojas, avisos y estado compartido.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import { CalendarDays, ChartNoAxesColumnIncreasing, FileCheck2, Gauge, House, MessageCircleQuestion, NotebookPen, Store, WifiOff } from 'lucide-react';
import { AppCtx, Avisos, Hoja, Saltar, cx, resorte } from './ui';
import Regimen from './Regimen';
import Riesgo from './Riesgo';
import Fechas from './Fechas';
import Preguntar from './Preguntar';
import Contador from './Contador';
import Panel from './Panel';
import Registro from './Registro';
import Declarar from './Declarar';
import Ajustes from './Ajustes';
import Asesor from './Asesor';
import { PlanesContenido } from './Planes';
import { Acceso, HojaCuenta } from './Cuenta';
import { BotonTema } from './Tema';
import { Logo } from './Logo';
import { DetalleRegimen, Guia } from './Hojas';
import { motor, reglas } from '@/lib/datos';
import { fechaCorta } from '@/lib/util';
import { usePerfil } from '@/lib/perfil';
import { useMemoria } from '@/lib/memoria';
import { useNube } from '@/lib/nube';
import Voz from '@/lib/voz';

// Dos menús: para quien recién averigua qué le toca, y para quien ya lleva su negocio aquí
const PESTANAS = [
  { id: 'regimen', texto: 'Mi régimen', Icono: ChartNoAxesColumnIncreasing },
  { id: 'riesgo', texto: 'Límite', Icono: Gauge },
  { id: 'fechas', texto: 'Fechas', Icono: CalendarDays },
  { id: 'preguntar', texto: 'Preguntar', Icono: MessageCircleQuestion },
  { id: 'contador', texto: 'Mi negocio', Icono: Store }
];
const DEL_NEGOCIO = [
  { id: 'contador', texto: 'Inicio', Icono: House },
  { id: 'registro', texto: 'Ventas', largo: 'Ventas y compras', Icono: NotebookPen },
  { id: 'declarar', texto: 'Declarar', Icono: FileCheck2 },
  { id: 'fechas', texto: 'Fechas', Icono: CalendarDays },
  { id: 'preguntar', texto: 'Preguntar', Icono: MessageCircleQuestion }
];
const NECESITA_NEGOCIO = { contador: Panel, registro: Registro, declarar: Declarar, ajustes: Ajustes };
const SUELTAS = { regimen: Regimen, riesgo: Riesgo, fechas: Fechas, preguntar: Preguntar, entrar: Acceso };
const VISTAS = Object.keys(SUELTAS).concat(Object.keys(NECESITA_NEGOCIO)).concat(['asesor']);
const PADRE = { asesor: 'contador', ajustes: 'contador', registro: 'contador', declarar: 'contador' };
const PADRE_NEGOCIO = { asesor: 'contador', ajustes: 'contador', regimen: 'contador', riesgo: 'contador' };

const REDONDO = 'grid size-11 shrink-0 place-items-center rounded-full bg-surface-2 text-ink cursor-pointer hover:text-brand transition-colors';
const VACIO = { hechos: {}, orden: [], dir: 1 }; // el cuestionario sin contestar

/* El botón Atrás del celular vuelve a la pantalla, hoja o pregunta anterior en vez de cerrar la app.
 * En el historial del navegador solo va el número de paso; las respuestas de cada paso se quedan aquí, en memoria. */
const camino = { pasos: [VACIO], paso: 0 };

function Esqueleto() {
  return (
    <div className="mx-auto grid max-w-6xl gap-5 px-4 py-6 lg:grid-cols-[5fr_7fr]" aria-busy="true" aria-label="Cargando">
      <div className="brillo h-64 rounded-3xl" />
      <div className="grid gap-4"><div className="brillo h-10 w-2/3 rounded-2xl" /><div className="brillo h-16 rounded-2xl" /><div className="brillo h-16 rounded-2xl" /></div>
    </div>
  );
}

export default function App() {
  const [listo, setListo] = useMemoria('listo', false);
  const [vista, setVista] = useMemoria('vista', 'regimen');
  const [voz, setVoz] = useMemoria('voz', true);
  const [tocado, setTocado] = useMemoria('tocado', false);
  const regresa = useRef(listo); // la app ya estaba abierta: vuelve de «Cómo decide Yanapa»
  const actual = useRef(vista);
  actual.current = vista;
  const [hoja, setHoja] = useState(null);
  const [avisos, setAvisos] = useState([]);
  const [sinSenal, setSinSenal] = useState(false);
  const [instalar, setInstalar] = useMemoria('instalar', { evento: null, ios: false });
  const [wizard, fijarWizard] = useMemoria('wizard', VACIO);
  const [riesgo, setRiesgo] = useMemoria('riesgo', { regimen: 'NRUS', ventas: '', crec: '' });
  const perfil = usePerfil();
  const vivo = useRef(null);

  const hojaAbierta = useRef(false);
  const respuestas = useRef(wizard);
  // sigue: este paso viene justo después de la pregunta anterior
  const anotar = useCallback((modo, v, sigue) => { try { history[modo]({ paso: camino.paso, sigue }, '', v && '#' + v); } catch (e) { /* sin historial */ } }, []);

  const mostrar = useCallback((v) => {
    Voz.callar();
    setVista(v);
    setHoja(null);
    hojaAbierta.current = false;
    window.scrollTo(0, 0);
  }, []);
  // Con una hoja abierta, su paso en el historial pasa a ser el de la pantalla nueva
  const ir = useCallback((v) => { anotar(hojaAbierta.current || v === actual.current ? 'replaceState' : 'pushState', v); mostrar(v); }, [anotar, mostrar]);

  // «Anterior» es el mismo Atrás; si la pregunta previa no está en el historial, se retira la respuesta aquí mismo
  const setWizard = useCallback((x, anterior) => {
    if (anterior && history.state?.sigue) { history.back(); return; }
    const n = typeof x === 'function' ? x(respuestas.current) : x;
    const sigue = n.orden.length === respuestas.current.orden.length + 1;
    respuestas.current = n;
    camino.paso = camino.pasos.push(n) - 1;
    if (actual.current === 'regimen') anotar(anterior ? 'replaceState' : 'pushState', 'regimen', sigue);
    fijarWizard(n);
  }, [anotar]);

  // Muestra lo que dice el historial: la hoja abierta se cierra, y vuelven la pregunta y la pantalla de ese paso
  const volver = useCallback(() => {
    const v = location.hash.slice(1) || 'regimen', n = history.state?.paso ?? 0;
    hojaAbierta.current = false;
    setHoja(null);
    if (n !== camino.paso && camino.pasos[n]) { camino.paso = n; respuestas.current = camino.pasos[n]; fijarWizard({ ...camino.pasos[n], dir: -1 }); }
    if (VISTAS.includes(v) && v !== actual.current) mostrar(v);
  }, [mostrar, fijarWizard]);

  useEffect(() => {
    if (!listo) return;
    if (regresa.current && history.state?.paso != null) volver(); // Atrás desde «Cómo decide Yanapa»
    // Al recargar, el navegador recuerda el número de paso, pero las respuestas ya no están: se empieza en cero
    else {
      const guardado = !regresa.current && perfil.activo;
      // Con datos guardados no se vuelve a preguntar: «Mi régimen» abre en su resultado…
      if (guardado && motor.inferir(perfil.hechos).estado === 'completo') {
        const w = { hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 };
        camino.pasos[camino.paso] = respuestas.current = w;
        fijarWizard(w);
      }
      // …y la app abre en lo que toca este mes, salvo que el enlace pida otra pantalla
      const directo = guardado && !location.hash;
      if (directo) { setVista('contador'); actual.current = 'contador'; }
      anotar('replaceState', directo || regresa.current ? actual.current : undefined);
    }
  }, [listo, anotar, volver]);

  // Todo se monta en el navegador: así las fechas y los datos guardados nunca chocan con el HTML inicial
  useEffect(() => {
    setListo(true);
    const h = location.hash.replace('#', '');
    if (VISTAS.includes(h)) setVista(h);
    const red = () => setSinSenal(navigator.onLine === false);
    red();
    window.addEventListener('online', red);
    window.addEventListener('offline', red);
    window.addEventListener('popstate', volver);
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
    Voz.preparar();
    // Los navegadores solo dejan hablar después del primer toque: ahí se habilita la voz. El iPhone cuenta
    // como toque el momento de soltar el dedo, no el de apoyarlo; por eso se escuchan varios eventos.
    const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'];
    const dejarDeEscuchar = () => TOQUES.forEach((x) => window.removeEventListener(x, primerToque));
    const primerToque = () => { dejarDeEscuchar(); Voz.despertar(); setTocado(true); };
    TOQUES.forEach((x) => window.addEventListener(x, primerToque, { passive: true }));
    return () => { dejarDeEscuchar(); window.removeEventListener('popstate', volver); window.removeEventListener('online', red); window.removeEventListener('offline', red); window.removeEventListener('beforeinstallprompt', bip); Voz.callar(); };
  }, [volver]);

  const aviso = useCallback((texto) => {
    const id = Date.now() + Math.random();
    setAvisos((l) => [...l.slice(-2), { id, texto }]);
    if (vivo.current) { vivo.current.textContent = ''; setTimeout(() => { if (vivo.current) vivo.current.textContent = texto; }, 50); }
    setTimeout(() => setAvisos((l) => l.filter((a) => a.id !== id)), 2600);
  }, []);

  const abrir = useCallback((tipo, datos) => {
    if (!hojaAbierta.current) anotar('pushState', actual.current);
    hojaAbierta.current = true;
    setHoja({ tipo, datos });
  }, [anotar]);
  const cerrar = useCallback(() => {
    if (!hojaAbierta.current) return;
    hojaAbierta.current = false;
    setHoja(null);
    history.back(); // quita el paso que sumó abrir()
  }, []);

  // Igual que con los datos guardados aquí: «Mi régimen» abre en su resultado, y la app en lo que toca este mes
  const alAbrirCuenta = useCallback((manual, datos) => {
    const sinEmpezar = !respuestas.current.orden.length;
    if (sinEmpezar && motor.inferir(datos.hechos).estado === 'completo') {
      const w = { hechos: { ...datos.hechos }, orden: Object.keys(datos.hechos), dir: 1 };
      camino.pasos[camino.paso] = respuestas.current = w;
      fijarWizard(w);
    }
    if (actual.current === 'entrar') return; // esa pantalla ya sabe a dónde seguir
    if (manual ? hojaAbierta.current : sinEmpezar && actual.current === 'regimen' && !location.hash) {
      anotar('replaceState', 'contador');
      mostrar('contador');
    }
  }, [anotar, mostrar, fijarWizard]);
  const alSalirCuenta = useCallback(() => { camino.pasos = [VACIO]; camino.paso = 0; respuestas.current = VACIO; fijarWizard(VACIO); }, [fijarWizard]);
  const nube = useNube(perfil, { alAbrir: alAbrirCuenta, alSalir: alSalirCuenta });
  useEffect(() => { if (nube.otro && !hojaAbierta.current) abrir('cuenta'); }, [nube.otro, abrir]);

  const activarContador = useCallback((hechos) => {
    const r = motor.evaluar(hechos);
    if (r.estado !== 'completo') { ir('regimen'); return; }
    perfil.activar(hechos, r);
    ir('contador');
  }, [perfil, ir]);

  // Con cuenta, sus datos; sin cuenta, la pantalla para entrar
  const cuenta = useCallback(() => { if (nube.cuenta) abrir('cuenta'); else ir('entrar'); }, [nube.cuenta, abrir, ir]);

  const ctx = useMemo(() => ({ ir, aviso, abrir, cerrar, cuenta, wizard, setWizard, riesgo, setRiesgo, perfil, activarContador, nube, voz, setVoz, tocado }),
    [ir, aviso, abrir, cerrar, cuenta, wizard, setWizard, riesgo, perfil, nube, activarContador, voz, tocado]);

  const enNegocio = perfil.activo && !perfil.configurando;
  const pestanas = enNegocio ? DEL_NEGOCIO : PESTANAS;
  const pestana = (enNegocio ? PADRE_NEGOCIO : PADRE)[vista] || vista;
  const Pantalla = vista === 'asesor' ? Asesor : NECESITA_NEGOCIO[vista] ? (enNegocio ? NECESITA_NEGOCIO[vista] : Contador) : SUELTAS[vista];

  const titulosHoja = { detalle: hoja?.datos?.nombre, guia: 'Sacar tu RUC (persona natural)', planes: 'Elige cómo te ayudamos', cuenta: 'Tu cuenta' };

  return (
    <MotionConfig reducedMotion="user">
      <AppCtx.Provider value={ctx}>
        <Saltar />
        <header className="sticky top-0 z-40 border-b border-line/70 bg-bg/80 backdrop-blur-xl no-imprimir">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Logo alTocar={(e) => { e.preventDefault(); ir(enNegocio ? 'contador' : 'regimen'); }} />
            <LayoutGroup id="nav-alto">
              <nav aria-label="Secciones" className="mx-auto hidden lg:flex gap-1 rounded-2xl bg-surface-2 p-1 border border-line">
                {pestanas.map((p) => (
                  <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={pestana === p.id ? 'page' : undefined}
                    className={cx('relative rounded-xl px-4 py-2 font-bold cursor-pointer transition-colors', pestana === p.id ? 'text-brand-ink' : 'text-ink-2 hover:text-ink')}>
                    {pestana === p.id && <motion.span layoutId="pildora-alta" transition={resorte} className="absolute inset-0 rounded-xl bg-brand" />}
                    <span className="relative">{p.largo || p.texto}</span>
                  </button>
                ))}
              </nav>
            </LayoutGroup>
            <div className="ml-auto lg:ml-0 flex items-center gap-2">
              {sinSenal && <span className="inline-flex items-center rounded-full bg-warn-soft p-2 text-sm font-bold text-warn sm:px-3 sm:py-1" role="status"><WifiOff className="size-5 sm:hidden" aria-hidden="true" /><span className="max-sm:sr-only">Sin señal</span></span>}
              <BotonTema className={REDONDO} />
              {nube.cuenta ? (
                <button type="button" onClick={cuenta} aria-label={'Tu cuenta: ' + nube.cuenta.correo} title="Tu cuenta" className={cx(REDONDO, 'bg-brand! text-lg font-bold uppercase text-brand-ink!')}>{nube.cuenta.correo[0]}</button>
              ) : <button type="button" onClick={cuenta} className="min-h-11 cursor-pointer rounded-2xl bg-brand px-4 font-bold text-brand-ink hover:bg-brand-2">Entrar</button>}
            </div>
          </div>
        </header>

        <main id="contenido" tabIndex={-1} className="mx-auto max-w-6xl px-4 pb-8 pt-5 lg:pb-16 lg:pt-8 outline-none">
          {!listo ? <Esqueleto /> : (
            <motion.div key={vista + (NECESITA_NEGOCIO[vista] ? enNegocio : '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
              <Pantalla />
            </motion.div>
          )}
        </main>

        <footer className="mx-auto grid max-w-6xl gap-1.5 px-4 pb-32 lg:pb-10 text-ink-2">
          <p className="text-sm"><strong className="text-ink">Es una orientación, la decisión es tuya o de tu contador.</strong> Reglas al {fechaCorta(reglas.actualizado)}.</p>
          <p className="text-sm">No pedimos DNI, RUC completo ni Clave SOL, y tus preguntas no se guardan. Si votas «¿Te sirvió?», solo se guarda sí o no. Tus montos salen de tu dispositivo solo si creas una cuenta.</p>
          <p className="flex flex-wrap gap-x-5 gap-y-1 text-sm"><button type="button" onClick={() => abrir('planes')} className="cursor-pointer font-semibold text-brand underline underline-offset-[3px]">Planes</button><Link href="/ia">Mira cómo decide Yanapa, paso a paso</Link></p>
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
              {pestanas.map((p) => {
                const activo = pestana === p.id;
                return (
                  <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={activo ? 'page' : undefined}
                    className={cx('relative grid min-h-16 place-items-center content-center gap-0.5 py-2 text-[0.72rem] font-bold cursor-pointer transition-colors', activo ? 'text-brand' : 'text-ink-2')}>
                    {activo && <motion.span layoutId="pildora-baja" transition={resorte} className="absolute inset-x-0 inset-y-1.5 rounded-2xl bg-brand-soft sm:inset-x-2" />}
                    <motion.span className="relative" ><p.Icono className="size-6" strokeWidth={activo ? 2.2 : 1.75} aria-hidden="true" /></motion.span>
                    <span className="relative whitespace-nowrap">{p.texto}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </LayoutGroup>

        <Hoja abierta={!!hoja} onCerrar={cerrar} titulo={hoja ? titulosHoja[hoja.tipo] : ''} ancha={hoja?.tipo === 'planes'}>
          {hoja?.tipo === 'detalle' && <DetalleRegimen {...hoja.datos} />}
          {hoja?.tipo === 'guia' && <Guia />}
          {hoja?.tipo === 'planes' && <PlanesContenido />}
          {hoja?.tipo === 'cuenta' && <HojaCuenta />}
        </Hoja>
        <Avisos lista={avisos} />
        <p ref={vivo} className="sr-only" role="status" aria-live="polite" />
      </AppCtx.Provider>
    </MotionConfig>
  );
}
