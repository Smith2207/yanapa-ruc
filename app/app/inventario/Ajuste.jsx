'use client';

/* Corregir el stock contando. Se pide lo que hay, no la diferencia: quien hace
 * inventario cuenta sacos, no resta. La resta la hace el servidor. */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { ajustar } from './acciones';
import { unidades } from '@/lib/etiquetas';

/* El campo vacío es «todavía no he contado», no «he contado cero»: Number('') es 0 y
 * eso hacía que la pantalla dijera «faltan 24» antes de que nadie escribiera nada. */
const num = (x) => {
  const t = String(x ?? '').trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
};
const cant = (n) => n.toLocaleString('es-PE', { maximumFractionDigits: 3 });

export default function Ajuste({ productos }) {
  const [productoId, setProductoId] = useState(String(productos[0]?.id ?? ''));
  const [contado, setContado] = useState('');
  const [motivo, setMotivo] = useState('');
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();
  const router = useRouter();

  const elegido = productos.find((p) => String(p.id) === productoId);
  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';
  const pedido = num(contado);
  const falta = elegido && pedido !== null ? Math.round((pedido - elegido.stock) * 1000) / 1000 : null;

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    if (pedido === null || pedido < 0) { setResultado({ ok: false, error: 'Escribe cuántas unidades contaste.' }); return; }
    empezar(async () => {
      const r = await ajustar({ productoId, contado: pedido, motivo });
      setResultado(r);
      if (r.ok) { setContado(''); setMotivo(''); router.refresh(); }
    });
  }

  if (!productos.length) return null;

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-xl border border-line bg-surface p-4">
      <div>
        <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Corregir por conteo</h2>
        <p className="mt-0.5 text-sm text-ink-2">
          Cuenta lo que tienes en el estante y escríbelo. La diferencia queda anotada en el kárdex; nada se borra.
        </p>
      </div>

      {resultado && (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${resultado.ok ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger'}`}
        >
          {resultado.ok
            ? `Corregido: de ${cant(resultado.antes)} a ${cant(resultado.ahora)}. ${
                resultado.diferencia > 0 ? `Aparecieron ${cant(resultado.diferencia)}.` : `Faltaban ${cant(Math.abs(resultado.diferencia))}.`
              }`
            : resultado.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="aj-prod" className="block text-xs text-ink-2">Producto</label>
          <select id="aj-prod" className={campo} value={productoId} onChange={(e) => { setProductoId(e.target.value); setResultado(null); }}>
            {productos.map((p) => (
              <option key={String(p.id)} value={String(p.id)}>{p.nombre}</option>
            ))}
          </select>
          {elegido && (
            <p className="mt-1 text-xs text-ink-2">
              Figuran <strong className="font-medium text-ink">{cant(elegido.stock)}</strong> {unidades(elegido.stock, elegido.unidad)}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="aj-cont" className="block text-xs text-ink-2">Cuántas contaste</label>
          <input id="aj-cont" className={campo} inputMode="decimal" placeholder="0" value={contado} onChange={(e) => setContado(e.target.value)} />
          {falta !== null && falta !== 0 && (
            <p className="mt-1 text-xs text-ink-2">
              {falta > 0 ? `Hay ${cant(falta)} más de lo anotado.` : `Faltan ${cant(Math.abs(falta))}.`}
            </p>
          )}
        </div>
      </div>

      <div>
        <label htmlFor="aj-mot" className="block text-xs text-ink-2">Por qué (opcional)</label>
        <input
          id="aj-mot" className={campo} placeholder="Por ejemplo: se malogró, se rompió, error al anotar"
          value={motivo} onChange={(e) => setMotivo(e.target.value)}
        />
      </div>

      <button type="submit" disabled={enviando} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink disabled:opacity-60">
        {enviando ? 'Guardando…' : 'Guardar la corrección'}
      </button>
    </form>
  );
}
