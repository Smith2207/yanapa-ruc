'use client';
// La entrada al sistema: qué es Yanapa, sus videos y sus dos partes (orientación gratis y contabilidad con cuenta).
import Link from 'next/link';
import { BookOpen, BrainCircuit, CalendarDays, ChevronRight, FileCheck2, Gauge, Layers, MessageCircleQuestion, Package, Play, ReceiptText, Scale, ShoppingBag } from 'lucide-react';
import { useMemo, useState } from 'react';
import { motor } from '@/lib/datos';
import { claveMes, hoyISO, mayuscula, nombreMes } from '@/lib/util';
import Contable from '@/lib/contable';
import { ejemplo } from '@/lib/ejemplo';
import { Boton, cx, useApp } from './ui';
import { Animacion } from './Animacion';
import Balance from './Balance';
import { marca } from '@/lib/marca';

/* El sistema tiene dos partes, y las dos se muestran como lo que son: módulos, no una lista de ayudas.
 * Orientación: para saber qué te toca, sin cuenta. Contabilidad: para llevar el negocio, con cuenta gratis. */
const ORIENTACION = [
  ['regimen', Scale, 'Mi régimen', 'Unas preguntas y te digo cuál te toca, con la regla de SUNAT'],
  ['fechas', CalendarDays, 'Mis fechas', 'Cuándo declaras y pagas, por el último número de tu RUC'],
  ['situacion', Layers, 'Mis ingresos', 'Negocio, recibos, planilla, alquiler o importaciones'],
  ['riesgo', Gauge, 'Mi límite', 'Cuánto te falta para tener que cambiar de régimen'],
  ['preguntar', MessageCircleQuestion, 'Mis dudas', 'Pregunta con tus palabras; te respondo con SUNAT']
];
const CONTABILIDAD = [
  [ReceiptText, 'Ventas', 'Haz la boleta o la factura y se anota sola'],
  [ShoppingBag, 'Compras y gastos', 'Cada gasto en su lugar, y el IGV que puedes descontar'],
  [Package, 'Productos', 'Cuánto te queda, cuánto ganas y qué reponer'],
  [FileCheck2, 'Impuestos del mes', 'Tu declaración armada, casilla por casilla'],
  [BookOpen, 'Reportes y libros', 'Ganancia, caja y tus libros para el contador'],
  [BrainCircuit, 'Tu IA', 'Ocho técnicas que aprenden de tu negocio']
];

// El mes pasado del negocio de ejemplo, calculado igual que en el sistema
function mesDeEjemplo() {
  const hoy = hoyISO(), n = ejemplo(hoy, motor), mes = Contable.moverMes(claveMes(hoy), -1), cuentas = { ...n.cuentas };
  Contable.fijosPendientes(n.fijos, cuentas, hoy).forEach((x) => { cuentas[x.mes] = (cuentas[x.mes] || []).concat(x.entrada); });
  return { mes, dato: Contable.mes(motor, { reg: n.regPago, cuentas, totales: n.totales, saldos: n.saldos, reducido: n.reducido }, mes) };
}

