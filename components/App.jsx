'use client';
// Estructura de Yanapa RUC: navegación, transiciones entre pantallas, hojas, avisos y estado compartido.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { LayoutGroup, MotionConfig, motion } from 'motion/react';
import { BookOpen, BrainCircuit, CalendarDays, Layers, FileCheck2, Gauge, House, Menu, MessageCircle, MessageCircleQuestion, Package, Plus, ReceiptText, Scale, ShoppingBag, Store, Tag, UserRound, Users, WifiOff } from 'lucide-react';
import { AppCtx, Avisos, Boton, Hoja, Saltar, cx, resorte } from './ui';
import Portada from './Portada';
import Regimen from './Regimen';
import Situacion from './Situacion';
import Riesgo from './Riesgo';
import Fechas from './Fechas';
import Preguntar from './Preguntar';
import Planes from './Planes';
import Acceso from './Entrar';
import Empezar from './Empezar';
import { AjustesNegocio, Elegir, MiPerfil, Retrato } from './Cuenta';
import Panel from './Panel';
import Ventas from './Ventas';
import Vender, { Comprobante } from './Vender';
import Compras from './Compras';
import Productos, { Kardex } from './Productos';
import Declarar from './Declarar';
import Reportes from './Reportes';
import TuIA from './TuIA';
import Asesor from './Asesor';
import Admin from './Admin';
import { BotonTema } from './Tema';
import { Logo } from './Logo';
import { DetalleRegimen, Guia } from './Hojas';
import { motor, reglas } from '@/lib/datos';
import { fechaCorta, hoyISO } from '@/lib/util';
import { ejemplo } from '@/lib/ejemplo';
import Contable from '@/lib/contable';
import { usePerfil } from '@/lib/perfil';
import { useMemoria } from '@/lib/memoria';
import { useNube } from '@/lib/nube';
import { pedir } from '@/lib/pedir';
import Voz from '@/lib/voz';

// La página abierta a todos y el sistema son dos lugares distintos, cada uno con su menú
const PAGINA = [
  { id: 'inicio', texto: 'Inicio', Icono: House },
  { id: 'regimen', texto: 'Mi régimen', Icono: Scale },
  { id: 'fechas', texto: 'Fechas', Icono: CalendarDays },
  { id: 'situacion', texto: 'Mis ingresos', Icono: Layers },
  { id: 'preguntar', texto: 'Preguntar', Icono: MessageCircleQuestion }
];
/* El sistema, por grupos: en la computadora va a la izquierda y el contenido se abre a la derecha.
 * En el celular quedan abajo los cuatro de siempre y el resto entra por «Más». */
const MENU = [
  ['Mi negocio', [
    { id: 'contador', texto: 'Inicio', Icono: House },
    { id: 'ventas', texto: 'Ventas', Icono: ReceiptText },
    { id: 'compras', texto: 'Compras y gastos', Icono: ShoppingBag },
    { id: 'productos', texto: 'Productos', Icono: Package }
  ]],
  ['Impuestos', [
    { id: 'declarar', texto: 'Mi declaración', Icono: FileCheck2 },
    { id: 'fechas', texto: 'Mis fechas', Icono: CalendarDays },
    { id: 'riesgo', texto: 'Mi límite', Icono: Gauge },
    { id: 'situacion', texto: 'Mis otros ingresos', Icono: Layers }
  ]],
  ['Ver', [
    { id: 'reportes', texto: 'Reportes y libros', Icono: BookOpen },
    { id: 'ia', texto: 'Tu IA', Icono: BrainCircuit }
  ]],
  ['Ajustes', [
    { id: 'perfil', texto: 'Mi perfil', Icono: UserRound },
    { id: 'negocio', texto: 'Datos del negocio', Icono: Store },
    { id: 'asesor', texto: 'Mi cartera', Icono: Users },
    { id: 'planes', texto: 'Planes', Icono: Tag }
  ]]
];
const ABAJO = ['contador', 'ventas', 'compras', 'declarar'];
const DEL_NEGOCIO = { contador: Panel, ventas: Ventas, vender: Vender, compras: Compras, productos: Productos, declarar: Declarar, reportes: Reportes, ia: TuIA };
const SUELTAS = { inicio: Portada, situacion: Situacion, regimen: Regimen, riesgo: Riesgo, fechas: Fechas, preguntar: Preguntar, planes: Planes, entrar: Acceso, crear: () => <Acceso crear />, empezar: Empezar, cuenta: MiPerfil, perfil: MiPerfil, negocio: AjustesNegocio, asesor: Asesor, admin: Admin };
const VISTAS = Object.keys(SUELTAS).concat(Object.keys(DEL_NEGOCIO));
// Qué botón del menú se marca en las pantallas que no están en él
const PADRE = { riesgo: 'regimen', planes: 'inicio', admin: 'inicio' };
const PADRE_NEGOCIO = { vender: 'ventas', reportes: 'contador', regimen: 'declarar', cuenta: 'perfil', empezar: 'negocio' };

