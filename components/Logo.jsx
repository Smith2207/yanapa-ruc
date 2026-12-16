// Marca de Yanapa RUC: los escalones del altiplano (y de los regímenes)
import Link from 'next/link';

// alTocar: dentro de la app el logo solo cambia de pantalla; desde otra página, abre la app
export function Logo({ alTocar }) {
  return (
    <Link href="/" prefetch={false} onNavigate={alTocar} className="flex items-center gap-2.5 no-underline text-ink" aria-label="Yanapa RUC, ir al inicio">
      <svg viewBox="0 0 64 64" className="size-9 rounded-xl" aria-hidden="true">
        <defs><linearGradient id="lg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#0b1f3a" /><stop offset="1" stopColor="#1d4ed8" /></linearGradient></defs>
        <rect width="64" height="64" rx="16" fill="url(#lg)" />
        <path d="M12 50V41h10v-9h10v-9h10v-7h10v34z" fill="#fff" fillOpacity=".22" />
        <path d="M42 50V23h10v27z" fill="#2bd4c5" />
        <path d="M32 50V32h10v18z" fill="#fff" fillOpacity=".8" />
        <path d="M22 50v-9h10v9z" fill="#fff" fillOpacity=".5" />
      </svg>
      <span className="font-display text-xl font-extrabold tracking-tight">Yanapa <span className="text-brand">RUC</span></span>
    </Link>
  );
}
