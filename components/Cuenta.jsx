'use client';
/* Tu cuenta: todo lo que se cambia rara vez, en una sola pantalla. Tú, tu negocio, los avisos y tus datos.
 * Cómo se guarda en internet está en lib/nube.js */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Check, CloudOff, Gauge, LoaderCircle, LogOut } from 'lucide-react';
import { motor } from '@/lib/datos';
import Copia from '@/lib/copia';
import Ventas from '@/lib/ventas';
import { cuadrada } from '@/lib/imagen';
import { useNegocio } from '@/lib/negocio';
import { pedir } from '@/lib/pedir';
import { descargar, hoyISO, miles, nombreMes } from '@/lib/util';
import { Alerta, Boton, Campo, Digitos, Enlace, Lista, Selector, Tarjeta, cx, resorte, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { REGIMENES, RUBROS } from './Empezar';
import Avisos from './Avisos';

const ESTADOS = { listo: ['Todo guardado', Check, 'bg-ok-soft text-ok'], guardando: ['Guardando…', LoaderCircle, 'bg-surface-2 text-ink-2'], error: ['Sin guardar. Se intenta al volver la señal', CloudOff, 'bg-warn-soft text-warn'] };
export function Guardado({ estado }) {
  const [texto, Icono, color] = ESTADOS[estado];
  return <span role="status" className={cx('inline-flex items-center gap-2 justify-self-start rounded-full px-3 py-1 text-sm font-bold', color)}><Icono className={cx('size-4', estado === 'guardando' && 'animate-spin')} strokeWidth={2.5} aria-hidden="true" />{texto}</span>;
}

// La foto o, si no hay, la primera letra
export function Retrato({ cuenta, className }) {
  return <span className={cx('grid shrink-0 place-items-center overflow-hidden rounded-full bg-brand font-bold uppercase text-brand-ink', className)} aria-hidden="true">{cuenta.foto ? <img src={cuenta.foto} alt="" className="size-full object-cover" /> : (cuenta.nombre || cuenta.correo)[0]}</span>;
}

export function Interruptor({ id, checked, onChange, children }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-2xl bg-surface-2 p-4">
      <span className="relative mt-0.5 inline-flex rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className={cx('h-8 w-14 rounded-full transition-colors', checked ? 'bg-ok-solid' : 'bg-line')} />
        <motion.span className="absolute top-1 size-6 rounded-full bg-white shadow" initial={false} animate={{ left: checked ? 28 : 4 }} transition={resorte} />
      </span>
      <span>{children}</span>
    </label>
  );
}

// Abre una copia de seguridad guardada antes. El archivo se lee en el dispositivo y se revisa antes de usarlo
function AbrirCopia({ children, ...p }) {
  const { perfil, aviso } = useApp();
  const entrada = useRef(null);
  const leer = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = f.size > Copia.MAX_TEXTO ? Copia.abrir('') : Copia.abrir(await f.text());
    if (!r.ok) { window.alert(r.error); return; }
    if (perfil.activo && !window.confirm('La copia reemplaza los datos de tu negocio. ¿Continuar?')) return;
    aviso(perfil.restaurar(r.datos) ? 'Copia abierta' : 'A esa copia le faltan datos');
  };
  return (
    <>
      <input ref={entrada} type="file" accept=".json,application/json" onChange={leer} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <Boton {...p} onClick={() => entrada.current?.click()}>{children}</Boton>
    </>
  );
}

