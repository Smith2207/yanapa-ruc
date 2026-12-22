'use client';
// 1. Mi régimen: sistema experto con encadenamiento hacia atrás (RF-01, RF-02, RF-03).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PAPEL, RELATOS, motor, reglas } from '@/lib/datos';
import { copiar, numero, soles, miles } from '@/lib/util';
import { Boton, Campo, Enlace, Escuchar, Fuente, Fuentes, Lista, Marca, Monto, Tarjeta, cx, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import { ArrowLeft, BookOpen, Building2, CalendarCheck, CircleDot, Copy, Gauge, Info, ListChecks, Printer, ReceiptText, ShoppingBag, UserRound, Wallet } from 'lucide-react';
import Escalera from './Escalera';
import Acordeon from './Acordeon';
import { Opinion } from './Opinion';
import { useMemoria } from '@/lib/memoria';
import { Impreso } from './Impreso';
import { marca } from '@/lib/marca';

const MAXIMO = Object.keys(reglas.preguntas).length; // según lo que contestes pueden ser menos
const RESUMEN = { mes: Wallet, comprobante: ReceiptText, anio: CalendarCheck };
const ICONOS = { natural: UserRound, juridica: Building2, si: ReceiptText, no: ShoppingBag };

function useMovil() {
  const [m, setM] = useState(false);
  useEffect(() => {
    const q = window.matchMedia('(max-width: 639px)');
    const f = () => setM(q.matches);
    f();
    q.addEventListener('change', f);
    return () => q.removeEventListener('change', f);
  }, []);
  return m;
}

export default function Regimen() {
  const { wizard, setWizard, setRiesgo } = useApp();
  const r = motor.inferir(wizard.hechos);
  const movil = useMovil();

  const responder = (hecho, valor) => {
    if (hecho === 'ventas_mes') setRiesgo((x) => ({ ...x, ventas: '' })); // Riesgo vuelve a tomar las ventas nuevas
    setWizard((w) => ({ hechos: { ...w.hechos, [hecho]: valor }, orden: [...w.orden, hecho], dir: 1 }));
  };
  const atras = () => setWizard((w) => {
    const orden = w.orden.slice(0, -1);
    const hechos = { ...w.hechos };
    delete hechos[w.orden[w.orden.length - 1]];
    return { hechos, orden, dir: -1 };
  }, true);
  // Vuelve a una sola pregunta y conserva las demás; «antes» permite arrepentirse
  const cambiar = (hecho) => setWizard((w) => {
    const hechos = { ...w.hechos };
    delete hechos[hecho];
    return { hechos, orden: w.orden.filter((k) => k !== hecho), dir: -1, antes: { hechos: w.hechos, orden: w.orden, dir: 1 } };
  });
  const reiniciar = () => setWizard({ hechos: {}, orden: [], dir: 1 });
  const saltarTodo = () => setWizard((w) => {
    const hechos = { ...w.hechos }, orden = [...w.orden];
    for (let i = 0; i < 10; i++) {
      const x = motor.inferir(hechos);
      if (x.estado === 'pregunta' && x.opcional) { hechos[x.hecho] = null; orden.push(x.hecho); } else break;
    }
    return { hechos, orden, dir: 1 };
  });

  return r.estado === 'pregunta'
    ? <Pregunta p={r} n={wizard.orden.length + 1} dir={wizard.dir} ventas={wizard.hechos.ventas_mes} movil={movil} responder={responder} saltarTodo={saltarTodo}
      cambia={!!wizard.antes} atras={wizard.antes ? () => setWizard(wizard.antes) : wizard.orden.length ? atras : null} />
    : <Resultado r={r} movil={movil} cambiar={cambiar} reiniciar={reiniciar} />;
}

function Pregunta({ p, n, dir, ventas, movil, responder, atras, cambia, saltarTodo }) {
  const { abrir, tocado } = useApp();
  const [valor, setValor] = useState('');
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState(null);
  const titulo = useRef(null);
  useEffect(() => {
    setValor(''); setError(''); setElegida(null);
    if (tocado) titulo.current?.focus({ preventScroll: true }); // al abrir la página nadie ha pedido nada: no se mueve el foco
  }, [p.hecho]);

  const enviar = (e) => {
    e.preventDefault();
    const v = numero(valor);
    if (v === null) { setError('Escribe solo números, por ejemplo 4500.'); return; }
    responder(p.hecho, v);
  };
  const avance = n / MAXIMO;

  return (
    <Pantalla hero={
      <Hero compacto={movil} titulo="¿Qué régimen te corresponde?" texto={movil ? null : 'Una pregunta a la vez.'} animacion={n === 1 ? 'regimen' : null}>
        {n > 1 && !movil && <Escalera ventasMes={ventas ?? null} anima={n === 2} />}
      </Hero>
    }>
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-sm font-bold text-ink-2">
          <span>{cambia ? 'Cambia tu respuesta' : 'Pregunta ' + n + ' de ' + MAXIMO}</span>
          {atras && <button type="button" onClick={atras} className="cursor-pointer underline underline-offset-4 hover:text-ink"><span className="inline-flex items-center gap-1"><ArrowLeft className="size-4" aria-hidden="true" />{cambia ? 'Dejarla igual' : 'Anterior'}</span></button>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <motion.div className="h-full rounded-full bg-brand" initial={false} animate={{ width: avance * 100 + '%' }} transition={suave} />
        </div>
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div key={p.hecho} custom={dir}
          variants={{ entra: (d) => ({ opacity: 0, x: 40 * d }), centro: { opacity: 1, x: 0 }, sale: (d) => ({ opacity: 0, x: -40 * d }) }}
          initial="entra" animate="centro" exit="sale" transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          className="grid gap-4 rounded-3xl bg-surface p-5 sm:p-7 shadow-suave">
          <h2 ref={titulo} tabIndex={-1} className="text-2xl sm:text-3xl font-extrabold leading-tight outline-none">{p.texto}</h2>
          {p.ayuda && <p className="text-ink-2">{p.ayuda}</p>}

          {p.tipo === 'opcion' ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {p.opciones.map((o) => (
                <motion.button key={o.valor} type="button" disabled={!!elegida} whileTap={{ scale: 0.97 }} whileHover={elegida ? undefined : { y: -2 }} transition={resorte}
                  onClick={() => { setElegida(o.valor); setTimeout(() => responder(p.hecho, o.valor), window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 200); }}
                  className={cx('flex min-h-20 items-center gap-4 rounded-2xl border-2 px-5 py-4 text-left text-lg font-bold cursor-pointer transition-colors',
                    elegida === o.valor ? 'border-brand bg-brand text-brand-ink' : 'border-line bg-surface-2/60 hover:border-brand/60')}>
                  {(() => { const I = ICONOS[o.valor] || CircleDot; return (
                    <span className={cx('grid size-12 shrink-0 place-items-center rounded-2xl transition-colors', elegida === o.valor ? 'bg-white/20 text-brand-ink' : 'bg-brand-soft text-brand')} aria-hidden="true">
                      <I className="size-6" strokeWidth={1.75} />
                    </span>
                  ); })()}
                  <span>{o.texto}</span>
                </motion.button>
              ))}
            </div>
          ) : (
            <form onSubmit={enviar} noValidate className="grid gap-3">
              <Campo id="in-hecho" etiqueta="Tu respuesta" inputMode="decimal" value={valor} onChange={(e) => { setValor(e.target.value); setError(''); }}
                prefijo={p.unidad === 'S/' ? 'S/' : null} sufijo={p.unidad && p.unidad !== 'S/' ? p.unidad : null} error={error} placeholder="0" autoFocus />
              <Boton type="submit">Continuar</Boton>
              {p.opcional && (
                <div className="grid gap-1 sm:grid-cols-2 sm:gap-3">
                  <Boton variante="secundario" onClick={() => responder(p.hecho, null)}>No sé, saltar</Boton>
                  <Boton variante="fantasma" onClick={saltarTodo}>Saltar las que faltan y ver mi resultado</Boton>
                </div>
              )}
            </form>
          )}
        </motion.div>
      </AnimatePresence>

      {n === 1 && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ...suave, delay: 0.2 }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl bg-surface p-5">
          <div>
            <p className="font-bold">¿Todavía no tienes RUC?</p>
            <p className="text-sm text-ink-2">Los pasos oficiales de SUNAT, con una lista para ir marcando.</p>
          </div>
          <Boton variante="suave" ancho={false} onClick={() => abrir('guia')}>Ver cómo sacarlo</Boton>
        </motion.div>
      )}
    </Pantalla>
  );
}

