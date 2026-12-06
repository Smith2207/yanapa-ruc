'use client';
// 4. Preguntar: respuestas solo con documentos de SUNAT y siempre con fuente (RF-06).
import { useState } from 'react';
import { asistente } from '@/lib/datos';
import { Tarjeta, Lista } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Chat from './Chat';

const SUGERENCIAS = ['¿Qué comprobantes emite el Nuevo RUS?', '¿Cuánto pago de impuesto en el RER?', '¿Cuánto vale la UIT en 2026?', '¿Una empresa SAC puede estar en el Nuevo RUS?', '¿Qué es la categoría especial del Nuevo RUS?', '¿Cómo saco mi RUC?'];

export default function Preguntar() {
  const [mensajes, setMensajes] = useState([]); // solo en memoria: se pierde al cerrar la página
  const preguntar = (q) => {
    const r = asistente.responder(q);
    setMensajes((m) => [...m, { id: Date.now(), yo: q, resp: { intencion: r.encontrado ? 'conocimiento' : 'fuera', texto: r.texto, fuente: { texto: r.fuente, url: r.url } } }]);
  };
  return (
    <Pantalla hero={<Hero compacto titulo="Pregunta lo que quieras saber" texto="Respondo solo con documentos de SUNAT y siempre te digo la fuente. Si no tengo la información, te lo digo." animacion="preguntar" />}>
      <Lista className="grid gap-5">
        <Tarjeta>
          <Chat mensajes={mensajes} onPreguntar={preguntar} sugerencias={SUGERENCIAS} placeholder="Escribe tu pregunta" accion={() => null} />
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}
