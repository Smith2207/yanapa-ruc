'use client';
// Guiones de las animaciones de cada pantalla. Cada escena es una animación de Motion medida en unidades del escenario (cqw),
// así se ve igual en celular, tablet y computadora. Los montos son ejemplos con las reglas vigentes.
import { useEffect, useRef } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { cronograma, motor } from '@/lib/datos';
import { MESES, hoyISO, miles, partes } from '@/lib/util';
import { BellRing, BriefcaseBusiness, CalendarDays, ChartNoAxesColumnIncreasing, Check as Visto, FileText, Fingerprint, Flag, Gift, Hand, Hash, House, IdCard, KeyRound, Landmark, MailCheck, QrCode, ReceiptText, Search, ShieldCheck, Smartphone, UserRound, WifiOff } from 'lucide-react';

const TURQUESA = '#2bd4c5', MENTA = '#8af3e8', AMBAR = '#ffc566', ROJO = '#ff8a8f';
const ent = (d = 0) => ({ type: 'spring', stiffness: 240, damping: 22, delay: d });

function E({ d = 0, y = 14, x = 0, s = 1, r = 0, className, style, children }) {
  return (
    <motion.div initial={{ opacity: 0, y, x, scale: s, rotate: r }} animate={{ opacity: 1, y: 0, x: 0, scale: 1, rotate: 0 }} transition={ent(d)} className={className} style={style}>
      {children}
    </motion.div>
  );
}
const Grande = ({ children, className = '' }) => <p className={'font-display font-extrabold leading-[1.05] text-white text-[clamp(1.05rem,5.6cqw,2.6rem)] ' + className}>{children}</p>;
const Texto = ({ children, className = '' }) => <p className={'text-white/85 font-semibold leading-snug text-[clamp(0.72rem,3cqw,1.3rem)] ' + className}>{children}</p>;
const Pildora = ({ children, color = 'rgb(255 255 255 / 0.16)', tinta = '#fff' }) => (
  <span className="inline-flex items-center gap-[1cqw] rounded-full px-[2.4cqw] py-[0.9cqw] font-bold text-[clamp(0.66rem,2.6cqw,1.1rem)] backdrop-blur" style={{ background: color, color: tinta }}>{children}</span>
);
const Escenario = ({ children, className = '' }) => <div className={'absolute inset-0 px-[6cqw] pb-[5cqw] pt-[9cqw] ' + className}>{children}</div>;

// Número que sube contando dentro de una escena
function Cuenta({ a, d = 0, prefijo = 'S/ ', sufijo = '' }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduce) { el.textContent = prefijo + miles(a) + sufijo; return; }
    const c = animate(0, a, { duration: 1.1, delay: d, ease: [0.2, 0.8, 0.2, 1], onUpdate: (v) => { el.textContent = prefijo + miles(Math.round(v)) + sufijo; } });
    return () => c.stop();
  }, [a, d, prefijo, sufijo, reduce]);
  return <span ref={ref}>{prefijo}0{sufijo}</span>;
}

function Check({ d = 0, color = TURQUESA }) {
  return (
    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} transition={ent(d)} className="grid size-[5cqw] shrink-0 place-items-center rounded-full font-extrabold text-[2.8cqw]" style={{ background: color, color: '#06302c' }}><Visto className="size-[3.2cqw]" strokeWidth={3} /></motion.span>
  );
}

// Luces que flotan en el fondo de cada escena
function Luces() {
  return (
    <>
      <motion.span className="absolute -left-[8cqw] top-[30%] size-[30cqw] rounded-full blur-[6cqw]" style={{ background: TURQUESA, opacity: 0.18 }}
        animate={{ x: [0, 30, 0], y: [0, -14, 0] }} transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }} />
      <motion.span className="absolute -right-[6cqw] -top-[6cqw] size-[26cqw] rounded-full blur-[6cqw]" style={{ background: '#60a5fa', opacity: 0.25 }}
        animate={{ x: [0, -24, 0], y: [0, 18, 0] }} transition={{ duration: 11, repeat: Infinity, ease: 'easeInOut' }} />
    </>
  );
}

/* ---------- 1. ¿Qué régimen me toca? ---------- */

function Tienda() {
  return (
    <svg viewBox="0 0 120 112" className="w-full drop-shadow-2xl">
      <rect x="6" y="10" width="108" height="10" rx="4" fill="#0b1f3a" />
      {[0, 1, 2, 3, 4, 5].map((k) => (
        <g key={k}>
          <rect x={8 + k * 17.3} y="20" width="17.3" height="16" fill={k % 2 ? '#ffffff' : TURQUESA} />
          <circle cx={8 + k * 17.3 + 8.65} cy="36" r="8.65" fill={k % 2 ? '#ffffff' : TURQUESA} />
        </g>
      ))}
      <rect x="12" y="44" width="96" height="62" rx="5" fill="#ffffff" fillOpacity=".95" />
      <rect x="20" y="56" width="24" height="20" rx="3" fill="#d6f5f2" />
      <rect x="76" y="56" width="24" height="20" rx="3" fill="#d6f5f2" />
      <rect x="49" y="62" width="22" height="44" rx="3" fill="#1d4ed8" />
      <circle cx="66" cy="85" r="1.8" fill="#fff" />
    </svg>
  );
}

function R1() {
  return (
    <Escenario className="grid grid-cols-[1.15fr_1fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative grid gap-[2cqw]">
        <E d={0.15}><Texto className="inline-flex items-center gap-[1cqw]">Hola <Hand className="size-[3.4cqw]" strokeWidth={2} /></Texto></E>
        <E d={0.3}><Grande>Tienes un negocio en Puno</Grande></E>
        <div className="flex flex-wrap gap-[1.4cqw]">
          {['Bodega', 'Taller', 'Restaurante', 'Tienda de ropa'].map((t, k) => <E key={t} d={0.9 + k * 0.18} s={0.7} className={k > 1 ? 'hidden @md:block' : undefined}><Pildora>{t}</Pildora></E>)}
        </div>
      </div>
      <div className="relative">
        <E d={0.05} y={40} s={0.7}><Tienda /></E>
        {[0, 1, 2].map((k) => (
          <motion.span key={k} className="absolute grid size-[6cqw] place-items-center rounded-full font-extrabold text-[2.2cqw]" style={{ left: 22 + k * 24 + '%', top: '18%', background: AMBAR, color: '#3a2a0c' }}
            initial={{ opacity: 0, y: 0 }} animate={{ opacity: [0, 1, 0], y: [0, -50] }} transition={{ duration: 2.2, repeat: Infinity, delay: 1 + k * 0.7, ease: 'easeOut' }}>S/</motion.span>
        ))}
      </div>
    </Escenario>
  );
}

