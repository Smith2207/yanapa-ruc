'use client';
/* «Mis ingresos»: la persona cuenta cómo gana dinero, con sus palabras o tocando botones, y Yanapa la va guiando.
 * Detrás está lib/ingresos.js: un sistema experto que con cada dato saca conclusiones y pregunta lo que falta.
 * Nada de esto se guarda ni sale del dispositivo. */
import { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { BrainCircuit, Check, RotateCcw } from 'lucide-react';
import { motor } from '@/lib/datos';
import { numero, soles } from '@/lib/util';
import Ingresos from '@/lib/ingresos';
import datos from '@/data/ingresos.json';
import { useMemoria } from '@/lib/memoria';
import { Boton, Campo, Fuente, Tarjeta, cx, suave, useApp } from './ui';
import { Encabezado } from './Pantalla';

const UIT = motor.constantes.uit;
const VACIO = { h: { fuentes: [] }, charla: [] };
const ETIQUETA = { honorarios_mes: 'Recibos al mes', planilla_mes: 'Planilla al mes', alquiler_mes: 'Alquiler al mes', empresa_paga: 'Te paga una empresa', importa_veces: 'Importas', frontera: 'Zona de frontera' };
const valor = (k, v) => (typeof v === 'number' ? soles(v) : v === true ? 'Sí' : v === false ? 'No' : v === 'seguido' ? 'Seguido, para vender' : v === 'pocas' ? 'De vez en cuando' : String(v));

export default function Situacion() {
  const { wizard, ir } = useApp();
  const [s, setS] = useMemoria('situacion', VACIO);
  const [texto, setTexto] = useState('');
  const [monto, setMonto] = useState('');
  const [elegidas, setElegidas] = useState([]);
  const fin = useRef(null);
  // Si ya respondió sobre su negocio, el régimen sale del sistema experto de «Mi régimen»
  const r = motor.inferir(wizard.hechos), h = { ...s.h, ...(r.estado === 'completo' ? { negocio: { regimen: r.regimen, nombre: r.nombre } } : {}) };
  const res = Ingresos.evaluar(h, datos, UIT), p = res.pregunta;
  useEffect(() => { fin.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [s.charla.length]);

  const sumar = (dicho, cambio, entendi) => setS((x) => {
    const n = { ...x.h, ...cambio, fuentes: [...new Set((x.h.fuentes || []).concat(cambio.fuentes || []))] };
    return { h: n, charla: x.charla.concat({ id: Date.now() + Math.random(), yo: dicho, entendi }) };
  });
  const contar = (e) => {
    e.preventDefault();
    const t = texto.trim();
    if (!t) return;
    const x = Ingresos.entender(t), nuevas = x.fuentes.filter((k) => !(s.h.fuentes || []).includes(k));
    const partes = nuevas.map((k) => Ingresos.TIPOS[k].toLowerCase()).concat(Object.keys(ETIQUETA).filter((k) => x[k] != null).map((k) => ETIQUETA[k].toLowerCase() + ': ' + valor(k, x[k])));
    sumar(t, x, partes.length ? 'Entendí: ' + partes.join('; ') + '.' : 'No encontré algo nuevo en eso. Prueba con los botones de abajo.');
    setTexto('');
  };
  const responder = (v, dicho) => { sumar(dicho, { [p.id]: v }, null); setMonto(''); };
  const elegir = () => { sumar(elegidas.map((k) => Ingresos.TIPOS[k]).join(', '), { fuentes: elegidas }, null); setElegidas([]); };

  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Todos tus ingresos" texto="Cuéntame cómo ganas dinero, aunque sea de varias formas. Te digo qué te toca en cada una y cómo se cruzan.">
        {(s.charla.length > 0 || s.h.fuentes.length > 0) && <Boton variante="fantasma" chico ancho={false} onClick={() => setS(VACIO)}><RotateCcw className="size-4" aria-hidden="true" />Empezar de nuevo</Boton>}
      </Encabezado>
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Tarjeta className="lg:sticky lg:top-24">
          <div className="grid gap-3" aria-live="polite">
            <p className="max-w-[94%] rounded-3xl rounded-bl-lg border border-line bg-surface px-4 py-3">Hola. Puedes escribirlo como lo dirías, por ejemplo: «importo de China y también doy servicios con recibos a una empresa, unos 3 500 al mes».</p>
            {s.charla.map((m) => (
              <motion.div key={m.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={suave} className="grid gap-2">
                <p className="max-w-[88%] justify-self-end rounded-3xl rounded-br-lg bg-brand px-4 py-3 font-semibold text-brand-ink">{m.yo}</p>
                {m.entendi && <p className="max-w-[94%] rounded-3xl rounded-bl-lg border border-line bg-surface px-4 py-3">{m.entendi}</p>}
              </motion.div>
            ))}
            {p && <p className="max-w-[94%] rounded-3xl rounded-bl-lg border border-line bg-surface px-4 py-3 font-bold">{p.texto}</p>}
            <div ref={fin} />
          </div>
          {p?.tipo === 'varias' && (
            <div className="grid gap-2">
              <div role="group" aria-label={p.texto} className="grid gap-2">
                {p.opciones.map(([k, t]) => <button key={k} type="button" aria-pressed={elegidas.includes(k)} onClick={() => setElegidas((l) => (l.includes(k) ? l.filter((x) => x !== k) : l.concat(k)))} className={cx('flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 text-left font-bold cursor-pointer transition-colors', elegidas.includes(k) ? 'border-brand bg-brand-soft' : 'border-line bg-surface hover:border-brand/50')}><span className={cx('grid size-6 shrink-0 place-items-center rounded-lg border-2', elegidas.includes(k) ? 'border-brand bg-brand text-brand-ink' : 'border-line')} aria-hidden="true">{elegidas.includes(k) && <Check className="size-4" strokeWidth={3} />}</span>{t}</button>)}
              </div>
              <Boton disabled={!elegidas.length} onClick={elegir}>Listo</Boton>
            </div>
          )}
          {p?.tipo === 'monto' && (
            <form onSubmit={(e) => { e.preventDefault(); const v = numero(monto); if (v > 0) responder(v, soles(v)); }} className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
              <Campo id="si-monto" etiqueta="Monto al mes" prefijo="S/" inputMode="decimal" placeholder="0" value={monto} onChange={(e) => setMonto(e.target.value)} />
              <Boton type="submit" ancho={false} disabled={!(numero(monto) > 0)}>Listo</Boton>
            </form>
          )}
          {p?.tipo === 'sino' && <div className="grid gap-2 sm:grid-cols-2">{p.opciones.map(([v, t]) => <Boton key={String(v)} variante="secundario" onClick={() => responder(v, t)}>{t}</Boton>)}</div>}
          {p?.tipo === 'regimen' && <Boton onClick={() => ir('regimen')}>Responder sobre mi negocio</Boton>}
          <form onSubmit={contar} className="grid gap-1.5 border-t border-line pt-4">
            <label htmlFor="si-texto" className="font-bold">{p ? 'O cuéntamelo con tus palabras' : 'Cuéntame algo más'}</label>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input id="si-texto" value={texto} maxLength={300} autoComplete="off" placeholder="También alquilo un cuarto en 600" onChange={(e) => setTexto(e.target.value)} className="min-h-14 w-full min-w-0 rounded-2xl border-2 border-line bg-surface px-4 font-semibold outline-none focus:border-brand" />
              <Boton type="submit" ancho={false} disabled={!texto.trim()}>Enviar</Boton>
            </div>
          </form>
        </Tarjeta>

        <div className="grid min-w-0 grid-cols-1 gap-5">
          {Object.keys(ETIQUETA).some((k) => h[k] != null) && (
            <Tarjeta titulo="Lo que sé de ti">
              <ul className="flex flex-wrap gap-2">
                {h.fuentes.map((k) => <li key={k} className="rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand">{Ingresos.TIPOS[k]}</li>)}
                {Object.keys(ETIQUETA).filter((k) => h[k] != null).map((k) => <li key={k} className="rounded-full bg-surface-2 px-3 py-1 text-sm"><b>{ETIQUETA[k]}:</b> {valor(k, h[k])}</li>)}
                {h.negocio && <li className="rounded-full bg-surface-2 px-3 py-1 text-sm"><b>Régimen:</b> {h.negocio.nombre}</li>}
              </ul>
            </Tarjeta>
          )}
          {res.cruces.length > 0 && (
            <Tarjeta titulo="Cómo se cruzan" className="border-warn/50">
              <ul className="grid gap-2">{res.cruces.map((t) => <li key={t} className="flex gap-2"><BrainCircuit className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden="true" />{t}</li>)}</ul>
            </Tarjeta>
          )}
          {res.conclusiones.length ? res.conclusiones.map((c, i) => (
            <Tarjeta key={c.titulo + i} titulo={c.titulo}>
              <ul className="grid list-disc gap-2 pl-5 marker:text-brand">{c.puntos.map((t) => <li key={t}>{t}</li>)}</ul>
              <p className="text-sm text-ink-2"><b>Regla:</b> {c.regla}</p>
              {c.fuente && <Fuente fuente={c.fuente} />}
            </Tarjeta>
          )) : (
            <Tarjeta>
              <p className="text-ink-2">Aquí van apareciendo tus obligaciones, una por cada forma en que ganas dinero, con la regla y la fuente de SUNAT.</p>
              <p className="text-sm text-ink-2">Es un sistema experto: con cada cosa que me cuentas revisa sus reglas y te pregunta solo lo que le falta.</p>
            </Tarjeta>
          )}
        </div>
      </div>
    </div>
  );
}
