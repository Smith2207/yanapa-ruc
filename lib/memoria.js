'use client';
/* Memoria de la página: lo que llevas no se pierde al cambiar de pantalla ni al volver de «Cómo decide Yanapa».
 * Se borra al recargar o cerrar la página, y nunca se escribe en el dispositivo. */
import { useCallback, useEffect, useRef, useState } from 'react';

const memoria = new Map();

// Como useState, pero la próxima vez que se abra la pantalla empieza con el último valor
export function useMemoria(clave, inicial) {
  const [x, setX] = useState(() => (memoria.has(clave) ? memoria.get(clave) : typeof inicial === 'function' ? inicial() : inicial));
  useEffect(() => { memoria.set(clave, x); }, [clave, x]);
  // Se anota al momento: así la pantalla que se abre en el mismo toque ya lo encuentra
  const ultimo = useRef(x);
  ultimo.current = x;
  const poner = useCallback((v) => { const n = typeof v === 'function' ? v(ultimo.current) : v; ultimo.current = n; memoria.set(clave, n); setX(n); }, [clave]);
  return [x, poner];
}

// Deja algo listo para la página que sigue
export const anotarEnMemoria = (clave, x) => { memoria.set(clave, x); };

// Quien borra los datos de su negocio borra también lo que quedó en memoria
export function olvidar(prefijo) {
  [...memoria.keys()].filter((k) => k.startsWith(prefijo)).forEach((k) => memoria.delete(k));
}
