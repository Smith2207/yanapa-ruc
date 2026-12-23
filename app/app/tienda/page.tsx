/* Mi tienda: el enlace público del negocio y qué sale en él.
 *
 * La tienda ya existía como página pública; lo que no había era dónde configurarla, así
 * que un negocio tenía tienda y no podía tocarla. */
import { exigirContexto } from '@/lib/empresa';
import { prisma } from '@/lib/prisma';
import { Cerrado, revisar } from '../_acceso';
import Formulario from './Formulario';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Mi tienda' };

export default async function MiTienda() {
  const ctx = await exigirContexto();
  const cerrado = revisar(ctx, 'configurar', 'tienda');
  if (cerrado) return <Cerrado e={cerrado} />;

  const [tienda, empresa, productos] = await Promise.all([
    prisma.tienda.findUnique({
      where: { empresaId: ctx.empresa.id },
      select: { slug: true, publicada: true, descripcion: true, whatsapp: true, politicas: true }
    }),
    prisma.empresa.findUniqueOrThrow({ where: { id: ctx.empresa.id }, select: { nombre: true } }),
    prisma.producto.findMany({
      where: { empresaId: ctx.empresa.id, borradoEl: null, activo: true },
      select: { id: true, nombre: true, precio: true, enTienda: true },
      orderBy: { nombre: 'asc' },
      take: 300
    })
  ]);

  /* Una propuesta de enlace a partir del nombre, para no dejar el campo en blanco la
   * primera vez. No se guarda sola: el enlace es público y permanente, así que lo
   * elige quien abre la tienda, no el sistema. */
  const sugerido = empresa.nombre
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Mi tienda</h1>
        <p className="mt-1 text-sm text-ink-2">
          Una página pública con tus productos y sus precios. No enseña tu stock, ni lo que te costaron, ni cuánto ganas.
        </p>
      </header>

      <Formulario
        tienda={{
          slug: tienda?.slug ?? sugerido,
          publicada: tienda?.publicada ?? false,
          descripcion: tienda?.descripcion ?? '',
          whatsapp: tienda?.whatsapp ?? '',
          politicas: tienda?.politicas ?? ''
        }}
        nueva={tienda === null}
        productos={productos.map((p) => ({
          id: String(p.id),
          nombre: p.nombre,
          precio: Number(p.precio),
          enTienda: p.enTienda
        }))}
      />
    </div>
  );
}
