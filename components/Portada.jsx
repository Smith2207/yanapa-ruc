'use client';
// La página de entrada: en qué ayuda Yanapa, gratis y sin cuenta. Después, el sistema para quien quiera llevar sus cuentas.
import Link from 'next/link';
import { BrainCircuit, CalendarDays, Layers, ChevronRight, Dna, Gauge, GitBranch, Users, MessageCircleQuestion, Network, NotebookPen, Package, ReceiptText, Scale, TrendingUp } from 'lucide-react';
import { Boton, cx, useApp } from './ui';
import { Tarjetas } from './Planes';

const AYUDAS = [
  ['situacion', Layers, 'Tengo varios ingresos', 'Negocio, recibos, planilla, alquiler o importaciones.'],
  ['regimen', Scale, '¿Qué régimen me toca?', 'Unas preguntas y te digo cuál, y por qué.'],
  ['fechas', CalendarDays, '¿Cuándo pago?', 'Con el último número de tu RUC.'],
  ['preguntar', MessageCircleQuestion, 'Tengo una pregunta', 'Te contesto con lo que dice SUNAT.']
];
const SISTEMA = [
  [ReceiptText, 'Vende', 'Haces la boleta o la factura y se anota sola.'],
  [Package, 'Controla', 'Sabes qué te queda, quién te debe y cuánto ganas.'],
  [NotebookPen, 'Declara', 'Tu declaración del mes ya está preparada.']
];

// Las técnicas del curso de inteligencia artificial que usa Yanapa, y para qué
const TECNICAS = [
  [Scale, 'Sistema experto', 'Decide tu régimen con las reglas de SUNAT, hacia atrás desde la meta.'],
  [Gauge, 'Lógica difusa', 'Mide qué tan cerca estás de tu límite, antes de pasarlo.'],
  [Network, 'Red neuronal', 'Aprende de tus meses y pronostica cuánto venderás.'],
  [TrendingUp, 'Regresión lineal', 'Dibuja la tendencia de tus ventas, con su ecuación.'],
  [Dna, 'Algoritmo genético', 'Busca qué comprar con tu presupuesto para ganar más.'],
  [BrainCircuit, 'Bayes ingenuo', 'Reconoce en qué gastas por las palabras que usas.'],
  [Users, 'k-means', 'Agrupa a tus clientes según cuánto y cuántas veces compran.'],
  [GitBranch, 'Árbol de decisión', 'Descubre qué tipo de venta suele terminar fiada.']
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

export default function Portada() {
  const { ir, nube, perfil, probarEjemplo } = useApp();
  const mio = perfil.activo && !perfil.demo;
  return (
    <div className="grid grid-cols-1 gap-14 py-2 sm:gap-20 sm:py-6">
      <section className="grid gap-8" aria-labelledby="po-titulo">
        <div className="grid max-w-3xl gap-3">
          <h1 id="po-titulo" className="text-[2.1rem] font-extrabold leading-[1.05] sm:text-5xl">SUNAT, explicada para tu negocio</h1>
          <p className="text-lg text-ink-2">Ayuda gratis para emprendedores de Puno. Sin cuenta y sin palabras difíciles.</p>
        </div>
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {AYUDAS.map(([vista, I, t, d], i) => (
            <li key={vista} className="grid">
              <button type="button" onClick={() => ir(vista)} className={cx('group flex min-h-24 cursor-pointer items-center gap-4 rounded-3xl border-2 p-5 text-left transition-colors md:grid md:content-start md:justify-items-start', i ? 'border-line bg-surface hover:border-brand/60' : 'border-brand bg-brand text-brand-ink hover:bg-brand-2')}>
                <I className={cx('size-8 shrink-0', i > 0 && 'text-brand')} strokeWidth={1.75} aria-hidden="true" />
                <span className="min-w-0 flex-1"><strong className="block font-display text-xl leading-tight">{t}</strong><span className={cx('leading-snug', i ? 'text-ink-2' : 'opacity-90')}>{d}</span></span>
                <ChevronRight className="size-5 shrink-0 md:hidden" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-center gap-8 lg:grid-cols-2 lg:gap-14" aria-labelledby="po-sistema">
        <div className="grid gap-6">
          <div className="grid gap-2">
            <h2 id="po-sistema" className="text-3xl font-extrabold leading-tight sm:text-4xl">¿Ya vendes? Lleva tus cuentas aquí</h2>
            <p className="text-ink-2">Un contador virtual que aprende de tu negocio.</p>
          </div>
          <ul className="grid gap-4">
            {SISTEMA.map(([I, t, d]) => <li key={t} className="flex gap-4"><I className="mt-1 size-6 shrink-0 text-brand" strokeWidth={1.75} aria-hidden="true" /><span><strong className="block">{t}</strong><span className="text-ink-2">{d}</span></span></li>)}
          </ul>
          <div className="grid gap-2 sm:flex">
            {mio ? <Boton ancho={false} onClick={() => ir('contador')}>Ir a mi negocio</Boton> : (
              <>
                <Boton ancho={false} onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta'}</Boton>
                <Boton ancho={false} variante="secundario" onClick={probarEjemplo}>Mirar un ejemplo</Boton>
              </>
            )}
          </div>
        </div>
        <Muestra />
      </section>

      <section className="grid gap-6" aria-labelledby="po-ia">
        <div className="grid max-w-3xl gap-2">
          <h2 id="po-ia" className="text-3xl font-extrabold leading-tight sm:text-4xl">Ocho técnicas de inteligencia artificial</h2>
          <p className="text-ink-2">Escritas a mano, sin modelos que inventen. Cada respuesta se puede seguir hasta su regla o sus datos.</p>
        </div>
        <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {TECNICAS.map(([I, t, d]) => <li key={t} className="flex gap-4"><span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand" aria-hidden="true"><I className="size-6" strokeWidth={1.75} /></span><span><strong className="block font-display text-lg">{t}</strong><span className="text-ink-2">{d}</span></span></li>)}
        </ul>
        <Link href="/ia" className="inline-flex min-h-11 items-center gap-1 justify-self-start font-bold">Míralas funcionar, paso a paso<ChevronRight className="size-4" aria-hidden="true" /></Link>
      </section>

      <section className="grid gap-5" aria-labelledby="po-planes">
        <h2 id="po-planes" className="text-3xl font-extrabold leading-tight sm:text-4xl">Elige cómo te ayudamos</h2>
        <Tarjetas />
      </section>
    </div>
  );
}
