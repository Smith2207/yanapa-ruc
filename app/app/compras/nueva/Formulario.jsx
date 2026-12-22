'use client';

/* Registrar una compra. Lo que cambie el stock o el costo se dice al terminar:
 * que el costo de un producto cambie solo, en silencio, hace desconfiar del sistema. */
import { useMemo, useState, useTransition } from 'react';
import { Plus, X } from 'lucide-react';
import { registrar } from '../acciones';

const vacia = () => ({ clave: Math.random().toString(36).slice(2), productoId: '', descripcion: '', cantidad: '1', costoUnitario: '' });
const num = (x) => { const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const money = (n) => 'S/\u00a0' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Formulario({ productos, hoy }) {
  const [lineas, setLineas] = useState([vacia()]);
  const [fecha, setFecha] = useState(hoy);
  const [numero, setNumero] = useState('');
  const [comprobante, setComprobante] = useState('NINGUNO');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [proveedorNombre, setProveedorNombre] = useState('');
  const [proveedorRuc, setProveedorRuc] = useState('');
  const [aCredito, setACredito] = useState(false);
  const [notas, setNotas] = useState('');
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();

  const total = useMemo(() => lineas.reduce((s, l) => s + num(l.cantidad) * num(l.costoUnitario), 0), [lineas]);
  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  function cambiar(clave, campo, valor) {
    setLineas((xs) => xs.map((l) => {
      if (l.clave !== clave) return l;
      const nueva = { ...l, [campo]: valor };
      // Se propone el último costo conocido; casi nunca es el mismo, por eso se puede corregir
      if (campo === 'productoId' && valor && !l.costoUnitario) {
        const p = porId.get(valor);
        if (p && p.costo > 0) nueva.costoUnitario = String(p.costo);
      }
      return nueva;
    }));
  }

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    const datos = {
      fecha, numero, comprobante, metodoPago, proveedorNombre, proveedorRuc, notas, aCredito,
      lineas: lineas
        .filter((l) => num(l.cantidad) > 0 && (l.productoId || l.descripcion.trim()))
        .map((l) => ({ productoId: l.productoId, descripcion: l.descripcion, cantidad: num(l.cantidad), costoUnitario: num(l.costoUnitario) }))
    };
    if (!datos.lineas.length) { setResultado({ ok: false, error: 'Añade al menos un producto, o escribe qué compraste.' }); return; }
    empezar(async () => {
      const r = await registrar(datos);
      setResultado(r);
      if (r.ok) { setLineas([vacia()]); setNumero(''); setNotas(''); setACredito(false); }
    });
  }

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';

  return (
    <form onSubmit={enviar} className="space-y-5">
      {resultado && (
        <div role="status" className={`rounded-xl border p-4 text-sm ${resultado.ok ? 'border-ok/40 bg-ok-soft' : 'border-danger/40 bg-danger-soft'}`}>
          {resultado.ok ? (
            <>
              <p className="font-medium">Compra registrada por {money(resultado.total)}.</p>
              <ul className="mt-2 space-y-1">
                {resultado.avisos.map((a, i) => (
                  <li key={i}>
                    {a.tipo === 'costo' && <>El costo de {a.producto} pasó de {money(a.antes)} a {money(a.ahora)}, por promedio con lo que ya tenías.</>}
                    {a.tipo === 'sinNumero' && <>Esta factura no tiene número. Sin él no entra en tu registro de compras.</>}
                    {a.tipo === 'bancarizacion' && (
                      <>
                        Pagaste en efectivo una factura de {money(resultado.total)}. Desde {money(a.desde)}, su IGV solo te baja el
                        impuesto si pagas por banco.{' '}
                        {a.fuente && <a href={a.fuente} target="_blank" rel="noreferrer" className="underline underline-offset-2">Lo que dice SUNAT</a>}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p>{resultado.error}</p>
          )}
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Qué compraste</legend>
        {lineas.map((l, i) => (
          <div key={l.clave} className="rounded-xl border border-line bg-surface p-3">
            <div className="flex items-end gap-2">
              <div className="min-w-0 flex-1">
                <label htmlFor={`p-${l.clave}`} className="block text-xs text-ink-2">Producto</label>
                <select id={`p-${l.clave}`} value={l.productoId} onChange={(e) => cambiar(l.clave, 'productoId', e.target.value)} className={campo}>
                  <option value="">Otro (lo escribo)</option>
                  {productos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                </select>
              </div>
              {lineas.length > 1 && (
                <button type="button" onClick={() => setLineas((xs) => xs.filter((x) => x.clave !== l.clave))}
                  className="shrink-0 rounded-lg border border-borde p-2 text-ink-2 hover:bg-surface-2" aria-label={`Quitar la línea ${i + 1}`}>
                  <X aria-hidden="true" className="size-4" strokeWidth={2} />
                </button>
              )}
            </div>

            {!l.productoId && (
              <div className="mt-2">
                <label htmlFor={`d-${l.clave}`} className="block text-xs text-ink-2">Qué fue</label>
                <input id={`d-${l.clave}`} value={l.descripcion} onChange={(e) => cambiar(l.clave, 'descripcion', e.target.value)} placeholder="Por ejemplo: bolsas, cajas" className={campo} maxLength={200} />
              </div>
            )}

            {/* Apiladas por debajo de 360 px: ahí «Cuánto te costó cada uno» parte en dos
                líneas y desalinea las dos cajas. Se prefiere apilar antes que recortar el
                rótulo, que es el que se entiende sin pensarlo. */}
            <div className="mt-2 grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
              <div>
                <label htmlFor={`c-${l.clave}`} className="block text-xs text-ink-2">Cantidad</label>
                <input id={`c-${l.clave}`} value={l.cantidad} onChange={(e) => cambiar(l.clave, 'cantidad', e.target.value)} inputMode="decimal" className={campo} />
              </div>
              <div>
                <label htmlFor={`u-${l.clave}`} className="block text-xs text-ink-2">Cuánto te costó cada uno</label>
                <input id={`u-${l.clave}`} value={l.costoUnitario} onChange={(e) => cambiar(l.clave, 'costoUnitario', e.target.value)} inputMode="decimal" placeholder="0.00" className={campo} />
              </div>
            </div>
            <p className="mt-2 text-xs text-ink-2">{money(num(l.cantidad) * num(l.costoUnitario))}</p>
          </div>
        ))}
        <button type="button" onClick={() => setLineas((xs) => [...xs, vacia()])} className="flex items-center gap-1.5 rounded-lg border border-borde px-3 py-2 text-sm hover:bg-surface-2">
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} /> Añadir otro
        </button>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium">A quién y cómo</legend>
        <div>
          <label htmlFor="prov" className="block text-xs text-ink-2">Proveedor</label>
          <input id="prov" value={proveedorNombre} onChange={(e) => setProveedorNombre(e.target.value)} placeholder="Nombre del negocio" className={campo} maxLength={200} />
        </div>
        <div>
          <label htmlFor="ruc" className="block text-xs text-ink-2">Su RUC (si te dio factura)</label>
          <input id="ruc" value={proveedorRuc} onChange={(e) => setProveedorRuc(e.target.value.replace(/\D/g, '').slice(0, 11))} inputMode="numeric" placeholder="11 dígitos" className={campo} />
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
          <label htmlFor="num" className="block text-xs text-ink-2">Serie y número {comprobante === 'FACTURA' ? '' : '(si lo tiene)'}</label>
          <input id="num" value={numero} onChange={(e) => setNumero(e.target.value)} placeholder="F001-1234" className={campo} maxLength={40} />
          {comprobante === 'FACTURA' && <p className="mt-1 text-xs text-ink-2">Sin número, la factura no entra en tu registro de compras.</p>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notas" className="block text-xs text-ink-2">Nota (opcional)</label>
          <input id="notas" value={notas} onChange={(e) => setNotas(e.target.value)} className={campo} maxLength={200} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-2">
          <input type="checkbox" checked={aCredito} onChange={(e) => setACredito(e.target.checked)} className="size-4 accent-[var(--brand)]" />
          Todavía no la he pagado
        </label>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="font-[family-name:var(--font-manrope)] text-lg font-semibold whitespace-nowrap tabular-nums">Total {money(total)}</p>
        <button type="submit" disabled={enviando} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Registrar la compra'}
        </button>
      </div>
    </form>
  );
}
