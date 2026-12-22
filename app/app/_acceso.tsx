/* Cuando una pantalla está cerrada, se dice por qué y qué hacer.
 * Nunca una página en blanco ni un error crudo: eso deja a la persona sin saber qué pasó. */
import Link from 'next/link';
import { Lock } from 'lucide-react';
import { SinPermiso, exigir, type Accion, type Ambito } from '@/lib/permisos';

export function Cerrado({ e }: { e: SinPermiso }) {
  const porPlan = e.motivo === 'plan';
  return (
    <div className="mx-auto max-w-md py-10 text-center">
      <Lock aria-hidden="true" className="mx-auto size-6 text-ink-2" strokeWidth={1.75} />
      <h1 className="mt-3 font-[family-name:var(--font-manrope)] text-xl font-semibold">
        {porPlan ? 'Tu plan todavía no abre esta sección' : 'Tu rol no tiene acceso a esta sección'}
      </h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-2">
        {porPlan
          ? 'Tus datos siguen guardados tal cual. Al subir de plan la sección se abre con todo lo que ya tenías dentro.'
          : 'Si necesitas entrar, pídeselo a quien administra el negocio: puede cambiar tu rol desde el panel.'}
      </p>
      {porPlan && (
        <Link href="/planes" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink">
          Ver los planes
        </Link>
      )}
    </div>
  );
}

/** Exige rol y módulo sin romper la pantalla: devuelve el error para pintarlo. */
export function revisar(a: Ambito, accion: Accion, modulo?: string): SinPermiso | null {
  try { exigir(a, accion, modulo); return null; } catch (e) { if (e instanceof SinPermiso) return e; throw e; }
}
