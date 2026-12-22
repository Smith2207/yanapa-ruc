/* Los planes, editables sin desplegar: es lo que pide tener precios que se puedan
 * discutir con negocios de verdad sin tocar el código cada vez.
 *
 * Lo que se edita aquí sale en `/planes`, la página pública, porque las dos leen la misma
 * tabla. Esa es la razón de que la tabla mande y no el código: si fueran dos sitios,
 * alguien leería un precio y se le cobraría otro.
 */
import Link from 'next/link';
import { planesParaEditar } from '@/lib/adminServidor';
import { nombreModulo } from '@/lib/modulos';
import { Editar } from './Editar';

export const metadata = { title: 'Planes del sistema' };

export default async function PlanesDelSistema() {
  const planes = await planesParaEditar();

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">Planes</h1>
        <p className="mt-1 text-sm leading-relaxed text-ink-2">
          Lo que se cambie aquí sale al momento en{' '}
          <Link href="/planes" className="underline underline-offset-2">la página pública de planes</Link>.
          Todavía no hay ningún medio de pago conectado: estos precios no cobran nada.
        </p>
      </header>

      {planes.length === 0 ? (
        <p className="rounded-xl border border-warn bg-warn-soft p-5 text-sm leading-relaxed">
          La tabla de planes está vacía. Mientras lo esté, el sistema usa los valores de respaldo del
          código para no cerrarle módulos a nadie, pero esta pantalla no puede editar lo que no existe.
        </p>
      ) : (
        <div className="space-y-4">
          {planes.map((p) => (
            <Editar
              key={p.id}
              plan={{ id: p.id, nombre: p.nombre, descripcion: p.descripcion, precioMensual: p.precioMensual, activo: p.activo }}
              modulos={p.modulos.map(nombreModulo)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
