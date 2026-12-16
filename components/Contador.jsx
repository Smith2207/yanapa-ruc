'use client';
/* 5. Mi contador: servicio opcional para quien quiere que lo acompañen cada mes.
 * Tres pasos, uno a la vez: 1) anotas ventas y compras  2) revisas la cuenta  3) declaras y pagas en SUNAT.
 * Lo demás (tareas, preguntas, meses y datos) queda cerrado hasta que se necesita.
 * Yanapa no entra a SUNAT por ti ni pide tu Clave SOL. */
import { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { PAPEL, RELATOS, Y, agente, asistente, cronograma, motor, reglas } from '@/lib/datos';
import { claveMes, copiar, cuando, descargar, diasEntre, fechaSinAnio, hace, hoyISO, mayuscula, mesAnterior, miles, nombreMes, nombrePeriodo, numero, soles } from '@/lib/util';
import Copia from '@/lib/copia';
import { useMemoria } from '@/lib/memoria';
import { Alerta, Boton, Campo, Casilla, Chip, Digitos, Escuchar, Fuente, Fuentes, Lista, Monto, Segmentado, Selector, Tarjeta, celebrar, cx, resorte, suave, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Acordeon from './Acordeon';
import { Impreso } from './Impreso';
import Chat from './Chat';
import Anual from './Anual';
import Avisos from './Avisos';
import Comprobantes from './Comprobantes';
import { CalendarCheck, Check, ListChecks, MessagesSquare, ShieldCheck, Sparkles, Store, X } from 'lucide-react';

const FUENTES_REG = { NRUS: ['nrus_pagina'], RER: ['rer_pago', 'tributos'], RMT: ['rmt_pago', 'tributo_rmt'], RG: ['rg', 'tributos'] };
const fuentesDe = (reg, reducido) => FUENTES_REG[reg].concat(reducido && reg !== 'NRUS' ? ['igv_reducido'] : []).map((f) => reglas.fuentes[f]);
const NOMBRE_REG = { NRUS: 'Nuevo RUS', RER: 'RER', RMT: 'RMT', RG: 'Régimen General' };
const COMP = { boleta: 'Boleta', ticket: 'Ticket', factura: 'Factura', ninguno: 'Sin comprobante' };

function Interruptor({ id, checked, onChange, children }) {
  return (
    <label htmlFor={id} className="flex cursor-pointer items-start gap-4 rounded-2xl bg-surface-2 p-4">
      <span className="relative mt-0.5 inline-flex rounded-full has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
        <input id={id} type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} className="peer sr-only" />
        <span className={cx('h-8 w-14 rounded-full transition-colors', checked ? 'bg-ok-solid' : 'bg-line')} />
        <motion.span className="absolute top-1 size-6 rounded-full bg-white shadow" initial={false} animate={{ left: checked ? 28 : 4 }} transition={resorte} />
      </span>
      <span>{children}</span>
    </label>
  );
}

// Restaurantes y hospedajes pagan otra tasa de IGV; en el Nuevo RUS no hay IGV aparte, así que no se pregunta
function Rubro({ id }) {
  const { perfil } = useApp();
  const tasa = motor.tasaIgv(true, hoyISO());
  if (perfil.resultado.regimen === 'NRUS' || tasa === motor.constantes.igv) return null;
  return (
    <Interruptor id={id} checked={perfil.reducido} onChange={(v) => perfil.actualizar({ reducido: v })}>
      <strong className="block">Es un restaurante, hotel u hospedaje</strong>
      <span className="text-sm text-ink-2">Si es micro o pequeña empresa, este año su IGV es {miles(tasa)}&nbsp;% y no {motor.constantes.igv}&nbsp;%.</span>
    </Interruptor>
  );
}

// Abre una copia de seguridad guardada antes. El archivo se lee en el dispositivo y se revisa antes de usarlo
function AbrirCopia({ children, ...p }) {
  const { perfil, aviso } = useApp();
  const entrada = useRef(null);
  const leer = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    const r = f.size > Copia.MAX_TEXTO ? Copia.abrir('') : Copia.abrir(await f.text());
    if (!r.ok) { window.alert(r.error); return; }
    if (perfil.activo && !window.confirm('La copia reemplaza lo que tienes ahora en Mi contador. ¿Continuar?')) return;
    aviso(perfil.restaurar(r.datos) ? 'Copia abierta' : 'A esa copia le faltan datos');
  };
  return (
    <>
      <input ref={entrada} type="file" accept=".json,application/json" onChange={leer} className="sr-only" tabIndex={-1} aria-hidden="true" />
      <Boton {...p} onClick={() => entrada.current?.click()}>{children}</Boton>
    </>
  );
}

export default function Contador() {
  const { perfil } = useApp();
  if (!perfil.activo) return <Intro />;
  if (perfil.configurando) return <Configurar />;
  return <Panel />;
}

