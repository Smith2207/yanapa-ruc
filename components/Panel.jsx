'use client';
// El inicio del negocio: qué pagar y hasta cuándo, cómo va el mes y qué conviene revisar.
import { useState } from 'react';
import { BookOpen, BrainCircuit, CircleAlert, CircleCheck, HandCoins, Info, Package, Plus, ReceiptText, ShoppingBag, TrendingUp, TriangleAlert, Wallet } from 'lucide-react';
import { motor } from '@/lib/datos';
import { MESES_CORTOS, claveMes, mayuscula, nombreMes, nombrePeriodo, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import IA from '@/lib/ia';
import Ventas from '@/lib/ventas';
import Libros from '@/lib/libros';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Enlace, Lista, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { CAMPO } from './Cuaderno';
import { MarcaIA, datosIA } from './TuIA';

const ICONO = { peligro: [TriangleAlert, 'text-danger'], aviso: [CircleAlert, 'text-warn'], info: [Info, 'text-brand'], ok: [CircleCheck, 'text-ok'] };

export default function Panel() {
  const { perfil, ir } = useApp();
  const x = useNegocio();
  const { negocio, hoy, frase, mesToca, atrasos } = x;
  const [, setMes] = useMemoria('contador:mes', null);
  const [, setVentas] = useMemoria('contador:ventas', 'mes');
  const [, setCompras] = useMemoria('contador:compras', 'mes');
  const [, setDicho] = useMemoria('contador:dicho', '');
  const [dicho, escribir] = useState('');
  const [, setDeclara] = useMemoria('contador:declara', null);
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
  const decir = (ev) => { ev.preventDefault(); if (dicho.trim()) { setDicho(dicho.trim()); ir('preguntar'); } };

  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo={perfil.empresa.nombre || 'Tu negocio'} texto={x.nombre + (perfil.empresa.ruc ? ' · RUC ' + perfil.empresa.ruc : perfil.digito != null ? ' · RUC terminado en ' + perfil.digito : '')}>
        <Boton ancho={false} onClick={() => ir('vender')}><Plus className="size-5" aria-hidden="true" />Nueva venta</Boton>
      </Encabezado>
      <form onSubmit={decir} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-2 gap-y-1.5">
        <label htmlFor="pa-dicho" className="col-span-2 font-bold">Dile a tu contador</label>
        <input id="pa-dicho" value={dicho} maxLength={120} autoComplete="off" enterKeyHint="send" placeholder="Compré lana por 350" onChange={(ev) => escribir(ev.target.value)} className={CAMPO} />
        <Boton type="submit" variante="suave" ancho={false} disabled={!dicho.trim()}>Enviar</Boton>
      </form>
      <Indicadores negocio={negocio} este={este} />
      <Lista className="grid items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Tarjeta className={cx(frase.tono === 'peligro' && 'border-danger/50')}>
            <div className="grid gap-1">
              <h2 className={cx('text-xl font-bold leading-tight', frase.tono === 'peligro' && 'text-danger')}>{frase.titulo}</h2>
              <p className="text-ink-2">{frase.texto}</p>
            </div>
            {perfil.digito == null ? <Boton onClick={() => ir('cuenta')}>Escribir mi RUC</Boton> : (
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

          <Tarjeta titulo={'Cómo va ' + (mes === este ? nombreMes(mes) : nombrePeriodo(mes))} extra={<Boton variante="suave" chico ancho={false} className="shrink-0 whitespace-nowrap" onClick={() => { setMes(mes); ir('reportes'); }}>Ver detalle</Boton>}>
            <dl className="grid grid-cols-3 gap-3">
              {[['Ventas', d?.ventas], ['Compras', d?.compras], ['Te queda', d && (d.ventas || d.compras) ? d.queda : null]].filter(() => mes !== este).map(([t, v]) => (
                <div key={t} className="min-w-0"><dt className="text-sm text-ink-2">{t}</dt><dd className={cx('text-[clamp(1rem,4.6vw,1.6rem)] font-bold leading-tight', t === 'Te queda' && v < 0 && 'text-danger')}>{v == null ? '–' : (v < 0 ? '−' : '') + soles(Math.abs(v))}</dd></div>
              ))}
            </dl>
            <Barras serie={serie} mes={mes} onElegir={setElegido} />
            {p && p.siguiente > (d?.ventas || 0) && <div className="grid gap-1 rounded-2xl bg-surface-2 px-4 py-3"><p>Por tus {ventasMeses.length} meses anteriores, {nombreMes(este)} cerraría con ventas de cerca de <strong className="whitespace-nowrap">{soles(Math.round(p.siguiente / 100) * 100)}</strong>.{red && <span className="text-sm text-ink-2"> En su prueba falló {red.error} %.</span>}</p><MarcaIA>{red ? 'Lo calculó una red neuronal' : 'Lo calculó una regresión lineal'}</MarcaIA></div>}
            <p className="text-sm text-ink-2">«Te queda» es lo que sobra después de tus compras y de SUNAT, con lo que anotaste.</p>
          </Tarjeta>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Automatico negocio={negocio} este={este} mesToca={mesToca} e={e} />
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

          <ResumenIA ia={ia} tendencia={tendencia} negocio={negocio} hoy={hoy} />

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
            <Enlace Icono={BookOpen} titulo="Reportes" detalle="Cuánto ganaste y el libro del mes" onClick={() => ir('reportes')} />
            {!perfil.productos.length && <Enlace Icono={Package} titulo="Agrega tus productos" detalle="Para vender con un toque" onClick={() => ir('productos')} />}
          </div>
        </div>
      </Lista>
    </div>
  );
}

// El piloto automático: lo que el contador hizo solo este mes, sin que la persona lo pida
function Automatico({ negocio, este, mesToca, e }) {
  const { perfil, nube, ir } = useApp();
  const [, setDeclara] = useMemoria('contador:declara', null);
  const l = perfil.cuentas[este] || [], docs = (perfil.docs[este] || []).filter((d) => !d.anulado);
  const fijos = l.filter((x) => x.fijo), clasificadas = l.filter((x) => x.tipo === 'compra' && x.gasto && !x.fijo).length;
  const hecho = [
    e.total != null && e.tipo !== 'pagada' && ['Preparé tu declaración de ' + nombreMes(mesToca) + ': ' + soles(e.total) + '.', 'Revisar', () => { setDeclara(mesToca); ir('declarar'); }],
    e.tipo === 'pagada' && [mayuscula(nombreMes(mesToca)) + ' ya está declarado. Sigo con ' + nombreMes(este) + '.'],
    ...fijos.map((x) => ['Anoté solo «' + x.nota + '»: ' + soles(x.monto) + ', el ' + Number(x.fecha.slice(8)) + '.']),
    docs.length > 0 && ['Numeré y anoté ' + (docs.length === 1 ? '1 boleta o factura' : docs.length + ' boletas y facturas') + ' de ' + nombreMes(este) + '.'],
    clasificadas > 0 && ['Ordené ' + (clasificadas === 1 ? '1 compra' : clasificadas + ' compras') + ' por tipo de gasto.'],
    nube.cuenta?.avisos ? ['Te escribo por correo antes de cada fecha.'] : nube.cuenta ? ['Puedo avisarte por correo antes de cada fecha.', 'Activar', () => ir('cuenta')] : null
  ].filter(Boolean);
  return (
    <Tarjeta titulo="Tu contador hizo esto solo">
      {hecho.length ? (
        <ul className="grid gap-3">
          {hecho.map(([t, accion, hacer]) => (
            <li key={t} className="flex gap-3"><CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" /><span className="grid justify-items-start gap-1"><span>{t}</span>{accion && <button type="button" onClick={hacer} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">{accion}</button>}</span></li>
          ))}
        </ul>
      ) : <p className="text-ink-2">Cuando vendas o anotes, aquí te cuento lo que hice solo: tu declaración, tus gastos fijos y tus comprobantes.</p>}
      {!perfil.fijos.length && <button type="button" onClick={() => ir('compras')} className="min-h-9 justify-self-start cursor-pointer text-sm font-bold text-brand underline underline-offset-4">¿Pagas alquiler o luz cada mes? Lo anoto solo</button>}
    </Tarjeta>
  );
}

// Cuatro números del negocio, cada uno con su comparación y a dónde lleva
function Indicadores({ negocio, este }) {
  const { perfil, ir } = useApp();
  const a = Contable.mes(motor, negocio, este), p = Contable.mes(motor, negocio, Contable.moverMes(este, -1));
  const deben = Contable.deudas(perfil.cuentas), caja = Libros.caja(perfil.cuentas, perfil.caja);
  const cambio = a && p && p.ventas > 0 ? Math.round((a.ventas / p.ventas - 1) * 100) : null;
  const tiles = [
    [ReceiptText, 'Vendiste este mes', soles(a ? a.ventas : 0), cambio == null ? 'Sin mes anterior para comparar' : (cambio >= 0 ? '+' : '−') + Math.abs(cambio) + ' % frente al mes pasado (aún en curso)', 'ventas', 'bg-brand-soft text-brand'],
    [ShoppingBag, 'Compraste este mes', soles(a ? a.compras : 0), a && a.sinFactura > 0 ? soles(a.sinFactura) + ' sin factura' : 'Todo con factura', 'compras', 'bg-warn-soft text-warn'],
    [Wallet, 'En caja', caja.saldo == null ? '–' : soles(caja.saldo), caja.saldo == null ? 'Escribe con cuánto empezaste' : 'Lo cobrado menos lo pagado', 'reportes:caja', 'bg-ok-soft text-ok'],
    [HandCoins, 'Te deben', soles(deben.porCobrar), deben.nCobrar ? (deben.nCobrar === 1 ? '1 venta por cobrar' : deben.nCobrar + ' ventas por cobrar') : 'Nadie te debe', 'ventas:deben', 'bg-accent-soft text-accent-ink']
  ];
  const [, setReporte] = useMemoria('contador:reporte', 'mes');
  const [, setVentas] = useMemoria('contador:ventas', 'mes');
  const abrir = (x) => { const [v, parte] = x.split(':'); if (v === 'reportes') setReporte(parte); if (v === 'ventas') setVentas(parte || 'mes'); ir(v); };
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {tiles.map(([I, t, v, d, x, color]) => (
        <li key={t} className="grid">
          <button type="button" onClick={() => abrir(x)} className="grid cursor-pointer content-start gap-2 rounded-3xl border border-line bg-surface p-4 text-left shadow-suave transition-colors hover:border-brand/50 sm:p-5">
            <span className={cx('grid size-10 place-items-center rounded-xl', color)} aria-hidden="true"><I className="size-5" strokeWidth={1.9} /></span>
            <span className="text-sm text-ink-2">{t}</span>
            <strong className="font-display text-[clamp(1.25rem,5.5vw,1.9rem)] font-extrabold leading-none whitespace-nowrap">{v}</strong>
            <span className="text-sm leading-snug text-ink-2">{d}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

// Lo que dicen las técnicas de IA, en tres renglones, y la puerta a «Tu IA»
function ResumenIA({ ia, tendencia, negocio, hoy }) {
  const { ir } = useApp();
  const faltan = ia.productos.filter((q) => q.stock != null && q.ritmo > 0 && q.stock / q.ritmo <= 7).length;
  const filas = [
    tendencia && [TrendingUp, 'Tus ventas ' + (tendencia.b >= 0 ? 'suben' : 'bajan') + ' unos ' + soles(Math.abs(Math.round(tendencia.b))) + ' al mes', 'Regresión lineal'],
    faltan > 0 && [Package, faltan === 1 ? 'Un producto se acaba esta semana' : faltan + ' productos se acaban esta semana', 'Algoritmo genético: qué comprar'],
    ia.ejemplos > 0 && [BrainCircuit, 'Reconoce tus gastos por ' + (ia.ejemplos === 1 ? '1 compra' : ia.ejemplos + ' compras'), 'Bayes ingenuo']
  ].filter(Boolean);
  return (
    <Tarjeta titulo="Tu IA" extra={<Boton variante="suave" chico ancho={false} className="shrink-0" onClick={() => ir('ia')}>Abrir</Boton>}>
      {filas.length ? (
        <ul className="grid gap-3">
          {filas.map(([I, t, como]) => <li key={t} className="flex gap-3"><I className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden="true" /><span className="leading-tight"><span className="block">{t}</span><span className="text-sm text-ink-2">{como}</span></span></li>)}
        </ul>
      ) : <p className="text-ink-2">Cuando anotes tus ventas y compras, aquí te digo lo que aprendí de tu negocio.</p>}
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
