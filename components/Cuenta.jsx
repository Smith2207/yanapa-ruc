'use client';
/* Tu cuenta: se entra con correo y contraseña. Un código al correo confirma que es tuyo al crearla o si olvidas la contraseña. Guarda «Mi contador» y la cartera del asesor.
 * Aquí solo está lo que se ve; cómo se guarda está en lib/nube.js */
import { useState } from 'react';
import { Check, CloudOff, Eye, EyeOff, LoaderCircle } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import { nombreMes } from '@/lib/util';
import { Boton, Alerta, Campo, CampoCorreo, Segmentado, Tarjeta, cx, useApp } from './ui';
import { ElegirTema } from './Tema';

const BOTON = { entrar: 'Entrar', crear: 'Crear cuenta', olvide: 'Enviarme un código', codigo: 'Entrar' };

// pre: para que los campos no repitan su nombre si el formulario sale en otra pantalla · alEntrar(): ya está dentro
export function Entrar({ pre = 'cu', inicial = 'entrar', alEntrar }) {
  const { nube, aviso } = useApp();
  const [modo, setModo] = useState(inicial); // entrar | crear | olvide
  const [paso, setPaso] = useState('datos'); // datos | codigo
  const [correo, setCorreo] = useState('');
  const [clave, setClave] = useState('');
  const [ver, setVer] = useState(false);
  const [codigo, setCodigo] = useState('');
  const [error, setError] = useState({});
  const [enviando, setEnviando] = useState(false);
  const ir = (m) => { setModo(m); setPaso('datos'); setCodigo(''); setClave(''); setError({}); };
  const alEnviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    if (!correo.includes('@')) { setError({ correo: 'Escribe tu correo.' }); return; }
    if (clave.length < (modo === 'entrar' ? 1 : 8)) { setError({ clave: modo === 'entrar' ? 'Escribe tu contraseña.' : 'Usa 8 letras o números, o más.' }); return; }
    setEnviando(true); setError({});
    const r = await pedir('/api/cuenta', modo === 'entrar' ? { accion: 'entrar', correo, clave } : paso === 'datos' ? { accion: 'codigo', correo } : { accion: 'nueva', correo, clave, codigo: codigo.replace(/\s/g, '') });
    setEnviando(false);
    if (!r.ok) { if (r.error === 'facil') setPaso('datos'); setError(r.error === 'datos' ? { correo: 'Revisa tu correo.' } : r.error === 'facil' ? { clave: r.texto } : { todo: r.texto }); }
    else if (modo !== 'entrar' && paso === 'datos') setPaso('codigo');
    else { setClave(''); nube.abrir(r.cuenta, true); aviso('Ya entraste'); alEntrar?.(); }
  };
  const ENLACE = 'min-h-11 cursor-pointer font-bold text-brand underline underline-offset-4';
  return (
    <form onSubmit={alEnviar} noValidate className="grid gap-4">
      {paso === 'codigo' ? (
        <>
          <p>Enviamos un código a <strong className="break-all">{correo.trim()}</strong>.</p>
          <Campo key="codigo" id={pre + '-codigo'} etiqueta="Código de 6 números" ayuda="Si no llega en un minuto, mira en «Spam»." autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" value={codigo} onChange={(e) => { setCodigo(e.target.value); setError({}); }} />
        </>
      ) : (
        <>
          {modo !== 'olvide' && <Segmentado etiqueta="Entrar o crear cuenta" valor={modo} onCambio={ir} opciones={[['entrar', 'Entrar'], ['crear', 'Crear cuenta']]} />}
          {modo === 'olvide' && <p>Elige una contraseña nueva. Te enviamos un código para confirmar que eres tú.</p>}
          <CampoCorreo id={pre + '-correo'} etiqueta="Correo" autoComplete="username" value={correo} error={error.correo} onChange={(v) => { setCorreo(v); setError({}); }} />
          <div className="relative">
            <Campo id={pre + '-clave'} etiqueta={modo === 'entrar' ? 'Contraseña' : 'Contraseña nueva'} type={ver ? 'text' : 'password'} autoComplete={modo === 'entrar' ? 'current-password' : 'new-password'} autoCapitalize="none" spellCheck={false} maxLength={128}
              ayuda={modo === 'entrar' || error.clave ? null : '8 letras o números, o más.'} sufijo={<span className="block w-8" />} value={clave} error={error.clave} onChange={(e) => { setClave(e.target.value); setError({}); }} />
            <button type="button" onClick={() => setVer(!ver)} aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'} className="absolute right-2 top-[2.35rem] grid size-11 cursor-pointer place-items-center rounded-lg text-ink-2 hover:text-ink">{ver ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}</button>
          </div>
        </>
      )}
      {error.todo && <p className="font-bold text-danger" role="alert">{error.todo}</p>}
      <Boton type="submit" disabled={enviando || (paso === 'codigo' && !codigo.trim())}>{enviando ? 'Un momento…' : BOTON[paso === 'codigo' ? 'codigo' : modo]}</Boton>
      {paso === 'codigo' ? <button type="button" className={ENLACE} onClick={() => { setPaso('datos'); setCodigo(''); setError({}); }}>Cambiar el correo o pedir otro código</button>
        : modo === 'entrar' ? <button type="button" className={ENLACE} onClick={() => ir('olvide')}>Olvidé mi contraseña</button>
          : modo === 'olvide' ? <button type="button" className={ENLACE} onClick={() => ir('entrar')}>Volver a entrar</button>
            : <p className="text-sm text-ink-2">En tu cuenta guardamos tu correo, los datos de tu negocio y tus montos. Nunca tus preguntas. La borras cuando quieras.</p>}
    </form>
  );
}

