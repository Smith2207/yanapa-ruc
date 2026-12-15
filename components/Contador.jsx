'use client';
/* 5. Mi contador: servicio opcional para quien quiere que lo acompañen cada mes.
 * Piloto automático: 1) registras ventas y compras  2) Yanapa arma la declaración  3) tú solo pagas.
 * Yanapa no entra a SUNAT por ti ni pide tu Clave SOL. */
import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { agente, cronograma, motor, reglas } from '@/lib/datos';
import { claveMes, copiar, cuando, diasEntre, fechaLarga, fechaSinAnio, hoyISO, mesAnterior, nombrePeriodo, numero, soles } from '@/lib/util';
import { Alerta, Boton, Campo, Casilla, Chip, Escuchar, Fuente, Lista, Monto, Segmentado, Selector, Tarjeta, celebrar, cx, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Acordeon from './Acordeon';
import Chat from './Chat';
import { CalendarCheck, Check, MessagesSquare, ShieldCheck, Sparkles, X } from 'lucide-react';

const FUENTE_REG = { NRUS: 'nrus_pagina', RER: 'rer_pago', RMT: 'rmt_pago', RG: 'rg' };
const COMP = { boleta: 'Boleta', ticket: 'Ticket', factura: 'Factura', ninguno: 'Sin comprobante' };

function Digitos({ valor, onElegir, idGrupo }) {
  return (
    <div role="group" aria-label="Último dígito de tu RUC" className="grid grid-cols-5 gap-2 sm:grid-cols-10">
      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
        <motion.button key={d} type="button" whileTap={{ scale: 0.92 }} onClick={() => onElegir(d)} aria-pressed={valor === d} aria-label={'Termina en ' + d}
          className={cx('relative min-h-14 rounded-2xl border-2 text-xl font-extrabold cursor-pointer', valor === d ? 'border-brand text-brand-ink' : 'border-line bg-surface hover:border-brand/50')}>
          {valor === d && <motion.span layoutId={'dig-' + idGrupo} transition={resorte} className="absolute inset-0 rounded-[14px] bg-brand" />}
          <span className="relative">{d}</span>
        </motion.button>
      ))}
    </div>
  );
}

function Interruptor({ id, checked, onChange, children }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-2xl bg-surface-2 p-4">
      <span className="relative mt-0.5 inline-flex">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className={cx('h-8 w-14 rounded-full transition-colors', checked ? 'bg-ok-solid' : 'bg-line')} />
        <motion.span className="absolute top-1 size-6 rounded-full bg-white shadow" animate={{ left: checked ? 28 : 4 }} transition={resorte} />
      </span>
      <span>{children}</span>
    </label>
  );
}

export default function Contador() {
  const { perfil } = useApp();
  if (!perfil.activo) return <Intro />;
  if (perfil.configurando) return <Configurar />;
  return <Panel />;
}

