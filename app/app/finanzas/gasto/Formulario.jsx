'use client';

/* Anotar un gasto: lo que sale del negocio y no es mercadería. */
import { useState, useTransition } from 'react';
import { registrar } from '../acciones';

const num = (x) => { const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const money = (n) => 'S/\u00a0' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

const CATEGORIAS = [
  ['alquiler', 'Alquiler del local'],
  ['servicios', 'Luz, agua, internet'],
  ['personal', 'Pagos a quien trabaja contigo'],
  ['transporte', 'Pasajes, flete, combustible'],
  ['mantenimiento', 'Arreglos y mantenimiento'],
  ['publicidad', 'Publicidad'],
  ['impuestos', 'Impuestos y trámites'],
  ['financieros', 'Intereses y comisiones'],
  ['otros', 'Otros']
];

export default function Formulario({ hoy }) {
  const [fecha, setFecha] = useState(hoy);
  const [categoria, setCategoria] = useState('servicios');
  const [descripcion, setDescripcion] = useState('');
  const [monto, setMonto] = useState('');
  const [comprobante, setComprobante] = useState('NINGUNO');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [proveedorNombre, setProveedorNombre] = useState('');
  const [fijo, setFijo] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    if (num(monto) <= 0) { setResultado({ ok: false, error: 'Escribe cuánto fue el gasto.' }); return; }
    empezar(async () => {
      const r = await registrar({ fecha, categoria, descripcion, monto: num(monto), comprobante, metodoPago, proveedorNombre, fijo });
      setResultado(r);
      if (r.ok) { setMonto(''); setDescripcion(''); setProveedorNombre(''); setFijo(false); }
    });
  }

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';

  return (
    <form onSubmit={enviar} className="space-y-5">
      {resultado && (
        <div role="status" className={`rounded-xl border p-4 text-sm ${resultado.ok ? 'border-ok/40 bg-ok-soft' : 'border-danger/40 bg-danger-soft'}`}>
          {resultado.ok ? <p className="font-medium">Gasto de {money(resultado.monto)} anotado.</p> : <p>{resultado.error}</p>}
        </div>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="cat" className="block text-xs text-ink-2">De qué fue</label>
          <select id="cat" value={categoria} onChange={(e) => setCategoria(e.target.value)} className={campo}>
            {CATEGORIAS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="monto" className="block text-xs text-ink-2">Cuánto</label>
          <input id="monto" value={monto} onChange={(e) => setMonto(e.target.value)} inputMode="decimal" placeholder="0.00" className={campo} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="desc" className="block text-xs text-ink-2">Detalle (opcional)</label>
          <input id="desc" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Por ejemplo: recibo de luz de noviembre" className={campo} maxLength={200} />
        </div>
        <div>
          <label htmlFor="fecha" className="block text-xs text-ink-2">Día</label>
          <input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} max={hoy} className={campo} />
        </div>
        <div>
          <label htmlFor="pago" className="block text-xs text-ink-2">Cómo pagaste</label>
          <select id="pago" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)} className={campo}>
            <option value="EFECTIVO">Efectivo</option>
            <option value="YAPE">Yape</option>
            <option value="PLIN">Plin</option>
            <option value="TRANSFERENCIA">Transferencia</option>
            <option value="TARJETA">Tarjeta</option>
            <option value="OTRO">Otro</option>
          </select>
        </div>
        <div>
          <label htmlFor="comp" className="block text-xs text-ink-2">Comprobante</label>
          <select id="comp" value={comprobante} onChange={(e) => setComprobante(e.target.value)} className={campo}>
            <option value="NINGUNO">Ninguno</option>
            <option value="BOLETA">Boleta</option>
            <option value="FACTURA">Factura</option>
          </select>
        </div>
        <div>
          <label htmlFor="prov" className="block text-xs text-ink-2">A quién le pagaste (opcional)</label>
          <input id="prov" value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} className={campo} maxLength={200} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={fijo} onChange={(e) => setFijo(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          Se repite todos los meses
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums">{money(num(monto))}</p>
        <button type="submit" disabled={enviando} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Anotar el gasto'}
        </button>
      </div>
    </form>
  );
}
