'use client';
// Modo asesor (dentro de Mi contador): varios negocios a la vez. Los datos viven solo en la página abierta.
import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Y, cronograma, motor } from '@/lib/datos';
import { cuando, descargar, fechaLarga, hoyISO, numero } from '@/lib/util';
import { Boton, Chip, Lista, Selector, Tarjeta, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import { ArrowLeft } from 'lucide-react';

const ETIQUETAS = { compras_mes: 'compras', trabajadores: 'trabajadores', activos_fijos: 'equipos', pide_factura: 'si piden factura', ventas_mes: 'ventas' };
const FALTA = { pide_factura: 'si le piden factura', compras_mes: 'las compras del mes', ventas_mes: 'las ventas del mes' };
const RIESGO = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };
const MAX = 40;
let siguienteId = 1;
const nuevo = () => ({ id: siguienteId++, alias: '', digito: '', tipo: 'natural', ventas: '', factura: '', compras: '' });

function evaluar(n) {
  const v = numero(n.ventas);
  if (v === null) return { faltan: 'las ventas del mes' };
  const hechos = { tipo_persona: n.tipo, ventas_mes: v };
  if (n.factura) hechos.pide_factura = n.factura;
  const c = numero(n.compras);
  if (c !== null) hechos.compras_mes = c;
  const r = motor.evaluar(hechos);
  if (r.estado === 'faltan') return { faltan: FALTA[r.hecho] || r.hecho };
  const lim = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;
  const riesgo = lim ? Y.riesgoDifuso(v, motor.limiteMensual(lim).mensual, 0) : null;
  let prox = null;
  if (n.digito !== '') { const f = cronograma.proximos(Number(n.digito), hoyISO(), 1); prox = f.sinDatos ? null : f.proximos[0]; }
  return { r, riesgo, proxima: prox };
}

const COLUMNAS = [
  { clave: 'negocio', titulo: 'Negocio' }, { clave: 'digito', titulo: 'Último dígito del RUC' }, { clave: 'tipo', titulo: 'Tipo' },
  { clave: 'ventas', titulo: 'Ventas al mes (S/)' }, { clave: 'factura', titulo: 'Le piden factura' }, { clave: 'compras', titulo: 'Compras al mes (S/)' },
  { clave: 'regimen', titulo: 'Régimen que le corresponde' }, { clave: 'riesgo', titulo: 'Riesgo de pasar el límite' },
  { clave: 'proxima', titulo: 'Próximo vencimiento' }, { clave: 'faltan', titulo: 'Observaciones' }
];
function fila(n, i) {
  const e = evaluar(n);
  return {
    negocio: n.alias.trim() || 'Negocio ' + (i + 1), digito: n.digito, tipo: n.tipo === 'juridica' ? 'Empresa' : 'Persona natural',
    ventas: n.ventas, factura: n.factura === 'si' ? 'Sí' : n.factura === 'no' ? 'No' : '', compras: n.compras,
    regimen: e.r ? e.r.nombre : '', riesgo: e.riesgo ? RIESGO[e.riesgo.nivel] + ' (' + Math.round(e.riesgo.usoPct) + ' % del límite)' : '',
    proxima: e.proxima ? e.proxima.fecha : '',
    faltan: e.faltan ? 'Falta: ' + e.faltan : e.r && e.r.noVerificado.length ? 'Sin verificar: ' + e.r.noVerificado.map((k) => ETIQUETAS[k] || k).join(', ') : ''
  };
}