// Tú: nombre, celular y foto
function Tu() {
  const { nube, aviso } = useApp();
  const c = nube.cuenta, archivo = useRef(null);
  const [f, setF] = useState({ nombre: c.nombre, celular: c.celular });
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const guardar = async (cambio) => {
    const x = { ...f, foto: c.foto, ...cambio };
    if (!x.nombre.trim()) { setError('Escribe tu nombre.'); return; }
    if (x.celular.trim() && !/^(\+?51)?9\d{8}$/.test(x.celular.replace(/[\s-]/g, ''))) { setError('El celular son 9 números y empieza con 9.'); return; }
    setOcupado(true); setError('');
    const r = await pedir('/api/cuenta', x, 'PUT');
    setOcupado(false);
    if (!r.ok) { setError(r.texto); return; }
    setF({ nombre: r.nombre, celular: r.celular });
    nube.setCuenta((v) => v && { ...v, nombre: r.nombre, celular: r.celular, foto: r.foto });
    aviso('Guardado');
  };
  const elegir = async (e) => {
    const x = e.target.files?.[0];
    e.target.value = '';
    if (!x) return;
    const foto = await cuadrada(x);
    if (foto) guardar({ foto }); else setError('No pude leer esa imagen. Prueba con un PNG o JPG.');
  };
  const cambio = f.nombre !== c.nombre || f.celular !== c.celular;
  return (
    <Tarjeta titulo="Tus datos">
      <div className="flex items-center gap-4">
        <Retrato cuenta={c} className="size-16 text-2xl" />
        <div className="min-w-0"><p className="break-all font-semibold">{c.correo}</p><p className="text-sm text-ink-2">{c.google ? (c.conClave ? 'Entras con Google o con tu contraseña.' : 'Entras con Google.') : 'Entras con tu contraseña.'}</p></div>
      </div>
      <input ref={archivo} type="file" accept="image/*" onChange={elegir} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <div className="flex flex-wrap gap-2">
        <Boton variante="suave" chico ancho={false} disabled={ocupado} onClick={() => archivo.current?.click()}>{c.foto ? 'Cambiar foto' : 'Poner una foto'}</Boton>
        {c.foto && <Boton variante="fantasma" chico ancho={false} disabled={ocupado} onClick={() => guardar({ foto: null })}>Quitarla</Boton>}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); guardar(); }} noValidate className="grid gap-4">
        <Campo id="tu-nombre" etiqueta="Nombre" autoComplete="name" maxLength={60} value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} />
        <Campo id="tu-celular" etiqueta="Celular" type="tel" inputMode="tel" autoComplete="tel-national" maxLength={15} value={f.celular} onChange={(e) => setF({ ...f, celular: e.target.value })} />
        {error && <p className="font-bold text-danger" role="alert">{error}</p>}
        <Boton type="submit" disabled={!cambio || ocupado}>Guardar</Boton>
      </form>
    </Tarjeta>
  );
}

