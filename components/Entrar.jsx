'use client';
/* Entrar, crear la cuenta o recuperar la contraseña. La cuenta nueva se confirma con un enlace que llega al correo.
 * «Continuar con Google» sale solo si el sistema tiene su identificador (NEXT_PUBLIC_GOOGLE_CLIENT_ID). */
import { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, MailCheck } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import { useTema } from '@/lib/tema';
import { Alerta, Boton, Campo, CampoCorreo, Segmentado, Tarjeta, useApp } from './ui';

const GOOGLE = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
const BOTON = { entrar: 'Entrar', crear: 'Crear mi cuenta', olvide: 'Enviarme el enlace' };
const ENLACE = 'min-h-11 cursor-pointer font-bold text-brand underline underline-offset-4';

export function CampoClave({ id, nueva, value, onChange, error }) {
  const [ver, setVer] = useState(false);
  return (
    <div className="relative">
      <Campo id={id} etiqueta={nueva ? 'Contraseña nueva' : 'Contraseña'} type={ver ? 'text' : 'password'} autoComplete={nueva ? 'new-password' : 'current-password'} autoCapitalize="none" spellCheck={false} maxLength={128}
        ayuda={nueva && !error ? '8 letras o números, o más.' : null} sufijo={<span className="block w-8" />} value={value} error={error} onChange={(e) => onChange(e.target.value)} />
      <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'} className="absolute right-2 top-[2.35rem] grid size-11 cursor-pointer place-items-center rounded-lg text-ink-2 hover:text-ink">{ver ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}</button>
    </div>
  );
}

