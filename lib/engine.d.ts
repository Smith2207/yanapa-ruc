/* Tipos de `lib/engine.js`, el motor tributario UMD que ya existía y está probado.
 *
 * Se declara SOLO lo que usa el código nuevo. No es la documentación del motor: es
 * el contrato de la parte que se consume desde TypeScript. Si hace falta otro método,
 * se añade aquí mirando el motor, nunca se adivina su forma.
 */

export type Regimen = 'NRUS' | 'RER' | 'RMT' | 'RG';

/** Una línea del desglose: cuánto y por qué. Negativa cuando resta. */
export type LineaLiquidacion = { concepto: string; monto: number; fuerte?: boolean };

export type Liquidacion = {
  regimen: string;
  /** El Nuevo RUS tiene tope mensual: pasado ese tope no hay cuota que calcular. */
  excedido: boolean;
  /** null solo cuando `excedido` es true. */
  total: number | null;
  lineas: LineaLiquidacion[];
  notas: string[];
  categoria?: string;
  baseVentas?: number;
  igvVentas?: number;
  igvCompras?: number;
  igvPagar?: number;
  saldoAnterior?: number;
  saldoFavor?: number;
  tasaIgv?: number;
  tasaRenta?: number;
  renta?: number;
};

export type Motor = {
  constantes: Record<string, number>;
  /** El pago estimado del mes. `ventas` y `comprasConFactura` van con IGV incluido. */
  liquidar(reg: Regimen, e: {
    ventas: number; compras?: number; comprasConFactura?: number;
    saldoAnterior?: number; tasaIgv?: number;
  }): Liquidacion;
  /** La tasa de IGV del periodo: la general, salvo la especial de restaurantes y hoteles. */
  tasaIgv(reducido: boolean, periodo: string): number;
  /** Interés por pagar tarde: la TIM del mes entre 30, por día de atraso. */
  interes(monto: number, dias: number): number;
  tareas(reg: Regimen, hasta: string | null, registros: string | null, igv: number | null): {
    ids: string[]; cierre: boolean[]; items: string[];
    fuente: { texto?: string; url?: string } | null;
  };
  limiteMensual(reg: string): { mensual: number; anual?: number } | null;
};

export type Vencimiento = { periodo: string; clave: string; fecha: string; dias: number };

export type Cronograma = {
  /** Las próximas fechas según el último dígito del RUC. */
  proximos(digito: number, hoy: string, n: number): {
    grupo: string;
    proximos: Vencimiento[];
    todas: { periodo: string; clave: string; fecha: string; pasada?: boolean }[];
  };
  atrasados(digito: number, hoy: string, declarados: string[]): Vencimiento[];
};

declare const Y: {
  crearMotor(reglas: unknown): Motor;
  crearCronograma(datos: unknown): Cronograma;
};

export default Y;
