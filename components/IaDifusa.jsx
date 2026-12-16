'use client';
// Lógica difusa en vivo: funciones de pertenencia, las 9 reglas y el centro de gravedad de la salida.
import { useState } from 'react';
import { Y, motor } from '@/lib/datos';
import { miles, soles } from '@/lib/util';
import { cx } from './ui';
import { Encabezado } from './Inteligencia';

const NIVELES = ['bajo', 'medio', 'alto'];
const COLOR = { bajo: 'var(--ok-solid)', medio: 'var(--warn)', alto: 'var(--danger)' };
const FONDO = { bajo: 'bg-ok-soft text-ok', medio: 'bg-warn-soft text-warn', alto: 'bg-danger-soft text-danger' };
const pct = (x) => Math.round(x * 100) + ' %';
const W = 320, H = 150, IZ = 6, AR = 22, AB = 22;

// Dibuja tres conjuntos (bajo, medio, alto) y, si hay valor, la línea que los corta
function Conjuntos({ titulo, funciones, max, valor, unidad, marcas, grados, salida, centro }) {
  const x = (v) => IZ + (v / max) * (W - 2 * IZ);
  const y = (m) => AR + (1 - m) * (H - AR - AB);
  const linea = (f) => Array.from({ length: 101 }, (_, i) => (i ? 'L' : 'M') + x((i / 100) * max).toFixed(1) + ' ' + y(f((i / 100) * max)).toFixed(1)).join(' ');
  const centroDe = { bajo: 0.02, medio: 0.5, alto: 0.98 };
  const corte = valor !== undefined ? Math.min(valor, max) : null;
  return (
    <figure className="grid gap-2">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3"><span className="font-bold">{titulo}</span><span className="font-bold text-brand">{unidad}</span></figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={titulo + ': ' + (grados ? NIVELES.map((n) => n + ' ' + pct(grados[n])).join(', ') : 'centro en ' + Math.round(centro))}>
        <line x1={IZ} x2={W - IZ} y1={y(0)} y2={y(0)} stroke="var(--line)" strokeWidth="1.5" />
        {salida && <path d={salida.map((m, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(m).toFixed(1)).join(' ') + ` L${x(100)} ${y(0)} L${x(0)} ${y(0)} Z`} fill="var(--brand)" fillOpacity="0.22" />}
        {NIVELES.map((n) => <path key={n} d={linea(funciones[n])} fill="none" stroke={COLOR[n]} strokeWidth={salida ? 1.5 : 2.5} strokeDasharray={salida ? '4 4' : undefined} strokeLinejoin="round" />)}
        {NIVELES.map((n) => <text key={n} x={IZ + centroDe[n] * (W - 2 * IZ)} y="13" fontSize="12.5" fontWeight="700" fill={COLOR[n]} textAnchor={n === 'bajo' ? 'start' : n === 'alto' ? 'end' : 'middle'}>{n === 'bajo' ? 'Bajo' : n === 'medio' ? 'Medio' : 'Alto'}</text>)}
        {corte !== null && (
          <g>
            <line x1={x(corte)} x2={x(corte)} y1={AR - 4} y2={y(0)} stroke="var(--ink)" strokeWidth="2" />
            {NIVELES.filter((n) => grados[n] > 0).map((n) => <circle key={n} cx={x(corte)} cy={y(grados[n])} r="5" fill={COLOR[n]} stroke="var(--surface)" strokeWidth="2" />)}
          </g>
        )}
        {salida && <g><line x1={x(centro)} x2={x(centro)} y1={AR - 4} y2={y(0)} stroke="var(--ink)" strokeWidth="2.5" /></g>}
        {marcas.map((m, i) => <text key={m} x={x(m)} y={H - 6} fontSize="11.5" fill="var(--ink-2)" textAnchor={i === 0 ? 'start' : i === marcas.length - 1 ? 'end' : 'middle'}>{m}</text>)}
      </svg>
      {grados && <p className="text-sm text-ink-2">{NIVELES.filter((n) => grados[n] > 0).map((n) => n + ' ' + pct(grados[n])).join(' y ')}</p>}
    </figure>
  );
}

export default function IaDifusa() {
  const limite = motor.limiteMensual('NRUS').mensual;
  const [ventas, setVentas] = useState(7000);
  const [crec, setCrec] = useState(5);
  const r = Y.riesgoDifuso(ventas, limite, crec);
  return (
    <section id="difusa" aria-labelledby="t-difusa" className="grid scroll-mt-28 gap-8">
      <div id="t-difusa"><Encabezado titulo="Lógica difusa: qué tan cerca del límite está">Un corte exacto solo avisa cuando ya te pasaste. Aquí «cerca» tiene grados: las ventas pueden ser 75&nbsp;% «medio» y 25&nbsp;% «alto» a la vez.</Encabezado></div>
      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <div className="grid gap-6">
          <div className="grid gap-1">
            <label htmlFor="d-ventas" className="flex justify-between font-bold"><span>Ventas al mes</span><span className="text-brand">{soles(ventas)}</span></label>
            <input id="d-ventas" type="range" className="deslizador" min="1000" max="9000" step="100" value={ventas} style={{ '--lleno': ((ventas - 1000) / 8000) * 100 + '%' }} onChange={(e) => setVentas(+e.target.value)} />
          </div>
          <div className="grid gap-1">
            <label htmlFor="d-crec" className="flex justify-between font-bold"><span>Crecen cada mes</span><span className="text-brand">{miles(crec)} %</span></label>
            <input id="d-crec" type="range" className="deslizador" min="0" max="15" step="0.5" value={crec} style={{ '--lleno': (crec / 15) * 100 + '%' }} onChange={(e) => setCrec(+e.target.value)} />
          </div>
          <dl className="grid" aria-live="polite">
            <div className="flex items-baseline justify-between gap-4 border-b border-line py-3"><dt>Con un corte exacto en {soles(limite)}</dt><dd className="text-right font-bold">{r.superado ? 'Ya se pasó' : 'Sin aviso'}</dd></div>
            <div className="flex items-baseline justify-between gap-4 border-b border-line py-3"><dt>Con lógica difusa</dt><dd><span className={cx('rounded-full px-3 py-1 font-bold', FONDO[r.nivel])}>Riesgo {r.nivel}</span></dd></div>
            <div className="flex items-baseline justify-between gap-4 py-3"><dt>Se pasaría del límite</dt><dd className="text-right font-bold">{r.superado ? 'Ya' : r.meses ? 'En ' + r.meses + (r.meses === 1 ? ' mes' : ' meses') : 'No, si no crece'}</dd></div>
          </dl>
        </div>
        <div className="grid gap-8 rounded-3xl border border-line bg-surface p-4 sm:p-6">
          <div className="grid gap-6 sm:grid-cols-2">
            <Conjuntos titulo="Cuánto usa del límite" unidad={Math.round(r.usoPct) + ' %'} funciones={Y.difusa.uso} max={120} valor={r.usoPct} marcas={[0, 60, 120]} grados={r.gradosUso} />
            <Conjuntos titulo="Cuánto crece" unidad={miles(crec) + ' %'} funciones={Y.difusa.crecimiento} max={15} valor={crec} marcas={[0, 5, 10, 15]} grados={r.gradosCrec} />
          </div>
          <div className="grid items-end gap-6 sm:grid-cols-2">
            <table className="w-full border-separate border-spacing-1 text-center text-sm">
              <caption className="pb-2 text-left text-base font-bold">Las 9 reglas y su fuerza</caption>
              <thead><tr><th scope="col" className="text-left font-normal text-ink-2">Uso / crece</th>{NIVELES.map((n) => <th key={n} scope="col" className="font-normal text-ink-2">{n}</th>)}</tr></thead>
              <tbody>
                {NIVELES.map((u) => (
                  <tr key={u}>
                    <th scope="row" className="text-left font-normal text-ink-2">{u}</th>
                    {NIVELES.map((c) => {
                      const x = r.reglas.find((k) => k.uso === u && k.crec === c);
                      const activa = x.fuerza > 0;
                      return <td key={c} className={cx('rounded-lg px-1 py-2 transition-colors', activa ? FONDO[x.riesgo] + ' font-bold' : 'bg-surface-2 text-ink-2')}>{x.riesgo}<span className="block text-xs">{pct(x.fuerza)}</span></td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <Conjuntos titulo="Riesgo que resulta" unidad={r.puntaje + ' de 100'} funciones={Y.difusa.riesgo} max={100} marcas={[0, 50, 100]} salida={r.salida} centro={r.centroide} />
          </div>
          <p className="max-w-[65ch] text-sm text-ink-2">Cada regla vale lo que su condición más débil. Las reglas recortan los tres conjuntos de riesgo, y la línea vertical es el centro de gravedad del área que queda (método de Mamdani).</p>
        </div>
      </div>
    </section>
  );
}
