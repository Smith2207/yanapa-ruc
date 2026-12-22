'use client';
/* El panel del sistema, para quien lo administra. Todo lo decide el servidor (app/api/admin):
 * si el correo no es el del administrador, esta pantalla no recibe nada. */
import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ChartNoAxesColumn, Globe, RefreshCw, Store, ThumbsUp, Trash2, Users } from 'lucide-react';
import { pedir } from '@/lib/pedir';
import { fechaCorta, mayuscula, nombrePeriodo, soles } from '@/lib/util';
import { Alerta, Boton, Lista, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { marca } from '@/lib/marca';

const VISTAS = [
  ['resumen', 'Resumen', ChartNoAxesColumn, 'Cuentas y correos'],
  ['todo', 'Los negocios', Store, 'Todo lo que se mueve'],
  ['cuentas', 'Cuentas', Users, 'Una por una'],
  ['dominios', 'Dominios', Globe, 'Quién pidió el suyo'],
  ['opiniones', 'Opiniones', ThumbsUp, 'Qué votaron']
];
const DOM = { pedido: ['En cola', 'text-ink-2'], dns_pendiente: ['Falta su DNS', 'text-warn'], verificado: ['Verificado', 'text-brand'], activo: ['Funcionando', 'text-ok'], fallo: ['No se pudo', 'text-danger'] };
const REG = { NRUS: 'Nuevo RUS', RER: 'RER', RMT: 'RMT', RG: 'Régimen General', RER_RMT: 'RER o RMT', 'sin decir': 'Sin decir' };
const TIPOS = { respuesta: 'Respuestas', regimen: 'Resultados de régimen' };

function Cifra({ titulo, valor, detalle }) {
  return (
    <div className="grid content-start gap-0.5">
      <span className="text-sm text-ink-2">{titulo}</span>
      <strong className="font-display text-2xl font-bold leading-none">{valor}</strong>
      {detalle && <span className="text-sm text-ink-2">{detalle}</span>}
    </div>
  );
}

function Resumen({ d }) {
  const c = d.cuentas, pico = Math.max(1, ...d.enviados.map((x) => x.n));
  return (
    <Lista className="grid items-start gap-4 xl:grid-cols-2">
      <Tarjeta titulo="Cuentas">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3">
          <Cifra titulo="En total" valor={c.total} detalle={c.semana + ' esta semana'} />
          <Cifra titulo="Con negocio" valor={c.conNegocio} />
          <Cifra titulo="Sesiones abiertas" valor={d.sesiones.abiertas} />
          <Cifra titulo="Con contraseña" valor={c.conClave} />
          <Cifra titulo="Con Google" valor={c.conGoogle} />
          <Cifra titulo="Quieren avisos" valor={c.avisan} />
        </div>
      </Tarjeta>
      <Tarjeta titulo="Avisos por correo">
        <div className="grid grid-cols-2 gap-5">
          <Cifra titulo="Inscritos" valor={d.avisos.total} detalle={d.avisos.nrus + ' en el Nuevo RUS'} />
          <Cifra titulo="Enviados hoy" valor={d.enviados[0] && String(d.enviados[0].dia).slice(0, 10) === new Date().toISOString().slice(0, 10) ? d.enviados[0].n : 0} />
        </div>
        {d.enviados.length > 0 ? (
          <ul className="grid gap-1.5">
            {d.enviados.map((x) => (
              <li key={x.dia} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2.5rem] items-center gap-2 text-sm">
                <span className="text-ink-2">{fechaCorta(String(x.dia).slice(0, 10)).replace(/ de \d{4}$/, '')}</span>
                <span className="block h-2 rounded-r-[4px] bg-brand" style={{ width: Math.max(4, x.n / pico * 100) + '%' }} aria-hidden="true" />
                <b className="text-right">{x.n}</b>
              </li>
            ))}
          </ul>
        ) : <p className="text-ink-2">Todavía no se envió ninguno.</p>}
      </Tarjeta>
      <Tarjeta titulo="¿Te sirvió?" className="xl:col-span-2">
        {d.opiniones.length ? (
          <ul className="grid gap-4 sm:grid-cols-2">
            {d.opiniones.map((o) => {
              const t = o.si + o.no;
              return (
                <li key={o.tipo} className="grid gap-1.5">
                  <span className="flex items-baseline justify-between gap-3"><span>{TIPOS[o.tipo] || o.tipo}</span><b>{Math.round(o.si / Math.max(1, t) * 100)} % sí</b></span>
                  <span className="flex h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true"><span className="bg-ok" style={{ width: o.si / Math.max(1, t) * 100 + '%' }} /><span className="bg-danger" style={{ width: o.no / Math.max(1, t) * 100 + '%' }} /></span>
                  <span className="text-sm text-ink-2">{o.si} sí · {o.no} no</span>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-ink-2">Nadie ha votado todavía.</p>}
      </Tarjeta>
    </Lista>
  );
}

function Negocio({ id, alVolver }) {
  const [d, setD] = useState(null);
  useEffect(() => { let vivo = true; pedir('/api/admin?ver=negocio&id=' + id, null).then((r) => vivo && setD(r)); return () => { vivo = false; }; }, [id]);
  if (!d) return <Tarjeta><p className="text-ink-2">Abriendo…</p></Tarjeta>;
  if (!d.ok) return <Tarjeta><Alerta tono="peligro">{d.texto}</Alerta></Tarjeta>;
  const n = d.negocio;
  return (
    <div className="grid gap-5">
      <button type="button" onClick={alVolver} className="inline-flex min-h-11 cursor-pointer items-center gap-1 justify-self-start font-bold text-brand"><ArrowLeft className="size-4" aria-hidden="true" />Volver a las cuentas</button>
      <Tarjeta titulo={d.nombre || d.correo}>
        <p className="text-ink-2">{d.correo}</p>
        {n ? (
          <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
            <Cifra titulo="Negocio" valor={n.empresa.nombre || '–'} detalle={n.empresa.ruc || (n.digito != null ? 'RUC …' + n.digito : '')} />
            <Cifra titulo="Régimen" valor={n.regimen || n.regPago || '–'} />
            <Cifra titulo="Productos" valor={n.productos} detalle={n.fijos + ' gastos fijos'} />
            <Cifra titulo="Comprobantes" valor={n.comprobantes} detalle={n.declarados + ' meses declarados'} />
          </div>
        ) : <p>Esta cuenta todavía no registró un negocio.</p>}
      </Tarjeta>
      {n && n.meses.length > 0 && (
        <Tarjeta titulo="Sus meses">
          <table className="w-full text-sm">
            <thead className="text-left text-ink-2"><tr><th scope="col" className="py-2">Mes</th><th scope="col" className="py-2 text-right">Anotaciones</th><th scope="col" className="py-2 text-right">Ventas</th><th scope="col" className="py-2 text-right">Compras</th></tr></thead>
            <tbody>
              {n.meses.slice().reverse().map((m) => (
                <tr key={m.mes} className="border-t border-line">
                  <td className="py-2">{mayuscula(nombrePeriodo(m.mes))}</td>
                  <td className="py-2 text-right">{m.anotaciones}</td>
                  <td className="py-2 text-right whitespace-nowrap">{soles(m.ventas)}</td>
                  <td className="py-2 text-right whitespace-nowrap">{soles(m.compras)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-sm text-ink-2">Son sus montos. Míralos solo cuando esa persona te pida ayuda.</p>
        </Tarjeta>
      )}
    </div>
  );
}

function Cuentas({ d, recargar, abrir }) {
  const { aviso } = useApp();
  const borrar = async (c) => {
    if (!window.confirm('¿Borrar la cuenta de ' + c.correo + '? Se va con su negocio y no se puede deshacer.')) return;
    const r = await pedir('/api/admin', { accion: 'borrar', id: c.id });
    aviso(r.ok ? 'Cuenta borrada' : r.texto);
    if (r.ok) recargar();
  };
  return (
    <Tarjeta titulo={d.cuentas.length + (d.cuentas.length === 1 ? ' cuenta' : ' cuentas')}>
      <ul className="grid divide-y divide-line">
        {d.cuentas.map((c) => (
          <li key={c.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <button type="button" onClick={() => abrir(c.id)} className="grid min-w-0 cursor-pointer text-left leading-tight">
              <strong className="truncate">{c.nombre || c.correo}</strong>
              <span className="truncate text-sm text-ink-2">{c.correo}</span>
              <span className="text-sm text-ink-2">
                {c.empresa ? c.empresa + ' · ' : c.negocio ? 'Con negocio · ' : 'Sin negocio · '}
                desde {fechaCorta(String(c.creada).slice(0, 10)).replace(/ de \d{4}$/, '')}
                {c.google ? ' · Google' : ''}{c.avisar ? ' · avisos' : ''}
              </span>
            </button>
            <Boton variante="suave" chico ancho={false} className="justify-self-start text-danger sm:justify-self-end" onClick={() => borrar(c)}><Trash2 className="size-4" aria-hidden="true" />Borrar</Boton>
          </li>
        ))}
      </ul>
      {!d.cuentas.length && <p className="text-ink-2">Todavía no hay cuentas.</p>}
    </Tarjeta>
  );
}

/* Todo el sistema de una mirada: lo que mueven juntos todos los negocios y quién movió algo último. */
function Todo({ d, abrir }) {
  const t = d.totales;
  return (
    <Lista className="grid items-start gap-4">
      <Tarjeta titulo="Todo el sistema">
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
          <Cifra titulo="Negocios" valor={t.negocios} detalle={t.productos + ' productos'} />
          <Cifra titulo="Ventas anotadas" valor={soles(t.ventas)} detalle={t.anotaciones + ' anotaciones'} />
          <Cifra titulo="Compras anotadas" valor={soles(t.compras)} />
          <Cifra titulo="Comprobantes" valor={t.comprobantes} detalle={t.declarados + ' meses declarados'} />
        </div>
        <div className="flex flex-wrap gap-2 border-t border-line pt-4">
          {d.regimen.map((x) => <span key={x.reg} className="rounded-full bg-surface-2 px-3 py-1 text-sm font-bold">{x.n} en {REG[x.reg] || x.reg}</span>)}
        </div>
      </Tarjeta>
      <Tarjeta titulo="Quién movió algo último">
        {d.movimiento.length ? (
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="text-left text-ink-2"><tr><th scope="col" className="px-2 py-2">Negocio</th><th scope="col" className="px-2 py-2 max-sm:hidden">Régimen</th><th scope="col" className="px-2 py-2 text-right">Ventas</th><th scope="col" className="px-2 py-2 text-right max-sm:hidden">Compras</th><th scope="col" className="px-2 py-2 text-right">Último</th></tr></thead>
              <tbody>
                {d.movimiento.map((m) => (
                  <tr key={m.id} className="border-t border-line">
                    <td className="px-2 py-2"><button type="button" onClick={() => abrir(m.id)} className="cursor-pointer text-left font-bold text-brand underline underline-offset-4">{m.negocio}</button><span className="block text-ink-2">{m.anotaciones} anotaciones</span></td>
                    <td className="px-2 py-2 max-sm:hidden">{REG[m.reg] || m.reg}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">{soles(m.ventas)}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap max-sm:hidden">{soles(m.compras)}</td>
                    <td className="px-2 py-2 text-right whitespace-nowrap">{m.ultimo ? fechaCorta(m.ultimo).replace(/ de \d{4}$/, '') : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-ink-2">Todavía nadie anotó nada.</p>}
        <p className="text-sm text-ink-2">Son sumas de lo que cada quien anotó. Entra a un negocio solo cuando te pidan ayuda.</p>
      </Tarjeta>
    </Lista>
  );
}

/* La cola de dominios: conectar, volver a preguntar si ya apunta, o decir que no se va a conectar */
function Dominios({ d, recargar }) {
  const { aviso } = useApp();
  const [ocupado, setOcupado] = useState(0);
  const hacer = async (x, que) => {
    if (que === 'rechazar' && !window.confirm('¿Decirle que ' + x.dominio + ' no se va a conectar?')) return;
    setOcupado(x.id);
    const r = await pedir('/api/admin', { accion: 'dominio', id: x.id, hacer: que });
    setOcupado(0);
    aviso(r.ok ? 'Listo: ' + (DOM[r.estado] ? DOM[r.estado][0] : r.estado) : r.texto);
    if (r.ok) recargar();
  };
  return (
    <Lista className="grid items-start gap-4">
      {!d.proveedor && <Tarjeta><Alerta>Faltan las claves del proveedor (VERCEL_TOKEN y VERCEL_PROJECT_ID). Puedes ver la cola, pero no conectar nada todavía.</Alerta></Tarjeta>}
      <Tarjeta titulo={d.dominios.length ? d.dominios.length + (d.dominios.length === 1 ? ' pedido' : ' pedidos') : 'Dominios propios'}>
        {d.dominios.length ? (
          <ul className="grid divide-y divide-line">
            {d.dominios.map((x) => (
              <li key={x.id} className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                <span className="grid min-w-0 leading-tight">
                  <strong className="break-all">{x.dominio}</strong>
                  <span className="truncate text-sm text-ink-2">{x.negocio || x.correo} · pedido el {fechaCorta(String(x.pedida).slice(0, 10)).replace(/ de \d{4}$/, '')}</span>
                  <span className={cx('text-sm font-bold', DOM[x.estado][1])}>{DOM[x.estado][0]}{x.detalle ? ' · ' + x.detalle : ''}</span>
                </span>
                <span className="flex flex-wrap gap-2">
                  {x.estado !== 'activo' && <Boton variante="suave" chico ancho={false} disabled={ocupado === x.id} onClick={() => hacer(x, 'conectar')}>{x.estado === 'pedido' ? 'Conectar' : 'Volver a revisar'}</Boton>}
                  {x.estado !== 'fallo' && <Boton variante="fantasma" chico ancho={false} disabled={ocupado === x.id} onClick={() => hacer(x, 'rechazar')}>No conectar</Boton>}
                </span>
              </li>
            ))}
          </ul>
        ) : <p className="text-ink-2">Nadie ha pedido su dominio todavía.</p>}
      </Tarjeta>
    </Lista>
  );
}

function Opiniones({ d }) {
  return (
    <Tarjeta titulo="Qué votaron, una por una">
      {d.opiniones.length ? (
        <ul className="grid divide-y divide-line">
          {d.opiniones.map((o) => (
            <li key={o.tipo + o.clave} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2.5">
              <span className="min-w-0 leading-tight"><strong className="block truncate">{o.clave}</strong><span className="text-sm text-ink-2">{TIPOS[o.tipo] || o.tipo}</span></span>
              <span className="whitespace-nowrap"><b className="text-ok">{o.si} sí</b> · <b className={o.no ? 'text-danger' : 'text-ink-2'}>{o.no} no</b></span>
            </li>
          ))}
        </ul>
      ) : <p className="text-ink-2">Nadie ha votado todavía.</p>}
    </Tarjeta>
  );
}

export default function Admin() {
  const { ir } = useApp();
  const [ver, setVer] = useState('resumen');
  const [negocio, setNegocio] = useState(null); // la ficha de un negocio, se abre desde cualquier lista
  const [d, setD] = useState(null);
  // Cada respuesta recuerda de qué pestaña es: así nunca se pinta una lista con los datos de otra
  const cargar = useCallback(() => {
    setD(null);
    setNegocio(null);
    pedir('/api/admin?ver=' + ver, null).then((r) => setD({ ...r, ver }));
  }, [ver]);
  useEffect(cargar, [cargar]);
  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Panel del sistema" texto={`Cómo va ${marca.nombre} y quién la usa.`} volver={() => ir('contador')}>
        <Boton variante="suave" chico ancho={false} className="min-h-11" onClick={cargar}><RefreshCw className={cx('size-4', !d && 'animate-spin')} aria-hidden="true" />Actualizar</Boton>
      </Encabezado>

      {/* Las opciones al costado y lo elegido a la derecha; en el celular, una fila arriba */}
      <div className="grid items-start gap-6 md:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] md:gap-8">
        <nav aria-label="Qué ver" className="sin-barra -mx-1 flex gap-2 overflow-x-auto px-1 md:grid md:gap-1 md:overflow-visible">
          {VISTAS.map(([v, t, I, d2]) => (
            <button key={v} type="button" onClick={() => setVer(v)} aria-current={ver === v ? 'page' : undefined}
              className={cx('flex min-h-11 shrink-0 cursor-pointer items-center gap-3 rounded-2xl px-3 text-left font-semibold transition-colors md:min-h-14', ver === v ? 'bg-brand-soft text-brand' : 'text-ink-2 hover:bg-surface hover:text-ink')}>
              <I className="size-5 shrink-0" strokeWidth={ver === v ? 2.1 : 1.75} aria-hidden="true" />
              <span className="grid leading-tight"><span>{t}</span><span className="text-sm font-normal text-ink-2 max-md:hidden">{d2}</span></span>
            </button>
          ))}
        </nav>
        <div className="grid min-w-0 gap-5">
          {!d || d.ver !== ver ? <Tarjeta><p className="text-ink-2">Cargando…</p></Tarjeta>
            : !d.ok ? <Tarjeta><Alerta tono="peligro">{d.error === 'nada' ? 'Este panel no es para esta cuenta.' : d.texto}</Alerta></Tarjeta>
              : negocio ? <Negocio id={negocio} alVolver={() => setNegocio(null)} />
                : ver === 'resumen' ? <Resumen d={d} />
                  : ver === 'todo' ? <Todo d={d} abrir={setNegocio} />
                    : ver === 'cuentas' ? <Cuentas d={d} recargar={cargar} abrir={setNegocio} />
                      : ver === 'dominios' ? <Dominios d={d} recargar={cargar} />
                        : <Opiniones d={d} />}
        </div>
      </div>
    </div>
  );
}
