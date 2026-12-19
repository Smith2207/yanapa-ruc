'use client';
// Reportes: cuánto ganó el negocio, qué se vende más y el libro del mes para su contador (lib/libros.js).
import { Download } from 'lucide-react';
import { motor, reglas } from '@/lib/datos';
import { MESES_CORTOS, claveMes, fechaCorta, mayuscula, nombreMes, nombrePeriodo, numero, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import Libros from '@/lib/libros';
import Logica from '@/lib/ventas';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { useState } from 'react';
import { Boton, Campo, Fuente, Lista, Segmentado, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import Acordeon from './Acordeon';
import { ElegirMes, bajarExcel, exacto } from './Cuaderno';

const con = (n) => (n < 0 ? '− ' : '') + exacto(Math.abs(n));

// Dos barras por mes (ventas y compras, o entra y sale), con su escala a la izquierda
export function Barras2({ filas, a, b, nombres, alto = 180 }) {
  const max = Math.max(1, ...filas.flatMap((f) => [f[a] || 0, f[b] || 0])), paso = Math.pow(10, Math.floor(Math.log10(max))) * (max / Math.pow(10, Math.floor(Math.log10(max))) > 5 ? 2 : 1);
  const marcas = []; for (let v = paso; v <= max; v += paso) marcas.push(v);
  const W = 560, I = 52, H = alto, B = 24, x = (i) => I + (i + 0.5) * ((W - I - 4) / filas.length), y = (v) => 8 + (1 - v / max) * (H - B - 8), ancho = Math.min(16, (W - I) / filas.length / 3);
  return (
    <figure className="grid gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={filas.map((f) => MESES_CORTOS[Number(f.mes.slice(5)) - 1] + ': ' + nombres[0].toLowerCase() + ' ' + soles(f[a] || 0) + ', ' + nombres[1].toLowerCase() + ' ' + soles(f[b] || 0)).join('. ')}>
        {marcas.map((v) => <g key={v}><line x1={I} x2={W - 4} y1={y(v)} y2={y(v)} stroke="var(--line)" /><text x={I - 6} y={y(v) + 4} fontSize="12" fill="var(--ink-2)" textAnchor="end">{v >= 1000 ? Math.round(v / 1000) + ' mil' : v}</text></g>)}
        <line x1={I} x2={W - 4} y1={y(0)} y2={y(0)} stroke="var(--ink-2)" />
        {filas.map((f, i) => (
          <g key={f.mes}>
            {f[a] > 0 && <rect x={x(i) - ancho - 1} y={y(f[a])} width={ancho} height={y(0) - y(f[a])} rx="3" fill="var(--serie-1)" />}
            {f[b] > 0 && <rect x={x(i) + 1} y={y(f[b])} width={ancho} height={y(0) - y(f[b])} rx="3" fill="var(--serie-2)" />}
            <text x={x(i)} y={H - 6} fontSize="12" fill="var(--ink-2)" textAnchor="middle">{MESES_CORTOS[Number(f.mes.slice(5)) - 1]}</text>
          </g>
        ))}
      </svg>
      <figcaption className="flex gap-4 text-sm text-ink-2">{nombres.map((t, i) => <span key={t} className="inline-flex items-center gap-1.5"><i className="size-3 rounded-[3px]" style={{ background: 'var(--serie-' + (i + 1) + ')' }} aria-hidden="true" />{t}</span>)}</figcaption>
    </figure>
  );
}

function Anio() {
  const { perfil, aviso } = useApp();
  const { negocio, hoy } = useNegocio();
  const meses = []; for (let i = 11; i >= 0; i--) meses.push(Contable.moverMes(claveMes(hoy), -i));
  const filas = Libros.anio(motor, negocio, meses).filter((f, i, l) => f.ventas != null || l.slice(0, i).some((g) => g.ventas != null));
  const tot = (k) => filas.reduce((s, f) => s + (f[k] || 0), 0);
  if (!filas.length) return <Tarjeta><p className="text-ink-2">Todavía no hay meses anotados.</p></Tarjeta>;
  return (
    <Lista className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
      <Tarjeta titulo="Tus últimos meses">
        <Barras2 filas={filas} a="ventas" b="compras" nombres={['Ventas', 'Compras']} />
        <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => { bajarExcel('yanapa-anio-' + hoy.slice(0, 4), [['mes', 'Mes'], ['ventas', 'Ventas (S/)'], ['compras', 'Compras (S/)'], ['ganancia', 'Ganancia aprox. (S/)']], filas.map((f) => ({ ...f, mes: nombrePeriodo(f.mes), ventas: f.ventas ?? '', compras: f.compras ?? '', ganancia: f.ganancia ?? '' }))); aviso('Archivo descargado'); }}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>
      </Tarjeta>
      <Tarjeta titulo="Mes por mes">
        <table className="w-full text-sm">
          <thead className="text-left text-ink-2"><tr><th scope="col" className="py-1 font-semibold">Mes</th><th scope="col" className="py-1 text-right font-semibold">Ventas</th><th scope="col" className="py-1 text-right font-semibold">Ganancia</th></tr></thead>
          <tbody>{filas.map((f) => <tr key={f.mes} className="border-t border-line"><th scope="row" className="py-1.5 text-left font-semibold">{mayuscula(nombrePeriodo(f.mes).replace(/ de (\d{4})/, " '$1").replace(/'20/, "'"))}</th><td className="text-right whitespace-nowrap">{f.ventas == null ? '–' : soles(f.ventas)}</td><td className={cx('text-right whitespace-nowrap', f.ganancia < 0 && 'text-danger')}>{f.ganancia == null ? '–' : con(f.ganancia)}</td></tr>)}</tbody>
          <tfoot><tr className="border-t-2 border-line font-bold"><th scope="row" className="py-1.5 text-left">Total</th><td className="text-right whitespace-nowrap">{soles(tot('ventas'))}</td><td className="text-right whitespace-nowrap">{con(tot('ganancia'))}</td></tr></tfoot>
        </table>
        <p className="text-sm text-ink-2">La ganancia sale de los meses que anotaste una por una. Si solo escribiste el total, va «–».</p>
      </Tarjeta>
    </Lista>
  );
}

function Caja() {
  const { perfil } = useApp();
  const [texto, setTexto] = useState(perfil.caja == null ? '' : String(perfil.caja));
  const c = Libros.caja(perfil.cuentas, perfil.caja), ultimos = c.movimientos.slice(-8).reverse();
  const guardar = (t) => { setTexto(t); const v = numero(t); if (t.trim() === '' || v !== null) perfil.actualizar({ caja: t.trim() === '' ? null : v }); };
  return (
    <Lista className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <Tarjeta titulo="Dinero en caja">
        {c.saldo != null ? <strong className={cx('font-display text-5xl font-extrabold', c.saldo < 0 && 'text-danger')}>{con(c.saldo)}</strong> : <p className="text-ink-2">Escribe con cuánto empezaste y te digo cuánto deberías tener.</p>}
        <Campo id="ca-inicial" etiqueta="Tenías al empezar" prefijo="S/" inputMode="decimal" placeholder="0" value={texto} onChange={(e) => guardar(e.target.value)} />
        <p className="text-sm text-ink-2">Suma lo que cobraste y resta lo que pagaste. Lo fiado entra el día que te pagan.</p>
      </Tarjeta>
      <Tarjeta titulo="Lo que entró y salió">
        {c.meses.length ? <Barras2 filas={c.meses.slice(-6)} a="entra" b="sale" nombres={['Entró', 'Salió']} alto={160} /> : <p className="text-ink-2">Cuando anotes ventas y compras, aquí se ven.</p>}
        {ultimos.length > 0 && <ul className="grid min-w-0 grid-cols-1 divide-y divide-line">{ultimos.map((m, i) => <li key={i} className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 py-2"><span className="block min-w-0 truncate"><span className="text-sm text-ink-2">{fechaCorta(m.dia).replace(/ de \d{4}$/, '').replace(/ de (\w{3})\w*/, ' $1')} · </span>{m.nota}</span><b className={cx('whitespace-nowrap', m.monto > 0 ? 'text-ok' : 'text-ink')}>{m.monto > 0 ? '+ ' : '− '}{exacto(Math.abs(m.monto))}</b></li>)}</ul>}
      </Tarjeta>
    </Lista>
  );
}

export default function Reportes() {
  const { perfil, ir, aviso } = useApp();
  const { negocio, hoy } = useNegocio();
  const [elegido, setMes] = useMemoria('contador:mes', null);
  const [ver, setVer] = useMemoria('contador:reporte', 'mes');
  const mes = elegido || claveMes(hoy), de = nombreMes(mes);
  const d = Contable.mes(motor, negocio, mes), r = Libros.delMes(motor, negocio, mes), diario = r ? r.diario : [];
  const mas = Logica.masVendidos(perfil.docs, mes).slice(0, 5);
  const bajar = () => {
    bajarExcel('yanapa-libro-diario-' + mes, [['n', 'Asiento'], ['fecha', 'Fecha'], ['glosa', 'Detalle'], ['cuenta', 'Cuenta'], ['nombre', 'Nombre'], ['debe', 'Debe (S/)'], ['haber', 'Haber (S/)']],
      diario.flatMap((a, i) => a.lineas.map((l) => ({ n: i + 1, fecha: a.fecha, glosa: a.glosa, ...l }))));
    aviso('Archivo descargado');
  };
  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Reportes" volver={() => ir('contador')}>{ver === 'mes' && <ElegirMes valor={mes} onCambio={setMes} hoy={hoy} />}</Encabezado>
      <div className="max-w-md"><Segmentado etiqueta="Qué reporte" valor={ver} onCambio={setVer} opciones={[['mes', 'El mes'], ['anio', 'El año'], ['caja', 'Caja']]} /></div>
      {ver === 'anio' ? <Anio /> : ver === 'caja' ? <Caja /> : !r ? (
        <Tarjeta>
          <p className="text-ink-2">{d ? 'De ' + de + ' solo escribiste el total. Para saber cuánto ganaste, anota tus ventas y compras una por una.' : 'Nada anotado en ' + de + '.'}</p>
        </Tarjeta>
      ) : (
        <Lista className="grid items-start gap-5 lg:grid-cols-2">
          <Tarjeta titulo={(r.ganancia < 0 ? 'Perdiste en ' : 'Ganaste en ') + de}>
            <strong className={cx('font-display text-[clamp(2rem,11vw,3rem)] font-extrabold whitespace-nowrap', r.ganancia < 0 && 'text-danger')}>{exacto(Math.abs(r.ganancia))}</strong>
            <dl className="grid divide-y divide-line">
              {[[negocio.reg === 'NRUS' ? 'Vendiste' : 'Vendiste, sin IGV', r.ventas], ['Mercadería', -r.mercaderia], ['Otros gastos', -r.gastos], [negocio.reg === 'NRUS' ? 'Cuota del Nuevo RUS' : 'Impuesto a la renta', -r.renta]].map(([t, v]) => <div key={t} className="flex justify-between gap-3 py-2"><dt>{t}</dt><dd className="font-bold whitespace-nowrap">{con(v)}</dd></div>)}
            </dl>
            <p className="text-sm text-ink-2">Es un cálculo aproximado: cuenta la mercadería cuando la compras, aunque todavía no la vendas.</p>
            {negocio.reg !== 'NRUS' && r.sinComprobante > 0 && (
              <div className="grid gap-1 rounded-2xl bg-warn-soft p-4 text-sm">
                <p className="text-warn"><b>{exacto(r.sinComprobante)} de gastos no tienen comprobante.</b> Sin boleta o factura, SUNAT no los acepta como gasto de tu negocio: pide siempre tu comprobante.</p>
                <Fuente fuente={reglas.fuentes.sin_comprobante} />
              </div>
            )}
          </Tarjeta>
          <div className="grid min-w-0 grid-cols-1 gap-5">
            <Tarjeta titulo="Lo que más vendiste">
              {mas.length ? (
                <ul className="grid gap-3">
                  {mas.map((x) => (
                    <li key={x.nombre} className="grid gap-1">
                      <span className="flex justify-between gap-3"><span className="min-w-0 truncate">{x.nombre} <span className="text-sm text-ink-2">({String(x.cant).replace('.', ',')})</span></span><b className="whitespace-nowrap">{exacto(x.monto)}</b></span>
                      <span className="block h-2 rounded-r-[4px] bg-[var(--serie-1)]" style={{ width: Math.max(1, x.monto / mas[0].monto * 100) + '%' }} aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              ) : <p className="text-ink-2">Sale de tus boletas y facturas. En {de} no hiciste ninguna aquí.</p>}
            </Tarjeta>
            {d && d.gastos.length > 0 && (
              <Tarjeta titulo="En qué gastaste">
                <ul className="grid gap-3">
                  {d.gastos.map((g) => (
                    <li key={g.id} className="grid gap-1">
                      <span className="flex justify-between gap-3"><span>{g.nombre}</span><b className="whitespace-nowrap">{exacto(g.monto)}</b></span>
                      <span className="block h-2 rounded-r-[4px] bg-[var(--serie-2)]" style={{ width: Math.max(1, g.monto / d.gastos[0].monto * 100) + '%' }} aria-hidden="true" />
                    </li>
                  ))}
                </ul>
              </Tarjeta>
            )}
            <Acordeon titulo="Para tu contador" detalle={'Libro diario, ' + diario.length + (diario.length === 1 ? ' asiento' : ' asientos')}>
              <div className="max-h-96 overflow-auto rounded-2xl border border-line">
                <table className="w-full text-sm">
                  <caption className="sr-only">Libro diario de {nombrePeriodo(mes)}</caption>
                  <thead className="sticky top-0 bg-surface-2 text-left"><tr><th scope="col" className="px-2 py-2">Cuenta</th><th scope="col" className="px-2 py-2 text-right">Debe</th><th scope="col" className="px-2 py-2 text-right">Haber</th></tr></thead>
                  {diario.slice(0, 60).map((a, i) => (
                    <tbody key={i} className="border-t border-line">
                      <tr><th scope="rowgroup" colSpan={3} className="px-2 pt-2 text-left">{a.fecha ? fechaCorta(a.fecha).replace(/ de \d{4}$/, '') + ' · ' : ''}{a.glosa}</th></tr>
                      {a.lineas.map((l, j) => <tr key={j} className="text-ink-2"><td className={cx('px-2 py-0.5', l.haber && 'pl-5')}>{l.cuenta} {l.nombre}</td><td className="px-2 text-right whitespace-nowrap">{l.debe ? exacto(l.debe) : ''}</td><td className="px-2 text-right whitespace-nowrap">{l.haber ? exacto(l.haber) : ''}</td></tr>)}
                    </tbody>
                  ))}
                </table>
              </div>
              {diario.length > 60 && <p className="text-sm text-ink-2">Aquí van los primeros 60. En el archivo están todos.</p>}
              <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={bajar}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>
              <p className="text-sm text-ink-2">Es un borrador armado con lo que anotaste: que lo revise un contador.</p>
            </Acordeon>
          </div>
        </Lista>
      )}
    </div>
  );
}
