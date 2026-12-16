'use client';
/* Perfil del servicio opcional "Mi contador".
 * Privacidad (RNF-05): las preguntas nunca se guardan. Solo se guarda lo mínimo del negocio
 * (la lista cerrada está en lib/copia.js), solo si la persona marca "Recordar" y solo en su dispositivo. */
import { useCallback, useEffect, useMemo } from 'react';
import { cronograma, motor } from './datos';
import Copia from './copia';
import { olvidar, useMemoria } from './memoria';
import { hoyISO } from './util';

export const CLAVE_PERFIL = 'yanapa-mi-contador-v1';

const vacio = () => ({
  activo: false, hechos: null, resultado: null, digito: null, recordar: false, configurando: false,
  regPago: 'RER',   // en cuál está inscrito, cuando le tocan los dos
  reducido: false,  // restaurante u hospedaje con IGV especial
  desde: null,      // primer mes que Yanapa acompaña: de los anteriores no reclama atrasos
  cuentas: {}, totales: {}, estados: {}, saldos: {}, tareas: {},
  nube: null        // { rev, base }: qué versión de la cuenta tiene este dispositivo (components/Cuenta.jsx)
});

function guardarPerfil(perfil) {
  if (!perfil.recordar || !perfil.hechos) return;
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
  const r = d && motor.evaluar(d.hechos);
  return r && r.estado === 'completo' ? { ...vacio(), ...d, activo: true, resultado: r } : null;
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

  const activar = useCallback((hechos, resultado) => {
    setP((prev) => ({ ...prev, activo: true, hechos: JSON.parse(JSON.stringify(hechos)), resultado, configurando: true }));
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

  return useMemo(() => ({ ...p, activar, actualizar, delMes, setRecordar, desactivar, restaurar }), [p, activar, actualizar, delMes, setRecordar, desactivar, restaurar]);
}
