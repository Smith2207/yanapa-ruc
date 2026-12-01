/* Yanapa RUC · interfaz
 * Todo corre en el celular: no se envía ningún dato a ningún servidor y no se guarda
 * nada de lo que escribe la persona (RNF-05). */
(function () {
  'use strict';

  var Y = window.Yanapa;
  var motor, cronograma, asistente, datos, datosCrono, datosFrag;

  /* ---------- ayudas de DOM (sin innerHTML: el texto del usuario nunca se interpreta como HTML) ---------- */

  function h(tag, props) {
    var el = document.createElement(tag);
    props = props || {};
    Object.keys(props).forEach(function (k) {
      var v = props[k];
      if (v === false || v == null) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }
  function add(el, c) {
    if (c == null || c === false) return;
    if (Array.isArray(c)) c.forEach(function (x) { add(el, x); });
    else el.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  function vaciar(el) { while (el.firstChild) el.removeChild(el.firstChild); }
  function enlace(texto, url) {
    return h('a', { href: url, target: '_blank', rel: 'noopener noreferrer', text: texto });
  }
  function soles(n) { return 'S/ ' + Y.miles(n); }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hoyISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function fechaLarga(iso) {
    var p = iso.split('-').map(Number);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return DIAS[d.getUTCDay()] + ' ' + p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }
  function fechaCorta(iso) {
    var p = iso.split('-').map(Number);
    return p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }

  function numero(texto, permitirNegativo) {
    var t = String(texto).replace(/\s/g, '').replace(',', '.');
    var re = permitirNegativo ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
    return re.test(t) ? parseFloat(t) : null;
  }

  /* ---------- pestañas ---------- */

  var PANELES = ['regimen', 'riesgo', 'fechas', 'preguntar'];

  function mostrar(nombre, enfocar) {
    PANELES.forEach(function (p) {
      var activo = p === nombre;
      document.getElementById('p-' + p).hidden = !activo;
      var t = document.getElementById('t-' + p);
      t.setAttribute('aria-selected', activo ? 'true' : 'false');
      t.tabIndex = activo ? 0 : -1;
    });
    window.scrollTo(0, 0);
    if (enfocar) document.getElementById('t-' + nombre).focus();
  }

  function iniciarPestanas() {
    var botones = Array.prototype.slice.call(document.querySelectorAll('.tabs button'));
    botones.forEach(function (b, i) {
      b.addEventListener('click', function () { mostrar(b.dataset.panel); });
      b.addEventListener('keydown', function (e) {
        var n = null;
        if (e.key === 'ArrowRight') n = (i + 1) % botones.length;
        if (e.key === 'ArrowLeft') n = (i + botones.length - 1) % botones.length;
        if (n !== null) { e.preventDefault(); mostrar(botones[n].dataset.panel, true); }
      });
    });
  }

  /* ---------- 1. Mi régimen (sistema experto) ---------- */

  var estado = { hechos: {}, orden: [] };
  var panelRegimen = document.getElementById('p-regimen');

  var ETIQUETAS = {
    compras_mes: 'tus compras del mes',
    trabajadores: 'cuántas personas trabajan en tu negocio',
    pide_factura: 'si te piden factura',
    ventas_mes: 'tus ventas del mes'
  };

  function responder(hecho, valor) {
    estado.hechos[hecho] = valor;
    estado.orden.push(hecho);
    renderRegimen();
  }
  function atras() {
    var u = estado.orden.pop();
    if (u) delete estado.hechos[u];
    renderRegimen();
  }
  function reiniciar() {
    estado = { hechos: {}, orden: [] };
    renderRegimen();
  }

  function renderRegimen() {
    vaciar(panelRegimen);
    var r = motor.inferir(estado.hechos);
    if (r.estado === 'pregunta') renderPregunta(r);
    else renderResultado(r);
    var foco = panelRegimen.querySelector('[data-foco]');
    if (foco) foco.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderPregunta(p) {
    var n = estado.orden.length + 1;
    var tarjeta = h('div', { class: 'tarjeta' },
      n === 1 ? h('p', { class: 'ayuda', text: 'Responde unas pocas preguntas y te decimos qué régimen te corresponde, qué comprobantes emitir y por qué.' }) : null,
      h('p', { class: 'progreso', text: 'Pregunta ' + n }),
      h('h2', { text: p.texto, tabindex: '-1', 'data-foco': p.tipo === 'opcion' ? '1' : null }),
      p.ayuda ? h('p', { class: 'ayuda', text: p.ayuda }) : null
    );

    if (p.tipo === 'opcion') {
      p.opciones.forEach(function (o) {
        tarjeta.appendChild(h('button', { class: 'opcion', type: 'button', text: o.texto, onclick: function () { responder(p.hecho, o.valor); } }));
      });
    } else {
      var entrada = h('input', { id: 'in-hecho', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-foco': '1', 'aria-describedby': 'err-hecho' });
      var error = h('p', { class: 'error', id: 'err-hecho', role: 'alert' });
      var form = h('form', { class: 'fila', novalidate: true,
        onsubmit: function (e) {
          e.preventDefault();
          var v = numero(entrada.value);
          if (v === null) { error.textContent = 'Escribe solo números, por ejemplo 4500.'; entrada.focus(); return; }
          responder(p.hecho, v);
        } },
        h('div', { class: 'campo' },
          h('label', { for: 'in-hecho', text: 'Tu respuesta' }),
          h('div', { class: 'entrada' }, p.unidad === 'S/' ? h('span', { text: 'S/' }) : null, entrada, p.unidad && p.unidad !== 'S/' ? h('span', { text: p.unidad }) : null),
          error),
        h('button', { class: 'btn', type: 'submit', text: 'Continuar' }),
        p.opcional ? h('button', { class: 'btn suave', type: 'button', text: 'No sé, saltar esta pregunta', onclick: function () { responder(p.hecho, null); } }) : null
      );
      tarjeta.appendChild(form);
    }

    if (estado.orden.length) tarjeta.appendChild(h('button', { class: 'btn suave', type: 'button', text: '← Volver a la pregunta anterior', onclick: atras }));
    panelRegimen.appendChild(tarjeta);
  }

  function renderResultado(r) {
    var gen = r.explicacion[r.explicacion.length - 1]; // la regla de régimen
    panelRegimen.appendChild(h('div', { class: 'resultado', role: 'status' },
      h('span', { class: 'etiqueta', text: 'Tu régimen' }),
      h('h2', { class: 'grande', text: r.nombre, tabindex: '-1', 'data-foco': '1' }),
      h('p', { text: gen.texto })
    ));

    if (r.noVerificado.length) {
      panelRegimen.appendChild(h('p', { class: 'alerta', text:
        'No verificamos ' + r.noVerificado.map(function (k) { return ETIQUETAS[k] || k; }).join(' ni ') +
        '. Si pasan los límites del régimen, la respuesta puede cambiar.' }));
    }

    // RF-03 · comprobantes
    var c = r.comprobantes;
    panelRegimen.appendChild(h('div', { class: 'tarjeta' },
      h('h3', { text: 'Qué comprobantes emitir' }),
      h('p', { text: c.texto }),
      c.emites.map(function (t) { return h('div', { class: 'si' }, h('span', { class: 'marca-si', 'aria-hidden': 'true', text: '✓' }), h('span', { text: t })); }),
      c.nunca.map(function (t) { return h('div', { class: 'no' }, h('span', { class: 'marca-no', 'aria-hidden': 'true', text: '✕' }), h('span', { text: 'Nunca ' + t.toLowerCase() })); })
    ));

    // RF-02 · por qué
    var citadas = {};
    var porque = r.explicacion.slice(0, -1); // la última (la del régimen) ya está arriba
    if (porque.length) panelRegimen.appendChild(h('div', { class: 'tarjeta' },
      h('h3', { text: '¿Por qué esta respuesta?' }),
      h('ul', { class: 'lista' }, porque.map(function (e) {
        var li = h('li', { text: e.texto });
        if (e.norma && !citadas[e.norma.url]) {
          citadas[e.norma.url] = true;
          li.appendChild(h('span', { class: 'norma' }, 'Fuente: ', enlace(e.norma.texto, e.norma.url)));
        }
        return li;
      }))
    ));

    if (r.notas.length) {
      panelRegimen.appendChild(h('div', { class: 'tarjeta' },
        h('h3', { text: 'Ten en cuenta' }),
        h('ul', { class: 'lista' }, r.notas.map(function (t) { return h('li', { text: t }); }))));
    }

    var acciones = h('div', { class: 'fila' });
    if (r.regimen === 'NRUS') {
      acciones.appendChild(h('button', { class: 'btn', type: 'button', text: 'Ver si me paso del límite',
        onclick: function () { prellenarRiesgo('NRUS', estado.hechos.ventas_mes); mostrar('riesgo'); } }));
    } else if (r.regimen === 'RER_RMT' || r.regimen === 'RMT') {
      acciones.appendChild(h('button', { class: 'btn', type: 'button', text: 'Ver mi riesgo de pasarme del límite',
        onclick: function () { prellenarRiesgo(r.regimen === 'RMT' ? 'RMT' : 'RER', estado.hechos.ventas_mes); mostrar('riesgo'); } }));
    }
    acciones.appendChild(h('button', { class: 'btn sec', type: 'button', text: 'Empezar de nuevo', onclick: reiniciar }));
    acciones.appendChild(h('button', { class: 'btn suave', type: 'button', text: '← Cambiar mi última respuesta', onclick: atras }));
    panelRegimen.appendChild(acciones);
  }

  /* ---------- 2. Riesgo (lógica difusa) ---------- */

  var panelRiesgo = document.getElementById('p-riesgo');
  var riesgoForm = { regimen: 'NRUS', ventas: '', crec: '' };

  function prellenarRiesgo(regimen, ventas) {
    riesgoForm.regimen = regimen;
    riesgoForm.ventas = ventas != null ? String(ventas) : '';
    riesgoForm.crec = '';
    renderRiesgo();
  }

  function renderRiesgo(res) {
    vaciar(panelRiesgo);
    var sel = h('select', { id: 'r-reg' },
      ['NRUS', 'RER', 'RMT'].map(function (k) {
        return h('option', { value: k, text: motor.limiteMensual(k).nombre, selected: k === riesgoForm.regimen });
      }));
    var ventas = h('input', { id: 'r-ventas', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: riesgoForm.ventas });
    var crec = h('input', { id: 'r-crec', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: riesgoForm.crec, placeholder: 'Ej.: 10' });
    var error = h('p', { class: 'error', role: 'alert' });
    var nota = h('p', { class: 'chico', text: motor.limiteMensual(riesgoForm.regimen).nota });
    sel.addEventListener('change', function () { nota.textContent = motor.limiteMensual(sel.value).nota; });

    var form = h('form', { class: 'tarjeta', novalidate: true,
      onsubmit: function (e) {
        e.preventDefault();
        var v = numero(ventas.value), g = numero(crec.value, true);
        if (v === null || v <= 0) { error.textContent = 'Escribe tus ventas del mes, solo números (por ejemplo 7600).'; ventas.focus(); return; }
        if (g === null) { error.textContent = 'Escribe cuánto crecen tus ventas cada mes, en %. Si no crecen, escribe 0.'; crec.focus(); return; }
        riesgoForm = { regimen: sel.value, ventas: String(v), crec: String(g) };
        renderRiesgo(Y.riesgoDifuso(v, motor.limiteMensual(sel.value).mensual, g));
      } },
      h('h2', { text: '¿Me estoy acercando al límite?' }),
      h('p', { class: 'ayuda', text: 'Si tus ventas se acercan al límite de tu régimen, conviene prepararte para cambiar a tiempo.' }),
      h('div', { class: 'campo' }, h('label', { for: 'r-reg', text: 'Mi régimen actual' }), sel, nota),
      h('div', { class: 'campo' }, h('label', { for: 'r-ventas', text: 'Mis ventas promedio al mes' }), h('div', { class: 'entrada' }, h('span', { text: 'S/' }), ventas)),
      h('div', { class: 'campo' }, h('label', { for: 'r-crec', text: 'Mis ventas crecen cada mes en' }), h('div', { class: 'entrada' }, crec, h('span', { text: '%' }))),
      error,
      h('button', { class: 'btn', type: 'submit', text: 'Calcular mi riesgo' })
    );
    panelRiesgo.appendChild(form);

    if (res) {
      var nombres = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };
      var limite = motor.limiteMensual(riesgoForm.regimen);
      var punto = Math.max(2, Math.min(98, res.puntaje));
      var consejo = {
        bajo: 'Por ahora estás tranquilo. Revisa de nuevo si tus ventas suben.',
        medio: 'Empieza a prepararte: junta información sobre el régimen al que pasarías y revisa tus ventas cada mes.',
        alto: 'Prepárate para cambiar de régimen. Vuelve a “Mi régimen” con tus ventas de ahora o consulta a un contador o a SUNAT.'
      }[res.nivel];
      var detalle = h('div', { class: 'tarjeta', role: 'status' },
        h('span', { class: 'chico', text: 'Tu riesgo de pasarte del límite' }),
        h('h2', { class: 'nivel ' + res.nivel, text: nombres[res.nivel], tabindex: '-1', 'data-foco-riesgo': '1' }),
        h('div', { class: 'medidor' },
          h('div', { class: 'barra', 'aria-hidden': 'true' }, h('i', { style: 'left:' + punto + '%' })),
          h('p', { class: 'chico', text: 'Puntaje: ' + res.puntaje + ' de 100' })),
        h('p', { text: 'Vendes ' + soles(parseFloat(riesgoForm.ventas)) + ' al mes: es el ' + Math.round(res.usoPct) + ' % del límite (' + soles(limite.mensual) + ' al mes).' }),
        res.superado ? h('p', { class: 'alerta', text: 'Ya pasaste el límite de tu régimen. Debes pasar a otro régimen; consulta a SUNAT o a un contador.' }) : null,
        res.superaraProximoMes ? h('p', { class: 'alerta', text:
          'Si sigues creciendo ' + riesgoForm.crec + ' % cada mes, el próximo mes venderías ' + soles(res.proyeccion) +
          ', más que el límite de ' + soles(res.limite) + '.' }) : null,
        h('p', { text: consejo })
      );
      panelRiesgo.appendChild(detalle);
      var foco = detalle.querySelector('[data-foco-riesgo]');
      if (foco) foco.focus({ preventScroll: false });
    }
  }

  /* ---------- 3. Fechas (cronograma oficial) ---------- */

  var panelFechas = document.getElementById('p-fechas');
  var digito = null;

  function renderFechas() {
    vaciar(panelFechas);
    var botones = h('div', { class: 'digitos', role: 'group', 'aria-label': 'Último dígito de tu RUC' });
    for (var d = 0; d <= 9; d++) {
      (function (d) {
        botones.appendChild(h('button', { type: 'button', text: String(d), 'aria-pressed': digito === d ? 'true' : 'false',
          'aria-label': 'Termina en ' + d, onclick: function () { digito = d; renderFechas(); } }));
      })(d);
    }
    panelFechas.appendChild(h('div', { class: 'tarjeta' },
      h('h2', { text: '¿Cuándo declaro y pago?' }),
      h('p', { class: 'ayuda', text: 'Elige solo el último número de tu RUC. No necesitamos el RUC completo.' }),
      botones
    ));

    if (digito === null) return;
    var r = cronograma.proximos(digito, hoyISO(), 3);
    var tarjeta = h('div', { class: 'tarjeta', role: 'status' },
      h('h3', { text: 'Tu RUC termina en ' + digito + ': próximas fechas' }));
    if (r.sinDatos) {
      tarjeta.appendChild(h('p', { class: 'alerta', text: 'Ya pasó la última fecha del cronograma 2026 (' + fechaCorta(r.ultimaFecha) + '). El cronograma del año siguiente aún no está cargado.' }));
      tarjeta.appendChild(h('p', {}, 'Míralo en ', enlace('el sitio de SUNAT', datosCrono.url), '.'));
    } else {
      r.proximos.forEach(function (f, i) {
        var cuando = f.dias === 0 ? 'es hoy' : f.dias === 1 ? 'mañana' : 'en ' + f.dias + ' días';
        tarjeta.appendChild(h('div', { class: 'venc' },
          h('div', {}, h('strong', { text: fechaLarga(f.fecha) }), h('div', { class: 'chico', text: 'Período tributario ' + f.periodo })),
          h('span', { class: 'dias' + (f.dias <= 3 ? ' urgente' : ''), text: cuando })));
      });
    }
    tarjeta.appendChild(h('p', { class: 'chico' }, 'Fuente: ', enlace(datosCrono.fuente, datosCrono.url), '. Los buenos contribuyentes y las entidades del sector público tienen otras fechas.'));
    panelFechas.appendChild(tarjeta);
  }

  /* ---------- 4. Preguntar (solo con fuente) ---------- */

  var panelPreguntar = document.getElementById('p-preguntar');
  var conversacion = []; // solo en memoria, se pierde al cerrar la página

  var EJEMPLOS = [
    '¿Qué comprobantes emite el Nuevo RUS?',
    '¿Hasta cuánto puedo vender en el RER?',
    '¿Cuánto vale la UIT en 2026?',
    '¿Una empresa SAC puede estar en el Nuevo RUS?'
  ];

  function preguntar(texto) {
    texto = texto.trim();
    if (!texto) return;
    conversacion.push({ yo: texto, resp: asistente.responder(texto) });
    renderPreguntar(true);
  }

  function renderPreguntar(enfocarUltima) {
    vaciar(panelPreguntar);
    var area = h('textarea', { id: 'q-texto', rows: '3', placeholder: 'Escribe tu pregunta' });
    var form = h('form', { class: 'tarjeta', onsubmit: function (e) { e.preventDefault(); preguntar(area.value); } },
      h('h2', { text: 'Pregunta lo que quieras saber' }),
      h('p', { class: 'ayuda', text: 'Solo respondo con documentos de SUNAT y siempre te digo la fuente. Si no tengo la información, te lo digo.' }),
      h('label', { for: 'q-texto', text: 'Tu pregunta' }), area,
      h('button', { class: 'btn', type: 'submit', text: 'Preguntar' }),
      h('div', { class: 'ejemplos' }, EJEMPLOS.map(function (t) {
        return h('button', { type: 'button', text: t, onclick: function () { preguntar(t); } });
      }))
    );
    panelPreguntar.appendChild(form);
    var ultimo = null;
    conversacion.slice().reverse().forEach(function (c) {
      var resp = h('div', { class: 'burbuja app', role: 'status', tabindex: '-1' },
        h('p', { text: c.resp.texto }),
        h('p', { class: 'chico' }, 'Fuente: ', enlace(c.resp.fuente, c.resp.url)));
      if (!ultimo) ultimo = resp;
      panelPreguntar.appendChild(h('div', { class: 'burbuja yo', text: c.yo }));
      panelPreguntar.appendChild(resp);
    });
    if (enfocarUltima && ultimo) ultimo.focus();
  }

  /* ---------- arranque ---------- */

  function cargar(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error(url + ' ' + r.status);
      return r.json();
    });
  }

  function iniciarRed() {
    var aviso = document.getElementById('estado-red');
    function ver() { aviso.hidden = navigator.onLine !== false; }
    window.addEventListener('online', ver);
    window.addEventListener('offline', ver);
    ver();
  }

  function iniciar() {
    iniciarPestanas();
    iniciarRed();
    Promise.all([cargar('data/reglas.json'), cargar('data/cronograma.json'), cargar('data/fragmentos.json')])
      .then(function (d) {
        datos = d[0]; datosCrono = d[1]; datosFrag = d[2];
        motor = Y.crearMotor(datos);
        cronograma = Y.crearCronograma(datosCrono);
        asistente = Y.crearAsistente(datosFrag);
        document.getElementById('actualizado').textContent =
          'Reglas actualizadas el ' + fechaCorta(datos.actualizado) + '. Se revisan al inicio de cada año (la UIT y el cronograma cambian).';
        renderRegimen();
        renderRiesgo();
        renderFechas();
        renderPreguntar();
      })
      .catch(function () {
        vaciar(panelRegimen);
        panelRegimen.appendChild(h('div', { class: 'tarjeta' },
          h('h2', { text: 'No se pudieron cargar los datos' }),
          h('p', { text: 'Abre esta página una vez con internet para que se guarde en tu celular; después funciona sin señal.' })));
      });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* sin caché, pero la app sigue funcionando */ });
    }
  }

  iniciar();
})();
