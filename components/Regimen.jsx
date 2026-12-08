'use client';
// 1. Mi régimen: sistema experto con encadenamiento hacia atrás (RF-01, RF-02, RF-03).
import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { motor, reglas } from '@/lib/datos';
import { copiar, fechaCorta, numero, soles, miles } from '@/lib/util';
import { Alerta, Boton, Campo, Chip, Escuchar, Fuente, Lista, Marca, Monto, Tarjeta, cx, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import { ArrowLeft, Building2, Check, CircleDot, ReceiptText, ShoppingBag, UserRound, X } from 'lucide-react';
import Escalera from './Escalera';
import Acordeon from './Acordeon';
import { Opinion } from './Opinion';

const ETIQUETAS = { compras_mes: 'tus compras', trabajadores: 'cuántas personas trabajan', activos_fijos: 'el valor de tus equipos', pide_factura: 'si te piden factura', ventas_mes: 'tus ventas' };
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
  const { wizard, setWizard } = useApp();
  const r = motor.inferir(wizard.hechos);
  const movil = useMovil();

  const responder = (hecho, valor) => setWizard((w) => ({ hechos: { ...w.hechos, [hecho]: valor }, orden: [...w.orden, hecho], dir: 1 }));
  const atras = () => setWizard((w) => {
    const orden = w.orden.slice(0, -1);
    const hechos = { ...w.hechos };
    delete hechos[w.orden[w.orden.length - 1]];
    return { hechos, orden, dir: -1 };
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
    ? <Pregunta p={r} n={wizard.orden.length + 1} dir={wizard.dir} ventas={wizard.hechos.ventas_mes} movil={movil} responder={responder} atras={wizard.orden.length ? atras : null} saltarTodo={saltarTodo} />
    : <Resultado r={r} movil={movil} atras={atras} reiniciar={reiniciar} />;
}

function Pregunta({ p, n, dir, ventas, movil, responder, atras, saltarTodo }) {
  const { abrir } = useApp();
  const [valor, setValor] = useState('');
  const [error, setError] = useState('');
  const [elegida, setElegida] = useState(null);
  const titulo = useRef(null);
  useEffect(() => { setValor(''); setError(''); setElegida(null); titulo.current?.focus({ preventScroll: true }); }, [p.hecho]);

  const enviar = (e) => {
    e.preventDefault();
    const v = numero(valor);
    if (v === null) { setError('Escribe solo números, por ejemplo 4500.'); return; }
    responder(p.hecho, v);
  };
  const avance = Math.min(0.92, n / 5);

  return (
    <Pantalla hero={
      <Hero compacto={movil} titulo="¿Qué régimen te corresponde?" texto={movil ? null : 'Una pregunta a la vez.'} animacion={n === 1 ? 'regimen' : null}>
        {n > 1 && <Escalera ventasMes={ventas ?? null} compacta={movil} anima={n === 2} />}
      </Hero>
    }>
      <div className="grid gap-2">
        <div className="flex items-center justify-between text-sm font-bold text-ink-2">
          <span>Pregunta {n}</span>
          {atras && <button type="button" onClick={atras} className="cursor-pointer underline underline-offset-4 hover:text-ink"><span className="inline-flex items-center gap-1"><ArrowLeft className="size-4" aria-hidden="true" />Anterior</span></button>}
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <motion.div className="h-full rounded-full bg-gradient-to-r from-brand to-[var(--accent)]" initial={false} animate={{ width: avance * 100 + '%' }} transition={suave} />
        </div>
      </div>

      <AnimatePresence mode="wait" custom={dir} initial={false}>
        <motion.div key={p.hecho} custom={dir}
          variants={{ entra: (d) => ({ opacity: 0, x: 40 * d }), centro: { opacity: 1, x: 0 }, sale: (d) => ({ opacity: 0, x: -40 * d }) }}
          initial="entra" animate="centro" exit="sale" transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}
          className="grid gap-4 rounded-3xl border border-line bg-surface p-5 sm:p-7 shadow-suave">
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
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-dashed border-brand/40 bg-brand-soft/50 p-5">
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

function Resultado({ r, movil, atras, reiniciar }) {
  const { wizard, ir, setRiesgo, perfil, activarContador, aviso } = useApp();
  const final = r.explicacion[r.explicacion.length - 1];
  const motivos = r.explicacion.filter((e) => e.hecho !== 'regimen');
  const titulo = useRef(null);
  useEffect(() => { titulo.current?.focus?.({ preventScroll: true }); }, []);
  const limite = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;

  const resumen = () => {
    const l = ['Yanapa RUC · orientación tributaria', 'Régimen: ' + r.nombre, ''];
    r.explicacion.forEach((e) => l.push((e.valor === 'no' ? '✕ ' : '✓ ') + e.texto));
    l.push('', 'Comprobantes: ' + r.comprobantes.texto, '', 'Es una orientación, la decisión es tuya o de tu contador.', 'Fuente: https://www.gob.pe/280 · Reglas del ' + fechaCorta(reglas.actualizado));
    return l.join('\n');
  };
  const voz = () => ['Tu régimen: ' + r.nombre + '.'].concat(r.explicacion.map((e) => e.texto), ['Comprobantes. ' + r.comprobantes.texto]).join(' ');

  return (
    <Pantalla hero={
      <Hero previo="Tu régimen" titulo={r.nombre} texto={final.texto}>
        <Escalera ventasMes={wizard.hechos.ventas_mes} estados={r.estados} compacta={movil} />
      </Hero>
    }>
      <Lista className="grid gap-5">
        {r.noVerificado.length > 0 && (
          <motion.div variants={{ oculto: { opacity: 0 }, visible: { opacity: 1 } }}>
            <Alerta>No verificamos: {r.noVerificado.map((k) => ETIQUETAS[k] || k).join(', ')}. Si pasas algún límite, el resultado puede cambiar.</Alerta>
          </motion.div>
        )}

        {motivos.length > 0 && (
          <Tarjeta titulo="¿Por qué esta respuesta?">
            <div className="grid gap-4">
              {motivos.map((e) => (
                <div key={e.id} className="flex gap-3">
                  <Marca ok={e.valor !== 'no'} />
                  <div className="grid gap-0.5">
                    <p><strong>{e.etiqueta}{e.valor !== 'no' ? ': sí puedes. ' : ': no. '}</strong>{e.texto}</p>
                    <Fuente fuente={e.norma} />
                  </div>
                </div>
              ))}
            </div>
          </Tarjeta>
        )}

        {r.comparacion && <Comparador c={r.comparacion} />}

        <Tarjeta titulo="Qué comprobantes emitir">
          <p>{r.comprobantes.texto}</p>
          <div className="flex flex-wrap gap-2">
            {r.comprobantes.emites.map((t) => <Chip key={t} tono="ok"><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />{t}</Chip>)}
            {r.comprobantes.nunca.map((t) => <Chip key={t} tono="peligro"><X className="size-4" strokeWidth={2.5} aria-hidden="true" />Nunca {t.toLowerCase()}</Chip>)}
          </div>
        </Tarjeta>

        <Tarjeta titulo={r.fichas.length > 1 ? 'Cómo funciona cada uno' : 'Cómo funciona'}>
          <div className={cx('grid gap-3', r.fichas.length > 1 && 'md:grid-cols-2 md:items-start')}>
            {r.fichas.map((f) => (
              <Acordeon key={f.clave} titulo={f.nombre} abierto={r.fichas.length === 1}>
                {f.filas.map((x) => <div key={x.titulo}><strong className="block">{x.titulo}</strong><span>{x.texto}</span></div>)}
                <Fuente fuente={f.norma} />
              </Acordeon>
            ))}
          </div>
        </Tarjeta>

        {r.notas.length > 0 && (
          <Acordeon titulo={'Ten en cuenta (' + r.notas.length + ')'}>
            <ul className="grid list-disc gap-2 pl-5 marker:text-brand">{r.notas.map((t) => <li key={t}>{t}</li>)}</ul>
            {r.regimen === 'RER_RMT' && <a href={reglas.fuentes.rer_actividades.url} target="_blank" rel="noopener noreferrer">Ver las actividades que no pueden estar en el RER</a>}
          </Acordeon>
        )}

        <Tarjeta destacada className="bg-gradient-to-br from-brand-soft to-surface">
          <div className="grid gap-2">
            <Chip tono="marca" className="justify-self-start">Servicio opcional</Chip>
            <h2 className="text-2xl font-extrabold">{perfil.activo ? 'Tu contador ya te acompaña' : '¿Quieres que te acompañe cada mes?'}</h2>
            <p className="text-ink-2">{perfil.activo ? 'Si cambiaste alguna respuesta, actualiza tu contador para que use estos datos.' : 'Cuánto pagar, tu declaración lista y aviso de fechas. Gratis en el piloto.'}</p>
          </div>
          <Boton onClick={() => activarContador(wizard.hechos)}>{perfil.activo ? 'Actualizar mi contador' : 'Activar mi contador'}</Boton>
        </Tarjeta>

        <motion.div variants={{ oculto: { opacity: 0 }, visible: { opacity: 1 } }} className="grid gap-3">
          <Opinion tipo="regimen" clave={r.regimen} pregunta="¿Te sirvió este resultado?" className="rounded-2xl border border-line bg-surface px-4 py-3" />
          {limite && <Boton variante="secundario" onClick={() => { setRiesgo({ regimen: limite, ventas: String(wizard.hechos.ventas_mes ?? ''), crec: '' }); ir('riesgo'); }}>Ver si me acerco al límite</Boton>}
          <div className="grid gap-3 sm:grid-cols-3">
            <Boton variante="suave" onClick={async () => aviso((await copiar(resumen())) ? 'Resumen copiado' : 'No se pudo copiar')}>Copiar resumen</Boton>
            <Boton variante="suave" onClick={() => window.print()}>Imprimir o PDF</Boton>
            <div className="grid"><Escuchar texto={voz} chico={false} /></div>
          </div>
          <div className="flex flex-wrap justify-between gap-2">
            <Boton variante="fantasma" ancho={false} onClick={atras}><ArrowLeft className="size-4" aria-hidden="true" />Cambiar mi última respuesta</Boton>
            <Boton variante="fantasma" ancho={false} onClick={reiniciar}>Empezar de nuevo</Boton>
          </div>
        </motion.div>
      </Lista>
    </Pantalla>
  );
}

// RER o RMT: cuánto pagarías en cada uno y un deslizador para probar con tu ganancia
function Comparador({ c }) {
  const K = motor.constantes;
  const ventasMes = c.ventasAnio / 12;
  const [gan, setGan] = useState(Math.round((c.ventasAnio * 0.1) / 500) * 500);
  const k = motor.costoRentaAnual(ventasMes, gan);
  const lleno = Math.round((gan / c.ventasAnio) * 100) + '%';
  return (
    <Tarjeta titulo="RER o RMT: ¿cuál te conviene?">
      <p className="text-ink-2">Con ventas de {soles(ventasMes)} al mes, cada mes pagarías de renta:</p>
      <div className="grid grid-cols-2 gap-3">
        {[['RER', c.rerMes, 'Es el impuesto final. No declaras renta al año.'], ['RMT', c.rmtAdelantoMes, 'Es un adelanto. Al año pagas ' + K.rmt_renta_t1 + ' % de tu ganancia.']].map(([n, v, t]) => (
          <div key={n} className="grid gap-1 rounded-2xl bg-surface-2 p-4">
            <span className="font-bold">{n}</span>
            <span className="font-display text-3xl font-extrabold">{soles(v)}</span>
            <span className="text-sm text-ink-2">al mes · {t}</span>
          </div>
        ))}
      </div>
      <div className="grid gap-3 rounded-2xl border border-line p-4">
        <label htmlFor="cmp-gan" className="font-bold">Prueba: si al año te queda de ganancia <span className="text-brand">{soles(gan)}</span></label>
        <p className="text-sm text-ink-2">Ganancia = lo que te queda en el año después de restar todos tus gastos.</p>
        <input id="cmp-gan" type="range" className="deslizador" min="0" max={Math.round(c.ventasAnio)} step="500" value={gan} style={{ '--lleno': lleno }} onChange={(e) => setGan(Number(e.target.value))} />
        <div className="grid grid-cols-2 gap-3">
          {[['RER', k.rer], ['RMT', k.rmt]].map(([n, v]) => (
            <motion.div key={n} layout transition={resorte} className={cx('grid gap-1 rounded-2xl p-4 border-2 transition-colors', k.masBarato === n ? 'border-ok-solid bg-ok-soft' : 'border-line')}>
              <span className="flex items-center justify-between font-bold">{n}{k.masBarato === n && <Chip tono="ok">Más barato</Chip>}</span>
              <Monto valor={v} className="font-display text-2xl font-extrabold" />
              <span className="text-sm text-ink-2">de renta al año</span>
            </motion.div>
          ))}
        </div>
        <p className="font-semibold" aria-live="polite">{k.masBarato === 'igual' ? 'Con esa ganancia pagas lo mismo en los dos.' : 'Con esa ganancia te conviene el ' + k.masBarato + ': ahorras ' + soles(k.ahorro) + ' al año.'}</p>
      </div>
      {c.valido && <p className="rounded-2xl border-l-4 border-accent bg-accent-soft/50 px-4 py-3 font-semibold">Regla simple: el RMT te sale más barato si tu ganancia del año es menor a {soles(c.umbralGananciaAnio)}, el {miles(c.umbralPct)} % de tus ventas.</p>}
      <p className="text-sm text-ink-2">Compara solo el impuesto a la renta con las tasas oficiales. El RMT además exige declaración anual y libros según tus ingresos. Confirma con un contador.</p>
    </Tarjeta>
  );
}
