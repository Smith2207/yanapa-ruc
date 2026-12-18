'use client';
// Lo que comparten Ventas y Compras: elegir el mes, los montos con céntimos y la lista de anotaciones.
import { ChevronLeft, ChevronRight, FileText, Pencil, Trash2 } from 'lucide-react';
import { Y } from '@/lib/datos';
import { MESES_CORTOS, claveMes, descargar, mayuscula, nombrePeriodo, partes } from '@/lib/util';
import Contable from '@/lib/contable';
import Copia from '@/lib/copia';
import { Boton, cx } from './ui';

export const COMP = { boleta: 'Boleta', ticket: 'Ticket', factura: 'Factura', ninguno: 'Sin comprobante' };
export const CAMPO = 'min-h-14 w-full min-w-0 rounded-2xl border-2 border-line bg-surface px-3 font-semibold outline-none focus:border-brand';
export const dosCifras = (n) => Math.round(n * 100) / 100;
// Con céntimos siempre van dos cifras: S/ 1 850,50
export const exacto = (n) => { const t = Y.miles(dosCifras(n)); return 'S/ ' + (/,\d$/.test(t) ? t + '0' : t); };
export const primerDia = (hoy) => Contable.moverMes(claveMes(hoy), 1 - Copia.MAX_MESES) + '-01';

export function ElegirMes({ valor, onCambio, hoy }) {
  const ultimo = claveMes(hoy), primero = claveMes(primerDia(hoy));
  const boton = 'grid size-11 place-items-center rounded-2xl border border-line bg-surface cursor-pointer hover:border-brand disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Mes">
      <button type="button" aria-label="Mes anterior" disabled={valor <= primero} onClick={() => onCambio(Contable.moverMes(valor, -1))} className={boton}><ChevronLeft className="size-5" aria-hidden="true" /></button>
      <strong className="min-w-40 text-center" aria-live="polite">{mayuscula(nombrePeriodo(valor))}</strong>
      <button type="button" aria-label="Mes siguiente" disabled={valor >= ultimo} onClick={() => onCambio(Contable.moverMes(valor, 1))} className={boton}><ChevronRight className="size-5" aria-hidden="true" /></button>
    </div>
  );
}

// Lo anotado de un tipo: del mes, o lo que falta cobrar o pagar de todos los meses. Lo más nuevo, primero
export function elegidas(cuentas, tipo, mes, soloDeuda) {
  return (soloDeuda ? Object.keys(cuentas) : [mes]).flatMap((k) => (cuentas[k] || []).filter((e) => e.tipo === tipo && (!soloDeuda || e.debe)).map((e) => ({ ...e, mes: k })))
    .map((e, i) => [e, i]).sort(([a, i], [b, j]) => (b.fecha || b.mes).localeCompare(a.fecha || a.mes) || j - i).map(([e]) => e);
}

const ICONO = 'grid size-10 place-items-center rounded-lg text-ink-2 cursor-pointer';
export function Anotaciones({ lista, vacio, onSaldar, onEditar, onQuitar, onVer, detalle }) {
  if (!lista.length) return <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-ink-2">{vacio}</p>;
  return (
    <ul className="grid divide-y divide-line">
      {lista.map((e) => {
        const de = e.tipo + ' de ' + exacto(e.monto);
        return (
          <li key={e.id} className="grid grid-cols-[2.6rem_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5">
            <span className="text-center text-sm leading-tight text-ink-2">{e.fecha ? <><b className="block text-base text-ink">{partes(e.fecha)[2]}</b>{MESES_CORTOS[partes(e.fecha)[1] - 1]}</> : '–'}</span>
            <span className="min-w-0 leading-tight">
              <strong className="block truncate">{e.nota || (e.tipo === 'venta' ? 'Venta' : Contable.GASTOS[e.gasto] || 'Compra')}</strong>
              <span className="text-sm text-ink-2">{e.resta ? 'Nota de crédito' : detalle?.(e) || COMP[e.comprobante]}</span>
            </span>
            <span className="text-right font-bold whitespace-nowrap">{e.resta ? '− ' : ''}{exacto(e.monto)}</span>
            <span className="col-span-2 col-start-2 flex flex-wrap items-center justify-end gap-1">
              {e.debe && <span className="mr-auto flex flex-wrap items-center gap-2"><b className="text-sm text-warn">{e.tipo === 'venta' ? 'Te lo debe' : 'Lo debes'}</b><Boton variante="suave" chico ancho={false} onClick={() => onSaldar(e)}>{e.tipo === 'venta' ? 'Ya me pagó' : 'Ya lo pagué'}</Boton></span>}
              {e.doc ? <button type="button" onClick={() => onVer(e)} className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg px-2 text-sm font-bold text-brand hover:bg-surface-2"><FileText className="size-4" aria-hidden="true" />Ver</button> : (
                <>
                  <button type="button" onClick={() => onEditar(e)} aria-label={'Corregir ' + de} className={cx(ICONO, 'hover:bg-surface-2 hover:text-ink')}><Pencil className="size-4" aria-hidden="true" /></button>
                  <button type="button" onClick={() => onQuitar(e)} aria-label={'Borrar ' + de} className={cx(ICONO, 'hover:bg-danger-soft hover:text-danger')}><Trash2 className="size-4" aria-hidden="true" /></button>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

// Excel con punto y coma; el primer carácter es para que lea bien las tildes
export const bajarExcel = (nombre, columnas, filas) => descargar(nombre + '.csv', '﻿' + Y.crearCSV(columnas.map(([clave, titulo]) => ({ clave, titulo })), filas), 'text/csv;charset=utf-8');
