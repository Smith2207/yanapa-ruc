'use client';
// Sistema experto paso a paso: el árbol de reglas que el motor probó, en el orden en que lo hizo.
import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useInView, useReducedMotion } from 'motion/react';
import { ArrowLeft, ArrowRight, Check, CornerDownRight, Minus, Pause, Play, Target, X } from 'lucide-react';
import { Y, motor } from '@/lib/datos';
import { casos, entrevistar } from '@/lib/datosIA';
import { soles } from '@/lib/util';
import { Boton, Segmentado, cx, suave } from './ui';
import { Encabezado } from './Inteligencia';

const NOMBRE = {
  tipo_persona: 'Tipo de negocio', ventas_mes: 'Ventas al mes', ventas_anual: 'Ventas al año', compras_mes: 'Compras al mes', compras_anual: 'Compras al año',
  pide_factura: 'Le piden factura', activos_fijos: 'Valor de sus equipos', trabajadores: 'Personas por turno', nrus_ok: 'Entra al Nuevo RUS', rer_ok: 'Entra al RER'
};
const META = { regimen: '¿Qué régimen le toca?', nrus_ok: '¿Entra al Nuevo RUS?', rer_ok: '¿Entra al RER?' };
const LOGRO = {
  nrus_ok: { si: 'Sí entra al Nuevo RUS', no: 'No entra al Nuevo RUS' },
  rer_ok: { si: 'Sí entra al RER', no: 'No entra al RER', posible: 'Puede entrar al RER: faltan datos que la persona no sabe' }
};
const VALOR = { natural: 'persona natural', juridica: 'empresa', si: 'sí', no: 'no', posible: 'posible' };
const SINGULAR = { activos_fijos: 1 };

// La condición de una regla, dicha como pregunta
function pregunta(c) {
  if (META[c.hecho]) return META[c.hecho];
  if (c.hecho === 'tipo_persona') return c.ref === 'juridica' ? '¿Es una empresa?' : '¿Es persona natural?';
  if (c.hecho === 'pide_factura') return c.ref === 'si' ? '¿Le piden factura?' : '¿Vende sin que le pidan factura?';
  const uno = SINGULAR[c.hecho];
  return '¿' + NOMBRE[c.hecho] + ' ' + (c.op === '>' ? (uno ? 'pasa de ' : 'pasan de ') : uno ? 'llega hasta ' : 'llegan hasta ') + valor(c.hecho, c.ref) + '?';
}

function valor(hecho, v) {
  if (v === null || v === undefined) return 'no sabe';
  if (Array.isArray(v)) return v.map((x) => VALOR[x] || x).join(' o ');
  if (typeof v === 'number') return hecho === 'trabajadores' ? String(v) : soles(v);
  return VALOR[v] || v;
}

function Condicion({ c }) {
  return (
    <span>
      {pregunta(c)}{' '}
      <span className={cx('font-bold', c.ok === true ? 'text-ok' : c.ok === false ? 'text-ink-2' : 'text-warn')}>{c.ok === null ? 'No sabe' : META[c.hecho] ? VALOR[c.valor].replace(/^./, (x) => x.toUpperCase()) : (c.ok ? 'Sí' : 'No') + (typeof c.valor === 'number' ? ', ' + valor(c.hecho, c.valor) : '')}</span>
    </span>
  );
}

const SANGRIA = ['', 'pl-5 sm:pl-8', 'pl-10 sm:pl-16', 'pl-14 sm:pl-24'];

function Paso({ p, ultimo }) {
  const ref = useRef(null);
  useEffect(() => {
    // Solo se mueve la lista, nunca la página
    const caja = ref.current?.parentElement;
    if (ultimo && caja && caja.scrollHeight > caja.clientHeight) caja.scrollTo({ top: ref.current.offsetTop - caja.clientHeight + ref.current.offsetHeight + 24, behavior: 'smooth' });
  }, [ultimo]);
  let Icono = Target, tono = 'text-brand', cuerpo;
  if (p.tipo === 'meta') cuerpo = <strong className="text-lg">{META[p.hecho]}</strong>;
  if (p.tipo === 'abre') {
    Icono = CornerDownRight;
    cuerpo = <span><Regla id={p.regla.id} /> Para usarla, primero hay que saber: <strong>{META[p.hecho]}</strong></span>;
  }
  if (p.tipo === 'regla') {
    Icono = p.ok ? Check : p.regla.condiciones.some((c) => c.ok === null) ? Minus : X;
    tono = p.ok ? 'text-ok' : 'text-ink-2';
    cuerpo = (
      <span className="grid gap-1">
        {p.regla.porDefecto ? <span><Regla id={p.regla.id} /> Ninguna regla anterior se cumplió.</span>
          : p.regla.condiciones.map((c, i) => <span key={i}>{i === 0 && <Regla id={p.regla.id} />} <Condicion c={c} /></span>)}
        {p.ok && p.regla.texto && <span className="font-semibold">{p.regla.texto}</span>}
        {p.ok && p.regla.norma && <a href={p.regla.norma.url} target="_blank" rel="noopener noreferrer" className="justify-self-start text-sm">{p.regla.norma.texto}</a>}
      </span>
    );
  }
  if (p.tipo === 'logro') {
    Icono = Check; tono = 'text-brand';
    cuerpo = <strong className={p.nivel === 0 ? 'text-xl' : ''}>{p.nivel === 0 ? 'Le toca: ' + motor.datos.regimenes[p.valor].nombre : LOGRO[p.hecho][p.valor]}</strong>;
  }
  return (
    <motion.li ref={ref} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={suave} className={SANGRIA[Math.min(p.nivel, 3)]}>
      <div className={cx('flex items-start gap-3 rounded-xl px-3 py-2', p.tipo === 'regla' && p.ok && 'bg-ok-soft', p.tipo === 'logro' && 'bg-brand-soft')}>
        <Icono className={cx('mt-1 size-[1.15rem] shrink-0', tono)} strokeWidth={2.5} aria-hidden="true" />
        <div className="min-w-0">{cuerpo}</div>
      </div>
    </motion.li>
  );
}