// Todos los videos cortos, como una lista de reproducción: es lo primero que se ve
const VIDEOS = [['regimen', '¿Qué régimen me toca?'], ['ruc', 'Cómo sacar tu RUC'], ['fechas', 'Cuándo se paga'], ['riesgo', 'Cuidado con el límite'], ['preguntar', 'Pregunta sin miedo'], ['contador', 'Tu negocio al día']];
function Videos() {
  const [id, setId] = useState('regimen');
  return (
    <div className="grid items-start gap-4 rounded-3xl bg-surface p-3 shadow-suave ring-1 ring-borde sm:p-5 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:gap-6">
      <Animacion key={id} id={id} enHoja className="min-w-0" />
      <div className="grid min-w-0 gap-2">
        <h2 className="px-1 text-lg font-bold max-lg:sr-only">Míralo en un video</h2>
        <ul className="sin-barra flex gap-2 overflow-x-auto lg:grid lg:gap-1">
          {VIDEOS.map(([v, t]) => (
            <li key={v} className="shrink-0">
              <button type="button" aria-pressed={id === v} onClick={() => setId(v)}
                className={cx('flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-full px-4 text-left font-bold transition-colors max-lg:text-sm lg:min-h-13 lg:rounded-2xl', id === v ? 'bg-brand text-brand-ink' : 'bg-surface-2 text-ink hover:bg-brand-soft lg:bg-transparent')}>
                <Play className="size-4 shrink-0" fill="currentColor" aria-hidden="true" />{t}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default function Portada() {
  const { ir, nube, perfil, probarEjemplo } = useApp();
  const mio = perfil.activo && !perfil.demo;
  const muestra = useMemo(mesDeEjemplo, []);
  return (
    <div className="grid grid-cols-1 gap-12 pb-4 sm:gap-20 sm:pt-4">
      <section className="grid gap-6 sm:gap-8" aria-labelledby="po-titulo">
        <div className="grid items-end gap-x-10 gap-y-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="grid gap-3">
            <h1 id="po-titulo" className="text-[2rem] font-bold leading-[1.05] sm:text-5xl">El contador de tu negocio</h1>
            <p className="max-w-prose text-lg text-ink-2">{marca.nombre} te dice qué régimen te toca, cuándo pagas y cuánto, y te lleva las cuentas del mes. Con la regla de SUNAT a la vista.</p>
          </div>
          <div className="grid gap-2 sm:flex lg:justify-end">
            {mio ? <Boton ancho={false} onClick={() => ir('contador')}>Ir a mi negocio</Boton> : (
              <>
                <Boton ancho={false} onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta gratis'}</Boton>
                <Boton ancho={false} variante="secundario" onClick={probarEjemplo}>Mirar un ejemplo</Boton>
              </>
            )}
          </div>
        </div>
        <Videos />
      </section>

      <section className="grid gap-5" aria-labelledby="po-orientacion">
        <div className="grid gap-1">
          <h2 id="po-orientacion" className="text-xl font-bold sm:text-2xl">Para saber qué te toca</h2>
          <p className="text-ink-2">Gratis, sin cuenta y sin tu Clave SOL.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ORIENTACION.map(([vista, I, t, d]) => (
            <li key={vista} className="grid">
              <button type="button" onClick={() => ir(vista)} className="group grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl bg-surface p-5 text-left shadow-suave ring-1 ring-borde transition-all hover:-translate-y-0.5 hover:shadow-alta">
                <I className="size-7 text-brand" strokeWidth={1.5} aria-hidden="true" />
                <span className="min-w-0 leading-snug"><strong className="block text-lg leading-tight">{t}</strong><span className="text-ink-2">{d}</span></span>
                <ChevronRight className="size-5 text-ink-2 transition-transform group-hover:translate-x-1" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-start gap-8 rounded-3xl bg-brand-soft p-5 sm:p-10 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-x-14 lg:p-14" aria-labelledby="po-sistema">
        <div className="grid gap-5">
          <div className="grid gap-1">
            <h2 id="po-sistema" className="text-xl font-bold sm:text-2xl">Para llevar tu negocio</h2>
            <p className="text-ink-2">Con tu cuenta gratis. Tus montos son tuyos: los puedes borrar cuando quieras.</p>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {CONTABILIDAD.map(([I, t, d]) => (
              <li key={t} className="flex items-start gap-3">
                <I className="mt-0.5 size-6 shrink-0 text-brand" strokeWidth={1.5} aria-hidden="true" />
                <span className="leading-snug"><strong className="block">{t}</strong><span className="text-sm text-ink-2">{d}</span></span>
              </li>
            ))}
          </ul>
        </div>
        <figure className="grid gap-4 rounded-3xl bg-surface p-5 shadow-alta ring-1 ring-borde sm:p-8">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3"><strong className="text-lg">{mayuscula(nombreMes(muestra.mes))} de Tejidos Rosa</strong><span className="text-sm text-ink-2">Negocio de ejemplo</span></figcaption>
          <Balance dato={muestra.dato} />
          <p className="text-sm text-ink-2">Así se ve un mes cerrado: lo que vendiste, lo que gastaste, lo que va a SUNAT y lo que te queda.</p>
        </figure>
      </section>

      <Link href="/ia" className="inline-flex min-h-11 items-center gap-2 justify-self-start font-bold"><BrainCircuit className="size-5 shrink-0" aria-hidden="true" />Cómo piensa {marca.nombre}: 8 técnicas de inteligencia artificial<ChevronRight className="size-4 shrink-0" aria-hidden="true" /></Link>
    </div>
  );
}
