'use client';
// 2. Riesgo de pasar el límite: lógica difusa en vivo (RF-04).
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useInView } from 'motion/react';
import { motor, Y } from '@/lib/datos';
import { numero, soles } from '@/lib/util';
import { Alerta, Boton, Campo, Chip, Lista, Segmentado, Tarjeta, cx, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Acordeon from './Acordeon';

const NOMBRES = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };
const TONO = { bajo: 'ok', medio: 'aviso', alto: 'peligro' };
const COLOR = { bajo: 'var(--ok-solid)', medio: 'var(--warn)', alto: 'var(--danger)' };
const paso = (l) => (l >= 500000 ? 5000 : l >= 20000 ? 250 : 50);

// Medidor semicircular: el arco se llena hasta el % del límite (130 % = lleno)
function Medidor({ res }) {
  const frac = Math.min(1, Math.max(0, res.usoPct / 130));
  const fracLuego = Math.min(1, Math.max(0, res.usoProyectadoPct / 130));
  const limite = 100 / 130;
  const ang = (f) => Math.PI * (1 - f);
  const punto = (f, r = 80) => [100 + r * Math.cos(ang(f)), 100 - r * Math.sin(ang(f))];
  const [lx1, ly1] = punto(limite, 66), [lx2, ly2] = punto(limite, 96);
  const [px, py] = punto(fracLuego);
  return (
    <div className="relative mx-auto w-full max-w-sm">
      <svg viewBox="0 0 200 118" className="w-full" role="img" aria-label={'Usas el ' + Math.round(res.usoPct) + ' % del límite. El próximo mes serías el ' + Math.round(res.usoProyectadoPct) + ' %.'}>
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke="var(--surface-2)" strokeWidth="18" strokeLinecap="round" />
        {/* El hueco (200) es más largo que el arco: así la punta redonda no vuelve a aparecer al final */}
        <path d="M20 100 A80 80 0 0 1 180 100" fill="none" stroke={COLOR[res.nivel]} strokeWidth="18" strokeLinecap="round" pathLength="100"
          strokeDasharray={(frac * 100).toFixed(1) + ' 200'} style={{ transition: 'stroke-dasharray 0.6s cubic-bezier(0.2, 0.8, 0.2, 1), stroke 0.3s' }} />
        <line x1={lx1} y1={ly1} x2={lx2} y2={ly2} stroke="var(--ink)" strokeWidth="3" strokeLinecap="round" />
        {res.usoProyectadoPct > res.usoPct + 1 && (
          <motion.circle r="6" fill="var(--surface)" stroke="var(--danger)" strokeWidth="3" initial={false} animate={{ cx: px, cy: py }} transition={resorte} />
        )}
      </svg>
      <div className="absolute inset-x-0 bottom-0 grid justify-items-center">
        <motion.span key={Math.round(res.usoPct)} initial={{ scale: 0.9, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-4xl font-extrabold">{Math.round(res.usoPct)} %</motion.span>
        <span className="text-sm text-ink-2">del límite</span>
      </div>
    </div>
  );
}

// Ventas de los próximos 12 meses frente al límite
function Grafico({ ventas, crec, limite }) {
  const W = 340, H = 170, iz = 8, de = 12, ar = 24, ab = 26;
  const serie = Y.proyeccion(ventas, crec, 12);
  const maxV = Math.max(limite * 1.2, serie.reduce((m, p) => Math.max(m, p.ventas), 0) * 1.05);
  const x = (m) => iz + (m / 12) * (W - iz - de);
  const y = (v) => ar + (1 - Math.min(v, maxV) / maxV) * (H - ar - ab);
  const cruce = serie.find((p) => p.ventas > limite);
  const d = serie.map((p, i) => (i ? 'L' : 'M') + x(p.mes).toFixed(1) + ' ' + y(p.ventas).toFixed(1)).join(' ');
  const area = d + ` L${x(12)} ${H - ab} L${x(0)} ${H - ab} Z`;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full overflow-visible" role="img" aria-label={cruce ? 'Pasarías el límite en el mes ' + cruce.mes : 'No pasas el límite en los próximos 12 meses'}>
      <defs><linearGradient id="gArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="var(--brand)" stopOpacity="0.28" /><stop offset="1" stopColor="var(--brand)" stopOpacity="0" /></linearGradient></defs>
      <line x1={iz} x2={W - de} y1={H - ab} y2={H - ab} stroke="var(--line)" strokeWidth="1.5" />
      <line x1={iz} x2={W - de} y1={y(limite)} y2={y(limite)} stroke="var(--danger)" strokeWidth="2" strokeDasharray="6 5" />
      <text x={W - de} y={y(limite) - 7} textAnchor="end" fontSize="11" fill="var(--ink-2)">Límite {soles(limite)}</text>
      <motion.path key={'a' + crec + '-' + ventas} d={area} fill="url(#gArea)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} />
      <motion.path key={'l' + crec + '-' + ventas} d={d} fill="none" stroke="var(--brand)" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.7, ease: [0.2, 0.8, 0.2, 1] }} />
      {[0, 6, 12].map((m) => <text key={m} x={x(m)} y={H - 8} fontSize="11" fill="var(--ink-2)" textAnchor={m === 0 ? 'start' : m === 12 ? 'end' : 'middle'}>{m === 0 ? 'Hoy' : m + ' meses'}</text>)}
      {cruce && (
        <g>
          <motion.circle cx={x(cruce.mes)} cy={y(cruce.ventas)} r="7" fill="var(--danger)" stroke="var(--surface)" strokeWidth="3" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ ...resorte, delay: 0.5 }} />
          <text x={x(cruce.mes) + (cruce.mes > 8 ? -10 : 10)} y={y(cruce.ventas) + 20} textAnchor={cruce.mes > 8 ? 'end' : 'start'} fontSize="12" fontWeight="700" fill="var(--ink)">Mes {cruce.mes}</text>
        </g>
      )}
    </svg>
  );
}

