'use client';
/* Tu cuenta: se entra con un código que llega al correo, sin contraseña. Guarda «Mi contador» y la cartera del asesor.
 * Aquí solo está lo que se ve; cómo se guarda está en lib/nube.js */
import { useState } from 'react';
import { Check, CloudOff, LoaderCircle } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import { nombreMes } from '@/lib/util';
import { Alerta, Boton, Campo, CampoCorreo, cx, useApp } from './ui';
import { ElegirTema } from './Tema';

export function Entrar({ pre = 'cu' }) {
  const { nube, aviso } = useApp();
  const [correo, setCorreo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [paso, setPaso] = useState('correo');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const alEnviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true); setError('');
    const r = await pedir('/api/cuenta', paso === 'correo' ? { accion: 'codigo', correo } : { accion: 'entrar', correo, codigo: codigo.replace(/\s/g, '') });
    setEnviando(false);
    if (!r.ok) setError(r.error === 'datos' ? 'Revisa tu correo.' : r.texto);
    else if (paso === 'correo') setPaso('codigo');
    else { nube.abrir(r.cuenta, true); aviso('Entraste. Todo se guarda solo'); }
  };
  return (
    <>
      <form onSubmit={alEnviar} noValidate className="grid gap-3">
        {paso === 'correo' ? <CampoCorreo key="correo" id={pre + '-correo'} value={correo} error={error} onChange={(v) => { setCorreo(v); setError(''); }} />
          : <Campo key="codigo" id={pre + '-codigo'} etiqueta={'Código que enviamos a ' + correo.trim()} ayuda="Si no llega en un minuto, mira en «Spam»." autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" value={codigo} error={error} onChange={(e) => { setCodigo(e.target.value); setError(''); }} />}
        <Boton type="submit" disabled={enviando || !(paso === 'correo' ? correo : codigo).trim()}>{enviando ? 'Un momento…' : paso === 'correo' ? 'Enviarme un código' : 'Entrar'}</Boton>
        {paso === 'codigo' && <Boton variante="fantasma" chico ancho={false} onClick={() => { setPaso('correo'); setCodigo(''); setError(''); }}>Usar otro correo</Boton>}
      </form>
      <p className="text-sm text-ink-2">Al entrar, guardamos en internet tu correo, los datos de tu negocio y los montos que anotes. Nunca tus preguntas. Lo borras cuando quieras.</p>
    </>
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
        : <div className="grid gap-3"><p className="text-ink-2">Todavía no tienes un negocio guardado. Responde unas preguntas y activa «Mi contador».</p><Boton onClick={() => ir('contador')}>Empezar</Boton></div>}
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
  const { nube, abrir } = useApp();
  return (
    <div className="grid gap-5">
      <div className="grid gap-3">
        {nube.cuenta ? <Abierta /> : nube.cuenta === null ? (
          <>
            <p className="text-ink-2">Guarda «Mi contador» y ábrelo en cualquier celular. Gratis y sin contraseña. Yanapa funciona igual sin cuenta.</p>
            <Entrar />
          </>
        ) : nube.estado === 'error' ? (
          <><Alerta tono="aviso">No pude revisar tu cuenta. Necesito señal para eso.</Alerta><Boton variante="secundario" onClick={nube.revisar}>Probar otra vez</Boton></>
        ) : <div className="brillo h-40 rounded-2xl" aria-busy="true" aria-label="Cargando" />}
      </div>
      <div className="grid gap-2 border-t border-line pt-4">
        <p className="font-bold">Tema</p>
        <ElegirTema />
        <p className="text-sm text-ink-2">Automático usa el de tu dispositivo.</p>
      </div>
      <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-0! sm:hidden" onClick={() => abrir('planes')}>Ver planes</Boton>
    </div>
  );
}
