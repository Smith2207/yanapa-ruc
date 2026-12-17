'use client';
/* Ventas y compras: el cuaderno del negocio. Cada anotación va al mes de su fecha y de aquí sale la declaración. */
import { useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Pencil, Trash2 } from 'lucide-react';
import { Y, motor } from '@/lib/datos';
import { claveMes, descargar, fechaCorta, hoyISO, mayuscula, nombreMes, nombrePeriodo, numero, partes, soles, MESES_CORTOS } from '@/lib/util';
import Contable from '@/lib/contable';
import Copia from '@/lib/copia';
import Aprende from '@/lib/aprende';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Alerta, Boton, Campo, Lista, Segmentado, Selector, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import Comprobantes from './Comprobantes';

const COMP = { boleta: 'Boleta', ticket: 'Ticket', factura: 'Factura', ninguno: 'Sin comprobante' };
const GASTOS = Object.entries(Contable.GASTOS);
const CAMPO = 'min-h-14 w-full min-w-0 rounded-2xl border-2 border-line bg-surface px-3 font-semibold outline-none focus:border-brand';
const dosCifras = (n) => Math.round(n * 100) / 100;
// Con céntimos siempre van dos cifras: S/ 1 850,50
const exacto = (n) => { const t = Y.miles(dosCifras(n)); return 'S/\u00a0' + (/,\d$/.test(t) ? t + '0' : t); };

export function ElegirMes({ valor, onCambio, hoy }) {
  const ultimo = claveMes(hoy), primero = Contable.moverMes(ultimo, 1 - Copia.MAX_MESES);
  const boton = 'grid size-11 place-items-center rounded-2xl border border-line bg-surface cursor-pointer hover:border-brand disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Mes">
      <button type="button" aria-label="Mes anterior" disabled={valor <= primero} onClick={() => onCambio(Contable.moverMes(valor, -1))} className={boton}><ChevronLeft className="size-5" aria-hidden="true" /></button>
      <strong className="min-w-40 text-center" aria-live="polite">{mayuscula(nombrePeriodo(valor))}</strong>
      <button type="button" aria-label="Mes siguiente" disabled={valor >= ultimo} onClick={() => onCambio(Contable.moverMes(valor, 1))} className={boton}><ChevronRight className="size-5" aria-hidden="true" /></button>
    </div>
  );
}

const nueva = (tipo, fecha) => ({ id: null, tipo, monto: '', comprobante: tipo === 'venta' ? 'boleta' : 'factura', gasto: 'mercaderia', nota: '', fecha, debe: false });

