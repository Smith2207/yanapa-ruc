'use client';

/* Mover de plan. Antes de guardar dice qué se va a cerrar, y dice que no se borra nada.
 *
 * El motivo no es obligatorio pero se pide: dentro de un año, «por qué está esta empresa
 * en comando» tiene respuesta solo si alguien la escribió.
 */
import { useState, useTransition } from 'react';
import { cambiarPlan } from '../acciones';

export function MoverDePlan({ empresaId, actual, planes }) {
  const [plan, setPlan] = useState(actual ?? '');
  const [motivo, setMotivo] = useState('');
  const [aviso, setAviso] = useState(null);
  const [yendo, empezar] = useTransition();

  const cambia = plan && plan !== actual;

  const guardar = () => {
    setAviso(null);
    empezar(async () => {
      const r = await cambiarPlan({ empresaId, plan, motivo });
      if (!r.ok) { setAviso({ mal: true, texto: r.error }); return; }
      // El verbo concuerda con el número, no solo el sustantivo: «se cerraron 12 módulos»
      const cuantos = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
      const partes = [];
      if (r.abiertos.length) partes.push(`se ${r.abiertos.length === 1 ? 'abrió' : 'abrieron'} ${cuantos(r.abiertos.length, 'módulo', 'módulos')}`);
      if (r.cerrados.length) partes.push(`se ${r.cerrados.length === 1 ? 'cerró' : 'cerraron'} ${cuantos(r.cerrados.length, 'módulo', 'módulos')}, sin borrar nada`);
      setAviso({ mal: false, texto: `Movido a ${plan}${partes.length ? ': ' + partes.join(' y ') : ''}.` });
      setMotivo('');
    });
  };

  return (
    <section aria-labelledby="mover" className="rounded-xl border border-line bg-surface p-5">
      <h2 id="mover" className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Mover de plan</h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-2">
        Cambiar de plan no borra información. Bajar de plan cierra pantallas; el inventario y el
        historial siguen guardados y vuelven a verse al subir.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-[12rem_1fr]">
        <div>
          <label htmlFor="plan" className="block text-xs text-ink-2">Plan</label>
          <select
            id="plan"
            value={plan}
            onChange={(e) => setPlan(e.target.value)}
            className="mt-1 w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
          >
            <option value="">Sin elegir</option>
            {planes.map((p) => (
              <option key={p.id} value={p.id}>{p.nombre}{p.id === actual ? ' (el de ahora)' : ''}</option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="motivo" className="block text-xs text-ink-2">Por qué (queda anotado)</label>
          <input
            id="motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={300}
            placeholder="Lo pidió por correo el 20/12"
            className="mt-1 w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
          />
        </div>
      </div>

      <button
        type="button"
        onClick={guardar}
        disabled={!cambia || yendo}
        className="mt-4 rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-2 disabled:opacity-50"
      >
        {yendo ? 'Moviendo…' : cambia ? `Mover a ${plan}` : 'Elige otro plan'}
      </button>

      {aviso && (
        <p className={`mt-3 text-sm ${aviso.mal ? 'text-danger' : 'text-ok'}`} role="status">{aviso.texto}</p>
      )}
    </section>
  );
}