// La pantalla para entrar: #entrar
export function Acceso() {
  const { ir, nube, perfil } = useApp();
  if (nube.cuenta) return <div className="mx-auto grid max-w-md gap-4 py-8"><Tarjeta titulo="Ya entraste"><p className="break-all">{nube.cuenta.correo}</p><Boton onClick={() => ir('contador')}>Ir a mi negocio</Boton></Tarjeta></div>;
  return (
    <div className="mx-auto grid max-w-md grid-cols-1 gap-5 py-2 sm:py-8">
      <div className="text-center">
        <h1 className="text-3xl font-extrabold">Entra a tu negocio</h1>
        <p className="mt-1 text-ink-2">Tus cuentas, en cualquier celular. Es gratis.</p>
      </div>
      <Tarjeta>
        {nube.cuenta === null ? <Entrar inicial={perfil.activo ? 'crear' : 'entrar'} alEntrar={() => ir('contador')} />
          : nube.estado === 'error' ? <><Alerta tono="aviso">No hay conexión. Para entrar necesitas señal.</Alerta><Boton variante="secundario" onClick={nube.revisar}>Probar otra vez</Boton></>
            : <div className="brillo h-64 rounded-2xl" aria-busy="true" aria-label="Cargando" />}
      </Tarjeta>
      <Boton variante="fantasma" onClick={() => ir(perfil.activo ? 'contador' : 'regimen')}>Seguir sin cuenta</Boton>
    </div>
  );
}

const ESTADOS = { listo: ['Todo guardado', Check, 'bg-ok-soft text-ok'], guardando: ['Guardando…', LoaderCircle, 'bg-surface-2 text-ink-2'], error: ['Sin guardar. Se intenta al volver la señal', CloudOff, 'bg-warn-soft text-warn'] };
export function Guardado({ estado }) {
  const [texto, Icono, color] = ESTADOS[estado];
  return <span role="status" className={cx('inline-flex items-center gap-2 justify-self-start rounded-full px-3 py-1 text-sm font-bold', color)}><Icono className={cx('size-4', estado === 'guardando' && 'animate-spin')} strokeWidth={2.5} aria-hidden="true" />{texto}</span>;
}

// «3 meses anotados, el último noviembre»: ayuda a reconocer cuál es cuál
function resumen(x) {
  const meses = [...new Set(Object.keys(x.cuentas || {}).concat(Object.keys(x.totales || {})))].sort();
  return !meses.length ? 'Sin meses anotados' : (meses.length === 1 ? '1 mes anotado, ' : meses.length + ' meses anotados, el último ') + nombreMes(meses[meses.length - 1]);
}

