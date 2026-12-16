'use client';
/* Memoria de la página: lo que llevas no se pierde al cambiar de pantalla ni al volver de «Cómo decide Yanapa».
 * Se borra al recargar o cerrar la página, y nunca se escribe en el dispositivo. */
import { useEffect, useState } from 'react';

const memoria = new Map();

// Como useState, pero la próxima vez que se abra la pantalla empieza con el último valor
export function useMemoria(clave, inicial) {
  const [x, setX] = useState(() => (memoria.has(clave) ? memoria.get(clave) : typeof inicial === 'function' ? inicial() : inicial));
  useEffect(() => { memoria.set(clave, x); }, [clave, x]);
  return [x, setX];
}

// Quien borra los datos de su negocio borra también lo que quedó en memoria
export function olvidar(prefijo) {
  [...memoria.keys()].filter((k) => k.startsWith(prefijo)).forEach((k) => memoria.delete(k));
}
