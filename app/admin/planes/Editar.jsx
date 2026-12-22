'use client';

/* Un plan, editable. Precio, nombre y descripción; y abierto o cerrado a nuevas altas.
 *
 * El botón solo se enciende si de verdad cambió algo: así no se guarda sin querer un
 * precio que no se tocó, y el precio es lo que ve todo el mundo en la página pública.
 */
import { useState, useTransition } from 'react';
import { abrirOCerrar, cambiarPrecio } from './acciones';

export function Editar({ plan, modulos }) {
  const [nombre, setNombre] = useState(plan.nombre);
  const [descripcion, setDescripcion] = useState(plan.descripcion);
  const [precio, setPrecio] = useState(String(plan.precioMensual));
  const [activo, setActivo] = useState(plan.activo);
  const [aviso, setAviso] = useState(null);
  const [yendo, empezar] = useTransition();

  const num = precio.trim() === '' ? null : Number(precio);
  const valido = num !== null && Number.isFinite(num) && num >= 0;
  const cambio = nombre !== plan.nombre || descripcion !== plan.descripcion || (valido && num !== plan.precioMensual);

  const guardar = () => {
    setAviso(null);
    empezar(async () => {
      const r = await cambiarPrecio({ id: plan.id, nombre, descripcion, precioMensual: num });
      setAviso(r.ok ? { mal: false, texto: 'Guardado. Ya se ve así en la página de planes.' } : { mal: true, texto: r.error });
    });
  };

  const cambiarEstado = () => {
    setAviso(null);
    const quiero = !activo;
    empezar(async () => {
      const r = await abrirOCerrar({ id: plan.id, activo: quiero });
      if (!r.ok) { setAviso({ mal: true, texto: r.error }); return; }
      setActivo(quiero);
      setAviso({
        mal: false,
        texto: quiero
          ? 'Abierto: vuelve a salir en la página de planes.'
          : 'Cerrado a nuevas altas. Quien ya lo tiene sigue igual y no pierde nada.'
      });
    });
  };

  return (
    <article className="rounded-xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2 className="font-[family-name:var(--font-manrope)] text-lg font-semibold">{plan.nombre}</h2>
        <code className="text-xs text-ink-2">{plan.id}</code>
        {!activo && <span className="ml-auto text-xs text-warn">cerrado a nuevas altas</span>}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_8rem]">
        <div>
          <label htmlFor={`n-${plan.id}`} className="block text-xs text-ink-2">Nombre</label>
          <input
            id={`n-${plan.id}`}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            maxLength={80}
            className="mt-1 w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label htmlFor={`p-${plan.id}`} className="block text-xs text-ink-2">Precio al mes (S/)</label>
          <input
            id={`p-${plan.id}`}
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
            inputMode="decimal"
            className="mt-1 w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm tabular-nums"
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor={`d-${plan.id}`} className="block text-xs text-ink-2">Para quién es</label>
        <input
          id={`d-${plan.id}`}
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          maxLength={300}
          className="mt-1 w-full rounded-lg border border-borde bg-surface px-3 py-2 text-sm"
        />
      </div>

      <p className="mt-3 text-xs leading-relaxed text-ink-2">
        Abre {modulos.length} {modulos.length === 1 ? 'módulo' : 'módulos'}: {modulos.join(', ')}.
        {' '}Los módulos no se cambian desde aquí: tocarlos cerraría pantallas a gente que está
        trabajando, así que van en una migración que queda escrita.
      </p>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={guardar}
          disabled={!cambio || !valido || yendo}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink hover:bg-brand-2 disabled:opacity-50"
        >
          {yendo ? 'Guardando…' : 'Guardar'}
        </button>
        <button
          type="button"
          onClick={cambiarEstado}
          disabled={yendo}
          className="rounded-lg border border-borde px-4 py-2 text-sm font-medium hover:bg-surface-2 disabled:opacity-50"
        >
          {activo ? 'Cerrar a nuevas altas' : 'Abrir a nuevas altas'}
        </button>
        {!valido && precio.trim() !== '' && <span className="text-xs text-danger">Ese precio no es un número</span>}
      </div>

      {aviso && <p className={`mt-3 text-sm ${aviso.mal ? 'text-danger' : 'text-ok'}`} role="status">{aviso.texto}</p>}
    </article>
  );
}
