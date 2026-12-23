'use client';

/* El enlace de la tienda y qué sale en ella.
 *
 * El enlace se arma con el origen real del navegador y no con un dominio escrito a mano:
 * en local tiene que decir localhost, o quien prueba copia un enlace que no abre. */
import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { money } from '@/lib/formato';
import { guardarTienda, mostrarEnTienda } from './acciones';

export default function Formulario({ tienda, nueva, productos }) {
  const [v, setV] = useState(tienda);
  const [resultado, setResultado] = useState(null);
  const [enviando, empezar] = useTransition();
  const [origen, setOrigen] = useState('');
  const [copiado, setCopiado] = useState(false);
  const [items, setItems] = useState(productos);
  const [falloItem, setFalloItem] = useState('');
  const router = useRouter();

  // El origen solo existe en el navegador; en el servidor se pinta el camino a secas
  useEffect(() => { setOrigen(window.location.origin); }, []);

  const campo = 'w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm focus:border-brand focus:outline-none';
  const pon = (k) => (e) => { setV({ ...v, [k]: e.target.value }); setResultado(null); };

  const camino = '/tienda/' + (v.slug || '…');
  const enlace = origen + camino;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      /* Sin permiso de portapapeles no se puede copiar por código. Se selecciona el
       * texto para que copiarlo a mano sea un atajo, en vez de decir que se copió. */
      const n = document.getElementById('enlace-tienda');
      if (n) { const r = document.createRange(); r.selectNodeContents(n); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
      setCopiado(false);
      setFalloItem('Tu navegador no me deja copiar: te lo dejé seleccionado.');
      setTimeout(() => setFalloItem(''), 4000);
    }
  };

  const enviar = (e) => {
    e.preventDefault();
    setResultado(null);
    empezar(async () => {
      const r = await guardarTienda({ ...v, publicada: !!v.publicada });
      setResultado(r);
      if (r.ok) router.refresh();
    });
  };

  const alternar = (id, valor) => {
    setFalloItem('');
    const antes = items;
    setItems(items.map((p) => (p.id === id ? { ...p, enTienda: valor } : p)));
    empezar(async () => {
      const r = await mostrarEnTienda(id, valor);
      // Si el servidor dijo que no, la casilla vuelve a donde estaba: dejarla marcada
      // haría creer que el producto sale en la tienda cuando no sale
      if (!r.ok) { setItems(antes); setFalloItem(r.error); }
      else router.refresh();
    });
  };

  const enTienda = items.filter((p) => p.enTienda && p.precio > 0).length;

  return (
    <div className="space-y-5">
      <form onSubmit={enviar} className="space-y-4 rounded-xl border border-line bg-surface p-4 sm:p-5">
        <div>
          <label htmlFor="slug" className="block text-sm font-medium">El enlace de tu tienda</label>
          <p className="mt-0.5 mb-1.5 text-xs text-ink-2">
            Minúsculas, números y guiones. Lo verá cualquiera a quien se lo pases, así que elígelo con calma: cambiarlo
            después deja muertos los enlaces que ya repartiste.
          </p>
          <input id="slug" value={v.slug} onChange={pon('slug')} className={campo} maxLength={32}
            autoComplete="off" spellCheck="false" placeholder="mi-bodega" />
        </div>

        <div className="flex flex-wrap items-center gap-2 rounded-lg bg-surface-2 px-3 py-2">
          <span id="enlace-tienda" className="min-w-0 flex-1 break-all font-mono text-xs">{origen ? enlace : camino}</span>
          <button type="button" onClick={copiar}
            className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-2.5 py-1.5 text-xs font-medium no-underline hover:bg-surface">
            {copiado ? <Check aria-hidden="true" className="size-3.5 text-ok" /> : <Copy aria-hidden="true" className="size-3.5" />}
            {copiado ? 'Copiado' : 'Copiar'}
          </button>
          {!nueva && (
            <a href={camino} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-borde px-2.5 py-1.5 text-xs font-medium no-underline hover:bg-surface">
              <ExternalLink aria-hidden="true" className="size-3.5" /> Verla
            </a>
          )}
        </div>

        <div>
          <label htmlFor="descripcion" className="block text-sm font-medium">Qué dice tu tienda de ti</label>
          <textarea id="descripcion" value={v.descripcion} onChange={pon('descripcion')} rows={2} maxLength={300}
            className={campo + ' mt-1.5'} placeholder="Abarrotes al por mayor y menor en Juliaca. Atendemos de lunes a sábado." />
        </div>

        <div>
          <label htmlFor="whatsapp" className="block text-sm font-medium">WhatsApp para pedidos</label>
          <p className="mt-0.5 mb-1.5 text-xs text-ink-2">Nueve números, empezando por 9. Déjalo vacío si prefieres que no te escriban.</p>
          <input id="whatsapp" value={v.whatsapp} onChange={pon('whatsapp')} className={campo} inputMode="numeric"
            maxLength={15} autoComplete="off" placeholder="951234567" />
        </div>

        <div>
          <label htmlFor="politicas" className="block text-sm font-medium">Condiciones <span className="font-normal text-ink-2">(opcional)</span></label>
          <textarea id="politicas" value={v.politicas} onChange={pon('politicas')} rows={2} maxLength={1000}
            className={campo + ' mt-1.5'} placeholder="Delivery en el centro. Cambios dentro de las 48 horas con tu boleta." />
        </div>

        <label className="flex items-start gap-2.5 rounded-lg border border-borde p-3">
          <input type="checkbox" checked={!!v.publicada} className="mt-0.5 size-4 shrink-0"
            onChange={(e) => { setV({ ...v, publicada: e.target.checked }); setResultado(null); }} />
          <span className="text-sm">
            <span className="font-medium">Que cualquiera pueda verla</span>
            <span className="mt-0.5 block text-xs text-ink-2">
              Mientras esté sin marcar, el enlace responde «no encontrada» a todo el mundo. Lo que guardes aquí no se
              borra al despublicarla.
            </span>
          </span>
        </label>

        {resultado && !resultado.ok && (
          <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{resultado.error}</p>
        )}
        {resultado?.ok && (
          <div role="status" className="rounded-lg bg-ok-soft px-3 py-2 text-sm text-ok">
            Guardado.
            {resultado.avisos.map((a) => <span key={a} className="mt-1 block text-ink-2">{a}</span>)}
          </div>
        )}

        <button type="submit" disabled={enviando}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink no-underline hover:bg-brand-2 disabled:opacity-60">
          {enviando ? 'Guardando…' : 'Guardar'}
        </button>
      </form>

      <section className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line p-4 sm:p-5">
          <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">Qué productos salen</h2>
          <p className="mt-1 text-sm text-ink-2">
            {items.length === 0
              ? 'Todavía no tienes productos. Los que crees en Productos y precios aparecerán aquí para que elijas cuáles enseñar.'
              : `${enTienda} de ${items.length} salen en la tienda. Los que no tienen precio no salen, aunque los marques.`}
          </p>
          {falloItem && <p role="alert" className="mt-2 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">{falloItem}</p>}
        </div>

        {items.length > 0 && (
          <ul className="divide-y divide-line">
            {items.map((p) => (
              <li key={p.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                <input id={'p' + p.id} type="checkbox" checked={p.enTienda} disabled={enviando}
                  onChange={(e) => alternar(p.id, e.target.checked)} className="size-4 shrink-0" />
                <label htmlFor={'p' + p.id} className="min-w-0 flex-1 text-sm">{p.nombre}</label>
                {p.precio > 0 ? (
                  <span className="text-sm tabular-nums text-ink-2">{money(p.precio)}</span>
                ) : (
                  <span className="text-xs text-warn">sin precio</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