function Intro() {
  const { wizard, activarContador, ir, aviso, abrir, nube } = useApp();
  const activar = () => {
    const r = motor.inferir(wizard.hechos);
    if (r.estado === 'completo') activarContador(wizard.hechos);
    else { ir('regimen'); aviso('Primero cuéntame de tu negocio'); }
  };
  // Pocas palabras: la animación del panel ya cuenta cómo funciona
  const beneficios = [
    [Sparkles, 'Cuánto pagas', 'Tu declaración sale lista'],
    [CalendarCheck, 'Hasta cuándo', 'Con tu fecha de SUNAT'],
    [MessagesSquare, 'Con tus números', 'Pregunta “¿cuánto pago?”'],
    [ShieldCheck, 'Tus montos, contigo', 'En tu celular o en tu cuenta']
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
          <div className="flex flex-wrap justify-between gap-2">
            <Boton variante="fantasma" chico ancho={false} onClick={() => abrir('planes')}>Ver planes</Boton>
            {!nube.cuenta && <Boton variante="fantasma" chico ancho={false} onClick={() => abrir('cuenta')}>Ya tengo una cuenta</Boton>}
            <AbrirCopia variante="fantasma" chico ancho={false}>Ya tengo una copia</AbrirCopia>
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
          <Digitos valor={perfil.digito} onElegir={(d) => perfil.actualizar({ digito: d })} />
          <Boton variante="fantasma" ancho={false} onClick={() => perfil.actualizar({ digito: null })}>{perfil.digito == null ? 'Aún no tengo RUC (lo elijo después)' : 'Quitar el número'}</Boton>
        </Tarjeta>
        <Tarjeta>
          <Rubro id="mc-rubro" />
          <Interruptor id="mc-recordar" checked={perfil.recordar} onChange={perfil.setRecordar}>
            <strong className="block">Recordar mis datos en este dispositivo</strong>
            <span className="text-sm text-ink-2">Tus respuestas, el último dígito del RUC, tus tareas y los montos que registres (ventas, compras y saldo de IGV). Nunca tus preguntas.</span>
          </Interruptor>
          <Boton onClick={() => { perfil.actualizar({ configurando: false }); window.scrollTo(0, 0); }}>Listo, ver mi plan del mes</Boton>
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}

const irADeclaracion = () => document.getElementById('mi-declaracion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

function Panel() {
  const { perfil, ir, setRiesgo, setWizard } = useApp();
  const hoy = hoyISO();
  const r = perfil.resultado;
  const reg = r.regimen === 'RER_RMT' ? perfil.regPago : r.regimen;
  // Todo lo que muestra montos (pasos, meses y respuestas) sale de estos mismos datos
  const negocio = { reg, cuentas: perfil.cuentas, totales: perfil.totales, saldos: perfil.saldos, reducido: perfil.reducido };
  const prox = perfil.digito != null ? cronograma.proximos(perfil.digito, hoy, 2).proximos : [];
  const atrasos = cronograma.atrasados(perfil.digito, hoy, perfil.desde, perfil.estados);
  // Lo que toca ahora: primero lo vencido; si no hay nada vencido, el próximo vencimiento
  const toca = atrasos[0] || prox[0] || null;
  const mesToca = toca ? toca.clave : mesAnterior(claveMes(hoy));
  const pagado = !!perfil.estados[mesToca];
  const [periodo, setPeriodo] = useState(mesToca);
  const [mensajes, setMensajes] = useMemoria('contador:chat', []); // solo en memoria
  const mes = motor.mesCompleto(negocio, periodo);

  const preguntar = (q) => {
    const resp = agente.responder(q, { perfil, hoy, totales: mes && mes.totales, periodo: nombrePeriodo(periodo), clave: periodo, regimenPago: reg, atrasos });
    setMensajes((m) => [...m, { id: Date.now(), yo: q, resp }]);
  };
  const accionAgente = (a, m, i) => {
    if (a.tipo === 'digito') {
      return <div key={i} className="w-full"><Digitos valor={perfil.digito} onElegir={(d) => { perfil.actualizar({ digito: d }); setTimeout(() => preguntar(m.yo), 50); }} /></div>;
    }
    const hacer = () => {
      if (a.tipo === 'guia') return;
      if (a.vista === 'pago') { irADeclaracion(); return; }
      if (a.vista === 'riesgo') setRiesgo({ regimen: reg, ventas: String(!mes ? perfil.hechos.ventas_mes ?? '' : reg === 'NRUS' ? mes.totales.ventas : Math.round(mes.borrador.liquidacion.baseVentas)), crec: '' });
      if (a.vista === 'regimen') setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 });
      ir(a.vista);
    };
    return <Boton key={i} variante="suave" chico ancho={false} onClick={hacer}>{a.texto}</Boton>;
  };

  let hero;
  if (perfil.digito == null) hero = { titulo: 'Elige el último dígito de tu RUC', texto: 'Así te digo hasta cuándo pagar.' };
  else if (!toca) hero = { titulo: 'Falta el cronograma nuevo', texto: 'Ya pasó la última fecha que tengo cargada. Mira la tuya en SUNAT.' };
  else if (toca === atrasos[0]) hero = { titulo: mayuscula(nombreMes(mesToca)) + ' venció ' + hace(toca.dias), texto: 'Declara cuanto antes: el interés corre por día.' + (atrasos.length > 1 ? ' Tienes ' + atrasos.length + ' meses pendientes.' : '') };
  else if (pagado) hero = { titulo: 'Estás al día', texto: mayuscula(nombreMes(mesToca)) + ' ya está declarado y pagado.' + (prox[1] ? ' Lo que sigue: ' + nombreMes(prox[1].clave) + ', hasta el ' + fechaSinAnio(prox[1].fecha) + '.' : '') };
  else if (toca.dias <= 1) hero = { titulo: (toca.dias ? 'Mañana' : 'Hoy') + ' vence tu declaración', texto: 'Te toca ' + nombreMes(mesToca) + ': declara y paga hasta el ' + fechaSinAnio(toca.fecha) + '.' };
  else hero = { titulo: 'Declara y paga hasta el ' + fechaSinAnio(toca.fecha), texto: cuando(toca.dias) + '. Te toca ' + nombreMes(mesToca) + '.' };

  return (
    <Pantalla hero={
      <Hero compacto titulo={hero.titulo} texto={hero.texto}>
        {perfil.digito == null && <div className="mt-4"><Boton variante="claro" ancho={false} onClick={() => perfil.actualizar({ configurando: true })}>Elegir mi dígito</Boton></div>}
      </Hero>
    } lado={
      <div className="grid grid-cols-1 gap-3">
        <Tareas reg={r.regimen} mes={mesToca} fecha={toca && toca.fecha} />
        <Acordeon Icono={MessagesSquare} titulo="Pregúntale a tu contador" detalle="Responde con tus números">
          <Chat mensajes={mensajes} onPreguntar={preguntar} placeholder="Tu pregunta" accion={accionAgente}
            sugerencias={['¿Cuánto pago este mes?', '¿Cuándo vence mi declaración?', '¿Me estoy pasando del límite?']} />
        </Acordeon>
        <Historial negocio={negocio} anio={hoy.slice(0, 4)} onElegir={(k) => { setPeriodo(k); irADeclaracion(); }} />
        <Anual negocio={negocio} />
        <Avisos nrus={reg === 'NRUS'} />
        <Datos reg={reg} />
      </div>
    }>
      <Lista className="grid gap-5">
        <Declaracion negocio={negocio} mes={mes} periodo={periodo} setPeriodo={setPeriodo} mesToca={mesToca} atrasos={atrasos} hoy={hoy} />
      </Lista>
    </Pantalla>
  );
}

