'use client';
// Productos: precio, cuánto queda y qué conviene reponer. Las ventas los descuentan y las compras los suman.
import { useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import { fechaCorta, numero, soles } from '@/lib/util';
import Logica from '@/lib/ventas';
import { useNegocio } from '@/lib/negocio';
import { useMemoria } from '@/lib/memoria';
import { motor } from '@/lib/datos';
import { Boton, Campo, Lista, Tarjeta, cx, useApp } from './ui';
import { Encabezado } from './Pantalla';
import { dosCifras, exacto } from './Cuaderno';
import { MarcaIA } from './TuIA';

const cantidad = (n) => String(n).replace('.', ',');
const texto = (n) => (n == null ? '' : cantidad(n));
const VACIO = { id: null, nombre: '', precio: '', costo: '', stock: '', minimo: '', contar: true };

/* A cuánto cobrar para ganar lo que quiere. Toca el porcentaje y el precio se escribe solo.
 * El IGV sale de su régimen: en el Nuevo RUS no se suma, porque no lo cobra aparte. */
function Sugerido({ f, poner }) {
  const { negocio } = useNegocio();
  const [margen, setMargen] = useMemoria('productos:margen', 35);
  const costo = numero(f.costo), igv = negocio.reg === 'NRUS' ? 0 : motor.constantes.igv;
  const s = Logica.precioSugerido(costo, margen, igv);
  if (!s) return <p className="text-sm text-ink-2">Escribe lo que te cuesta y te digo a cuánto venderlo.</p>;
  return (
    <div className="grid gap-2 rounded-2xl bg-surface-2 p-4">
      <label htmlFor="pr-margen" className="flex flex-wrap items-baseline justify-between gap-x-3 font-bold">Quiero que me quede<span className="text-brand">{margen} %</span></label>
      <input id="pr-margen" type="range" min="5" max="80" step="5" value={margen} onChange={(e) => setMargen(Number(e.target.value))} className="deslizador" style={{ '--lleno': ((margen - 5) / 75 * 100) + '%' }} />
      <p className="leading-snug">Cóbralo a <strong className="font-display text-xl">{exacto(igv ? s.conIgv : s.precio)}</strong>{igv ? <span className="text-ink-2"> con IGV ({exacto(s.precio)} sin IGV)</span> : null}. Te deja {exacto(s.deja)} por cada uno.</p>
      <Boton variante="suave" chico ancho={false} className="justify-self-start" onClick={() => poner({ precio: String(igv ? s.conIgv : s.precio).replace('.', ',') })}>Usar este precio</Boton>
    </div>
  );
}

function Formulario({ inicial, alCerrar }) {
  const { perfil, aviso } = useApp();
  const [f, setF] = useState(inicial);
  const [error, setError] = useState('');
  const poner = (c) => { setF((v) => ({ ...v, ...c })); setError(''); };
  const guardar = (e) => {
    e.preventDefault();
    const precio = numero(f.precio), costo = f.costo.trim() ? numero(f.costo) : null, stock = f.contar ? (f.stock.trim() ? numero(f.stock) : 0) : null, minimo = f.minimo.trim() ? numero(f.minimo) : 0;
    if (!f.nombre.trim()) { setError('Escribe el nombre.'); return; }
    if (!(precio > 0)) { setError('Escribe a cuánto lo vendes.'); return; }
    if ((f.costo.trim() && costo === null) || (f.contar && stock === null) || minimo === null) { setError('Escribe solo números.'); return; }
    if (!f.id && perfil.productos.length >= 300) { setError('Llegaste al máximo de 300 productos.'); return; }
    if (perfil.productos.some((q) => q.id !== f.id && q.nombre.toLowerCase() === f.nombre.trim().toLowerCase())) { setError('Ya tienes un producto con ese nombre.'); return; }
    const p = { id: f.id || Date.now(), nombre: f.nombre.trim().slice(0, 60), precio: dosCifras(precio), costo: costo === null ? null : dosCifras(costo), stock, minimo };
    perfil.actualizar((x) => ({ productos: f.id ? x.productos.map((q) => (q.id === p.id ? p : q)) : x.productos.concat(p) }));
    aviso('Guardado: ' + p.nombre);
    alCerrar();
  };
  const quitar = () => {
    if (!window.confirm('¿Quitar «' + f.nombre + '»? Tus ventas ya hechas no cambian.')) return;
    perfil.actualizar((x) => ({ productos: x.productos.filter((q) => q.id !== f.id) }));
    aviso('Quitado');
    alCerrar();
  };
  return (
    <form onSubmit={guardar} noValidate className="grid gap-4">
      <Campo id="pr-nombre" etiqueta="Nombre" maxLength={60} autoFocus value={f.nombre} onChange={(e) => poner({ nombre: e.target.value })} />
      <div className="grid grid-cols-2 gap-3">
        <Campo id="pr-precio" etiqueta="Lo vendes a" prefijo="S/" inputMode="decimal" placeholder="0" value={f.precio} onChange={(e) => poner({ precio: e.target.value })} />
        <Campo id="pr-costo" etiqueta="Te cuesta" prefijo="S/" inputMode="decimal" placeholder="0" value={f.costo} onChange={(e) => poner({ costo: e.target.value })} />
      </div>
      <Sugerido f={f} poner={poner} />
      <label className="flex min-h-11 cursor-pointer items-center gap-3 font-semibold"><input type="checkbox" checked={f.contar} onChange={(e) => poner({ contar: e.target.checked })} className="size-6 accent-[var(--brand)]" />Llevar la cuenta de cuántos quedan</label>
      {f.contar && (
        <div className="grid grid-cols-2 gap-3">
          <Campo id="pr-stock" etiqueta="Tienes ahora" inputMode="decimal" placeholder="0" value={f.stock} onChange={(e) => poner({ stock: e.target.value })} />
          <Campo id="pr-minimo" etiqueta="Avísame en" inputMode="decimal" placeholder="0" value={f.minimo} onChange={(e) => poner({ minimo: e.target.value })} />
        </div>
      )}
      {error && <p className="font-bold text-danger" role="alert">{error}</p>}
      <div className="grid grid-cols-2 gap-2"><Boton variante="suave" onClick={alCerrar}>Cancelar</Boton><Boton type="submit">Guardar</Boton></div>
      {f.id && <Boton variante="fantasma" chico ancho={false} className="justify-self-start px-0!" onClick={quitar}>Quitar este producto</Boton>}
    </form>
  );
}

// Las entradas y salidas de un producto (kárdex)
export function Kardex({ id }) {
  const { perfil } = useApp();
  const q = perfil.productos.find((x) => x.id === id);
  if (!q) return <p>Este producto ya no está.</p>;
  const l = Logica.kardex(q, perfil.docs, perfil.cuentas);
  return (
    <div className="grid gap-4">
      <p>{q.stock == null ? 'De este producto no llevas la cuenta.' : <>Ahora te quedan <b>{cantidad(q.stock)}</b>.</>}</p>
      {l.length ? (
        <table className="w-full text-sm">
          <thead className="text-left text-ink-2"><tr><th scope="col" className="py-1 font-semibold">Día</th><th scope="col" className="py-1 font-semibold">Qué pasó</th><th scope="col" className="py-1 text-right font-semibold">Movió</th>{q.stock != null && <th scope="col" className="py-1 text-right font-semibold">Quedó</th>}</tr></thead>
          <tbody>{l.slice(0, 40).map((m, i) => <tr key={i} className="border-t border-line"><td className="py-1.5 whitespace-nowrap">{fechaCorta(m.fecha).replace(/ de \d{4}$/, '')}</td><td className="py-1.5">{m.nota}</td><td className={cx('py-1.5 text-right font-bold', m.cant > 0 ? 'text-ok' : 'text-ink')}>{m.cant > 0 ? '+' : '−'}{cantidad(Math.abs(m.cant))}</td>{q.stock != null && <td className="py-1.5 text-right">{cantidad(m.queda)}</td>}</tr>)}</tbody>
        </table>
      ) : <p className="text-ink-2">Todavía no se vendió ni se compró con su nombre.</p>}
      <p className="text-sm text-ink-2">Las ventas salen de tus boletas y facturas. Las compras, de las que dicen «Sumar a mis productos».</p>
    </div>
  );
}

export default function Productos() {
  const { perfil, abrir: hoja } = useApp();
  const { hoy } = useNegocio();
  const [f, setF] = useState(null);
  const [busca, setBusca] = useState('');
  const l = perfil.productos, reponer = Logica.reponer(l, perfil.docs, hoy);
  const vistos = l.filter((q) => q.nombre.toLowerCase().includes(busca.trim().toLowerCase())).sort((a, b) => a.nombre.localeCompare(b.nombre));
  const valor = l.reduce((a, q) => a + (q.stock > 0 && q.costo ? q.stock * q.costo : 0), 0);
  const abrir = (q) => { setF(q ? { id: q.id, nombre: q.nombre, precio: texto(q.precio), costo: texto(q.costo), stock: texto(q.stock), minimo: q.minimo ? texto(q.minimo) : '', contar: q.stock != null } : VACIO); window.scrollTo({ top: 0, behavior: 'smooth' }); };
  return (
    <div className="grid grid-cols-1 gap-4">
      <Encabezado titulo="Productos">{l.length > 0 && !f && <Boton ancho={false} onClick={() => abrir(null)}><Plus className="size-5" aria-hidden="true" />Agregar</Boton>}</Encabezado>
      <Lista className={cx('grid items-start gap-5', (f || reponer.length > 0) && 'lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]')}>
        {(f || reponer.length > 0) && (
          <div className="grid min-w-0 grid-cols-1 gap-5">
            {f && <Tarjeta titulo={f.id ? 'Corregir producto' : 'Nuevo producto'}><Formulario key={f.id || 'nuevo'} inicial={f} alCerrar={() => setF(null)} /></Tarjeta>}
            {reponer.length > 0 && (
              <Tarjeta titulo="Conviene reponer">
                <ul className="grid gap-3">
                  {reponer.slice(0, 6).map(({ producto: q, dias }) => (
                    <li key={q.id} className="leading-tight"><strong className="block">{q.nombre}</strong><span className={cx('text-sm', q.stock <= 0 ? 'font-bold text-danger' : 'text-ink-2')}>{q.stock <= 0 ? 'Se acabó' : 'Quedan ' + cantidad(q.stock) + (dias === null ? '' : dias < 1 ? '. Al ritmo que vendes, se acaban hoy' : '. Al ritmo que vendes, alcanzan ' + (dias === 1 ? '1 día' : dias + ' días'))}</span></li>
                  ))}
                </ul>
                <MarcaIA>Qué comprar con tu presupuesto: lo calcula un algoritmo genético</MarcaIA>
              </Tarjeta>
            )}
          </div>
        )}
        <Tarjeta>
          {!l.length ? (
            <div className="grid justify-items-center gap-3 py-6 text-center">
              <p className="max-w-sm text-ink-2">Guarda lo que vendes con su precio. Al vender lo agregas con un toque y te aviso antes de que se acabe.</p>
              {!f && <Boton ancho={false} onClick={() => abrir(null)}><Plus className="size-5" aria-hidden="true" />Agregar mi primer producto</Boton>}
            </div>
          ) : (
            <>
              {l.length > 7 && <Campo id="pr-busca" etiqueta="Buscar" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />}
              <ul className="grid divide-y divide-line">
                {vistos.map((q) => (
                  <li key={q.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-3 py-3">
                    <button type="button" onClick={() => hoja('kardex', { id: q.id, nombre: q.nombre })} className="min-w-0 cursor-pointer text-left leading-tight"><strong className="block truncate text-brand underline-offset-4 hover:underline">{q.nombre}</strong><span className="text-sm text-ink-2">{exacto(q.precio)}{q.costo > 0 && <> · te deja {exacto(q.precio - q.costo)} <b className={cx((q.precio - q.costo) / q.precio < 0.15 ? "text-warn" : "text-ok")}>({Math.round((q.precio - q.costo) / q.precio * 100)} %)</b></>}</span></button>
                    <span className="text-right leading-tight">{q.stock == null ? <span className="text-sm text-ink-2">Sin contar</span> : <><b className={cx('block text-lg', q.stock <= 0 ? 'text-danger' : q.stock <= q.minimo && 'text-warn')}>{cantidad(q.stock)}</b><span className="text-sm text-ink-2">quedan</span></>}</span>
                    <button type="button" onClick={() => abrir(q)} aria-label={'Corregir ' + q.nombre} className="grid size-11 cursor-pointer place-items-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink"><Pencil className="size-4" aria-hidden="true" /></button>
                  </li>
                ))}
              </ul>
              {!vistos.length && <p className="text-ink-2">Ninguno se llama así.</p>}
              {valor > 0 && <p className="text-sm text-ink-2">En productos tienes invertidos {soles(valor)}, a precio de compra.</p>}
              {(() => {
                // Los que se venden pero dejan poco: es lo que un contador miraría primero
                const flacos = l.filter((q) => q.costo > 0 && q.precio > 0 && (q.precio - q.costo) / q.precio < 0.15);
                return flacos.length ? <p className="rounded-2xl bg-warn-soft p-3 text-sm text-warn">{flacos.length === 1 ? 'A «' + flacos[0].nombre + '» te queda' : 'A ' + flacos.length + ' productos les queda'} menos del 15 %. Revisa su precio o lo que te cuesta reponerlos.</p> : null;
              })()}
            </>
          )}
        </Tarjeta>
      </Lista>
    </div>
  );
}
