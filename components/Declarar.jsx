'use client';
/* La declaración del mes. Yanapa la arma sola con lo anotado; la persona la revisa y la presenta en SUNAT.
 * Tres pasos, uno a la vez: 1) datos  2) revisar la cuenta  3) presentar y pagar. */
import { useEffect, useState } from 'react';
import { motion } from 'motion/react';
import { PAPEL, RELATOS, asistente, cronograma, motor, reglas } from '@/lib/datos';
import { claveMes, copiar, cuando, diasEntre, fechaSinAnio, hace, hoyISO, mayuscula, mesAnterior, miles, nombreMes, numero, soles } from '@/lib/util';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import Contable from '@/lib/contable';
import { Alerta, Boton, Campo, Enlace, Escuchar, Fuente, Fuentes, Monto, Segmentado, Tarjeta, cx, suave, useApp } from './ui';
import { Encabezado } from './Pantalla';
import Acordeon from './Acordeon';
import { Impreso } from './Impreso';
import Anual from './Anual';
import EnvioSunat from './EnvioSunat';
import { Historial } from './Meses';
import { CalendarDays, CircleAlert, CircleCheck, Layers, Check, Copy, ExternalLink, Gauge, ListChecks } from 'lucide-react';
import { marca } from '@/lib/marca';

const FUENTES_REG = { NRUS: ['nrus_pagina'], RER: ['rer_pago', 'tributos'], RMT: ['rmt_pago', 'tributo_rmt'], RG: ['rg', 'tributos'] };
const fuentesDe = (reg, reducido) => FUENTES_REG[reg].concat(reducido && reg !== 'NRUS' ? ['igv_reducido'] : []).map((f) => reglas.fuentes[f]);
const ENLACE = 'justify-self-start px-0!';
const irADeclaracion = () => document.getElementById('mi-declaracion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

export default function Declarar() {
  const { perfil, ir } = useApp();
  const x = useNegocio();
  const [elegido, setPeriodo] = useMemoria('contador:declara', null);
  const periodo = elegido || x.mesToca, mes = motor.mesCompleto(x.negocio, periodo);
  const e = Contable.estado(motor, x.negocio, periodo, { hoy: x.hoy, estados: perfil.estados, atrasos: x.atrasos });
  const de = nombreMes(periodo), n = (perfil.cuentas[periodo] || []).length;
  const [titulo, texto] = {
    pagada: ['Ya presentaste ' + de, 'No tienes nada pendiente de ese mes.'],
    vencida: [mayuscula(de) + ' está vencido', e.total != null ? 'La cuenta está lista. Preséntala cuanto antes.' : 'Escribe cuánto vendiste y la preparo.'],
    lista: ['Tu declaración de ' + de + ' está lista', (n ? 'La armé con tus ' + (n === 1 ? 'datos' : n + ' anotaciones') : 'La armé con tus totales') + '. Revísala y preséntala.'],
    curso: [mayuscula(de) + ' todavía no termina', 'Esta es tu cuenta hasta hoy.'],
    falta: ['Tu declaración de ' + de, e.excedido ? 'Tus ventas pasaron el límite.' : 'Escribe cuánto vendiste y la preparo.']
  }[e.tipo];
  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo={titulo} texto={texto}><Meses periodo={periodo} setPeriodo={setPeriodo} mesToca={x.mesToca} atrasos={x.atrasos} hoy={x.hoy} /></Encabezado>
      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <Tarjeta id="mi-declaracion"><Pasos key={periodo} negocio={x.negocio} mes={mes} periodo={periodo} setPeriodo={setPeriodo} atraso={x.atrasos.find((a) => a.clave === periodo)} hoy={x.hoy} /></Tarjeta>
        <div className="grid grid-cols-1 gap-3">
          <Historial negocio={x.negocio} anio={x.hoy.slice(0, 4)} onElegir={(k) => { setPeriodo(k); irADeclaracion(); }} />
          <Enlace Icono={CalendarDays} titulo="Mis fechas" detalle="Cuándo pagas cada mes" onClick={() => ir('fechas')} />
          <Anual negocio={x.negocio} />
          {x.negocio.reg !== 'RG' && <Enlace Icono={Gauge} titulo="Mi límite" detalle="Cuánto falta para cambiar de régimen" onClick={() => ir('riesgo')} />}
          <Enlace Icono={Layers} titulo="Mis otros ingresos" detalle="Recibos, planilla o alquiler" onClick={() => ir('situacion')} />
          <EnvioSunat negocio={x.negocio} mes={mes} periodo={periodo} hoy={x.hoy} />
        </div>
      </div>
    </div>
  );
}

/* ---------- La declaración: elegir el mes y seguir los tres pasos ---------- */

