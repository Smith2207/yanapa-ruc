'use client';
/* Perfil del servicio opcional "Mi contador".
 * Privacidad (RNF-05): las preguntas nunca se guardan. Solo se guarda lo mínimo del negocio
 * (respuestas, último dígito del RUC, registros del mes, saldo de IGV a favor y estado de cada declaración),
 * solo si la persona marca "Recordar" y solo en su dispositivo. */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { motor } from './datos';
import { hoyISO } from './util';

export const CLAVE_PERFIL = 'yanapa-mi-contador-v1';

const vacio = () => ({ activo: false, hechos: null, resultado: null, digito: null, recordar: false, cuentas: {}, estados: {}, saldos: {}, configurando: false });

function guardarPerfil(perfil) {
  if (!perfil.recordar || !perfil.hechos) return;
  try {
    const ultimos = Object.keys(perfil.cuentas).concat(Object.keys(perfil.estados)).sort().reverse()
      .filter((k, i, a) => a.indexOf(k) === i).slice(0, 13);
    const cuentas = {}, estados = {}, saldos = {};
    ultimos.forEach((k) => { if (perfil.cuentas[k]) cuentas[k] = perfil.cuentas[k]; if (perfil.estados[k]) estados[k] = perfil.estados[k]; if (perfil.saldos[k] != null) saldos[k] = perfil.saldos[k]; });
    localStorage.setItem(CLAVE_PERFIL, JSON.stringify({ version: 2, hechos: perfil.hechos, digito: perfil.digito, cuentas: cuentas, estados: estados, saldos: saldos, guardado: hoyISO() }));
  } catch (e) { /* sin almacenamiento: funciona igual mientras la página esté abierta */ }
}

function borrarPerfilGuardado() {
  try { localStorage.removeItem(CLAVE_PERFIL); } catch (e) { /* nada que borrar */ }
}

function leerPerfil() {
  try {
    const x = JSON.parse(localStorage.getItem(CLAVE_PERFIL) || 'null');
    if (!x || (x.version !== 1 && x.version !== 2) || !x.hechos) return null;
    const r = motor.evaluar(x.hechos);
    if (r.estado !== 'completo') return null;
    return { ...vacio(), activo: true, hechos: x.hechos, resultado: r, digito: x.digito == null ? null : Number(x.digito), recordar: true, cuentas: x.cuentas || {}, estados: x.estados || {}, saldos: x.saldos || {} };
  } catch (e) {
    return null; // datos dañados o sin permiso: empezamos de cero
  }
}

export function usePerfil() {
  const [p, setP] = useState(vacio);

  useEffect(() => { const x = leerPerfil(); if (x) setP(x); }, []);
  useEffect(() => { if (p.activo && p.recordar) guardarPerfil(p); }, [p]);

  const activar = useCallback((hechos, resultado) => {
    setP((prev) => ({ ...prev, activo: true, hechos: JSON.parse(JSON.stringify(hechos)), resultado, configurando: true }));
  }, []);
  const actualizar = useCallback((cambio) => {
    setP((prev) => ({ ...prev, ...(typeof cambio === 'function' ? cambio(prev) : cambio) }));
  }, []);
  const setRecordar = useCallback((si) => {
    if (!si) borrarPerfilGuardado();
    setP((prev) => ({ ...prev, recordar: si }));
  }, []);
  const desactivar = useCallback(() => {
    borrarPerfilGuardado();
    setP(vacio());
  }, []);

  return useMemo(() => ({ ...p, activar, actualizar, setRecordar, desactivar }), [p, activar, actualizar, setRecordar, desactivar]);
}
