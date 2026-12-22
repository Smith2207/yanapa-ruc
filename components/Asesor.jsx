'use client';
// Modo asesor (dentro de Mi contador): varios negocios a la vez. Sin cuenta, los datos viven solo en la página abierta.
import { useCallback, useRef } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AVISOS, PAPEL, Y, cronograma, motor } from '@/lib/datos';
import { cuando, descargar, fechaLarga, hoyISO, numero } from '@/lib/util';
import { useMemoria } from '@/lib/memoria';
import { Boton, Campo, Casilla, Chip, Enlace, Lista, Segmentado, Selector, Tarjeta, resorte, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { Impreso } from './Impreso';
import { Guardado } from './Cuenta';
import Acordeon from './Acordeon';
import { useCartera } from '@/lib/nube';
import { KeyRound, Plus, Trash2 } from 'lucide-react';

const ETIQUETAS = { compras_mes: 'compras', trabajadores: 'trabajadores', activos_fijos: 'equipos', pide_factura: 'si piden factura', ventas_mes: 'ventas' };
const FALTA = { pide_factura: 'si le piden factura', compras_mes: 'las compras del mes', ventas_mes: 'las ventas del mes' };
const RIESGO = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };
const MAX = 40;
let siguienteId = 1;
const nuevo = (x) => ({ alias: '', digito: '', tipo: 'natural', ventas: '', factura: '', compras: '', ...x, id: siguienteId++ });
const escrito = (n) => !!(n.alias.trim() || n.ventas || n.compras || n.digito);

