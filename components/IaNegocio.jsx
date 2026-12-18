'use client';
// En /ia: la red neuronal, la regresión, el algoritmo genético, k-means y el árbol de decisión, con el negocio de ejemplo (lib/ejemplo.js).
import { useMemo } from 'react';
import { motor } from '@/lib/datos';
import { hoyISO } from '@/lib/util';
import { ejemplo } from '@/lib/ejemplo';
import { Encabezado } from './Inteligencia';
import { Clientes, Fiado, PlanCompras, Pronostico, datosIA } from './TuIA';

export default function IaNegocio() {
  const d = useMemo(() => { const hoy = hoyISO(), e = ejemplo(hoy, motor); return datosIA(e, { reg: 'RER', cuentas: e.cuentas, totales: e.totales, saldos: {}, reducido: false }, hoy); }, []);
  return (
    <>
      <section id="red" aria-labelledby="t-red" className="grid scroll-mt-28 gap-8">
        <div id="t-red"><Encabezado titulo="Red neuronal y regresión: cuánto venderá">Con los meses de un negocio de ejemplo. La red mira 3 meses seguidos y aprende a decir el que viene, ajustando sus pesos con retropropagación. La regresión traza la recta que mejor pasa por los meses, como en el laboratorio de regresión.</Encabezado></div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <Pronostico serie={d.serie} />
          <ul className="grid gap-3 text-ink-2">
            <li><strong className="text-ink">Entra:</strong> las ventas de cada mes cerrado.</li>
            <li><strong className="text-ink">Sale:</strong> cuánto vendería el mes que sigue, y cuánto falló al probarla con un mes que ya pasó.</li>
            <li><strong className="text-ink">Por qué las dos:</strong> con pocos meses una red aprende poco. La recta es simple y se puede comprobar a mano.</li>
          </ul>
        </div>
      </section>
      <section id="genetico" aria-labelledby="t-genetico" className="grid scroll-mt-28 gap-8">
        <div id="t-genetico"><Encabezado titulo="Algoritmo genético: qué comprar">Cada plan de compras es un individuo: cuántos de cada producto. Los mejores se cruzan, algunos cambian un poco al azar, y el mejor siempre pasa a la siguiente generación. Prueba con otro presupuesto.</Encabezado></div>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <PlanCompras productos={d.productos} />
          <ul className="grid gap-3 text-ink-2">
            <li><strong className="text-ink">Entra:</strong> el presupuesto, el costo y el precio de cada producto, cuánto queda y cuánto se vende al día.</li>
            <li><strong className="text-ink">Sale:</strong> cuántos comprar de cada uno para ganar más en 30 días, sin pasarse.</li>
            <li><strong className="text-ink">Por qué esta técnica:</strong> hay miles de combinaciones posibles. Probarlas todas tarda; el genético encuentra una muy buena en 60 generaciones.</li>
          </ul>
        </div>
      </section>
      <section id="grupos" aria-labelledby="t-grupos" className="grid scroll-mt-28 gap-8">
        <div id="t-grupos"><Encabezado titulo="k-means y árbol de decisión: los clientes y lo fiado">Dos formas de aprender de las ventas del negocio de ejemplo. k-means agrupa sin que nadie le diga los grupos. El árbol de decisión aprende de ventas ya marcadas como fiadas o de contado, y deja una regla que se puede leer.</Encabezado></div>
        <div className="grid items-start gap-8 lg:grid-cols-2">
          <Clientes clientes={d.clientes} />
          <Fiado filas={d.filas} />
        </div>
      </section>
    </>
  );
}