function Intro() {
  const { wizard, activarContador, ir, aviso, abrir } = useApp();
  const activar = () => {
    const r = motor.inferir(wizard.hechos);
    if (r.estado === 'completo') activarContador(wizard.hechos);
    else { ir('regimen'); aviso('Primero cuéntame de tu negocio'); }
  };
  // Pocas palabras: la animación del panel ya cuenta cómo funciona
  const beneficios = [
    [Sparkles, 'Piloto automático', 'Tu declaración sale lista'],
    [CalendarCheck, 'Nunca más tarde', 'Te avisa hasta cuándo pagar'],
    [MessagesSquare, 'Con tus números', 'Pregunta “¿cuánto pago?”'],
    [ShieldCheck, 'Tus datos, contigo', 'Se quedan en tu celular']
  ];
  return (
    <Pantalla hero={<Hero previo="Servicio opcional" titulo="Mi contador" texto="Te acompaño cada mes." animacion="contador" />}>
      <Lista className="grid gap-5">
        <Tarjeta titulo="Qué hace por ti">
          <ul className="grid gap-2 sm:grid-cols-2">
            {beneficios.map(([Ic, t, d]) => (
              <li key={t} className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-soft text-brand" aria-hidden="true"><Ic className="size-5" strokeWidth={1.75} /></span>
                <span className="grid leading-tight"><strong>{t}</strong><span className="text-sm text-ink-2">{d}</span></span>
              </li>
            ))}
          </ul>
          <Boton onClick={activar}>Activar gratis</Boton>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink-2">
            <span>Gratis en el piloto. Lo apagas cuando quieras.</span>
            <button type="button" onClick={() => abrir('planes')} className="font-bold text-brand underline-offset-4 hover:underline cursor-pointer">Ver planes</button>
          </div>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}

function Configurar() {
  const { perfil } = useApp();
  return (
    <Pantalla hero={<Hero compacto titulo="Un paso más" texto={'Tu régimen: ' + perfil.resultado.nombre + '. Ahora tu RUC, para saber tus fechas.'} />}>
      <Lista className="grid gap-5">
        <Tarjeta titulo="¿En qué número termina tu RUC?">
          <Digitos valor={perfil.digito} onElegir={(d) => perfil.actualizar({ digito: d })} idGrupo="config" />
          <Boton variante="fantasma" ancho={false} onClick={() => perfil.actualizar({ digito: null })}>{perfil.digito == null ? 'Aún no tengo RUC (lo elijo después)' : 'Quitar el número'}</Boton>
        </Tarjeta>
        <Tarjeta>
          <Interruptor id="mc-recordar" checked={perfil.recordar} onChange={perfil.setRecordar}>
            <strong className="block">Recordar mis datos en este dispositivo</strong>
            <span className="text-sm text-ink-2">Tus respuestas, el último dígito del RUC y los montos que registres (ventas, compras y saldo de IGV). Nunca tus preguntas.</span>
          </Interruptor>
          <Boton onClick={() => { perfil.actualizar({ configurando: false }); window.scrollTo(0, 0); }}>Listo, ver mi plan del mes</Boton>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}

function Panel() {
  const { perfil, aviso, ir, setRiesgo, setWizard } = useApp();
  const r = perfil.resultado;
  const hoy = hoyISO();
  const proxima = perfil.digito != null ? cronograma.proximos(perfil.digito, hoy, 1) : null;
  const fecha = proxima && !proxima.sinDatos ? proxima.proximos[0] : null;
  const porDeclarar = fecha ? fecha.clave : mesAnterior(claveMes(hoy));

  const [periodo, setPeriodo] = useState(porDeclarar);
  const [regPago, setRegPago] = useState('RER');
  const [manual, setManual] = useState({ ventas: perfil.hechos.ventas_mes != null ? String(perfil.hechos.ventas_mes) : '', compras: r.regimen === 'NRUS' && perfil.hechos.compras_mes != null ? String(perfil.hechos.compras_mes) : '' });
  const [mensajes, setMensajes] = useState([]);
  const reg = r.regimen === 'RER_RMT' ? regPago : r.regimen;
  const nrus = reg === 'NRUS';

  const entradas = perfil.cuentas[periodo] || [];
  const saldoAnterior = motor.saldoAnterior(reg, perfil.cuentas, perfil.saldos, periodo);
  const totales = useMemo(() => {
    if (entradas.length) return { ...motor.totalesCuentas(entradas), saldoAnterior };
    const v = numero(manual.ventas), c = numero(manual.compras);
    if (v === null) return null;
    return nrus ? { ventas: v, compras: c || 0, comprasConFactura: 0 } : { ventas: v, compras: c || 0, comprasConFactura: c || 0, saldoAnterior };
  }, [entradas, manual, nrus, saldoAnterior]);

  const estadoMes = perfil.estados[porDeclarar];

  const preguntar = (q) => {
    const resp = agente.responder(q, { perfil, hoy, totales, periodo: nombrePeriodo(periodo), regimenPago: regPago });
    setMensajes((m) => [...m, { id: Date.now(), yo: q, resp }]);
  };
  const accionAgente = (a, m, i) => {
    if (a.tipo === 'digito') {
      return (
        <div key={i} className="w-full"><Digitos valor={perfil.digito} idGrupo={'chat' + m.id} onElegir={(d) => { perfil.actualizar({ digito: d }); setTimeout(() => preguntar(m.yo), 50); }} /></div>
      );
    }
    const hacer = () => {
      if (a.tipo === 'guia') return;
      if (a.vista === 'pago') { document.getElementById('mi-declaracion')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
      if (a.vista === 'riesgo') setRiesgo({ regimen: r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : 'RER', ventas: String(perfil.hechos.ventas_mes ?? ''), crec: '' });
      if (a.vista === 'regimen') setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 });
      ir(a.vista);
    };
    return <Boton key={i} variante="suave" chico ancho={false} onClick={hacer}>{a.texto}</Boton>;
  };

  return (
    <Pantalla hero={
      <Hero previo="Tu plan de este mes" titulo={fecha ? 'Declara y paga hasta el ' + fechaSinAnio(fecha.fecha) : 'Elige el último dígito de tu RUC'}
        texto={(fecha ? cuando(fecha.dias) + '. ' : 'Así te digo hasta cuándo pagar. ') + 'Régimen: ' + r.nombre + '.'}>
        <motion.p key={estadoMes ? 'ok' : 'pend'} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
          className={cx('mt-4 inline-flex rounded-full px-4 py-1.5 text-sm font-extrabold', estadoMes ? 'bg-[#4be39a]/25 text-[#c9ffe3]' : 'bg-white/15 text-white')}>
          {estadoMes ? <><Check className="mr-1.5 size-4 self-center" strokeWidth={3} aria-hidden="true" />{nombrePeriodo(porDeclarar) + ' ya está declarado y pagado'}</> : 'Pendiente: declarar ' + nombrePeriodo(porDeclarar)}
        </motion.p>
        {!fecha && <div className="mt-4"><Boton variante="claro" ancho={false} onClick={() => perfil.actualizar({ configurando: true })}>Elegir mi dígito</Boton></div>}
      </Hero>
    }>
      <Lista className="grid gap-5">
        <Declaracion periodo={periodo} setPeriodo={setPeriodo} porDeclarar={porDeclarar} reg={reg} regOriginal={r.regimen} regPago={regPago} setRegPago={setRegPago}
          entradas={entradas} totales={totales} manual={manual} setManual={setManual} />
        <Tareas reg={r.regimen} fecha={fecha} registros={fecha && !nrus ? cronograma.fechaRegistros(perfil.digito, fecha.clave) : null} />
        <Tarjeta titulo="Pregúntale a tu contador">
          <Chat mensajes={mensajes} onPreguntar={preguntar} placeholder="Ej.: ¿cuánto pago este mes?" accion={accionAgente}
            sugerencias={['¿Cuánto pago este mes?', '¿Cuándo vence mi declaración?', '¿Me estoy pasando del límite?', '¿Qué comprobantes doy?']} />
        </Tarjeta>
        <Historial reg={reg} onElegir={(k) => { setPeriodo(k); document.getElementById('mi-declaracion')?.scrollIntoView({ behavior: 'smooth' }); }} />
        <Acordeon titulo="Tu negocio y tus datos">
          <div className="grid divide-y divide-line rounded-2xl border border-line">
            {[['Régimen', r.nombre], ['Último dígito del RUC', perfil.digito == null ? 'Sin elegir' : String(perfil.digito)], ['Ventas de un mes normal', perfil.hechos.ventas_mes != null ? soles(perfil.hechos.ventas_mes) : '—']].map(([a, b]) => (
              <div key={a} className="flex flex-wrap justify-between gap-2 px-4 py-3"><span className="text-ink-2">{a}</span><strong className="text-right">{b}</strong></div>
            ))}
          </div>
          <Interruptor id="mc-recordar2" checked={perfil.recordar} onChange={(v) => { perfil.setRecordar(v); aviso(v ? 'Tus datos se guardan en este dispositivo' : 'Ya no se guardan tus datos'); }}>
            <strong className="block">Recordar mis datos en este dispositivo</strong>
            <span className="text-sm text-ink-2">{perfil.recordar ? 'Guardados solo aquí. Nunca tus preguntas.' : 'Se borran al cerrar la página.'}</span>
          </Interruptor>
          <div className="grid gap-3 sm:grid-cols-2">
            <Boton variante="secundario" onClick={() => { setWizard({ hechos: {}, orden: [], dir: 1 }); ir('regimen'); }}>Cambiar mis respuestas</Boton>
            <Boton variante="secundario" onClick={() => perfil.actualizar({ configurando: true })}>Cambiar el dígito de mi RUC</Boton>
          </div>
          <Boton variante="fantasma" onClick={() => { if (window.confirm('¿Desactivar Mi contador y borrar tus datos de este dispositivo?')) { perfil.desactivar(); aviso('Mi contador desactivado y datos borrados'); } }}>
            Desactivar Mi contador y borrar mis datos
          </Boton>
        </Acordeon>
      </Lista>
    </Pantalla>
  );
}

function Pasos({ hayCuentas, listo }) {
  const pasos = [['Registra tus ventas y compras', hayCuentas], ['Yanapa arma tu declaración', hayCuentas], ['Tú solo declaras y pagas', listo]];
  return (
    <ol className="grid grid-cols-3 gap-2">
      {pasos.map(([t, hecho], i) => {
        const actual = !hecho && (i === 0 || pasos[i - 1][1]);
        return (
          <li key={t} className="relative grid justify-items-center gap-2 text-center text-sm font-bold">
            {i < 2 && (
              <span className="absolute top-[18px] left-[calc(50%+22px)] right-[calc(-50%+22px)] h-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                <motion.span className="block h-full bg-ok-solid" initial={false} animate={{ width: hecho ? '100%' : '0%' }} transition={suave} />
              </span>
            )}
            <motion.span initial={false} animate={{ scale: actual ? [1, 1.08, 1] : 1 }} transition={{ duration: 1.6, repeat: actual ? Infinity : 0 }}
              className={cx('relative grid size-10 place-items-center rounded-full border-2 font-extrabold', hecho ? 'border-ok-solid bg-ok-solid text-on-ok' : actual ? 'border-brand bg-brand-soft text-brand' : 'border-line bg-surface text-ink-2')}>
              {hecho ? <Check className="size-5" strokeWidth={3} aria-hidden="true" /> : i + 1}
            </motion.span>
            <span className={cx(hecho || actual ? 'text-ink' : 'text-ink-2')}>{t}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Declaracion({ periodo, setPeriodo, porDeclarar, reg, regOriginal, regPago, setRegPago, entradas, totales, manual, setManual }) {
  const { perfil, aviso } = useApp();
  const hoy = hoyISO();
  const nrus = reg === 'NRUS';
  const [tipo, setTipo] = useState('venta');
  const [monto, setMonto] = useState('');
  const [comp, setComp] = useState('boleta');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const opciones = [porDeclarar, claveMes(hoy), mesAnterior(porDeclarar)].filter((k, i, a) => a.indexOf(k) === i);
  const compOpciones = tipo === 'venta' ? (nrus ? [['boleta', 'Boleta'], ['ticket', 'Ticket']] : [['boleta', 'Boleta'], ['factura', 'Factura'], ['ticket', 'Ticket']]) : [['factura', 'Con factura'], ['boleta', 'Con boleta o ticket'], ['ninguno', 'Sin comprobante']];
  const declarado = perfil.estados[periodo];
  const saldo = motor.saldoAnterior(reg, perfil.cuentas, perfil.saldos, periodo);
  const [saldoTexto, setSaldoTexto] = useState('');
  useEffect(() => { setSaldoTexto(saldo > 0 ? String(saldo) : ''); }, [periodo]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = totales ? motor.borrador(reg, totales) : null;
  const venc = perfil.digito != null ? (() => { const p = cronograma.datos.periodos.find((x) => x.periodo === periodo); return p ? cronograma.fecha(perfil.digito, p.etiqueta) : null; })() : null;
  const dias = venc ? diasEntre(hoy, venc) : null;

  const agregar = (e) => {
    e.preventDefault();
    const m = numero(monto);
    if (m === null || m <= 0) { setError('Escribe el monto en soles, por ejemplo 350.'); return; }
    if (entradas.length >= 500) { setError('Llegaste al máximo de 500 registros este mes.'); return; }
    const nueva = { id: Date.now() + Math.random(), tipo, comprobante: comp, monto: Math.round(m * 100) / 100, nota: nota.trim().slice(0, 40), fecha: hoy };
    perfil.actualizar((p) => ({ cuentas: { ...p.cuentas, [periodo]: [...(p.cuentas[periodo] || []), nueva] } }));
    setMonto(''); setNota(''); setError('');
    aviso((tipo === 'venta' ? 'Venta' : 'Compra') + ' de ' + soles(m) + ' agregada');
  };
  const quitar = (id) => { perfil.actualizar((p) => ({ cuentas: { ...p.cuentas, [periodo]: (p.cuentas[periodo] || []).filter((x) => x.id !== id) } })); aviso('Registro quitado'); };
  const marcar = () => {
    if (declarado) { perfil.actualizar((p) => { const e = { ...p.estados }; delete e[periodo]; return { estados: e }; }); aviso('Marcado como pendiente'); return; }
    perfil.actualizar((p) => ({ estados: { ...p.estados, [periodo]: { declarado: true, fecha: hoy, total: b ? b.total : null } } }));
    aviso('¡Listo! ' + nombrePeriodo(periodo) + ' quedó al día');
    celebrar();
  };
  const copiarMontos = async () => {
    const l = ['Declaración de ' + nombrePeriodo(periodo) + ' · ' + b.formulario];
    b.filas.forEach((x) => l.push(x.concepto + ': ' + (x.texto ? x.valor : soles(x.valor))));
    b.tributos.forEach((x) => l.push((x.codigo ? 'Código ' + x.codigo + ' ' : '') + x.nombre + ': ' + soles(x.monto)));
    l.push('Total a pagar: ' + soles(b.total));
    aviso((await copiar(l.join('\n'))) ? 'Montos copiados' : 'No se pudo copiar');
  };
  const tot = entradas.length ? motor.totalesCuentas(entradas) : null;

  return (
    <Tarjeta id="mi-declaracion" titulo={'Tu declaración de ' + nombrePeriodo(periodo)}>
      <Segmentado etiqueta="Mes que declaras" valor={periodo} onCambio={setPeriodo}
        opciones={opciones.map((k) => [k, <span key={k} className="grid"><span className="capitalize">{nombrePeriodo(k).replace(/ de \d{4}$/, '')}</span>{k === porDeclarar && <span className="text-[0.7rem] font-semibold text-brand">toca ahora</span>}</span>])} />
      <Pasos hayCuentas={!!totales} listo={!!declarado} />
      {regOriginal === 'RER_RMT' && <Segmentado etiqueta="¿En cuál régimen estás inscrito?" valor={regPago} onCambio={setRegPago} opciones={[['RER', 'Estoy en el RER'], ['RMT', 'Estoy en el RMT']]} />}

      <div className="grid gap-3 rounded-2xl bg-surface-2 p-4">
        <h3 className="text-lg font-extrabold">1. Registra lo que vendes y compras</h3>
        <form onSubmit={agregar} noValidate className="grid gap-3">
          <Segmentado etiqueta="Tipo de registro" valor={tipo} onCambio={(t) => { setTipo(t); setComp(t === 'venta' ? 'boleta' : 'factura'); }} opciones={[['venta', 'Venta'], ['compra', 'Compra']]} />
          <div className="grid gap-3 sm:grid-cols-[1.2fr_1fr]">
            <Campo id="mc-monto" etiqueta={tipo === 'venta' ? (nrus ? 'Monto de la venta' : 'Monto cobrado (con IGV)') : (nrus ? 'Monto de la compra' : 'Monto pagado (con IGV)')} prefijo="S/" inputMode="decimal" placeholder="0" value={monto} onChange={(e) => { setMonto(e.target.value); setError(''); }} error={error} />
            <Selector id="mc-comp" etiqueta="Comprobante" opciones={compOpciones} value={comp} onChange={setComp} />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="mc-nota" className="font-bold">Nota <span className="font-normal text-ink-2">(opcional)</span></label>
            <input id="mc-nota" size={1} maxLength={40} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Ej.: venta del día" className="min-h-12 rounded-2xl border-2 border-line bg-surface px-4 outline-none focus:border-brand" />
          </div>
          <Boton type="submit">{tipo === 'venta' ? 'Agregar venta' : 'Agregar compra'}</Boton>
        </form>

        {tot ? (
          <>
            <div className="flex flex-wrap gap-2">
              <Chip tono="ok"><b>{soles(tot.ventas)}</b> en {tot.nVentas} {tot.nVentas === 1 ? 'venta' : 'ventas'}</Chip>
              <Chip tono="aviso"><b>{soles(tot.compras)}</b> en {tot.nCompras} {tot.nCompras === 1 ? 'compra' : 'compras'}</Chip>
              {!nrus && <Chip tono="marca"><b>{soles(tot.comprasConFactura)}</b> con factura</Chip>}
            </div>
            <Acordeon titulo={'Ver mis ' + entradas.length + ' registros'}>
              <ul className="grid gap-2">
                <AnimatePresence initial={false}>
                  {entradas.slice().reverse().map((e) => (
                    <motion.li key={e.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, height: 0 }} transition={suave}
                      className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
                      <Chip tono={e.tipo === 'venta' ? 'ok' : 'aviso'}>{e.tipo === 'venta' ? 'Venta' : 'Compra'}</Chip>
                      <span className="min-w-0 truncate text-sm text-ink-2">{COMP[e.comprobante]}{e.nota ? ' · ' + e.nota : ''}</span>
                      <b>{soles(e.monto)}</b>
                      <button type="button" onClick={() => quitar(e.id)} aria-label={'Quitar ' + e.tipo + ' de ' + soles(e.monto)} className="grid size-9 place-items-center rounded-full bg-surface hover:bg-danger-soft hover:text-danger cursor-pointer"><X className="size-4" aria-hidden="true" /></button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            </Acordeon>
          </>
        ) : (
          <Acordeon titulo="O escribe solo los totales del mes" abierto>
            <Campo id="mc-ventas" etiqueta={nrus ? 'Lo que vendiste en el mes' : 'Lo que cobraste por tus ventas en el mes (con IGV)'} prefijo="S/" inputMode="decimal" value={manual.ventas} onChange={(e) => setManual({ ...manual, ventas: e.target.value })} />
            <Campo id="mc-compras" etiqueta={nrus ? 'Lo que compraste en el mes' : 'Lo que pagaste en compras con factura en el mes (con IGV)'} prefijo="S/" inputMode="decimal" value={manual.compras} onChange={(e) => setManual({ ...manual, compras: e.target.value })} />
          </Acordeon>
        )}
      </div>

      {!nrus && (
        <Acordeon key={periodo} titulo={saldo > 0 ? 'IGV a favor del mes pasado: ' + soles(saldo) : '¿Te quedó IGV a favor del mes pasado?'}>
          <p className="text-sm text-ink-2">Si el mes pasado registraste aquí tus compras, ya está descontado. Si no, escribe el saldo de tu última constancia.</p>
          <Campo id="mc-saldo" etiqueta="Saldo a favor de IGV" prefijo="S/" inputMode="decimal" placeholder="0" value={saldoTexto}
            onChange={(e) => { setSaldoTexto(e.target.value); const v = e.target.value.trim() === '' ? null : numero(e.target.value); if (v !== null && v < 0) return; perfil.actualizar((p) => { const s = { ...p.saldos }; if (v === null) delete s[periodo]; else s[periodo] = v; return { saldos: s }; }); }} />
          <Fuente fuente={reglas.fuentes.igv_saldo} />
        </Acordeon>
      )}

      <div className="grid gap-3" aria-live="polite">
        <h3 className="text-lg font-extrabold">2. Tu declaración, lista</h3>
        {!b ? <p className="text-ink-2">Cuando registres tus ventas, aquí aparece tu declaración con los montos exactos.</p>
          : b.excedido ? <Alerta tono="peligro">{b.aviso}</Alerta> : (
            <>
              <motion.div layout className={cx('grid gap-1 rounded-3xl p-5 text-white', declarado ? 'bg-gradient-to-br from-[#08602f] to-[#0b7a3d]' : 'hero-fondo')}>
                <span className="font-bold text-white/85">{declarado ? 'Declarado y pagado' : 'Pagas a SUNAT'}</span>
                <Monto valor={b.total} className="font-display text-5xl font-extrabold leading-none" />
                <span className="text-sm text-white/80">{venc ? 'Hasta el ' + fechaLarga(venc) + (dias >= 0 ? ' (' + cuando(dias).toLowerCase() + ')' : '') : 'Elige el dígito de tu RUC para saber hasta cuándo.'}</span>
              </motion.div>
              <p className="text-sm text-ink-2">Usa: <strong className="text-ink">{b.formulario}</strong>. Período: {nombrePeriodo(periodo)}.</p>
              <div className="grid divide-y divide-line rounded-2xl border border-line">
                {b.filas.map((x) => (
                  <div key={x.concepto} className={cx('flex flex-wrap justify-between gap-2 px-4 py-2.5', x.fuerte && 'font-extrabold')}><span>{x.concepto}</span><span>{x.texto ? x.valor : soles(x.valor)}</span></div>
                ))}
              </div>
              {b.tributos.length > 0 && (
                <div className="flex flex-wrap gap-2">{b.tributos.map((x) => <Chip key={x.nombre} tono="marca">{x.codigo ? 'Código ' + x.codigo + ' · ' : ''}{x.nombre}: <b>{soles(x.monto)}</b></Chip>)}</div>
              )}
              {b.saldoFavor > 0 && <Alerta tono="info">Te queda un saldo a favor de IGV de {soles(b.saldoFavor)} para el próximo mes.</Alerta>}
              <ul className="grid list-disc gap-1 pl-5 text-sm text-ink-2">{b.liquidacion.notas.map((n) => <li key={n}>{n}</li>)}</ul>

              <h3 className="text-lg font-extrabold">3. Declara y paga</h3>
              {!nrus && <CompararSunat key={periodo} tot={totales} limite={perfil.digito != null ? cronograma.fechaRegistros(perfil.digito, periodo) : null} />}
              <ol className="grid gap-2">
                {b.pasos.map((x, i) => (
                  <li key={x} className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-soft text-sm font-extrabold text-brand">{i + 1}</span><span>{x}</span></li>
                ))}
              </ol>
              <p className="text-sm text-ink-2">Por tu seguridad, Yanapa no entra a SUNAT por ti ni te pide tu Clave SOL.</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Boton variante="suave" onClick={copiarMontos}>Copiar montos</Boton>
                <Boton variante="suave" onClick={() => window.print()}>Imprimir</Boton>
              </div>
              <Boton variante={declarado ? 'secundario' : 'ok'} onClick={marcar}>{declarado ? 'Deshacer: aún no lo pagué' : 'Ya declaré y pagué ' + nombrePeriodo(periodo).replace(/ de \d{4}$/, '')}</Boton>
              <Fuente fuente={reglas.fuentes[FUENTE_REG[reg]]} />
            </>
          )}
      </div>
    </Tarjeta>
  );
}

/* El SIRE va antes del 621. Aquí la persona escribe los dos totales que le muestra SUNAT y ve si cuadran.
 * Son montos de paso: no se guardan. */
function CompararSunat({ tot, limite }) {
  const [v, setV] = useState('');
  const [c, setC] = useState('');
  const leer = (x) => { const n = x.trim() === '' ? null : numero(x); return n !== null && n >= 0 ? n : null; };
  const r = motor.compararSunat(tot, { ventas: leer(v), compras: leer(c) });
  return (
    <div className="grid gap-3 rounded-2xl bg-surface-2 p-4">
      <p><strong>Primero, el SIRE.</strong> SUNAT lo pide antes del 621. Confirma ahí tus ventas y compras{limite ? <> hasta el <strong>{fechaLarga(limite)}</strong></> : ', un día hábil antes de declarar'}.</p>
      <Acordeon titulo="¿SUNAT tiene lo mismo que tú?">
        <p className="text-sm text-ink-2">Copia los totales que te muestra el SIRE, con IGV.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="mc-sire-v" etiqueta="Ventas según SUNAT" prefijo="S/" inputMode="decimal" placeholder="0" value={v} onChange={(e) => setV(e.target.value)} />
          <Campo id="mc-sire-c" etiqueta="Compras según SUNAT" prefijo="S/" inputMode="decimal" placeholder="0" value={c} onChange={(e) => setC(e.target.value)} />
        </div>
        <div className="grid gap-2" aria-live="polite">
          {r.coincide ? <Alerta tono="ok">Todo coincide. Ya puedes confirmar y declarar.</Alerta>
            : r.filas.map((f) => <Alerta key={f.que} tono={f.estado === 'igual' ? 'ok' : 'aviso'}><strong>{f.que === 'ventas' ? 'Ventas' : 'Compras'}:</strong> {f.texto}</Alerta>)}
        </div>
      </Acordeon>
      <p className="text-sm text-ink-2">Si empezaste hace poco, revisa en SUNAT desde qué mes te toca.</p>
      <Fuente fuente={reglas.fuentes.sire} />
    </div>
  );
}

function Tareas({ reg, fecha, registros }) {
  const t = motor.tareas(reg, fecha ? fechaSinAnio(fecha.fecha) : null, registros ? fechaSinAnio(registros) : null);
  const [hechas, setHechas] = useState({}); // solo en memoria
  const n = Object.values(hechas).filter(Boolean).length;
  const pct = t.items.length ? n / t.items.length : 0;
  return (
    <Tarjeta titulo="Tus tareas de este mes" extra={
      <svg viewBox="0 0 36 36" className="size-12 -rotate-90" aria-label={n + ' de ' + t.items.length + ' tareas hechas'} role="img">
        <circle cx="18" cy="18" r="15" fill="none" stroke="var(--surface-2)" strokeWidth="4" />
        <motion.circle cx="18" cy="18" r="15" fill="none" stroke="var(--ok-solid)" strokeWidth="4" strokeLinecap="round" initial={false} animate={{ pathLength: pct }} transition={suave} />
      </svg>
    }>
      <p className="font-bold text-ink-2" aria-live="polite">{n} de {t.items.length} tareas hechas</p>
      <div className="grid gap-2">{t.items.map((x, i) => <Casilla key={i} checked={!!hechas[i]} onChange={(v) => setHechas((h) => ({ ...h, [i]: v }))}>{x}</Casilla>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-2"><Fuente fuente={t.fuente} /><Escuchar texto={'Tus tareas de este mes. ' + t.items.join(' ')} /></div>
    </Tarjeta>
  );
}

function Historial({ reg, onElegir }) {
  const { perfil } = useApp();
  const claves = Object.keys(perfil.cuentas).concat(Object.keys(perfil.estados))
    .filter((k, i, a) => a.indexOf(k) === i && ((perfil.cuentas[k] || []).length || perfil.estados[k])).sort().reverse();
  if (!claves.length) return null;
  return (
    <Tarjeta titulo="Tus meses">
      <div className="grid divide-y divide-line rounded-2xl border border-line">
        {claves.map((k) => {
          const tot = (perfil.cuentas[k] || []).length ? motor.totalesCuentas(perfil.cuentas[k]) : null;
          const b = tot ? motor.borrador(reg, { ...tot, saldoAnterior: motor.saldoAnterior(reg, perfil.cuentas, perfil.saldos, k) }) : null;
          const est = perfil.estados[k];
          const monto = b && !b.excedido ? b.total : est && est.total != null ? est.total : null;
          return (
            <button key={k} type="button" onClick={() => onElegir(k)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-surface-2 cursor-pointer">
              <span className="font-bold capitalize">{nombrePeriodo(k)}</span>
              <span className="flex items-center gap-2">{monto != null && <span>{soles(monto)}</span>}<Chip tono={est ? 'ok' : 'aviso'}>{est ? <><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />Pagado</> : 'Pendiente'}</Chip></span>
            </button>
          );
        })}
      </div>
    </Tarjeta>
  );
}
