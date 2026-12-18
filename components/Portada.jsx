'use client';
// La página de entrada: en qué ayuda Yanapa, gratis y sin cuenta. Después, el sistema para quien quiera llevar sus cuentas.
import Link from 'next/link';
import { BrainCircuit, CalendarDays, ChevronRight, Layers, MessageCircleQuestion, NotebookPen, Package, ReceiptText, Scale } from 'lucide-react';
import { useState } from 'react';
import { Boton, cx, useApp } from './ui';
import { Animacion } from './Animacion';

const AYUDAS = [
  ['situacion', Layers, 'Tengo varios ingresos', 'Te digo qué te toca'],
  ['regimen', Scale, '¿Qué régimen me toca?', 'Hasta 6 preguntas'],
  ['fechas', CalendarDays, '¿Cuándo pago?', 'Con tu RUC'],
  ['preguntar', MessageCircleQuestion, 'Tengo una pregunta', 'Te respondo con SUNAT']
];
const SISTEMA = [
  [ReceiptText, 'Vende.', 'Tu boleta se anota sola.'],
  [Package, 'Controla.', 'Qué te queda y quién te debe.'],
  [NotebookPen, 'Declara.', 'Tu declaración sale lista.']
];

// Un mes de ejemplo, dibujado con los mismos colores del sistema
function Muestra() {
  const barras = [[57, 31], [64, 34], [70, 33], [79, 40], [94, 52], [36, 14]];
  return (
    <figure className="grid gap-4 rounded-3xl border border-line bg-surface p-5 shadow-suave sm:p-6">
      <figcaption className="flex items-baseline justify-between gap-3"><strong className="text-lg">Tejidos Rosa</strong><span className="text-sm text-ink-2">Negocio de ejemplo</span></figcaption>
      <div className="grid gap-0.5"><span className="text-sm text-ink-2">Pagas a SUNAT</span><strong className="font-display text-4xl font-extrabold">S/&nbsp;1&nbsp;050</strong><span className="text-sm text-ink-2">Tu declaración está lista</span></div>
      <div className="grid h-28 grid-cols-6 items-end gap-2 border-b border-line" aria-hidden="true">
        {barras.map((b, i) => <span key={i} className="flex h-full items-end justify-center gap-[2px]">{b.map((v, j) => <i key={j} className="w-[min(38%,18px)] rounded-t-[4px]" style={{ height: v + '%', background: 'var(--serie-' + (j + 1) + ')' }} />)}</span>)}
      </div>
      <p className="flex gap-4 text-sm text-ink-2">{['Ventas', 'Compras'].map((t, i) => <span key={t} className="inline-flex items-center gap-1.5"><i className="size-3 rounded-[3px]" style={{ background: 'var(--serie-' + (i + 1) + ')' }} aria-hidden="true" />{t}</span>)}</p>
    </figure>
  );
}

// Videos cortos de cómo funciona cada ayuda: lo primero que se ve, antes de las preguntas
const VIDEOS = [['regimen', 'Régimen'], ['fechas', 'Fechas'], ['preguntar', 'Preguntas'], ['contador', 'Negocio']];
function Videos() {
  const [id, setId] = useState('regimen');
  return (
    <div className="grid gap-3 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <div className="sin-barra flex gap-2 overflow-x-auto" role="tablist" aria-label="Videos de cómo funciona">
        {VIDEOS.map(([v, t]) => (
          <button key={v} type="button" role="tab" aria-selected={id === v} onClick={() => setId(v)}
            className={cx('min-h-10 shrink-0 cursor-pointer rounded-full px-4 text-sm font-bold transition-colors', id === v ? 'bg-ink text-bg' : 'bg-surface text-ink-2 hover:text-ink')}>{t}</button>
        ))}
      </div>
      <Animacion key={id} id={id} enHoja />
    </div>
  );
}

export default function Portada() {
  const { ir, nube, perfil, probarEjemplo } = useApp();
  const mio = perfil.activo && !perfil.demo;
  return (
    <div className="grid grid-cols-1 gap-12 py-2 sm:gap-16 sm:py-6">
      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-12" aria-labelledby="po-titulo">
        <div className="grid gap-2 lg:col-start-1 lg:row-start-1">
          <h1 id="po-titulo" className="text-[2.3rem] font-bold leading-[1.05] sm:text-6xl">Tus impuestos, en simple</h1>
          <p className="text-lg text-ink-2">Gratis y sin cuenta.</p>
        </div>
        <Videos />
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-start-1 lg:row-start-2">
          {AYUDAS.map(([vista, I, t, d]) => (
            <li key={vista} className="grid">
              <button type="button" onClick={() => ir(vista)} className="group flex min-h-20 cursor-pointer items-center gap-4 rounded-2xl bg-surface p-4 text-left transition-colors hover:bg-brand-soft">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand group-hover:bg-surface" aria-hidden="true"><I className="size-5" strokeWidth={1.75} /></span>
                <span className="min-w-0 flex-1"><strong className="block font-display text-lg leading-tight">{t}</strong><span className="text-sm text-ink-2">{d}</span></span>
                <ChevronRight className="size-5 shrink-0 text-ink-2" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-center gap-6 rounded-3xl bg-surface p-5 sm:p-8 lg:grid-cols-2 lg:gap-12" aria-labelledby="po-sistema">
        <div className="grid gap-4">
          <h2 id="po-sistema" className="text-3xl font-bold leading-tight">¿Tienes un negocio?</h2>
          <ul className="grid gap-3">
            {SISTEMA.map(([I, t, d]) => <li key={t} className="flex items-center gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><I className="size-5" strokeWidth={1.75} /></span><span><strong>{t}</strong> <span className="text-ink-2">{d}</span></span></li>)}
          </ul>
          <div className="grid gap-2 sm:flex">
            {mio ? <Boton ancho={false} onClick={() => ir('contador')}>Ir a mi negocio</Boton> : (
              <>
                <Boton ancho={false} onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta gratis'}</Boton>
                <Boton ancho={false} variante="secundario" onClick={probarEjemplo}>Mirar un ejemplo</Boton>
              </>
            )}
          </div>
        </div>
        <Muestra />
      </section>

      <Link href="/ia" className="inline-flex min-h-11 items-center gap-2 justify-self-start font-bold"><BrainCircuit className="size-5 shrink-0" aria-hidden="true" />Cómo piensa Yanapa: 8 técnicas de inteligencia artificial<ChevronRight className="size-4 shrink-0" aria-hidden="true" /></Link>
    </div>
  );
}
