/* La marca de KALLPA: los escalones del altiplano.
 *
 * El dibujo es el que ya había y se conserva a propósito. Son los andenes de Puno y, a
 * la vez, los cuatro regímenes uno encima de otro: una idea que es de aquí y que se
 * entiende sin explicarla. Lo que cambia son los colores, que eran los de la marca
 * anterior: ahora azul noche y dorado, los de lib/marca.ts.
 *
 * El escalón más alto va en dorado porque es hacia donde se crece, que es lo que dice
 * el eslogan.
 */
import Link from 'next/link';
import { marca } from '@/lib/marca';

/* alTocar: dentro de la app el logo solo cambia de pantalla; desde otra página abre el
 * asistente, que es donde vive la app desde que `/` pasó a ser el portal.
 * corto: en un celular angosto queda solo el dibujo. */
export function Logo({ alTocar, corto }) {
  return (
    <Link
      href="/asistente"
      prefetch={false}
      onNavigate={alTocar}
      className="flex items-center gap-2.5 no-underline text-ink"
      aria-label={`${marca.nombre}, ir al inicio`}
    >
      <svg viewBox="0 0 64 64" className="size-9 rounded-xl" aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="#101C2C" />
        <path d="M12 50V41h10v-9h10v-9h10v-7h10v34z" fill="#fff" fillOpacity=".16" />
        <path d="M42 50V23h10v27z" fill="#D5A85D" />
        <path d="M32 50V32h10v18z" fill="#fff" fillOpacity=".72" />
        <path d="M22 50v-9h10v9z" fill="#fff" fillOpacity=".42" />
      </svg>
      <span className={'font-display text-xl font-extrabold tracking-tight' + (corto ? ' max-[389px]:sr-only' : '')}>
        {marca.nombre}
      </span>
    </Link>
  );
}
