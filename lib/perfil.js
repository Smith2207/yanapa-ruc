'use client';
/* El negocio de la persona: datos, ventas, compras, productos y declaraciones.
 * Privacidad (RNF-05): las preguntas nunca se guardan. Lo que se guarda está en una lista cerrada (lib/copia.js):
 * en el dispositivo, solo si la persona marca "Recordar"; en internet, solo en su cuenta. */
import { useCallback, useEffect, useMemo } from 'react';
import { cronograma, motor } from './datos';
import Contable from './contable';
import Copia from './copia';
import { olvidar, useMemoria } from './memoria';
import { hoyISO } from './util';

export const CLAVE_PERFIL = 'yanapa-mi-contador-v1';

const vacio = () => ({
  activo: false, hechos: null, resultado: null, digito: null, recordar: false,
  regimen: null,    // el que la persona dijo; null: sale de sus respuestas
  regPago: 'RER',   // en cuál está inscrito, cuando le tocan los dos
  reducido: false,  // restaurante u hospedaje con IGV especial
  desde: null,      // primer mes que Yanapa acompaña: de los anteriores no reclama atrasos
  cuentas: {}, totales: {}, estados: {}, saldos: {}, tareas: {}, caja: null,
  empresa: Copia.limpiar({ hechos: { tipo_persona: 'natural' } }).empresa, productos: [], docs: {}, fijos: [],
  demo: false,      // datos de ejemplo: nunca se guardan
  nube: null        // { rev, base }: qué versión de la cuenta tiene este dispositivo (components/Cuenta.jsx)
});

function guardarPerfil(perfil) {
  if (!perfil.recordar || !perfil.hechos || perfil.demo) return;
  try {
    localStorage.setItem(CLAVE_PERFIL, JSON.stringify({ version: 3, ...Copia.limpiar(perfil), nube: perfil.nube, guardado: hoyISO() }));
  } catch (e) { /* sin almacenamiento: funciona igual mientras la página esté abierta */ }
}

function borrarPerfilGuardado() {
  try { localStorage.removeItem(CLAVE_PERFIL); } catch (e) { /* nada que borrar */ }
}

// Datos revisados → perfil listo para usar, o null si no alcanzan para saber el régimen
function armar(datos) {
  const d = Copia.limpiar(datos);
  const r = Contable.regimenDe(motor, d);
  return r ? { ...vacio(), ...d, activo: true, resultado: r } : null;
}

// Sirve también para lo que guardaron las versiones anteriores: lo que falta empieza vacío
function leerPerfil() {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_PERFIL) || 'null'), p = armar(x), n = x?.nube;
    return p && { ...p, recordar: true, nube: Number.isInteger(n?.rev) && Number.isInteger(n?.base) ? { rev: n.rev, base: n.base } : null };
  } catch (e) {
    return null; // datos dañados o sin permiso: empezamos de cero
  }
}

export function usePerfil() {
  const [p, setP] = useMemoria('perfil', vacio);

  useEffect(() => { const x = leerPerfil(); if (x) setP(x); }, []);
  useEffect(() => { if (p.activo && p.recordar) guardarPerfil(p); }, [p]);
  // Desde qué mes acompaña: el primero que todavía no vencía cuando la persona dijo su dígito
  useEffect(() => {
    if (!p.activo || p.digito == null) return;
    const x = cronograma.proximos(p.digito, hoyISO(), 1).proximos[0];
    if (x && (!p.desde || x.clave < p.desde)) setP((prev) => ({ ...prev, desde: x.clave }));
  }, [p.activo, p.digito, p.desde]);

  // Empieza o corrige el negocio: hechos y régimen dicen cómo paga; lo ya anotado se queda
  const activar = useCallback((cambio) => {
    setP((prev) => {
      const n = { ...(prev.demo ? vacio() : prev), ...cambio, activo: true };
      const resultado = Contable.regimenDe(motor, n);
      return resultado ? { ...n, resultado } : prev;
    });
  }, []);
  const actualizar = useCallback((cambio) => {
    setP((prev) => ({ ...prev, ...(typeof cambio === 'function' ? cambio(prev) : cambio) }));
  }, []);
  // Cambia el dato de un solo mes (totales, saldos, estados, tareas o cuentas); null lo quita
  const delMes = useCallback((campo, mes, valor) => {
    setP((prev) => {
      const x = { ...prev[campo] };
      const v = typeof valor === 'function' ? valor(x[mes]) : valor;
      if (v == null) delete x[mes]; else x[mes] = v;
      return { ...prev, [campo]: x };
    });
  }, []);
  const setRecordar = useCallback((si) => {
    if (!si) borrarPerfilGuardado();
    setP((prev) => ({ ...prev, recordar: si }));
  }, []);
  const desactivar = useCallback(() => {
    borrarPerfilGuardado();
    olvidar('contador:');
    setP(vacio());
  }, []);
  // Abre una copia de seguridad o lo guardado en la cuenta. Respeta "Recordar" como estaba: guardar sigue siendo decisión de la persona
  const restaurar = useCallback((datos, nube) => {
    const x = armar(datos);
    if (x) setP((prev) => ({ ...x, recordar: prev.recordar, nube: nube || prev.nube }));
    return !!x;
  }, []);
  const probar = useCallback((datos) => { const x = armar(datos); if (x) setP({ ...x, demo: true }); return !!x; }, []);

  return useMemo(() => ({ ...p, activar, actualizar, delMes, setRecordar, desactivar, restaurar, probar }), [p, activar, actualizar, delMes, setRecordar, desactivar, restaurar, probar]);
}