const ALTURAS = [24, 44, 66, 90];
function Escalones({ resalta, chica, d = 0 }) {
  const pasos = motor.escalera;
  return (
    <div className="grid grid-cols-4 items-end gap-[1.6cqw]" style={{ height: chica ? '24cqw' : '30cqw' }}>
      {pasos.map((p, k) => (
        <div key={p.clave} className="flex h-full flex-col justify-end">
          <motion.div initial={{ height: '4%', opacity: 0.3 }} animate={{ height: ALTURAS[k] + '%', opacity: 1 }} transition={{ type: 'spring', stiffness: 160, damping: 18, delay: d + k * 0.35 }}
            className="relative rounded-t-[2cqw] rounded-b-[0.8cqw]"
            style={resalta === k ? { background: `linear-gradient(to top, ${TURQUESA}, ${MENTA})`, boxShadow: `0 0 4cqw -1cqw ${TURQUESA}` } : { background: 'rgb(255 255 255 / 0.22)' }} />
        </div>
      ))}
    </div>
  );
}

function R2() {
  return (
    <Escenario>
      <Luces />
      <E d={0.1}><Grande className="mb-[2cqw]">4 regímenes, 4 límites</Grande></E>
      <Escalones />
      <div className="mt-[1.4cqw] grid grid-cols-4 gap-[1.6cqw] text-center text-white">
        {motor.escalera.map((p, k) => (
          <E key={p.clave} d={0.5 + k * 0.35} y={8}>
            <div className="font-display font-extrabold text-[clamp(0.7rem,3cqw,1.3rem)] leading-tight">{p.corto}</div>
            <div className="text-white/80 font-bold text-[clamp(0.6rem,2.3cqw,1rem)]">{p.limite}</div>
          </E>
        ))}
      </div>
      <E d={2} className="mt-[1.2cqw] text-center"><Texto>Límite de ventas al año</Texto></E>
    </Escenario>
  );
}

function R3() {
  const filas = [['¿Persona o empresa?', 'Persona'], ['¿Cuánto vendes al mes?', 'S/ 6 000'], ['¿Te piden factura?', 'No']];
  return (
    <Escenario className="grid content-center gap-[2cqw]">
      <Luces />
      {filas.map(([q, r], k) => (
        <E key={q} d={0.2 + k * 1.1} x={-30} y={0} className="relative flex items-center gap-[2cqw] rounded-[2.4cqw] px-[3cqw] py-[2cqw] backdrop-blur" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
          <span className="flex-1 font-bold text-white text-[clamp(0.75rem,3.2cqw,1.4rem)]">{q}</span>
          <E d={0.75 + k * 1.1} s={0.6} y={0}><Pildora color={MENTA} tinta="#06302c">{r}</Pildora></E>
          <Check d={0.95 + k * 1.1} />
        </E>
      ))}
    </Escenario>
  );
}

function R4() {
  return (
    <Escenario className="grid grid-cols-[1fr_1.15fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative">
        <Escalones resalta={0} chica d={0} />
        <motion.span className="absolute left-[7%] grid size-[5cqw] place-items-center rounded-full bg-white text-[2.6cqw] shadow-xl" aria-hidden="true"
          initial={{ top: '-30%', opacity: 0 }} animate={{ top: ['-30%', '58%', '50%', '56%'], opacity: 1 }} transition={{ duration: 1.1, delay: 1.2, times: [0, 0.6, 0.8, 1] }}><UserRound className="size-[3.2cqw] text-[#1d4ed8]" strokeWidth={2.2} /></motion.span>
      </div>
      <div className="relative grid gap-[1.6cqw]">
        <E d={1.9}><Texto>Te corresponde</Texto></E>
        <E d={2.05} s={0.8}><Grande className="text-[clamp(1.3rem,7cqw,3.2rem)]">Nuevo RUS</Grande></E>
        <E d={2.6} x={30} y={0} className="flex items-center gap-[1.6cqw] rounded-[2cqw] bg-white px-[2.4cqw] py-[1.6cqw] text-[#0f172a] shadow-xl">
          <span className="grid size-[6cqw] shrink-0 place-items-center rounded-[1.4cqw] bg-[#e7eefc] text-[#1d4ed8]"><ReceiptText className="size-[3.6cqw]" strokeWidth={1.8} /></span>
          <span className="font-bold leading-tight text-[clamp(0.7rem,2.8cqw,1.2rem)]">Das boleta de venta o ticket</span>
        </E>
        <E d={3.2} s={0.7}><Pildora color={AMBAR} tinta="#3a2a0c">Cuota fija: S/ 50 al mes</Pildora></E>
      </div>
    </Escenario>
  );
}

function R5() {
  const tiles = [[ShieldCheck, 'Sin pedir tu DNI'], [Hash, 'Solo el último número del RUC'], [WifiOff, 'Funciona sin señal'], [Gift, 'Gratis para todos']];
  return (
    <Escenario>
      <Luces />
      <E d={0.1}><Grande className="mb-[2.4cqw]">Tus datos se quedan contigo</Grande></E>
      <div className="grid grid-cols-2 gap-[2cqw]">
        {tiles.map(([Ic, t], k) => (
          <E key={t} d={0.5 + k * 0.4} s={0.6} className="flex items-center gap-[1.8cqw] rounded-[2.4cqw] px-[2.4cqw] py-[2.2cqw]" style={{ background: 'rgb(255 255 255 / 0.14)' }}>
            <motion.span className="grid size-[7.4cqw] shrink-0 place-items-center rounded-[1.8cqw] text-white" style={{ background: 'rgb(255 255 255 / 0.16)' }} animate={{ rotate: [0, -10, 10, 0] }} transition={{ duration: 0.6, delay: 0.9 + k * 0.4 }}><Ic className="size-[4cqw]" strokeWidth={1.8} /></motion.span>
            <span className="font-bold text-white leading-tight text-[clamp(0.7rem,2.9cqw,1.25rem)]">{t}</span>
          </E>
        ))}
      </div>
    </Escenario>
  );
}

/* ---------- 2. ¿Me paso del límite? ---------- */

