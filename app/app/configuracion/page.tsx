/* Los datos del negocio. No está en el menú lateral: se llega desde donde hacen
 * falta, que es la pantalla de impuestos cuando le falta el régimen o el RUC. */
import { exigirContexto } from '@/lib/empresa';
import { prisma } from '@/lib/prisma';
import { Cerrado, revisar } from '../_acceso';
import Formulario from './Formulario';

export const dynamic = 'force-dynamic';

export default async function Configuracion() {
  const ctx = await exigirContexto();
  // Sin módulo: saber tu propio RUC no puede depender de un plan
  const cerrado = revisar(ctx, 'configurar');
  if (cerrado) return <Cerrado e={cerrado} />;

  const e = await prisma.empresa.findUniqueOrThrow({
    where: { id: ctx.empresa.id },
    select: {
      nombre: true, nombreComercial: true, tipoDocumento: true, documento: true,
      regimen: true, rubro: true, direccion: true, telefono: true, correo: true, ajustes: true
    }
  });
  const ajustes = (e.ajustes ?? {}) as { igvReducido?: unknown };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-2xl font-semibold">Datos del negocio</h1>
        <p className="mt-1 text-sm text-ink-2">Lo que KALLPA necesita saber para calcular bien.</p>
      </header>

      <Formulario
        empresa={{
          nombre: e.nombre,
          nombreComercial: e.nombreComercial,
          tipoDocumento: e.tipoDocumento === 'DNI' ? 'DNI' : e.tipoDocumento === 'RUC' ? 'RUC' : 'SIN_DOCUMENTO',
          documento: e.documento,
          regimen: e.regimen ?? '',
          rubro: e.rubro,
          direccion: e.direccion,
          telefono: e.telefono,
          correo: e.correo,
          igvReducido: ajustes.igvReducido === true
        }}
      />
    </div>
  );
}
