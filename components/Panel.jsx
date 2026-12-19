'use client';
// El inicio del negocio responde, en orden: qué hago ahora, cómo va el mes, cuánta plata hay y qué hizo solo el contador.
import { useState } from 'react';
import { motion } from 'motion/react';
import { BrainCircuit, ChevronRight, CircleAlert, CircleCheck, Info, Plus, TriangleAlert } from 'lucide-react';
import { motor } from '@/lib/datos';
import { MESES_CORTOS, claveMes, mayuscula, nombreMes, nombrePeriodo, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import IA from '@/lib/ia';
import Ventas from '@/lib/ventas';
import Libros from '@/lib/libros';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Lista, Tarjeta, aparecer, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { datosIA } from './TuIA';
import Balance from './Balance';
import { Animacion } from './Animacion';

const ICONO = { peligro: [TriangleAlert, 'text-danger'], aviso: [CircleAlert, 'text-warn'], info: [Info, 'text-brand'], ok: [CircleCheck, 'text-ok'] };

const ENLACE = 'min-h-9 cursor-pointer justify-self-start font-bold text-brand underline underline-offset-4';

export default function Panel() {
  const { perfil, ir } = useApp();
  const x = useNegocio();
  const { negocio, hoy, frase, mesToca, atrasos } = x;
  const [, setMes] = useMemoria('contador:mes', null);
  const [, setVentas] = useMemoria('contador:ventas', 'mes');
  const [, setCompras] = useMemoria('contador:compras', 'mes');
  const [, setDeclara] = useMemoria('contador:declara', null);
  const [, setReporte] = useMemoria('contador:reporte', 'mes');
  const [, setAnota] = useMemoria('contador:anota-compra', false); // abre Compras con el formulario listo
  const [todos, setTodos] = useState(false);
  const este = claveMes(hoy);
  const [elegido, setElegido] = useState(null);
  const serie = Contable.serie(motor, negocio, este, 6);
  // Se abre en el último mes con datos: el que está en curso, si ya se anotó algo
  const mes = elegido || (serie.slice().reverse().find((s) => s.dato) || { clave: este }).clave;
  const d = Contable.mes(motor, negocio, mes);
  const e = Contable.estado(motor, negocio, mesToca, { hoy, estados: perfil.estados, atrasos });
  const avisos = Contable.revisar(motor, negocio, { hoy, estados: perfil.estados, atrasos, digito: perfil.digito });
  const faltan = Ventas.reponer(perfil.productos, perfil.docs, hoy);
  if (faltan.length) avisos.push({ id: 'reponer', tono: 'aviso', texto: (faltan[0].producto.stock <= 0 ? 'Se acabó «' : 'Se acaba «') + faltan[0].producto.nombre + '»' + (faltan.length > 1 ? ' y otros ' + (faltan.length - 1) : '') + '.', ir: 'productos', accion: 'Ver productos' });

  // Lo que la IA calculó con este negocio (components/TuIA.jsx)
  const ia = datosIA(perfil, negocio, hoy), ventasMeses = ia.serie.map((s) => s.ventas);
  const red = IA.red(ventasMeses), tendencia = IA.regresion(ventasMeses);
  const p = mes === este ? red || tendencia : null;

  const declarar = () => { setDeclara(mesToca); ir('declarar'); };
  const abrirAviso = (a) => {
    const [vista, parte] = a.ir.split(':');
    if (vista === 'ventas') setVentas(parte || 'mes');
    if (vista === 'compras') { setCompras(parte || 'mes'); setMes(a.id === 'factura' && !(perfil.cuentas[este] || []).some((y) => y.tipo === 'compra' && y.comprobante !== 'factura') ? Contable.moverMes(este, -1) : null); }
    ir(vista);
  };

  const pagada = e.tipo === 'pagada', monto = pagada ? perfil.estados[mesToca].total ?? e.total : e.total;
  const deben = Contable.deudas(perfil.cuentas), caja = Libros.caja(perfil.cuentas, perfil.caja);
  const pendientes = avisos.filter((a) => a.ir && !['digito', 'cobrar', 'pagar'].includes(a.id)), visibles = todos ? pendientes : pendientes.slice(0, 3);

  const hayDatos = serie.some((y) => y.dato);

  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo={perfil.empresa.nombre || 'Tu negocio'} texto={x.nombre + (perfil.empresa.ruc ? ' · RUC ' + perfil.empresa.ruc : perfil.digito != null ? ' · RUC terminado en ' + perfil.digito : '')}>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
          <Boton ancho={false} className="px-3 sm:px-5" onClick={() => ir('vender')}><Plus className="size-5 shrink-0" aria-hidden="true" />Vender</Boton>
          <Boton ancho={false} variante="secundario" className="px-3 sm:px-5" onClick={() => { setMes(null); setCompras('mes'); setAnota(true); ir('compras'); }}>Anotar compra</Boton>
        </div>
      </Encabezado>

      <Lista className="grid items-start gap-5 lg:grid-cols-3">
        {/* Lo único con color fuerte: cuánto se paga y hasta cuándo */}
        <motion.section variants={aparecer} aria-label="Qué hacer ahora" className={cx('grid items-center gap-5 rounded-3xl p-5 sm:p-8 lg:col-span-3 lg:grid-cols-[minmax(0,1fr)_auto]', pagada ? 'bg-ok-soft' : frase.tono === 'peligro' ? 'bg-danger-soft' : 'bg-brand text-brand-ink')}>
          <div className="grid gap-1">
            <h2 className="text-2xl font-bold leading-tight sm:text-3xl">{frase.titulo}</h2>
            <p className="text-lg">{e.excedido ? 'Pasaste el límite de tu régimen.' : frase.texto}</p>
          </div>
          <div className="grid gap-3 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-8">
            {perfil.digito != null && monto != null && <p className="grid leading-tight"><span>{pagada ? 'Pagaste a SUNAT' : 'Pagas a SUNAT'}</span><strong className="font-display text-5xl font-bold whitespace-nowrap">{soles(monto)}</strong></p>}
            <button type="button" onClick={perfil.digito == null ? () => ir('cuenta') : declarar} className="min-h-[52px] cursor-pointer rounded-full bg-surface px-7 font-bold text-ink transition-colors hover:bg-brand-soft">
              {perfil.digito == null ? 'Escribir mi RUC' : pagada ? 'Ver la declaración' : monto != null ? 'Revisar y pagar' : 'Escribir mis ventas de ' + nombreMes(mesToca)}
            </button>
          </div>
        </motion.section>

        {hayDatos ? (
          <Tarjeta titulo={mayuscula(mes === este ? nombreMes(mes) + ', hasta hoy' : nombrePeriodo(mes))} className="lg:col-span-3"
            extra={d && <button type="button" onClick={() => { setMes(mes); setReporte('mes'); ir('reportes'); }} className={cx(ENLACE, 'shrink-0')}>Ver reporte</button>}>
            <div className="grid items-center gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              {d ? <Balance dato={d} nrus={negocio.reg === 'NRUS'} /> : <p className="text-ink-2">Ese mes no tiene nada anotado.</p>}
              <div className="grid min-w-0 gap-3">
                <Barras serie={serie} mes={mes} onElegir={setElegido} />
                {p && p.siguiente > (d?.ventas || 0) && <p className="text-sm text-ink-2"><BrainCircuit className="mr-1.5 inline size-4 align-[-3px] text-brand" aria-hidden="true" />{mayuscula(nombreMes(este))} cerraría con ventas de cerca de <strong className="whitespace-nowrap text-ink">{soles(Math.round(p.siguiente / 100) * 100)}</strong>, según {red ? 'una red neuronal. En su prueba falló ' + red.error + ' %.' : 'una regresión lineal.'}</p>}
              </div>
            </div>
          </Tarjeta>
        ) : (
          <Tarjeta titulo="Así funciona" className="lg:col-span-3">
            <div className="grid items-center gap-x-10 gap-y-3 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
              <Animacion id="contador" enHoja />
              <p className="text-lg text-ink-2">Anota tu primera venta y aquí verás cuánto te queda cada mes.</p>
            </div>
          </Tarjeta>
        )}

        <Tarjeta titulo="Pendientes">
          {visibles.length > 0 ? (
            <ul className="-my-3 grid divide-y divide-line">
              {visibles.map((a) => {
                const [I, color] = ICONO[a.tono];
                return (
                  <li key={a.id}>
                    <button type="button" onClick={() => abrirAviso(a)} className="group grid w-full cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 py-3 text-left">
                      <I className={cx('mt-0.5 size-5 self-start', color)} aria-hidden="true" />
                      <span className="leading-snug">{a.texto} <span className="sr-only">{a.accion}</span></span>
                      <ChevronRight className="size-5 text-ink-2 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : <p className="flex gap-3"><CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" />Nada por ahora.</p>}
          {pendientes.length > 3 && <button type="button" onClick={() => setTodos(!todos)} aria-expanded={todos} className={ENLACE}>{todos ? 'Ver menos' : 'Ver ' + (pendientes.length - 3) + ' más'}</button>}
        </Tarjeta>
        <Tarjeta titulo="Tu plata">
          <ul className="-my-2 grid divide-y divide-line">
            {[
              ['Tienes en caja', caja.saldo == null ? 'Escribir' : (caja.saldo < 0 ? '−' : '') + soles(Math.abs(caja.saldo)), () => { setReporte('caja'); ir('reportes'); }],
              ['Te deben', soles(deben.porCobrar), () => { setVentas('deben'); ir('ventas'); }],
              ['Debes', soles(deben.porPagar), () => { setCompras('debo'); ir('compras'); }]
            ].map(([t, v, hacer]) => (
              <li key={t}><button type="button" onClick={hacer} className="group flex min-h-13 w-full cursor-pointer items-center gap-3 py-2 text-left"><span className="flex-1">{t}</span><strong className="text-lg whitespace-nowrap">{v}</strong><ChevronRight className="size-5 shrink-0 text-ink-2 transition-transform group-hover:translate-x-0.5" aria-hidden="true" /></button></li>
            ))}
          </ul>
        </Tarjeta>
        <Hecho negocio={negocio} este={este} tendencia={tendencia} />
      </Lista>
    </div>
  );
}

// Lo que el contador hizo solo este mes, sin que la persona lo pida, y lo que aprendió del negocio
function Hecho({ negocio, este, tendencia }) {
  const { perfil, nube, ir } = useApp();
  const [, setAnota] = useMemoria('contador:anota-compra', false);
  const l = perfil.cuentas[este] || [], docs = (perfil.docs[este] || []).filter((d) => !d.anulado);
  const fijos = l.filter((x) => x.fijo), clasificadas = l.filter((x) => x.tipo === 'compra' && x.gasto && !x.fijo).length;
  const hecho = [
    ...fijos.map((x) => 'Anoté «' + x.nota + '», ' + soles(x.monto) + '.'),
    docs.length > 0 && 'Numeré ' + (docs.length === 1 ? '1 comprobante' : docs.length + ' comprobantes') + ' y los sumé a tus ventas.',
    clasificadas > 0 && 'Ordené ' + (clasificadas === 1 ? '1 compra' : clasificadas + ' compras') + ' por tipo de gasto.',
    tendencia && 'Vi que tus ventas ' + (tendencia.b >= 0 ? 'suben' : 'bajan') + ' unos ' + soles(Math.abs(Math.round(tendencia.b))) + ' al mes.',
    nube.cuenta?.avisos && 'Te escribo por correo antes de cada fecha.'
  ].filter(Boolean);
  return (
    <Tarjeta titulo="Tu contador ya hizo esto">
      {hecho.length ? (
        <ul className="grid gap-2.5">{hecho.map((t) => <li key={t} className="flex gap-3"><CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" />{t}</li>)}</ul>
      ) : <p className="text-ink-2">Cuando vendas o anotes, aquí te cuento lo que hice por ti.</p>}
      <div className="flex flex-wrap gap-x-5">
        <button type="button" onClick={() => ir('ia')} className={ENLACE}>Cómo lo hace tu IA</button>
        {!perfil.fijos.length && <button type="button" onClick={() => { setAnota(true); ir('compras'); }} className={ENLACE}>Anotar mi alquiler cada mes</button>}
        {nube.cuenta && !nube.cuenta.avisos && <button type="button" onClick={() => ir('cuenta')} className={ENLACE}>Avisarme por correo</button>}
      </div>
    </Tarjeta>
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
              <span className="flex h-28 items-end justify-center gap-[2px] border-b border-line" aria-hidden="true">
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