const VENTAS = [4.2, 4.6, 5, 5.3, 5.8, 6.1, 6.6, 7, 7.4, 7.9, 8.3, 8.8];
function G1() {
  return (
    <Escenario>
      <Luces />
      <E d={0.1}><Grande className="mb-[1.6cqw]">Tus ventas crecen…</Grande></E>
      <div className="relative" style={{ height: '30cqw' }}>
        <div className="absolute inset-0 grid grid-cols-12 items-end gap-[1cqw]">
          {VENTAS.map((v, k) => (
            <motion.div key={k} className="rounded-t-[1cqw]" style={{ background: v > 8 ? ROJO : 'rgb(255 255 255 / 0.75)' }}
              initial={{ height: 0 }} animate={{ height: (v / 10) * 100 + '%' }} transition={{ type: 'spring', stiffness: 140, damping: 18, delay: 0.4 + k * 0.22 }} />
          ))}
        </div>
        <motion.div className="absolute inset-x-0 border-t-[0.5cqw] border-dashed" style={{ bottom: '80%', borderColor: AMBAR }}
          initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.8, delay: 0.2 }} />
        <E d={0.6} className="absolute right-0" style={{ bottom: '82%' }}><Pildora color={AMBAR} tinta="#3a2a0c">Límite Nuevo RUS: S/ 8 000 al mes</Pildora></E>
      </div>
      <div className="mt-[1cqw] grid grid-cols-12 gap-[1cqw] text-center font-bold text-white/75 text-[clamp(0.55rem,2.2cqw,0.95rem)]">
        {['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'].map((m, k) => <span key={k}>{m}</span>)}
      </div>
    </Escenario>
  );
}

function G2() {
  const arco = (a0, a1, color) => {
    const p = (a) => [60 + 46 * Math.cos(Math.PI * (1 - a)), 60 - 46 * Math.sin(Math.PI * (1 - a))];
    const [x0, y0] = p(a0), [x1, y1] = p(a1);
    return <path d={`M${x0} ${y0} A46 46 0 0 1 ${x1} ${y1}`} stroke={color} strokeWidth="12" fill="none" strokeLinecap="round" />;
  };
  return (
    <Escenario className="grid grid-cols-[1.1fr_1fr] items-center gap-[4cqw]">
      <Luces />
      <E d={0.1} s={0.8} className="relative">
        <svg viewBox="0 0 120 70" className="w-full">
          {arco(0.02, 0.32, '#4be39a')}{arco(0.36, 0.64, AMBAR)}{arco(0.68, 0.98, ROJO)}
          <motion.g style={{ originX: 0.5, originY: 1 }} initial={{ rotate: -90 }} animate={{ rotate: 38 }} transition={{ type: 'spring', stiffness: 50, damping: 9, delay: 0.6 }}>
            <line x1="60" y1="60" x2="60" y2="22" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
          </motion.g>
          <circle cx="60" cy="60" r="6" fill="#fff" />
        </svg>
        <E d={1.8} className="text-center"><Pildora color={AMBAR} tinta="#3a2a0c">Riesgo medio-alto</Pildora></E>
      </E>
      <div className="relative grid gap-[2.4cqw]">
        <E d={0.5}>
          <Texto>Usas del límite</Texto>
          <p className="font-display font-extrabold text-white text-[clamp(1.4rem,7.5cqw,3.4rem)] leading-none"><Cuenta a={78} d={0.5} prefijo="" sufijo=" %" /></p>
        </E>
        <E d={1}>
          <Texto>Creces cada mes</Texto>
          <p className="font-display font-extrabold text-white text-[clamp(1.4rem,7.5cqw,3.4rem)] leading-none"><Cuenta a={6} d={1} prefijo="+" sufijo=" %" /></p>
        </E>
      </div>
    </Escenario>
  );
}

function G3() {
  return (
    <Escenario className="grid content-center justify-items-center gap-[2cqw] text-center">
      <Luces />
      <E d={0.1}><Texto>Si sigues creciendo igual, llegarías al tope en</Texto></E>
      <E d={0.4} s={0.5}><p className="font-display font-extrabold text-white leading-none text-[clamp(2.4rem,16cqw,7rem)]">~4 <span className="text-[0.4em]">meses</span></p></E>
      <div className="flex gap-[1.6cqw]">
        {[1, 2, 3, 4].map((k) => (
          <motion.span key={k} className="grid size-[9cqw] place-items-center rounded-[1.8cqw] font-extrabold text-[3.4cqw]"
            style={{ background: k === 4 ? ROJO : 'rgb(255 255 255 / 0.85)', color: k === 4 ? '#3d1a1f' : '#0f172a' }}
            initial={{ rotateX: -90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={ent(0.9 + k * 0.3)}>{k === 4 ? <Flag className="size-[4.2cqw]" strokeWidth={2} /> : 'M' + k}</motion.span>
        ))}
      </div>
    </Escenario>
  );
}

function G4() {
  const lista = ['Guarda tus compras con factura', 'Compara el RER y el RMT', 'Consulta a tu contador a tiempo'];
  return (
    <Escenario>
      <Luces />
      <E d={0.1}><Grande className="mb-[2.4cqw]">Prepárate a tiempo</Grande></E>
      <div className="grid gap-[1.8cqw]">
        {lista.map((t, k) => (
          <E key={t} d={0.5 + k * 0.9} x={-24} y={0} className="flex items-center gap-[2cqw] rounded-[2.2cqw] px-[2.6cqw] py-[1.8cqw]" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
            <Check d={0.9 + k * 0.9} color="#4be39a" />
            <span className="font-bold text-white text-[clamp(0.75rem,3.2cqw,1.35rem)]">{t}</span>
          </E>
        ))}
      </div>
    </Escenario>
  );
}

/* ---------- 3. Tus fechas ---------- */

function F1() {
  const ruc = '10456789127'.split('');
  return (
    <Escenario className="grid content-center justify-items-center gap-[3cqw] text-center">
      <Luces />
      <E d={0.1}><Grande>Solo el último número</Grande></E>
      <div className="flex gap-[0.9cqw]">
        {ruc.map((c, k) => {
          const ultimo = k === ruc.length - 1;
          return (
            <motion.span key={k} className="relative grid h-[10cqw] w-[6.6cqw] place-items-center rounded-[1.4cqw] font-display font-extrabold text-[4.4cqw]"
              initial={{ opacity: 0, y: 12 }}
              animate={ultimo ? { opacity: 1, y: 0, scale: [1, 1, 1.3, 1.2], background: ['rgba(255,255,255,0.85)', 'rgba(255,255,255,0.85)', TURQUESA, TURQUESA] } : { opacity: [0, 1, 1, 0.35], y: 0 }}
              transition={ultimo ? { duration: 2.2, delay: 0.3, times: [0, 0.5, 0.8, 1] } : { duration: 1.8, delay: 0.25 + k * 0.05, times: [0, 0.3, 0.7, 1] }}
              style={{ background: 'rgba(255,255,255,0.85)', color: ultimo ? '#06302c' : '#0f172a' }}>
              {ultimo ? c : (
                <>
                  <motion.span initial={{ opacity: 1 }} animate={{ opacity: 0 }} transition={{ delay: 1.4 + k * 0.04 }}>{c}</motion.span>
                  <motion.span className="absolute" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.4 + k * 0.04 }}>•</motion.span>
                </>
              )}
            </motion.span>
          );
        })}
      </div>
      <E d={2.4}><Pildora color={MENTA} tinta="#06302c">No necesitamos tu RUC completo</Pildora></E>
    </Escenario>
  );
}

