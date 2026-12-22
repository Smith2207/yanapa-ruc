'use client';
/* Anotar una venta o una compra que ya tiene su comprobante, o que no lo tiene. Va al mes de su fecha.
 * De aquí aprende en qué se gasta cada cosa (lib/aprende.js). */
import { useRef, useState } from 'react';
import { BrainCircuit } from 'lucide-react';
import { claveMes, fechaCorta, nombreMes, numero } from '@/lib/util';
import Contable from '@/lib/contable';
import { motor } from '@/lib/datos';
import Aprende from '@/lib/aprende';
import Ventas from '@/lib/ventas';
import { useNegocio } from '@/lib/negocio';
import { Boton, Campo, Selector, cx, useApp } from './ui';
import { CAMPO, COMP, dosCifras, exacto, primerDia } from './Cuaderno';

const GASTOS = Object.entries(Contable.GASTOS);
const BANCA = motor.constantes.bancarizacion; // desde aquí, pagar en efectivo quita el crédito fiscal
export const nueva = (tipo, fecha) => ({ id: null, tipo, monto: '', comprobante: tipo === 'venta' ? 'boleta' : 'factura', gasto: 'mercaderia', nota: '', fecha, debe: false, producto: '', cant: '', ruc: '', num: '', prov: '' });

// Lo que ya aprendió de las anotaciones llena el tipo de gasto y el comprobante de siempre
export function completar(cuentas, v, fijo = {}) {
  const x = { ...v };
  let porque = '';
  if (v.tipo === 'compra' && !fijo.gasto) {
    const g = Aprende.clasificar(cuentas, v.nota);
    if (g && g.seguro) { x.gasto = g.gasto; porque = g.propia ? 'Lo aprendí de tus anotaciones: «' + g.palabra + '».' : 'Lo reconocí por «' + g.palabra + '».'; } else { x.gasto = v.nota.trim().length > 2 ? '' : 'mercaderia'; porque = x.gasto ? '' : 'Elige en qué fue y la próxima vez lo reconozco.'; }
  }
  if (!fijo.comprobante) x.comprobante = Aprende.costumbre(cuentas, v.tipo, v.nota) || v.comprobante;
  return { x, porque };
}

// Guarda o corrige una anotación, y mueve los productos si la compra los trajo. Devuelve los cambios del negocio
export function guardarEn(p, e, reg) {
  const destino = claveMes(e.fecha), c = { ...p.cuentas };
  const antes = Object.keys(c).find((k) => c[k].some((y) => y.id === e.id)), vieja = antes && c[antes].find((y) => y.id === e.id);
  if (antes && antes !== destino) { const l = c[antes].filter((y) => y.id !== e.id); if (l.length) c[antes] = l; else delete c[antes]; }
  c[destino] = antes === destino ? c[destino].map((y) => (y.id === e.id ? e : y)) : (c[destino] || []).concat(e);
  let productos = p.productos;
  if (vieja?.producto) productos = Ventas.mover(productos, [vieja], -1);
  if (e.producto) productos = Ventas.mover(productos, [e], 1);
  // Lo que acaba de comprar cambia lo que le cuesta: se mezcla con lo que ya tenía (costo promedio)
  if (e.producto && e.cant > 0 && !vieja) {
    const unidad = (e.comprobante === 'factura' && reg !== 'NRUS' ? e.monto / (1 + motor.constantes.igv / 100) : e.monto) / e.cant;
    productos = productos.map((q) => {
      if (q.id !== e.producto) return q;
      const nuevo = Ventas.costoPromedio({ ...q, stock: q.stock == null ? null : q.stock - e.cant }, e.cant, unidad);
      return nuevo == null ? q : { ...q, costo: nuevo };
    });
  }
  return { cuentas: c, productos };
}

