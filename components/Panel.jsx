'use client';
// El inicio del negocio: qué pagar y hasta cuándo, cómo va el mes y qué conviene revisar.
import { useState } from 'react';
import { CircleAlert, CircleCheck, Gauge, Info, Plus, Store, TriangleAlert, Users } from 'lucide-react';
import { motor } from '@/lib/datos';
import { MESES_CORTOS, claveMes, mayuscula, nombreMes, nombrePeriodo, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import Aprende from '@/lib/aprende';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Enlace, Lista, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';

const ICONO = { peligro: [TriangleAlert, 'text-danger'], aviso: [CircleAlert, 'text-warn'], info: [Info, 'text-brand'], ok: [CircleCheck, 'text-ok'] };

export default function Panel() {
  const { perfil, ir } = useApp();
  const x = useNegocio();
  const { negocio, hoy, frase, mesToca, atrasos } = x;
  const [, setRegistro] = useMemoria('contador:registra', null);
  const [, setFiltro] = useMemoria('contador:filtro', 'todo');
  const [, setDeclara] = useMemoria('contador:declara', null);
  const este = claveMes(hoy);
  const [elegido, setElegido] = useState(null);
  const serie = Contable.serie(motor, negocio, este, 6);
  // Se abre en el último mes con datos: el que está en curso, si ya se anotó algo
  const mes = elegido || (serie.slice().reverse().find((s) => s.dato) || { clave: este }).clave;
  const d = Contable.mes(motor, negocio, mes);
  const e = Contable.estado(motor, negocio, mesToca, { hoy, estados: perfil.estados, atrasos });
  const avisos = Contable.revisar(motor, negocio, { hoy, estados: perfil.estados, atrasos, digito: perfil.digito });

  // Con los meses seguidos ya cerrados calcula cómo terminaría este
  const cerrados = [];
  for (const s of Contable.serie(motor, negocio, Contable.moverMes(este, -1), 12).reverse()) { if (!s.dato || !(s.dato.ventas > 0)) break; cerrados.unshift(s.dato.ventas); }
  const p = mes === este ? Aprende.pronostico(cerrados) : null;

  const declarar = () => { setDeclara(mesToca); ir('declarar'); };
  const anotar = (k) => { setRegistro(k); setFiltro('todo'); ir('registro'); };
  const abrirAviso = (a) => {
    const [vista, filtro] = a.ir.split(':');
    if (vista === 'registro') { setRegistro(null); setFiltro(filtro || (a.id === 'factura' ? 'compra' : 'todo')); if (a.id === 'factura' && !(perfil.cuentas[este] || []).some((y) => y.tipo === 'compra' && y.comprobante !== 'factura')) setRegistro(Contable.moverMes(este, -1)); }
    ir(vista);
  };

  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Tu negocio" texto={x.nombre + (perfil.digito != null ? ' · RUC terminado en ' + perfil.digito : '')}>
        <Boton ancho={false} onClick={() => anotar(null)}><Plus className="size-5" aria-hidden="true" />Anotar</Boton>
      </Encabezado>
      <Lista className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tarjeta className={cx(frase.tono === 'peligro' && 'border-danger/50')}>
            <div className="grid gap-1">
              <h2 className={cx('text-xl font-bold leading-tight', frase.tono === 'peligro' && 'text-danger')}>{frase.titulo}</h2>
              <p className="text-ink-2">{frase.texto}</p>
            </div>
            {perfil.digito == null ? <Boton onClick={() => ir('ajustes')}>Elegir el número</Boton> : (
              <div className="flex flex-wrap items-end justify-between gap-4">
                <p className="grid leading-tight">
                  <span className="text-sm text-ink-2">{e.tipo === 'pagada' ? 'Pagaste' : 'Pagas a SUNAT'}</span>
                  {e.total != null || perfil.estados[mesToca]?.total != null
                    ? <strong className="font-display text-5xl font-extrabold whitespace-nowrap">{soles(e.tipo === 'pagada' ? perfil.estados[mesToca].total ?? e.total : e.total)}</strong>
                    : <strong className="text-xl">{e.excedido ? 'Pasaste el límite' : e.tipo === 'pagada' ? 'Presentado' : 'Faltan tus ventas'}</strong>}
                </p>
                <Boton ancho={false} variante={e.tipo === 'pagada' ? 'secundario' : 'primario'} className="max-sm:w-full" onClick={declarar}>
                  {e.tipo === 'pagada' ? 'Ver declaración' : e.total != null ? 'Revisar y presentar' : 'Escribir mis ventas de ' + nombreMes(mesToca)}
                </Boton>
              </div>
            )}
          </Tarjeta>

          <Tarjeta titulo={'Cómo va ' + (mes === este ? nombreMes(mes) : nombrePeriodo(mes))} extra={<Boton variante="suave" chico ancho={false} onClick={() => anotar(mes)}>Ver detalle</Boton>}>
            <dl className="grid grid-cols-3 gap-3">
              {[['Ventas', d?.ventas], ['Compras', d?.compras], ['Te queda', d && (d.ventas || d.compras) ? d.queda : null]].map(([t, v]) => (
                <div key={t} className="min-w-0"><dt className="text-sm text-ink-2">{t}</dt><dd className={cx('text-[clamp(1rem,4.6vw,1.6rem)] font-bold leading-tight', t === 'Te queda' && v < 0 && 'text-danger')}>{v == null ? '–' : (v < 0 ? '−' : '') + soles(Math.abs(v))}</dd></div>
              ))}
            </dl>
            <Barras serie={serie} mes={mes} onElegir={setElegido} />
            {p && p.valor > (d?.ventas || 0) && <p className="rounded-2xl bg-surface-2 px-4 py-3">Por tus {p.meses} meses anteriores, {nombreMes(este)} cerraría con ventas de cerca de <strong className="whitespace-nowrap">{soles(Math.round(p.valor / 100) * 100)}</strong>. <span className="text-sm text-ink-2">En esos meses este cálculo falló {Math.round(p.error * 100)} % en promedio.</span></p>}
            <p className="text-sm text-ink-2">«Te queda» es lo que sobra después de tus compras y de SUNAT, con lo que anotaste.</p>
          </Tarjeta>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tarjeta titulo="Para revisar">
            {avisos.length ? (
              <ul className="grid divide-y divide-line">
                {avisos.slice(0, 5).map((a) => {
                  const [I, color] = ICONO[a.tono];
                  return (
                    <li key={a.id} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3 py-3 first:pt-0 last:pb-0">
                      <I className={cx('mt-0.5 size-5', color)} aria-hidden="true" />
                      <div className="grid justify-items-start gap-1"><p>{a.texto}</p>{a.ir && <button type="button" onClick={() => abrirAviso(a)} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">{a.accion}</button>}</div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="flex items-center gap-3"><CircleCheck className="size-5 shrink-0 text-ok" aria-hidden="true" />{d ? 'Todo en orden con lo que anotaste.' : 'Cuando anotes ventas y compras, aquí te digo qué revisar.'}</p>}
          </Tarjeta>

          {d && d.gastos.length > 0 && (
            <Tarjeta titulo={'En qué gastas · ' + nombreMes(mes)}>
              <ul className="grid gap-3">
                {d.gastos.map((g) => (
                  <li key={g.id} className="grid gap-1">
                    <span className="flex justify-between gap-3"><span>{g.nombre}</span><b className="whitespace-nowrap">{soles(g.monto)}</b></span>
                    <span className="block h-2 rounded-r-[4px] bg-[var(--serie-2)]" style={{ width: Math.max(1, g.monto / d.gastos[0].monto * 100) + '%' }} aria-hidden="true" />
                  </li>
                ))}
              </ul>
            </Tarjeta>
          )}

          <div className="grid gap-2">
            <Enlace Icono={Store} titulo="Mi negocio" detalle="RUC, régimen, avisos y copia" onClick={() => ir('ajustes')} />
            {negocio.reg !== 'RG' && <Enlace Icono={Gauge} titulo="Mi límite" detalle="Cuánto te falta para cambiar de régimen" onClick={() => ir('riesgo')} />}
            <Enlace Icono={Users} titulo="Soy contador" detalle="Ver varios negocios a la vez" onClick={() => ir('asesor')} />
          </div>
        </div>
      </Lista>
    </div>
  );
}

/* Ventas y compras de seis meses. Cada mes es un botón: al tocarlo, los montos de arriba cambian a ese mes. */
function Barras({ serie, mes, onElegir }) {
  const mayor = Math.max(1, ...serie.map((s) => Math.max(s.dato?.ventas || 0, s.dato?.compras || 0)));
  if (!serie.some((s) => s.dato)) return null;
  const alto = (v) => (v > 0 ? Math.max(1.5, v / mayor * 100) + '%' : 0);
  return (
    <figure className="grid gap-2" aria-label="Ventas y compras de los últimos seis meses">
      <figcaption className="flex gap-4 text-sm text-ink-2">
        {[['Ventas', 1], ['Compras', 2]].map(([t, n]) => <span key={t} className="inline-flex items-center gap-1.5"><i className="size-3 rounded-[3px]" style={{ background: 'var(--serie-' + n + ')' }} aria-hidden="true" />{t}</span>)}
      </figcaption>
      <div className="grid grid-cols-6 gap-1">
        {serie.map(({ clave, dato }) => {
          const texto = mayuscula(nombrePeriodo(clave)) + ': ' + (dato ? 'ventas ' + soles(dato.ventas) + ', compras ' + soles(dato.compras) : 'sin anotar');
          return (
            <button key={clave} type="button" onClick={() => onElegir(clave)} aria-pressed={clave === mes} aria-label={texto} title={texto}
              className={cx('grid cursor-pointer gap-1 rounded-2xl px-1 pb-1.5 pt-2 transition-colors', clave === mes ? 'bg-surface-2' : 'hover:bg-surface-2/60')}>
              <span className="flex h-32 items-end justify-center gap-[2px] border-b border-line" aria-hidden="true">
                {dato && [dato.ventas, dato.compras].map((v, i) => <span key={i} className="w-[min(38%,20px)] rounded-t-[4px]" style={{ height: alto(v), background: 'var(--serie-' + (i + 1) + ')' }} />)}
              </span>
              <span className={cx('text-center text-sm', clave === mes ? 'font-bold' : 'text-ink-2')} aria-hidden="true">{MESES_CORTOS[Number(clave.slice(5)) - 1]}</span>
            </button>
          );
        })}
      </div>
    </figure>
  );
}
