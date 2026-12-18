'use client';
// Los meses declarados y cuánto va del límite del año, cerrados hasta que se necesitan.
import { motion } from 'motion/react';
import { Y, motor } from '@/lib/datos';
import { descargar, hoyISO, mayuscula, nombrePeriodo, soles } from '@/lib/util';
import { Alerta, Boton, Chip, cx, suave, useApp } from './ui';
import Acordeon from './Acordeon';
import { CalendarCheck, Check } from 'lucide-react';

const COLUMNAS = [
  { clave: 'mes', titulo: 'Mes' }, { clave: 'ventas', titulo: 'Ventas (S/)' }, { clave: 'compras', titulo: 'Compras (S/)' },
  { clave: 'igv', titulo: 'IGV a pagar (S/)' }, { clave: 'renta', titulo: 'Renta (S/)' }, { clave: 'total', titulo: 'Total a SUNAT (S/)' },
  { clave: 'estado', titulo: 'Estado' }, { clave: 'fecha', titulo: 'Marcado el' }
];

export function Historial({ negocio, anio, onElegir }) {
  const { perfil, aviso } = useApp();
  const meses = motor.resumenMeses(negocio, perfil.estados);
  if (!meses.length) return null;
  const pagados = meses.filter((m) => m.pagado).length;
  const a = motor.acumulado(negocio, anio);
  const pct = a.pct == null ? null : Math.round(a.pct);
  const bajar = () => {
    const filas = meses.map((m) => ({ mes: nombrePeriodo(m.clave), ventas: m.ventas ?? '', compras: m.compras ?? '', igv: m.igv ?? '', renta: m.renta ?? '', total: m.total ?? '', estado: m.pagado ? 'Declarado y pagado' : 'Pendiente', fecha: m.fecha || '' }));
    descargar('yanapa-mis-meses-' + hoyISO() + '.csv', '﻿' + Y.crearCSV(COLUMNAS, filas), 'text/csv;charset=utf-8');
    aviso('Archivo descargado');
  };
  return (
    <Acordeon Icono={CalendarCheck} titulo="Mis meses" detalle={meses.length + (meses.length === 1 ? ' mes' : ' meses') + ' · ' + (pagados ? pagados + (pagados === 1 ? ' pagado' : ' pagados') : 'ninguno pagado')}>
      <div className="grid divide-y divide-line rounded-2xl border border-line">
        {meses.map((m) => (
          <button key={m.clave} type="button" onClick={() => onElegir(m.clave)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-surface-2 cursor-pointer">
            <span className="font-bold">{mayuscula(nombrePeriodo(m.clave))}</span>
            <span className="flex items-center gap-2">{m.total != null && <span>{soles(m.total)}</span>}<Chip tono={m.pagado ? 'ok' : 'aviso'}>{m.pagado ? <><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />Pagado</> : 'Pendiente'}</Chip></span>
          </button>
        ))}
      </div>
      {a.limite && a.meses > 0 && (
        <div className="grid gap-1.5">
          <p className="text-sm">Ventas anotadas de {anio}{negocio.reg === 'NRUS' ? '' : ' (sin IGV)'}: <strong>{soles(a.ventas)}</strong>, el {pct}&nbsp;% del límite del año ({soles(a.limite)}).</p>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true"><motion.span className={cx('block h-full rounded-full', pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warn' : 'bg-ok-solid')} initial={false} animate={{ width: Math.min(100, Math.max(2, pct)) + '%' }} transition={suave} /></span>
          {pct >= 100 && <Alerta tono="peligro">Pasaste el límite del año. Revisa tu régimen con un contador.</Alerta>}
        </div>
      )}
      <Boton variante="suave" chico className="min-h-12" onClick={bajar}>Descargar en Excel</Boton>
    </Acordeon>
  );
}