function ejemploFecha() {
  const r = cronograma.proximos(7, hoyISO(), 1);
  const f = r.proximos[0] || r.todas[r.todas.length - 1];
  return { fecha: f.fecha, periodo: f.periodo };
}

function F2() {
  const { fecha, periodo } = ejemploFecha();
  const [a, m, d] = partes(fecha);
  const primero = (new Date(Date.UTC(a, m - 1, 1)).getUTCDay() + 6) % 7;
  const dias = new Date(Date.UTC(a, m, 0)).getUTCDate();
  const celdas = Array.from({ length: primero }, () => null).concat(Array.from({ length: dias }, (_, k) => k + 1));
  return (
    <Escenario className="grid grid-cols-[1fr_1.1fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.1}><Texto>RUC que termina en 7 · período {periodo}</Texto></E>
        <E d={0.3}><Grande>Vence el {d} de {MESES[m - 1]}</Grande></E>
        <E d={1.6} s={0.7}><Pildora color={AMBAR} tinta="#3a2a0c">Según el cronograma de SUNAT</Pildora></E>
      </div>
      <E d={0.2} r={-6} s={0.85} className="relative rounded-[2.4cqw] bg-white p-[2cqw] text-[#0f172a] shadow-2xl">
        <p className="mb-[1cqw] text-center font-display font-extrabold capitalize text-[clamp(0.7rem,3cqw,1.3rem)]">{MESES[m - 1]} {a}</p>
        <div className="grid grid-cols-7 gap-[0.5cqw] text-center font-bold text-[clamp(0.5rem,2.1cqw,0.95rem)]">
          {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, k) => <span key={'c' + k} className="text-[#475467]">{x}</span>)}
          {celdas.map((x, k) => (
            <span key={k} className="relative grid aspect-square place-items-center">
              {x === d && (
                <motion.span className="absolute inset-0 rounded-full" style={{ background: '#1d4ed8' }}
                  initial={{ scale: 0 }} animate={{ scale: [0, 1.25, 1] }} transition={{ duration: 0.6, delay: 1 }} />
              )}
              <span className="relative" style={x === d ? { color: '#fff' } : undefined}>{x || ''}</span>
            </span>
          ))}
        </div>
      </E>
    </Escenario>
  );
}

function F3() {
  return (
    <Escenario className="grid content-center justify-items-center gap-[2.4cqw] text-center">
      <Luces />
      <E d={0.1} s={0.5}>
        <motion.span className="inline-grid size-[16cqw] place-items-center rounded-full text-white" style={{ originY: 0.1, background: 'rgb(255 255 255 / 0.14)' }} animate={{ rotate: [0, 18, -16, 12, -8, 0] }} transition={{ duration: 1.2, delay: 0.5, repeat: Infinity, repeatDelay: 1.4 }}><BellRing className="size-[9cqw]" strokeWidth={1.6} /></motion.span>
      </E>
      <E d={0.7} y={-20} className="flex w-[78cqw] items-center gap-[2cqw] rounded-[2.4cqw] bg-white px-[3cqw] py-[2cqw] text-left text-[#0f172a] shadow-2xl">
        <span className="grid size-[7cqw] shrink-0 place-items-center rounded-[1.6cqw] text-[#1d4ed8]" style={{ background: '#e7eefc' }}><CalendarDays className="size-[4cqw]" strokeWidth={1.8} /></span>
        <span className="grid">
          <span className="font-extrabold text-[clamp(0.75rem,3.1cqw,1.3rem)]">Mañana vence tu declaración</span>
          <span className="text-[#475467] font-semibold text-[clamp(0.62rem,2.5cqw,1.05rem)]">Aviso un día antes, en tu calendario</span>
        </span>
      </E>
      <E d={1.6} s={0.7}><Pildora color={MENTA} tinta="#06302c">Así no pagas multas</Pildora></E>
    </Escenario>
  );
}

/* ---------- 4. Preguntar ---------- */

