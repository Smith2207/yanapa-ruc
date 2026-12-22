import App from '@/components/App';

/* El asistente: la aplicación que ya existía, entera y sin tocar.
 *
 * Vivía en `/`. Se movió aquí cuando `/` pasó a ser el portal de KALLPA, que es una
 * página de servidor que buscadores y enlaces compartidos sí pueden leer. No se quitó
 * ni una pantalla: lo de dentro es exactamente lo mismo, con sus mismos anclajes
 * (#contador, #empezar), y los datos del navegador siguen donde estaban porque el
 * origen no cambia.
 */
export const metadata = {
  title: 'El asistente · KALLPA',
  description: 'Saber qué régimen te toca, cuándo declarar y cuánto te falta para el límite, con la regla de SUNAT a la vista.'
};

export default function Asistente() {
  return <App />;
}
