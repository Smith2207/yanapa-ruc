'use client';
// Compras y gastos del mes, y lo que se debe. Con factura bajan el IGV; la mercadería puede sumar a los productos.
import { useEffect, useState } from 'react';
import { Download, Plus } from 'lucide-react';
import { motor } from '@/lib/datos';
import { claveMes, fechaCorta, hoyISO, mayuscula, nombreMes, soles } from '@/lib/util';
import Contable from '@/lib/contable';
import Logica from '@/lib/ventas';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Alerta, Boton, Lista, Segmentado, Tarjeta, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { Anotaciones, COMP, ElegirMes, bajarExcel, elegidas, exacto } from './Cuaderno';
import { Anotar, nueva, paraEditar } from './Anotar';
import Comprobantes from './Comprobantes';

export default function Compras() {
  const { perfil, aviso } = useApp();
  const { negocio, hoy } = useNegocio();
  const nrus = negocio.reg === 'NRUS';
  const [elegido, setMes] = useMemoria('contador:mes', null);
  const [ver, setVer] = useMemoria('contador:compras', 'mes'); // mes | debo
  const [anota, setAnota] = useMemoria('contador:anota-compra', false); // desde el inicio se llega con el formulario abierto
  const [f, setF] = useState(() => (anota ? nueva('compra', hoy) : null)); // lo que se anota o se corrige
  useEffect(() => { if (anota) setAnota(false); }, [anota, setAnota]);
  const mes = elegido || claveMes(hoy), x = Contable.mes(motor, negocio, mes);
  const deudas = Contable.deudas(perfil.cuentas), lista = elegidas(perfil.cuentas, 'compra', mes, ver === 'debo');
  const provs = ver === 'prov' ? Contable.proveedores(perfil.cuentas) : [];

  const quitar = (e) => {
    if (!window.confirm('¿Borrar esta compra de ' + exacto(e.monto) + '?' + (e.producto ? ' También se descuenta de tus productos.' : ''))) return;
    perfil.actualizar((p) => { const l = p.cuentas[e.mes].filter((y) => y.id !== e.id), c = { ...p.cuentas }; if (l.length) c[e.mes] = l; else delete c[e.mes]; return { cuentas: c, productos: e.producto ? Logica.mover(p.productos, [e], -1) : p.productos }; });
    if (f?.id === e.id) setF(null);
    aviso('Borrada');
  };
  const saldar = (e) => { perfil.delMes('cuentas', e.mes, (l) => l.map((y) => { if (y.id !== e.id) return y; const { debe, ...z } = y; return { ...z, cobro: hoyISO() }; })); aviso('Pagado'); };

  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Compras y gastos"><ElegirMes valor={mes} onCambio={(k) => { setMes(k); setVer('mes'); }} hoy={hoy} /></Encabezado>
      <section aria-label="Resumen del mes" className="grid grid-cols-1 items-end justify-between gap-4 border-b border-line pb-6 sm:flex">
        <p className="grid leading-tight"><span className="text-ink-2">Compraste en {nombreMes(mes)}</span><strong className="font-display text-3xl font-bold">{soles(x ? x.compras : 0)}</strong>{!nrus && x && x.sinFactura > 0 && <span className="mt-1 text-ink-2">{exacto(x.sinFactura)} sin factura: no bajan tu IGV.</span>}</p>
        {!f && <Boton ancho={false} onClick={() => setF(nueva('compra', hoy))}><Plus className="size-5" aria-hidden="true" />Anotar una compra</Boton>}
      </section>
      <Lista className="grid items-start gap-4 lg:grid-cols-[minmax(0,8fr)_minmax(0,4fr)]">
        <div className="grid min-w-0 grid-cols-1 gap-5">
          {f && <Tarjeta titulo={f.id ? 'Corregir compra' : 'Anotar una compra'}><Anotar key={f.id || 'nueva'} inicial={f} alCancelar={() => setF(null)} alGuardar={(k) => { setF(null); setMes(k); }} /></Tarjeta>}
          <Tarjeta>
            <Segmentado etiqueta="Qué ver" valor={ver} onCambio={setVer} opciones={[['mes', 'Del mes'], ['debo', 'Lo que debo' + (deudas.nPagar ? ' (' + deudas.nPagar + ')' : '')], ['prov', 'Proveedores']]} />
            {ver === 'mes' && perfil.estados[mes] && <Alerta tono="info">{mayuscula(nombreMes(mes))} ya está declarado. Si cambias algo, quizá debas corregirlo en SUNAT.</Alerta>}
            {ver === 'debo' && lista.length > 0 && <p>Debes en total <strong>{exacto(deudas.porPagar)}</strong></p>}
            {ver === 'prov' ? (provs.length ? (
              <ul className="grid divide-y divide-line">
                {provs.map((x) => (
                  <li key={x.nombre} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3">
                    <span className="grid min-w-0 leading-tight"><strong className="truncate">{x.nombre}</strong><span className="truncate text-sm text-ink-2">{x.veces === 1 ? '1 compra' : x.veces + ' compras'}{x.ruc ? ' · RUC ' + x.ruc : ''} · última, {fechaCorta(x.ultima).replace(/ de \d{4}$/, '')}</span></span>
                    <span className="text-right leading-tight"><b className="whitespace-nowrap">{exacto(x.total)}</b>{x.debe > 0 && <span className="block text-sm font-bold text-warn">Le debes {exacto(x.debe)}</span>}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="rounded-2xl bg-surface-2 px-4 py-8 text-center text-ink-2">Aquí salen tus proveedores cuando pones quién te vendió, en «Datos para tus libros».</p>) : <Anotaciones lista={lista} vacio={ver === 'debo' ? 'No debes nada.' : 'Nada anotado en ' + nombreMes(mes) + '.'} detalle={(e) => (e.fijo ? 'Se anotó solo · ' : '') + (Contable.GASTOS[e.gasto] ? Contable.GASTOS[e.gasto] + ' · ' : '') + COMP[e.comprobante]}
              onSaldar={saldar} onEditar={(e) => { setF(paraEditar(e)); window.scrollTo({ top: 0, behavior: 'smooth' }); }} onQuitar={quitar} />}
            {ver === 'mes' && lista.length > 0 && <Boton variante="suave" chico ancho={false} className="min-h-11 justify-self-start" onClick={() => { bajarExcel('yanapa-compras-' + mes, [['fecha', 'Fecha'], ['comp', 'Comprobante'], ['detalle', 'Detalle'], ['gasto', 'Gasto'], ['monto', 'Total (S/)'], ['debe', 'Pendiente']], lista.slice().reverse().map((e) => ({ fecha: e.fecha, comp: e.resta ? 'Nota de crédito' : COMP[e.comprobante], detalle: e.nota, gasto: Contable.GASTOS[e.gasto] || '', monto: e.resta ? -e.monto : e.monto, debe: e.debe ? 'Por pagar' : '' }))); aviso('Archivo descargado'); }}><Download className="size-4" aria-hidden="true" />Descargar en Excel</Boton>}
          </Tarjeta>
        </div>
        <div className="grid min-w-0 grid-cols-1 gap-5">
          {perfil.fijos.length > 0 && (
            <Tarjeta titulo="Se anotan solos">
              <ul className="grid divide-y divide-line">{perfil.fijos.map((x) => <li key={x.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-2"><span className="grid min-w-0 leading-tight"><strong className="truncate">{x.nota}</strong><span className="truncate text-sm text-ink-2">{exacto(x.monto)} el {x.dia} de cada mes</span></span><Boton variante="suave" chico ancho={false} onClick={() => { if (window.confirm('¿Dejar de anotar «' + x.nota + '» cada mes? Lo ya anotado se queda.')) { perfil.actualizar((p) => ({ fijos: p.fijos.filter((y) => y.id !== x.id) })); aviso('Ya no se anota solo'); } }}>Dejar</Boton></li>)}</ul>
            </Tarjeta>
          )}
          <Comprobantes tipo="compra" nrus={nrus} onAgregar={(meses) => { if (!meses.includes(mes)) setMes(meses[meses.length - 1]); }} />
        </div>
      </Lista>
    </div>
  );
}
