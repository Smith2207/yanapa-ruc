/* Quién es el administrador del sistema. Solo la decisión, sin nada alrededor.
 *
 * Está separado de `lib/adminServidor.ts` a propósito. Aquel lee la sesión, y para eso
 * tira de `next/headers`, que fuera de una petición de Next no existe: un archivo que
 * lo importe no se puede cargar en una prueba suelta. La decisión —«¿este correo es el
 * que manda?»— no necesita sesión ni base ni nada, así que vive aquí, donde se puede
 * probar a conciencia. Y conviene probarla a conciencia: es el permiso más alto que hay.
 *
 * Sin 'server-only': no toca nada del servidor. Pero tampoco se importa desde el
 * navegador, y hay una prueba que lo vigila; el correo que manda no es asunto del
 * navegador, y una pantalla que lo supiera lo llevaría dentro.
 */

/** Se niega el paso sin decir que hay un panel. La pantalla lo vuelve un 404. */
export class NoEsAdmin extends Error {
  constructor() {
    super('nada');
    this.name = 'NoEsAdmin';
  }
}

/** El correo que manda, normalizado. Cadena vacía si no se configuró. */
function correoQueManda(): string {
  return (process.env['ADMIN_CORREO'] ?? '').trim().toLowerCase();
}

/** ¿Este correo es el del administrador del sistema? */
export function esAdmin(correo: string | null | undefined): boolean {
  const manda = correoQueManda();
  /* Sin variable configurada no entra nadie, y el orden importa: si se comparara primero
   * y se mirara la variable después, un correo vacío coincidiría con una variable vacía y
   * un despliegue al que se le olvidó la variable se quedaría con el panel abierto. */
  if (manda === '') return false;
  return (correo ?? '').trim().toLowerCase() === manda;
}
