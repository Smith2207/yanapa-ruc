// Datos que solo usa la pantalla /ia (así no pesan en la app principal)
import Pruebas from './pruebas';
import casos from '@/data/casos.json';
import { Y, asistente, cronograma, motor } from './datos';

export const pruebas = Pruebas.crearPruebas(Y, motor, cronograma, asistente, casos);
export const entrevistar = (negocio) => Pruebas.entrevistar(motor, negocio);
export { casos };
