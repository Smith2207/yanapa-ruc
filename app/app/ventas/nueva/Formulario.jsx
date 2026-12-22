'use client';

/* Registrar una venta. Lo que se ve aquí es lo que se guarda: ningún botón adorna.
 *
 * El formulario comprueba lo evidente para no hacer perder el viaje, pero quien manda
 * es el servidor: vuelve a validarlo todo con Zod y a exigir rol y plan. Lo de aquí
 * es cortesía, no seguridad.
 */
import { useMemo, useState, useTransition } from 'react';
import { Plus, X } from 'lucide-react';
import { registrar } from '../acciones';

const vacia = () => ({ clave: Math.random().toString(36).slice(2), productoId: '', descripcion: '', cantidad: '1', precioUnitario: '' });

const num = (x) => { const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const money = (n) => 'S/\u00a0' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Formulario({ productos, hoy }) {
  const [lineas, setLineas] = useState([vacia()]);
  const [fecha, setFecha] = useState(hoy);
  const [comprobante, setComprobante] = useState('NINGUNO');
  const [metodoPago, setMetodoPago] = useState('EFECTIVO');
  const [cliente, setCliente] = useState('');
  const [notas, setNotas] = useState('');
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();

  const total = useMemo(() => lineas.reduce((s, l) => s + num(l.cantidad) * num(l.precioUnitario), 0), [lineas]);
  const porId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos]);

  function cambiar(clave, campo, valor) {
    setLineas((xs) => xs.map((l) => {
      if (l.clave !== clave) return l;
      const nueva = { ...l, [campo]: valor };
      // Al elegir un producto se trae su precio, pero se puede corregir: hay rebajas
      if (campo === 'productoId' && valor && !l.precioUnitario) {
        const p = porId.get(valor);
        if (p) nueva.precioUnitario = String(p.precio);
      }
      return nueva;
    }));
  }

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    const datos = {
      fecha, comprobante, metodoPago, cliente, notas,
      lineas: lineas
        .filter((l) => num(l.cantidad) > 0 && (l.productoId || l.descripcion.trim()))
        .map((l) => ({ productoId: l.productoId, descripcion: l.descripcion, cantidad: num(l.cantidad), precioUnitario: num(l.precioUnitario) }))
    };
    if (!datos.lineas.length) { setResultado({ ok: false, error: 'Añade al menos un producto, o escribe qué vendiste.' }); return; }

    empezar(async () => {
      const r = await registrar(datos);
      setResultado(r);
      // Solo se limpia si de verdad se guardó: si falló, lo escrito sigue ahí
      if (r.ok) { setLineas([vacia()]); setCliente(''); setNotas(''); setMetodoPago('EFECTIVO'); setComprobante('NINGUNO'); }
    });
  }

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';

  return (
    <form onSubmit={enviar} className="space-y-5">
      {resultado && (
        <div
          role="status"
          className={`rounded-xl border p-4 text-sm ${resultado.ok ? 'border-ok/40 bg-ok-soft' : 'border-danger/40 bg-danger-soft'}`}
        >
          {resultado.ok ? (
            <>
              <p className="font-medium">Venta A-{resultado.numero} registrada por {money(resultado.total)}.</p>
              {resultado.avisos.length > 0 && (
                <>
                  {/* No se oculta: un stock negativo quiere decir que el conteo está mal */}
                  <p className="mt-2">Ojo con el stock, quedó en negativo. Suele ser que falta anotar una compra:</p>
                  <ul className="mt-1 list-inside list-disc">
                    {resultado.avisos.map((a) => <li key={a.producto}>{a.producto}: {a.queda}</li>)}
                  </ul>
                </>
              )}
            </>
          ) : (
            <p>{resultado.error}</p>
          )}
        </div>
      )}

      <fieldset className="space-y-3">
        <legend className="text-sm font-medium">Qué vendiste</legend>
        {lineas.map((l, i) => {
          const p = l.productoId ? porId.get(l.productoId) : null;
          return (
            <div key={l.clave} className="rounded-xl border border-line bg-surface p-3">
              <div className="flex items-end gap-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor={`p-${l.clave}`} className="block text-xs text-ink-2">Producto</label>
                  <select id={`p-${l.clave}`} value={l.productoId} onChange={(e) => cambiar(l.clave, 'productoId', e.target.value)} className={campo}>
                    <option value="">Otro (lo escribo)</option>
                    {productos.map((x) => (
                      <option key={x.id} value={x.id}>{x.nombre}{x.stock <= 0 ? ' · sin stock' : ''}</option>
                    ))}
                  </select>
                </div>
                {lineas.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setLineas((xs) => xs.filter((x) => x.clave !== l.clave))}
                    className="shrink-0 rounded-lg border border-borde p-2 text-ink-2 hover:bg-surface-2"
                    aria-label={`Quitar la línea ${i + 1}`}
                  >
                    <X aria-hidden="true" className="size-4" strokeWidth={2} />
                  </button>
                )}
              </div>

              {!l.productoId && (
                <div className="mt-2">
                  <label htmlFor={`d-${l.clave}`} className="block text-xs text-ink-2">Qué fue</label>
                  <input id={`d-${l.clave}`} value={l.descripcion} onChange={(e) => cambiar(l.clave, 'descripcion', e.target.value)} placeholder="Por ejemplo: arreglo de una silla" className={campo} maxLength={200} />
                </div>
              )}

              <div className="mt-2 grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor={`c-${l.clave}`} className="block text-xs text-ink-2">Cantidad</label>
                  <input id={`c-${l.clave}`} value={l.cantidad} onChange={(e) => cambiar(l.clave, 'cantidad', e.target.value)} inputMode="decimal" className={campo} />
                </div>
                <div>
                  <label htmlFor={`u-${l.clave}`} className="block text-xs text-ink-2">Precio por unidad</label>
                  <input id={`u-${l.clave}`} value={l.precioUnitario} onChange={(e) => cambiar(l.clave, 'precioUnitario', e.target.value)} inputMode="decimal" placeholder="0.00" className={campo} />
                </div>
              </div>

              <p className="mt-2 text-xs text-ink-2">
                {money(num(l.cantidad) * num(l.precioUnitario))}
                {p && p.stock <= num(l.cantidad) && <span className="text-warn"> · te quedan {p.stock}</span>}
              </p>
            </div>
          );
        })}

        <button type="button" onClick={() => setLineas((xs) => [...xs, vacia()])} className="flex items-center gap-1.5 rounded-lg border border-borde px-3 py-2 text-sm hover:bg-surface-2">
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} /> Añadir otro
        </button>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-1 text-sm font-medium">Cómo fue la venta</legend>
        <div>
          <label htmlFor="fecha" className="block text-xs text-ink-2">Día</label>
          <input id="fecha" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} max={hoy} className={campo} />
        </div>
        <div>
          <label htmlFor="pago" className="block text-xs text-ink-2">Cómo te pagaron</label>
          <select id="pago" value={metodoPago} onChange={(e) => setMetodoPago(e.target.value)} className={campo}>
            <option value="EFECTIVO">Efectivo</option>
            <option value="YAPE">Yape</option>
            <option value="PLIN">Plin</option>
            <option value="TRANSFERENCIA">Transferencia</option>
            <option value="TARJETA">Tarjeta</option>
            <option value="FIADO">Fiado, todavía no me pagan</option>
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
          <label htmlFor="cli" className="block text-xs text-ink-2">
            A quién le vendiste {metodoPago === 'FIADO' ? '' : '(si quieres anotarlo)'}
          </label>
          <input id="cli" value={cliente} onChange={(e) => setCliente(e.target.value)} placeholder="Nombre" className={campo} maxLength={200} />
          {metodoPago === 'FIADO' && <p className="mt-1 text-xs text-ink-2">Así sabes a quién cobrarle después.</p>}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="notas" className="block text-xs text-ink-2">Nota (opcional)</label>
          <input id="notas" value={notas} onChange={(e) => setNotas(e.target.value)} className={campo} maxLength={200} />
        </div>
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
        <p className="font-[family-name:var(--font-manrope)] text-lg font-semibold tabular-nums">Total {money(total)}</p>
        <button type="submit" disabled={enviando} className="rounded-lg bg-brand px-5 py-2.5 text-sm font-medium text-brand-ink disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Registrar la venta'}
        </button>
      </div>
    </form>
  );
}
