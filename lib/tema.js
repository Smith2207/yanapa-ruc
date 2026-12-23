'use client';
/* Tema claro u oscuro. 'auto' sigue al dispositivo. Se recuerda solo la elección: una palabra, nada de la persona. */
import { useSyncExternalStore } from 'react';

export const CLAVE_TEMA = 'yanapa-tema';
// Corre antes de pintar, para que no parpadee en blanco. Debe decidir lo mismo que aplicar()
export const ANTES_DE_PINTAR = `(function(){var t;try{t=localStorage.getItem('${CLAVE_TEMA}')}catch(e){}document.documentElement.dataset.tema=t==='claro'||t==='oscuro'?t:matchMedia('(prefers-color-scheme: dark)').matches?'oscuro':'claro'})()`;
/* El color de la barra del navegador. En un celular ocupa toda la franja de arriba, así
 * que es marca a pantalla completa: era el verde de YANAPA. Ahora el azul noche de
 * KALLPA en claro, y en oscuro el mismo fondo de la app (--bg), para que no se vea un
 * escalón entre la barra y la página. */
const BARRA = { claro: '#101C2C', oscuro: '#0a1119' };

let elegido = null; // null: aún no se lee
const oyentes = new Set();
function leer() {
  if (elegido) return elegido;
  let t = null;
  try { t = localStorage.getItem(CLAVE_TEMA); } catch { /* sin permiso: sigue al dispositivo */ }
  elegido = t === 'claro' || t === 'oscuro' ? t : 'auto';
  return elegido;
}
const delDispositivo = () => (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'oscuro' : 'claro');
const visible = () => (leer() === 'auto' ? delDispositivo() : leer());

export function aplicar() {
  const t = visible();
  document.documentElement.dataset.tema = t;
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = BARRA[t]; });
  oyentes.forEach((f) => f());
}
export function elegirTema(t) {
  elegido = t;
  try { if (t === 'auto') localStorage.removeItem(CLAVE_TEMA); else localStorage.setItem(CLAVE_TEMA, t); } catch { /* dura mientras la página esté abierta */ }
  aplicar();
}

const oir = (f) => { oyentes.add(f); return () => oyentes.delete(f); };
// { elegido: 'auto' | 'claro' | 'oscuro', visible: 'claro' | 'oscuro' }
export const useTema = () => ({ elegido: useSyncExternalStore(oir, leer, () => 'auto'), visible: useSyncExternalStore(oir, visible, () => 'claro') });
