/* Yanapa RUC · lo que cuentan las animaciones
 *
 * Cada pantalla es un cuento corto: la bodega de Rosa, en Puno, o el taller de Julio, en Juliaca.
 * Cada frase lleva su tono (ver lib/voz.js). Los montos y plazos salen del motor, para que el cuento
 * no se quede con un número viejo si cambian las reglas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaGuiones = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const ROSA = { tipo_persona: 'natural', ventas_mes: 6000, pide_factura: 'no', compras_mes: 3000, activos_fijos: 5000 };
  const ROSA_CRECE = { ventas: 6240, crece: 6 };
  const JULIO = { regimen: 'RER', ventas: 11800, comprasConFactura: 4720 };

  function crearGuiones(motor, Y) {
    const soles = Y.soles;
    const cuota = motor.evaluar(ROSA).cuota;
    const limite = motor.limiteMensual('NRUS').mensual;
    const riesgo = Y.riesgoDifuso(ROSA_CRECE.ventas, limite, ROSA_CRECE.crece);
    const julio = motor.liquidar(JULIO.regimen, JULIO);

    return {
      regimen: { titulo: '¿Qué régimen me toca?', escenas: [
        [['alegre', '¡Hola! Te voy a contar algo.'], ['cuenta', 'Rosa tiene una bodega en Puno, y le va muy bien.']],
        [['calma', 'Pero una noche, sacando cuentas, se preguntó…'], ['sube', '¿Y a mí, qué régimen me toca?'], ['cuenta', 'Es que hay cuatro, y cada uno tiene su límite de ventas.']],
        [['alegre', '¡Tranquila, Rosa! Son unas pocas preguntas.'], ['sube', '¿Cuánto vendes? ¿Te piden factura?'], ['calma', 'Y si algo no lo sabes, lo saltas.']],
        [['alegre', '¡Y listo! A Rosa le toca el Nuevo RUS.'], ['dato', 'Da boletas, y paga una cuota fija de ' + soles(cuota) + ' al mes.']],
        [['calma', '¿Y sus datos? Se quedan con ella, en su celular.'], ['alegre', '¡Es gratis, y funciona hasta sin señal!'], ['sube', '¿Vemos cuál te toca a ti?']]
      ] },
      riesgo: { titulo: '¿Me paso del límite?', escenas: [
        [['alegre', '¡A Rosa le va cada mes mejor!'], ['ojo', 'Pero ojo… en el Nuevo RUS el límite es ' + soles(limite) + ' al mes.']],
        [['cuenta', 'Yanapa mira cuánto usa del límite y qué tan rápido crece.'], ['dato', 'Ya usa el ' + Math.round(riesgo.usoPct) + '\u00a0%, y crece ' + ROSA_CRECE.crece + '\u00a0% cada mes.']],
        [['sube', '¿Y cuándo lo pasaría?'], ['ojo', 'Si sigue así… en unos ' + riesgo.meses + ' meses.']],
        [['calma', 'Rosa no se asusta: se prepara con tiempo.'], ['cuenta', 'Guarda sus facturas, compara y consulta.'], ['alegre', '¡Y cambia de régimen sin sustos!']]
      ] },
      fechas: { titulo: 'Tus fechas de pago', escenas: [
        [['sube', '¿Y cuándo le toca pagar a Rosa?'], ['cuenta', 'No hace falta su RUC completo, solo el último número.'], ['dato', 'El suyo termina en 7.']],
        [['cuenta', 'Yanapa lo busca en el cronograma de SUNAT…'], ['alegre', '¡y le marca el día exacto!']],
        [['calma', 'Un día antes, su calendario le avisa.'], ['cuenta', 'Rosa declara y paga a tiempo.'], ['alegre', '¡Y chau multas!']]
      ] },
      preguntar: { titulo: 'Pregunta sin miedo', escenas: [
        [['cuenta', 'Un día, un cliente le pidió factura a Rosa.'], ['sube', '¿Puedo darla, si estoy en el Nuevo RUS?'], ['ojo', 'No… ahí solo das boletas y tickets.']],
        [['sube', '¿Y quién lo dice?'], ['dato', 'Lo dice SUNAT, y Yanapa te muestra el documento.']],
        [['cuenta', 'Y si le preguntas quién gana el partido…'], ['calma', 'te dice la verdad: eso no lo sabe.'], ['alegre', '¡Porque Yanapa nunca inventa!']]
      ] },
      contador: { titulo: 'Mi contador (opcional)', escenas: [
        [['cuenta', 'Julio tiene un taller en Juliaca.'], ['ojo', 'Y cada fin de mes… ¡uy, cuánto papel!'], ['alegre', '¡Ahora solo anota lo que vendió y lo que compró!']],
        [['cuenta', 'Yanapa saca la cuenta por él.'], ['cuenta', 'IGV de sus ventas, menos el de sus compras, más la renta.'], ['dato', 'Este mes le salen ' + soles(julio.total) + '.']],
        [['sube', '¿Y la declaración?'], ['alegre', '¡Ya está armada! Julio la revisa y copia los montos.']],
        [['cuenta', 'Entra a SUNAT con su clave, declara y paga.'], ['ojo', 'Esa clave, Yanapa nunca se la pide.'], ['alegre', '¡Y Julio duerme tranquilo!']]
      ] },
      ruc: { titulo: 'Sacar tu RUC', escenas: [
        [['alegre', '¡Vamos a sacar tu RUC! Es más fácil de lo que parece.'], ['dato', 'Son 11 dígitos, y con ellos SUNAT te reconoce.']],
        [['cuenta', 'Primero, junta tus cosas: tu DNI, tu celular y tu correo.'], ['calma', 'Y ten claro dónde, en qué, con qué régimen y cuándo empiezas.']],
        [['sube', '¿Lo hacemos por internet?'], ['cuenta', 'Entra a Sunat Virtual con tu DNI.'], ['dato', 'En la App Personas SUNAT escanea el QR y valida tu huella.']],
        [['cuenta', 'Creas tu Clave SOL.'], ['ojo', 'Es como la llave de tu casa… no se la des a nadie.'], ['alegre', '¡Y la constancia llega a tu correo!']],
        [['sube', '¿Prefieres ir en persona?'], ['cuenta', 'Lleva tu DNI y el Formulario 2119 a un centro de SUNAT.']],
        [['alegre', '¡Listo, ya tienes tu RUC!'], ['calma', 'Mira su último número: con él sabrás cuándo te toca declarar.']]
      ] }
    };
  }

  /* ---------- con tus datos ----------
   * El botón «Escuchar» cuenta tu resultado, tu mes, tu fecha y tus tareas de la misma forma que los cuentos.
   * Solo lo dice una voz del propio dispositivo (ver Escuchar en components/ui.jsx). */
  const EL = { NRUS: 'el Nuevo RUS', RER: 'el RER', RMT: 'el RMT', RG: 'el Régimen General', RER_RMT: 'el RER o el RMT' };

  function crearRelatos(Y) {
    const soles = Y.soles;
    return {
      // r: lo que devuelve el sistema experto
      resultado: function (r) {
        const f = [['alegre', '¡Listo! Te toca ' + EL[r.regimen] + '.']];
        r.explicacion.filter(function (e) { return e.hecho !== 'regimen'; }).forEach(function (e, i) { f.push([i % 2 ? 'dato' : 'cuenta', e.texto]); });
        if (r.cuota != null) f.push(['alegre', '¡Pagas una cuota fija de ' + soles(r.cuota) + ' al mes!']);
        f.push(['sube', '¿Y qué comprobantes das?'], ['cuenta', r.comprobantes.texto]);
        if (r.comparacion) f.push(['dato', 'De renta, cada mes serían ' + soles(r.comparacion.rerMes) + ' en el RER, o ' + soles(r.comparacion.rmtAdelantoMes) + ' en el RMT.']);
        if (r.noVerificado.length) f.push(['ojo', 'Ojo… te faltó contestar algo, y eso podría cambiar el resultado.']);
        f.push(['calma', 'La decisión es tuya, o de tu contador.']);
        return f;
      },
      // d: { reg, mes, totales, borrador, hasta, vencido, pagado }
      mes: function (d) {
        const t = d.totales, b = d.borrador, L = b.liquidacion, f = [];
        if (d.reg === 'NRUS') {
          f.push(['cuenta', 'En ' + d.mes + ' vendiste ' + soles(t.ventas) + (t.compras > 0 ? ', y compraste ' + soles(t.compras) : ', y no anotaste compras') + '.'],
            ['dato', 'Te toca la categoría ' + L.categoria + ' del Nuevo RUS.']);
        } else {
          f.push(['cuenta', 'En ' + d.mes + ' cobraste ' + soles(t.ventas) + (t.comprasConFactura > 0 ? ', y compraste con factura ' + soles(t.comprasConFactura) : ', y no anotaste compras con factura') + '.'],
            ['dato', L.igvPagar >= 0.5 ? 'De IGV te salen ' + soles(L.igvPagar) + ', y de renta ' + soles(L.renta) + '.' : 'Este mes no te toca pagar IGV, solo la renta.']);
        }
        f.push(['alegre', '¡En total, ' + (d.pagado ? 'pagaste ' : 'pagas ') + soles(b.total) + '!']);
        if (b.saldoFavor > 0) f.push(['calma', 'Y te quedan ' + soles(b.saldoFavor) + ' de IGV a favor, para el mes que viene.']);
        if (d.pagado) f.push(['calma', 'Ya lo declaraste, así que vas al día.']);
        else if (d.hasta) f.push(['ojo', d.vencido ? 'Ojo… venció el ' + d.hasta + '. Declara cuanto antes.' : 'Tienes hasta el ' + d.hasta + '.']);
        return f;
      },
      // d: { dias, fecha, mes, sire: la frase de plazoSire }
      fecha: function (d) {
        const f = [['sube', '¿Cuándo te toca declarar ' + d.mes + '?'], ['dato', 'Hasta el ' + d.fecha + '.'],
          [d.dias <= 3 ? 'ojo' : 'alegre', d.dias === 0 ? '¡Es hoy! No lo dejes para la noche.' : d.dias === 1 ? '¡Es mañana! Déjalo listo hoy.' : 'Te quedan ' + d.dias + ' días.']];
        if (d.sire) f.push(['calma', 'Un paso antes, confirma tus ventas y compras en el SIRE.'], ['dato', d.sire.charAt(0).toUpperCase() + d.sire.slice(1) + '.']);
        return f;
      },
      // d: { mes, pendientes: [textos] }
      tareas: function (d) {
        const n = d.pendientes.length;
        if (!n) return [['alegre', '¡Todo hecho! No te queda ninguna tarea de ' + d.mes + '.']];
        return [['alegre', '¡Vamos! ' + (n === 1 ? 'Te queda una tarea' : 'Te quedan ' + n + ' tareas') + ' de ' + d.mes + '.']]
          .concat(d.pendientes.map(function (x, i) { return [/hasta el/.test(x) ? 'ojo' : i % 2 ? 'dato' : 'cuenta', x]; }));
      }
    };
  }
  crearGuiones.crearRelatos = crearRelatos;
  crearGuiones.ROSA = ROSA;
  crearGuiones.ROSA_CRECE = ROSA_CRECE;
  crearGuiones.JULIO = JULIO;
  return crearGuiones;
});