/* ---------- La declaración: elegir el mes y seguir los tres pasos ---------- */

function Declaracion({ negocio, mes, periodo, setPeriodo, mesToca, atrasos, hoy }) {
  const { perfil } = useApp();
  // En orden: el mes anterior (por si dejó IGV a favor), lo que toca y el mes en curso
  let opciones = [mesAnterior(mesToca), mesToca, claveMes(hoy)].concat(atrasos.map((a) => a.clave)).filter((k, i, a) => a.indexOf(k) === i).sort().slice(-4);
  if (!opciones.includes(periodo)) opciones = [periodo].concat(opciones.slice(-3)).sort();
  const estado = (k) => (perfil.estados[k] ? ['pagado', 'text-ok'] : atrasos.some((a) => a.clave === k) ? ['vencido', 'text-danger']
    : k === mesToca ? ['toca ahora', 'text-brand'] : k === claveMes(hoy) ? ['en curso', 'text-ink-2'] : ['anterior', 'text-ink-2']);
  return (
    <Tarjeta id="mi-declaracion" titulo={'Tu declaración de ' + nombreMes(periodo)}>
      <Segmentado etiqueta="Mes que declaras" valor={periodo} onCambio={setPeriodo}
        opciones={opciones.map((k) => [k, <span key={k} className="grid"><span>{mayuscula(nombreMes(k))}</span><span className={cx('text-[0.7rem] font-semibold', estado(k)[1])}>{estado(k)[0]}</span></span>])} />
      <Pasos key={periodo} negocio={negocio} mes={mes} periodo={periodo} setPeriodo={setPeriodo} atraso={atrasos.find((a) => a.clave === periodo)} hoy={hoy} />
    </Tarjeta>
  );
}

function Pasos({ negocio, mes, periodo, setPeriodo, atraso, hoy }) {
  const { perfil, aviso } = useApp();
  const declarado = perfil.estados[periodo];
  const b = mes && mes.borrador;
  const listo = !!b && !b.excedido;
  const [paso, setPaso] = useMemoria('contador:paso-' + periodo, declarado ? 3 : 1);
  const p = cronograma.datos.periodos.find((x) => x.periodo === periodo);
  const venc = perfil.digito != null && p ? cronograma.fecha(perfil.digito, p.etiqueta) : null;
  const ver = (n) => { if (n === 2 && !listo) { aviso('Primero escribe tus ventas'); return; } setPaso(n); irADeclaracion(); };
  const marcar = () => {
    setPaso(3);
    irADeclaracion();
    if (declarado) { perfil.delMes('estados', periodo, null); aviso('Marcado como pendiente'); return; }
    perfil.delMes('estados', periodo, { declarado: true, fecha: hoy, total: listo ? b.total : null });
    aviso('¡Listo! ' + mayuscula(nombreMes(periodo)) + ' quedó al día');
    celebrar();
  };
  const comun = { negocio, mes, b, periodo, venc, hoy, declarado, ver, marcar };

  return (
    <>
      {atraso && <Atraso a={atraso} b={listo ? b : null} nrus={negocio.reg === 'NRUS'} marcar={marcar} />}
      <ol className="grid grid-cols-3 gap-1.5">
        {['Anota', 'Revisa', 'Paga'].map((t, i) => {
          const hecho = i === 0 ? listo : i === 1 ? listo && (paso === 3 || !!declarado) : !!declarado;
          const actual = paso === i + 1;
          return (
            <li key={t}>
              <button type="button" onClick={() => ver(i + 1)} aria-current={actual ? 'step' : undefined}
                className={cx('flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 px-1 font-bold cursor-pointer transition-colors', actual ? 'border-brand bg-brand-soft text-brand' : 'border-transparent bg-surface-2 text-ink-2 hover:text-ink')}>
                <span className={cx('grid size-6 shrink-0 place-items-center rounded-full text-sm', hecho ? 'bg-ok-solid text-on-ok' : actual ? 'bg-brand text-brand-ink' : 'bg-surface')}>
                  {hecho ? <Check className="size-3.5" strokeWidth={3.5} aria-label="Hecho" /> : i + 1}
                </span>
                {t}
              </button>
            </li>
          );
        })}
      </ol>
      <motion.div key={paso} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} transition={suave} className="grid min-w-0 grid-cols-1 gap-4">
        {paso === 1 && <Anota {...comun} setPeriodo={setPeriodo} />}
        {paso === 2 && listo && <Revisa {...comun} />}
        {paso === 3 && <Paga {...comun} setPeriodo={setPeriodo} />}
      </motion.div>
    </>
  );
}