// Lo que sale en sus boletas y facturas, y lo que decide cuánto y cuándo paga
export function DatosNegocio({ alGuardar }) {
  const { perfil, aviso, ir, setWizard } = useApp();
  const { negocio } = useNegocio();
  const [e, setE] = useState(perfil.empresa);
  const [digito, setDigito] = useState(perfil.digito);
  const [reg, setReg] = useState(negocio.reg);
  const [reducido, setReducido] = useState(perfil.reducido);
  const [error, setError] = useState('');
  const poner = (c) => { setE((v) => ({ ...v, ...c })); setError(''); };
  const tasa = motor.tasaIgv(true, hoyISO());
  const guardar = (ev) => {
    ev.preventDefault();
    if (!e.nombre.trim()) { setError('Escribe el nombre de tu negocio.'); return; }
    if (e.ruc && !Ventas.rucValido(e.ruc)) { setError('Ese RUC no es correcto. Revisa los 11 números.'); return; }
    if (reg === 'NRUS' && /^20/.test(e.ruc)) { setError('Una empresa (RUC 20) no puede estar en el Nuevo RUS.'); return; }
    perfil.activar({ empresa: { ...e, nombre: e.nombre.trim(), direccion: e.direccion.trim(), ciudad: e.ciudad.trim() }, digito: e.ruc ? Number(e.ruc[10]) : digito, reducido: reg !== 'NRUS' && reducido, ...(reg === negocio.reg ? {} : { regimen: reg, regPago: reg === 'RMT' ? 'RMT' : 'RER' }) });
    aviso('Guardado');
    alGuardar?.();
  };
  return (
    <form onSubmit={guardar} noValidate className="grid gap-4">
      <Campo id="ne-nombre" etiqueta="Nombre del negocio" maxLength={80} value={e.nombre} onChange={(x) => poner({ nombre: x.target.value })} />
      <Campo id="ne-ruc" etiqueta="RUC" inputMode="numeric" maxLength={11} value={e.ruc} onChange={(x) => poner({ ruc: x.target.value.replace(/\D/g, '') })} ayuda={e.ruc ? null : 'Con él puedes hacer boletas y facturas.'} />
      {!e.ruc && <div className="grid gap-1.5"><p className="font-bold">O solo en qué número termina</p><Digitos valor={digito} onElegir={setDigito} /></div>}
      <div className="grid gap-4 sm:grid-cols-2">
        <Selector id="ne-rubro" etiqueta="¿A qué se dedica?" value={e.rubro} onChange={(rubro) => poner({ rubro })} opciones={[['', 'Elige']].concat(RUBROS)} />
        <Selector id="ne-reg" etiqueta="Régimen" value={reg} onChange={(v) => { setReg(v); setError(''); }} opciones={REGIMENES.map(([id, t]) => [id, t])} />
        <Campo id="ne-ciudad" etiqueta="Ciudad" maxLength={40} value={e.ciudad} onChange={(x) => poner({ ciudad: x.target.value })} />
        <Campo id="ne-dir" etiqueta="Dirección" maxLength={100} value={e.direccion} onChange={(x) => poner({ direccion: x.target.value })} />
      </div>
      {reg !== 'NRUS' && tasa !== motor.constantes.igv && (
        <Interruptor id="ne-reducido" checked={reducido} onChange={setReducido}>
          <strong className="block">Es un restaurante, hotel u hospedaje</strong>
          <span className="text-sm text-ink-2">Si es micro o pequeña empresa, este año su IGV es {miles(tasa)}&nbsp;% y no {motor.constantes.igv}&nbsp;%.</span>
        </Interruptor>
      )}
      {error && <p className="font-bold text-danger" role="alert">{error}</p>}
      <Boton type="submit">Guardar</Boton>
      <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-0!" onClick={() => { setWizard({ hechos: {}, orden: [], dir: 1 }); ir('regimen'); }}>¿No estás seguro de tu régimen? Averígualo</Boton>
    </form>
  );
}

// «3 meses anotados, el último noviembre»: ayuda a reconocer cuál es cuál
function resumen(x) {
  const meses = [...new Set(Object.keys(x.cuentas || {}).concat(Object.keys(x.totales || {})))].sort();
  return !meses.length ? 'Sin meses anotados' : (meses.length === 1 ? '1 mes anotado, ' : meses.length + ' meses anotados, el último ') + nombreMes(meses[meses.length - 1]);
}

