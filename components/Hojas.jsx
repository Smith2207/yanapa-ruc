'use client';
// Contenido de las hojas: detalle de un régimen y guía para sacar el RUC.
import { useState } from 'react';
import { motion } from 'motion/react';
import { motor, reglas, guia } from '@/lib/datos';
import { Boton, Casilla, Chip, Fuente, suave, useApp } from './ui';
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
  const { cerrar } = useApp();
  const [marcados, setMarcados] = useState({});
  const total = guia.grupos.reduce((n, g) => n + g.items.length, 0);
  const hechos = Object.values(marcados).filter(Boolean).length;
  return (
    <div className="grid gap-5">
      <Animacion id="ruc" enHoja />
      <p>{guia.intro}</p>
      <div className="grid gap-2">
        <p className="font-bold" aria-live="polite">{hechos} de {total} pasos marcados</p>
        <div className="h-2.5 overflow-hidden rounded-full bg-surface-2" aria-hidden="true">
          <motion.div className="h-full rounded-full bg-ok-solid" animate={{ width: (hechos / total) * 100 + '%' }} transition={suave} />
        </div>
      </div>
      {guia.grupos.map((g) => (
        <div key={g.id} className="grid gap-2">
          <h3 className="text-lg font-extrabold">{g.titulo}</h3>
          {g.items.map((it, i) => {
            const k = g.id + i;
            return <Casilla key={k} checked={!!marcados[k]} onChange={(v) => setMarcados((m) => ({ ...m, [k]: v }))}>{it}</Casilla>;
          })}
        </div>
      ))}
      <p>{guia.despues}</p>
      <Fuente fuente={guia.fuente} />
      <Boton variante="secundario" onClick={cerrar}>Cerrar</Boton>
    </div>
  );
}
