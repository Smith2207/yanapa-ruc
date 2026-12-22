import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { exigirContexto } from '@/lib/empresa';
import { hoyISO } from '@/lib/formato';
import { Cerrado, revisar } from '../../_acceso';
import Formulario from './Formulario';

export const dynamic = 'force-dynamic';

export default async function NuevoGasto() {
  const ctx = await exigirContexto();
  // Un gasto pasa por finanzas, no por compras: no es mercadería
  const cerrado = revisar(ctx, 'finanzas', 'finanzas');
  if (cerrado) return <Cerrado e={cerrado} />;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div>
        <Link href="/app/finanzas" className="inline-flex items-center gap-1.5 text-sm text-ink-2 underline-offset-2 hover:underline">
          <ArrowLeft aria-hidden="true" className="size-4" strokeWidth={2} /> Volver a finanzas
        </Link>
        <h1 className="mt-2 font-[family-name:var(--font-manrope)] text-2xl font-semibold">Anotar un gasto</h1>
        <p className="mt-1 text-sm text-ink-2">Lo que sale del negocio y no es mercadería. Si compraste para vender, va en <Link href="/app/compras/nueva" className="text-brand underline-offset-2 hover:underline">compras</Link>.</p>
      </div>
      <Formulario hoy={hoyISO()} />
    </div>
  );
}
