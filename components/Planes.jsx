'use client';
// Planes: la orientación es gratis siempre; Mi negocio y el modo asesor son gratis durante el piloto.
import { useState } from 'react';
import { motion } from 'motion/react';
import { Boton, Chip, Segmentado, cx, resorte, useApp } from './ui';
import { Check } from 'lucide-react';

export const PLANES = [
  { nombre: 'Orientación', precio: 'Gratis, siempre', para: 'Para cualquier emprendedor',
    incluye: ['Qué régimen te corresponde y por qué', 'Qué comprobantes emitir', 'Riesgo de pasar el límite', 'Fechas con aviso en tu calendario', 'Preguntas con fuente oficial', 'Guía para sacar tu RUC'] },
  { nombre: 'Mi negocio', precio: 'Gratis durante el piloto', para: 'Para llevar las cuentas de cada mes',
    incluye: ['Ventas, compras, gastos y quién te debe', 'Cuánto vendes y cuánto te queda', 'Tu declaración del mes, ya preparada', 'Cada monto con su casilla del formulario', 'Tus montos, comparados con los de SUNAT', 'Respuestas con tus números', 'Aprende en qué gastas y te avisa de montos raros', 'Lee tus facturas y boletas electrónicas', 'Avisos por correo antes de cada fecha', 'Borrador de tu renta anual (RMT y Régimen General)', 'Tu cuenta, para abrirlo en cualquier celular', 'Copia de seguridad en un archivo'],
    luego: ['Avisos automáticos por WhatsApp', 'Presentar la declaración por ti con autorización formal', 'Un contador humano para casos difíciles'] },
  { nombre: 'Modo asesor', precio: 'Gratis durante el piloto', para: 'Para contadores, municipalidades y cámaras de comercio',
    incluye: ['Hasta 40 negocios a la vez', 'Régimen, riesgo y fecha de cada uno', 'Tu cartera guardada con tu correo', 'Mensaje listo para avisar a cada cliente', 'Descarga en Excel e impresión con tu logo'] }
];
const RECOMIENDA = { emprendedor: 'Mi negocio', empresa: 'Mi negocio', contador: 'Modo asesor', solo: 'Orientación' };

function Cta({ plan }) {
  const { ir, perfil, wizard, activarContador } = useApp(); // ir() ya cierra la hoja
  if (plan === 'Orientación') return <Boton variante="secundario" onClick={() => ir('regimen')}>Empezar gratis</Boton>;
  if (plan === 'Mi negocio') {
    return (
      <Boton onClick={() => {
        if (perfil.activo) ir('contador');
        else if (Object.keys(wizard.hechos).length && wizard.hechos.ventas_mes !== undefined) activarContador(wizard.hechos);
        else ir('contador');
      }}>{perfil.activo ? 'Ir a Mi negocio' : 'Activar gratis'}</Boton>
    );
  }
  return <Boton variante="secundario" onClick={() => ir('asesor')}>Abrir el modo asesor</Boton>;
}

export function PlanesContenido({ sinSelector }) {
  const [quien, setQuien] = useState(null);
  const reco = quien ? RECOMIENDA[quien] : null;
  return (
    <div className="grid gap-5">
      {!sinSelector && (
        <div className="grid gap-2">
          <p className="font-bold">¿Quién eres? Te recomiendo un plan.</p>
          <Segmentado envolver etiqueta="Quién eres" valor={quien} onCambio={setQuien}
            opciones={[['emprendedor', 'Tengo un negocio pequeño'], ['empresa', 'Tengo una empresa'], ['contador', 'Soy contador'], ['solo', 'Solo quiero saber mi régimen']]} />
        </div>
      )}
      {/* Las tarjetas se acomodan al espacio real (container query): 3 columnas si hay sitio,
          y si no, una debajo de otra con el título a la izquierda y la lista a la derecha. */}
      <div className="@container">
        <div className="grid gap-4 @4xl:grid-cols-3">
          {PLANES.map((p, i) => {
            const esReco = reco === p.nombre;
            const destacado = p.nombre === 'Mi negocio';
            return (
              <motion.div key={p.nombre} layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ ...resorte, delay: quien ? 0 : i * 0.06 }}
                className={cx('@container relative rounded-3xl border-2 p-5', esReco && '-order-1 @4xl:order-none',
                  esReco ? 'border-brand bg-surface' : destacado ? 'border-brand/30 bg-surface' : 'border-line bg-surface')}>
                <div className="grid h-full grid-rows-[auto_1fr] gap-3 @lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] @lg:grid-rows-1 @lg:gap-x-6">
                  <div className="grid content-start gap-2">
                    {esReco && <Chip tono="marca" className="justify-self-start">Recomendado para ti</Chip>}
                    {!esReco && destacado && <Chip tono="acento" className="justify-self-start">El más completo</Chip>}
                    <h3 className="text-2xl font-extrabold leading-tight">{p.nombre}</h3>
                    <p className="font-display text-lg font-extrabold leading-snug text-brand">{p.precio}</p>
                    <p className="text-sm text-ink-2">{p.para}</p>
                    <div className="mt-2 hidden @lg:block"><Cta plan={p.nombre} /></div>
                  </div>
                  <div className="flex flex-col gap-3">
                    <ul className="grid gap-2 text-[0.95rem] leading-snug">
                      {p.incluye.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-[1.1rem] shrink-0 text-ok" strokeWidth={2.5} aria-hidden="true" /><span>{x}</span></li>)}
                    </ul>
                    {p.luego && (
                      <details className="group border-t border-dashed border-line pt-2 text-sm text-ink-2">
                        <summary className="flex min-h-10 cursor-pointer items-center justify-between gap-2 font-bold [&::-webkit-details-marker]:hidden">Próximamente (aún no existe)<span className="text-lg transition-transform group-open:rotate-45" aria-hidden="true">+</span></summary>
                        <ul className="grid list-disc gap-1 pb-1 pl-5">{p.luego.map((x) => <li key={x}>{x}</li>)}</ul>
                      </details>
                    )}
                    <div className="mt-auto pt-1 @lg:hidden"><Cta plan={p.nombre} /></div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      <p className="text-sm text-ink-2">Hoy no se cobra nada. La orientación siempre será gratis.</p>
    </div>
  );
}