function Burbuja({ yo, d, children }) {
  return (
    <E d={d} x={yo ? 30 : -30} y={0} className={'max-w-[78%] rounded-[2.6cqw] px-[3cqw] py-[1.8cqw] font-semibold leading-snug shadow-xl text-[clamp(0.72rem,3cqw,1.3rem)] ' + (yo ? 'justify-self-end rounded-br-[0.6cqw]' : 'justify-self-start rounded-bl-[0.6cqw] bg-white text-[#0f172a]')}
      style={yo ? { background: TURQUESA, color: '#06302c' } : undefined}>
      {children}
    </E>
  );
}
function Escribiendo({ d }) {
  return (
    <motion.div className="flex w-fit gap-[0.8cqw] rounded-[2.6cqw] bg-white/90 px-[2.6cqw] py-[2cqw]" initial={{ opacity: 0, height: 'auto' }}
      animate={{ opacity: [0, 1, 1, 0] }} transition={{ duration: 1.3, delay: d, times: [0, 0.1, 0.85, 1] }}>
      {[0, 1, 2].map((k) => <motion.i key={k} className="block size-[1.4cqw] rounded-full bg-[#475467]" animate={{ y: [0, -4, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: k * 0.15 }} />)}
    </motion.div>
  );
}

function P1() {
  return (
    <Escenario className="grid content-center gap-[2cqw]">
      <Luces />
      <Burbuja yo d={0.2}>¿Puedo dar factura en el Nuevo RUS?</Burbuja>
      <div className="relative h-0"><div className="absolute left-0 top-0"><Escribiendo d={0.9} /></div></div>
      <Burbuja d={2.3}>
        No. En el Nuevo RUS solo das boletas de venta y tickets.
        <span className="mt-[1cqw] block"><span className="rounded-full px-[1.8cqw] py-[0.4cqw] text-[0.8em] font-bold" style={{ background: '#e7eefc', color: '#1d4ed8' }}>Fuente: SUNAT</span></span>
      </Burbuja>
    </Escenario>
  );
}

function P2() {
  return (
    <Escenario className="grid grid-cols-[1fr_1fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative h-[34cqw]">
        {[-10, 0, 10].map((r, k) => (
          <motion.div key={r} className="absolute left-[18%] top-[6%] h-[28cqw] w-[21cqw] rounded-[1.6cqw] bg-white p-[2cqw] shadow-xl"
            initial={{ rotate: 0, opacity: 0, y: 20 }} animate={{ rotate: r, opacity: 1, y: 0 }} transition={ent(0.2 + k * 0.2)}>
            <p className="font-extrabold text-[#1d4ed8] text-[2.6cqw]">{['gob.pe', 'SUNAT', 'SUNAT'][k]}</p>
            {[90, 70, 80, 60, 75].map((w, j) => <span key={j} className="mt-[1.2cqw] block h-[1cqw] rounded-full bg-[#e2e8f0]" style={{ width: w + '%' }} />)}
          </motion.div>
        ))}
        <motion.span className="absolute grid size-[11cqw] place-items-center rounded-full bg-white text-[#1d4ed8] shadow-2xl" initial={{ left: '5%', top: '40%', opacity: 0 }}
          animate={{ left: ['5%', '45%', '25%', '45%'], top: ['40%', '20%', '50%', '35%'], opacity: 1 }} transition={{ duration: 3.2, delay: 0.9, ease: 'easeInOut' }}><Search className="size-[6cqw]" strokeWidth={2.2} /></motion.span>
      </div>
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.6}><Grande>Solo fuentes oficiales</Grande></E>
        <E d={1.6} s={0.7}><Pildora color={MENTA} tinta="#06302c">Siempre te digo de dónde sale</Pildora></E>
      </div>
    </Escenario>
  );
}

function P3() {
  return (
    <Escenario className="grid content-center gap-[2cqw]">
      <Luces />
      <Burbuja yo d={0.2}>¿Quién gana el partido de hoy?</Burbuja>
      <div className="relative h-0"><div className="absolute left-0 top-0"><Escribiendo d={0.9} /></div></div>
      <Burbuja d={2.3}>No tengo información sobre eso. Solo respondo temas de SUNAT, y nunca invento.</Burbuja>
    </Escenario>
  );
}

/* ---------- 5. Mi contador (opcional) ---------- */

// Ejemplo en el RER calculado con el mismo motor de la app (ventas con IGV incluido)
export const EJEMPLO = { regimen: 'RER', ventas: 11800, comprasConFactura: 4720 };
function pagoEjemplo() {
  const L = motor.liquidar(EJEMPLO.regimen, EJEMPLO);
  return { igvVentas: Math.round(L.igvVentas), igvCompras: Math.round(L.igvCompras), renta: Math.round(L.renta), total: Math.round(L.total) };
}

function C1() {
  const papeles = [['Boleta', 'S/ 120', -40, -8], ['Factura', 'S/ 850', 40, 6], ['Compra', 'S/ 400', -30, 4], ['Boleta', 'S/ 75', 35, -5]];
  return (
    <Escenario className="grid grid-cols-[1fr_1fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative h-[36cqw]">
        {papeles.map(([t, m, x, r], k) => (
          <motion.div key={k} className="absolute left-[14%] top-0 flex w-[26cqw] items-baseline justify-between gap-[1cqw] rounded-[1.4cqw] bg-white px-[2cqw] py-[1.6cqw] text-[#0f172a] shadow-xl"
            initial={{ x: x + 'cqw', y: '-10cqw', rotate: r * 3, opacity: 0 }} animate={{ x: (k % 2 ? 4 : -2) + 'cqw', y: 8.4 * k + 'cqw', rotate: r / 2, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 120, damping: 14, delay: 0.2 + k * 0.45 }}>
            <span className="font-bold text-[#475467] text-[2.2cqw]">{t}</span>
            <span className="font-extrabold text-[3cqw]">{m}</span>
          </motion.div>
        ))}
      </div>
      <div className="relative grid gap-[2cqw]">
        <E d={0.3}><Texto>Ventas del mes (con IGV)</Texto><p className="font-display font-extrabold text-white text-[clamp(1.2rem,6cqw,2.8rem)] leading-none"><Cuenta a={EJEMPLO.ventas} d={0.6} /></p></E>
        <E d={0.9}><Texto>Compras con factura</Texto><p className="font-display font-extrabold text-white text-[clamp(1.2rem,6cqw,2.8rem)] leading-none"><Cuenta a={EJEMPLO.comprasConFactura} d={1.2} /></p></E>
      </div>
    </Escenario>
  );
}

function C2() {
  const L = pagoEjemplo();
  const filas = [['IGV de tus ventas (18 %)', L.igvVentas, '+'], ['IGV de tus compras', L.igvCompras, '−'], ['Renta (1,5 % sin IGV)', L.renta, '+']];
  return (
    <Escenario>
      <Luces />
      <E d={0.1} className="mb-[2cqw] flex items-center gap-[2cqw]"><Grande>¿Cuánto pago?</Grande><Pildora color={AMBAR} tinta="#3a2a0c">Ejemplo · RER</Pildora></E>
      <div className="grid gap-[1.2cqw]">
        {filas.map(([t, v, s], k) => (
          <E key={t} d={0.4 + k * 0.6} x={-20} y={0} className="flex items-center justify-between rounded-[1.8cqw] px-[2.6cqw] py-[1.3cqw] font-bold text-white text-[clamp(0.72rem,3cqw,1.3rem)]" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
            <span>{s} {t}</span><Cuenta a={v} d={0.5 + k * 0.6} />
          </E>
        ))}
        <E d={2.4} s={0.8} className="flex items-center justify-between rounded-[1.8cqw] px-[2.6cqw] py-[1.6cqw] font-extrabold text-[clamp(0.9rem,4cqw,1.8rem)]" style={{ background: MENTA, color: '#06302c' }}>
          <span>A pagar</span><Cuenta a={L.total} d={2.5} />
        </E>
      </div>
    </Escenario>
  );
}

