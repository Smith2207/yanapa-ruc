'use client';
// El mes como una sola cuenta: lo que vendiste, menos lo que compraste, menos SUNAT, es lo que te queda.
// Es la misma en la página de entrada (con el negocio de ejemplo) y en el inicio del negocio.
import { soles } from '@/lib/util';
import { cx } from './ui';

export default function Balance({ dato, nrus }) {
  const filas = [['Vendiste', dato.ventas, ''], ['Compras y gastos', dato.compras, '−'], [nrus ? 'Cuota de SUNAT' : 'Impuestos a SUNAT', dato.sunat, '−']];
  return (
    <dl className="grid">
      {filas.map(([t, v, s]) => (
        <div key={t} className="flex items-baseline justify-between gap-3 py-1.5"><dt className="text-ink-2">{t}</dt><dd className="whitespace-nowrap font-semibold">{v == null ? 'Por calcular' : (s && v > 0 ? s + ' ' : '') + soles(v)}</dd></div>
      ))}
      <div className="mt-1.5 flex items-baseline justify-between gap-3 border-t-2 border-ink pt-3">
        <dt className="text-lg font-bold">{dato.queda < 0 ? 'Te falta' : 'Te queda'}</dt>
        <dd className={cx('font-display text-4xl font-bold leading-none whitespace-nowrap', dato.queda < 0 && 'text-danger')}>{soles(Math.abs(dato.queda))}</dd>
      </div>
    </dl>
  );
}