function Resultado({ r, movil, cambiar, reiniciar }) {
  const { wizard, ir, setRiesgo, perfil, llevarCuentas, aviso } = useApp();
  const [situacion] = useMemoria('situacion', null); // vino desde «Mis ingresos»
  const final = r.explicacion[r.explicacion.length - 1];
  const motivos = r.explicacion.filter((e) => e.hecho !== 'regimen');
  useEffect(() => { document.getElementById('contenido')?.focus({ preventScroll: true }); }, []); // el lector de pantalla sigue en el resultado
  const limite = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;

  const hoja = PAPEL.resultado(r, wizard.hechos), falta = PAPEL.falta(r);
  // Vuelve a preguntar solo lo que se saltó; lo demás ya está contestado
  const completar = () => setWizard((w) => {
    const orden = w.orden.filter((k) => w.hechos[k] !== null);
    return { hechos: Object.fromEntries(orden.map((k) => [k, w.hechos[k]])), orden, dir: 1 };
  });

  return (
    <Pantalla hero={
      <Hero previo="Tu régimen" titulo={r.nombre} texto={final.texto}>
        {!movil && <Escalera ventasMes={wizard.hechos.ventas_mes} estados={r.estados} />}
      </Hero>
    } lado={
      <div className="grid grid-cols-1 gap-3">
        <Acordeon Icono={ListChecks} titulo="Tus respuestas" detalle="Cámbialas si quieres">
          {PAPEL.respuestas(wizard.hechos).map((x) => (
            <div key={x.hecho} className="flex items-center justify-between gap-3 border-t border-line pt-2 first:border-0 first:pt-0">
              <span className="grid min-w-0 leading-tight"><span className="text-sm text-ink-2">{x.nombre}</span><strong>{x.valor}</strong></span>
              <Boton variante="suave" chico ancho={false} aria-label={'Cambiar: ' + x.nombre} onClick={() => cambiar(x.hecho)}>Cambiar</Boton>
            </div>
          ))}
        </Acordeon>
        {r.fichas.length > 0 && (
          <Acordeon Icono={BookOpen} titulo={'Cómo funciona ' + r.fichas.map((f) => (f.clave === 'NRUS' ? 'el Nuevo RUS' : f.clave === 'RG' ? 'el Régimen General' : 'el ' + f.clave)).join(' y ')} detalle="Pagos y límites">
            {r.fichas.map((f) => (
              <div key={f.clave} className="grid gap-2 border-t border-line pt-3 first:border-0 first:pt-0">
                {r.fichas.length > 1 && <strong className="font-display text-lg">{f.clave === 'NRUS' ? 'Nuevo RUS' : f.clave === 'RG' ? 'Régimen General' : f.clave}</strong>}
                {f.filas.map((x) => <div key={x.titulo}><strong className="block">{x.titulo}</strong><span>{x.texto}</span></div>)}
                <Fuente fuente={f.norma} />
              </div>
            ))}
          </Acordeon>
        )}
        {r.notas.length > 0 && (
          <Acordeon Icono={Info} titulo="Ten en cuenta" detalle={r.notas.length === 1 ? '1 detalle' : r.notas.length + ' detalles'}>
            <ul className="grid list-disc gap-2 pl-5 marker:text-brand">{r.notas.map((t) => <li key={t}>{t}</li>)}</ul>
            {r.regimen === 'RER_RMT' && <a href={reglas.fuentes.rer_actividades.url} target="_blank" rel="noopener noreferrer">Ver las actividades que no pueden estar en el RER</a>}
          </Acordeon>
        )}
        {limite && <Enlace Icono={Gauge} titulo="¿Me acerco al límite?" detalle="Míralo con tus ventas" onClick={() => { setRiesgo({ regimen: limite, ventas: String(wizard.hechos.ventas_mes ?? ''), crec: '' }); ir('riesgo'); }} />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <Boton variante="fantasma" chico ancho={false} className="px-1!" onClick={async () => aviso((await copiar(PAPEL.texto(hoja))) ? 'Resumen copiado' : 'No se pudo copiar')}><Copy className="size-4" aria-hidden="true" />Copiar resumen</Boton>
          <Boton variante="fantasma" chico ancho={false} className="px-1!" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" />Imprimir o PDF</Boton>
          <Impreso hoja={hoja} />
        </div>
      </div>
    }>
      <Lista className="grid gap-5">
        {/* Lo que la persona vino a saber, antes que los motivos */}
        <Tarjeta destacada titulo="En resumen" extra={<Escuchar texto={() => RELATOS.resultado(r)} />}>
          <dl className="grid gap-3">
            {motor.resumen(r, wizard.hechos).map((x) => {
              const I = RESUMEN[x.id];
              return (
                <div key={x.id} className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><I className="size-5" strokeWidth={1.75} /></span>
                  <div className="min-w-0 leading-tight">
                    <dt className="text-sm text-ink-2">{x.titulo}</dt>
                    <dd><strong className="block font-display text-xl">{x.valor}</strong><span className="text-sm">{x.detalle}</span></dd>
                  </div>
                </div>
              );
            })}
          </dl>
          {falta && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-soft px-4 py-3 text-warn">
              <p className="min-w-0 flex-1 basis-48 font-semibold">{falta}</p>
              <Boton variante="secundario" chico ancho={false} onClick={completar}>Completar</Boton>
            </div>
          )}
          {situacion?.h?.fuentes?.length > 0 && <Boton variante="secundario" onClick={() => ir('situacion')}>Volver a mis ingresos</Boton>}
          <div className="grid gap-1">
            <Boton onClick={() => llevarCuentas(wizard.hechos)}>{perfil.activo && !perfil.demo ? 'Usar este régimen en mi negocio' : `Llevar mis cuentas con ${marca.nombre}`}</Boton>
            <p className="text-center text-sm text-ink-2">{perfil.activo && !perfil.demo ? 'Tus cuentas pasan a este régimen.' : 'Te digo cuánto y cuándo pagas cada mes. Gratis.'}</p>
          </div>
        </Tarjeta>

        {r.comparacion && <Comparador c={r.comparacion} />}

        <Tarjeta titulo="¿Por qué?">
          {motivos.map((e) => (
            <div key={e.id} className="flex gap-3">
              <Marca ok={e.valor !== 'no'} />
              <p><strong>{e.etiqueta}{e.valor !== 'no' ? ': sí puedes. ' : ': no. '}</strong>{e.texto}</p>
            </div>
          ))}
          <Fuentes lista={motivos.map((e) => e.norma)} />
        </Tarjeta>

        <motion.div variants={{ oculto: { opacity: 0 }, visible: { opacity: 1 } }} className="grid gap-2">
          <Opinion tipo="regimen" clave={r.regimen} pregunta="¿Te sirvió este resultado?" className="rounded-2xl border border-line bg-surface px-4 py-3" />
          <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-1!" onClick={reiniciar}>Empezar de nuevo</Boton>
        </motion.div>
      </Lista>
    </Pantalla>
  );
}

