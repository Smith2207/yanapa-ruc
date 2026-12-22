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

/* El asistente de preguntas libres. Lo único que puede contestar es el texto de un
 * fragmento que ya estaba guardado: no redacta, no resume y no completa. Por eso
 * `encontrado: false` es una respuesta de pleno derecho y no un error. */
export type RespuestaAsistente = {
  encontrado: boolean;
  /** El texto del fragmento, tal cual. Cuando no encuentra, la frase que lo dice. */
  texto: string;
  fuente: string;
  url: string;
  /** El identificador estable del fragmento, o null si no encontró ninguno. */
  id: string | null;
  /** Qué pantalla conviene abrir después. */
  accion?: string | null;
  parecidas: { id: string; titulo: string }[];
};

export type Asistente = {
  responder(pregunta: string): RespuestaAsistente;
  buscar(pregunta: string): {
    conceptos: string[];
    nombrados: string[];
    lista: { f: { id: string; titulo: string }; puntaje: number; palabras: string[]; propias: number }[];
  };
};

/** Lo que `crearAsistente` necesita: los fragmentos y a dónde mandar si no sabe. */
export type DatosAsistente = {
  fragmentos: {
    id: string; claves: string[]; texto: string;
    fuente: string; url: string; titulo: string; accion?: string;
  }[];
  enlace_sunat: string;
};

declare const Y: {
  crearMotor(reglas: unknown): Motor;
  crearCronograma(datos: unknown): Cronograma;
  crearAsistente(datos: DatosAsistente): Asistente;
};

export default Y;
