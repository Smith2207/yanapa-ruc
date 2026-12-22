/* Cómo se escriben los números y las fechas. Perú: S/, es-PE, America/Lima.
 * Sin 'server-only': lo usan las pantallas del servidor y las del navegador. */

export const ZONA = 'America/Lima';

const soles = new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN', minimumFractionDigits: 2 });
const enteros = new Intl.NumberFormat('es-PE');
/* Ojo con la zona: estas dos pintan columnas `date`, que son un DÍA, no un instante.
 * Prisma las devuelve como medianoche UTC. Si se formatean en hora de Lima (UTC−5),
 * esa medianoche retrocede cinco horas y TODAS las fechas salen un día antes: una venta
 * del 22 aparece como del 21. Por eso van en UTC. Para «ahora» sí manda Lima: ahí están
 * `hoyISO` y `mesActual`, más abajo. */
const dia = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
const diaCorto = new Intl.DateTimeFormat('es-PE', { day: '2-digit', month: 'short', timeZone: 'UTC' });

/* «S/ 1 234,50», de una pieza. Dos cuidados que no son cosmética:
 *   · el espacio tras «S/» es duro, para que el símbolo no quede solo en una línea;
 *   · el menos es U+2212, no el guion: con guion el navegador puede cortar justo
 *     después y dejar el «-» colgando arriba, haciendo que una pérdida parezca ganancia. */
export const money = (n: unknown): string =>
  soles.format(Number(n ?? 0)).replace(/\s/g, '\u00a0').replace(/^-/, '\u2212');
export const numero = (n: unknown): string => enteros.format(Number(n ?? 0));
export const fecha = (d: Date | null | undefined): string => (d ? dia.format(d) : '—');
export const fechaCorta = (d: Date | null | undefined): string => (d ? diaCorto.format(d) : '—');

/* Una fecha en palabras, para meterla DENTRO de una frase («hasta el 24 de diciembre
 * de 2026»). Un AAAA-MM-DD crudo en medio de una oración en castellano se lee como un
 * código, no como un día. Toma el texto ISO tal cual, que es como viaja por la API. */
const enPalabras = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export function fechaLarga(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return enPalabras.format(new Date(`${iso}T00:00:00Z`));
}

/** El mes de hoy en Lima, como AAAA-MM. No vale `new Date()` a secas: el servidor está en UTC. */
export function mesActual(hoy = new Date()): string {
  const p = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', timeZone: ZONA }).formatToParts(hoy);
  return `${p.find((x) => x.type === 'year')!.value}-${p.find((x) => x.type === 'month')!.value}`;
}

/** El día de hoy en Lima, como AAAA-MM-DD. */
export function hoyISO(hoy = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: ZONA }).format(hoy);
}

/** El primer y el último día de un mes AAAA-MM, como fechas UTC para consultar. */
export function rangoMes(mes: string): { desde: Date; hasta: Date } {
  const [a, m] = mes.split('-').map(Number) as [number, number];
  return { desde: new Date(Date.UTC(a, m - 1, 1)), hasta: new Date(Date.UTC(a, m, 0)) };
}