// El logo, reducido a lo que se ve en papel. Devuelve null si el archivo no es una imagen
async function reducirLogo(archivo) {
  try {
    const img = await createImageBitmap(archivo);
    const e = Math.min(1, 480 / img.width, 200 / img.height), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.width * e));
    c.height = Math.max(1, Math.round(img.height * e));
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, c.width, c.height);
    const png = c.toDataURL('image/png');
    if (AVISOS.logo(png)) return png;
    x.globalCompositeOperation = 'destination-over'; // el JPG no tiene transparencia
    x.fillStyle = '#fff';
    x.fillRect(0, 0, c.width, c.height);
    return AVISOS.logo(c.toDataURL('image/jpeg', 0.85));
  } catch { return null; }
}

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
  const { ir, aviso, abrir, nube } = useApp();
  const { cuenta: conCuenta, setCuenta } = nube;
  const [negocios, setNegocios] = useMemoria('negocios', () => [nuevo()]); // en memoria; con cuenta, además se guardan
  const [logo, setLogo] = useMemoria('logo', null);
  const archivoLogo = useRef(null);
  // Lo guardado va primero; lo que ya se había escrito se agrega al final
  const alEntrar = useCallback((c) => {
    setNegocios((l) => { const suyos = c.negocios.filter(escrito).map(nuevo); return suyos.length ? suyos.concat(l.filter(escrito)).slice(0, MAX) : l; }); // cuenta vacía: se queda lo de la pantalla
    setLogo((x) => c.logo || x);
  }, [setNegocios, setLogo]);
  const vaciar = useCallback(() => { setNegocios([nuevo()]); setLogo(null); }, [setNegocios, setLogo]);
  const guardado = useCartera(nube, { negocios, logo, alEntrar, alSalir: vaciar });
  const ponerLogo = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const x = await reducirLogo(f);
    if (x) setLogo(x);
    aviso(x ? 'Tu logo saldrá en la hoja impresa' : 'No pude leer esa imagen. Prueba con un PNG o JPG');
  };
  const cambiar = (id, c) => setNegocios((l) => l.map((n) => (n.id === id ? { ...n, ...c } : n)));
  const evals = negocios.map(evaluar);
  const listos = evals.filter((e) => e.r);
  const cuenta = (k) => listos.filter((e) => e.r.regimen === k).length;
  const altos = listos.filter((e) => e.riesgo && e.riesgo.nivel === 'alto').length;

  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Mi cartera" texto={conCuenta ? 'Varios negocios a la vez. Se guarda sola en tu cuenta.' : 'Varios negocios a la vez. Sin cuenta no se guarda nada.'} volver={() => ir('contador')}>
        {conCuenta && <Guardado estado={guardado} />}
      </Encabezado>

      {/* La cartera de un vistazo: cuántos hay, en qué régimen caen y cuántos están al borde */}
      {listos.length > 0 && (
        <section aria-label="Resumen de la cartera" className="grid items-end justify-between gap-4 border-b border-line pb-6 sm:flex">
          <p className="grid leading-tight"><span className="text-ink-2">Negocios evaluados</span><strong className="font-display text-3xl font-bold">{listos.length}<span className="text-ink-2"> de {negocios.length}</span></strong></p>
          <div className="flex flex-wrap gap-2" role="status">
            {[['Nuevo RUS', cuenta('NRUS')], ['RER o RMT', cuenta('RER_RMT')], ['RMT', cuenta('RMT')], ['Régimen General', cuenta('RG')]].filter((x) => x[1]).map(([t, v]) => <Chip key={t} tono="marca">{v} en {t}</Chip>)}
            {altos > 0 && <Chip tono="peligro">{altos} con riesgo alto</Chip>}
          </div>
        </section>
      )}

      <Lista className="grid items-start gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="grid min-w-0 gap-4">
          <AnimatePresence initial={false}>
            {negocios.map((n, i) => {
              const e = evals[i];
              const pre = 'neg' + n.id;
              return (
                <motion.section key={n.id} layout initial={{ opacity: 0, y: 16, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.96 }} transition={resorte}
                  className="grid gap-4 rounded-3xl bg-surface p-5 shadow-suave ring-1 ring-borde sm:p-6">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 grid grid-cols-[minmax(0,1fr)_auto] items-end gap-x-3 gap-y-1.5">
                      <label htmlFor={pre + '-alias'} className="font-bold">Negocio {i + 1}</label>
                      <button type="button" aria-label={'Quitar el negocio ' + (i + 1)} onClick={() => setNegocios((l) => l.filter((x) => x.id !== n.id))} className="row-span-2 grid size-11 cursor-pointer place-items-center self-center rounded-full text-ink-2 hover:bg-danger-soft hover:text-danger"><Trash2 className="size-4" aria-hidden="true" /></button>
                      <input id={pre + '-alias'} maxLength={40} size={1} value={n.alias} placeholder="Ej.: Bodega Rosa" aria-describedby={pre + '-nota'} onChange={(x) => cambiar(n.id, { alias: x.target.value })} className="min-h-14 w-full min-w-0 rounded-2xl border-2 border-line bg-surface px-4 font-semibold outline-none focus:border-brand" />
                      <p id={pre + '-nota'} className="text-sm text-ink-2">No escribas DNI ni RUC.</p>
                    </div>
                    <Selector id={pre + '-digito'} etiqueta="RUC termina en" value={n.digito} onChange={(v) => cambiar(n.id, { digito: v })} opciones={[['', 'Sin RUC']].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [String(d), String(d)]))} />
                    <Selector id={pre + '-tipo'} etiqueta="Tipo" value={n.tipo} onChange={(v) => cambiar(n.id, { tipo: v })} opciones={[['natural', 'Persona'], ['juridica', 'Empresa']]} />
                    <Campo id={pre + '-ventas'} etiqueta="Ventas al mes" prefijo="S/" inputMode="decimal" placeholder="0" value={n.ventas} onChange={(x) => cambiar(n.id, { ventas: x.target.value })} />
                    <Campo id={pre + '-compras'} etiqueta="Compras al mes" prefijo="S/" inputMode="decimal" placeholder="0" value={n.compras} onChange={(x) => cambiar(n.id, { compras: x.target.value })} />
                    <div className="col-span-2 grid gap-1.5">
                      <span className="font-bold">¿Le piden factura?</span>
                      <Segmentado etiqueta="¿Le piden factura?" valor={n.factura} onCambio={(v) => cambiar(n.id, { factura: v })} opciones={[['no', 'No'], ['si', 'Sí']]} />
                    </div>
                  </div>
                  <motion.div layout className="grid gap-1 border-t border-dashed border-line pt-3" aria-live="polite">
                    {e.faltan ? <p className="text-sm text-ink-2">Completa {e.faltan} para ver el régimen.</p> : (
                      <>
                        <p className="font-display text-xl font-extrabold">{e.r.nombre}</p>
                        {e.r.explicacion.filter((x) => x.hecho !== 'regimen')[0] && <p className="text-sm text-ink-2">{e.r.explicacion.filter((x) => x.hecho !== 'regimen')[0].texto}</p>}
                        {e.riesgo && <p className="flex flex-wrap items-center gap-2"><Chip tono={{ bajo: 'ok', medio: 'aviso', alto: 'peligro' }[e.riesgo.nivel]}>{RIESGO[e.riesgo.nivel]}</Chip><span className="text-sm">{Math.round(e.riesgo.usoPct)}&nbsp;% del límite con ventas estables</span></p>}
                        {e.proxima && <p>Próximo vencimiento: {fechaLarga(e.proxima.fecha)} ({cuando(e.proxima.dias).toLowerCase()})</p>}
                        {e.proxima && (
                          <p className="flex flex-wrap items-center gap-x-4 font-bold">
                            <span className="text-sm font-semibold text-ink-2">Avisarle por</span>
                            <a className="inline-flex min-h-11 items-center" href={'https://wa.me/?text=' + encodeURIComponent(AVISOS.paraCliente(e.proxima))} target="_blank" rel="noopener noreferrer">WhatsApp</a>
                            <a className="inline-flex min-h-11 items-center" href={'mailto:?subject=' + encodeURIComponent('Tu declaración a SUNAT') + '&body=' + encodeURIComponent(AVISOS.paraCliente(e.proxima))}>correo</a>
                          </p>
                        )}
                      </>
                    )}
                  </motion.div>
                </motion.section>
              );
            })}
          </AnimatePresence>
          <Boton variante="secundario" onClick={() => { if (negocios.length >= MAX) { aviso('Máximo ' + MAX + ' negocios'); return; } setNegocios((l) => [...l, nuevo()]); }}><Plus className="size-5" aria-hidden="true" />Agregar otro negocio</Boton>
        </div>

        <div className="grid min-w-0 gap-5">
          {conCuenta ? (
            <Tarjeta titulo="Tu cuenta">
              <Casilla plana checked={conCuenta.avisar} onChange={(avisar) => setCuenta((c) => ({ ...c, avisar }))}>Avísame por correo cuando un cliente está por vencer</Casilla>
              <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => ir('cuenta')}>Ver mi cuenta</Boton>
            </Tarjeta>
          ) : conCuenta === null && <Enlace Icono={KeyRound} titulo="Guardar mi cartera" detalle="Crea tu cuenta gratis" onClick={() => ir('crear')} />}

          {listos.length > 0 && <Tarjeta titulo="Llévate la lista">
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton variante="secundario" onClick={() => { descargar('yanapa-negocios-' + hoyISO() + '.csv', '﻿' + Y.crearCSV(COLUMNAS, negocios.map(fila)), 'text/csv;charset=utf-8'); aviso('Archivo de negocios descargado'); }}>Descargar en Excel (.csv)</Boton>
            <Boton variante="secundario" onClick={() => window.print()}>Imprimir o guardar PDF</Boton>
            <Impreso hoja={PAPEL.cartera(negocios.map(fila).filter((f) => f.regimen), logo)} />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <input ref={archivoLogo} type="file" accept="image/png,image/jpeg,image/webp" onChange={ponerLogo} className="sr-only" tabIndex={-1} aria-hidden="true" />
            {logo && <img src={logo} alt="Tu logo" className="max-h-12 max-w-40 rounded-lg bg-white p-1" />}
            <Boton variante="suave" chico ancho={false} className="min-h-12" onClick={() => archivoLogo.current?.click()}>{logo ? 'Cambiar logo' : 'Poner mi logo en la hoja'}</Boton>
            {logo && <Boton variante="fantasma" chico ancho={false} onClick={() => setLogo(null)}>Quitar logo</Boton>}
          </div>
          <Boton variante="fantasma" onClick={() => { if (window.confirm('¿Borrar todos los negocios de esta lista?' + (conCuenta ? ' También se borran de tu cuenta.' : ''))) setNegocios([nuevo()]); }}>Borrar todos los negocios</Boton>
          <p className="text-sm text-ink-2">Cada resultado es una orientación con los datos que escribiste. El asesor responde por la recomendación a su cliente.</p>
          </Tarjeta>}
        </div>
      </Lista>
    </div>
  );
}