// Mes vencido sin marcar: cuánto va de interés y qué dice SUNAT de la multa
function Atraso({ a, b, nrus, marcar }) {
  const r = asistente.responder(nrus ? '¿Qué pasa si pago tarde?' : '¿Qué pasa si declaro tarde?');
  const extra = b ? motor.interes(b.total, a.dias) : 0;
  return (
    <div className="grid gap-2">
      <Alerta tono="peligro">{mayuscula(nombreMes(a.clave))} venció {hace(a.dias)}.{extra > 0 && ' El interés va por ' + (extra < 1 ? 'menos de S/ 1' : 'unos ' + soles(extra)) + ' (' + miles(motor.constantes.tim_mes) + '\u00a0% al mes).'}</Alerta>
      <Acordeon titulo={nrus ? '¿Qué pasa si pago tarde?' : '¿Me van a multar?'}>
        <p>{r.texto}</p>
        <Fuente fuente={{ texto: r.fuente, url: r.url }} />
      </Acordeon>
      <Boton variante="fantasma" chico ancho={false} className="justify-self-start" onClick={marcar}>Ya lo declaré y pagué</Boton>
    </div>
  );
}

// El monto y hasta cuándo, en grande
function Cobro(props) {
  const { negocio, mes, b, periodo, venc, hoy, declarado } = props;
  const dias = venc ? diasEntre(hoy, venc) : null;
  const contar = () => RELATOS.mes({ reg: negocio.reg, mes: nombreMes(periodo), totales: mes.totales, borrador: b, hasta: venc && fechaSinAnio(venc), vencido: dias !== null && dias < 0, pagado: !!declarado });
  return (
    <div className={cx('@container grid grid-cols-1 gap-1 rounded-3xl p-5 text-white', declarado ? 'bg-gradient-to-br from-[#08602f] to-[#0b7a3d]' : 'hero-fondo')}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-white/85">{declarado ? 'Pagado' : 'Pagas a SUNAT'}</span>
        <Escuchar variante="claro" texto={contar} />
      </div>
      <Monto valor={b.total} className="whitespace-nowrap font-display text-[clamp(2rem,17cqi,3rem)] font-extrabold leading-none" />
      <span className="text-sm text-white/85">
        {!venc ? 'Elige el dígito de tu RUC para saber hasta cuándo.' : declarado ? (dias >= 0 ? 'A tiempo: vence el ' : 'Vencía el ') + fechaSinAnio(venc) + '.' : 'Hasta el ' + fechaSinAnio(venc) + ' (' + (dias >= 0 ? cuando(dias).toLowerCase() : 'venció ' + hace(-dias)) + ').'}
      </span>
    </div>
  );
}

/* ---------- Paso 1: anotar ---------- */

function Anota({ negocio, mes, b, periodo, ver, setPeriodo }) {
  const { perfil, ir, nube, abrir } = useApp();
  const nrus = negocio.reg === 'NRUS';
  const entradas = perfil.cuentas[periodo] || [];
  const [detalle, setDetalle] = useState(false);
  return (
    <>
      {detalle || entradas.length ? <UnaPorUna periodo={periodo} nrus={nrus} entradas={entradas} alTotal={() => setDetalle(false)} /> : <TotalesMes periodo={periodo} nrus={nrus} alDetalle={() => setDetalle(true)} />}
      <div className="grid gap-3" aria-live="polite">
        {!b ? <p className="rounded-2xl bg-surface-2 px-4 py-3 text-ink-2">Escribe tus ventas y te digo cuánto pagas.</p>
          : b.excedido ? <><Alerta tono="peligro">{b.aviso}</Alerta><Boton variante="secundario" onClick={() => ir('regimen')}>Revisar mi régimen</Boton></>
            : (
              <div className="hero-fondo flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl p-4">
                <span className="sr-only">Pagas a SUNAT {soles(b.total)}</span>
                <span className="grid shrink-0" aria-hidden="true"><span className="text-sm font-bold text-white/85">Pagas a SUNAT</span><Monto valor={b.total} className="font-display text-3xl font-extrabold leading-tight" /></span>
                <Boton variante="claro" chico ancho={false} className="min-h-12 grow sm:grow-0" onClick={() => ver(2)}>Revisar</Boton>
              </div>
            )}
      </div>
      {mes && !perfil.recordar && nube.cuenta === null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-soft px-4 py-3 text-warn">
          <span className="font-semibold">Si cierras la página, esto se borra.</span>
          <span className="flex flex-wrap gap-2">
            <Boton variante="secundario" chico ancho={false} onClick={() => perfil.setRecordar(true)}>Guardar en este dispositivo</Boton>
            <Boton variante="secundario" chico ancho={false} onClick={() => abrir('cuenta')}>Guardar en mi cuenta</Boton>
          </span>
        </div>
      )}
      <Comprobantes nrus={nrus} onAgregar={(meses) => { if (!meses.includes(periodo)) setPeriodo(meses[meses.length - 1]); }} />
      {!nrus && <SaldoAnterior negocio={negocio} periodo={periodo} />}
    </>
  );
}

const ENLACE = 'justify-self-start px-0!';

