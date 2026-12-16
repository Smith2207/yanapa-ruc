// Instancias únicas del motor de inteligencia (sistema experto, difuso, cronograma, asistente y agente)
import Y from './engine';
import crearGuiones from './guiones';
import crearPapel from './papel';
import crearAvisos from './avisos';
import reglas from '@/data/reglas.json';
import crono from '@/data/cronograma.json';
import fragmentos from '@/data/fragmentos.json';
import guia from '@/data/guia_ruc.json';

export const motor = Y.crearMotor(reglas);
export const cronograma = Y.crearCronograma(crono);
export const asistente = Y.crearAsistente(fragmentos);
export const agente = Y.crearAgente(motor, cronograma, asistente);
export const GUIONES = crearGuiones(motor, Y);
export const RELATOS = crearGuiones.crearRelatos(Y);
export const PAPEL = crearPapel(Y, reglas);
export const AVISOS = crearAvisos(Y, cronograma);
export { Y, reglas, crono, guia };
