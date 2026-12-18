'use client';
// Preguntar: respuestas solo con documentos de SUNAT y siempre con fuente (RF-06). Si ya hay un negocio, responde con sus números.
import { useEffect } from 'react';
import { agente, asistente, motor } from '@/lib/datos';
import { fechaCorta, nombrePeriodo, numero, soles } from '@/lib/util';
import Aprende from '@/lib/aprende';
import Contable from '@/lib/contable';
import Contador from '@/lib/contador';
import { useMemoria } from '@/lib/memoria';
import { useNegocio } from '@/lib/negocio';
import { Boton, Digitos, Tarjeta, Lista, useApp } from './ui';
import { Encabezado, Hero, Pantalla } from './Pantalla';
import Chat from './Chat';
import { completar, guardarEn, nueva } from './Anotar';
import { COMP, exacto, primerDia } from './Cuaderno';

const SUGERENCIAS = ['¿Qué régimen me conviene?', '¿Qué pasa si declaro tarde?', '¿Cuánto pago de impuesto en el RER?', '¿Cuánto IGV paga un restaurante?', '¿Cómo saco mi RUC?'];
const MIAS = ['¿Cuánto pago a SUNAT?', '¿Cuánto gané este mes?', '¿Quién me debe?', '¿Qué vendo más?', '¿Qué se me acaba?', '¿Cuándo vence mi declaración?'];
const ACCIONES = { regimen: { tipo: 'ir', vista: 'regimen', texto: 'Ver cuál me toca' } };

// Lo que SUNAT dice en general, con su fuente
function general(q) {
  const r = asistente.responder(q);
  return { intencion: r.encontrado ? 'conocimiento' : 'fuera', texto: r.texto, fuente: { texto: r.fuente, url: r.url }, acciones: r.accion && ACCIONES[r.accion] ? [ACCIONES[r.accion]] : [], opinion: r.encontrado ? r.id : null, parecidas: r.parecidas || [] };
}

