'use client';

/* Los datos del negocio. El régimen y el RUC son los que hacen funcionar la pantalla
 * de impuestos, así que se explican en una línea en vez de dejarlos como un campo más. */
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { guardar } from './acciones';

const REGIMENES = [
  ['', 'Todavía no lo sé'],
  ['NRUS', 'Nuevo RUS — pago una cuota fija al mes'],
  ['RER', 'Régimen Especial (RER)'],
  ['RMT', 'Régimen MYPE Tributario (RMT)'],
  ['RG', 'Régimen General']
];

export default function Formulario({ empresa }) {
  const [v, setV] = useState(empresa);
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();
  const router = useRouter();

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';
  const pon = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setResultado(null); };

  function enviar(e) {
    e.preventDefault();
    setResultado(null);
    empezar(async () => {
      const r = await guardar(v);
      setResultado(r);
      if (r.ok) router.refresh();
    });
  }

  return (
    <form onSubmit={enviar} className="space-y-4">
      {resultado && (
        <div
          role="status"
          className={`rounded-xl px-4 py-3 text-sm leading-relaxed ${resultado.ok ? 'bg-ok-soft text-ok' : 'bg-danger-soft text-danger'}`}
        >
          {resultado.ok ? (
            <>
              <p>Datos guardados.</p>
              {resultado.avisos.map((a, i) => <p key={i} className="mt-1 text-ink-2">{a}</p>)}
            </>
          ) : resultado.error}
        </div>
      )}

      <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <legend className="px-1 text-sm font-medium">Cómo se llama</legend>
        <div>
          <label htmlFor="c-nom" className="block text-xs text-ink-2">Nombre o razón social</label>
          <input id="c-nom" className={campo} value={v.nombre} onChange={pon('nombre')} />
        </div>
        <div>
          <label htmlFor="c-com" className="block text-xs text-ink-2">Nombre comercial (opcional)</label>
          <input id="c-com" className={campo} placeholder="Con el que te conoce la gente" value={v.nombreComercial} onChange={pon('nombreComercial')} />
        </div>
        <div>
          <label htmlFor="c-rub" className="block text-xs text-ink-2">A qué te dedicas (opcional)</label>
          <input id="c-rub" className={campo} placeholder="Por ejemplo: bodega, restaurante, ferretería" value={v.rubro} onChange={pon('rubro')} />
        </div>
      </fieldset>

      <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <legend className="px-1 text-sm font-medium">Ante SUNAT</legend>
        <p className="text-xs leading-relaxed text-ink-2">
          Estos dos son los que hacen funcionar la pantalla de impuestos: el régimen dice qué te toca pagar y
          el último número del RUC, cuándo.
        </p>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <div>
            <label htmlFor="c-tipo" className="block text-xs text-ink-2">Qué documento tienes</label>
            <select id="c-tipo" className={campo} value={v.tipoDocumento} onChange={pon('tipoDocumento')}>
              <option value="RUC">RUC</option>
              <option value="DNI">Solo DNI</option>
              <option value="SIN_DOCUMENTO">Ninguno todavía</option>
            </select>
          </div>
          <div>
            <label htmlFor="c-doc" className="block text-xs text-ink-2">
              {v.tipoDocumento === 'DNI' ? 'Tu DNI' : 'Tu RUC'}
            </label>
            <input
              id="c-doc" className={campo} inputMode="numeric"
              placeholder={v.tipoDocumento === 'DNI' ? '8 números' : '11 números'}
              disabled={v.tipoDocumento === 'SIN_DOCUMENTO'}
              value={v.documento} onChange={pon('documento')}
            />
          </div>
        </div>
        <div>
          <label htmlFor="c-reg" className="block text-xs text-ink-2">Tu régimen tributario</label>
          <select id="c-reg" className={campo} value={v.regimen} onChange={pon('regimen')}>
            {REGIMENES.map(([k, t]) => <option key={k} value={k}>{t}</option>)}
          </select>
          <p className="mt-1 text-xs text-ink-2">
            Si no lo sabes, déjalo así: es mejor no calcular que calcular con el régimen equivocado.
          </p>
        </div>
        <label className="flex items-start gap-2 text-sm">
          <input
            type="checkbox" className="mt-0.5 size-4 accent-[var(--brand)]"
            checked={v.igvReducido} onChange={(e) => { setV({ ...v, igvReducido: e.target.checked }); setResultado(null); }}
          />
          <span>
            Soy restaurante, hotel o alojamiento turístico, y micro o pequeña empresa
            <span className="block text-xs text-ink-2">
              Solo si el 70&nbsp;% o más de lo que ganas viene de ahí. Te corresponde una tasa de IGV especial.
            </span>
          </span>
        </label>
      </fieldset>

      <fieldset className="space-y-3 rounded-xl border border-line bg-surface p-4">
        <legend className="px-1 text-sm font-medium">Dónde encontrarte</legend>
        <div>
          <label htmlFor="c-dir" className="block text-xs text-ink-2">Dirección (opcional)</label>
          <input id="c-dir" className={campo} value={v.direccion} onChange={pon('direccion')} />
        </div>
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2">
          <div>
            <label htmlFor="c-tel" className="block text-xs text-ink-2">Teléfono (opcional)</label>
            <input id="c-tel" className={campo} inputMode="tel" value={v.telefono} onChange={pon('telefono')} />
          </div>
          <div>
            <label htmlFor="c-cor" className="block text-xs text-ink-2">Correo (opcional)</label>
            <input id="c-cor" className={campo} inputMode="email" value={v.correo} onChange={pon('correo')} />
          </div>
        </div>
      </fieldset>

      <button type="submit" disabled={enviando} className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink disabled:opacity-60">
        {enviando ? 'Guardando…' : 'Guardar los datos'}
      </button>
    </form>
  );
}
