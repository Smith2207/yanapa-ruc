'use client';
// La página de entrada: en qué ayuda Yanapa, gratis y sin cuenta. Después, el sistema para quien quiera llevar sus cuentas.
import Link from 'next/link';
import { BrainCircuit, CalendarDays, ChevronRight, Layers, MessageCircleQuestion, Play, Store } from 'lucide-react';
import { useMemo, useState } from 'react';
import { motor } from '@/lib/datos';
import { claveMes, hoyISO, mayuscula, nombreMes } from '@/lib/util';
import Contable from '@/lib/contable';
import { ejemplo } from '@/lib/ejemplo';
import { Boton, cx, useApp } from './ui';
import { Animacion } from './Animacion';
import Balance from './Balance';

// Se entra por el caso de la persona, no por el nombre de la herramienta
const CASOS = [
  ['regimen', Store, 'Voy a empezar un negocio', 'Te digo qué régimen te toca'],
  ['fechas', CalendarDays, 'Ya tengo RUC', 'Te digo cuándo pagas'],
  ['situacion', Layers, 'Gano de varias formas', 'Recibos, planilla, alquiler…'],
  ['preguntar', MessageCircleQuestion, 'Tengo una duda', 'Pregúntame lo que quieras']
];
const PASOS = [['Vendes', 'Tu boleta se anota sola.'], ['Compras', 'Cada gasto queda en su lugar.'], ['Pagas a SUNAT', 'La cuenta ya está hecha.']];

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
    <div className="grid items-start gap-4 rounded-3xl bg-surface p-3 sm:p-5 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)] lg:gap-6">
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
        <div className="grid items-end gap-x-10 gap-y-2 lg:grid-cols-[auto_minmax(0,1fr)]">
          <h1 id="po-titulo" className="text-[2.5rem] font-bold leading-none sm:text-7xl">Tus impuestos, en simple</h1>
          <p className="text-lg text-ink-2 lg:pb-1.5">Gratis y sin cuenta.</p>
        </div>
        <Videos />
      </section>

      <section className="grid gap-5" aria-labelledby="po-caso">
        <h2 id="po-caso" className="text-2xl font-bold sm:text-3xl">¿Cuál es tu caso?</h2>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CASOS.map(([vista, I, t, d]) => (
            <li key={vista} className="grid">
              <button type="button" onClick={() => ir(vista)} className="group grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-3xl bg-surface p-5 text-left transition-colors hover:bg-brand-soft lg:min-h-52 lg:grid-cols-[minmax(0,1fr)_auto] lg:content-between lg:p-6">
                <I className="size-7 text-brand lg:col-span-2 lg:size-9" strokeWidth={1.5} aria-hidden="true" />
                <span className="min-w-0 leading-snug"><strong className="block text-lg leading-tight lg:text-xl">{t}</strong><span className="text-ink-2">{d}</span></span>
                <ChevronRight className="size-5 text-ink-2 transition-transform group-hover:translate-x-1 lg:self-end" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section className="grid items-center gap-8 rounded-3xl bg-brand-soft p-5 sm:p-10 lg:grid-cols-2 lg:gap-x-16 lg:p-14" aria-labelledby="po-sistema">
        <div className="grid gap-6">
          <h2 id="po-sistema" className="text-3xl font-bold leading-tight sm:text-4xl">¿Ya vendes? Yanapa lleva tus cuentas</h2>
          <ol className="grid gap-4">
            {PASOS.map(([t, d], i) => <li key={t} className="flex items-start gap-4"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-brand font-bold text-brand-ink" aria-hidden="true">{i + 1}</span><span className="leading-snug"><strong className="block text-lg">{t}</strong><span className="text-ink-2">{d}</span></span></li>)}
          </ol>
          <div className="grid gap-2 sm:flex">
            {mio ? <Boton ancho={false} onClick={() => ir('contador')}>Ir a mi negocio</Boton> : (
              <>
                <Boton ancho={false} onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta gratis'}</Boton>
                <Boton ancho={false} variante="secundario" onClick={probarEjemplo}>Mirar un ejemplo</Boton>
              </>
            )}
          </div>
        </div>
        <figure className="grid gap-4 rounded-3xl bg-surface p-5 sm:p-8">
          <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3"><strong className="text-lg">{mayuscula(nombreMes(muestra.mes))} de Tejidos Rosa</strong><span className="text-sm text-ink-2">Negocio de ejemplo</span></figcaption>
          <Balance dato={muestra.dato} />
        </figure>
      </section>

      <Link href="/ia" className="inline-flex min-h-11 items-center gap-2 justify-self-start font-bold"><BrainCircuit className="size-5 shrink-0" aria-hidden="true" />Cómo piensa Yanapa: 8 técnicas de inteligencia artificial<ChevronRight className="size-4 shrink-0" aria-hidden="true" /></Link>
    </div>
  );
}