// RER o RMT: cuánto pagarías en cada uno, la regla simple y, si lo pide, la prueba con su ganancia
function Comparador({ c }) {
  const K = motor.constantes;
  const ventasMes = c.ventasAnio / 12;
  return (
    <Tarjeta titulo="RER o RMT: ¿cuál te conviene?">
      <p className="text-ink-2">De renta, con ventas de {soles(ventasMes)}, cada mes pagarías:</p>
      <div className="grid grid-cols-2 gap-3">
        {[['RER', c.rerMes, 'Y ya no declaras renta al año.'], ['RMT', c.rmtAdelantoMes, 'Y al año, ' + K.rmt_renta_t1 + '\u00a0% de tu ganancia.']].map(([n, v, t]) => (
          <div key={n} className="grid content-start gap-1 rounded-2xl bg-surface-2 p-4">
            <span className="font-bold">{n}</span>
            <span className="font-display text-3xl font-extrabold">{soles(v)}</span>
            <span className="text-sm text-ink-2">{t}</span>
          </div>
        ))}
      </div>
      {c.valido && <p className="rounded-2xl bg-accent-soft px-4 py-3 font-semibold">El RMT te sale más barato si en el año ganas menos de {soles(c.umbralGananciaAnio)}, el {miles(c.umbralPct)}&nbsp;% de tus ventas.</p>}
      <Acordeon titulo="Probar con mi ganancia"><Prueba c={c} ventasMes={ventasMes} /></Acordeon>
      <p className="text-sm text-ink-2">Solo compara la renta. El RMT pide además declaración anual y libros según tus ingresos.</p>
    </Tarjeta>
  );
}

