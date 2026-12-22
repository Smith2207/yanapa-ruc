'use client';
// Dos planes: la ayuda, que es gratis siempre, y el contador virtual. Todavía no se cobra nada.
import { Check } from 'lucide-react';
import { Boton, Tarjeta, useApp } from './ui';
import { Hero } from './Pantalla';

export const PLANES = [
  { id: 'ayuda', nombre: 'Ayuda', precio: 'Gratis, siempre', para: 'Para saber qué te toca. Sin cuenta.', incluye: ['Qué régimen te conviene', 'Tus fechas de SUNAT', 'Respuestas a tus preguntas'] },
  { id: 'contador', nombre: 'Contador virtual', precio: 'Gratis por ahora', para: 'Para llevar tu negocio.', incluye: ['Ventas, compras y productos', 'Tu declaración lista cada mes', 'Un contador que aprende de tu negocio', 'Boletas y facturas, en prueba'],
    luego: ['Boletas y facturas con valor en SUNAT', 'Presentar la declaración por ti', 'Avisos por WhatsApp'] }
];

export function Tarjetas() {
  const { ir, perfil, nube } = useApp();
  return (
    <div className="grid items-start gap-5 md:grid-cols-2">
      {PLANES.map((p) => (
        <Tarjeta key={p.id} destacada={p.id === 'contador'}>
          <div className="grid gap-1"><h3 className="text-lg font-bold leading-tight">{p.nombre}</h3><p className="font-display text-lg font-extrabold text-brand">{p.precio}</p><p className="text-ink-2">{p.para}</p></div>
          <ul className="grid gap-2">{p.incluye.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-5 shrink-0 text-ok" strokeWidth={2.5} aria-hidden="true" />{x}</li>)}</ul>
          {p.luego && <p className="text-sm text-ink-2"><strong>Más adelante:</strong> {p.luego.map((x) => x[0].toLowerCase() + x.slice(1)).join(', ')}.</p>}
          {p.id === 'ayuda' ? <Boton variante="secundario" onClick={() => ir('regimen')}>¿Qué régimen me toca?</Boton>
            : perfil.activo && !perfil.demo ? <Boton onClick={() => ir('contador')}>Ir a mi negocio</Boton> : <Boton onClick={() => ir(nube.cuenta ? 'empezar' : 'crear')}>{nube.cuenta ? 'Registrar mi negocio' : 'Crear mi cuenta'}</Boton>}
        </Tarjeta>
      ))}
    </div>
  );
}

// Con lo que contestó al registrarse, cuál plan le calza. Es una sugerencia, no un cobro
export function PlanSugerido() {
  const { perfil } = useApp();
  const e = perfil.empresa || {};
  if (!perfil.activo || perfil.demo || !e.vende) return null;
  const redes = (e.canales || []).includes('redes');
  const [nombre, porque] = redes
    ? ['Tienda', 'Vendes por redes: tu catálogo en internet y los pedidos entran como ventas, ya listas para tu declaración.']
    : e.vende === 'servicios'
      ? ['Al día', 'Das servicios: lo que más te sirve es no olvidar tus fechas y cobrar a tiempo.']
      : ['Al día', 'Vendes productos: con tus costos puestos, te decimos a cuánto vender y cuánto te deja.'];
  return (
    <Tarjeta titulo={'Para tu negocio: el plan ' + nombre}>
      <p className="text-ink-2">{porque}</p>
      <p className="text-sm text-ink-2">Hoy no se cobra nada y todo lo que usas sigue gratis. Cuando estos planes existan, te avisamos antes.</p>
    </Tarjeta>
  );
}

export default function Planes() {
  const { ir } = useApp();
  return (
    <div className="mx-auto grid max-w-4xl grid-cols-1 gap-5">
      <Hero compacto titulo="Planes" texto="Hoy no se cobra nada. Si algún día tiene precio, te lo diremos antes." animacion="contador" />
      <PlanSugerido />
      <Tarjetas />
      <Boton variante="fantasma" ancho={false} className="justify-self-start px-0!" onClick={() => ir('asesor')}>Soy contador y llevo varios negocios</Boton>
    </div>
  );
}