const PIE = 'justify-self-start cursor-pointer text-left font-semibold text-brand underline underline-offset-[3px]';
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
  const [admin, setAdmin] = useMemoria('admin', false); // lo decide el servidor; para los demás el panel ni existe
  const [vista, setVista] = useMemoria('vista', 'inicio');
  const [voz, setVoz] = useMemoria('voz', false); // callada al empezar: los videos se ven solos y hablan solo si la persona prende la voz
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
    const v = location.hash.slice(1) || 'inicio', n = history.state?.paso ?? 0;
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
    if (['entrar', 'crear', 'cuenta'].includes(actual.current)) return; // esas pantallas ya saben a dónde seguir
    if (manual ? hojaAbierta.current : sinEmpezar && actual.current === 'inicio' && !location.hash) {
      anotar('replaceState', 'contador');
      mostrar('contador');
    }
  }, [anotar, mostrar, fijarWizard]);
  const alSalirCuenta = useCallback(() => { camino.pasos = [VACIO]; camino.paso = 0; respuestas.current = VACIO; fijarWizard(VACIO); }, [fijarWizard]);
  const nube = useNube(perfil, { alAbrir: alAbrirCuenta, alSalir: alSalirCuenta });
  // El contador automático: al abrir la app, anota los gastos fijos que ya tocaron
  const [, setAuto] = useMemoria('auto:fijos', []);
  useEffect(() => {
    if (!listo || !perfil.activo || !perfil.fijos?.length) return;
    const l = Contable.fijosPendientes(perfil.fijos, perfil.cuentas, hoyISO());
    if (!l.length) return;
    perfil.actualizar((p) => { const c = { ...p.cuentas }; l.forEach((x) => { c[x.mes] = (c[x.mes] || []).concat(x.entrada); }); return { cuentas: c }; });
    setAuto((a) => a.concat(l.map((x) => x.entrada)));
  }, [listo, perfil.activo, perfil.fijos, perfil.cuentas]);
  useEffect(() => { if (nube.otro && !hojaAbierta.current) abrir('elegir'); }, [nube.otro, abrir]);
  useEffect(() => {
    if (!nube.cuenta) { setAdmin(false); return undefined; }
    let vivo = true;
    pedir('/api/admin?ver=resumen', null).then((r) => vivo && setAdmin(!!r.ok));
    return () => { vivo = false; };
  }, [nube.cuenta, setAdmin]);

  // Del cuestionario al sistema: si ya tiene su negocio, cambia su régimen; si no, sigue con sus datos
  const llevarCuentas = useCallback((hechos) => {
    if (perfil.activo && !perfil.demo) { perfil.activar({ hechos, regimen: null }); aviso('Tu régimen cambió'); ir('contador'); } else ir(nube.cuenta ? 'empezar' : 'crear');
  }, [perfil, nube.cuenta, aviso, ir]);
  const probarEjemplo = useCallback(() => { perfil.probar(ejemplo(hoyISO(), motor)); ir('contador'); }, [perfil, ir]);
  const dejarEjemplo = useCallback((a) => { perfil.desactivar(); alSalirCuenta(); ir(a); }, [perfil, alSalirCuenta, ir]);

  const ctx = useMemo(() => ({ ir, aviso, abrir, cerrar, wizard, setWizard, riesgo, setRiesgo, perfil, llevarCuentas, probarEjemplo, nube, voz, setVoz, tocado }),
    [ir, aviso, abrir, cerrar, wizard, setWizard, riesgo, perfil, nube, llevarCuentas, probarEjemplo, voz, tocado]);

  const enNegocio = perfil.activo;
  const pestana = (enNegocio ? PADRE_NEGOCIO : PADRE)[vista] || vista;
  // El panel del sistema sale solo si el servidor dice que esta cuenta lo administra
  const grupos = admin ? MENU.concat([['Sistema', [{ id: 'admin', texto: 'Panel del sistema', Icono: Gauge }]]]) : MENU;
  const abajo = enNegocio
    ? MENU.flatMap(([, l]) => l).filter((x) => ABAJO.includes(x.id)).concat([{ id: 'mas', texto: 'Más', Icono: Menu }])
    : PAGINA;
  const Pantalla = SUELTAS[vista] || (enNegocio ? DEL_NEGOCIO[vista] : nube.cuenta ? Empezar : Acceso);
  const titulosHoja = { detalle: hoja?.datos?.nombre, guia: 'Sacar tu RUC (persona natural)', elegir: 'Tienes dos registros distintos', comprobante: hoja?.datos?.recien ? 'Listo' : 'Comprobante', kardex: hoja?.datos?.nombre, menu: 'Todo el sistema' };

  return (
    <MotionConfig reducedMotion="user">
      <AppCtx.Provider value={ctx}>
        <Saltar />
        <header className="sticky top-0 z-40 border-b border-borde bg-bg/70 backdrop-blur-2xl backdrop-saturate-150 no-imprimir">
          <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3">
            <Logo alTocar={(e) => { e.preventDefault(); ir(enNegocio ? 'contador' : 'inicio'); }} corto={enNegocio} />
            {!enNegocio && (
            <LayoutGroup id="nav-alto">
              <nav aria-label="Secciones" className="mx-auto hidden self-stretch lg:flex">
                {PAGINA.map((p) => (
                  <button key={p.id} type="button" onClick={() => ir(p.id)} aria-current={pestana === p.id ? 'page' : undefined}
                    className={cx('relative px-3 py-2 font-bold cursor-pointer transition-colors xl:px-4', pestana === p.id ? 'text-brand' : 'text-ink-2 hover:text-ink')}>
                    {pestana === p.id && <motion.span layoutId="pildora-alta" transition={resorte} className="absolute inset-x-3 -bottom-3 h-[3px] rounded-full bg-brand xl:inset-x-4" />}
                    <span className="relative">{p.texto}</span>
                  </button>
                ))}
              </nav>
            </LayoutGroup>
            )}
            <div className="ml-auto flex items-center gap-2">
              {sinSenal && <span className="inline-flex items-center rounded-full bg-warn-soft p-2 text-sm font-bold text-warn sm:px-3 sm:py-1" role="status"><WifiOff className="size-5 sm:hidden" aria-hidden="true" /><span className="max-sm:sr-only">Sin señal</span></span>}
              {enNegocio && <button type="button" onClick={() => ir('preguntar')} aria-current={vista === 'preguntar' ? 'page' : undefined} aria-label="Tu contador" title="Tu contador" className={cx(REDONDO, 'lg:flex lg:w-auto lg:gap-2 lg:px-4 lg:font-bold', vista === 'preguntar' && 'bg-brand-soft! text-brand!')}><MessageCircle className="size-5" aria-hidden="true" /><span className="max-lg:hidden">Tu contador</span></button>}
              <BotonTema className={REDONDO} />
              {nube.cuenta || perfil.activo ? (
                <button type="button" onClick={() => ir('cuenta')} aria-current={vista === 'cuenta' ? 'page' : undefined} aria-label="Tu cuenta" title="Tu cuenta" className="cursor-pointer rounded-full"><Retrato cuenta={nube.cuenta || { correo: perfil.empresa.nombre || 'Yo' }} className="size-11 text-lg" /></button>
              ) : <button type="button" onClick={() => ir('entrar')} className="min-h-11 cursor-pointer rounded-full bg-brand px-5 font-bold text-brand-ink hover:bg-brand-2">Entrar</button>}
            </div>
          </div>
        </header>
        {perfil.demo && (
          <div className="no-imprimir bg-warn-soft text-warn"><p className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-4 px-4 py-1 text-sm font-semibold">
            <span>Es un ejemplo: no se guarda.</span>
            <span className="flex gap-4"><button type="button" onClick={() => dejarEjemplo('crear')} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">Usar el mío</button><button type="button" onClick={() => dejarEjemplo('inicio')} className="min-h-11 cursor-pointer font-bold underline underline-offset-4">Salir</button></span>
          </p></div>
        )}

        <div className={cx('mx-auto w-full px-4', enNegocio ? 'flex max-w-[82rem] gap-10' : 'max-w-6xl')}>
          {enNegocio && (
            <aside className="no-imprimir sticky top-[4.8rem] hidden h-[calc(100dvh-6.5rem)] w-56 shrink-0 flex-col gap-5 overflow-y-auto py-8 lg:flex xl:w-64" aria-label="Todo el sistema">
              <Boton onClick={() => ir('vender')}><Plus className="size-5" aria-hidden="true" />Nueva venta</Boton>
              {grupos.map(([grupo, items]) => (
                <nav key={grupo} aria-label={grupo} className="grid gap-0.5">
                  <p className="px-3 pb-1 text-xs font-bold uppercase tracking-wide text-ink-2">{grupo}</p>
                  {items.map((x) => {
                    const activo = pestana === x.id;
                    return (
                      <button key={x.id} type="button" onClick={() => ir(x.id)} aria-current={activo ? 'page' : undefined}
                        className={cx('flex min-h-11 cursor-pointer items-center gap-3 rounded-2xl px-3 text-left font-semibold transition-colors', activo ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-surface hover:text-ink')}>
                        <x.Icono className="size-5 shrink-0" strokeWidth={activo ? 2.1 : 1.75} aria-hidden="true" />{x.texto}
                      </button>
                    );
                  })}
                </nav>
              ))}
            </aside>
          )}
          <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 pb-8 pt-5 lg:pb-16 lg:pt-8 outline-none">
            {!listo ? <Esqueleto /> : (
              <motion.div key={vista + (DEL_NEGOCIO[vista] ? enNegocio : '')} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>
                <Pantalla />
              </motion.div>
            )}
          </main>
        </div>

        <footer className="no-imprimir mt-6 border-t border-line pb-32 lg:pb-10">
          {enNegocio ? (
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-5 text-sm text-ink-2">
              <p><strong className="text-ink">Es una orientación, la decisión es tuya o de tu contador.</strong> Reglas al {fechaCorta(reglas.actualizado)}.</p>
              <p className="flex flex-wrap gap-x-5"><Link href="/ia">Cómo decide Yanapa</Link><button type="button" onClick={() => ir('planes')} className={PIE}>Planes</button></p>
            </div>
          ) : (
            <div className="mx-auto grid max-w-6xl grid-cols-2 gap-x-6 gap-y-8 px-4 py-8 text-sm text-ink-2 lg:grid-cols-[minmax(0,5fr)_minmax(0,3fr)_minmax(0,3fr)]">
              <div className="col-span-2 grid content-start gap-3 lg:col-span-1">
                <p className="font-display text-lg font-extrabold text-ink">Yanapa <span className="text-brand">RUC</span></p>
                <p><strong className="text-ink">Es una orientación, la decisión es tuya o de tu contador.</strong> Reglas al {fechaCorta(reglas.actualizado)}.</p>
                <p>Nunca pedimos tu Clave SOL. De tus preguntas solo se guarda sí o no si votas.</p>
              </div>
              <nav aria-label="Ayuda gratis" className="grid content-start gap-2">
                <p className="font-bold text-ink">Gratis</p>
                {[['regimen', 'Mi régimen'], ['fechas', 'Fechas'], ['situacion', 'Mis ingresos'], ['preguntar', 'Preguntar']].map(([v, t]) => <button key={v} type="button" onClick={() => ir(v)} className={PIE}>{t}</button>)}
              </nav>
              <nav aria-label="El sistema" className="grid content-start gap-2">
                <p className="font-bold text-ink">Tu negocio</p>
                <button type="button" onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')} className={PIE}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta'}</button>
                <button type="button" onClick={() => ir('planes')} className={PIE}>Planes</button>
                <Link href="/ia" className="justify-self-start">Cómo decide Yanapa</Link>
                {listo && instalar.evento && <button type="button" className={PIE} onClick={async () => { instalar.evento.prompt(); await instalar.evento.userChoice; setInstalar((x) => ({ ...x, evento: null })); }}>Instalar la app</button>}
                {listo && instalar.ios && <p>En iPhone o iPad: toca Compartir y luego «Agregar a inicio» para instalarla.</p>}
              </nav>
            </div>
          )}
        </footer>

        {/* Barra de pestañas del celular con indicador que se desliza */}
        <LayoutGroup id="nav-bajo">
          <nav aria-label="Secciones" className="fixed inset-x-0 bottom-0 z-40 lg:hidden border-t border-borde bg-bg/75 backdrop-blur-2xl backdrop-saturate-150 pb-[env(safe-area-inset-bottom)] no-imprimir">
            <div className="mx-auto grid max-w-xl auto-cols-fr grid-flow-col px-1">
              {abajo.map((p) => {
                const activo = p.id === 'mas' ? !!hoja && hoja.tipo === 'menu' : pestana === p.id;
                return (
                  <button key={p.id} type="button" onClick={() => (p.id === 'mas' ? abrir('menu') : ir(p.id))} aria-current={activo ? 'page' : undefined}
                    className={cx('relative grid min-h-16 place-items-center content-center gap-0.5 py-2 text-[0.68rem] min-[400px]:text-[0.72rem] font-bold cursor-pointer transition-colors', activo ? 'text-brand' : 'text-ink-2')}>
                    {activo && <motion.span layoutId="pildora-baja" transition={resorte} className="absolute inset-x-0 inset-y-1.5 rounded-2xl bg-brand-soft sm:inset-x-2" />}
                    <motion.span className="relative" ><p.Icono className="size-6" strokeWidth={activo ? 2.2 : 1.75} aria-hidden="true" /></motion.span>
                    <span className="relative whitespace-nowrap">{p.texto}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </LayoutGroup>

        <Hoja abierta={!!hoja} onCerrar={cerrar} titulo={hoja ? titulosHoja[hoja.tipo] : ''}>
          {hoja?.tipo === 'detalle' && <DetalleRegimen {...hoja.datos} />}
          {hoja?.tipo === 'guia' && <Guia />}
          {hoja?.tipo === 'elegir' && <Elegir />}
          {hoja?.tipo === 'menu' && (
            <div className="grid gap-5">
              {grupos.map(([grupo, items]) => (
                <nav key={grupo} aria-label={grupo} className="grid gap-1">
                  <p className="pb-1 text-xs font-bold uppercase tracking-wide text-ink-2">{grupo}</p>
                  {items.map((x) => (
                    <button key={x.id} type="button" onClick={() => { cerrar(); ir(x.id); }} aria-current={pestana === x.id ? 'page' : undefined}
                      className={cx('flex min-h-13 cursor-pointer items-center gap-3 rounded-2xl px-3 text-left font-semibold', pestana === x.id ? 'bg-brand-soft text-brand' : 'hover:bg-surface-2')}>
                      <x.Icono className="size-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />{x.texto}
                    </button>
                  ))}
                </nav>
              ))}
            </div>
          )}
          {hoja?.tipo === 'comprobante' && <Comprobante {...hoja.datos} />}
          {hoja?.tipo === 'kardex' && <Kardex id={hoja.datos.id} />}
        </Hoja>
        <Avisos lista={avisos} />
        <p ref={vivo} className="sr-only" role="status" aria-live="polite" />
      </AppCtx.Provider>
    </MotionConfig>
  );
}
