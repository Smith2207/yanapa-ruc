'use client';
// Planes: la orientación es gratis siempre; Mi contador y el modo asesor son gratis durante el piloto.
import { useState } from 'react';
import { motion } from 'motion/react';
import { Boton, Chip, Segmentado, cx, resorte, useApp } from './ui';
import { Check } from 'lucide-react';

export const PLANES = [
  { nombre: 'Orientación', precio: 'Gratis, siempre', para: 'Para cualquier emprendedor',
    incluye: ['Qué régimen te corresponde y por qué', 'Qué comprobantes emitir', 'Riesgo de pasar el límite', 'Fechas con aviso en tu calendario', 'Preguntas con fuente oficial', 'Guía para sacar tu RUC'] },
  { nombre: 'Mi contador', precio: 'Gratis durante el piloto', para: 'Para quien quiere que lo acompañen cada mes',
    incluye: ['Piloto automático: registras ventas y compras y tu declaración sale lista', 'Cuánto pagar cada mes, con códigos de tributo', 'Tareas del mes con fecha límite', 'Historial de tus meses pagados', 'Respuestas con tus números'],
    luego: ['Avisos por WhatsApp o correo', 'Leer tus comprobantes electrónicos', 'Presentar la declaración por ti con autorización formal', 'Un contador humano para casos difíciles'] },
  { nombre: 'Modo asesor', precio: 'Gratis durante el piloto', para: 'Para contadores, municipalidades y cámaras de comercio',
    incluye: ['Hasta 40 negocios a la vez', 'Régimen, riesgo y fecha de cada uno', 'Descarga en Excel e impresión'],
    luego: ['Guardar la cartera con una cuenta', 'Avisos a tus clientes', 'Tu logo en los reportes'] }
];
const RECOMIENDA = { emprendedor: 'Mi contador', empresa: 'Mi contador', contador: 'Modo asesor', solo: 'Orientación' };

function Cta({ plan }) {
  const { ir, cerrar, perfil, wizard, activarContador } = useApp();
  if (plan === 'Orientación') return <Boton variante="secundario" onClick={() => { cerrar(); ir('regimen'); }}>Empezar gratis</Boton>;
  if (plan === 'Mi contador') {
    return (
      <Boton onClick={() => {
        cerrar();
        if (perfil.activo) ir('contador');
        else if (Object.keys(wizard.hechos).length && wizard.hechos.ventas_mes !== undefined) activarContador(wizard.hechos);
        else ir('contador');
      }}>{perfil.activo ? 'Ir a Mi contador' : 'Activar gratis'}</Boton>
    );
  }
  return <Boton variante="secundario" onClick={() => { cerrar(); ir('asesor'); }}>Abrir el modo asesor</Boton>;
}

export function PlanesContenido({ sinSelector }) {
  const [quien, setQuien] = useState(null);
  const reco = quien ? RECOMIENDA[quien] : null;
  return (
    <div className="grid gap-5">
      {!sinSelector && (
        <div className="grid gap-2">
          <p className="text-ink-2">La orientación es gratis para todos. Si quieres que te acompañemos cada mes, activa Mi contador. Hoy todo es gratis durante el piloto.</p>
          <p className="font-bold">¿Quién eres? Te recomendamos un plan.</p>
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
            const destacado = p.nombre === 'Mi contador';
            return (
              <motion.div key={p.nombre} layout initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: esReco ? -4 : 0, scale: esReco ? 1.01 : 1 }} transition={{ ...resorte, delay: quien ? 0 : i * 0.06 }}
                className={cx('@container relative rounded-3xl border-2 p-5',
                  esReco ? 'border-brand bg-surface shadow-[0_20px_40px_-20px_rgb(29_78_216/0.5)]' : destacado ? 'border-brand/30 bg-gradient-to-b from-brand-soft/60 to-surface' : 'border-line bg-surface')}>
                <div className="grid content-start gap-3 @lg:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] @lg:gap-x-6">
                  <div className="grid content-start gap-2">
                    {esReco && <Chip tono="marca" className="justify-self-start">Recomendado para ti</Chip>}
                    {!esReco && destacado && <Chip tono="acento" className="justify-self-start">El más completo</Chip>}
                    <h3 className="text-2xl font-extrabold leading-tight">{p.nombre}</h3>
                    <p className="font-display text-lg font-extrabold leading-snug text-brand">{p.precio}</p>
                    <p className="text-sm text-ink-2">{p.para}</p>
                    <div className="mt-2 hidden @lg:block"><Cta plan={p.nombre} /></div>
                  </div>
                  <div className="grid content-start gap-3">
                    <ul className="grid gap-2 text-[0.95rem] leading-snug">
                      {p.incluye.map((x) => <li key={x} className="flex gap-2"><Check className="mt-0.5 size-[1.1rem] shrink-0 text-ok" strokeWidth={2.5} aria-hidden="true" /><span>{x}</span></li>)}
                    </ul>
                    {p.luego && (
                      <div className="grid gap-1 border-t border-dashed border-line pt-3 text-sm text-ink-2">
                        <p className="font-bold">Próximamente (aún no existe):</p>
                        <ul className="grid list-disc gap-1 pl-5">{p.luego.map((x) => <li key={x}>{x}</li>)}</ul>
                      </div>
                    )}
                    <div className="mt-1 @lg:hidden"><Cta plan={p.nombre} /></div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
      <p className="text-sm text-ink-2">Hoy no se cobra nada. Si algún día hay un plan de pago, la orientación básica seguirá siendo gratis.</p>
    </div>
  );
}
