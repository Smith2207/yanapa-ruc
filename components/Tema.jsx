'use client';
// El tema en toda la app: lo pone antes de pintar y sigue al dispositivo si la persona no eligió.
import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import { ANTES_DE_PINTAR, aplicar, elegirTema, useTema } from '@/lib/tema';
import { Segmentado } from './ui';

export function Tema() {
  useEffect(() => {
    aplicar();
    const q = window.matchMedia('(prefers-color-scheme: dark)');
    q.addEventListener('change', aplicar);
    return () => q.removeEventListener('change', aplicar);
  }, []);
  // En el navegador el script ya corrió: «text/plain» evita que React avise
  return <script type={typeof window === 'undefined' ? 'text/javascript' : 'text/plain'} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: ANTES_DE_PINTAR }} />;
}

// Cambia de uno a otro con un toque
export function BotonTema({ className }) {
  const oscuro = useTema().visible === 'oscuro', Icono = oscuro ? Sun : Moon;
  const texto = oscuro ? 'Usar tema claro' : 'Usar tema oscuro';
  return <button type="button" onClick={() => elegirTema(oscuro ? 'claro' : 'oscuro')} aria-label={texto} title={texto} className={className}><Icono className="size-5" aria-hidden="true" /></button>;
}

export function ElegirTema() {
  return <Segmentado etiqueta="Tema" valor={useTema().elegido} onCambio={elegirTema} opciones={[['claro', 'Claro'], ['oscuro', 'Oscuro'], ['auto', 'Automático']]} />;
}