export default function Preguntar() {
  const { perfil } = useApp();
  return perfil.activo ? <DelNegocio /> : <General />;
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

/* El contador del negocio. Si la frase cuenta una venta o una compra, la anota (con permiso);
 * si es una pregunta, contesta con sus números y, si no, con lo que dice SUNAT. */
function DelNegocio() {
  const { perfil, ir, aviso, setRiesgo, setWizard } = useApp();
  const { negocio, hoy, mesToca, atrasos, frase } = useNegocio();
  const [mensajes, setMensajes] = useMemoria('contador:chat', []); // solo en memoria
  const [dicho, setDicho] = useMemoria('contador:dicho', ''); // lo que escribió en el inicio
  const [, setDeclara] = useMemoria('contador:declara', null);
  const [, setVentas] = useMemoria('contador:ventas', 'mes');
  const [, setCompras] = useMemoria('contador:compras', 'mes');
  const mes = motor.mesCompleto(negocio, mesToca);

  // «Compré lana por 350 con factura» → una anotación lista para confirmar
  const leer = (q) => {
    if (/[¿?]|\b(cu[aá]nto|cu[aá]ndo|qu[eé])\b/i.test(q)) return null;
    const d = Aprende.frase(q, hoy);
    if (!d.monto || !d.tipo || !(d.monto > 0)) return null;
    const c = Contador.porCada(q), monto = c ? Math.round(c.cant * c.precio * 100) / 100 : d.monto;
    if (d.tipo === 'venta' && negocio.reg === 'NRUS' && d.comprobante === 'factura') delete d.comprobante; // el Nuevo RUS no da factura
    const { x, porque } = completar(perfil.cuentas, { ...nueva(d.tipo, d.fecha || hoy), ...(d.tipo === 'compra' ? { comprobante: 'ninguno' } : {}), ...d, nota: d.nota || '', monto: String(monto).replace('.', ',') }, { comprobante: d.comprobante });
    const falta = d.tipo === 'compra' && !x.gasto;
    const texto = (d.tipo === 'venta' ? 'Venta' : 'Compra') + ' de ' + exacto(monto) + (c ? ' (' + c.cant + ' × ' + exacto(c.precio) + ')' : '') + (x.nota ? ', «' + x.nota + '»' : '') + ', ' + (x.fecha === hoy ? 'de hoy' : 'del ' + fechaCorta(x.fecha)) + ', ' + COMP[x.comprobante].toLowerCase() + (x.debe ? (d.tipo === 'venta' ? ', te lo deben' : ', lo debes') : '') + (x.gasto && d.tipo === 'compra' ? ', en ' + Contable.GASTOS[x.gasto].toLowerCase() : '') + '. ';
    return { intencion: 'anotar', texto: texto + (falta ? '¿En qué fue? La próxima vez ya lo sé.' : '¿La anoto?' + (porque ? ' ' + porque : '')),
      acciones: (falta ? Object.entries(Contable.GASTOS).map(([g, t]) => ({ tipo: 'anotar', x: { ...x, gasto: g }, texto: t })) : [{ tipo: 'anotar', x, texto: 'Sí, anótala' }]).concat({ tipo: 'dejar', texto: 'No' }) };
  };

  const preguntar = (q, p = perfil) => {
    const propia = leer(q) || Contador.responder(q, { motor, negocio, docs: perfil.docs, productos: perfil.productos, hoy, soles });
    let resp = propia;
    if (!resp) {
      const r = agente.responder(q, { perfil: p, hoy, totales: mes && mes.totales, periodo: nombrePeriodo(mesToca), clave: mesToca, regimenPago: negocio.reg, atrasos });
      resp = r.intencion === 'conocimiento' || r.intencion === 'fuera' ? general(q) : r;
    }
    setMensajes((m) => [...m, { id: Date.now() + Math.random(), yo: q, resp }]);
  };
  useEffect(() => { if (dicho) { setDicho(''); preguntar(dicho); } }, []);

  const contestar = (m, texto) => setMensajes((l) => l.map((x) => (x.id === m.id ? { ...x, resp: { intencion: 'negocio', texto, acciones: [] } } : x)));
  const anotar = (m, x) => {
    const monto = numero(x.monto), raro = Aprende.raro(perfil.cuentas, x.tipo, monto);
    if (x.fecha > hoy || x.fecha < primerDia(hoy)) { contestar(m, 'Esa fecha no la puedo anotar. Dime una de los últimos 12 meses.'); return; }
    if (raro && !window.confirm(exacto(monto) + ' es mucho más que lo de siempre (cerca de ' + exacto(raro.usual) + '). ¿Está bien?')) return;
    const e = { id: Date.now() + Math.random(), tipo: x.tipo, comprobante: x.comprobante, monto, nota: x.nota.trim().slice(0, 40), fecha: x.fecha, ...(x.debe ? { debe: true } : {}), ...(x.tipo === 'compra' && x.gasto ? { gasto: x.gasto } : {}) };
    perfil.actualizar((p) => guardarEn(p, e));
    contestar(m, 'Anotada: ' + (x.tipo === 'venta' ? 'venta' : 'compra') + ' de ' + exacto(monto) + (x.nota ? ', «' + x.nota + '»' : '') + '.');
    aviso('Anotada');
  };
  const accion = (a, m, i) => {
    if (a.tipo === 'digito') return <div key={i} className="w-full"><Digitos valor={perfil.digito} onElegir={(d) => { perfil.actualizar({ digito: d }); preguntar(m.yo, { ...perfil, digito: d }); }} /></div>;
    const hacer = () => {
      if (a.tipo === 'anotar') { anotar(m, a.x); return; }
      if (a.tipo === 'dejar') { contestar(m, 'Está bien, no anoté nada.'); return; }
      const [vista, parte] = a.vista.split(':');
      if (vista === 'pago') { setDeclara(mesToca); ir('declarar'); return; }
      if (vista === 'ventas') setVentas(parte || 'mes');
      if (vista === 'compras') setCompras(parte || 'mes');
      if (vista === 'riesgo') setRiesgo({ regimen: negocio.reg, ventas: String(!mes ? perfil.hechos.ventas_mes ?? '' : negocio.reg === 'NRUS' ? mes.totales.ventas : Math.round(mes.borrador.liquidacion.baseVentas)), crec: '' });
      if (vista === 'regimen') setWizard({ hechos: { ...perfil.hechos }, orden: Object.keys(perfil.hechos), dir: 1 });
      ir(vista);
    };
    return a.tipo === 'guia' ? null : <Boton key={i} variante={a.tipo === 'anotar' && m.resp.acciones.length === 2 ? 'primario' : 'suave'} chico ancho={false} className="min-h-11" onClick={hacer}>{a.texto}</Boton>;
  };
  return (
    <div className="mx-auto grid max-w-3xl grid-cols-1 gap-5">
      <Encabezado titulo="Tu contador" texto="Cuéntale una venta o una compra, o pregúntale por tu negocio." />
      <Tarjeta><Chat mensajes={mensajes} onPreguntar={(q) => preguntar(q)} sugerencias={MIAS} placeholder="Compré lana por 350" accion={accion}
        saludo={<><p><strong>{frase.titulo}.</strong> {frase.texto}</p><p className="text-sm text-ink-2">Anoto solo si me dices que sí. Aprendo de tus ventas y compras, en tu dispositivo.</p></>} /></Tarjeta>
    </div>
  );
}
