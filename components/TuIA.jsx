'use client';
/* Tu IA: cada técnica del curso, trabajando con los datos de este negocio. Qué usó, qué salió y qué tan seguro está.
 * Las tarjetas también se usan en /ia con el negocio de ejemplo. */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import { BrainCircuit, ChevronRight, Dna, Gauge, GitBranch, Network, Scale, Users } from 'lucide-react';
import { Y, motor } from '@/lib/datos';
import { MESES_CORTOS, numero, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import Aprende from '@/lib/aprende';
import Ventas from '@/lib/ventas';
import IA from '@/lib/ia';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Campo, Lista, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';

const coma = (n) => String(n).replace('.', ',');

/* Lo que las técnicas necesitan del negocio. p: el perfil; n: { reg, cuentas, totales, saldos, reducido } */
export function datosIA(p, n, hoy) {
  const este = hoy.slice(0, 7), serie = [];
  for (const s of Contable.serie(motor, n, Contable.moverMes(este, -1), 12).reverse()) { if (!s.dato || !(s.dato.ventas > 0)) break; serie.unshift({ clave: s.clave, ventas: s.dato.ventas }); }
  const productos = p.productos.map((q) => ({ ...q, ritmo: Ventas.ritmo(q, p.docs, hoy) }));
  const compras = Object.keys(p.cuentas).flatMap((k) => p.cuentas[k]).filter((e) => e.tipo === 'compra');
  const ventas = Object.keys(p.cuentas).flatMap((k) => p.cuentas[k]).filter((e) => e.tipo === 'venta' && !e.resta);
  const docs = Object.values(p.docs).flat(), veces = {};
  docs.forEach((x) => { if (x.cliente.nombre) veces[x.cliente.nombre] = (veces[x.cliente.nombre] || 0) + 1; });
  const montos = ventas.map((e) => e.monto).sort((a, b) => a - b), mitad = montos[Math.floor(montos.length / 2)] || 0;
  // Cada venta, con lo que se sabía al venderla y si se fió
  const filas = ventas.map((e) => { const x = docs.find((y) => y.id === e.id), c = x ? x.cliente.nombre : ''; return { comprobante: e.comprobante === 'factura' ? 'factura' : 'boleta', monto: e.monto > mitad ? 'alto' : 'bajo', cliente: !c ? 'sin nombre' : veces[c] > 1 ? 'de siempre' : 'nuevo', clase: e.debe || e.cobro ? 'fiado' : 'contado' }; });
  const clientes = Ventas.clientes(p.docs, p.cuentas).map((c) => ({ id: c.doc || c.nombre, nombre: c.nombre, x: c.veces, y: c.total }));
  return { serie, productos, modelo: Aprende.entrenar(compras), ejemplos: compras.filter((e) => e.gasto && e.nota).length, filas, clientes };
}

// «Cómo funciona», en tres pasos cortos: lo que la persona tiene que entender, sin fórmulas
function Como({ entra, pasos, sale }) {
  return (
    <div className="grid gap-2 rounded-2xl border border-line p-4 text-sm">
      <p><b>Qué usa:</b> {entra}</p>
      <ol className="grid gap-1.5">{pasos.map((t, i) => <li key={i} className="grid grid-cols-[1.6rem_minmax(0,1fr)] gap-2"><span className="grid size-6 place-items-center rounded-full bg-brand-soft text-xs font-bold text-brand" aria-hidden="true">{i + 1}</span><span>{t}</span></li>)}</ol>
      <p><b>Qué te da:</b> {sale}</p>
    </div>
  );
}

const PREGUNTAS = { comprobante: '¿Qué comprobante fue?', monto: '¿El monto fue alto?', cliente: '¿Quién compró?' };
const RAMA = { factura: 'Factura', boleta: 'Boleta', alto: 'Más que la mitad de tus ventas', bajo: 'Menos', 'sin nombre': 'Sin nombre', 'de siempre': 'Un cliente de siempre', nuevo: 'Un cliente nuevo' };
function Nodo({ n }) {
  if (!n.ramas) return <span className={cx('inline-flex rounded-full px-3 py-1 text-sm font-bold', n.clase === 'fiado' ? 'bg-warn-soft text-warn' : 'bg-ok-soft text-ok')}>{n.clase === 'fiado' ? 'Suele fiarse' : 'Suele pagarse al contado'} · {Math.round(n.pureza * 100)} % de {n.n}</span>;
  return (
    <div className="grid gap-2">
      <p className="font-bold">{PREGUNTAS[n.pregunta]}</p>
      <ul className="grid gap-2 border-l-2 border-line pl-4">
        {n.ramas.map((r) => <li key={r.valor} className="grid gap-1.5"><span className="text-sm text-ink-2">{RAMA[r.valor]} →</span><Nodo n={r.hijo} /></li>)}
      </ul>
    </div>
  );
}

export function Fiado({ filas }) {
  const fiadas = filas.filter((f) => f.clase === 'fiado').length;
  const t = fiadas && fiadas < filas.length && filas.length >= 6 ? IA.arbol(filas, ['comprobante', 'monto', 'cliente'], 2) : null;
  return (
    <Tarjeta>
      <Cabeza tono="warn" Icono={GitBranch} titulo="Qué ventas terminas fiando" como="Árbol de decisión (ID3), con tus ventas" />
      {!t ? <p className="text-ink-2">Necesito al menos 6 ventas, y que alguna se haya fiado. Llevas {filas.length}{fiadas ? '' : ', ninguna fiada'}.</p> : (
        <>
          <p>De tus {filas.length} ventas, <b>{fiadas}</b> se fiaron. El árbol encontró la pregunta que mejor las separa:</p>
          <div className="rounded-2xl bg-surface-2 p-4">{t.ramas ? <Nodo n={t} /> : <p>Ninguna pregunta las separa bien todavía.</p>}</div>
        </>
      )}
      <Como entra="tus ventas: el comprobante, si el monto fue alto y quién compró, y si se fió." pasos={['Mide qué tan mezcladas están las ventas fiadas y las de contado (entropía).', 'Prueba cada pregunta y se queda con la que más las ordena.', 'Repite en cada rama hasta que el grupo queda ordenado o es muy chico.']} sale="una regla que se lee: qué tipo de venta suele terminar fiada, para pedir adelanto." />
    </Tarjeta>
  );
}

const NOMBRES_GRUPO = ['Te compran mucho', 'Regulares', 'De vez en cuando'];
export function Clientes({ clientes }) {
  const k = IA.kmeans(clientes, 3);
  const W = 320, H = 170, mx = Math.max(1, ...clientes.map((c) => c.x)), my = Math.max(1, ...clientes.map((c) => c.y));
  const COLOR = ['var(--serie-1)', 'var(--serie-2)', 'var(--ink-2)'];
  return (
    <Tarjeta>
      <Cabeza tono="accent" Icono={Users} titulo="Tus tipos de clientes" como="Agrupamiento k-means, con lo que te compran" />
      {!k ? <p className="text-ink-2">Necesito al menos 3 clientes con nombre en tus boletas o facturas. Llevas {clientes.length}.</p> : (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={k.grupos.map((g, i) => NOMBRES_GRUPO[i] + ': ' + g.miembros.map((m) => m.nombre).join(', ')).join('. ')}>
            <line x1="28" x2={W - 6} y1={H - 22} y2={H - 22} stroke="var(--line)" /><line x1="28" x2="28" y1="6" y2={H - 22} stroke="var(--line)" />
            <text x={W - 6} y={H - 6} fontSize="12" fill="var(--ink-2)" textAnchor="end">Veces que compró →</text>
            <text x="4" y="14" fontSize="12" fill="var(--ink-2)">S/</text>
            {k.grupos.map((g, i) => g.miembros.map((m) => <circle key={m.id} cx={28 + (m.x / mx) * (W - 48)} cy={(H - 22) - (m.y / my) * (H - 40)} r="7" fill={COLOR[i]} stroke="var(--surface)" strokeWidth="2"><title>{m.nombre}</title></circle>))}
          </svg>
          <ul className="grid gap-2">
            {k.grupos.map((g, i) => <li key={i} className="flex items-start gap-2"><i className="mt-1.5 size-3 shrink-0 rounded-full" style={{ background: COLOR[i] }} aria-hidden="true" /><span><b>{NOMBRES_GRUPO[i]}:</b> {g.miembros.map((m) => m.nombre).join(', ')}</span></li>)}
          </ul>
        </>
      )}
      <Como entra="cuántas veces te compró cada cliente y cuánto gastó." pasos={['Pone 3 centros al azar, separados entre sí.', 'Cada cliente se une al centro más cercano.', 'Cada centro se mueve al medio de su grupo, y se repite hasta que nada cambia.']} sale="tus clientes en 3 grupos, para cuidar a los que más te compran." />
    </Tarjeta>
  );
}

// Línea de los meses, con la tendencia y los dos pronósticos
function GraficoVentas({ serie, reg, red }) {
  const W = 420, H = 190, I = 22, D = 46, A = 18, B = 26;
  const y = serie.map((s) => s.ventas), todos = y.concat(reg ? [reg.siguiente] : [], red ? [red.siguiente] : []);
  const max = Math.max(...todos) * 1.1, n = y.length;
  const px = (i) => I + (i / n) * (W - I - D), py = (v) => A + (1 - v / max) * (H - A - B);
  const sig = (k) => MESES_CORTOS[(Number(serie[n - 1].clave.slice(5)) + k - 1) % 12];
  return (
    <figure className="grid gap-2">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={'Ventas de ' + n + ' meses' + (red ? '. La red pronostica ' + soles(red.siguiente) : '') + (reg ? '. La tendencia, ' + soles(reg.siguiente) : '')}>
        {[0.25, 0.5, 0.75, 1].map((f) => <line key={f} x1={I} x2={W - 4} y1={py(max * f / 1.1)} y2={py(max * f / 1.1)} stroke="var(--line)" strokeWidth="1" />)}
        {reg && <path d={'M' + px(0) + ' ' + py(reg.a) + ' L' + px(n) + ' ' + py(Math.max(0, reg.a + reg.b * n))} stroke="var(--ink-2)" strokeWidth="2" strokeDasharray="6 5" fill="none" />}
        <path d={y.map((v, i) => (i ? 'L' : 'M') + px(i) + ' ' + py(v)).join(' ')} stroke="var(--serie-1)" strokeWidth="2.5" fill="none" strokeLinejoin="round" />
        {y.map((v, i) => <circle key={i} cx={px(i)} cy={py(v)} r="4.5" fill="var(--serie-1)" stroke="var(--surface)" strokeWidth="2" />)}
        {red && <circle cx={px(n)} cy={py(red.siguiente)} r="7" fill="var(--serie-2)" stroke="var(--surface)" strokeWidth="2" />}
        {reg && <circle cx={px(n)} cy={py(reg.siguiente)} r="5" fill="var(--surface)" stroke="var(--ink-2)" strokeWidth="2" />}
        {serie.map((s, i) => <text key={s.clave} x={px(i)} y={H - 6} fontSize="13" fill="var(--ink-2)" textAnchor="middle">{MESES_CORTOS[Number(s.clave.slice(5)) - 1]}</text>)}
        <text x={px(n)} y={H - 6} fontSize="13" fontWeight="700" fill="var(--ink)" textAnchor="middle">{sig(1)}</text>
      </svg>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-2">
        <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-full bg-[var(--serie-1)]" aria-hidden="true" />Lo que vendiste</span>
        {red && <span className="inline-flex items-center gap-1.5"><i className="size-3 rounded-full bg-[var(--serie-2)]" aria-hidden="true" />Red neuronal</span>}
        {reg && <span className="inline-flex items-center gap-1.5"><i className="h-0.5 w-4 border-t-2 border-dashed border-ink-2" aria-hidden="true" />Tendencia (regresión)</span>}
      </figcaption>
    </figure>
  );
}

// Una curva chica: cómo baja el error o cómo sube la ganancia
function Curva({ valores, etiqueta, color = 'var(--brand)', baja }) {
  const W = 260, H = 64, max = Math.max(...valores), min = Math.min(...valores), r = max - min || 1;
  const d = valores.map((v, i) => (i ? 'L' : 'M') + (4 + i / (valores.length - 1) * (W - 8)).toFixed(1) + ' ' + (6 + (1 - (v - min) / r) * (H - 12)).toFixed(1)).join(' ');
  return <svg viewBox={`0 0 ${W} ${H}`} className="h-16 w-full max-w-72" role="img" aria-label={etiqueta}><line x1="4" x2={W - 4} y1={baja ? H - 6 : 6} y2={baja ? H - 6 : 6} stroke="var(--line)" /><path d={d} fill="none" stroke={color} strokeWidth="2.5" strokeLinejoin="round" /></svg>;
}

const TONO = { brand: 'bg-brand-soft text-brand', ok: 'bg-ok-soft text-ok', warn: 'bg-warn-soft text-warn', accent: 'bg-accent-soft text-accent-ink', danger: 'bg-danger-soft text-danger' };
function Cabeza({ Icono, titulo, como, tono = 'brand' }) {
  return (
    <div className="flex items-start gap-3">
      <span className={cx('grid size-11 shrink-0 place-items-center rounded-xl', TONO[tono])} aria-hidden="true"><Icono className="size-6" strokeWidth={1.75} /></span>
      <div className="grid leading-tight"><h2 className="text-xl font-bold">{titulo}</h2><p className="text-sm text-ink-2">{como}</p></div>
    </div>
  );
}

export function Pronostico({ serie }) {
  const y = serie.map((s) => s.ventas), reg = IA.regresion(y), red = useMemo(() => IA.red(y), [y.join()]);
  const sigue = serie.length ? MESES_CORTOS[Number(serie[serie.length - 1].clave.slice(5)) % 12] : '';
  return (
    <Tarjeta>
      <Cabeza tono="brand" Icono={Network} titulo="Cuánto venderías el próximo mes" como="Red neuronal y regresión lineal, con tus meses cerrados" />
      {!reg ? <p className="text-ink-2">Necesito al menos 3 meses cerrados. Llevas {serie.length}.</p> : (
        <>
          <GraficoVentas serie={serie} reg={reg} red={red} />
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-sm text-ink-2">Red neuronal</dt><dd>{red ? <><strong className="font-display text-2xl">{soles(red.siguiente)}</strong><span className="block text-sm text-ink-2">En su prueba con el último mes falló {red.error} %.</span></> : <span className="text-sm">Necesita 6 meses cerrados. Llevas {serie.length}.</span>}</dd></div>
            <div className="rounded-2xl bg-surface-2 p-4"><dt className="text-sm text-ink-2">Tendencia</dt><dd><strong className="font-display text-2xl">{soles(reg.siguiente)}</strong><span className="block text-sm text-ink-2">{reg.b >= 0 ? 'Sube' : 'Baja'} unos {soles(Math.abs(Math.round(reg.b)))} al mes. Ajuste R² = {coma(reg.r2)}.</span></dd></div>
          </dl>
          {red && (
            <details className="group rounded-2xl border border-line px-4 py-3">
              <summary className="cursor-pointer font-bold">Cómo aprendió la red</summary>
              <div className="mt-3 grid gap-2 text-sm">
                <p>Mira {red.entradas} meses seguidos y dice el que viene. Tiene {red.ocultas} neuronas ocultas y aprendió con {red.ejemplos} ejemplos de tus meses, en 1 500 vueltas. El error bajó así:</p>
                <Curva valores={red.perdidas} baja etiqueta={'El error bajó de ' + red.perdidas[0] + ' a ' + red.perdidas[red.perdidas.length - 1]} />
                <p className="text-ink-2">Con pocos meses, una red aprende poco: por eso se muestra junto a la regresión, que es más simple.</p>
              </div>
            </details>
          )}
          <Como entra="lo que vendiste cada mes." pasos={['La regresión traza la recta que mejor pasa por tus meses y la alarga un mes.', 'La red neuronal mira 3 meses seguidos y aprende a decir el que viene, corrigiéndose miles de veces.', 'Antes de creerle, se prueba con un mes que ya pasó y se mide cuánto falló.']} sale={'cuánto venderías en ' + sigue + ', para planificar tus compras. No es una promesa.'} />
        </>
      )}
    </Tarjeta>
  );
}

export function PlanCompras({ productos, inicial = 2000 }) {
  const app = useApp(); // en /ia no hay app alrededor
  const [texto, setTexto] = useMemoria('ia:presupuesto', String(inicial));
  const [r, setR] = useState(null);
  const sirven = productos.filter((q) => q.costo > 0 && q.ritmo > 0);
  const buscar = (e) => {
    e.preventDefault();
    const p = numero(texto);
    if (!(p > 0)) { app?.aviso('Escribe tu presupuesto'); return; }
    setR(IA.genetico(sirven, p, { semilla: Math.round(p) }) || { vacio: true });
  };
  return (
    <Tarjeta>
      <Cabeza tono="ok" Icono={Dna} titulo="Qué comprar con tu presupuesto" como="Algoritmo genético, con lo que vendes cada día" />
      {!sirven.length ? <p className="text-ink-2">Necesito productos con su costo y ventas en al menos dos días distintos de este mes.</p> : (
        <>
          <form onSubmit={buscar} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
            <Campo id="ia-presupuesto" etiqueta="Tengo para comprar" prefijo="S/" inputMode="decimal" value={texto} onChange={(e) => { setTexto(e.target.value); setR(null); }} />
            <Boton type="submit" ancho={false}>Buscar el mejor plan</Boton>
          </form>
          {r?.vacio && <p className="text-ink-2">Con lo que tienes ahora te alcanza para el mes: no hace falta comprar.</p>}
          {r?.plan && (
            <>
              <ul className="grid divide-y divide-line">
                {r.plan.map((x) => <li key={x.id} className="flex items-baseline justify-between gap-3 py-2"><span><strong>{coma(x.cant)}</strong> × {x.nombre}</span><span className="text-right text-sm text-ink-2"><b className="text-ink">{soles(x.costo)}</b> · ganarías {soles(x.gana)}</span></li>)}
              </ul>
              <p>Gastas <strong>{soles(r.costo)}</strong> y ganarías cerca de <strong>{soles(r.ganancia)}</strong> en {r.dias} días.</p>
              <div className="grid gap-1 text-sm text-ink-2">
                <p>La mejor ganancia subió así en sus {r.generaciones.length} generaciones:</p>
                <Curva valores={r.generaciones} color="var(--ok-solid)" etiqueta={'La ganancia del mejor plan subió de ' + soles(r.generaciones[0]) + ' a ' + soles(r.generaciones[r.generaciones.length - 1])} />
              </div>
            </>
          )}
        </>
      )}
      <Como entra="tu presupuesto, el costo y el precio de cada producto, cuánto te queda y cuánto vendes al día." pasos={['Arma 40 planes de compra al azar: cuántos de cada producto.', 'Se quedan los planes que más ganan sin pasarse; se cruzan entre ellos y algunos cambian un poco.', 'Se repite 60 generaciones, y el mejor plan nunca se pierde.']} sale="qué comprar con tu plata para ganar más en 30 días." />
    </Tarjeta>
  );
}

export function Gastos({ modelo, ejemplos }) {
  const propias = Object.keys(modelo.propias).slice(-8).map((w) => [w, Object.keys(modelo.propias[w])[0]]);
  return (
    <Tarjeta>
      <Cabeza tono="accent" Icono={BrainCircuit} titulo="En qué gastas" como="Bayes ingenuo, con las palabras de tus compras" />
      <p>Aprendió de <strong>{ejemplos === 1 ? '1 compra' : ejemplos + ' compras'}</strong> tuyas. Cuando escribes una compra, calcula en qué fue; si no llega a 60 % de seguridad, te pregunta.</p>
      {propias.length > 0 ? <ul className="flex flex-wrap gap-2">{propias.map(([w, g]) => <li key={w} className="rounded-full bg-surface-2 px-3 py-1 text-sm"><b>{w}</b> → {Contable.GASTOS[g]}</li>)}</ul> : <p className="text-sm text-ink-2">Todavía usa solo las palabras con que empieza.</p>}
      <Como entra="lo que escribes en cada compra y en qué fue." pasos={['Cuenta con qué palabras anotaste cada tipo de gasto.', 'Con una compra nueva, calcula la probabilidad de cada tipo según sus palabras.', 'Si ninguno llega a 60 %, no adivina: te pregunta y lo recuerda.']} sale="el tipo de gasto ya elegido cuando anotas, y un aviso si un monto es mucho mayor que los de siempre." />
    </Tarjeta>
  );
}

export function Regimen({ resultado, alVer }) {
  const motivos = resultado.dicho ? [] : resultado.explicacion.filter((e) => e.hecho !== 'regimen').slice(0, 2);
  return (
    <Tarjeta>
      <Cabeza Icono={Scale} titulo={'Tu régimen: ' + resultado.nombre} como="Sistema experto con encadenamiento hacia atrás" />
      {motivos.length ? <ul className="grid list-disc gap-1 pl-5 marker:text-brand">{motivos.map((e) => <li key={e.id}>{e.texto}</li>)}</ul> : <p className="text-ink-2">Es el que nos dijiste. Si respondes unas preguntas, el sistema experto lo revisa con las reglas de SUNAT.</p>}
      <Como entra="si eres persona o empresa, cuánto vendes y compras, si te piden factura, tus equipos y trabajadores." pasos={['Empieza por la meta: ¿qué régimen te toca?', 'Busca las reglas de SUNAT que llevan a cada régimen y revisa sus condiciones.', 'Si falta un dato, lo pregunta; si no lo sabes, lo marca sin confirmar.']} sale="tu régimen, con la regla y el enlace de SUNAT que lo explican." />
      {alVer && <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={alVer}>{motivos.length ? 'Ver regla por regla' : 'Revisarlo'}</Boton>}
    </Tarjeta>
  );
}

export function Limite({ reg, serie, tasa, alVer }) {
  const lim = reg === 'RER' ? 'RER' : reg === 'NRUS' || reg === 'RMT' ? reg : null;
  if (!lim || !serie.length) return null;
  const sin = (v) => (lim === 'NRUS' ? v : v / (1 + (tasa || 18) / 100)), y = serie.map((s) => sin(s.ventas)), v = y[y.length - 1];
  const crec = y.length > 1 && y[y.length - 2] > 0 ? Math.round((v / y[y.length - 2] - 1) * 100) : 0;
  const L = motor.limiteMensual(lim), r = Y.riesgoDifuso(v, L.mensual, crec);
  const color = { bajo: 'bg-ok-solid', medio: 'bg-warn', alto: 'bg-danger' }[r.nivel];
  return (
    <Tarjeta>
      <Cabeza tono="danger" Icono={Gauge} titulo={'Riesgo de pasar tu límite: ' + r.nivel} como="Lógica difusa, con tus ventas y cuánto crecen" />
      <div className="grid gap-1.5">
        <div className="flex justify-between text-sm"><span>Usas el {Math.round(r.usoPct)} % del límite del {L.nombre}</span><b>{r.puntaje} de 100</b></div>
        <span className="h-3 overflow-hidden rounded-full bg-surface-2" aria-hidden="true"><span className={cx('block h-full rounded-full', color)} style={{ width: Math.max(3, r.puntaje) + '%' }} /></span>
      </div>
      <p className="text-sm text-ink-2">El mes pasado tus ventas {crec >= 0 ? 'crecieron' : 'bajaron'} {Math.abs(crec)} %.</p>
      <Como entra="tus ventas del mes y cuánto crecieron." pasos={['«Cerca del límite» no es sí o no: tus ventas pueden ser un poco «medio» y un poco «alto» a la vez.', 'Nueve reglas juntan tus ventas y tu crecimiento: por ejemplo, si vendes alto y creces rápido, el riesgo es alto.', 'Se juntan todas las reglas y su centro da el puntaje de 0 a 100.']} sale="tu riesgo, con meses de anticipación para que decidas a tiempo." />
      {alVer && <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={alVer}>Moverlo con otros números</Boton>}
    </Tarjeta>
  );
}

export default function TuIA() {
  const { perfil, ir, setWizard } = useApp();
  const { negocio, hoy, tasa } = useNegocio();
  const d = datosIA(perfil, negocio, hoy);
  const quien = perfil.resultado;
  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Tu IA" texto="Ocho técnicas del curso de inteligencia artificial, trabajando con los datos de tu negocio. Todas corren en tu dispositivo." />
      <ul className="flex flex-wrap gap-2" aria-label="Técnicas">
        {['Sistema experto', 'Lógica difusa', 'Red neuronal', 'Regresión lineal', 'Algoritmo genético', 'k-means', 'Árbol de decisión', 'Bayes ingenuo'].map((t) => <li key={t} className="rounded-full border border-line bg-surface px-3 py-1 text-sm font-semibold">{t}</li>)}
      </ul>
      <Lista className="grid items-start gap-5 lg:grid-cols-2">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Pronostico serie={d.serie} />
          <Clientes clientes={d.clientes} />
          <Gastos modelo={d.modelo} ejemplos={d.ejemplos} />
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <PlanCompras productos={d.productos} />
          <Fiado filas={d.filas} />
          <Regimen resultado={quien} alVer={quien.dicho || !perfil.hechos.ventas_mes ? () => { setWizard({ hechos: {}, orden: [], dir: 1 }); ir('regimen'); } : () => { setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 }); ir('regimen'); }} />
          <Limite reg={negocio.reg} serie={d.serie} tasa={tasa} alVer={() => ir('riesgo')} />
        </div>
      </Lista>
      <Link href="/ia" className="inline-flex min-h-11 items-center gap-1 justify-self-start font-bold">Cómo funciona cada técnica, paso a paso<ChevronRight className="size-4" aria-hidden="true" /></Link>
    </div>
  );
}

// La marca de las pantallas que usan IA: dice qué técnica y lleva a «Tu IA»
export function MarcaIA({ children }) {
  const { ir } = useApp();
  return <button type="button" onClick={() => ir('ia')} className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 text-left text-sm font-bold text-brand hover:underline"><BrainCircuit className="size-4 shrink-0" aria-hidden="true" />{children}</button>;
}