function C3() {
  const L = pagoEjemplo();
  return (
    <Escenario className="grid grid-cols-[1.1fr_1fr] items-center gap-[4cqw]">
      <Luces />
      <E d={0.1} r={-4} s={0.85} className="relative rounded-[2cqw] bg-white p-[2.6cqw] text-[#0f172a] shadow-2xl">
        <p className="font-extrabold text-[2.8cqw]">Declara Fácil 621</p>
        <p className="font-bold text-[#475467] text-[2.1cqw]">Borrador · período del mes</p>
        {[['IGV', L.igvVentas - L.igvCompras], ['Renta', L.renta], ['Total', L.total]].map(([t, v], k) => (
          <div key={t} className="mt-[1.4cqw] flex items-center justify-between gap-[2cqw] text-[2.4cqw] font-bold">
            <span>{t}</span>
            <motion.span className="h-[2.6cqw] overflow-hidden whitespace-nowrap rounded bg-[#e7eefc] px-[1cqw] text-right text-[#1d4ed8]" initial={{ width: 0 }} animate={{ width: '15cqw' }} transition={{ duration: 0.6, delay: 0.6 + k * 0.4 }}>S/ {miles(v)}</motion.span>
          </div>
        ))}
        <motion.span className="absolute -right-[3cqw] -top-[3cqw] rounded-[1.4cqw] border-[0.6cqw] px-[1.6cqw] py-[0.6cqw] font-extrabold uppercase text-[2.2cqw]"
          style={{ borderColor: '#0b7a3d', color: '#0b7a3d', background: '#dcf5e6' }}
          initial={{ scale: 2, rotate: -25, opacity: 0 }} animate={{ scale: 1, rotate: 12, opacity: 1 }} transition={{ type: 'spring', stiffness: 300, damping: 15, delay: 2.1 }}>Listo para revisar</motion.span>
      </E>
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.5}><Grande>Tu borrador, listo</Grande></E>
        <E d={1.2}><Texto>Copias los montos a SUNAT, sin hacer cuentas.</Texto></E>
      </div>
    </Escenario>
  );
}

function C4() {
  const L = pagoEjemplo();
  const filas = [['IGV', L.igvVentas - L.igvCompras], ['Renta', L.renta]];
  return (
    <Escenario className="grid grid-cols-[1fr_1.15fr] items-center gap-[4cqw]">
      <Luces />
      {/* Celular con la pantalla de pago: montos, botón que se presiona y check de pagado */}
      <E d={0.1} s={0.8} r={-3} className="relative mx-auto w-[25cqw] rounded-[3.6cqw] bg-[#0b1f3a] p-[0.9cqw] shadow-2xl">
        <div className="relative grid h-[42cqw] content-start gap-[1.4cqw] overflow-hidden rounded-[2.8cqw] bg-white p-[2.2cqw] text-[#0f172a]">
          <span className="mx-auto mb-[0.4cqw] block h-[0.9cqw] w-[7cqw] rounded-full bg-[#0b1f3a]" />
          <p className="font-bold text-[#475467] text-[1.8cqw]">Pago del mes</p>
          <p className="font-display font-extrabold leading-none text-[4.6cqw]"><Cuenta a={L.total} d={0.5} /></p>
          <div className="grid gap-[0.8cqw] rounded-[1.4cqw] bg-[#eef2f6] p-[1.4cqw]">
            {filas.map(([t, v], k) => (
              <motion.div key={t} className="flex justify-between font-bold text-[1.8cqw]" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={ent(0.7 + k * 0.25)}>
                <span className="text-[#475467]">{t}</span><span>S/ {miles(v)}</span>
              </motion.div>
            ))}
          </div>
          <motion.span className="mt-[0.6cqw] whitespace-nowrap rounded-[1.4cqw] py-[1.2cqw] text-center font-extrabold text-[2cqw] text-white" style={{ background: '#1d4ed8' }}
            animate={{ scale: [1, 1, 0.92, 1] }} transition={{ duration: 0.5, delay: 1.5, times: [0, 0.3, 0.6, 1] }}>Pagar</motion.span>
          {/* Al pagar, la pantalla se cubre con el check */}
          <motion.div className="absolute inset-0 grid content-center justify-items-center gap-[1.4cqw] bg-white" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3, delay: 2 }}>
            <motion.span className="grid size-[12cqw] place-items-center rounded-full" style={{ background: '#dcf5e6', color: '#0b7a3d' }}
              initial={{ scale: 0 }} animate={{ scale: [0, 1.2, 1] }} transition={{ duration: 0.6, delay: 2.1 }}><Visto className="size-[6.4cqw]" strokeWidth={3} /></motion.span>
            <p className="font-extrabold text-[2.2cqw]">¡Pagado!</p>
            <p className="font-bold text-[#475467] text-[1.7cqw]">S/ {miles(L.total)}</p>
          </motion.div>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <motion.i key={k} className="absolute left-1/2 top-[38%] block size-[1.4cqw] rounded-[0.3cqw]" style={{ background: [TURQUESA, AMBAR, '#60a5fa', '#4be39a'][k % 4] }}
              initial={{ opacity: 0, x: 0, y: 0 }} animate={{ opacity: [0, 1, 0], x: Math.cos(k) * 60, y: Math.sin(k) * 50 - 20 }} transition={{ duration: 1, delay: 2.2 }} />
          ))}
        </div>
      </E>
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.4}><Grande>Tú solo pagas</Grande></E>
        <E d={1}><Texto>Declaras con tu Clave SOL en SUNAT. Yanapa nunca te la pide.</Texto></E>
        <E d={2.4} s={0.7}><Pildora color="#4be39a" tinta="#052e16">¡Al día este mes!</Pildora></E>
      </div>
    </Escenario>
  );
}


/* ---------- 6. Sacar tu RUC (persona natural) ---------- */

function U1() {
  const ruc = '10456789127'.split('');
  return (
    <Escenario className="grid content-center justify-items-center gap-[2.6cqw] text-center">
      <Luces />
      <E d={0.1}><Grande>¡Vamos por tu RUC!</Grande></E>
      <div className="flex gap-[0.9cqw]">
        {ruc.map((c, k) => (
          <motion.span key={k} className="grid h-[9.4cqw] w-[6.4cqw] place-items-center rounded-[1.4cqw] bg-white font-display font-extrabold text-[4.2cqw] text-[#0f172a]"
            initial={{ opacity: 0, y: -16, rotateX: -90 }} animate={{ opacity: 1, y: 0, rotateX: 0 }} transition={ent(0.4 + k * 0.12)}>{c}</motion.span>
        ))}
      </div>
      <E d={1.9} s={0.7}><Pildora color={MENTA} tinta="#06302c">11 dígitos que te identifican ante SUNAT</Pildora></E>
    </Escenario>
  );
}

