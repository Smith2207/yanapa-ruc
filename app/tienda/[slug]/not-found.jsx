/* Lo que se ve cuando la tienda pedida no está.
 *
 * Vive aquí, y no en el 404 general, porque el motivo más común no es que el enlace esté
 * mal: es que el negocio todavía no publicó su tienda. Decir eso ahorra que alguien crea
 * que el negocio cerró.
 *
 * La página llama a notFound() para que esto salga con un 404 de verdad. Antes se pintaba
 * este mismo texto con un 200, así que cualquier slug inventado era una página válida para
 * un buscador, que las indexaba una por una.
 */
import Link from 'next/link';

export const metadata = { title: 'Tienda no encontrada' };

export default function NoEstaLaTienda() {
  return (
    <main className="mx-auto grid min-h-dvh max-w-xl content-center gap-3 px-4 text-center">
      <h1 className="text-2xl font-bold">Esta tienda no está abierta</h1>
      <p className="text-ink-2">Puede que el enlace esté mal escrito, o que el negocio todavía no la publique.</p>
      <Link href="/" className="justify-self-center font-bold no-underline">Ir a KALLPA</Link>
    </main>
  );
}
