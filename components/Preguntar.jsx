'use client';
// Preguntar: respuestas solo con documentos de SUNAT y siempre con fuente (RF-06). Si ya hay un negocio, responde con sus números.
import { agente, asistente, motor } from '@/lib/datos';
import { nombrePeriodo } from '@/lib/util';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Digitos, Tarjeta, Lista, useApp } from './ui';
import { Encabezado, Hero, Pantalla } from './Pantalla';
import Chat from './Chat';

const SUGERENCIAS = ['¿Qué régimen me conviene?', '¿Qué pasa si declaro tarde?', '¿Cuánto pago de impuesto en el RER?', '¿Cuánto IGV paga un restaurante?', '¿Cómo saco mi RUC?'];
const MIAS = ['¿Cuánto pago este mes?', '¿Cuándo vence mi declaración?', '¿Me estoy pasando del límite?', '¿Qué pasa si declaro tarde?'];
const ACCIONES = { regimen: { tipo: 'ir', vista: 'regimen', texto: 'Ver cuál me toca' } };

// Lo que SUNAT dice en general, con su fuente
function general(q) {
  const r = asistente.responder(q);
  return { intencion: r.encontrado ? 'conocimiento' : 'fuera', texto: r.texto, fuente: { texto: r.fuente, url: r.url }, acciones: r.accion && ACCIONES[r.accion] ? [ACCIONES[r.accion]] : [], opinion: r.encontrado ? r.id : null, parecidas: r.parecidas || [] };
}

export default function Preguntar() {
  const { perfil } = useApp();
  return perfil.activo && !perfil.configurando ? <DelNegocio /> : <General />;
}

function General() {
  const { ir } = useApp();
  const [mensajes, setMensajes] = useMemoria('preguntas', []); // solo en memoria: se pierde al cerrar la página
  const preguntar = (q) => setMensajes((m) => [...m, { id: Date.now(), yo: q, resp: general(q) }]);
  return (
    <Pantalla hero={<Hero compacto titulo="Pregunta lo que quieras saber" texto="Respondo con lo que dice SUNAT." animacion="preguntar" />}>
      <Lista className="grid gap-5">
        <Tarjeta>
          <Chat mensajes={mensajes} onPreguntar={preguntar} sugerencias={SUGERENCIAS} placeholder="Escribe tu pregunta" accion={(a, m, i) => <Boton key={i} chico ancho={false} variante="suave" onClick={() => ir(a.vista)}>{a.texto}</Boton>} />
        </Tarjeta>
      </Lista>
    </Pantalla>
  );
}

function DelNegocio() {
  const { perfil, ir, setRiesgo, setWizard } = useApp();
  const { negocio, hoy, mesToca, atrasos } = useNegocio();
  const [mensajes, setMensajes] = useMemoria('contador:chat', []); // solo en memoria
  const [, setDeclara] = useMemoria('contador:declara', null);
  const mes = motor.mesCompleto(negocio, mesToca);
  const preguntar = (q, p = perfil) => {
    const r = agente.responder(q, { perfil: p, hoy, totales: mes && mes.totales, periodo: nombrePeriodo(mesToca), clave: mesToca, regimenPago: negocio.reg, atrasos });
    const resp = r.intencion === 'conocimiento' || r.intencion === 'fuera' ? general(q) : r;
    setMensajes((m) => [...m, { id: Date.now(), yo: q, resp }]);
  };
  const accion = (a, m, i) => {
    if (a.tipo === 'digito') return <div key={i} className="w-full"><Digitos valor={perfil.digito} onElegir={(d) => { perfil.actualizar({ digito: d }); preguntar(m.yo, { ...perfil, digito: d }); }} /></div>;
    const hacer = () => {
      if (a.vista === 'pago') { setDeclara(mesToca); ir('declarar'); return; }
      if (a.vista === 'riesgo') setRiesgo({ regimen: negocio.reg, ventas: String(!mes ? perfil.hechos.ventas_mes ?? '' : negocio.reg === 'NRUS' ? mes.totales.ventas : Math.round(mes.borrador.liquidacion.baseVentas)), crec: '' });
      if (a.vista === 'regimen') setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 });
      ir(a.vista);
    };
    return a.tipo === 'guia' ? null : <Boton key={i} variante="suave" chico ancho={false} onClick={hacer}>{a.texto}</Boton>;
  };
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-5">
      <Encabezado titulo="Pregunta" texto="Respondo con tus números y con lo que dice SUNAT." />
      <Tarjeta><Chat mensajes={mensajes} onPreguntar={(q) => preguntar(q)} sugerencias={MIAS} placeholder="Escribe tu pregunta" accion={accion} /></Tarjeta>
    </div>
  );
}
