'use client';
// Avisos por correo: se pide aquí, y solo quedan activos cuando la persona los confirma desde su correo.
import { useState } from 'react';
import { Mail } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import { Alerta, Boton, CampoCorreo, Casilla, useApp } from './ui';
import Acordeon from './Acordeon';

export default function Avisos({ nrus }) {
  const { perfil, nube, aviso } = useApp();
  const [correo, setCorreo] = useState('');
  const [estado, setEstado] = useState({}); // { enviando } | { listo } | { error }
  if (perfil.digito == null) return null;
  const enviar = async (e) => {
    e.preventDefault();
    if (estado.enviando) return;
    setEstado({ enviando: true });
    const r = await pedir('/api/avisos', { accion: 'pedir', correo, digito: perfil.digito, nrus });
    setEstado(r.ok ? { listo: true } : { error: r.error === 'datos' ? 'Revisa tu correo.' : r.texto });
  };
  // Con la cuenta abierta el correo ya está comprobado: basta un toque
  if (nube.cuenta) {
    const cambiar = async (si) => {
      if (estado.enviando) return;
      setEstado({ enviando: true });
      const r = await pedir('/api/avisos', { accion: 'mios', si, digito: perfil.digito, nrus });
      setEstado(r.ok ? {} : { error: r.texto });
      if (r.ok) { nube.setCuenta((c) => c && { ...c, avisos: si }); aviso(si ? 'Te avisaremos antes de cada fecha' : 'Ya no te escribiremos'); }
    };
    return (
      <Acordeon Icono={Mail} titulo="Avísame por correo" detalle={nube.cuenta.avisos ? 'Activado' : '3 días antes y 1 día antes'}>
        <Casilla plana checked={!!nube.cuenta.avisos} disabled={!!estado.enviando} onChange={cambiar}>Escríbeme a <span className="break-all">{nube.cuenta.correo}</span></Casilla>
        {estado.error && <p className="text-sm font-bold text-danger" role="alert">{estado.error}</p>}
      </Acordeon>
    );
  }
  return (
    <Acordeon Icono={Mail} titulo="Avísame por correo" detalle="3 días antes y 1 día antes">
      {estado.listo ? <Alerta tono="ok">Te escribimos a {correo.trim()}. Abre ese correo y toca «Activar mis avisos».</Alerta> : (
        <form onSubmit={enviar} noValidate className="grid gap-3">
          <CampoCorreo id="av-correo" value={correo} error={estado.error} onChange={(v) => { setCorreo(v); setEstado({}); }} />
          <Boton type="submit" disabled={!!estado.enviando || !correo.trim()}>{estado.enviando ? 'Enviando…' : 'Activar avisos'}</Boton>
          <p className="text-sm text-ink-2">Al confirmar, guardamos tu correo, el último dígito de tu RUC y si estás en el Nuevo RUS. Solo para estos avisos. Los apagas cuando quieras y se borran.</p>
        </form>
      )}
    </Acordeon>
  );
}
