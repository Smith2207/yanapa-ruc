'use client';
/* A donde llegan los enlaces del correo: confirmar la cuenta o crear otra contraseña.
 * Nada pasa al abrir la página: hay que tocar el botón. Así, un programa que revisa enlaces no los gasta. */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { anotarEnMemoria } from '@/lib/memoria';
import { pedir } from '@/lib/pedir';
import { Alerta, Boton } from './ui';
import { CampoClave } from './Entrar';
import { marca } from '@/lib/marca';

const TEXTOS = {
  verificar: ['Confirma tu cuenta', 'Un toque y tu cuenta queda lista.', 'Confirmar mi cuenta'],
  clave: ['Crea otra contraseña', 'Las sesiones abiertas en otros celulares se cierran.', 'Guardar y entrar']
};

export default function ConfirmarCuenta() {
  const router = useRouter();
  const [enlace, setEnlace] = useState(null); // null: leyendo · { uso, token }
  const [clave, setClave] = useState('');
  const [estado, setEstado] = useState({});
  useEffect(() => {
    const leer = () => { const [uso, token] = location.hash.slice(1).split('='); setEnlace({ uso: TEXTOS[uso] && token ? uso : null, token }); setEstado({}); };
    leer();
    addEventListener('hashchange', leer);
    return () => removeEventListener('hashchange', leer);
  }, []);
  const t = enlace && TEXTOS[enlace.uso], nueva = enlace?.uso === 'clave';
  const hacer = async (e) => {
    e.preventDefault();
    if (estado.enviando) return;
    if (nueva && clave.length < 8) { setEstado({ clave: 'Usa 8 letras o números, o más.' }); return; }
    setEstado({ enviando: true });
    const r = await pedir('/api/cuenta', nueva ? { accion: 'nueva', token: enlace.token, clave } : { accion: 'verificar', token: enlace.token });
    if (r.ok) {
      if (r.hechos) anotarEnMemoria('wizard', { hechos: r.hechos, orden: Object.keys(r.hechos), dir: 1 });
      router.replace(r.cuenta.negocio ? '/asistente#contador' : '/asistente#empezar');
      return;
    }
    setEstado(r.error === 'facil' ? { clave: r.texto } : { error: r.texto });
  };
  return (
    <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 px-6 py-10">
      <p className="font-display font-extrabold text-brand">{marca.nombre}</p>
      <h1 className="text-3xl font-extrabold">{t ? t[0] : 'Tu cuenta'}</h1>
      {enlace && !t && <p className="text-ink-2">A este enlace le falta una parte. Ábrelo otra vez desde tu correo.</p>}
      {t && (
        <form onSubmit={hacer} noValidate className="grid gap-4">
          <p className="text-ink-2">{t[1]}</p>
          {nueva && <CampoClave id="cf-clave" nueva value={clave} error={estado.clave} onChange={(v) => { setClave(v); setEstado({}); }} />}
          <Boton type="submit" disabled={!!estado.enviando}>{estado.enviando ? 'Un momento…' : t[2]}</Boton>
        </form>
      )}
      <div aria-live="polite">{estado.error && <Alerta tono="peligro">{estado.error}</Alerta>}</div>
      <Link href="/asistente#entrar" className="justify-self-start font-bold">Ir a {marca.nombre}</Link>
    </main>
  );
}
