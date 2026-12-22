/* Tipos de `lib/planes.js`, que es UMD y lo usan el navegador y las pruebas.
 * La autoridad sobre módulos y topes es la tabla `planes`; esto describe el respaldo
 * que vive en el código y la lógica pura que no depende de la base. */

export type IdPlan = 'radar' | 'arranque' | 'impulso' | 'comando';

export type PlanJs = {
  id: IdPlan;
  nombre: string;
  /** Propuesta de precio, o null mientras no esté decidido. */
  precio: number | null;
  nivel: number;
  para: string;
  incluye: string[];
  regimen: string | null;
};

declare const Planes: {
  MODULOS: string[];
  PLANES: PlanJs[];
  de(id: string | null | undefined): PlanJs;
  puede(plan: string | null | undefined, modulo: string): boolean;
  /** Qué plan le calza por su régimen y por cómo vende. Es sugerencia: nadie cambia solo. */
  sugerido(regimen: string | null | undefined, empresa?: { canales?: string[] } | null): IdPlan;
  cambio(desde: string, hacia: string): { abre: string[]; bloquea: string[]; borra: never[] };
  /** El enlace de la tienda a partir del nombre: sin tildes, sin espacios, sin guiones repetidos. */
  slugDe(nombre: string | null | undefined): string;
};

export default Planes;
