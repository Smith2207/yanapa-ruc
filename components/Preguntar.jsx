'use client';
// 4. Preguntar: respuestas solo con documentos de SUNAT y siempre con fuente (RF-06).
import { asistente } from '@/lib/datos';
import { useMemoria } from '@/lib/memoria';
import { Boton, Tarjeta, Lista, useApp } from './ui';
import { Hero, Pantalla } from './Pantalla';
import Chat from './Chat';

const SUGERENCIAS = ['¿Qué régimen me conviene?', '¿Qué pasa si declaro tarde?', '¿Cuánto pago de impuesto en el RER?', '¿Cuánto IGV paga un restaurante?', '¿Cómo saco mi RUC?'];

const ACCIONES = { regimen: { tipo: 'ir', vista: 'regimen', texto: 'Ver cuál me toca' } };

export default function Preguntar() {
  const { ir } = useApp();
  const [mensajes, setMensajes] = useMemoria('preguntas', []); // solo en memoria: se pierde al cerrar la página
  const preguntar = (q) => {
    const r = asistente.responder(q);
    setMensajes((m) => [...m, { id: Date.now(), yo: q, resp: { intencion: r.encontrado ? 'conocimiento' : 'fuera', texto: r.texto, fuente: { texto: r.fuente, url: r.url }, acciones: r.accion && ACCIONES[r.accion] ? [ACCIONES[r.accion]] : [], opinion: r.encontrado ? r.id : null, parecidas: r.parecidas || [] } }]);
  };
  return (
    <Pantalla hero={<Hero compacto titulo="Pregunta lo que quieras saber" texto="Respondo con fuentes de SUNAT." animacion="preguntar" />}>
      <Lista className="grid gap-5">
        <Tarjeta>
          <Chat mensajes={mensajes} onPreguntar={preguntar} sugerencias={SUGERENCIAS} placeholder="Escribe tu pregunta" accion={(a, m, i) => <Boton key={i} chico ancho={false} variante="suave" onClick={() => ir(a.vista)}>{a.texto}</Boton>} />
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}
