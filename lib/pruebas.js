/* Yanapa RUC · pruebas con respuesta conocida
 *
 * Las mismas comprobaciones corren en dos lugares: en la terminal (tests/run-tests.js)
 * y en vivo dentro de la app (pantalla /ia, botón "Correr las pruebas").
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaPruebas = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Contesta solo lo que el motor pregunta; lo opcional que el caso no dice se contesta "no sé"
  function entrevistar(motor, negocio) {
    const hechos = {}, preguntadas = [];
    for (let i = 0; i < 20; i++) {
      const r = motor.inferir(hechos);
      if (r.estado === 'completo') return { r: r, preguntadas: preguntadas, hechos: hechos };
      preguntadas.push(r.hecho);
      if (negocio[r.hecho] !== undefined) hechos[r.hecho] = negocio[r.hecho];
      else if (r.opcional) hechos[r.hecho] = null;
      else throw new Error('falta el dato ' + r.hecho);
    }
    throw new Error('no terminó de preguntar');
  }

  /* Segunda versión de la respuesta, escrita directo del cuadro de SUNAT (gob.pe/280) sin leer reglas.json.
   * Sirve para comparar: si las dos coinciden, es difícil que ambas estén mal de la misma forma. */
  function segunCuadro(n) {
    const ventas = n.ventas_mes * 12, compras = n.compras_mes * 12;
    if (n.tipo_persona === 'natural' && n.pide_factura === 'no' && n.ventas_mes <= 8000 && n.compras_mes <= 8000 && n.activos_fijos <= 70000) return 'NRUS';
    if (ventas <= 525000 && compras <= 525000 && n.activos_fijos <= 126000 && n.trabajadores <= 10) return 'RER_RMT';
    return ventas > 1700 * 5500 ? 'RG' : 'RMT';
  }

  // Todas las combinaciones de estos valores; muchos están justo en el límite, donde es más fácil fallar
  const VALORES = {
    tipo_persona: ['natural', 'juridica'],
    ventas_mes: [0, 500, 4999, 5000, 5001, 7999, 8000, 8001, 12000, 30000, 43749, 43750, 43751, 80000, 300000, 779166, 779167, 900000],
    compras_mes: [0, 5000, 8000, 8001, 43750, 43751, 90000],
    pide_factura: ['si', 'no'],
    activos_fijos: [0, 70000, 70001, 126000, 126001],
    trabajadores: [1, 10, 11]
  };
  function negocios() {
    return Object.keys(VALORES).reduce(function (lista, k) {
      const salida = [];
      lista.forEach(function (n) { VALORES[k].forEach(function (v) { const x = Object.assign({}, n); x[k] = v; salida.push(x); }); });
      return salida;
    }, [{}]);
  }

  function crearPruebas(Y, motor, cronograma, asistente, casos) {
    function item(titulo, ok, detalle) { return { titulo: titulo, ok: !!ok, detalle: detalle || '' }; }

    function regimen() {
      return casos.regimen.map(function (c) {
        const r = entrevistar(motor, c.hechos).r;
        const ok = r.regimen === c.espera && (!c.categoria || (r.categoria === c.categoria && r.cuota === c.cuota));
        return item(c.titulo + ': ' + c.detalle, ok, r.nombre);
      });
    }
    function riesgo() {
      return casos.riesgo.map(function (c) {
        const r = Y.riesgoDifuso(c.ventas, motor.limiteMensual(c.regimen).mensual, c.crecimiento);
        return item(c.titulo + ': ' + c.detalle, r.nivel === c.espera, 'Riesgo ' + r.nivel);
      });
    }
    function fechas() {
      const lista = [];
      Object.keys(casos.cronograma).forEach(function (periodo) {
        const bien = casos.cronograma[periodo].filter(function (f, d) { return cronograma.fecha(d, periodo) === f; }).length;
        lista.push(item('Período ' + periodo + ', los 10 dígitos', bien === 10, bien + ' de 10'));
      });
      return lista;
    }
    function preguntas() {
      return casos.preguntas.map(function (p) {
        const r = asistente.responder(p[0]);
        return item(p[0], r.encontrado && r.id === p[1] && /^https:/.test(r.url), r.fuente);
      });
    }
    function fuera() {
      return casos.fueraDeTema.map(function (q) {
        const r = asistente.responder(q);
        return item(q, !r.encontrado, r.encontrado ? 'Respondió' : 'Dijo que no tiene esa información');
      });
    }
    // Cuenta acertadas, equivocadas y "no sé" en preguntas que no se usaron al construir la app
    function medir(grupo) {
      const c = { bien: 0, mal: 0, nose: 0, total: grupo.preguntas.length, rechaza: 0, fuera: grupo.fuera.length };
      grupo.preguntas.forEach(function (p) {
        const r = asistente.responder(p[0]);
        if (!r.encontrado) c.nose++; else if (p[1].indexOf(r.id) >= 0) c.bien++; else c.mal++;
      });
      grupo.fuera.forEach(function (q) { if (!asistente.responder(q).encontrado) c.rechaza++; });
      return c;
    }
    // Compara el sistema experto con el cuadro de SUNAT en miles de negocios inventados
    function barrido() {
      const lista = negocios();
      let iguales = 0, preguntasHechas = 0, primera = null;
      lista.forEach(function (n) {
        const e = entrevistar(motor, n);
        preguntasHechas += e.preguntadas.length;
        if (e.r.regimen === segunCuadro(n)) iguales++;
        else if (!primera) primera = { negocio: n, motor: e.r.regimen, cuadro: segunCuadro(n) };
      });
      return { total: lista.length, iguales: iguales, promedio: preguntasHechas / lista.length, primera: primera };
    }
    return {
      grupos: [
        { id: 'regimen', titulo: 'Régimen: los casos de la propuesta', correr: regimen },
        { id: 'riesgo', titulo: 'Riesgo con lógica difusa', correr: riesgo },
        { id: 'fechas', titulo: 'Fechas contra el cronograma oficial', correr: fechas },
        { id: 'preguntas', titulo: 'Preguntas con fuente de SUNAT', correr: preguntas },
        { id: 'fuera', titulo: 'Preguntas fuera de tema, deben rechazarse', correr: fuera }
      ],
      medir: medir,
      barrido: barrido
    };
  }

  return { crearPruebas: crearPruebas, entrevistar: entrevistar, segunCuadro: segunCuadro };
});
