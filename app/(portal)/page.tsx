/* La portada. Es lo primero que ve alguien que no sabe qué es esto.
 *
 * Se sirve estática: quien entra lo hace con datos móviles, de pie en su puesto, y
 * una portada que tarda es una portada que nadie lee. Por eso no consulta la base ni
 * la sesión; lo que cambia (los planes) tiene su propia página.
 *
 * Y dice lo que todavía no hace. Una portada que promete emitir ante SUNAT conseguiría
 * que alguien dejara de emitir por su cuenta, y eso le costaría una multa.
 */
import Link from 'next/link';
import { BrainCircuit, ClipboardCheck, Store, Wallet } from 'lucide-react';
import { marca } from '@/lib/marca';

/* Sin `title`: el de app/layout.jsx ya es «KALLPA · Plataforma inteligente…», y poner
 * uno aquí hacía que la plantilla le añadiera « · KALLPA» otra vez. */
export const metadata = { description: marca.descripcion };

const CAPACIDADES = [
  {
    Icono: ClipboardCheck,
    titulo: 'Qué te toca ante SUNAT',
    texto:
      'Qué régimen te corresponde, qué comprobante dar, cuándo declarar y cuánto te falta para el límite. ' +
      'Cada respuesta enseña la regla y el enlace a la norma.',
    enlace: { href: '/asistente', texto: 'Probarlo sin cuenta' }
  },
  {
    Icono: Wallet,
    titulo: 'Las cuentas del negocio',
    texto:
      'Ventas, compras, inventario, clientes, lo fiado y la ganancia del mes. Se anota una vez y de ahí sale ' +
      'el stock, la deuda y lo que te toca pagar.',
    enlace: { href: '/funcionalidades', texto: 'Ver qué incluye' }
  },
  {
    Icono: Store,
    titulo: 'Tu tienda en línea',
    texto:
      'Una página pública con tus productos y tus precios, con un enlace fijo que puedes pegar en WhatsApp ' +
      'o en tu perfil. Sin comprar dominio.',
    enlace: { href: '/funcionalidades#tienda', texto: 'Cómo funciona' }
  },
  {
    Icono: BrainCircuit,
    titulo: 'Números que se explican',
    texto:
      'Margen, lo que se está acabando, a quién le fiaste. Los calcula el servidor sumando tus filas, ' +
      'no los redacta un modelo, y cada cifra dice de dónde sale.',
    enlace: { href: '/ia', texto: 'Cómo decide' }
  }
];

const PASOS = [
  ['Compras mercadería', 'Entra al inventario y el costo se promedia solo con lo que ya tenías.'],
  ['Vendes', 'Sale del stock. Si fue fiado, queda anotado a nombre de quien se lo llevó.'],
  ['Pagas lo fijo', 'Alquiler, luz, el flete. No toca el inventario, pero sí tu ganancia.'],
  ['A fin de mes', 'Ya está sumado: lo que vendiste, lo que te queda y lo que tendrías que pagar.']
];

export default function Portada() {
  return (
    <div className="space-y-16">
      <section className="py-6">
        <p className="text-sm font-medium text-brand">{marca.descriptor}</p>
        <h1 className="mt-2 font-[family-name:var(--font-manrope)] text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
          {marca.eslogan}
        </h1>
        <p className="mt-4 max-w-2xl text-lg leading-relaxed text-ink-2">
          Para emprendedores y MYPES de {marca.mercado}. Lleva tus cuentas, te dice qué te toca ante SUNAT
          y te abre una tienda en línea, todo desde el celular.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/asistente" className="rounded-lg bg-brand px-5 py-2.5 font-medium text-brand-ink no-underline hover:bg-brand-2">
            Probar gratis, sin cuenta
          </Link>
          <Link href="/planes" className="rounded-lg border border-borde px-5 py-2.5 font-medium text-ink no-underline hover:bg-surface-2">
            Ver los planes
          </Link>
        </div>
        <p className="mt-3 text-sm text-ink-2">
          No pide RUC ni DNI para empezar: solo el último número de tu RUC, y nada más que para darte tus fechas.
        </p>
      </section>

      <section aria-labelledby="capacidades">
        <h2 id="capacidades" className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">
          Cuatro cosas, y las cuatro conectadas
        </h2>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          {CAPACIDADES.map(({ Icono, titulo, texto, enlace }) => (
            <article key={titulo} className="rounded-xl border border-line bg-surface p-5">
              <Icono aria-hidden="true" className="size-6 text-brand" strokeWidth={1.75} />
              <h3 className="mt-3 font-[family-name:var(--font-manrope)] text-lg font-semibold">{titulo}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-2">{texto}</p>
              <Link href={enlace.href} className="mt-3 inline-block text-sm font-medium underline underline-offset-2">
                {enlace.texto}
              </Link>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="como">
        <h2 id="como" className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">
          Se anota una vez y sirve para todo
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-2">
          Lo que cuesta de un sistema no es aprender a usarlo: es anotar lo mismo tres veces, en el cuaderno,
          en el Excel y donde el contador. Aquí cada cosa se anota una sola vez.
        </p>
        <ol className="mt-5 grid gap-4 sm:grid-cols-2">
          {PASOS.map(([titulo, texto], i) => (
            <li key={titulo} className="rounded-xl border border-line bg-surface p-5">
              <span className="font-[family-name:var(--font-manrope)] text-sm font-bold text-brand">{i + 1}</span>
              <h3 className="mt-1 font-medium">{titulo}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{texto}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Lo que no hace, en la portada y no escondido. Quien se entera tarde de esto
          puede dejar de emitir por su cuenta y llevarse una multa. */}
      <section aria-labelledby="todavia" className="rounded-xl border border-line bg-surface p-6">
        <h2 id="todavia" className="font-[family-name:var(--font-manrope)] text-xl font-bold tracking-tight">
          Lo que todavía no hace
        </h2>
        <ul className="mt-3 space-y-2 leading-relaxed text-ink-2">
          <li>
            <strong className="font-medium text-ink">No emite ante SUNAT.</strong> Las boletas y facturas son de
            prueba: se ven, se imprimen y se anotan, pero no se envían. Lo dice en la pantalla y en el papel.
          </li>
          <li>
            <strong className="font-medium text-ink">No presenta tu declaración.</strong> La prepara con tus
            números y te dice cuándo vence. Presentarla sigue siendo tuyo o de tu contador.
          </li>
          <li>
            <strong className="font-medium text-ink">No cobra todavía.</strong> Hoy todo está abierto y no hay
            ningún pago conectado. Los precios de la página de planes son una propuesta.
          </li>
        </ul>
      </section>

      <section className="rounded-xl border border-line bg-surface-2 p-6">
        <h2 className="font-[family-name:var(--font-manrope)] text-xl font-bold tracking-tight">
          Empieza por lo que menos cuesta
        </h2>
        <p className="mt-2 max-w-2xl leading-relaxed text-ink-2">
          Mira qué régimen te toca y cuándo declaras. No hace falta cuenta y no se te pide ningún documento.
        </p>
        <Link href="/asistente" className="mt-4 inline-block rounded-lg bg-brand px-5 py-2.5 font-medium text-brand-ink no-underline hover:bg-brand-2">
          Empezar ahora
        </Link>
      </section>
    </div>
  );
}
