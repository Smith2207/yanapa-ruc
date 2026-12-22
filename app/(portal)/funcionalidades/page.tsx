/* Qué hace, en concreto.
 *
 * Solo entra aquí lo que está construido y se puede abrir hoy. Lo que está a medias
 * va en «lo que viene», con ese nombre, y sin fecha: una fecha inventada es una
 * promesa, y de las promesas la gente se acuerda.
 */
import Link from 'next/link';
import { BadgeCheck, Boxes, ClipboardCheck, FileText, Receipt, ShoppingCart, Store, Users, Wallet } from 'lucide-react';
import { marca, tiendas } from '@/lib/marca';

export const metadata = {
  title: 'Qué hace',
  description: `Todo lo que ${marca.nombre} hace hoy: orientación tributaria con su norma, ventas, inventario, clientes, finanzas y tienda en línea.`
};

const TRIBUTARIO = [
  ['Tu régimen', 'Nuevo RUS, RER, RMT o Régimen General, según lo que vendes, lo que compras y a quién le vendes. Con la regla que lo decidió, escrita.'],
  ['Tus fechas', 'Cuándo te toca declarar, según el último número de tu RUC y el cronograma de SUNAT.'],
  ['Tu límite', 'Cuánto te falta para pasarte del tope de tu régimen, antes de que te pase.'],
  ['Tus dudas', 'Preguntas en tus palabras. Si ninguna regla ni documento responde, lo dice: no se inventa una respuesta.']
];

const NEGOCIO = [
  { Icono: Receipt, t: 'Ventas', d: 'Al contado, por Yape o fiado. Cada venta descuenta del stock y guarda el costo que el producto tenía ese día, para que el margen no cambie después.' },
  { Icono: ShoppingCart, t: 'Compras y gastos', d: 'La compra sube el stock y promedia el costo, y te avisa si el cambio es grande. El gasto no toca el inventario: el alquiler no es mercadería.' },
  { Icono: Boxes, t: 'Inventario', d: 'Cada entrada y salida con lo que quedaba después. Para corregir se cuenta lo que hay y se anota la diferencia: no se borra nada.' },
  { Icono: Users, t: 'Clientes y lo fiado', d: 'Quién te debe y desde cuándo. Cuando te pagan, se registra el cobro y la deuda baja en el mismo momento.' },
  { Icono: Wallet, t: 'Finanzas', d: 'Lo que entró, lo que salió y lo que queda. En qué se te va la plata, por categoría.' },
  { Icono: FileText, t: 'Impuestos', d: 'Lo que te tocaría pagar este mes, con el desglose línea por línea y lo que la cifra no incluye. Es una estimación y lo dice.' }
];

const VIENE = [
  'El asistente que busca en documentos de SUNAT y responde citando el párrafo exacto.',
  'Pedidos desde la tienda, con aviso al negocio.',
  'Cobro de los planes. Hoy no hay ningún pago conectado.'
];

function Bloque({ id, titulo, intro, children }: { id: string; titulo: string; intro: string; children: React.ReactNode }) {
  return (
    <section aria-labelledby={id} className="scroll-mt-20" id={id}>
      <h2 id={`${id}-t`} className="font-[family-name:var(--font-manrope)] text-2xl font-bold tracking-tight">{titulo}</h2>
      <p className="mt-2 max-w-2xl leading-relaxed text-ink-2">{intro}</p>
      <div className="mt-5">{children}</div>
    </section>
  );
}

