'use client';
// Cómo aprende de las anotaciones: se le enseña una palabra y cambia su respuesta. Lo enseñado aquí se borra al salir.
import { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import Aprende from '@/lib/aprende';
import Contable from '@/lib/contable';
import { Boton, cx, suave } from './ui';
import { Encabezado } from './Inteligencia';

const EJEMPLOS = ['Flete a Juliaca', 'Feria de Ilave', 'Alquiler del puesto'];

export default function IaAprende() {
  const [nota, setNota] = useState(EJEMPLOS[1]);
  const [ensenado, setEnsenado] = useState([]);
  const m = useMemo(() => Aprende.entrenar(ensenado), [ensenado]);
  const r = Aprende.adivinar(m, nota);
  return (
    <section id="aprende" aria-labelledby="t-aprende" className="grid scroll-mt-28 gap-8">
      <div id="t-aprende"><Encabezado titulo="Aprende de cada negocio">Cada compra que anotas es un ejemplo. Con esas palabras calcula la probabilidad de cada tipo de gasto (Bayes ingenuo). Enséñale uno y mira cómo cambia.</Encabezado></div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="grid gap-4">
          <label htmlFor="a-texto" className="font-bold">¿Qué compraste?</label>
          <input id="a-texto" value={nota} maxLength={40} autoComplete="off" onChange={(e) => setNota(e.target.value)} className="min-h-14 w-full rounded-2xl border-2 border-line bg-surface px-4 font-semibold outline-none focus:border-brand" />
          <div className="flex flex-wrap gap-2">
            {EJEMPLOS.map((e) => <button key={e} type="button" onClick={() => setNota(e)} aria-pressed={e === nota} className={cx('min-h-11 rounded-full border px-4 py-2 text-sm font-semibold cursor-pointer', e === nota ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface hover:border-brand hover:text-brand')}>{e}</button>)}
          </div>
          <div className="grid gap-2">
            <p className="font-bold" id="a-ensena">Enséñale: esto es…</p>
            <div className="flex flex-wrap gap-2" role="group" aria-labelledby="a-ensena">
              {Object.entries(Contable.GASTOS).map(([k, t]) => <Boton key={k} variante="suave" chico ancho={false} disabled={!nota.trim()} onClick={() => setEnsenado((l) => l.concat({ nota, gasto: k }))}>{t}</Boton>)}
            </div>
          </div>
        </div>
        <div className="grid gap-5 rounded-3xl border border-line bg-surface p-4 sm:p-6">
          <p className="font-bold" aria-live="polite">{!r ? 'No conoce esas palabras. No adivina: espera un ejemplo.' : r.seguro ? 'Cree que es «' + Contable.GASTOS[r.gasto] + '», por la palabra «' + r.palabra + '».' : 'Duda: ninguna opción llega a 60 %, así que no llena el dato.'}</p>
          <div className="grid gap-4">
            {Aprende.CLASES.map((k) => {
              const p = r ? r.lista.find((x) => x.gasto === k).p : 0;
              return (
                <div key={k} className="grid gap-1.5">
                  <div className="flex justify-between gap-4"><span className={cx(r && r.gasto === k && 'font-bold')}>{Contable.GASTOS[k]}</span><span className="text-sm text-ink-2">{r ? Math.round(p * 100) + ' %' : '–'}</span></div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-surface-2"><motion.div className={cx('h-full rounded-full', r && r.gasto === k ? 'bg-brand' : 'bg-ink-2/40')} initial={false} animate={{ width: p * 100 + '%' }} transition={suave} /></div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
            <span>{ensenado.length ? 'Le enseñaste ' + (ensenado.length === 1 ? '1 ejemplo' : ensenado.length + ' ejemplos') + '.' : 'Todavía no le enseñaste nada.'}</span>
            {ensenado.length > 0 && <button type="button" onClick={() => setEnsenado([])} className="min-h-11 cursor-pointer font-bold text-brand underline underline-offset-4">Que lo olvide</button>}
          </div>
        </div>
      </div>
    </section>
  );
}