// El mes que se declara, en orden: el anterior (por si dejó IGV a favor), lo que toca y el que está en curso
function Meses({ periodo, setPeriodo, mesToca, atrasos, hoy }) {
  const { perfil } = useApp();
  let opciones = [mesAnterior(mesToca), mesToca, claveMes(hoy)].concat(atrasos.map((a) => a.clave)).filter((k, i, a) => a.indexOf(k) === i).sort().slice(-4);
  if (!opciones.includes(periodo)) opciones = [periodo].concat(opciones.slice(-3)).sort();
  const estado = (k) => (perfil.estados[k] ? ['pagado', 'text-ok'] : atrasos.some((a) => a.clave === k) ? ['vencido', 'text-danger']
    : k === mesToca ? ['toca ahora', 'text-brand'] : k === claveMes(hoy) ? ['en curso', 'text-ink-2'] : ['anterior', 'text-ink-2']);
  return (
    <div className="w-full sm:w-96"><Segmentado etiqueta="Mes que declaras" valor={periodo} onCambio={setPeriodo}
      opciones={opciones.map((k) => [k, <span key={k} className="grid"><span>{mayuscula(nombreMes(k))}</span><span className={cx('text-[0.7rem] font-semibold', estado(k)[1])}>{estado(k)[0]}</span></span>])} /></div>
  );
}