function U2() {
  const cosas = [[IdCard, 'Tu DNI'], [Smartphone, 'Celular y correo'], [CalendarDays, 'Fecha de inicio'], [House, 'Tu domicilio'], [BriefcaseBusiness, 'Tu actividad (CIIU)'], [ChartNoAxesColumnIncreasing, 'Tu régimen']];
  return (
    <Escenario>
      <Luces />
      <E d={0.1}><Grande className="mb-[2.2cqw]">Ten a la mano</Grande></E>
      <div className="grid grid-cols-2 gap-[1.6cqw] @xl:grid-cols-3">
        {cosas.map(([Ic, t], k) => (
          <E key={t} d={0.4 + k * 0.32} s={0.7} className="flex items-center gap-[1.6cqw] rounded-[2cqw] px-[2cqw] py-[1.6cqw]" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
            <span className="grid size-[6.4cqw] shrink-0 place-items-center rounded-[1.6cqw] bg-white text-[#1d4ed8]"><Ic className="size-[3.6cqw]" strokeWidth={1.9} /></span>
            <span className="font-bold leading-tight text-white text-[clamp(0.62rem,2.6cqw,1.1rem)]">{t}</span>
          </E>
        ))}
      </div>
    </Escenario>
  );
}

function U3() {
  return (
    <Escenario className="grid grid-cols-[1fr_1.15fr] items-center gap-[4cqw]">
      <Luces />
      <E d={0.1} s={0.8} className="relative mx-auto grid h-[40cqw] w-[23cqw] content-center justify-items-center gap-[1.6cqw] rounded-[3.4cqw] border-[0.8cqw] border-[#0b1f3a] bg-white p-[2cqw] text-[#0f172a] shadow-2xl">
        <span className="text-center font-extrabold leading-tight text-[1.9cqw]">App Personas SUNAT</span>
        <span className="relative grid size-[14cqw] place-items-center overflow-hidden rounded-[1.6cqw] bg-[#e7eefc] text-[#1d4ed8]">
          <QrCode className="size-[11cqw]" strokeWidth={1.4} />
          <motion.span className="absolute inset-x-0 h-[0.6cqw] bg-[#0d9488]" initial={{ top: '0%' }} animate={{ top: ['0%', '96%', '0%'] }} transition={{ duration: 1.6, repeat: Infinity, delay: 0.6, ease: 'easeInOut' }} />
        </span>
        <motion.span className="grid size-[8cqw] place-items-center rounded-full text-white" style={{ background: '#0d9488' }}
          initial={{ scale: 0 }} animate={{ scale: [0, 1.15, 1] }} transition={{ duration: 0.6, delay: 2.4 }}><Fingerprint className="size-[5cqw]" strokeWidth={1.8} /></motion.span>
      </E>
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.3}><Texto>Opción 1</Texto></E>
        <E d={0.45}><Grande>Por internet</Grande></E>
        {['Entra a Sunat Virtual con tu DNI', 'Escanea el código QR', 'Valida tu huella'].map((t, k) => (
          <E key={t} d={0.9 + k * 0.6} x={-16} y={0} className="flex items-center gap-[1.4cqw]">
            <span className="grid size-[4.6cqw] shrink-0 place-items-center rounded-full bg-white font-extrabold text-[#1d4ed8] text-[2.4cqw]">{k + 1}</span>
            <span className="font-bold text-white text-[clamp(0.66rem,2.7cqw,1.15rem)]">{t}</span>
          </E>
        ))}
      </div>
    </Escenario>
  );
}

function U4() {
  return (
    <Escenario className="grid grid-cols-2 items-center gap-[4cqw]">
      <Luces />
      <E d={0.2} s={0.6} className="grid justify-items-center gap-[1.6cqw] rounded-[2.6cqw] px-[2cqw] py-[3cqw] text-center" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
        <motion.span className="grid size-[13cqw] place-items-center rounded-full text-[#3a2a0c]" style={{ background: AMBAR }}
          animate={{ rotate: [0, -18, 14, 0] }} transition={{ duration: 0.9, delay: 0.8 }}><KeyRound className="size-[7cqw]" strokeWidth={1.8} /></motion.span>
        <span className="font-display font-extrabold text-white text-[clamp(0.9rem,4cqw,1.7rem)]">Tu Clave SOL</span>
      </E>
      <E d={1.4} s={0.6} className="grid justify-items-center gap-[1.6cqw] rounded-[2.6cqw] px-[2cqw] py-[3cqw] text-center" style={{ background: 'rgb(255 255 255 / 0.13)' }}>
        <motion.span className="grid size-[13cqw] place-items-center rounded-full text-[#06302c]" style={{ background: MENTA }}
          animate={{ y: [0, -8, 0] }} transition={{ duration: 0.7, delay: 2 }}><MailCheck className="size-[7cqw]" strokeWidth={1.8} /></motion.span>
        <span className="font-display font-extrabold text-white text-[clamp(0.9rem,4cqw,1.7rem)]">Constancia en tu correo</span>
      </E>
    </Escenario>
  );
}

function U5() {
  return (
    <Escenario className="grid grid-cols-[1fr_1.15fr] items-center gap-[4cqw]">
      <Luces />
      <div className="relative grid justify-items-center">
        <E d={0.1} s={0.6}><span className="grid size-[20cqw] place-items-center rounded-[3cqw] bg-white text-[#1d4ed8] shadow-2xl"><Landmark className="size-[12cqw]" strokeWidth={1.5} /></span></E>
        <E d={1} x={-20} y={0} r={-8} className="absolute -bottom-[3cqw] -left-[1cqw] flex items-center gap-[1cqw] rounded-[1.4cqw] bg-white px-[1.8cqw] py-[1.2cqw] text-[#0f172a] shadow-xl">
          <IdCard className="size-[3.6cqw] text-[#1d4ed8]" strokeWidth={1.9} /><span className="font-extrabold text-[2.2cqw]">DNI</span>
        </E>
        <E d={1.5} x={20} y={0} r={8} className="absolute -bottom-[3cqw] -right-[1cqw] flex items-center gap-[1cqw] rounded-[1.4cqw] bg-white px-[1.8cqw] py-[1.2cqw] text-[#0f172a] shadow-xl">
          <FileText className="size-[3.6cqw] text-[#1d4ed8]" strokeWidth={1.9} /><span className="font-extrabold text-[2.2cqw]">Formulario 2119</span>
        </E>
      </div>
      <div className="relative grid gap-[1.6cqw]">
        <E d={0.3}><Texto>Opción 2</Texto></E>
        <E d={0.45}><Grande>En persona</Grande></E>
        <E d={2}><Texto>En un Centro de Servicios al Contribuyente de SUNAT.</Texto></E>
      </div>
    </Escenario>
  );
}

