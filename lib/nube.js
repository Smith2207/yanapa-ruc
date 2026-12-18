'use client';
/* Lo guardado en la cuenta, igual en todos los dispositivos. Se guarda solo, un momento después de cada cambio.
 * Sin cuenta, nada de esto corre: la app funciona igual y los datos no salen del dispositivo.
 * Cada versión tiene un número (rev). Si otro dispositivo guardó antes y aquí también hay cambios, la persona elige. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Copia from './copia';
import { olvidar, useMemoria } from './memoria';
import { pedir } from './pedir';

const ESPERA = 1200;
// Sigue aquí al cambiar de pantalla o de página
let lazo = { rev: 0, base: 0 };         // qué versión de la cuenta tiene este dispositivo, y la huella de esos datos
let subiendo = false, preguntado = false;
const ultimaCartera = { texto: null, tomada: null, enviar: null };

const huellaDe = (perfil) => (perfil.activo && !perfil.demo ? Copia.huella(perfil) : 0);

// alAbrir(manual, datos): se abrió lo que había en la cuenta · alSalir(): se cerró la sesión
export function useNube(perfil, { alAbrir, alSalir }) {
  const [cuenta, setCuenta] = useMemoria('cuenta', undefined); // undefined: aún no se sabe · null: sin cuenta
  const [estado, setEstado] = useMemoria('nube:estado', 'listo'); // listo | guardando | error
  const [otro, setOtro] = useMemoria('nube:otro', null); // lo de la cuenta, cuando no es igual a lo de aquí
  const [vuelta, setVuelta] = useState(0); // suma uno para volver a intentar
  const [salidas, setSalidas] = useState(0);
  const ahora = useRef(null), subir = useRef(null);
  ahora.current = { perfil, cuenta, otro, alAbrir, alSalir };

  const enlazar = useCallback((rev, base) => { lazo = { rev, base }; ahora.current.perfil.actualizar({ nube: lazo }); }, []);
  const traer = useCallback((datos, rev) => {
    lazo = { rev, base: Copia.huella(datos) };
    return ahora.current.perfil.restaurar(datos, lazo);
  }, []);

  // manual: la persona acaba de escribir su código. Si no, es una sesión que seguía abierta
  const abrir = useCallback((c, manual) => {
    const { perfil: p, alAbrir: avisar } = ahora.current;
    if (p.demo) p.desactivar(); // los datos de ejemplo no se mezclan con los de verdad
    const alla = c.negocio, aqui = huellaDe(p), remota = alla ? Copia.huella(alla) : 0;
    const antes = manual ? null : p.nube; // con qué versión quedó este dispositivo la última vez
    setOtro(null);
    if (aqui === remota) { if (!p.demo) enlazar(c.rev, remota); else lazo = { rev: c.rev, base: 0 }; }
    else if (!aqui) { if (traer(alla, c.rev)) avisar(manual, alla); else lazo = { rev: c.rev, base: 0 }; }
    else if (antes && antes.rev === c.rev) lazo = antes;                        // solo cambió aquí: se sube
    else if (antes && antes.base === aqui) { if (alla) traer(alla, c.rev); else { lazo = { rev: c.rev, base: 0 }; p.desactivar(); } } // solo cambió allá
    else if (!alla) lazo = { rev: c.rev, base: 0 };                             // la cuenta está vacía: se sube
    else { lazo = { rev: c.rev, base: remota }; setOtro({ datos: alla, rev: c.rev }); }
    setCuenta({ correo: c.correo, nombre: c.nombre || '', celular: c.celular || '', foto: c.foto || null, conClave: !!c.conClave, google: !!c.google, avisar: c.avisar, avisos: c.avisos, cartera: { negocios: c.negocios, logo: c.logo } });
    setEstado('listo');
  }, [enlazar, traer, setCuenta, setEstado, setOtro]);

  const revisar = useCallback(async () => {
    setEstado('listo');
    const r = await pedir('/api/cuenta');
    if (!r.ok) setEstado('error');
    else if (r.cuenta) abrir(r.cuenta, false);
    else setCuenta(null);
  }, [abrir, setCuenta, setEstado]);
  useEffect(() => { if (!preguntado) { preguntado = true; revisar(); } }, [revisar]);

  // Al volver la señal o al volver a la página, lo pendiente se intenta otra vez
  useEffect(() => {
    if (estado !== 'error') return undefined;
    const otraVez = () => { if (document.visibilityState === 'hidden') return; if (ahora.current.cuenta === undefined) revisar(); else setVuelta((n) => n + 1); };
    window.addEventListener('online', otraVez);
    document.addEventListener('visibilitychange', otraVez);
    return () => { window.removeEventListener('online', otraVez); document.removeEventListener('visibilitychange', otraVez); };
  }, [estado, revisar]);

  useEffect(() => {
    subir.current = null;
    if (!cuenta || otro || subiendo) return undefined;
    const base = huellaDe(perfil);
    if (base === lazo.base) { setEstado('listo'); return undefined; }
    setEstado('guardando');
    subir.current = async () => {
      subir.current = null;
      subiendo = true;
      const r = await pedir('/api/negocio', { negocio: base ? Copia.paraCuenta(perfil) : null, rev: lazo.rev }, 'PUT');
      subiendo = false;
      if (!ahora.current.cuenta) return; // cerró la sesión mientras tanto
      if (r.ok) enlazar(r.rev, base);
      else if (r.error === 'cambio') {
        if (r.negocio && Copia.huella(r.negocio) !== huellaDe(ahora.current.perfil)) setOtro({ datos: r.negocio, rev: r.rev });
        else enlazar(r.rev, r.negocio ? Copia.huella(r.negocio) : 0);
      } else { if (r.error === 'sesion') setCuenta(null); else setEstado('error'); return; }
      setVuelta((n) => n + 1);
    };
    const id = setTimeout(() => subir.current?.(), ESPERA);
    return () => clearTimeout(id);
  }, [cuenta, otro, perfil, vuelta, enlazar, setCuenta, setEstado, setOtro]);
  // Si la persona deja la página, no se espera
  useEffect(() => {
    const yaMismo = () => { if (document.visibilityState === 'hidden') { subir.current?.(); ultimaCartera.enviar?.(); } };
    document.addEventListener('visibilitychange', yaMismo);
    return () => document.removeEventListener('visibilitychange', yaMismo);
  }, []);

  const elegir = useCallback((cual) => {
    const { otro: o } = ahora.current;
    if (cual === 'cuenta') traer(o.datos, o.rev); else lazo = { rev: o.rev, base: Copia.huella(o.datos) };
    setOtro(null);
  }, [traer, setOtro]);

  // Al cerrar sesión, lo que ya está en la cuenta se quita de este dispositivo. Al borrar la cuenta, lo de aquí se queda
  const salir = useCallback(async (accion, quitar) => {
    if (accion === 'salir') await ultimaCartera.enviar?.();
    const r = await pedir('/api/cuenta', { accion });
    if (!r.ok && r.error !== 'sesion') return r;
    ahora.current.cuenta = null;
    subir.current = null;
    lazo = { rev: 0, base: 0 };
    ultimaCartera.texto = null;
    setCuenta(null); setOtro(null); setEstado('listo');
    olvidar('negocios'); olvidar('logo');
    setSalidas((n) => n + 1);
    if (quitar) { ahora.current.perfil.desactivar(); ahora.current.alSalir(); } else ahora.current.perfil.actualizar({ nube: null });
    return { ok: true };
  }, [setCuenta, setEstado, setOtro]);

  return useMemo(() => ({ cuenta, setCuenta, estado, otro, elegir, abrir, revisar, salir, salidas }), [cuenta, setCuenta, estado, otro, elegir, abrir, revisar, salir, salidas]);
}

/* La cartera del asesor. alEntrar({ negocios, logo }) junta lo guardado con lo que ya se escribió; alSalir() la vacía */
export function useCartera(nube, { negocios, logo, alEntrar, alSalir }) {
  const { cuenta, setCuenta, salidas } = nube;
  const [estado, setEstado] = useState('listo');
  const espera = useRef(null), vistas = useRef(salidas);

  useEffect(() => {
    const c = cuenta?.cartera;
    if (!c || ultimaCartera.tomada === c) return;
    ultimaCartera.tomada = c;
    ultimaCartera.texto = JSON.stringify([c.negocios, cuenta.avisar, c.logo]);
    alEntrar(c);
    setCuenta(({ cartera, ...x }) => x);
  }, [cuenta, alEntrar, setCuenta]);
  useEffect(() => { if (vistas.current !== salidas) { vistas.current = salidas; alSalir(); } }, [salidas, alSalir]);

  useEffect(() => {
    if (!cuenta || cuenta.cartera) { ultimaCartera.enviar = null; return undefined; }
    const limpios = negocios.map(({ id, ...n }) => n);
    const ahora = JSON.stringify([limpios, cuenta.avisar, logo]);
    if (ultimaCartera.texto === ahora) return undefined;
    setEstado('guardando');
    ultimaCartera.enviar = async () => {
      ultimaCartera.enviar = null;
      const r = await pedir('/api/cartera', { negocios: limpios, avisar: cuenta.avisar, logo }, 'PUT');
      if (r.ok) ultimaCartera.texto = ahora;
      else if (r.error === 'sesion') setCuenta(null);
      if (!ultimaCartera.enviar) setEstado(r.ok ? 'listo' : 'error');
    };
    espera.current = setTimeout(() => ultimaCartera.enviar?.(), ESPERA);
    return () => clearTimeout(espera.current);
  }, [cuenta, negocios, logo, setCuenta]);
  useEffect(() => () => { ultimaCartera.enviar?.(); }, []); // al salir de la pantalla no se espera

  return estado;
}