export default function Registro() {
  const { perfil, aviso, ir } = useApp();
  const { negocio, hoy } = useNegocio();
  const nrus = negocio.reg === 'NRUS';
  const [elegido, setMes] = useMemoria('contador:registra', null);
  const [filtro, setFiltro] = useMemoria('contador:filtro', 'todo');
  const [f, setF] = useState(() => nueva('venta', hoy));
  const [error, setError] = useState('');
  const [dicho, setDicho] = useState('');
  const [porque, setPorque] = useState(''); // por qué se llenó solo el tipo de gasto
  const aMano = useRef(false); // la persona ya eligió el gasto o el comprobante: no se le cambia
  const form = useRef(null);
  const [, setDeclara] = useMemoria('contador:declara', null);

  const mes = elegido || claveMes(hoy);
  const entradas = perfil.cuentas[mes] || [];
  const deudas = Contable.deudas(perfil.cuentas);
  const x = Contable.mes(motor, negocio, mes);
  const venta = f.tipo === 'venta';
  const poner = (c) => { setF((v) => ({ ...v, ...c })); setError(''); };

  // Lo que ya aprendió de las anotaciones llena el tipo de gasto y el comprobante de siempre
  const sugerir = (v, fijo = {}) => {
    const x = { ...v };
    if (v.tipo === 'compra' && !fijo.gasto) {
      const g = Aprende.clasificar(perfil.cuentas, v.nota);
      if (g && g.seguro) { x.gasto = g.gasto; setPorque(g.propia ? 'Lo aprendí de tus anotaciones: «' + g.palabra + '».' : 'Lo reconocí por «' + g.palabra + '».'); } else { x.gasto = v.nota.trim().length > 2 ? '' : 'mercaderia'; setPorque(x.gasto ? '' : 'Elige en qué fue y la próxima vez lo reconozco.'); }
    }
    if (!fijo.comprobante) x.comprobante = Aprende.costumbre(perfil.cuentas, v.tipo, v.nota) || v.comprobante;
    return x;
  };
  const escribirNota = (nota) => { setF((v) => (v.id || aMano.current ? { ...v, nota } : sugerir({ ...v, nota }))); setError(''); };
  const llenar = (ev) => {
    ev.preventDefault();
    const d = Aprende.frase(dicho, hoy);
    if (!d.monto) { aviso('No encontré el monto. Prueba: «Vendí 350 con boleta»'); return; }
    if (nrus && (d.tipo || f.tipo) === 'venta' && d.comprobante === 'factura') delete d.comprobante; // el Nuevo RUS no da factura
    const base = nueva(d.tipo || f.tipo, d.fecha || (mes === claveMes(hoy) ? hoy : f.fecha));
    aMano.current = false;
    setF(sugerir({ ...base, ...d, monto: String(d.monto), nota: d.nota || '' }, { comprobante: d.comprobante }));
    setDicho(''); setError('');
    aviso('Revisa y guarda');
  };

  const cambiarMes = (k) => {
    setMes(k);
    if (filtro === 'cobrar' || filtro === 'pagar') setFiltro('todo');
    // La fecha de lo nuevo sigue al mes que se mira: hoy, o el último día de ese mes
    if (!f.id) { const [a, m] = partes(k + '-01'); setF((v) => ({ ...v, fecha: k === claveMes(hoy) ? hoy : new Date(Date.UTC(a, m, 0)).toISOString().slice(0, 10) })); }
  };

  const guardar = (ev) => {
    ev.preventDefault();
    const m = numero(f.monto);
    const primero = Contable.moverMes(claveMes(hoy), 1 - Copia.MAX_MESES) + '-01';
    if (m === null || m <= 0) { setError('Escribe el monto, por ejemplo 350.'); return; }
    if (!f.fecha || f.fecha > hoy || f.fecha < primero) { setError('Elige una fecha entre ' + fechaCorta(primero) + ' y hoy.'); return; }
    const raro = Aprende.raro(perfil.cuentas, f.tipo, m, f.id);
    if (raro && !window.confirm(exacto(m) + ' es mucho más que ' + (venta ? 'tus ventas' : 'tus compras') + ' de siempre (cerca de ' + exacto(raro.usual) + '). ¿Está bien?')) return;
    const destino = claveMes(f.fecha);
    const antes = f.id && Object.keys(perfil.cuentas).find((k) => perfil.cuentas[k].some((e) => e.id === f.id));
    if ((perfil.cuentas[destino] || []).length >= 500 && antes !== destino) { setError('Llegaste al máximo de 500 anotaciones este mes.'); return; }
    const vieja = antes && perfil.cuentas[antes].find((e) => e.id === f.id);
    const e = {
      id: f.id || Date.now() + Math.random(), tipo: f.tipo, comprobante: f.comprobante, monto: dosCifras(m), nota: f.nota.trim().slice(0, 40), fecha: f.fecha,
      ...(vieja?.resta ? { resta: true } : {}), ...(f.debe ? { debe: true } : {}), ...(venta || !f.gasto ? {} : { gasto: f.gasto })
    };
    perfil.actualizar((p) => {
      const c = { ...p.cuentas };
      if (antes && antes !== destino) { const l = c[antes].filter((y) => y.id !== e.id); if (l.length) c[antes] = l; else delete c[antes]; }
      c[destino] = antes === destino ? c[destino].map((y) => (y.id === e.id ? e : y)) : (c[destino] || []).concat(e);
      return { cuentas: c };
    });
    aviso((f.id ? 'Guardado: ' : venta ? 'Venta de ' : 'Compra de ') + exacto(e.monto) + (destino === mes ? '' : ' en ' + nombreMes(destino)));
    if (destino !== mes) setMes(destino);
    setF({ ...nueva(f.tipo, f.fecha), comprobante: f.comprobante });
    aMano.current = false; setPorque('');
    setError('');
    form.current?.querySelector('#rg-monto')?.focus({ preventScroll: true });
  };
  const editar = (e) => { setPorque(''); setF({ ...nueva(e.tipo, e.fecha || hoy), ...e, gasto: e.gasto || '', debe: !!e.debe, monto: String(e.monto), fecha: e.fecha || e.mes + '-01' }); setError(''); form.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  const quitar = (e) => {
    if (!window.confirm('¿Borrar esta ' + e.tipo + ' de ' + exacto(e.monto) + '?')) return;
    perfil.delMes('cuentas', e.mes, (l) => { const n = (l || []).filter((y) => y.id !== e.id); return n.length ? n : null; });
    if (f.id === e.id) setF(nueva('venta', hoy));
    aviso('Borrada');
  };
  const saldar = (e) => { perfil.delMes('cuentas', e.mes, (l) => l.map((y) => { if (y.id !== e.id) return y; const { debe, ...z } = y; return z; })); aviso(e.tipo === 'venta' ? 'Cobrado' : 'Pagado'); };

  // Las deudas se ven de todos los meses; lo demás, solo del mes elegido
  const deDeuda = filtro === 'cobrar' || filtro === 'pagar';
  const lista = (deDeuda
    ? Object.keys(perfil.cuentas).flatMap((k) => perfil.cuentas[k].filter((e) => e.debe && e.tipo === (filtro === 'cobrar' ? 'venta' : 'compra')).map((e) => ({ ...e, mes: k })))
    : entradas.filter((e) => filtro === 'todo' || e.tipo === filtro).map((e) => ({ ...e, mes }))
  ).map((e, i) => [e, i]).sort(([a, i], [b, j]) => (b.fecha || b.mes).localeCompare(a.fecha || a.mes) || j - i).map(([e]) => e);

  const bajar = () => {
    const col = [['fecha', 'Fecha'], ['tipo', 'Tipo'], ['comprobante', 'Comprobante'], ['detalle', 'Detalle'], ['gasto', 'Gasto'], ['monto', 'Monto (S/)'], ['pendiente', 'Pendiente']].map(([clave, titulo]) => ({ clave, titulo }));
    descargar('yanapa-' + mes + '.csv', '﻿' + Y.crearCSV(col, entradas.slice().sort((a, b) => a.fecha.localeCompare(b.fecha)).map((e) => ({
      fecha: e.fecha, tipo: e.tipo === 'venta' ? 'Venta' : 'Compra', comprobante: e.resta ? 'Nota de crédito' : COMP[e.comprobante], detalle: e.nota, gasto: e.tipo === 'compra' ? Contable.GASTOS[e.gasto] || '' : '', monto: e.resta ? -e.monto : e.monto, pendiente: e.debe ? (e.tipo === 'venta' ? 'Por cobrar' : 'Por pagar') : ''
    }))), 'text/csv;charset=utf-8');
    aviso('Archivo descargado');
  };

  const comprobantes = venta ? (nrus ? ['boleta', 'ticket'] : ['boleta', 'factura', 'ticket']) : ['factura', 'boleta', 'ninguno'];
  const filtros = [['todo', 'Todo'], ['venta', 'Ventas'], ['compra', 'Compras']].concat(deudas.nCobrar || filtro === 'cobrar' ? [['cobrar', 'Me deben']] : [], deudas.nPagar || filtro === 'pagar' ? [['pagar', 'Debo']] : []);
  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Ventas y compras" texto="Anota aquí y tu declaración se arma sola."><ElegirMes valor={mes} onCambio={cambiarMes} hoy={hoy} /></Encabezado>
      <Lista className="grid items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className="grid min-w-0 gap-3">
          <Tarjeta titulo={f.id ? 'Corregir' : null}>
            {!f.id && (
              <form onSubmit={llenar} className="grid gap-1.5 border-b border-line pb-4">
                <label htmlFor="rg-frase" className="font-bold">Escríbelo como lo dirías</label>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                  <input id="rg-frase" value={dicho} maxLength={120} autoComplete="off" enterKeyHint="done" placeholder="Compré lana por 350" onChange={(e) => setDicho(e.target.value)} className={CAMPO} />
                  <Boton type="submit" variante="suave" ancho={false} disabled={!dicho.trim()}>Llenar</Boton>
                </div>
              </form>
            )}
            <form ref={form} onSubmit={guardar} noValidate className="grid gap-4">
              <Segmentado etiqueta="Qué anotas" valor={f.tipo} onCambio={(t) => { aMano.current = false; setPorque(''); poner({ tipo: t, comprobante: t === 'venta' ? 'boleta' : 'factura', gasto: 'mercaderia' }); }} opciones={[['venta', 'Venta'], ['compra', 'Compra o gasto']]} />
              <Campo id="rg-monto" etiqueta={nrus ? 'Monto' : 'Monto, con IGV'} prefijo="S/" inputMode="decimal" placeholder="0" value={f.monto} error={error} onChange={(e) => poner({ monto: e.target.value })} />
              <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-2 sm:gap-3">
                <Selector id="rg-comp" etiqueta="Comprobante" value={f.comprobante} onChange={(v) => { aMano.current = true; poner({ comprobante: v }); }} opciones={comprobantes.concat(comprobantes.includes(f.comprobante) ? [] : f.comprobante).map((k) => [k, !venta && k === 'boleta' ? 'Boleta o ticket' : k === 'ninguno' ? 'Ninguno' : COMP[k]])} />
                <label className="grid min-w-0 gap-1.5 font-bold">Fecha<input type="date" value={f.fecha} max={hoy} onChange={(e) => poner({ fecha: e.target.value })} className={cx(CAMPO, 'max-sm:px-2 max-sm:tracking-tight')} /></label>
              </div>
              <label className="grid gap-1.5 font-bold">{venta ? 'Cliente o detalle' : 'Proveedor o detalle'}<input value={f.nota} maxLength={40} placeholder="Si quieres" autoComplete="off" onChange={(e) => escribirNota(e.target.value)} className={CAMPO} /></label>
              {!venta && (
                <div className="grid gap-1">
                  <Selector id="rg-gasto" etiqueta="¿En qué?" value={f.gasto} onChange={(v) => { aMano.current = true; setPorque(''); poner({ gasto: v }); }} opciones={(f.gasto ? [] : [['', 'Elige']]).concat(GASTOS)} />
                  {porque && <p className="text-sm text-ink-2" aria-live="polite">{porque}</p>}
                </div>
              )}
              <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={f.debe} onChange={(e) => poner({ debe: e.target.checked })} className="size-6 accent-[var(--brand)]" />{venta ? 'Todavía me lo deben' : 'Todavía lo debo'}</label>
              <div className={cx('grid gap-2', f.id && 'grid-cols-2')}>
                {f.id && <Boton variante="suave" onClick={() => setF(nueva('venta', hoy))}>Cancelar</Boton>}
                <Boton type="submit">{f.id ? 'Guardar' : venta ? 'Anotar venta' : 'Anotar compra'}</Boton>
              </div>
            </form>
          </Tarjeta>
          <Comprobantes nrus={nrus} onAgregar={(meses) => { if (!meses.includes(mes)) cambiarMes(meses[meses.length - 1]); }} />
        </div>

        <Tarjeta>
          <dl className="grid grid-cols-2 gap-4">
            <div><dt className="text-sm text-ink-2">Ventas de {nombreMes(mes)}</dt><dd className="text-2xl font-bold">{soles(x ? x.ventas : 0)}</dd></div>
            <div><dt className="text-sm text-ink-2">Compras de {nombreMes(mes)}</dt><dd className="text-2xl font-bold">{soles(x ? x.compras : 0)}</dd></div>
          </dl>
          {!entradas.length && perfil.totales[mes] && <Alerta tono="info">De este mes escribiste solo los totales. Si anotas algo aquí, la suma los reemplaza.</Alerta>}
          {perfil.estados[mes] && <Alerta tono="info">{mayuscula(nombreMes(mes))} ya está presentado. Si cambias algo, quizá debas rectificar en SUNAT.</Alerta>}
          <Segmentado envolver={filtros.length > 3} etiqueta="Qué ver" valor={filtro} onCambio={setFiltro} opciones={filtros} />
          {deDeuda && lista.length > 0 && <p>En total: <strong>{exacto(filtro === 'cobrar' ? deudas.porCobrar : deudas.porPagar)}</strong></p>}
          {lista.length ? (
            <ul className="grid max-h-[36rem] divide-y divide-line overflow-y-auto">
              {lista.map((e) => (
                <li key={e.id} className="grid grid-cols-[2.6rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5">
                  <span className="text-center text-sm leading-tight text-ink-2">{e.fecha ? <><b className="block text-base text-ink">{partes(e.fecha)[2]}</b>{MESES_CORTOS[partes(e.fecha)[1] - 1]}</> : '–'}</span>
                  <span className="min-w-0 leading-tight">
                    <strong className="block truncate">{e.nota || (e.tipo === 'venta' ? 'Venta' : Contable.GASTOS[e.gasto] || 'Compra')}</strong>
                    <span className="text-sm text-ink-2">{e.debe && <b className="block text-warn">{e.tipo === 'venta' ? 'Te lo deben' : 'Lo debes'}</b>}{e.tipo === 'venta' ? 'Venta' : 'Compra'} · {e.resta ? 'Nota de crédito' : COMP[e.comprobante]}</span>
                  </span>
                  <span className={cx('text-right font-bold whitespace-nowrap', e.tipo === 'venta' && !e.resta && 'text-ok')}>{(e.tipo === 'venta') !== !!e.resta ? '+' : '−'} {exacto(e.monto)}</span>
                  <span className="col-span-2 col-start-2 flex flex-wrap items-center justify-end gap-1">
                    {e.debe && <Boton variante="suave" chico ancho={false} className="mr-auto" onClick={() => saldar(e)}>{e.tipo === 'venta' ? 'Ya me pagó' : 'Ya lo pagué'}</Boton>}
                    <button type="button" onClick={() => editar(e)} aria-label={'Corregir ' + e.tipo + ' de ' + exacto(e.monto)} className="grid size-10 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink cursor-pointer"><Pencil className="size-4" aria-hidden="true" /></button>
                    <button type="button" onClick={() => quitar(e)} aria-label={'Borrar ' + e.tipo + ' de ' + exacto(e.monto)} className="grid size-10 place-items-center rounded-lg text-ink-2 hover:bg-danger-soft hover:text-danger cursor-pointer"><Trash2 className="size-4" aria-hidden="true" /></button>
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-ink-2">{filtro === 'cobrar' ? 'Nadie te debe.' : filtro === 'pagar' ? 'No debes nada.' : 'Nada anotado en ' + nombreMes(mes) + '.'}</p>}
          <div className="flex flex-wrap gap-2">
            {x && <Boton variante="secundario" chico ancho={false} className="min-h-12" onClick={() => { setDeclara(mes); ir('declarar'); }}>Ver cuánto pago</Boton>}
            {entradas.length > 0 && <Boton variante="suave" chico ancho={false} className="min-h-12" onClick={bajar}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>}
          </div>
        </Tarjeta>
      </Lista>
    </div>
  );
}