function U6() {
  const ruc = '10456789127'.split('');
  return (
    <Escenario className="grid content-center justify-items-center gap-[2.6cqw] text-center">
      <Luces />
      <E d={0.1}><Grande>¡Ya tienes tu RUC!</Grande></E>
      <div className="flex gap-[0.9cqw]">
        {ruc.map((c, k) => {
          const ultimo = k === ruc.length - 1;
          return (
            <motion.span key={k} className="grid h-[9.4cqw] w-[6.4cqw] place-items-center rounded-[1.4cqw] font-display font-extrabold text-[4.2cqw]"
              style={{ background: ultimo ? TURQUESA : 'rgba(255,255,255,0.85)', color: ultimo ? '#06302c' : '#0f172a' }}
              initial={{ opacity: 0 }} animate={ultimo ? { opacity: 1, scale: [1, 1.3, 1.2] } : { opacity: [0, 1, 0.4] }}
              transition={ultimo ? { duration: 1, delay: 0.9 } : { duration: 1.4, delay: 0.2 + k * 0.04 }}>{c}</motion.span>
          );
        })}
      </div>
      <E d={1.8} s={0.7}><Pildora color={AMBAR} tinta="#3a2a0c"><CalendarDays className="size-[3cqw]" strokeWidth={2} /> Mira tu último número en Fechas</Pildora></E>
    </Escenario>
  );
}

/* ---------- Catálogo ---------- */

export const CLIPS = [
  {
    id: 'regimen', titulo: '¿Qué régimen me toca?',
    escenas: [
      { dur: 5, Escena: R1, texto: '¡Hola! ¿Tienes un negocio en Puno? ¡Qué bien! Te ayudo a estar en regla con SUNAT.' },
      { dur: 6, Escena: R2, texto: 'Mira: hay cuatro regímenes, y cada uno tiene su límite de ventas al año.' },
      { dur: 6, Escena: R3, texto: 'Te pregunto solo lo necesario, una cosa a la vez. ¿No sabes algo? ¡Lo saltamos!' },
      { dur: 6.5, Escena: R4, texto: '¡Y listo! Te digo qué régimen te conviene, qué comprobantes dar y cuánto pagarías.' },
      { dur: 5, Escena: R5, texto: 'Y lo mejor: es gratis, no te pido tu DNI y funciona hasta sin señal.' }
    ]
  },
  {
    id: 'riesgo', titulo: '¿Me paso del límite?',
    escenas: [
      { dur: 6, Escena: G1, texto: '¿Tus ventas están creciendo? ¡Genial! Pero ojo: podrías pasarte del límite sin darte cuenta.' },
      { dur: 6, Escena: G2, texto: 'Yo miro cuánto usas del límite y cuánto creces cada mes, y te digo tu riesgo.' },
      { dur: 5.5, Escena: G3, texto: 'Te aviso en cuántos meses llegarías al tope si sigues así.' },
      { dur: 5.5, Escena: G4, texto: '¡Así te preparas con tiempo y sin sustos!' }
    ]
  },
  {
    id: 'fechas', titulo: 'Tus fechas de pago',
    escenas: [
      { dur: 5, Escena: F1, texto: '¿Cuándo te toca pagar? Solo dime el último número de tu RUC.' },
      { dur: 6, Escena: F2, texto: '¡Y ya está! Te muestro el día exacto en que vence, según el cronograma de SUNAT.' },
      { dur: 5.5, Escena: F3, texto: 'Guárdalo en tu calendario con aviso un día antes. ¡Chau multas!' }
    ]
  },
  {
    id: 'preguntar', titulo: 'Pregunta sin miedo',
    escenas: [
      { dur: 6.5, Escena: P1, texto: '¡Pregúntame con tus propias palabras, como a un amigo!' },
      { dur: 5.5, Escena: P2, texto: 'Te respondo solo con documentos oficiales de SUNAT, y siempre te digo la fuente.' },
      { dur: 6, Escena: P3, texto: 'Y si no sé algo, te lo digo con sinceridad. ¡Nunca invento!' }
    ]
  },
  {
    id: 'contador', titulo: 'Mi contador (opcional)',
    escenas: [
      { dur: 5.5, Escena: C1, texto: 'Con Mi contador anotas tus ventas y compras del mes. ¡Facilito!' },
      { dur: 6.5, Escena: C2, texto: 'Yo calculo cuánto te toca pagar. Por ejemplo, en el RER: el IGV más el 1,5 % de renta.' },
      { dur: 5.5, Escena: C3, texto: 'Te dejo el borrador de tu declaración listo para revisar.' },
      { dur: 6, Escena: C4, texto: 'Tú declaras con tu Clave SOL y pagas. ¡Yo nunca te pido tu clave!' }
    ]
  },
  {
    id: 'ruc', titulo: 'Sacar tu RUC',
    escenas: [
      { dur: 5.5, Escena: U1, texto: '¡Vamos a sacar tu RUC! Es tu número de 11 dígitos ante SUNAT, y lo necesitas para tu negocio.' },
      { dur: 6.5, Escena: U2, texto: 'Ten a la mano tu DNI, tu celular y correo, la fecha en que empiezas, tu domicilio, tu actividad y el régimen que elegiste.' },
      { dur: 6.5, Escena: U3, texto: 'Por internet: abre la App Personas SUNAT, entra a Sunat Virtual con tu DNI, escanea el código QR y valida tu huella.' },
      { dur: 5.5, Escena: U4, texto: 'Luego declaras tus datos, generas tu Clave SOL y te llega la constancia a tu correo. ¡Así de fácil!' },
      { dur: 6, Escena: U5, texto: '¿Prefieres en persona? Lleva tu DNI y el Formulario 2119 a un Centro de Servicios al Contribuyente de SUNAT.' },
      { dur: 5.5, Escena: U6, texto: '¡Listo! Con tu RUC, mira su último número en la pestaña Fechas para saber cuándo declarar.' }
    ]
  }
];