function Prueba({ c, ventasMes }) {
  const [gan, setGan] = useState(Math.round((c.ventasAnio * 0.1) / 500) * 500);
  const k = motor.costoRentaAnual(ventasMes, gan);
  const lleno = Math.round((gan / c.ventasAnio) * 100) + '%';
  return (
    <>
      <div className="grid gap-1">
        <label htmlFor="cmp-gan" className="font-bold">Al año me quedan <span className="text-brand">{soles(gan)}</span></label>
        <p className="text-sm text-ink-2">Lo que te queda después de restar todos tus gastos.</p>
        <input id="cmp-gan" type="range" className="deslizador" min="0" max={Math.round(c.ventasAnio)} step="500" value={gan} style={{ '--lleno': lleno }} onChange={(e) => setGan(Number(e.target.value))} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        {[['RER', k.rer], ['RMT', k.rmt]].map(([n, v]) => (
          <motion.div key={n} layout transition={resorte} className={cx('grid gap-1 rounded-2xl border-2 p-4 transition-colors', k.masBarato === n ? 'border-ok-solid bg-ok-soft' : 'border-line')}>
            <span className="font-bold">{n}</span>
            <Monto valor={v} className="font-display text-2xl font-extrabold" />
            <span className="text-sm text-ink-2">de renta al año</span>
          </motion.div>
        ))}
      </div>
      <p className="font-semibold" aria-live="polite">{k.masBarato === 'igual' ? 'Con esa ganancia pagas lo mismo en los dos.' : 'Te conviene el ' + k.masBarato + ': ahorras ' + soles(k.ahorro) + ' al año.'}</p>
    </>
  );
}
