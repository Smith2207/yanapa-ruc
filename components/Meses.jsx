'use client';
// Las tareas del mes y la lista de meses declarados, cerradas hasta que se necesitan.
import { motion } from 'motion/react';
import { RELATOS, Y, cronograma, motor } from '@/lib/datos';
import { descargar, fechaSinAnio, hoyISO, mayuscula, nombreMes, nombrePeriodo, soles } from '@/lib/util';
import { Alerta, Boton, Casilla, Chip, Escuchar, Fuente, cx, suave, useApp } from './ui';
import Acordeon from './Acordeon';
import { CalendarCheck, Check, ListChecks } from 'lucide-react';

export function Tareas({ reg, mes, fecha }) {
  const { perfil } = useApp();
  const sire = motor.plazoSire(mes, fecha && reg !== 'NRUS' ? cronograma.fechaRegistros(perfil.digito, mes) : null, hoyISO());
  const t = motor.tareas(reg, fecha ? fechaSinAnio(fecha) : null, sire.texto, motor.tasaIgv(perfil.reducido, mes));
  const marcadas = perfil.tareas[mes] || [];
  const cerrada = (i) => !!perfil.estados[mes] && t.cierre[i]; // al pagar el mes, las de declarar quedan hechas
  const hecha = (i) => cerrada(i) || marcadas.includes(t.ids[i]);
  const n = t.ids.filter((_, i) => hecha(i)).length;
  return (
    <Acordeon Icono={ListChecks} titulo={'Tareas de ' + nombreMes(mes)} detalle={n === t.ids.length ? 'Todas hechas' : n + ' de ' + t.ids.length + ' hechas'}>
      <div className="grid gap-2">
        {t.items.map((x, i) => (
          <Casilla key={t.ids[i]} checked={hecha(i)} disabled={cerrada(i)} onChange={(v) => perfil.delMes('tareas', mes, (l) => { const s = (l || []).filter((k) => k !== t.ids[i]).concat(v ? [t.ids[i]] : []); return s.length ? s : null; })}>{x}</Casilla>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><Fuente fuente={t.fuente} /><Escuchar texto={() => RELATOS.tareas({ mes: nombreMes(mes), pendientes: t.items.filter((_, i) => !hecha(i)) })} /></div>
    </Acordeon>
  );
}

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