function TotalesMes({ periodo, nrus, alDetalle }) {
  const { perfil } = useApp();
  const g = perfil.totales[periodo] || {};
  const [txt, setTxt] = useState({ ventas: g.ventas != null ? String(g.ventas) : '', compras: g.compras != null ? String(g.compras) : '' });
  const mal = (s) => (s.trim() !== '' && numero(s) === null ? 'Escribe solo el monto, por ejemplo 11 800.' : null);
  const cambiar = (campo, s) => {
    const n = { ...txt, [campo]: s };
    setTxt(n);
    const v = numero(n.ventas), c = numero(n.compras);
    perfil.delMes('totales', periodo, v === null && c === null ? null : { ventas: v, compras: c });
  };
  return (
    <div className="grid gap-3">
      <Campo enFila id="mc-ventas" etiqueta={nrus ? 'Vendiste' : 'Cobraste por tus ventas'} prefijo="S/" inputMode="decimal" placeholder="0" value={txt.ventas} error={mal(txt.ventas)} onChange={(e) => cambiar('ventas', e.target.value)} />
      <Campo enFila id="mc-compras" etiqueta={nrus ? 'Compraste' : 'Compraste con factura'} prefijo="S/" inputMode="decimal" placeholder="0" value={txt.compras} error={mal(txt.compras)} onChange={(e) => cambiar('compras', e.target.value)} />
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span className="text-sm text-ink-2">{nrus ? 'El total del mes.' : 'Total del mes, con IGV.'}</span>
        <Boton variante="fantasma" chico ancho={false} className="px-0!" onClick={alDetalle}>Anotar una por una</Boton>
      </div>
    </div>
  );
}

function UnaPorUna({ periodo, nrus, entradas, alTotal }) {
  const { perfil, aviso } = useApp();
  const [tipo, setTipo] = useState('venta');
  const [monto, setMonto] = useState('');
  const [comp, setComp] = useState('boleta');
  const [nota, setNota] = useState('');
  const [error, setError] = useState('');
  const venta = tipo === 'venta';
  const opciones = venta ? (nrus ? [['boleta', 'Boleta'], ['ticket', 'Ticket']] : [['boleta', 'Boleta'], ['factura', 'Factura'], ['ticket', 'Ticket']]) : [['factura', 'Factura'], ['boleta', 'Boleta o ticket'], ['ninguno', 'Sin comprobante']];
  const agregar = (e) => {
    e.preventDefault();
    const m = numero(monto);
    if (m === null || m <= 0) { setError('Escribe el monto en soles, por ejemplo 350.'); return; }
    if (entradas.length >= 500) { setError('Llegaste al máximo de 500 registros este mes.'); return; }
    const nueva = { id: Date.now() + Math.random(), tipo, comprobante: comp, monto: Math.round(m * 100) / 100, nota: nota.trim().slice(0, 40), fecha: hoyISO() };
    perfil.delMes('cuentas', periodo, (l) => [...(l || []), nueva]);
    setMonto(''); setNota(''); setError('');
    aviso((venta ? 'Venta' : 'Compra') + ' de ' + soles(m) + ' agregada');
  };
  const quitar = (id) => { perfil.delMes('cuentas', periodo, (l) => { const n = (l || []).filter((x) => x.id !== id); return n.length ? n : null; }); aviso('Registro quitado'); };
  const tot = entradas.length ? motor.totalesCuentas(entradas) : null;
  return (
    <>
      <form onSubmit={agregar} noValidate className="grid gap-3">
        <Segmentado etiqueta="Tipo de registro" valor={tipo} onCambio={(t) => { setTipo(t); setComp(t === 'venta' ? 'boleta' : 'factura'); }} opciones={[['venta', 'Venta'], ['compra', 'Compra']]} />
        <div className="grid grid-cols-2 items-end gap-3">
          <Campo id="mc-monto" etiqueta={nrus ? 'Monto' : 'Monto con IGV'} prefijo="S/" inputMode="decimal" placeholder="0" value={monto} onChange={(e) => { setMonto(e.target.value); setError(''); }} />
          <Selector id="mc-comp" etiqueta="Comprobante" opciones={opciones} value={comp} onChange={setComp} />
        </div>
        {error && <p className="text-sm font-bold text-danger" role="alert">{error}</p>}
        <input id="mc-nota" aria-label="Nota (opcional)" size={1} maxLength={40} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional)" className="min-h-12 rounded-2xl border-2 border-line bg-surface px-4 outline-none focus:border-brand" />
        <Boton type="submit" variante="secundario">{venta ? 'Agregar venta' : 'Agregar compra'}</Boton>
        {!tot && (
          <div className="grid gap-1">
            {perfil.totales[periodo] && <p className="text-sm text-ink-2">Al agregar la primera, la suma reemplaza el total que escribiste.</p>}
            <Boton variante="fantasma" chico ancho={false} className={ENLACE} onClick={alTotal}>Escribir solo el total del mes</Boton>
          </div>
        )}
      </form>
      {tot && (
        <Acordeon titulo={entradas.length + (entradas.length === 1 ? ' anotación' : ' anotaciones')} detalle={'Ventas ' + soles(tot.ventas) + ' · compras ' + soles(tot.compras)}>
          <ul className="grid gap-2">
            <AnimatePresence initial={false}>
              {entradas.slice().reverse().map((e) => (
                <motion.li key={e.id} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24, height: 0 }} transition={suave}
                  className="grid grid-cols-[auto_1fr_auto_auto] items-center gap-3 rounded-xl bg-surface-2 px-3 py-2">
                  <Chip tono={e.tipo === 'venta' ? 'ok' : 'aviso'}>{e.tipo === 'venta' ? 'Venta' : 'Compra'}</Chip>
                  <span className="min-w-0 truncate text-sm text-ink-2">{e.resta ? 'Nota de crédito' : COMP[e.comprobante]}{e.nota ? ' · ' + e.nota : ''}</span>
                  <b>{e.resta ? '-' : ''}{soles(e.monto)}</b>
                  <button type="button" onClick={() => quitar(e.id)} aria-label={'Quitar ' + e.tipo + ' de ' + soles(e.monto)} className="grid size-9 place-items-center rounded-full bg-surface hover:bg-danger-soft hover:text-danger cursor-pointer"><X className="size-4" aria-hidden="true" /></button>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <Boton variante="fantasma" chico ancho={false} className={ENLACE} onClick={() => { if (window.confirm('¿Borrar ' + (entradas.length === 1 ? 'la anotación' : 'las ' + entradas.length + ' anotaciones') + ' de ' + nombreMes(periodo) + '?')) { perfil.delMes('cuentas', periodo, null); alTotal(); aviso('Anotaciones borradas'); } }}>Borrar todo y escribir solo el total</Boton>
        </Acordeon>
      )}
    </>
  );
}