function Pasos({ negocio, mes, periodo, setPeriodo, atraso, hoy }) {
  const { perfil, aviso } = useApp();
  const declarado = perfil.estados[periodo];
  const b = mes && mes.borrador;
  const listo = !!b && !b.excedido;
  const [paso, setPaso] = useMemoria('contador:paso-' + periodo, declarado ? 3 : listo ? 2 : 1); // si ya hay datos, abre en la cuenta hecha
  const p = cronograma.datos.periodos.find((x) => x.periodo === periodo);
  const venc = perfil.digito != null && p ? cronograma.fecha(perfil.digito, p.etiqueta) : null;
  const ver = (n) => { if (n === 2 && !listo) { aviso('Primero escribe tus ventas'); return; } setPaso(n); irADeclaracion(); };
  const marcar = () => {
    setPaso(3);
    irADeclaracion();
    if (declarado) { perfil.delMes('estados', periodo, null); aviso('Marcado como pendiente'); return; }
    perfil.delMes('estados', periodo, { declarado: true, fecha: hoy, total: listo ? b.total : null });
    aviso('¡Listo! ' + mayuscula(nombreMes(periodo)) + ' quedó al día');
  };
  const comun = { negocio, mes, b, periodo, venc, hoy, declarado, ver, marcar };

  return (
    <>
      {atraso && <Atraso a={atraso} b={listo ? b : null} nrus={negocio.reg === 'NRUS'} marcar={marcar} />}
      <ol className="grid grid-cols-3 gap-1.5">
        {['Datos', 'Revisa', 'Presenta'].map((t, i) => {
          const hecho = i === 0 ? listo : i === 1 ? listo && (paso === 3 || !!declarado) : !!declarado;
          const actual = paso === i + 1;
          return (
            <li key={t}>
              <button type="button" onClick={() => ver(i + 1)} aria-current={actual ? 'step' : undefined}
                className={cx('flex min-h-12 w-full items-center justify-center gap-2 rounded-2xl border-2 px-1 font-bold cursor-pointer max-sm:gap-1 max-sm:text-sm max-[359px]:text-xs transition-colors', actual ? 'border-brand bg-brand-soft text-brand' : 'border-transparent bg-surface-2 text-ink-2 hover:text-ink')}>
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
        {paso === 1 && <Anota {...comun} />}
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
    <div className={cx('@container grid grid-cols-1 gap-1 rounded-3xl p-5 text-white', declarado ? 'bg-[#08602f]' : 'hero-fondo')}>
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

/* ---------- Paso 1: los datos del mes ---------- */

function Anota({ negocio, mes, b, periodo, ver }) {
  const { perfil, ir, nube } = useApp();
  const [, setMes] = useMemoria('contador:mes', null);
  const nrus = negocio.reg === 'NRUS';
  const n = (perfil.cuentas[periodo] || []).length;
  const anotar = () => { setMes(periodo); ir('ventas'); };
  return (
    <>
      {n ? (
        <div className="grid gap-3 rounded-2xl bg-surface-2 p-4">
          <p>Sumé tus <strong>{n === 1 ? '1 anotación' : n + ' anotaciones'}</strong> de {nombreMes(periodo)}.</p>
          <dl className="grid grid-cols-2 gap-3">
            <div><dt className="text-sm text-ink-2">Ventas</dt><dd className="text-xl font-bold">{soles(mes.totales.ventas)}</dd></div>
            <div><dt className="text-sm text-ink-2">{nrus ? 'Compras' : 'Compras con factura'}</dt><dd className="text-xl font-bold">{soles(nrus ? mes.totales.compras : mes.totales.comprasConFactura)}</dd></div>
          </dl>
          <Boton variante="secundario" chico className="min-h-12" onClick={anotar}>Agregar o corregir</Boton>
        </div>
      ) : <TotalesMes periodo={periodo} nrus={nrus} alDetalle={anotar} />}
      <div className="grid gap-3" aria-live="polite">
        {!b ? <p className="rounded-2xl bg-surface-2 px-4 py-3 text-ink-2">Escribe tus ventas y te digo cuánto pagas.</p>
          : b.excedido ? <><Alerta tono="peligro">{b.aviso}</Alerta><Boton variante="secundario" onClick={() => ir('regimen')}>Revisar mi régimen</Boton></>
            : (
              <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 rounded-2xl bg-brand-soft p-4">
                <span className="sr-only">Pagas a SUNAT {soles(b.total)}</span>
                <span className="grid shrink-0" aria-hidden="true"><span className="text-sm font-bold text-ink-2">Pagas a SUNAT</span><Monto valor={b.total} className="font-display text-3xl font-extrabold leading-tight" /></span>
                <Boton ancho={false} className="grow sm:grow-0" onClick={() => ver(2)}>Revisar</Boton>
              </div>
            )}
      </div>
      <Acordeon Icono={ListChecks} titulo="Antes de declarar" detalle={(() => { const c = Contable.cierreDeMes(motor, negocio, periodo, perfil.productos); const n = c.filter((x) => !x.ok).length; return n ? n + (n === 1 ? ' cosa por revisar' : ' cosas por revisar') : 'Todo en orden'; })()}>
        <ul className="grid gap-2.5">
          {Contable.cierreDeMes(motor, negocio, periodo, perfil.productos).map((x) => (
            <li key={x.texto} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3">
              {x.ok ? <CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden="true" /> : <CircleAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden="true" />}
              <span className="grid justify-items-start gap-1"><span>{x.texto}</span>{!x.ok && <button type="button" onClick={() => { setMes(periodo); ir(x.ir); }} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">Ir a arreglarlo</button>}</span>
            </li>
          ))}
        </ul>
        <p className="text-sm text-ink-2">No te detiene: puedes declarar igual. Es lo que un contador revisaría antes de presentar.</p>
      </Acordeon>
      {mes && !perfil.recordar && !perfil.demo && nube.cuenta === null && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-warn-soft px-4 py-3 text-warn">
          <span className="font-semibold">Si cierras la página, esto se borra.</span>
          <span className="flex flex-wrap gap-2">
            <Boton variante="secundario" chico ancho={false} onClick={() => perfil.setRecordar(true)}>Guardar aquí</Boton>
            <Boton variante="secundario" chico ancho={false} onClick={() => ir('crear')}>Crear mi cuenta</Boton>
          </span>
        </div>
      )}
      {!nrus && <SaldoAnterior negocio={negocio} periodo={periodo} />}
    </>
  );
}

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
      {perfil.resultado.regimen === 'RER_RMT' && !perfil.resultado.dicho && (
        <p className="flex flex-wrap items-center gap-x-3 text-ink-2">Calculado con el {perfil.regPago}.<button type="button" onClick={() => perfil.actualizar({ regPago: perfil.regPago === 'RER' ? 'RMT' : 'RER' })} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">Estoy en el {perfil.regPago === 'RER' ? 'RMT' : 'RER'}</button></p>
      )}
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
          <Acordeon titulo={negocio.reg === 'NRUS' ? 'Tus montos, a la mano' : 'Qué número va en cada casilla'} abierto>
            {negocio.reg === 'NRUS' ? <Filas b={b} /> : <Casillas b={b} />}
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
          <p className="text-sm text-ink-2">Este último paso lo haces tú, con tu Clave SOL. Nunca se la des a nadie: {marca.nombre} tampoco te la pide.</p>
          <a href={negocio.reg === 'NRUS' ? reglas.fuentes.nrus_pagina.url : reglas.fuentes.f621.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border-2 border-brand/30 bg-surface px-5 no-underline hover:border-brand"><ExternalLink className="size-4" aria-hidden="true" />Ir a SUNAT a presentarla</a>
          {pendiente}
        </>
      )}
    </>
  );
}

// El Formulario 621 tiene un número por casilla: aquí sale cuál es cuál. Las del IGV y la renta las calcula SUNAT
function Casillas({ b }) {
  const { aviso } = useApp();
  return (
    <>
      <ul className="grid divide-y divide-line rounded-2xl border border-line">
        {b.filas.map((x) => (
          <li key={x.concepto} className="grid grid-cols-[4.6rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2">
            <span className="rounded-lg bg-surface-2 px-1.5 py-1 text-center text-sm font-bold leading-tight">{x.casilla}</span>
            <div className="grid gap-0.5 sm:flex sm:items-center sm:justify-between sm:gap-3">
              <span className={cx('text-sm leading-tight', x.fuerte && 'font-bold')}>{x.concepto}</span>
              <b className="whitespace-nowrap">{soles(x.valor)}</b>
            </div>
            <button type="button" aria-label={'Copiar ' + x.concepto} title="Copiar" onClick={async () => aviso((await copiar(String(x.valor))) ? 'Copiado: ' + x.valor : 'No se pudo copiar')} className="grid size-11 place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink cursor-pointer"><Copy className="size-4" aria-hidden="true" /></button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-ink-2">Si ya confirmaste el SIRE, SUNAT trae estos montos llenos: compara que sean iguales.</p>
      <Fuente fuente={reglas.fuentes.f621_casillas} />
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