function Elegir() {
  const { nube, perfil, cerrar, aviso } = useApp();
  const [cual, setCual] = useState('');
  const opciones = [['cuenta', 'El de mi cuenta', nube.otro.datos], ['aqui', 'El de este dispositivo', perfil]];
  return (
    <div className="grid gap-3 rounded-2xl border-2 border-brand p-4">
      <p><strong className="block">Tienes dos registros distintos</strong><span className="text-sm text-ink-2">Elige con cuál sigues. El otro se borra.</span></p>
      <div role="group" aria-label="Con cuál sigues" className="grid gap-2">
        {opciones.map(([id, titulo, datos]) => (
          <button key={id} type="button" aria-pressed={cual === id} onClick={() => setCual(id)}
            className={cx('grid min-h-14 rounded-2xl border-2 px-4 py-2 text-left font-bold cursor-pointer', cual === id ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-brand/50')}>
            {titulo}<span className="text-sm font-semibold text-ink-2">{resumen(datos)}</span>
          </button>
        ))}
      </div>
      <Boton disabled={!cual} onClick={() => { nube.elegir(cual); cerrar(); aviso('Listo. Sigues con ese registro'); }}>Seguir con este</Boton>
    </div>
  );
}

function Abierta() {
  const { nube, perfil, ir, aviso } = useApp();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const salir = async (accion) => {
    const guardado = nube.estado === 'listo' && !nube.otro;
    if (accion === 'borrar' && !window.confirm('¿Borrar tu cuenta, todo lo guardado en ella y tus avisos por correo? No se puede deshacer.')) return;
    if (accion === 'salir' && !guardado && !window.confirm('Tus últimos cambios no están en tu cuenta. Se quedan en este dispositivo. ¿Cerrar sesión igual?')) return;
    setOcupado(true); setError('');
    const r = await nube.salir(accion, accion === 'salir' && guardado);
    setOcupado(false);
    if (r.ok) aviso(accion === 'borrar' ? 'Cuenta borrada' : 'Cerraste tu sesión'); else setError(r.texto);
  };
  return (
    <>
      <p className="grid gap-2"><strong className="truncate text-lg">{nube.cuenta.correo}</strong>{!nube.otro && <Guardado estado={nube.estado} />}</p>
      {nube.otro ? <Elegir /> : perfil.activo
        ? <p className="text-ink-2">Entra con este correo en otro celular o computadora y sigues donde te quedaste.</p>
        : <div className="grid gap-3"><p className="text-ink-2">Todavía no tienes un negocio guardado.</p><Boton onClick={() => ir('contador')}>Empezar</Boton></div>}
      <div className="grid gap-2 sm:grid-cols-2">
        <Boton variante="suave" chico className="min-h-12" disabled={ocupado || (nube.estado === 'guardando' && !nube.otro)} onClick={() => salir('salir')}>Cerrar sesión</Boton>
        <Boton variante="suave" chico className="min-h-12" disabled={ocupado} onClick={() => salir('borrar')}>Borrar mi cuenta</Boton>
      </div>
      <p className="text-sm text-ink-2">Al cerrar sesión, tu negocio se quita de este dispositivo y sigue en tu cuenta.</p>
      {error && <p className="text-sm font-bold text-danger" role="alert">{error}</p>}
    </>
  );
}

// La hoja del botón de la persona, arriba a la derecha
export function HojaCuenta() {
  const { nube, abrir, ir } = useApp();
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        {nube.cuenta ? <Abierta /> : <Boton onClick={() => ir('entrar')}>Entrar o crear cuenta</Boton>}
      </div>
      <div className="grid gap-2 border-t border-line pt-4">
        <p className="font-bold">Tema</p>
        <ElegirTema />
        <p className="text-sm text-ink-2">Automático usa el de tu dispositivo.</p>
      </div>
      <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-0!" onClick={() => abrir('planes')}>Ver planes</Boton>
    </div>
  );
}