export function Anotar({ inicial, alGuardar, alCancelar }) {
  const { perfil, aviso } = useApp();
  const { negocio, hoy } = useNegocio();
  const nrus = negocio.reg === 'NRUS';
  const [f, setF] = useState(inicial);
  const [error, setError] = useState('');
  const [porque, setPorque] = useState(inicial.porque || ''); // por qué se llenó solo el tipo de gasto
  const aMano = useRef(!!inicial.id || !!inicial.porque); // ya está elegido: no se le cambia
  const venta = f.tipo === 'venta';
  const poner = (c) => { setF((v) => ({ ...v, ...c })); setError(''); };
  const escribirNota = (nota) => {
    if (aMano.current) { poner({ nota }); return; }
    const r = completar(perfil.cuentas, { ...f, nota });
    setF(r.x); setPorque(r.porque); setError('');
  };
  const contados = perfil.productos.filter((q) => q.stock != null);

  const guardar = (ev) => {
    ev.preventDefault();
    const m = numero(f.monto), cant = f.producto ? numero(f.cant) : null, primero = primerDia(hoy), banca = m >= BANCA && f.comprobante === 'factura';
    if (m === null || m <= 0) { setError('Escribe el monto, por ejemplo 350.'); return; }
    if (!f.fecha || f.fecha > hoy || f.fecha < primero) { setError('Elige una fecha entre ' + fechaCorta(primero) + ' y hoy.'); return; }
    if (f.producto && !(cant > 0)) { setError('Escribe cuántos compraste.'); return; }
    const raro = Aprende.raro(perfil.cuentas, f.tipo, m, f.id);
    if (raro && !window.confirm(exacto(m) + ' es mucho más que ' + (venta ? 'tus ventas' : 'tus compras') + ' de siempre (cerca de ' + exacto(raro.usual) + '). ¿Está bien?')) return;
    const destino = claveMes(f.fecha), l = perfil.cuentas[destino] || [];
    if (l.length >= 500 && !l.some((y) => y.id === f.id)) { setError('Llegaste al máximo de 500 anotaciones este mes.'); return; }
    const e = {
      id: f.id || Date.now() + Math.random(), tipo: f.tipo, comprobante: f.comprobante, monto: dosCifras(m), nota: f.nota.trim().slice(0, 40), fecha: f.fecha,
      ...(f.resta ? { resta: true } : {}), ...(f.debe ? { debe: true } : {}), ...(!venta && f.efectivo && banca ? { efectivo: true } : {}), ...(!venta && /^\d{11}$/.test(f.ruc.trim()) ? { ruc: f.ruc.trim() } : {}), ...(!venta && f.num.trim() ? { num: f.num.trim() } : {}), ...(!venta && f.prov.trim() ? { prov: f.prov.trim().slice(0, 40) } : {}), ...(venta || !f.gasto ? {} : { gasto: f.gasto }), ...(!venta && f.producto ? { producto: Number(f.producto), cant } : {})
    };
    const fijo = !venta && !f.id && f.repite ? { id: Math.floor(Date.now() / 1000) * 1000, nota: e.nota || Contable.GASTOS[e.gasto] || 'Gasto fijo', monto: e.monto, comprobante: e.comprobante, dia: Number(e.fecha.slice(8)), desde: destino, ...(e.gasto ? { gasto: e.gasto } : {}) } : null;
    perfil.actualizar((p) => ({ ...guardarEn(p, fijo ? { ...e, fijo: fijo.id } : e, negocio.reg), ...(fijo ? { fijos: (p.fijos || []).concat(fijo) } : {}) }));
    if (e.producto && cant > 0 && !f.id) {
      const q = perfil.productos.find((x) => x.id === e.producto);
      const unidad = (e.comprobante === 'factura' && !nrus ? e.monto / (1 + motor.constantes.igv / 100) : e.monto) / cant;
      if (q && q.costo != null && Math.abs(q.costo - unidad) > 0.01) aviso('Ahora «' + q.nombre + '» te cuesta ' + exacto(Ventas.costoPromedio({ ...q }, cant, unidad)));
    }
    if (fijo) { aviso('Listo: lo anoto solo el ' + fijo.dia + ' de cada mes'); alGuardar(destino); return; }
    aviso((f.id ? 'Guardado: ' : venta ? 'Venta de ' : 'Compra de ') + exacto(e.monto) + (destino === claveMes(hoy) ? '' : ' en ' + nombreMes(destino)));
    alGuardar(destino);
  };

  const comprobantes = venta ? (nrus ? ['boleta', 'ticket'] : ['boleta', 'factura', 'ticket']) : ['factura', 'boleta', 'ninguno'];
  return (
    <form onSubmit={guardar} noValidate className="grid gap-4">
      <Campo id="an-monto" etiqueta={nrus ? 'Monto' : 'Monto, con IGV'} prefijo="S/" inputMode="decimal" placeholder="0" value={f.monto} onChange={(e) => poner({ monto: e.target.value })} />
      <label className="grid gap-1.5 font-bold">{venta ? 'Cliente o detalle' : '¿Qué compraste?'}<input value={f.nota} maxLength={40} placeholder={venta ? 'Si quieres' : 'Lana, pasaje, alquiler…'} autoComplete="off" onChange={(e) => escribirNota(e.target.value)} className={CAMPO} /></label>
      {!venta && (
        <div className="grid gap-1">
          <Selector id="an-gasto" etiqueta="¿En qué?" value={f.gasto} onChange={(v) => { aMano.current = true; setPorque(''); poner({ gasto: v }); }} opciones={(f.gasto ? [] : [['', 'Elige']]).concat(GASTOS)} />
          {porque && <p className="flex items-start gap-1.5 text-sm text-ink-2" aria-live="polite"><BrainCircuit className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />{porque}</p>}
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,6fr)] gap-2 sm:gap-3">
        <Selector id="an-comp" etiqueta="Comprobante" value={f.comprobante} onChange={(v) => { aMano.current = true; poner({ comprobante: v }); }} opciones={comprobantes.concat(comprobantes.includes(f.comprobante) ? [] : f.comprobante).map((k) => [k, !venta && k === 'boleta' ? 'Boleta o ticket' : k === 'ninguno' ? 'Ninguno' : COMP[k]])} />
        <label className="grid min-w-0 gap-1.5 font-bold">Fecha<input type="date" value={f.fecha} max={hoy} onChange={(e) => poner({ fecha: e.target.value })} className={cx(CAMPO, 'max-sm:px-2 max-sm:tracking-tight')} /></label>
      </div>
      {!venta && f.gasto === 'mercaderia' && contados.length > 0 && (
        <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2 sm:gap-3">
          <Selector id="an-prod" etiqueta="Sumar a mis productos" value={String(f.producto || '')} onChange={(v) => poner({ producto: v })} opciones={[['', 'No']].concat(contados.map((q) => [String(q.id), q.nombre]))} />
          {f.producto && <Campo id="an-cant" etiqueta="Cuántos" inputMode="decimal" placeholder="0" value={f.cant} onChange={(e) => poner({ cant: e.target.value })} />}
        </div>
      )}
      {!venta && f.comprobante === 'factura' && numero(f.monto) >= BANCA && (
        <div className="grid gap-1 rounded-2xl bg-warn-soft p-4">
          <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={!!f.efectivo} onChange={(e) => poner({ efectivo: e.target.checked })} className="size-6 accent-[var(--brand)]" />La pagué en efectivo</label>
          <p className="text-sm text-warn">Desde S/ 2 000, paga por banco, transferencia o tarjeta. En efectivo, su IGV no baja tu impuesto.</p>
        </div>
      )}
      {!venta && f.comprobante !== 'ninguno' && (
        <details className="grid gap-3">
          <summary className="min-h-11 cursor-pointer content-center font-bold text-brand">Datos para tus libros (si los tienes)</summary>
          <div className="grid gap-3 pt-1 sm:grid-cols-2">
            <Campo id="an-prov" etiqueta="Quién te vendió" placeholder="Distribuidora Puno" maxLength={40} list="an-provs" value={f.prov} onChange={(e) => poner({ prov: e.target.value })} className="sm:col-span-2" />
            <datalist id="an-provs">{Contable.proveedores(perfil.cuentas).map((x) => <option key={x.nombre} value={x.nombre} />)}</datalist>
            <Campo id="an-num" etiqueta="Número" placeholder="F001-123" maxLength={20} value={f.num} onChange={(e) => poner({ num: e.target.value })} />
            <Campo id="an-ruc" etiqueta="RUC de quien te vendió" inputMode="numeric" maxLength={11} placeholder="20000000001" value={f.ruc} onChange={(e) => poner({ ruc: e.target.value.replace(/\D/g, '') })} />
          </div>
        </details>
      )}
      {!venta && !f.id && <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={!!f.repite} onChange={(e) => poner({ repite: e.target.checked })} className="size-6 accent-[var(--brand)]" />Se repite cada mes: anótalo solo</label>}
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={f.debe} onChange={(e) => poner({ debe: e.target.checked })} className="size-6 accent-[var(--brand)]" />{venta ? 'Todavía me lo deben' : 'Todavía lo debo'}</label>
      {error && <p className="font-bold text-danger" role="alert">{error}</p>}
      <div className={cx('grid gap-2', alCancelar && 'grid-cols-2')}>
        {alCancelar && <Boton variante="suave" onClick={alCancelar}>Cancelar</Boton>}
        <Boton type="submit">{f.id ? 'Guardar' : venta ? 'Anotar venta' : 'Anotar compra'}</Boton>
      </div>
    </form>
  );
}
// Para corregir: los números vuelven a ser texto
export const paraEditar = (e) => ({ ...nueva(e.tipo, e.fecha), ...e, gasto: e.gasto || '', debe: !!e.debe, monto: String(e.monto).replace('.', ','), fecha: e.fecha || e.mes + '-01', producto: e.producto || '', cant: e.cant ? String(e.cant).replace('.', ',') : '' });