function SaldoAnterior({ negocio, periodo }) {
  const { perfil } = useApp();
  const saldo = motor.saldoAnterior(negocio.reg, perfil.cuentas, perfil.saldos, periodo, negocio);
  const [texto, setTexto] = useState(saldo > 0 ? String(saldo) : '');
  return (
    <Acordeon titulo={saldo > 0 ? 'IGV a favor del mes pasado: ' + soles(saldo) : '¿Te quedó IGV a favor del mes pasado?'}>
      <p className="text-sm text-ink-2">Si anotaste aquí el mes pasado, ya está descontado. Si no, escribe el saldo de tu última constancia.</p>
      <Campo id="mc-saldo" etiqueta="Saldo a favor de IGV" prefijo="S/" inputMode="decimal" placeholder="0" value={texto}
        onChange={(e) => { const s = e.target.value; setTexto(s); const v = numero(s); if (s.trim() === '' || v !== null) perfil.delMes('saldos', periodo, s.trim() === '' ? null : v); }} />
      <Fuente fuente={reglas.fuentes.igv_saldo} />
    </Acordeon>
  );
}

/* ---------- Paso 2: revisar la cuenta ---------- */

function Filas({ b }) {
  return (
    <div className="grid divide-y divide-line rounded-2xl border border-line">
      {b.filas.map((x) => (
        <div key={x.concepto} className={cx('flex items-baseline justify-between gap-3 px-4 py-2.5', x.fuerte && 'font-extrabold')}>
          <span>{x.concepto}{x.codigo && <span className="block text-sm font-semibold text-ink-2">Código de tributo {x.codigo}</span>}</span>
          <span className="shrink-0">{x.texto ? x.valor : soles(x.valor)}</span>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-3 rounded-b-2xl bg-brand-soft px-4 py-3 text-lg font-extrabold text-brand"><span>Pagas a SUNAT</span><span>{soles(b.total)}</span></div>
    </div>
  );
}

function Revisa({ negocio, b, periodo, declarado, ver }) {
  const { perfil } = useApp();
  return (
    <>
      {perfil.resultado.regimen === 'RER_RMT' && <Segmentado etiqueta="¿En cuál régimen estás inscrito?" valor={perfil.regPago} onCambio={(v) => perfil.actualizar({ regPago: v })} opciones={[['RER', 'Estoy en el RER'], ['RMT', 'Estoy en el RMT']]} />}
      <Filas b={b} />
      {declarado && declarado.total != null && declarado.total !== b.total && <Alerta>Cuando marcaste {nombreMes(periodo)} como pagado eran {soles(declarado.total)}. Si ya declaraste, quizá debas rectificar en SUNAT.</Alerta>}
      {b.saldoFavor > 0 && <Alerta tono="info">Te quedan {soles(b.saldoFavor)} de IGV a favor. Pasan solos al próximo mes.</Alerta>}
      <Acordeon titulo="Ten en cuenta">
        <ul className="grid list-disc gap-2 pl-5 marker:text-brand">{b.liquidacion.notas.map((n) => <li key={n}>{n}</li>)}</ul>
        <Fuentes lista={fuentesDe(negocio.reg, perfil.reducido)} />
      </Acordeon>
      <Boton onClick={() => ver(3)}>Está bien, a pagar</Boton>
    </>
  );
}

/* ---------- Paso 3: declarar y pagar en SUNAT ---------- */

function Paga(props) {
  const { negocio, mes, b, periodo, venc, hoy, declarado, setPeriodo, marcar } = props;
  const { perfil, aviso } = useApp();
  const enCurso = periodo >= claveMes(hoy);
  const este = mayuscula(nombreMes(periodo)), sigue = mesSiguiente(periodo);
  const alFinal = (
    <div className="grid gap-2 sm:grid-cols-2">
      {sigue <= claveMes(hoy) && <Boton onClick={() => setPeriodo(sigue)}>Seguir con {nombreMes(sigue)}</Boton>}
      <Boton variante="fantasma" onClick={marcar}>Deshacer: aún no lo pagué</Boton>
    </div>
  );
  const pendiente = enCurso
    ? <Alerta tono="info">{este} todavía no termina. Sigue anotando: se declara el mes que viene.</Alerta>
    : <Boton variante="ok" onClick={marcar}>Ya declaré y pagué {nombreMes(periodo)}</Boton>;
  if (!b || b.excedido) return (
    <>
      {declarado ? <Alerta tono="ok">{este} ya está declarado y pagado.</Alerta> : !enCurso && <p className="text-ink-2">Para ver tus montos, escribe tus ventas en el paso 1. Si ya declaraste por tu cuenta, márcalo aquí.</p>}
      {declarado ? alFinal : pendiente}
    </>
  );

  const registros = negocio.reg !== 'NRUS' && perfil.digito != null ? cronograma.fechaRegistros(perfil.digito, periodo) : null;
  const hoja = PAPEL.mes({ reg: negocio.reg, periodo, borrador: b, vence: venc, registros, digito: perfil.digito, fuentes: fuentesDe(negocio.reg, perfil.reducido) });
  return (
    <>
      <Cobro {...props} />
      <Impreso hoja={hoja} />
      {declarado ? alFinal : enCurso ? pendiente : (
        <>
          <Acordeon titulo="Tus montos, a la mano">
            <Filas b={b} />
            <div className="grid grid-cols-2 gap-2">
              <Boton variante="suave" chico className="min-h-12" onClick={async () => aviso((await copiar(PAPEL.texto(hoja))) ? 'Montos copiados' : 'No se pudo copiar')}>Copiar montos</Boton>
              <Boton variante="suave" chico className="min-h-12" onClick={() => window.print()}>Imprimir</Boton>
            </div>
          </Acordeon>
          <ol className="grid gap-3">
            {(negocio.reg === 'NRUS' ? [] : [<Sire key="sire" tot={mes.totales} plazo={motor.plazoSire(periodo, registros, hoy)} />]).concat(b.pasos).map((x, i) => (
              <li key={i} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3"><span className="grid size-7 place-items-center rounded-full bg-brand-soft text-sm font-extrabold text-brand">{i + 1}</span><div>{x}</div></li>
            ))}
          </ol>
          <p className="text-sm text-ink-2">Yanapa no entra a SUNAT por ti ni te pide tu Clave SOL.</p>
          {pendiente}
        </>
      )}
    </>
  );
}
function mesSiguiente(clave) {
  const [a, m] = clave.split('-').map(Number);
  return m === 12 ? a + 1 + '-01' : a + '-' + String(m + 1).padStart(2, '0');
}

/* El SIRE va antes del 621. Aquí la persona escribe los dos totales que le muestra SUNAT y ve si cuadran.
 * Son montos de paso: no se guardan. */
function Sire({ tot, plazo }) {
  const [v, setV] = useState('');
  const [c, setC] = useState('');
  const r = motor.compararSunat(tot, { ventas: numero(v), compras: numero(c) });
  return (
    <div className="grid gap-2">
      <p>Confirma tus ventas y compras en el <strong>SIRE</strong>: {plazo.tarde ? plazo.texto : <strong>{plazo.texto}</strong>}.</p>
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
        <p className="text-sm text-ink-2">Si empezaste hace poco, revisa en SUNAT desde qué mes te toca.</p>
        <Fuentes lista={[reglas.fuentes.sire, plazo.fuente]} />
      </Acordeon>
    </div>
  );
}

/* ---------- Lo demás, cerrado hasta que se necesita ---------- */

function Tareas({ reg, mes, fecha }) {
  const { perfil } = useApp();
  const sire = motor.plazoSire(mes, fecha && reg !== 'NRUS' ? cronograma.fechaRegistros(perfil.digito, mes) : null, hoyISO());
  const t = motor.tareas(reg, fecha ? fechaSinAnio(fecha) : null, sire.texto, motor.tasaIgv(perfil.reducido, mes));
  const marcadas = perfil.tareas[mes] || [];
  const cerrada = (i) => !!perfil.estados[mes] && t.cierre[i]; // al pagar el mes, las de declarar quedan hechas
  const hecha = (i) => cerrada(i) || marcadas.includes(t.ids[i]);
  const n = t.ids.filter((_, i) => hecha(i)).length;
  return (
    <Acordeon Icono={ListChecks} titulo={'Tareas de ' + nombreMes(mes)} detalle={n === t.ids.length ? 'Todas hechas' : n + ' de ' + t.ids.length + ' hechas'}>
      <div className="grid gap-2">
        {t.items.map((x, i) => (
          <Casilla key={t.ids[i]} checked={hecha(i)} disabled={cerrada(i)} onChange={(v) => perfil.delMes('tareas', mes, (l) => { const s = (l || []).filter((k) => k !== t.ids[i]).concat(v ? [t.ids[i]] : []); return s.length ? s : null; })}>{x}</Casilla>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2"><Fuente fuente={t.fuente} /><Escuchar texto={() => RELATOS.tareas({ mes: nombreMes(mes), pendientes: t.items.filter((_, i) => !hecha(i)) })} /></div>
    </Acordeon>
  );
}

const COLUMNAS = [
  { clave: 'mes', titulo: 'Mes' }, { clave: 'ventas', titulo: 'Ventas (S/)' }, { clave: 'compras', titulo: 'Compras (S/)' },
  { clave: 'igv', titulo: 'IGV a pagar (S/)' }, { clave: 'renta', titulo: 'Renta (S/)' }, { clave: 'total', titulo: 'Total a SUNAT (S/)' },
  { clave: 'estado', titulo: 'Estado' }, { clave: 'fecha', titulo: 'Marcado el' }
];

function Historial({ negocio, anio, onElegir }) {
  const { perfil, aviso } = useApp();
  const meses = motor.resumenMeses(negocio, perfil.estados);
  if (!meses.length) return null;
  const pagados = meses.filter((m) => m.pagado).length;
  const a = motor.acumulado(negocio, anio);
  const pct = a.pct == null ? null : Math.round(a.pct);
  const bajar = () => {
    const filas = meses.map((m) => ({ mes: nombrePeriodo(m.clave), ventas: m.ventas ?? '', compras: m.compras ?? '', igv: m.igv ?? '', renta: m.renta ?? '', total: m.total ?? '', estado: m.pagado ? 'Declarado y pagado' : 'Pendiente', fecha: m.fecha || '' }));
    descargar('yanapa-mis-meses-' + hoyISO() + '.csv', '﻿' + Y.crearCSV(COLUMNAS, filas), 'text/csv;charset=utf-8');
    aviso('Archivo descargado');
  };
  return (
    <Acordeon Icono={CalendarCheck} titulo="Mis meses" detalle={meses.length + (meses.length === 1 ? ' mes' : ' meses') + ' · ' + (pagados ? pagados + (pagados === 1 ? ' pagado' : ' pagados') : 'ninguno pagado')}>
      <div className="grid divide-y divide-line rounded-2xl border border-line">
        {meses.map((m) => (
          <button key={m.clave} type="button" onClick={() => onElegir(m.clave)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-left hover:bg-surface-2 cursor-pointer">
            <span className="font-bold">{mayuscula(nombrePeriodo(m.clave))}</span>
            <span className="flex items-center gap-2">{m.total != null && <span>{soles(m.total)}</span>}<Chip tono={m.pagado ? 'ok' : 'aviso'}>{m.pagado ? <><Check className="size-4" strokeWidth={2.5} aria-hidden="true" />Pagado</> : 'Pendiente'}</Chip></span>
          </button>
        ))}
      </div>
      {a.limite && a.meses > 0 && (
        <div className="grid gap-1.5">
          <p className="text-sm">Ventas anotadas de {anio}{negocio.reg === 'NRUS' ? '' : ' (sin IGV)'}: <strong>{soles(a.ventas)}</strong>, el {pct}&nbsp;% del límite del año ({soles(a.limite)}).</p>
          <span className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true"><motion.span className={cx('block h-full rounded-full', pct >= 100 ? 'bg-danger' : pct >= 80 ? 'bg-warn' : 'bg-ok-solid')} initial={false} animate={{ width: Math.min(100, Math.max(2, pct)) + '%' }} transition={suave} /></span>
          {pct >= 100 && <Alerta tono="peligro">Pasaste el límite del año. Revisa tu régimen con un contador.</Alerta>}
        </div>
      )}
      <Boton variante="suave" chico className="min-h-12" onClick={bajar}>Descargar en Excel para mi contador</Boton>
    </Acordeon>
  );
}

function Datos({ reg }) {
  const { perfil, aviso, ir, setWizard, nube, abrir } = useApp();
  return (
    <Acordeon Icono={Store} titulo="Tu negocio y tus datos" detalle={NOMBRE_REG[reg] + (perfil.digito != null ? ' · dígito ' + perfil.digito : '') + (nube.cuenta ? ' · en tu cuenta' : perfil.recordar ? ' · guardado' : ' · sin guardar')}>
      <div className="grid grid-cols-2 gap-2">
        <Boton variante="suave" chico className="min-h-12 leading-tight" onClick={() => { setWizard({ hechos: {}, orden: [], dir: 1 }); ir('regimen'); }}>Cambiar mis respuestas</Boton>
        <Boton variante="suave" chico className="min-h-12 leading-tight" onClick={() => perfil.actualizar({ configurando: true })}>Cambiar mi dígito</Boton>
      </div>
      <Rubro id="mc-rubro2" />
      <Interruptor id="mc-recordar2" checked={perfil.recordar} onChange={(v) => { perfil.setRecordar(v); aviso(v ? 'Tus datos se guardan en este dispositivo' : 'Ya no se guardan tus datos'); }}>
        <strong className="block">Recordar mis datos en este dispositivo</strong>
        <span className="text-sm text-ink-2">{nube.cuenta ? (perfil.recordar ? 'Aquí y en tu cuenta: también los ves sin señal.' : 'Solo en tu cuenta: sin señal no los verás.') : perfil.recordar ? 'Guardados solo aquí. Nunca tus preguntas.' : 'Se borran al cerrar la página.'}</span>
      </Interruptor>
      <Boton variante="suave" chico className="min-h-12" onClick={() => abrir('cuenta')}>{nube.cuenta ? 'Ver mi cuenta' : 'Guardar en mi cuenta, para otro celular'}</Boton>
      <div className="grid gap-2 rounded-2xl bg-surface-2 p-4">
        <p><strong>Copia de seguridad.</strong> <span className="text-sm text-ink-2">Un archivo con tus meses, por si cambias de celular. Guárdalo donde solo tú lo veas.</span></p>
        <div className="grid grid-cols-2 gap-2">
          <Boton variante="secundario" chico className="min-h-12" onClick={() => { descargar('yanapa-copia-' + hoyISO() + '.json', Copia.crear(perfil, hoyISO()), 'application/json'); aviso('Copia descargada'); }}>Guardar copia</Boton>
          <AbrirCopia variante="secundario" chico className="min-h-12">Abrir copia</AbrirCopia>
        </div>
      </div>
      <Boton variante="fantasma" onClick={() => { if (window.confirm('¿Desactivar Mi contador y borrar tus datos de este dispositivo' + (nube.cuenta ? ' y de tu cuenta' : '') + '?')) { perfil.desactivar(); aviso('Mi contador desactivado y datos borrados'); } }}>
        Desactivar Mi contador y borrar mis datos
      </Boton>
    </Acordeon>
  );
}
