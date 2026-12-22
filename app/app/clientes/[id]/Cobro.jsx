'use client';

/* Cobrar una deuda. El botón «Todo» rellena el saldo exacto: es lo que pasa casi
 * siempre, y evita que alguien teclee de más y se lleve un error. */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { cobrar } from '../acciones';

const num = (x) => { const n = Number(String(x).replace(',', '.')); return Number.isFinite(n) ? n : 0; };
const money = (n) => 'S/\u00a0' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default function Cobro({ deudaId, saldo, hoy }) {
  const [monto, setMonto] = useState('');
  const [metodo, setMetodo] = useState('EFECTIVO');
  const [fecha, setFecha] = useState(hoy);
  const [abierto, setAbierto] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();
  const router = useRouter();

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';
  const pide = num(monto);

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    if (pide <= 0) { setResultado({ ok: false, error: 'Escribe cuánto te pagó.' }); return; }
    if (pide > saldo) { setResultado({ ok: false, error: `No puedes cobrar más de ${money(saldo)}, que es lo que queda.` }); return; }
    empezar(async () => {
      const r = await cobrar({ deudaId, monto: pide, fecha, metodo, notas: '' });
      setResultado(r);
      if (r.ok) { setMonto(''); router.refresh(); }
    });
  }

  if (!abierto) {
    return (
      <button
        type="button" onClick={() => setAbierto(true)}
        className="rounded-lg border border-borde px-3 py-1.5 text-sm font-medium hover:bg-surface-2"
      >
        Registrar un pago
      </button>
    );
  }

  return (
    <form onSubmit={enviar} className="mt-3 space-y-3 rounded-lg border border-line bg-surface-2 p-3">
      {resultado && (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${resultado.ok ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger'}`}
        >
          {resultado.ok
            ? (resultado.saldada ? 'Pagado del todo. Esta deuda queda saldada.' : `Registrado. Todavía queda ${money(resultado.saldo)}.`)
            : resultado.error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2">
        <div>
          <label htmlFor={`m-${deudaId}`} className="block text-xs text-ink-2">Cuánto te pagó</label>
          <div className="flex gap-2">
            <input
              id={`m-${deudaId}`} className={campo} inputMode="decimal" placeholder="0.00"
              value={monto} onChange={(e) => setMonto(e.target.value)}
            />
            <button
              type="button" onClick={() => setMonto(String(saldo))}
              className="shrink-0 rounded-lg border border-borde px-2 text-xs font-medium hover:bg-surface"
            >
              Todo
            </button>
          </div>
        </div>
        <div>
          <label htmlFor={`p-${deudaId}`} className="block text-xs text-ink-2">Cómo te pagó</label>
          <select id={`p-${deudaId}`} className={campo} value={metodo} onChange={(e) => setMetodo(e.target.value)}>
            <option value="EFECTIVO">Efectivo</option>
            <option value="YAPE">Yape</option>
            <option value="PLIN">Plin</option>
            <option value="TRANSFERENCIA">Transferencia</option>
            <option value="TARJETA">Tarjeta</option>
            <option value="OTRO">Otro</option>
          </select>
        </div>
      </div>

      <div>
        <label htmlFor={`f-${deudaId}`} className="block text-xs text-ink-2">Día</label>
        <input id={`f-${deudaId}`} className={campo} type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} />
      </div>

      <div className="flex gap-2">
        <button
          type="submit" disabled={enviando}
          className="rounded-lg bg-brand px-3 py-1.5 text-sm font-medium text-brand-ink disabled:opacity-60"
        >
          {enviando ? 'Guardando…' : 'Registrar el pago'}
        </button>
        <button
          type="button" onClick={() => { setAbierto(false); setResultado(null); }}
          className="rounded-lg border border-borde px-3 py-1.5 text-sm hover:bg-surface"
        >
          Cerrar
        </button>
      </div>
    </form>
  );
}
