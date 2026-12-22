'use client';
/* A donde llegan los enlaces del correo: activar los avisos o dejarlos.
 * Nada pasa al abrir la página: hay que tocar el botón. Así, un programa que revisa enlaces no decide por nadie. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { pedir } from '@/lib/pedir';
import { Alerta, Boton } from './ui';
import { marca } from '@/lib/marca';

const TEXTOS = {
  activar: { titulo: 'Activa tus avisos', texto: 'Te escribimos 3 días antes y 1 día antes de cada fecha de SUNAT.', boton: 'Activar mis avisos', listo: 'Listo. Te avisaremos antes de cada fecha.' },
  baja: { titulo: '¿Ya no quieres avisos?', texto: 'Borramos tu correo y dejamos de escribirte.', boton: 'Dejar de recibirlos', listo: 'Listo. Borramos tu correo.' }
};

export default function ConfirmarAviso() {
  const [enlace, setEnlace] = useState(null); // null: leyendo · { accion, token }
  const [estado, setEstado] = useState({});
  useEffect(() => {
    const leer = () => { const [accion, token] = location.hash.slice(1).split('='); setEnlace({ accion: TEXTOS[accion] && token ? accion : null, token }); setEstado({}); };
    leer();
    addEventListener('hashchange', leer);
    return () => removeEventListener('hashchange', leer);
  }, []);
  const t = enlace && TEXTOS[enlace.accion];
  const hacer = async () => {
    setEstado({ enviando: true });
    const r = await pedir('/api/avisos', { accion: enlace.accion, token: enlace.token });
    setEstado(r.ok ? { listo: true } : { error: r.texto });
  };
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-6 py-10">
      <p className="font-display font-extrabold text-brand">{marca.nombre}</p>
      <h1 className="text-3xl font-extrabold">{t ? t.titulo : 'Avisos por correo'}</h1>
      {enlace && !t && <p className="text-ink-2">A este enlace le falta una parte. Ábrelo otra vez desde tu correo.</p>}
      {t && !estado.listo && <><p className="text-ink-2">{t.texto}</p><Boton onClick={hacer} disabled={!!estado.enviando}>{estado.enviando ? 'Un momento…' : t.boton}</Boton></>}
      <div className="grid" aria-live="polite">
        {estado.listo && <Alerta tono="ok">{t.listo}</Alerta>}
        {estado.error && <Alerta tono="peligro">{estado.error}</Alerta>}
      </div>
      <Link href="/" className="justify-self-start font-bold">Ir a KALLPA</Link>
    </main>
  );
}