function Barras({ titulo, grados, maximo }) {
  return (
    <div className="grid gap-1.5">
      <strong>{titulo}</strong>
      {['bajo', 'medio', 'alto'].map((k) => {
        const pct = Math.round(grados[k] * 100);
        return (
          <div key={k} className={cx('grid grid-cols-[4.5rem_1fr_3rem] items-center gap-3 text-sm', k === maximo && pct > 0 && 'font-bold')}>
            <span className="capitalize">{k}</span>
            <span className="h-2.5 overflow-hidden rounded-full bg-surface-2"><motion.span className="block h-full rounded-full bg-brand" initial={false} animate={{ width: pct + '%' }} transition={suave} /></span>
            <span className="text-right">{pct} %</span>
          </div>
        );
      })}
    </div>
  );
}
const maxGrado = (g) => ['bajo', 'medio', 'alto'].reduce((m, k) => (g[k] > g[m] ? k : m), 'bajo');

export default function Riesgo() {
  const { riesgo, setRiesgo, ir, wizard, perfil } = useApp();
  // Si ya dijo cuánto vende, no se lo volvemos a preguntar
  useEffect(() => {
    const hechos = wizard.hechos.ventas_mes != null ? wizard.hechos : perfil.hechos;
    if (riesgo.ventas !== '' || hechos?.ventas_mes == null) return;
    const r = (hechos === perfil.hechos ? perfil.resultado : motor.evaluar(hechos)).regimen;
    const regimen = r === 'RER_RMT' ? (perfil.activo ? perfil.regPago : 'RER') : r;
    if (['NRUS', 'RER', 'RMT'].includes(regimen)) setRiesgo({ regimen, ventas: String(hechos.ventas_mes), crec: '' });
  }, []);
  const lim = motor.limiteMensual(riesgo.regimen);
  const maxV = Math.ceil((lim.mensual * 1.3) / paso(lim.mensual)) * paso(lim.mensual);
  const v = numero(riesgo.ventas);
  const g = riesgo.crec.trim() === '' ? 0 : numero(riesgo.crec, true);
  const res = v !== null && v > 0 && g !== null ? Y.riesgoDifuso(v, lim.mensual, g) : null;
  const cambiar = (c) => setRiesgo((x) => ({ ...x, ...c }));
  const tarjeta = useRef(null);
  const visto = useInView(tarjeta, { amount: 0.3 });

  let plazo = null;
  if (res) {
    if (res.superado) plazo = 'Ya pasaste el límite de tu régimen. Debes pasar a otro régimen; consulta a SUNAT o a un contador.';
    else if (res.meses === 1) plazo = 'Si sigues creciendo ' + g + '\u00a0% cada mes, el próximo mes venderías ' + soles(res.proyeccion) + ', más que el límite de ' + soles(res.limite) + '.';
    else if (res.meses !== null) plazo = 'Si sigues creciendo ' + g + '\u00a0% cada mes, te pasarías del límite en ' + res.meses + ' meses.';
  }
  const consejo = res && {
    bajo: 'Por ahora estás tranquilo. Vuelve a calcular si tus ventas suben.',
    medio: 'Empieza a prepararte: junta información sobre el régimen al que pasarías y revisa tus ventas cada mes.',
    alto: 'Prepárate para cambiar de régimen. Revisa “Mi régimen” con tus ventas de ahora o consulta a un contador.'
  }[res.nivel];

  return (
    <Pantalla hero={<Hero compacto titulo="¿Te acercas al límite de tu régimen?" texto="Mueve las barras y mira cuánto te falta." animacion="riesgo" />}>
      <Lista className="grid gap-5">
        <Tarjeta>
          <div className="grid gap-2">
            <span className="font-bold">Mi régimen actual</span>
            <Segmentado etiqueta="Mi régimen actual" valor={riesgo.regimen} onCambio={(r) => cambiar({ regimen: r })} opciones={[['NRUS', 'Nuevo RUS'], ['RER', 'RER'], ['RMT', 'RMT']]} />
            <p className="text-sm text-ink-2">{lim.nota}</p>
          </div>
          <div className="grid gap-1">
            <Campo enFila id="r-ventas" etiqueta="Ventas al mes" prefijo="S/" inputMode="decimal" placeholder="0" value={riesgo.ventas} onChange={(e) => cambiar({ ventas: e.target.value })} />
            <input type="range" className="deslizador" aria-label="Mis ventas por mes, deslizador" min="0" max={maxV} step={paso(lim.mensual)}
              value={Math.min(v || 0, maxV)} style={{ '--lleno': Math.round(((v || 0) / maxV) * 100) + '%' }} onChange={(e) => cambiar({ ventas: e.target.value })} />
          </div>
          <div className="grid gap-1">
            <Campo enFila id="r-crec" etiqueta="Crecen al mes" sufijo="%" inputMode="decimal" placeholder="0" value={riesgo.crec} onChange={(e) => cambiar({ crec: e.target.value })}
              error={g === null ? 'Escribe un número en %, por ejemplo 10. Si no crece, deja 0.' : null} />
            <input type="range" className="deslizador" aria-label="Crecimiento de ventas por mes, deslizador" min="-10" max="30" step="0.5"
              value={g ?? 0} style={{ '--lleno': Math.round((((g ?? 0) + 10) / 40) * 100) + '%' }} onChange={(e) => cambiar({ crec: e.target.value })} />
          </div>
        </Tarjeta>

        {!res ? (
          <Tarjeta><p className="text-ink-2">Mueve la barra o escribe tus ventas para ver tu riesgo.</p></Tarjeta>
        ) : (
          <>
            {/* Mientras mueves las barras y el resultado no se ve, te acompaña abajo. Va fuera de la página: no ocupa lugar */}
            {createPortal(
              <AnimatePresence>
                {!visto && (
                  <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={suave} aria-hidden="true"
                    className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-30 flex justify-center px-3 lg:bottom-6 no-imprimir">
                    <span className="flex items-center gap-2 rounded-full border-2 bg-surface/95 py-1.5 pl-1.5 pr-4 text-sm font-bold shadow-suave backdrop-blur" style={{ borderColor: COLOR[res.nivel] }}>
                      <Chip tono={TONO[res.nivel]} className="shrink-0">{NOMBRES[res.nivel]}</Chip>
                      {Math.round(res.usoPct)} %{res.superado ? ' · ya lo pasaste' : res.meses ? ' · lo pasas en ' + res.meses + (res.meses === 1 ? ' mes' : ' meses') : ' del límite'}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>, document.body)}

            <Tarjeta ref={tarjeta} titulo="Tu riesgo de pasarte del límite">
              <motion.p key={res.nivel} initial={{ scale: 0.92, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={resorte} className="font-display text-4xl font-extrabold" style={{ color: COLOR[res.nivel] }}>{NOMBRES[res.nivel]}</motion.p>
              <p className="text-lg font-bold">{res.superado ? 'Te pasas por ' + soles(v - lim.mensual) + ' al mes.' : v === lim.mensual ? 'Estás justo en el límite.' : 'Te faltan ' + soles(lim.mensual - v) + ' al mes para llegar al límite.'} <span className="font-normal text-ink-2">El límite es {soles(lim.mensual)}.</span></p>
              {/* Sin crecimiento la línea sería plana: no cuenta nada */}
              <div className={cx('grid items-center gap-4', g > 0 && !res.superado && 'sm:grid-cols-2')}>
                <Medidor res={res} />
                {g > 0 && !res.superado && <Grafico ventas={v} crec={g} limite={lim.mensual} />}
              </div>
              {plazo && <Alerta tono={res.superado || res.superaraProximoMes ? 'peligro' : 'aviso'}>{plazo}</Alerta>}
              <p>{consejo}</p>
              {res.nivel !== 'bajo' && <Boton variante="secundario" onClick={() => ir('regimen')}>Revisar mi régimen</Boton>}
            </Tarjeta>

            <Acordeon titulo="Cómo se calculó (lógica difusa)">
              <p className="text-sm text-ink-2">La lógica difusa no usa un corte exacto: dice cuánto encaja tu caso en cada nivel y combina las dos medidas. Puntaje final: {res.puntaje} de 100.</p>
              <Barras titulo={'Cuánto del límite usas (' + Math.round(res.usoPct) + ' %)'} grados={res.gradosUso} maximo={maxGrado(res.gradosUso)} />
              <Barras titulo={'Cuánto crecen tus ventas (' + g + ' % al mes)'} grados={res.gradosCrec} maximo={maxGrado(res.gradosCrec)} />
              <Barras titulo="Riesgo resultante" grados={res.grados} maximo={res.nivel} />
              <p><Link href="/ia#difusa">Ver las reglas difusas en vivo</Link></p>
            </Acordeon>
          </>
        )}
      </Lista>
    </Pantalla>
  );
}
