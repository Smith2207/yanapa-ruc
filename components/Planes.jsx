'use client';
// Dos planes: la ayuda, que es gratis siempre, y el contador virtual. Todavía no se cobra nada.
import { Check } from 'lucide-react';
import PLANES2 from '@/lib/planes';
import { Boton, Tarjeta, cx, useApp } from './ui';
import { Hero } from './Pantalla';

export const PLANES = [
  { id: 'ayuda', nombre: 'Ayuda', precio: 'Gratis, siempre', para: 'Para saber qué te toca. Sin cuenta.', incluye: ['Qué régimen te conviene', 'Tus fechas de SUNAT', 'Respuestas a tus preguntas'] },
  { id: 'contador', nombre: 'Contador virtual', precio: 'Gratis por ahora', para: 'Para llevar tu negocio.', incluye: ['Ventas, compras y productos', 'Tu declaración lista cada mes', 'Un contador que aprende de tu negocio', 'Boletas y facturas, en prueba'],
    luego: ['Boletas y facturas con valor en SUNAT', 'Presentar la declaración por ti', 'Avisos por WhatsApp'] }
];

// Los cuatro planes, con lo que abre cada uno. Hoy no se cobra ninguno
export function Niveles() {
  const { perfil } = useApp();
  const mio = PLANES2.sugerido(perfil.resultado?.regimen, perfil.empresa);
  const NOMBRES = { orientacion: 'Orientación de SUNAT', ventas: 'Ventas y comprobantes', compras: 'Compras y gastos', impuestos: 'Declaración del mes', libros: 'Libros y reportes', productos: 'Productos y stock', proveedores: 'Proveedores y deudas', tienda: 'Tienda con tu enlace', despachos: 'Despachos y traslados', cotizador: 'Cotizador mayorista', contador: 'Entregas a tu contador', dominio: 'Tu propio dominio' };
  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {PLANES2.PLANES.map((p, i) => {
        const antes = i > 0 ? PLANES2.PLANES[i - 1].incluye : [];
        const nuevos = p.incluye.filter((m) => !antes.includes(m));
        return (
          <li key={p.id} className={cx('grid content-start gap-3 rounded-3xl bg-surface p-5 ring-1', p.id === mio ? 'ring-2 ring-brand' : 'ring-borde')}>
            <div className="grid gap-0.5">
              <strong className="font-display text-xl font-bold">{p.nombre}</strong>
              <span className="text-brand">{p.precio === 0 ? 'Gratis, siempre' : 'Hoy no se cobra'}</span>
              <span className="text-sm text-ink-2">{p.para}</span>
            </div>
            <ul className="grid gap-1.5 text-sm">
              {i > 0 && <li className="text-ink-2">Todo lo de {PLANES2.PLANES[i - 1].nombre}, y además:</li>}
              {nuevos.map((m) => <li key={m} className="flex gap-2"><Check className="mt-0.5 size-4 shrink-0 text-ok" aria-hidden="true" />{NOMBRES[m] || m}</li>)}
            </ul>
            {p.id === mio && <span className="justify-self-start rounded-full bg-brand-soft px-3 py-1 text-sm font-bold text-brand">El que te calza hoy</span>}
          </li>
        );
      })}
    </ul>
  );
}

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
      <Niveles />
      <p className="text-sm text-ink-2">Si algún día se cobra, te avisamos antes. Y si bajas de plan, no se borra nada: tus productos, clientes y meses se quedan guardados; solo se cierra el módulo hasta que vuelvas.</p>
      <Boton variante="fantasma" ancho={false} className="justify-self-start px-0!" onClick={() => ir('asesor')}>Soy contador y llevo varios negocios</Boton>
    </div>
  );
}
