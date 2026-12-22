'use client';
/* Una venta con su boleta o factura: qué se vendió, a quién y listo. Se anota sola y descuenta los productos.
 * Todo comprobante es de prueba y lo dice: todavía no se envía a SUNAT (lib/ventas.js). */
import { useState } from 'react';
import { Minus, Plus, Printer, Share2, X } from 'lucide-react';
import { reglas } from '@/lib/datos';
import { copiar, fechaCorta, numero } from '@/lib/util';
import Logica from '@/lib/ventas';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Alerta, Boton, Campo, Fuente, Segmentado, Tarjeta, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { CAMPO, dosCifras, exacto } from './Cuaderno';
import { DatosNegocio } from './Cuenta';
import { Impreso } from './Impreso';
import { marca } from '@/lib/marca';

const VACIO = { tipo: 'boleta', items: [], cliente: { nombre: '', doc: '' }, debe: false };
const cantidad = (n) => String(n).replace('.', ',');

export default function Vender() {
  const { perfil, aviso, ir, abrir } = useApp();
  const { negocio, hoy, tasa } = useNegocio();
  const nrus = negocio.reg === 'NRUS';
  const [b, setB] = useMemoria('contador:venta', VACIO); // a medio hacer, sigue aquí al volver
  const [otro, setOtro] = useState({ nombre: '', precio: '' });
  const [falla, setFalla] = useState(null); // { campo, texto }
  const poner = (c) => { setB((v) => ({ ...v, ...c })); setFalla(null); };
  const cliente = (c) => poner({ cliente: { ...b.cliente, ...c } });
  const k = Logica.cuenta(b.items, tasa);
  const conocidos = Logica.clientes(perfil.docs, perfil.cuentas);
  const factura = b.tipo === 'factura';

  const sumar = (q) => {
    const i = b.items.findIndex((x) => x.producto === q.id);
    poner({ items: i < 0 ? b.items.concat({ producto: q.id, nombre: q.nombre, precio: q.precio, cant: 1 }) : b.items.map((x, j) => (j === i ? { ...x, cant: dosCifras(x.cant + 1) } : x)) });
  };
  const cambiar = (i, c) => poner({ items: b.items.map((x, j) => (j === i ? { ...x, ...c } : x)).filter((x) => x.cant > 0) });
  const agregar = (e) => {
    e.preventDefault();
    const precio = numero(otro.precio);
    if (!otro.nombre.trim() || !(precio > 0)) { setFalla({ campo: 'otro', texto: 'Escribe qué es y su precio.' }); return; }
    poner({ items: b.items.concat({ nombre: otro.nombre.trim(), precio, cant: 1 }) });
    setOtro({ nombre: '', precio: '' });
  };
  // Con el RUC o DNI de un cliente conocido, su nombre sale solo
  const escribirDoc = (t) => { const doc = t.replace(/\D/g, ''), c = conocidos.find((x) => x.doc && x.doc === doc); cliente(c ? { doc, nombre: c.nombre } : { doc }); };

  const emitir = () => {
    const mal = Logica.revisar(b, perfil.empresa, nrus);
    if (mal) { setFalla(mal); document.getElementById('ve-' + mal.campo)?.focus(); return; }
    const faltan = b.items.map((i) => [i, perfil.productos.find((q) => q.id === i.producto)]).filter(([i, q]) => q && q.stock != null && i.cant > q.stock);
    if (faltan.length && !window.confirm('Según tu cuenta, de «' + faltan[0][1].nombre + '» quedan ' + cantidad(faltan[0][1].stock) + '. ¿Vender igual?')) return;
    const r = Logica.emitir(perfil, { borrador: b, fecha: hoy, tasa, id: Date.now() });
    if (!r) { setFalla({ campo: 'mes', texto: 'Llegaste al máximo de 500 anotaciones este mes.' }); return; }
    perfil.actualizar(r.cambios);
    setB(VACIO);
    aviso('Venta anotada: ' + exacto(r.doc.total));
    ir('ventas');
    setTimeout(() => abrir('comprobante', { id: r.doc.id, recien: true }), 0);
  };

  const sinEmpresa = !Logica.rucValido(perfil.empresa.ruc) || !perfil.empresa.nombre;
  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Nueva venta" volver={() => ir('ventas')} />
      {sinEmpresa ? (
        <Tarjeta titulo="Antes, los datos de tu negocio" className="mx-auto w-full max-w-xl"><p className="text-ink-2">Van escritos en tus boletas y facturas. Solo una vez.</p><DatosNegocio /></Tarjeta>
      ) : (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-2">
          <Tarjeta titulo="¿Qué vendiste?">
            {perfil.productos.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {perfil.productos.map((q) => (
                  <button key={q.id} type="button" onClick={() => sumar(q)} aria-label={'Agregar ' + q.nombre} className="grid min-h-14 cursor-pointer content-center rounded-2xl border-2 border-line bg-surface px-4 py-1.5 text-left leading-tight hover:border-brand/60">
                    <strong>{q.nombre}</strong><span className="text-sm text-ink-2">{exacto(q.precio)}{q.stock != null && ' · quedan ' + cantidad(q.stock)}</span>
                  </button>
                ))}
              </div>
            )}
            <form onSubmit={agregar} className="grid gap-1.5">
              <label htmlFor="ve-otro" className="font-bold">{perfil.productos.length ? 'Otra cosa' : 'Escríbelo con su precio'}</label>
              <div className="grid grid-cols-[minmax(0,1fr)_5.2rem_auto] sm:grid-cols-[minmax(0,1fr)_6.5rem_auto] gap-2">
                <input id="ve-otro" value={otro.nombre} maxLength={60} autoComplete="off" placeholder="Chompa" onChange={(e) => { setOtro({ ...otro, nombre: e.target.value }); setFalla(null); }} className={CAMPO} />
                <input aria-label="Precio en soles" inputMode="decimal" value={otro.precio} autoComplete="off" placeholder="S/ 0" onChange={(e) => { setOtro({ ...otro, precio: e.target.value }); setFalla(null); }} className={CAMPO} />
                <Boton type="submit" variante="suave" ancho={false} aria-label="Agregar" className="px-4!"><Plus className="size-5" aria-hidden="true" /></Boton>
              </div>
              {falla?.campo === 'otro' && <p className="text-sm font-bold text-danger" role="alert">{falla.texto}</p>}
            </form>
            {!perfil.productos.length && <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-0!" onClick={() => ir('productos')}>Guarda tus productos y los agregas con un toque</Boton>}
          </Tarjeta>

          <Tarjeta titulo="Tu comprobante">
            {b.items.length ? (
              <ul className="grid divide-y divide-line">
                {b.items.map((i, j) => (
                  <li key={j} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 py-2.5">
                    <span className="min-w-0 leading-tight"><strong className="block truncate">{i.nombre}</strong><span className="text-sm text-ink-2">{exacto(i.precio)} cada uno</span></span>
                    <b className="whitespace-nowrap text-right">{exacto(i.cant * i.precio)}</b>
                    <span className="flex items-center gap-1">
                      <button type="button" aria-label={'Uno menos de ' + i.nombre} onClick={() => cambiar(j, { cant: dosCifras(i.cant - 1) })} className="grid size-10 cursor-pointer place-items-center rounded-lg bg-surface-2 hover:text-brand"><Minus className="size-4" aria-hidden="true" /></button>
                      <span className="min-w-10 text-center font-bold" aria-live="polite">{cantidad(i.cant)}</span>
                      <button type="button" aria-label={'Uno más de ' + i.nombre} onClick={() => cambiar(j, { cant: dosCifras(i.cant + 1) })} className="grid size-10 cursor-pointer place-items-center rounded-lg bg-surface-2 hover:text-brand"><Plus className="size-4" aria-hidden="true" /></button>
                    </span>
                    <button type="button" aria-label={'Quitar ' + i.nombre} onClick={() => cambiar(j, { cant: 0 })} className="grid size-10 cursor-pointer place-items-center justify-self-end rounded-lg text-ink-2 hover:bg-danger-soft hover:text-danger"><X className="size-4" aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-ink-2">Agrega lo que vendiste.</p>}

            {!nrus && <Segmentado etiqueta="Comprobante" valor={b.tipo} onCambio={(tipo) => poner({ tipo, cliente: { nombre: '', doc: '' } })} opciones={[['boleta', 'Boleta'], ['factura', 'Factura']]} />}
            <div className="grid gap-4 sm:grid-cols-[10.5rem_minmax(0,1fr)]">
              <Campo id="ve-doc" etiqueta={factura ? 'RUC' : 'DNI'} inputMode="numeric" maxLength={factura ? 11 : 8} value={b.cliente.doc} onChange={(e) => escribirDoc(e.target.value)} placeholder={factura ? '' : 'Si quiere'} />
              <Campo id="ve-nombre" etiqueta={factura ? 'Empresa o persona' : 'Cliente'} maxLength={80} list="ve-clientes" value={b.cliente.nombre} placeholder={factura ? '' : 'Si quiere'} onChange={(e) => { const c = conocidos.find((x) => x.nombre === e.target.value && x.doc.length === (factura ? 11 : 8)); cliente(c ? { nombre: c.nombre, doc: c.doc } : { nombre: e.target.value }); }} />
              <datalist id="ve-clientes">{conocidos.filter((c) => !factura || c.doc.length === 11).map((c) => <option key={c.doc || c.nombre} value={c.nombre} />)}</datalist>
            </div>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={b.debe} onChange={(e) => poner({ debe: e.target.checked })} className="size-6 accent-[var(--brand)]" />Me paga después</label>

            <dl className="grid gap-1 border-t border-line pt-4">
              {!nrus && <><div className="flex justify-between text-ink-2"><dt>Sin IGV</dt><dd>{exacto(k.base)}</dd></div><div className="flex justify-between text-ink-2"><dt>IGV ({cantidad(tasa)}&nbsp;%)</dt><dd>{exacto(k.igv)}</dd></div></>}
              <div className="flex items-baseline justify-between"><dt className="font-bold">Total</dt><dd className="font-display text-3xl font-extrabold">{exacto(k.total)}</dd></div>
            </dl>
            {factura && k.total > reglas.constantes.detraccion_desde && (
              <div className="grid gap-1 rounded-2xl bg-surface-2 p-4 text-sm">
                <p><b>Si es un servicio</b>, pasa de S/ {reglas.constantes.detraccion_desde}: tu cliente deposita el {reglas.constantes.detraccion_tasa} % (unos {exacto(k.total * reglas.constantes.detraccion_tasa / 100)}) en tu cuenta de detracciones del Banco de la Nación y te paga el resto.</p>
                <Fuente fuente={reglas.fuentes.detracciones} />
              </div>
            )}
            {falla && falla.campo !== 'otro' && <div className="grid gap-1" role="alert"><p className="font-bold text-danger">{falla.texto}</p>{falla.campo === 'doc' && !factura && /700/.test(falla.texto) && <Fuente fuente={reglas.fuentes.boleta_datos} />}</div>}
            <Boton onClick={emitir} disabled={!b.items.length}>Hacer la {factura ? 'factura' : 'boleta'}</Boton>
            <p className="text-sm text-ink-2">Es de prueba: no se envía a SUNAT ni tiene valor.</p>
          </Tarjeta>
        </div>
      )}
    </div>
  );
}

// El comprobante hecho: para verlo, imprimirlo, mandarlo o anularlo
export function Comprobante({ id, recien }) {
  const { perfil, aviso, cerrar, ir } = useApp();
  const d = Object.values(perfil.docs).flat().find((x) => x.id === id);
  if (!d) return <p>Este comprobante ya no está.</p>;
  const e = perfil.empresa, nombre = Logica.NOMBRES[d.tipo], conIgv = d.tasa > 0;
  const hoja = {
    titulo: nombre + ' ' + Logica.codigo(d), intro: 'DE PRUEBA, SIN VALOR' + (d.anulado ? ' · ANULADA' : ''), logo: null, fuentes: [],
    bloques: [
      { titulo: e.nombre, filas: [['RUC', e.ruc]].concat(e.direccion || e.ciudad ? [['Dirección', [e.direccion, e.ciudad].filter(Boolean).join(', ')]] : [], [['Fecha', fechaCorta(d.fecha)]], d.cliente.nombre ? [['Cliente', d.cliente.nombre]] : [], d.cliente.doc ? [[d.cliente.doc.length === 11 ? 'RUC del cliente' : 'DNI', d.cliente.doc]] : []) },
      { titulo: 'Detalle', filas: d.items.map((i) => [cantidad(i.cant) + ' × ' + i.nombre, exacto(i.cant * i.precio)]).concat(conIgv ? [['Sin IGV', exacto(d.base)], ['IGV', exacto(d.igv)]] : []), total: ['Total', exacto(d.total)] }
    ],
    aviso: 'Comprobante de prueba. No se envió a SUNAT y no tiene valor tributario.', pie: `Hecho con ${marca.nombre}`
  };
  const texto = [e.nombre, nombre + ' ' + Logica.codigo(d) + ' (de prueba, sin valor)', ...d.items.map((i) => cantidad(i.cant) + ' × ' + i.nombre + ': ' + exacto(i.cant * i.precio)), 'Total: ' + exacto(d.total)].join('\n');
  const mandar = async () => {
    if (navigator.share) { try { await navigator.share({ text: texto }); return; } catch (x) { if (x.name === 'AbortError') return; } }
    aviso((await copiar(texto)) ? 'Copiado. Pégalo en tu chat' : 'No se pudo copiar');
  };
  const anular = () => {
    if (!window.confirm('¿Anular ' + Logica.codigo(d) + '? Deja de contar como venta y los productos vuelven. El número no se usa otra vez.')) return;
    perfil.actualizar((p) => Logica.anular(p, id) || {});
    aviso('Anulada');
  };
  return (
    <div className="grid gap-5">
      {d.anulado && <Alerta tono="peligro">Anulada. No cuenta como venta.</Alerta>}
      <div className="grid gap-4 rounded-2xl border border-line p-4">
        <div className="flex flex-wrap items-start justify-between gap-2"><div className="min-w-0 leading-tight"><strong className="block">{e.nombre}</strong><span className="text-sm text-ink-2">RUC {e.ruc}</span></div><div className="text-right leading-tight"><strong className="block">{Logica.codigo(d)}</strong><span className="text-sm text-ink-2">{fechaCorta(d.fecha)}</span></div></div>
        {(d.cliente.nombre || d.cliente.doc) && <p className="text-sm"><span className="text-ink-2">Cliente:</span> {d.cliente.nombre} {d.cliente.doc && <span className="whitespace-nowrap">({d.cliente.doc.length === 11 ? 'RUC' : 'DNI'} {d.cliente.doc})</span>}</p>}
        <ul className="grid divide-y divide-line border-y border-line">{d.items.map((i, j) => <li key={j} className="flex justify-between gap-3 py-2"><span>{cantidad(i.cant)} × {i.nombre}</span><b className="whitespace-nowrap">{exacto(i.cant * i.precio)}</b></li>)}</ul>
        <dl className="grid gap-1">
          {conIgv && <><div className="flex justify-between text-sm text-ink-2"><dt>Sin IGV</dt><dd>{exacto(d.base)}</dd></div><div className="flex justify-between text-sm text-ink-2"><dt>IGV</dt><dd>{exacto(d.igv)}</dd></div></>}
          <div className="flex items-baseline justify-between"><dt className="font-bold">Total</dt><dd className="font-display text-2xl font-extrabold">{exacto(d.total)}</dd></div>
        </dl>
        <p className="rounded-xl bg-warn-soft px-3 py-2 text-center text-sm font-bold text-warn">De prueba: no se envió a SUNAT y no tiene valor.</p>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Boton variante="secundario" onClick={() => window.print()}><Printer className="size-4" aria-hidden="true" />Imprimir o PDF</Boton>
        <Boton variante="secundario" onClick={mandar}><Share2 className="size-4" aria-hidden="true" />Compartir</Boton>
      </div>
      {recien && <Boton onClick={() => ir('vender')}>Hacer otra venta</Boton>}
      <div className="flex justify-between"><Boton variante="fantasma" chico ancho={false} className="px-0!" onClick={cerrar}>Cerrar</Boton>{!d.anulado && <Boton variante="fantasma" chico ancho={false} className="px-0!" onClick={anular}>Anular</Boton>}</div>
      <Impreso hoja={hoja} aparte />
    </div>
  );
}
