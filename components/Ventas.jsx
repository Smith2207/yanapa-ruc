'use client';
// Ventas: lo vendido en el mes, quién debe y los clientes. Vender con boleta o factura está en Vender.jsx.
import { useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { motor } from '@/lib/datos';
import { claveMes, fechaCorta, hoyISO, mayuscula, nombreMes, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import Logica from '@/lib/ventas';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Alerta, Boton, Lista, Segmentado, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { Anotaciones, COMP, ElegirMes, bajarExcel, elegidas, exacto } from './Cuaderno';
import { Anotar, nueva, paraEditar } from './Anotar';
import Comprobantes from './Comprobantes';

export default function Ventas() {
  const { perfil, aviso, ir, abrir } = useApp();
  const { negocio, hoy } = useNegocio();
  const [elegido, setMes] = useMemoria('contador:mes', null);
  const [ver, setVer] = useMemoria('contador:ventas', 'mes'); // mes | deben | clientes
  const [f, setF] = useState(null); // lo que se anota o se corrige
  const mes = elegido || claveMes(hoy), x = Contable.mes(motor, negocio, mes);
  const deudas = Contable.deudas(perfil.cuentas), lista = elegidas(perfil.cuentas, 'venta', mes, ver === 'deben');
  const clientes = ver === 'clientes' ? Logica.clientes(perfil.docs, perfil.cuentas) : [];

  const anuladas = (perfil.docs[mes] || []).filter((d) => d.anulado);

  const quitar = (e) => {
    if (!window.confirm('¿Borrar esta venta de ' + exacto(e.monto) + '?')) return;
    perfil.delMes('cuentas', e.mes, (l) => { const n = (l || []).filter((y) => y.id !== e.id); return n.length ? n : null; });
    aviso('Borrada');
  };
  const saldar = (e) => { perfil.delMes('cuentas', e.mes, (l) => l.map((y) => { if (y.id !== e.id) return y; const { debe, ...z } = y; return { ...z, cobro: hoyISO() }; })); aviso('Cobrado'); };
  const detalle = (e) => { const d = e.doc && (perfil.docs[e.mes] || []).find((y) => y.id === e.id); return d ? COMP[d.tipo] + ' ' + Logica.codigo(d) : null; };
  const corregir = (e) => { setF(paraEditar(e)); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="grid grid-cols-1 gap-5">
      <Encabezado titulo="Ventas"><ElegirMes valor={mes} onCambio={(k) => { setMes(k); setVer('mes'); }} hoy={hoy} /></Encabezado>
      <section aria-label="Resumen del mes" className="grid grid-cols-1 items-end justify-between gap-4 border-b border-line pb-6 sm:flex">
        <p className="grid leading-tight"><span className="text-ink-2">Vendiste en {nombreMes(mes)}</span><strong className="font-display text-3xl font-bold">{soles(x ? x.ventas : 0)}</strong></p>
        <div className={cx('grid gap-2 sm:flex', !f && 'grid-cols-2')}>
          <Boton ancho={false} className="px-3 sm:px-6" onClick={() => ir('vender')}><Plus className="size-5" aria-hidden="true" />Nueva venta</Boton>
          {!f && <Boton ancho={false} variante="secundario" onClick={() => setF(nueva('venta', hoy))}>Solo anotarla</Boton>}
        </div>
      </section>
      <Lista className="grid items-start gap-5 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          {f && <Tarjeta titulo={f.id ? 'Corregir venta' : 'Anotar una venta'}><Anotar key={f.id || 'nueva'} inicial={f} alCancelar={() => setF(null)} alGuardar={(k) => { setF(null); setMes(k); }} /></Tarjeta>}
          <Tarjeta>
            <Segmentado etiqueta="Qué ver" valor={ver} onCambio={setVer} opciones={[['mes', 'Del mes'], ['deben', 'Me deben' + (deudas.nCobrar ? ' (' + deudas.nCobrar + ')' : '')], ['clientes', 'Clientes']]} />
            {ver === 'mes' && !lista.length && perfil.totales[mes] && <Alerta tono="info">De este mes escribiste solo el total. Si anotas algo, la suma lo reemplaza.</Alerta>}
            {ver === 'mes' && perfil.estados[mes] && <Alerta tono="info">{mayuscula(nombreMes(mes))} ya está declarado. Si cambias algo, quizá debas corregirlo en SUNAT.</Alerta>}
            {ver === 'deben' && lista.length > 0 && <p>Te deben en total <strong>{exacto(deudas.porCobrar)}</strong></p>}
            {ver === 'clientes' ? (clientes.length ? (
              <ul className="grid divide-y divide-line">
                {clientes.map((c) => (
                  <li key={c.doc || c.nombre} className="flex items-center justify-between gap-3 py-3">
                    <span className="min-w-0 leading-tight"><strong className="block truncate">{c.nombre}</strong><span className="text-sm text-ink-2">{c.veces === 1 ? '1 compra' : c.veces + ' compras'} · última, {fechaCorta(c.ultima).replace(/ de \d{4}$/, '')}</span></span>
                    <span className="text-right leading-tight"><b className="whitespace-nowrap">{exacto(c.total)}</b>{c.debe > 0 && <span className="block text-sm font-bold text-warn">Debe {exacto(c.debe)}</span>}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-2xl bg-surface-2 px-4 py-6 text-center text-ink-2">Aquí salen tus clientes cuando pones su nombre en una boleta o factura.</p>)
              : <Anotaciones lista={lista} vacio={ver === 'deben' ? 'Nadie te debe.' : 'Nada vendido en ' + nombreMes(mes) + '.'} detalle={detalle} onSaldar={saldar} onEditar={corregir} onQuitar={quitar} onVer={(e) => abrir('comprobante', { id: e.id })} />}
            {ver === 'mes' && anuladas.length > 0 && <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-2">{anuladas.length === 1 ? 'Anulada:' : 'Anuladas:'} {anuladas.map((d) => <button key={d.id} type="button" onClick={() => abrir('comprobante', { id: d.id })} className="min-h-9 cursor-pointer font-bold text-brand underline underline-offset-4">{Logica.codigo(d)}</button>)}</p>}
            {ver === 'mes' && lista.length > 0 && (
              <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => { bajarExcel('yanapa-ventas-' + mes, [['fecha', 'Fecha'], ['comp', 'Comprobante'], ['num', 'Número'], ['detalle', 'Cliente o detalle'], ['monto', 'Total (S/)'], ['debe', 'Pendiente']], lista.slice().reverse().map((e) => { const d = e.doc && perfil.docs[mes]?.find((y) => y.id === e.id); return { fecha: e.fecha, comp: e.resta ? 'Nota de crédito' : COMP[e.comprobante], num: d ? Logica.codigo(d) : '', detalle: e.nota, monto: e.resta ? -e.monto : e.monto, debe: e.debe ? 'Por cobrar' : '' }; })); aviso('Archivo descargado'); }}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>
            )}
          </Tarjeta>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          <Comprobantes tipo="venta" nrus={negocio.reg === 'NRUS'} onAgregar={(meses) => { if (!meses.includes(mes)) setMes(meses[meses.length - 1]); }} />
        </div>
      </Lista>
    </div>
  );
}
