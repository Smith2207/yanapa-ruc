'use client';
// Cómo se elige la respuesta de una pregunta libre: conceptos, pesos y el documento que gana.
import { useState } from 'react';
import { motion } from 'motion/react';
import { asistente } from '@/lib/datos';
import { miles } from '@/lib/util';
import { Fuente, cx, suave } from './ui';
import { Encabezado } from './Inteligencia';

const EJEMPLOS = ['Un cliente quiere factura y yo estoy en el RUS', 'Se me pasó la fecha de declarar', '¿Cómo preparo un ceviche?'];

export default function IaBuscador() {
  const [q, setQ] = useState(EJEMPLOS[0]);
  const b = asistente.buscar(q);
  const r = asistente.responder(q);
  const lista = b.lista.slice(0, 4).filter((x) => x.puntaje > 0);
  const max = lista.length ? lista[0].puntaje : 1;
  return (
    <section id="buscador" aria-labelledby="t-buscador" className="grid scroll-mt-28 gap-8">
      <div id="t-buscador"><Encabezado titulo="Preguntas: busca, no inventa">Convierte la pregunta en conceptos, les da más peso a los que son poco comunes y elige un documento de SUNAT. Si ninguno alcanza, dice que no sabe.</Encabezado></div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="grid gap-4">
          <label htmlFor="b-texto" className="font-bold">Escribe una pregunta</label>
          <input id="b-texto" value={q} maxLength={160} autoComplete="off" onChange={(e) => setQ(e.target.value)} className="min-h-14 w-full rounded-2xl border-2 border-line bg-surface px-4 font-semibold outline-none focus:border-brand" />
          <div className="flex flex-wrap gap-2">
            {EJEMPLOS.map((e) => <button key={e} type="button" onClick={() => setQ(e)} aria-pressed={e === q} className={cx('min-h-11 rounded-full border px-4 py-2 text-left text-sm font-semibold cursor-pointer transition-colors', e === q ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface hover:border-brand hover:text-brand')}>{e}</button>)}
          </div>
          <div className="grid gap-2" aria-live="polite">
            <p>{r.texto}</p>
            <Fuente fuente={{ texto: r.fuente, url: r.url }} />
          </div>
        </div>
        <div className="grid gap-5 rounded-3xl border border-line bg-surface p-4 sm:p-6">
          <p><span className="font-bold">Conceptos que encontró:</span> {b.conceptos.length ? b.conceptos.join(', ') : 'ninguno'}</p>
          <div className="grid gap-4">
            <p className="font-bold">Documentos más parecidos</p>
            {lista.length === 0 && <p className="text-ink-2">Ningún documento de SUNAT comparte palabras con la pregunta.</p>}
            {lista.map((x, i) => {
              const gana = r.encontrado && x.f.id === r.id;
              return (
                <div key={x.f.id} className="grid gap-1.5">
                  <div className="flex items-baseline justify-between gap-4"><span className={cx(gana && 'font-bold')}>{x.f.titulo}</span><span className="text-sm text-ink-2">{miles(Math.round(x.puntaje * 10) / 10)}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-2"><motion.div className={cx('h-full rounded-full', gana ? 'bg-brand' : 'bg-ink-2/40')} initial={false} animate={{ width: (x.puntaje / max) * 100 + '%' }} transition={suave} /></div>
                  <p className="text-sm text-ink-2">{x.palabras.join(', ')}</p>
                </div>
              );
            })}
          </div>
          <p className="font-bold">{r.encontrado ? 'Responde con el primero.' : 'Ninguno alcanza: responde que no tiene esa información.'}</p>
        </div>
      </div>
    </section>
  );
}
