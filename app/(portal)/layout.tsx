/* El espacio público: lo que ve cualquiera, sin cuenta.
 *
 * Va en un grupo de rutas —la carpeta entre paréntesis— para que estas páginas
 * compartan cabecera y pie sin que el paréntesis salga en la dirección: `/`,
 * `/funcionalidades` y `/planes` siguen siendo eso. El asistente y el panel quedan
 * fuera del grupo, con su propia estructura.
 */
import { Cabecera, Pie } from './_marca';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-bg text-ink">
      <Cabecera />
      <main className="mx-auto max-w-5xl px-4 py-10">{children}</main>
      <Pie />
    </div>
  );
}