export default function Funcionalidades() {
  return (
    <div className="space-y-14">
      <header>
        <h1 className="font-[family-name:var(--font-manrope)] text-3xl font-extrabold tracking-tight sm:text-4xl">
          Qué hace {marca.nombre}
        </h1>
        <p className="mt-3 max-w-2xl text-lg leading-relaxed text-ink-2">
          Todo lo de esta página se puede abrir hoy. Lo que falta está al final, con su nombre.
        </p>
      </header>

      <Bloque
        id="tributario"
        titulo="Saber qué te toca"
        intro="Gratis y sin cuenta. No se te pide RUC ni DNI: solo el último número del RUC, y nada más que para darte tus fechas."
      >
        <ul className="grid gap-4 sm:grid-cols-2">
          {TRIBUTARIO.map(([t, d]) => (
            <li key={t} className="rounded-xl border border-line bg-surface p-5">
              <h3 className="font-medium">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{d}</p>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
          <BadgeCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.75} />
          <p className="text-sm leading-relaxed text-ink-2">
            Ningún monto, tasa ni fecha sale sin fuente oficial. Las reglas viven en un archivo con su norma al
            lado, y cuando una cifra cambia en SUNAT se cambia ahí, no en el código.{' '}
            <Link href="/ia" className="underline underline-offset-2">Cómo decide</Link>.
          </p>
        </div>
        <Link href="/asistente" className="mt-4 inline-block rounded-lg bg-brand px-4 py-2 text-sm font-medium text-brand-ink no-underline hover:bg-brand-2">
          Probarlo ahora
        </Link>
      </Bloque>

      <Bloque
        id="negocio"
        titulo="Llevar el negocio"
        intro="Con una cuenta gratis. Se anota una vez y de ahí salen el stock, la deuda, la ganancia y lo que te toca pagar."
      >
        <ul className="grid gap-4 sm:grid-cols-2">
          {NEGOCIO.map(({ Icono, t, d }) => (
            <li key={t} className="rounded-xl border border-line bg-surface p-5">
              <Icono aria-hidden="true" className="size-5 text-brand" strokeWidth={1.75} />
              <h3 className="mt-2 font-medium">{t}</h3>
              <p className="mt-1 text-sm leading-relaxed text-ink-2">{d}</p>
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm leading-relaxed text-ink-2">
          Varias personas pueden trabajar en el mismo negocio, cada una con su rol: quien vende no ve las
          finanzas, y quien lleva el almacén no toca los precios.
        </p>
      </Bloque>

      <Bloque
        id="tienda"
        titulo="Tu tienda en línea"
        intro="Una página pública con tus productos, hecha con lo que ya tienes anotado. No hay que volver a escribir nada."
      >
        <div className="rounded-xl border border-line bg-surface p-5">
          <Store aria-hidden="true" className="size-5 text-brand" strokeWidth={1.75} />
          <p className="mt-2 leading-relaxed text-ink-2">
            Tu tienda vive en una dirección fija que puedes pegar en WhatsApp, en tu perfil o en un cartel:
          </p>
          {/* El camino, no un dominio inventado: cuál es el dominio depende de dónde
              esté desplegado, y escribir aquí uno que no existe sería mentir. */}
          <p className="mt-3 overflow-x-auto rounded-lg bg-surface-2 px-3 py-2 font-mono text-sm">
            <span className="text-ink-2">…</span>{tiendas.base}/<span className="text-brand">tu-negocio</span>
          </p>
          <p className="mt-3 text-sm leading-relaxed text-ink-2">
            No hace falta comprar un dominio ni entender nada de dominios. Si más adelante quieres el tuyo
            propio, se puede conectar; pero nunca es obligatorio para tener tienda.
          </p>
        </div>
      </Bloque>

      <Bloque
        id="tributos"
        titulo="A fin de mes"
        intro="Lo que ya anotaste es lo que se declara. No hay que juntar papeles otra vez."
      >
        <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-5">
          <ClipboardCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-brand" strokeWidth={1.75} />
          <div className="space-y-2 leading-relaxed text-ink-2">
            <p>
              Se calcula lo que te tocaría pagar, con el desglose: cuánto IGV cobraste, cuánto te descuenta lo
              que compraste con factura y cuánto queda de renta. También los registros de ventas y compras,
              para tu contador.
            </p>
            <p className="text-sm">
              Es una estimación hecha con lo que anotaste, que puede no ser todo lo que hiciste. No incluye
              percepciones, retenciones ni detracciones, y no reemplaza a un contador.
            </p>
          </div>
        </div>
      </Bloque>

      <section aria-labelledby="viene" className="rounded-xl border border-line bg-surface-2 p-6">
        <h2 id="viene" className="font-[family-name:var(--font-manrope)] text-xl font-bold tracking-tight">
          Lo que viene, y todavía no está
        </h2>
        <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-ink-2">
          {VIENE.map((v) => <li key={v}>{v}</li>)}
        </ul>
        <p className="mt-3 text-sm text-ink-2">Sin fecha: una fecha inventada es una promesa.</p>
      </section>
    </div>
  );
}
