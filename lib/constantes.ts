/* Las cifras que fija una norma NO se escriben aquí: se leen de `data/reglas.json`,
 * que es donde el proyecto las guarda junto a su fuente. Si SUNAT cambia un monto,
 * cambia el archivo de reglas y no hay que tocar código.
 *
 * Nada de esto se inventa ni se redondea de memoria. */
import reglas from '../data/reglas.json' with { type: 'json' };

type Reglas = {
  constantes: Record<string, number>;
  fuentes: Record<string, { texto: string; url: string }>;
  actualizado?: string;
};

const R = reglas as unknown as Reglas;

/** Una constante de las reglas. Si no está, se avisa en vez de poner un número a ojo. */
export function constante(nombre: string): number {
  const v = R.constantes?.[nombre];
  if (typeof v !== 'number') throw new Error(`data/reglas.json no trae la constante «${nombre}»`);
  return v;
}

/** De dónde sale, para poder enseñarlo junto al aviso. */
export function fuente(nombre: string): { texto: string; url: string } | null {
  return R.fuentes?.[nombre] ?? null;
}

/** Desde este monto, una factura pagada en efectivo no da derecho a usar su IGV. */
export const BANCARIZACION = constante('bancarizacion');
export const FUENTE_BANCARIZACION = fuente('bancarizacion');
export const REGLAS_AL = R.actualizado ?? '';