// El botón lo dibuja Google: así lo piden sus reglas
function ConGoogle({ alEntrar, setError }) {
  const hueco = useRef(null), oscuro = useTema().visible === 'oscuro';
  const ahora = useRef(null);
  ahora.current = async ({ credential }) => {
    const r = await pedir('/api/cuenta', { accion: 'google', credencial: credential });
    if (r.ok) alEntrar(r.cuenta); else setError({ todo: r.texto });
  };
  useEffect(() => {
    let sigue = true;
    const pintar = () => {
      if (!sigue || !hueco.current || !window.google?.accounts) return;
      window.google.accounts.id.initialize({ client_id: GOOGLE, callback: (x) => ahora.current(x), ux_mode: 'popup' });
      hueco.current.replaceChildren();
      window.google.accounts.id.renderButton(hueco.current, { theme: oscuro ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', locale: 'es', width: Math.min(400, hueco.current.offsetWidth) });
    };
    if (window.google?.accounts) { pintar(); return () => { sigue = false; }; }
    let s = document.getElementById('google-gsi');
    if (!s) { s = document.createElement('script'); s.id = 'google-gsi'; s.src = 'https://accounts.google.com/gsi/client'; s.async = true; document.head.append(s); }
    s.addEventListener('load', pintar);
    return () => { sigue = false; s.removeEventListener('load', pintar); };
  }, [oscuro]);
  return (
    <div className="grid gap-4">
      <div ref={hueco} className="grid min-h-11 w-full justify-items-center" />
      <p className="flex items-center gap-3 text-sm text-ink-2 before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">o con tu correo</p>
    </div>
  );
}

function Formulario({ inicial }) {
  const { nube, aviso, wizard } = useApp();
  const [modo, setModo] = useState(inicial); // entrar | crear | olvide
  const [enviado, setEnviado] = useState(false);
  const [f, setF] = useState({ nombre: '', celular: '', correo: '', clave: '' });
  const [error, setError] = useState({});
  const [ocupado, setOcupado] = useState(false);
  const poner = (c) => { setF((v) => ({ ...v, ...c })); setError({}); };
  const ir = (m) => { setModo(m); setEnviado(false); setError({}); if (m !== 'entrar') poner({ clave: '' }); };
  const dentro = (cuenta) => { nube.abrir(cuenta, true); aviso('Hola' + (cuenta.nombre ? ', ' + cuenta.nombre.split(' ')[0] : '')); };
  const enviar = async (e) => {
    e.preventDefault();
    if (ocupado) return;
    const crea = modo === 'crear';
    if (crea && !f.nombre.trim()) return setError({ nombre: 'Escribe tu nombre.' });
    if (crea && f.celular.trim() && !/^(\+?51)?9\d{8}$/.test(f.celular.replace(/[\s-]/g, ''))) return setError({ celular: 'Son 9 números y empieza con 9.' });
    if (!f.correo.includes('@')) return setError({ correo: 'Escribe tu correo.' });
    if (modo !== 'olvide' && f.clave.length < (crea ? 8 : 1)) return setError({ clave: crea ? 'Usa 8 letras o números, o más.' : 'Escribe tu contraseña.' });
    setOcupado(true); setError({});
    const r = await pedir('/api/cuenta', { accion: modo, correo: f.correo, ...(modo === 'olvide' ? {} : { clave: f.clave }), ...(crea ? { nombre: f.nombre, celular: f.celular, hechos: wizard.hechos } : {}) });
    setOcupado(false);
    if (!r.ok) return setError(r.error === 'datos' ? { correo: 'Revisa tu correo.' } : r.error === 'facil' ? { clave: r.texto } : { todo: r.texto });
    return modo === 'entrar' ? dentro(r.cuenta) : setEnviado(true);
  };

  if (enviado) return (
    <div className="grid justify-items-start gap-4">
      <span className="grid size-12 place-items-center rounded-2xl bg-ok-soft text-ok"><MailCheck className="size-6" aria-hidden="true" /></span>
      <h2 className="text-2xl font-extrabold leading-tight">Revisa tu correo</h2>
      <p>Enviamos un enlace a <strong className="break-all">{f.correo.trim()}</strong>. Ábrelo para {modo === 'crear' ? 'confirmar tu cuenta' : 'crear otra contraseña'}.</p>
      <p className="text-sm text-ink-2">Si no llega en un minuto, mira en «Spam».</p>
      <Boton variante="secundario" onClick={() => { setEnviado(false); setModo('entrar'); }}>Ya lo abrí, quiero entrar</Boton>
      <button type="button" className={ENLACE} onClick={() => setEnviado(false)}>Cambiar el correo o pedir otro</button>
    </div>
  );
  return (
    <div className="grid gap-4">
      {modo !== 'olvide' && <Segmentado etiqueta="Entrar o crear cuenta" valor={modo} onCambio={ir} opciones={[['entrar', 'Entrar'], ['crear', 'Crear cuenta']]} />}
      {GOOGLE && modo !== 'olvide' && <ConGoogle alEntrar={dentro} setError={setError} />}
      <form onSubmit={enviar} noValidate className="grid gap-4">
        {modo === 'olvide' && <p>Te enviamos un enlace para crear otra contraseña.</p>}
        {modo === 'crear' && (
          <>
            <Campo id="cu-nombre" etiqueta="Tu nombre" autoComplete="name" maxLength={60} value={f.nombre} error={error.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
            <Campo id="cu-celular" etiqueta={<>Tu celular <span className="font-semibold text-ink-2">(si quieres)</span></>} type="tel" inputMode="tel" autoComplete="tel-national" maxLength={15} value={f.celular} error={error.celular} onChange={(e) => poner({ celular: e.target.value })} />
          </>
        )}
        <CampoCorreo id="cu-correo" etiqueta="Correo" autoComplete="username" value={f.correo} error={error.correo} onChange={(correo) => poner({ correo })} />
        {modo !== 'olvide' && <CampoClave id="cu-clave" nueva={modo === 'crear'} value={f.clave} error={error.clave} onChange={(clave) => poner({ clave })} />}
        {error.todo && <p className="font-bold text-danger" role="alert">{error.todo}</p>}
        <Boton type="submit" disabled={ocupado}>{ocupado ? 'Un momento…' : BOTON[modo]}</Boton>
        {modo === 'entrar' ? <button type="button" className={ENLACE} onClick={() => ir('olvide')}>Olvidé mi contraseña</button>
          : modo === 'olvide' ? <button type="button" className={ENLACE} onClick={() => ir('entrar')}>Volver a entrar</button>
            : <p className="text-sm text-ink-2">Guardamos tu nombre, tu correo y lo que anotes de tu negocio. Nunca tus preguntas. La borras cuando quieras.</p>}
      </form>
    </div>
  );
}

// La pantalla para entrar: #entrar, o #crear
export default function Acceso({ crear }) {
  const { ir, nube, perfil, probarEjemplo } = useApp();
  // Apenas entra, o si ya había entrado, sigue a su negocio
  useEffect(() => { if (nube.cuenta) ir(perfil.activo && !perfil.demo ? 'contador' : 'empezar'); }, [nube.cuenta]);
  return (
    <div className="mx-auto grid max-w-md grid-cols-1 gap-5 py-2 sm:py-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold">{crear ? 'Crea tu cuenta' : 'Entra a tu negocio'}</h1>
        <p className="mt-1 text-ink-2">Ventas, productos e impuestos en un solo lugar.</p>
      </div>
      <Tarjeta>
        {nube.cuenta === null ? <Formulario inicial={crear ? 'crear' : 'entrar'} />
          : nube.estado === 'error' ? <><Alerta tono="aviso">No hay conexión. Para entrar necesitas señal.</Alerta><Boton variante="secundario" onClick={nube.revisar}>Probar otra vez</Boton></>
            : <div className="brillo h-64 rounded-2xl" aria-busy="true" aria-label="Cargando" />}
      </Tarjeta>
      {!perfil.activo && <Boton variante="fantasma" onClick={probarEjemplo}>Mirar antes un ejemplo</Boton>}
    </div>
  );
}
