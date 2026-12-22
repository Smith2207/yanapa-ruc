/* Tipos de `lib/ventas.js`, la lógica UMD que ya existía y comparten navegador y
 * pruebas. Se declara solo lo que consume el código nuevo. */

/** RUC peruano: los prefijos válidos y el dígito verificador, que sale de los otros diez. */
export function rucValido(x: string | null | undefined): boolean;
export function dniValido(x: string | null | undefined): boolean;

declare const Ventas: {
  rucValido: typeof rucValido;
  dniValido: typeof dniValido;
};

export default Ventas;