// Hay un registro en la cuenta y otro distinto aquí: la persona dice con cuál sigue
export function Elegir() {
  const { nube, perfil, cerrar, aviso } = useApp();
  const [cual, setCual] = useState('');
  if (!nube.otro) return null;
  const opciones = [['cuenta', 'El de mi cuenta', nube.otro.datos], ['aqui', 'El de este dispositivo', perfil]];
  return (
    <div className="grid gap-4">
      <p>Uno está en tu cuenta y otro en este dispositivo. Elige con cuál sigues: el otro se borra.</p>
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

export default function MiCuenta() {
  const { nube, perfil, ir, aviso } = useApp();
  const [admin, setAdmin] = useState(false); // lo decide el servidor: si no es tu cuenta, ni se entera de que existe
  useEffect(() => {
    if (!nube.cuenta) { setAdmin(false); return undefined; }
    let vivo = true;
    pedir('/api/admin?ver=resumen', null).then((r) => vivo && setAdmin(!!r.ok));
    return () => { vivo = false; };
  }, [nube.cuenta]);
  const x = useNegocio();
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const c = nube.cuenta, real = perfil.activo && !perfil.demo;
  const salir = async (accion) => {
    const guardado = nube.estado === 'listo' && !nube.otro;
    if (accion === 'borrar' && !window.confirm('¿Borrar tu cuenta, todo lo guardado en ella y tus avisos por correo? No se puede deshacer.')) return;
    if (accion === 'salir' && !guardado && !window.confirm('Tus últimos cambios no están en tu cuenta. Se quedan en este dispositivo. ¿Cerrar sesión igual?')) return;
    setOcupado(true); setError('');
    const r = await nube.salir(accion, accion === 'salir' && guardado);
    setOcupado(false);
    if (r.ok) { aviso(accion === 'borrar' ? 'Cuenta borrada' : 'Cerraste tu sesión'); ir('inicio'); } else setError(r.texto);
  };
  const borrarNegocio = () => { if (window.confirm('¿Borrar tu negocio y todos sus montos de este dispositivo' + (c ? ' y de tu cuenta' : '') + '? No se puede deshacer.')) { perfil.desactivar(); aviso('Negocio borrado'); ir('inicio'); } };
  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Tu cuenta">
        {c && <div className="flex flex-wrap items-center gap-3"><Guardado estado={nube.estado} /><Boton variante="suave" chico ancho={false} className="min-h-11" disabled={ocupado || (nube.estado === 'guardando' && !nube.otro)} onClick={() => salir('salir')}><LogOut className="size-4" aria-hidden="true" />Cerrar sesión</Boton></div>}
      </Encabezado>
      {error && <Alerta tono="peligro">{error}</Alerta>}
      <Lista className="grid items-start gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          {c ? <Tu key={c.correo} /> : (
            <Tarjeta titulo="Todavía no tienes cuenta">
              <p className="text-ink-2">Con una cuenta no pierdes tus datos si cambias de celular.</p>
              <Boton onClick={() => ir('crear')}>Crear mi cuenta</Boton>
              <Boton variante="secundario" onClick={() => ir('entrar')}>Ya tengo una</Boton>
            </Tarjeta>
          )}
          {x && <Avisos nrus={x.negocio.reg === 'NRUS'} />}
          {admin && <Enlace Icono={Gauge} titulo="Panel del sistema" detalle="Cuentas, avisos y opiniones" onClick={() => ir('admin')} />}
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tarjeta titulo="Tu negocio">
            {x ? <DatosNegocio key={perfil.empresa.ruc + perfil.resultado.nombre + perfil.digito} /> : <><p className="text-ink-2">Todavía no lo registras.</p><Boton onClick={() => ir('empezar')}>Registrar mi negocio</Boton></>}
          </Tarjeta>
          {!perfil.demo && (
            <Tarjeta titulo="Tus datos guardados">
              {real && (
                <Interruptor id="aj-recordar" checked={perfil.recordar} onChange={(v) => { perfil.setRecordar(v); aviso(v ? 'Se guarda en este dispositivo' : 'Ya no se guarda en este dispositivo'); }}>
                  <strong className="block">Recordar en este dispositivo</strong>
                  <span className="text-sm text-ink-2">Tu negocio, tus clientes, productos, ventas, compras e impuestos. Nunca tus preguntas.{c ? ' Así los ves también sin señal.' : ''}</span>
                </Interruptor>
              )}
              <div className="flex flex-wrap gap-2">
                {real && <Boton variante="suave" chico ancho={false} className="min-h-11" onClick={() => { descargar('yanapa-copia-' + hoyISO() + '.json', Copia.crear(perfil, hoyISO()), 'application/json'); aviso('Copia descargada'); }}>Descargar una copia</Boton>}
                <AbrirCopia variante="suave" chico ancho={false} className="min-h-11">Abrir una copia</AbrirCopia>
              </div>
              {(real || c) && (
                <div className="flex flex-wrap gap-x-5 border-t border-line pt-3">
                  {real && <Boton variante="fantasma" chico ancho={false} className="px-0!" onClick={borrarNegocio}>Borrar mi negocio</Boton>}
                  {c && <Boton variante="fantasma" chico ancho={false} className="px-0!" disabled={ocupado} onClick={() => salir('borrar')}>Borrar mi cuenta</Boton>}
                </div>
              )}
            </Tarjeta>
          )}
        </div>
      </Lista>
    </div>
  );
}