export default function Asesor() {
  const { ir, aviso } = useApp();
  const [negocios, setNegocios] = useState(() => [nuevo()]);
  const cambiar = (id, c) => setNegocios((l) => l.map((n) => (n.id === id ? { ...n, ...c } : n)));
  const evals = negocios.map(evaluar);
  const listos = evals.filter((e) => e.r);
  const cuenta = (k) => listos.filter((e) => e.r.regimen === k).length;
  const altos = listos.filter((e) => e.riesgo && e.riesgo.nivel === 'alto').length;

  return (
    <Pantalla hero={<Hero compacto previo="Mi contador" titulo="Modo asesor" texto="Para contadores, municipalidades y cámaras de comercio: revisa varios negocios a la vez, descarga la lista y llévate cada fecha de vencimiento. Piloto gratuito." />}>
      <Lista className="grid gap-5">
        <Boton variante="fantasma" ancho={false} className="justify-self-start" onClick={() => ir('contador')}><ArrowLeft className="size-4" aria-hidden="true" />Volver a Mi contador</Boton>
        <Tarjeta titulo="Resumen">
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-6" role="status">
            {[['Evaluados', listos.length + '/' + negocios.length], ['Nuevo RUS', cuenta('NRUS')], ['RER o RMT', cuenta('RER_RMT')], ['RMT', cuenta('RMT')], ['General', cuenta('RG')], ['Riesgo alto', altos]].map(([t, v]) => (
              <div key={t} className="grid gap-0.5 rounded-2xl bg-surface-2 p-3">
                <motion.b key={String(v)} initial={{ scale: 0.8, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }} className={'font-display text-2xl font-extrabold ' + (t === 'Riesgo alto' && altos ? 'text-danger' : '')}>{v}</motion.b>
                <span className="text-xs text-ink-2">{t}</span>
              </div>
            ))}
          </div>
          <p className="text-sm text-ink-2">Los datos se quedan en este dispositivo y se borran al cerrar la página. Usa un alias para cada negocio.</p>
        </Tarjeta>

        <div className="grid gap-4">
          <AnimatePresence initial={false}>
            {negocios.map((n, i) => {
              const e = evals[i];
              const pre = 'neg' + n.id;
              return (
                <motion.section key={n.id} layout initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={resorte}
                  className="grid gap-4 rounded-3xl border border-line bg-surface p-5 shadow-suave">
                  <div className="grid gap-3 sm:grid-cols-4">
                    <div className="grid gap-1.5 sm:col-span-2">
                      <label htmlFor={pre + '-alias'} className="text-sm font-bold text-ink-2">Nombre o alias (no escribas DNI ni RUC)</label>
                      <input id={pre + '-alias'} maxLength={40} value={n.alias} placeholder="Ej.: Bodega Rosa" onChange={(x) => cambiar(n.id, { alias: x.target.value })} className="min-h-12 rounded-2xl border-2 border-line bg-surface-2 px-4 outline-none focus:border-brand" />
                    </div>
                    <Selector id={pre + '-digito'} etiqueta="Último dígito del RUC" value={n.digito} onChange={(v) => cambiar(n.id, { digito: v })} opciones={[['', 'Sin RUC aún']].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [String(d), String(d)]))} />
                    <Selector id={pre + '-tipo'} etiqueta="Tipo" value={n.tipo} onChange={(v) => cambiar(n.id, { tipo: v })} opciones={[['natural', 'Natural'], ['juridica', 'Empresa']]} />
                    {[['ventas', 'Ventas al mes (S/)'], ['compras', 'Compras al mes (S/)']].map(([k, t]) => (
                      <div key={k} className="grid gap-1.5">
                        <label htmlFor={pre + '-' + k} className="text-sm font-bold text-ink-2">{t}</label>
                        <input id={pre + '-' + k} inputMode="decimal" value={n[k]} onChange={(x) => cambiar(n.id, { [k]: x.target.value })} className="min-h-12 rounded-2xl border-2 border-line bg-surface-2 px-4 text-lg font-bold outline-none focus:border-brand" />
                      </div>
                    ))}
                    <Selector id={pre + '-factura'} etiqueta="Le piden factura" value={n.factura} onChange={(v) => cambiar(n.id, { factura: v })} opciones={[['', 'Elegir'], ['no', 'No'], ['si', 'Sí']]} />
                  </div>
                  <motion.div layout className="grid gap-1 border-t border-dashed border-line pt-3" aria-live="polite">
                    {e.faltan ? <p className="text-sm text-ink-2">Completa {e.faltan} para ver el régimen.</p> : (
                      <>
                        <p className="font-display text-xl font-extrabold">{e.r.nombre}</p>
                        {e.r.explicacion.filter((x) => x.hecho !== 'regimen')[0] && <p className="text-sm text-ink-2">{e.r.explicacion.filter((x) => x.hecho !== 'regimen')[0].texto}</p>}
                        {e.riesgo && <p className="flex flex-wrap items-center gap-2"><Chip tono={{ bajo: 'ok', medio: 'aviso', alto: 'peligro' }[e.riesgo.nivel]}>{RIESGO[e.riesgo.nivel]}</Chip><span className="text-sm">{Math.round(e.riesgo.usoPct)} % del límite con ventas estables</span></p>}
                        {e.proxima && <p>Próximo vencimiento: {fechaLarga(e.proxima.fecha)} ({cuando(e.proxima.dias).toLowerCase()})</p>}
                      </>
                    )}
                  </motion.div>
                  <div className="flex justify-end"><Boton variante="fantasma" chico ancho={false} onClick={() => setNegocios((l) => l.filter((x) => x.id !== n.id))}>Quitar este negocio</Boton></div>
                </motion.section>
              );
            })}
          </AnimatePresence>
          <Boton onClick={() => { if (negocios.length >= MAX) { aviso('Máximo ' + MAX + ' negocios'); return; } setNegocios((l) => [...l, nuevo()]); }}>Agregar otro negocio</Boton>
        </div>

        <Tarjeta titulo="Llévate la lista">
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton variante="secundario" onClick={() => { descargar('yanapa-negocios-' + hoyISO() + '.csv', '﻿' + Y.crearCSV(COLUMNAS, negocios.map(fila)), 'text/csv;charset=utf-8'); aviso('Archivo de negocios descargado'); }}>Descargar en Excel (.csv)</Boton>
            <Boton variante="secundario" onClick={() => window.print()}>Imprimir o guardar PDF</Boton>
          </div>
          <Boton variante="fantasma" onClick={() => { if (window.confirm('¿Borrar todos los negocios de esta lista?')) setNegocios([nuevo()]); }}>Borrar todos los negocios</Boton>
          <p className="text-sm text-ink-2">Cada resultado es una orientación con los datos que escribiste. El asesor responde por la recomendación a su cliente.</p>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}