const Regla = ({ id }) => <span className="mr-1 whitespace-nowrap text-sm font-bold text-ink-2">Regla {id}.</span>;

export default function IaExperto() {
  const reduce = useReducedMotion();
  const [id, setId] = useState('artesano');
  const caso = casos.regimen.find((c) => c.id === id);
  const { pasos, preguntadas, hechos } = useMemo(() => {
    const e = entrevistar(caso.hechos);
    // La meta interna ya la anuncia el paso anterior ("primero hay que saber…")
    return { pasos: Y.pasosDelArbol(e.r.arbol).filter((p) => p.tipo !== 'meta' || p.nivel === 0), preguntadas: e.preguntadas, hechos: e.hechos };
  }, [caso]);
  const [n, setN] = useState(1);
  const [corre, setCorre] = useState(false);
  const caja = useRef(null);
  const visto = useInView(caja, { once: true, amount: 0.3 });
  useEffect(() => { if (reduce) setN(99); }, [reduce]);

  useEffect(() => { if (visto && !reduce) setCorre(true); }, [visto, reduce]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!corre) return undefined;
    if (n >= pasos.length) { setCorre(false); return undefined; }
    const t = setTimeout(() => setN((x) => x + 1), 1100);
    return () => clearTimeout(t);
  }, [corre, n, pasos.length]);

  const elegir = (nuevo) => { setId(nuevo); setN(reduce ? 99 : 1); setCorre(!reduce); };
  const total = Object.keys(motor.datos.preguntas).length;
  const hasta = Math.min(n, pasos.length);

  return (
    <section id="experto" aria-labelledby="t-experto" className="grid scroll-mt-28 items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
      <div className="grid gap-6">
        <div id="t-experto"><Encabezado nivel="h1" titulo="Cómo decide Yanapa RUC">Parte de la meta, «¿qué régimen le toca?», y retrocede por las reglas de SUNAT hasta los datos del negocio. Se llama encadenamiento hacia atrás.</Encabezado></div>
        <Segmentado etiqueta="Elige un negocio" valor={id} onCambio={elegir} opciones={casos.regimen.map((c) => [c.id, c.titulo])} />
        <div className="grid gap-2">
          <p className="font-semibold">{caso.detalle}.</p>
          <dl className="grid">
            {preguntadas.map((h) => (
              <div key={h} className="flex items-baseline justify-between gap-4 border-b border-line py-2">
                <dt className="text-ink-2">{NOMBRE[h]}</dt><dd className={cx('font-bold', hechos[h] === null && 'text-warn')}>{valor(h, hechos[h])}</dd>
              </div>
            ))}
          </dl>
          <p className="text-sm text-ink-2">Le hizo {preguntadas.length} de {total} preguntas posibles{preguntadas.length < total ? ': las demás no cambiaban la respuesta.' : '.'}</p>
        </div>
      </div>
      <div ref={caja} className="grid gap-4">
        <ol aria-label="Razonamiento paso a paso" className="relative grid max-h-[62vh] min-h-[24rem] content-start gap-1 overflow-y-auto overscroll-contain rounded-3xl border border-line bg-surface p-3 sm:p-5" tabIndex={0}>
          {pasos.slice(0, hasta).map((p, i) => <Paso key={id + i} p={p} ultimo={i === hasta - 1 && n > 1} />)}
        </ol>
        <div className="flex flex-wrap items-center gap-2">
          <Boton ancho={false} variante="secundario" aria-label="Paso anterior" disabled={hasta <= 1} onClick={() => { setCorre(false); setN(Math.max(1, hasta - 1)); }}><ArrowLeft className="size-5" aria-hidden="true" /></Boton>
          <Boton ancho={false} variante="secundario" aria-label="Paso siguiente" disabled={hasta >= pasos.length} onClick={() => { setCorre(false); setN(hasta + 1); }}><ArrowRight className="size-5" aria-hidden="true" /></Boton>
          <Boton ancho={false} onClick={() => { if (hasta >= pasos.length) setN(1); setCorre(!corre); }}>
            {corre ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}{corre ? 'Pausar' : hasta >= pasos.length ? 'Ver de nuevo' : 'Continuar'}
          </Boton>
          {hasta < pasos.length && <Boton ancho={false} variante="fantasma" onClick={() => { setCorre(false); setN(pasos.length); }}>Ver todo</Boton>}
          <span className="ml-auto text-sm text-ink-2">Paso {hasta} de {pasos.length}</span>
        </div>
      </div>
    </section>
  );
}
