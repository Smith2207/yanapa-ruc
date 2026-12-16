'use client';
/* Cuenta del asesor: se entra con un código que llega al correo. Guarda la cartera sola, un momento después de cada cambio.
 * Sin cuenta, el modo asesor funciona igual y no guarda nada. */
import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudCheck, KeyRound } from 'lucide-react';
import { useMemoria } from '@/lib/memoria';
import { pedir } from '@/lib/pedir';
import { Alerta, Boton, Campo, CampoCorreo, Casilla, useApp } from './ui';
import Acordeon from './Acordeon';

const ultimo = { current: null }; // lo último que tiene el servidor: sigue aquí al cambiar de pantalla

// alEntrar(cuenta) junta lo guardado con lo que ya se escribió
export function useCuenta({ negocios, logo, alEntrar }) {
  const [cuenta, setCuenta] = useMemoria('cuenta', undefined); // undefined: aún no se sabe · null: sin cuenta
  const [estado, setEstado] = useState('listo'); // listo | guardando | error
  const espera = useRef(null), enviar = useRef(null);

  const abrir = useCallback((c) => {
    if (c) { ultimo.current = JSON.stringify([c.negocios, c.avisar, c.logo]); alEntrar(c); }
    setCuenta(c && { correo: c.correo, avisar: c.avisar });
  }, [alEntrar, setCuenta]);

  useEffect(() => {
    if (cuenta !== undefined) return;
    pedir('/api/cuenta').then((r) => { if (r.ok) abrir(r.cuenta); else setCuenta(null); });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!cuenta) { enviar.current = null; return undefined; }
    const limpios = negocios.map(({ id, ...n }) => n);
    const ahora = JSON.stringify([limpios, cuenta.avisar, logo]);
    if (ultimo.current === ahora) return undefined;
    setEstado('guardando');
    enviar.current = async () => {
      enviar.current = null;
      const r = await pedir('/api/cartera', { negocios: limpios, avisar: cuenta.avisar, logo }, 'PUT');
      if (r.ok) ultimo.current = ahora;
      else if (r.error === 'sesion') setCuenta(null);
      if (!enviar.current) setEstado(r.ok ? 'listo' : 'error');
    };
    espera.current = setTimeout(() => enviar.current?.(), 1200);
    return () => clearTimeout(espera.current);
  }, [cuenta, negocios, logo, setCuenta]);
  useEffect(() => () => { enviar.current?.(); }, []); // al salir de la pantalla no se espera

  return { cuenta, setCuenta, abrir, estado };
}

export function Cuenta({ cuenta, setCuenta, abrir, estado, alBorrar }) {
  const { aviso } = useApp();
  const [correo, setCorreo] = useState('');
  const [codigo, setCodigo] = useState('');
  const [paso, setPaso] = useState('correo');
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  if (cuenta === undefined) return null;

  const hacer = async (cuerpo) => {
    setEnviando(true); setError('');
    const r = await pedir('/api/cuenta', cuerpo);
    setEnviando(false);
    if (!r.ok) setError(r.error === 'datos' ? 'Revisa tu correo.' : r.texto);
    return r;
  };
  if (cuenta) {
    const salir = async (accion) => { if ((await hacer({ accion })).ok) { setCuenta(null); setPaso('correo'); setCodigo(''); alBorrar(); aviso(accion === 'borrar' ? 'Cuenta y cartera borradas' : 'Cerraste tu cuenta'); } };
    return (
      <Acordeon Icono={CloudCheck} titulo={estado === 'guardando' ? 'Guardando…' : estado === 'error' ? 'No se pudo guardar' : 'Cartera guardada'} detalle={cuenta.correo}>
        {estado === 'error' && <Alerta tono="peligro">Sigue en esta página. Se guarda con el próximo cambio que hagas con señal.</Alerta>}
        <Casilla plana checked={cuenta.avisar} onChange={(avisar) => setCuenta({ ...cuenta, avisar })}>Avísame por correo cuando un cliente está por vencer</Casilla>
        {error && <p className="text-sm font-bold text-danger" role="alert">{error}</p>}
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="suave" chico className="min-h-12" disabled={enviando || estado === 'guardando'} onClick={() => salir('salir')}>Cerrar sesión</Boton>
          <Boton variante="suave" chico className="min-h-12" disabled={enviando} onClick={() => { if (window.confirm('¿Borrar tu cuenta y toda tu cartera guardada? No se puede deshacer.')) salir('borrar'); }}>Borrar mi cuenta</Boton>
        </div>
      </Acordeon>
    );
  }
  const alEnviar = async (e) => {
    e.preventDefault();
    if (enviando) return;
    if (paso === 'correo') { if ((await hacer({ accion: 'codigo', correo })).ok) setPaso('codigo'); return; }
    const r = await hacer({ accion: 'entrar', correo, codigo: codigo.replace(/\s/g, '') });
    if (r.ok) { abrir(r.cuenta); aviso('Entraste. Tu cartera se guarda sola'); }
  };
  return (
    <Acordeon Icono={KeyRound} titulo="Guardar mi cartera" detalle="Con tu correo, sin contraseña">
      <form onSubmit={alEnviar} noValidate className="grid gap-3">
        {paso === 'correo' ? <CampoCorreo id="cu-correo" value={correo} error={error} onChange={(v) => { setCorreo(v); setError(''); }} />
          : <Campo id="cu-codigo" etiqueta={'Código que enviamos a ' + correo.trim()} inputMode="numeric" autoComplete="one-time-code" maxLength={7} placeholder="000000" value={codigo} error={error} onChange={(e) => { setCodigo(e.target.value); setError(''); }} />}
        <Boton type="submit" disabled={enviando || !(paso === 'correo' ? correo : codigo).trim()}>{enviando ? 'Un momento…' : paso === 'correo' ? 'Enviarme un código' : 'Entrar'}</Boton>
        {paso === 'codigo' && <Boton variante="fantasma" chico ancho={false} onClick={() => { setPaso('correo'); setCodigo(''); setError(''); }}>Usar otro correo</Boton>}
      </form>
      <p className="text-sm text-ink-2">Al entrar, guardamos en internet tu correo y lo que escribas aquí. Solo para tu cartera, y lo borras cuando quieras.</p>
    </Acordeon>
  );
}
