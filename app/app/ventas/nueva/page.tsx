import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { exigirContexto } from '@/lib/empresa';
import { catalogo } from '@/lib/consultas';
import { hoyISO } from '@/lib/formato';
import { Cerrado, revisar } from '../../_acceso';
import Formulario from './Formulario';

export const dynamic = 'force-dynamic';

export default async function NuevaVenta() {
  const ctx = await exigirContexto();
  // Registrar pide «vender», no solo «leer»: un contador ve la lista pero no anota
  const cerrado = revisar(ctx, 'vender', 'ventas');
  if (cerrado) return <Cerrado e={cerrado} />;

  const productos = await catalogo(ctx);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link href="/app/ventas" className="inline-flex items-center gap-1.5 text-sm text-ink-2 underline-offset-2 hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2} /> Volver a las ventas
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-manrope)] text-2xl font-semibold">Registrar una venta</h1>
      </div>
      <Formulario
        hoy={hoyISO()}
        productos={productos.map((p) => ({ id: String(p.id), nombre: p.nombre, precio: p.precio, stock: p.stock }))}
      />
    </div>
  );
}
