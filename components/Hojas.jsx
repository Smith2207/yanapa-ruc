'use client';
// Contenido de las hojas: detalle de un régimen y guía para sacar el RUC.
import { useState } from 'react';
import { motion } from 'motion/react';
import { motor, reglas, guia } from '@/lib/datos';
import { Boton, Casilla, Chip, Fuente, Segmentado, suave, useApp } from './ui';
import { Animacion } from './Animacion';

export function DetalleRegimen({ clave, estado }) {
  const { cerrar } = useApp();
  const f = motor.ficha(clave);
  const paso = motor.escalera.find((p) => p.clave === clave);
  const c = reglas.regimenes[clave === 'RER' ? 'RER_RMT' : clave].comprobantes;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        {estado === 'recomendado' && <Chip tono="ok">Te corresponde</Chip>}
        {estado === 'no' && <Chip tono="peligro">Descartado para tu caso</Chip>}
        <Chip tono="marca">Límite al año: {paso.limite.replace('Sin tope', 'sin tope')}</Chip>
      </div>
      {f.filas.concat([{ titulo: 'Comprobantes', texto: c.texto }]).map((x, i) => (
        <motion.div key={x.titulo} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ ...suave, delay: i * 0.05 }} className="rounded-2xl bg-surface-2 px-4 py-3">
          <strong className="block">{x.titulo}</strong>{x.texto}
        </motion.div>
      ))}
      <Fuente fuente={f.norma} />
      <Boton variante="secundario" onClick={cerrar}>Cerrar</Boton>
    </div>
  );
}

export function Guia() {
  const { cerrar, ir } = useApp();
  const [marcados, setMarcados] = useState({});
  const [grupo, setGrupo] = useState(guia.grupos[0].id);
  const total = guia.grupos.reduce((n, g) => n + g.items.length, 0);
  const hechos = Object.values(marcados).filter(Boolean).length;
  const g = guia.grupos.find((x) => x.id === grupo);
  // La animación cuenta el trámite; debajo queda solo la lista para marcar, un grupo a la vez.
  return (
    <div className="grid gap-4">
      <Animacion id="ruc" enHoja />
      <div className="grid gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-bold" aria-live="polite">Tu avance: {hechos} de {total}</p>
          <button type="button" onClick={() => { cerrar(); ir('regimen'); }} className="text-sm font-bold text-brand underline-offset-4 hover:underline cursor-pointer">¿Aún sin régimen?</button>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <motion.div className="h-full rounded-full bg-ok-solid" animate={{ width: (hechos / total) * 100 + '%' }} transition={suave} />
        </div>
      </div>
      <Segmentado etiqueta="Pasos" valor={grupo} onCambio={setGrupo}
        opciones={guia.grupos.map((x) => {
          const n = x.items.filter((_, i) => marcados[x.id + i]).length;
          return [x.id, x.corto + ' ' + n + '/' + x.items.length];
        })} />
      <motion.div key={grupo} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={suave} className="grid gap-2">
        <h3 className="sr-only">{g.titulo}</h3>
        {g.items.map((it, i) => {
          const k = g.id + i;
          return <Casilla key={k} checked={!!marcados[k]} onChange={(v) => setMarcados((m) => ({ ...m, [k]: v }))}>{it}</Casilla>;
        })}
      </motion.div>
      <p className="text-sm text-ink-2">{guia.despues}</p>
      <Fuente fuente={guia.fuente} />
      <Boton variante="secundario" onClick={cerrar}>Cerrar</Boton>
    </div>
  );
}
