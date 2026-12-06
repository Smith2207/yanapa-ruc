/* Yanapa RUC · interfaz
 * Todo corre en el dispositivo: no se envía ningún dato a ningún servidor y no se guarda
 * nada de lo que escribe la persona (RNF-05). */
(function () {
  'use strict';

  var Y = window.Yanapa;
  var motor, cronograma, asistente, datos, datosCrono, datosFrag, datosGuia;

  /* ---------- ayudas de DOM (sin innerHTML: lo que escribe la persona nunca se interpreta como HTML) ---------- */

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
  function soles(n) { return 'S/ ' + Y.miles(Math.round(n)); }

  var SVG_NS = 'http://www.w3.org/2000/svg';
  function s(tag, attrs) {
    var el = document.createElementNS(SVG_NS, tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === 'text') el.textContent = attrs[k];
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), attrs[k]);
      else el.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) if (arguments[i]) el.appendChild(arguments[i]);
    return el;
  }

  var MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  var MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
  var DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function hoyISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function ahoraUTC() {
    var d = new Date();
    return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
  }
  function partes(iso) { return iso.split('-').map(Number); }
  function fechaLarga(iso) {
    var p = partes(iso);
    var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
    return DIAS[d.getUTCDay()] + ' ' + p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }
  function fechaCorta(iso) {
    var p = partes(iso);
    return p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
  }
  function cuando(dias) {
    return dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : 'Vence en ' + dias + ' días';
  }

  function numero(texto, permitirNegativo) {
    var t = String(texto).replace(/\s/g, '').replace(',', '.');
    var re = permitirNegativo ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
    return re.test(t) ? parseFloat(t) : null;
  }

  // Avisa a lectores de pantalla sin mover el foco
  function anunciar(texto) {
    var el = document.getElementById('aviso-vivo');
    el.textContent = '';
    setTimeout(function () { el.textContent = texto; }, 60);
  }

  var movil = window.matchMedia('(max-width: 639px)');

  /* ---------- pestañas ---------- */

  var PANELES = ['regimen', 'riesgo', 'fechas', 'preguntar', 'asesor'];

  function mostrar(nombre, enfocar) {
    PANELES.forEach(function (p) {
      var activo = p === nombre;
      document.getElementById('p-' + p).hidden = !activo;
      var t = document.getElementById('t-' + p);
      t.setAttribute('aria-selected', activo ? 'true' : 'false');
      t.tabIndex = activo ? 0 : -1;
    });
    if (voz) voz.cancel();
    window.scrollTo(0, 0);
    if (enfocar) document.getElementById('t-' + nombre).focus();
    try { history.replaceState(null, '', '#' + nombre); } catch (e) { /* sin historial: no importa */ }
  }

  function iniciarPestanas() {
    var botones = Array.prototype.slice.call(document.querySelectorAll('.tabs button'));
    botones.forEach(function (b, i) {
      b.addEventListener('click', function () { mostrar(b.dataset.panel); });
      b.addEventListener('keydown', function (e) {
        var n = null;
        var vertical = window.matchMedia('(min-width: 1024px)').matches;
        if (e.key === (vertical ? 'ArrowDown' : 'ArrowRight')) n = (i + 1) % botones.length;
        if (e.key === (vertical ? 'ArrowUp' : 'ArrowLeft')) n = (i + botones.length - 1) % botones.length;
        if (n !== null) { e.preventDefault(); mostrar(botones[n].dataset.panel, true); }
      });
    });
    var inicial = location.hash.replace('#', '');
    if (PANELES.indexOf(inicial) > 0) mostrar(inicial);
  }

  /* ---------- detalle de un régimen (hoja que se abre al tocar un escalón) ---------- */

  var dlg = document.getElementById('detalle');

  function cerrarDetalle() { if (dlg.close) dlg.close(); else dlg.removeAttribute('open'); }

  function abrirDetalle(clave, estado) {
    var f = motor.ficha(clave);
    var paso = motor.escalera.filter(function (p) { return p.clave === clave; })[0];
    var info = datos.regimenes[clave === 'RER' ? 'RER_RMT' : clave];
    var c = info.comprobantes;
    vaciar(dlg);
    dlg.appendChild(h('div', { class: 'detalle-in' },
      h('div', { class: 'detalle-cab' },
        h('div', {},
          h('h2', { class: 'bloque-titulo', id: 'detalle-titulo', text: f.nombre }),
          estado === 'recomendado' ? h('span', { class: 'etiqueta-estado recomendado', text: 'Te corresponde' }) : null,
          estado === 'no' ? h('span', { class: 'etiqueta-estado no', text: 'Descartado para tu caso' }) : null),
        h('button', { class: 'btn-cerrar', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: cerrarDetalle })),
      h('p', { class: 'chico', text: 'Límite de ingresos al año: ' + paso.limite.replace('Sin tope', 'sin tope') }),
      f.filas.map(function (x) { return h('div', { class: 'ficha-fila' }, h('strong', { text: x.titulo }), h('span', { text: x.texto })); }),
      h('div', { class: 'ficha-fila' }, h('strong', { text: 'Comprobantes' }), h('span', { text: c.texto })),
      h('span', { class: 'norma' }, 'Fuente: ', enlace(f.norma.texto, f.norma.url)),
      h('button', { class: 'btn btn-sec', type: 'button', text: 'Cerrar', onclick: cerrarDetalle })));
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  dlg.addEventListener('click', function (e) { if (e.target === dlg) cerrarDetalle(); });


  /* ---------- voz: escuchar en voz alta (para quien lee con dificultad) ---------- */

  var voz = ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) ? window.speechSynthesis : null;

  // "S/ 8 000" se lee mal; lo convertimos a "8 000 soles" y "%" a "por ciento"
  function paraVoz(t) {
    return String(t).replace(/S\/\s?([\d  ]*\d(?:,\d+)?)/g, '$1 soles').replace(/ /g, ' ').replace(/ ?%/g, ' por ciento')
      .replace(/\bNRUS\b/g, 'Nuevo RUS');
  }

  function botonEscuchar(obtenerTexto) {
    if (!voz) return null;
    var b = h('button', { class: 'btn btn-sec', type: 'button', text: 'Escuchar' });
    function fin() { b.dataset.on = '0'; b.textContent = 'Escuchar'; }
    b.addEventListener('click', function () {
      if (b.dataset.on === '1') { voz.cancel(); return; }
      voz.cancel();
      var u = new SpeechSynthesisUtterance(paraVoz(obtenerTexto()));
      u.lang = 'es-PE'; u.rate = 0.95;
      var es = voz.getVoices().filter(function (v) { return /^es/i.test(v.lang); });
      if (es.length) u.voice = es.filter(function (v) { return /es-(PE|MX|US|419)/i.test(v.lang); })[0] || es[0];
      u.onend = fin; u.onerror = fin;
      b.dataset.on = '1'; b.textContent = 'Detener';
      voz.speak(u);
    });
    return b;
  }

  /* ---------- guía: sacar mi RUC ---------- */

  function abrirGuia() {
    var g = datosGuia;
    var total = 0;
    g.grupos.forEach(function (x) { total += x.items.length; });
    var hechos = 0;
    var texto = h('p', { class: 'progreso-guia', 'aria-live': 'polite' });
    var barra = h('i', {});
    function pintar() {
      texto.textContent = hechos + ' de ' + total + ' pasos marcados';
      barra.style.width = Math.round(hechos / total * 100) + '%';
    }
    vaciar(dlg);
    dlg.appendChild(h('div', { class: 'detalle-in' },
      h('div', { class: 'detalle-cab' },
        h('h2', { class: 'bloque-titulo', id: 'detalle-titulo', text: g.titulo }),
        h('button', { class: 'btn-cerrar', type: 'button', 'aria-label': 'Cerrar', text: '✕', onclick: cerrarDetalle })),
      h('p', { text: g.intro }),
      texto, h('div', { class: 'progreso-barra', 'aria-hidden': 'true' }, barra),
      h('div', { class: 'guia' }, g.grupos.map(function (x) {
        return h('div', { class: 'guia-grupo' }, h('h3', { text: x.titulo }),
          x.items.map(function (it) {
            var c = h('input', { type: 'checkbox' });
            c.addEventListener('change', function () { hechos += c.checked ? 1 : -1; pintar(); });
            return h('label', { class: 'chequeo' }, c, h('span', { text: it }));
          }));
      })),
      h('p', { text: g.despues }),
      h('span', { class: 'norma' }, 'Fuente: ', enlace(g.fuente.texto, g.fuente.url)),
      h('button', { class: 'btn btn-sec', type: 'button', text: 'Cerrar', onclick: cerrarDetalle })));
    pintar();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }

  /* ---------- la escalera de regímenes ---------- */

  /* Cuatro escalones con los límites oficiales de ingresos al año. Muestra dónde caen tus ventas,
   * qué regímenes ya quedaron descartados (borde punteado) o recomendados (amarillo totora).
   * Cada escalón se puede tocar para leer cómo funciona ese régimen. */
  function escalera(ventasMes, estados, compacta) {
    var W = 340, w = 79, gap = 8;
    var base = compacta ? 92 : 148;
    var alturas = compacta ? [20, 36, 52, 68] : [30, 56, 82, 108];
    var pasos = motor.escalera;
    var enMarca = ventasMes != null ? motor.escalonPorVentas(ventasMes) : null;
    var resumen = pasos.map(function (p) {
      var e = estados && estados[p.clave];
      return p.nombre + (e === 'recomendado' ? ': recomendado' : e === 'no' ? ': descartado' : '');
    }).join('. ');

    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + (base + 42), role: 'group', 'aria-label': 'Escalera de regímenes por ingresos al año. ' + resumen });
    pasos.forEach(function (p, i) {
      var x = i * (w + gap), y = base - alturas[i];
      var e = estados ? estados[p.clave] : null;
      var clase = 'esc-escalon' + (e && e !== 'neutro' ? ' ' + e : e === 'neutro' ? ' neutro' : '');
      var abrir = function () { abrirDetalle(p.clave, e); };
      var g = s('g', { class: 'esc-paso', role: 'button', tabindex: '0', 'aria-label': p.nombre + ': ver cómo funciona',
        onclick: abrir,
        onkeydown: function (ev) { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); abrir(); } } });
      g.appendChild(s('rect', { x: x - 2, y: y - 4, width: w + 4, height: alturas[i] + 4 + 46, fill: 'transparent' })); // zona táctil amplia
      g.appendChild(s('rect', { x: x, y: y, width: w, height: alturas[i], rx: 5, class: clase }));
      if (e === 'recomendado') g.appendChild(s('text', { x: x + w / 2, y: y + 24, 'text-anchor': 'middle', class: 'esc-signo recomendado', text: '✓' }));
      if (e === 'no') g.appendChild(s('text', { x: x + w / 2, y: y + 24, 'text-anchor': 'middle', class: 'esc-signo no', text: '✕' }));
      g.appendChild(s('text', { x: x + w / 2, y: base + 19, 'text-anchor': 'middle', class: 'esc-corto', text: p.corto }));
      g.appendChild(s('text', { x: x + w / 2, y: base + 35, 'text-anchor': 'middle', class: 'esc-limite', text: p.limite }));
      svg.appendChild(g);
      if (p.clave === enMarca) {
        var cx = x + w / 2;
        svg.appendChild(s('g', { class: 'esc-marca', 'pointer-events': 'none' },
          s('path', { d: 'M' + (cx - 7) + ' ' + (y - 11) + 'h14l-7 9z' }),
          s('text', { x: cx, y: y - 17, 'text-anchor': 'middle', text: 'Tus ventas' })));
      }
    });
    return h('div', { class: 'escalera' }, svg,
      h('p', { class: 'esc-leyenda', text: compacta ? 'Toca un escalón para ver cómo funciona.' : 'Límite de ingresos al año de cada régimen. Toca un escalón para ver cómo funciona.' }));
  }

  /* ---------- 1. Mi régimen (sistema experto) ---------- */

  var estado = { hechos: {}, orden: [] };
  var panelRegimen = document.getElementById('p-regimen');
  var ultimoResultado = null;

  var ETIQUETAS = {
    compras_mes: 'tus compras',
    trabajadores: 'cuántas personas trabajan',
    activos_fijos: 'el valor de tus equipos',
    pide_factura: 'si te piden factura',
    ventas_mes: 'tus ventas'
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
  function saltarLoQueFalta() {
    for (var i = 0; i < 10; i++) {
      var r = motor.inferir(estado.hechos);
      if (r.estado === 'pregunta' && r.opcional) {
        estado.hechos[r.hecho] = null;
        estado.orden.push(r.hecho);
      } else break;
    }
    renderRegimen();
  }

  function renderRegimen() {
    vaciar(panelRegimen);
    var r = motor.inferir(estado.hechos);
    ultimoResultado = r.estado === 'completo' ? r : null;
    if (r.estado === 'pregunta') renderPregunta(r);
    else renderResultado(r);
    var foco = panelRegimen.querySelector('[data-foco]');
    if (foco) foco.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderPregunta(p) {
    var n = estado.orden.length + 1;
    var ventas = estado.hechos.ventas_mes;
    var compacta = movil.matches;
    panelRegimen.appendChild(h('div', { class: 'hero' + (compacta ? ' compacto' : '') },
      h('h2', { class: 'hero-titulo', text: '¿Qué régimen te corresponde?' }),
      h('p', { class: 'hero-texto', text: 'Una pregunta a la vez, solo lo necesario. Al final te decimos qué comprobantes emitir y por qué.' }),
      escalera(ventas != null ? ventas : null, null, compacta)
    ));

    var cuerpo = h('div', { class: 'cuerpo' });
    var bloque = h('div', { class: 'bloque' },
      h('p', { class: 'pregunta-n', text: 'Pregunta ' + n }),
      h('h2', { class: 'pregunta-titulo', text: p.texto, tabindex: '-1', 'data-foco': p.tipo === 'opcion' ? '1' : null }),
      p.ayuda ? h('p', { class: 'ayuda', text: p.ayuda }) : null
    );

    if (p.tipo === 'opcion') {
      bloque.appendChild(h('div', { class: 'opciones' }, p.opciones.map(function (o) {
        return h('button', { class: 'opcion', type: 'button', onclick: function () { responder(p.hecho, o.valor); } },
          h('span', { class: 'radio', 'aria-hidden': 'true' }), h('span', { text: o.texto }));
      })));
    } else {
      var entrada = h('input', { id: 'in-hecho', type: 'text', inputmode: 'decimal', autocomplete: 'off', 'data-foco': '1', 'aria-describedby': 'err-hecho' });
      var error = h('p', { class: 'error', id: 'err-hecho', role: 'alert' });
      bloque.appendChild(h('form', { class: 'acciones', novalidate: true,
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
        p.opcional ? h('button', { class: 'btn btn-sec', type: 'button', text: 'No sé, saltar esta pregunta', onclick: function () { responder(p.hecho, null); } }) : null,
        p.opcional ? h('button', { class: 'btn-link', type: 'button', text: 'Saltar todas las preguntas que faltan y ver mi resultado', onclick: saltarLoQueFalta }) : null
      ));
    }

    if (estado.orden.length) bloque.appendChild(h('button', { class: 'btn-link', type: 'button', text: '← Volver a la pregunta anterior', onclick: atras }));
    cuerpo.appendChild(bloque);
    if (n === 1) {
      cuerpo.appendChild(h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: '¿Todavía no tienes RUC?' }),
        h('p', { class: 'ayuda', text: 'Te mostramos los pasos oficiales de SUNAT para sacarlo, con una lista para ir marcando.' }),
        h('button', { class: 'btn btn-sec', type: 'button', text: 'Ver cómo sacar mi RUC', onclick: abrirGuia })));
    }
    panelRegimen.appendChild(cuerpo);
  }

  function filaMotivo(e) {
    var ok = e.valor !== 'no';
    return h('div', { class: 'motivo' },
      h('span', { class: ok ? 'marca-ok' : 'marca-no', 'aria-hidden': 'true', text: ok ? '✓' : '✕' }),
      h('div', {},
        h('strong', { class: 'motivo-etiqueta', text: e.etiqueta + (ok ? ': sí puedes. ' : ': no. ') }),
        e.texto,
        e.norma ? h('span', { class: 'norma' }, 'Fuente: ', enlace(e.norma.texto, e.norma.url)) : null));
  }

  function renderResultado(r) {
    var final = r.explicacion[r.explicacion.length - 1]; // la regla del régimen
    panelRegimen.appendChild(h('div', { class: 'hero', role: 'status' },
      h('p', { class: 'hero-previo', text: 'Tu régimen' }),
      h('h2', { class: 'hero-titulo', text: r.nombre, tabindex: '-1', 'data-foco': '1' }),
      h('p', { class: 'hero-texto', text: final.texto }),
      escalera(estado.hechos.ventas_mes, r.estados, movil.matches)
    ));

    var cuerpo = h('div', { class: 'cuerpo' });

    if (r.noVerificado.length) {
      cuerpo.appendChild(h('p', { class: 'alerta', text:
        'No verificamos: ' + r.noVerificado.map(function (k) { return ETIQUETAS[k] || k; }).join(', ') +
        '. Si pasas algún límite, el resultado puede cambiar.' }));
    }

    // RF-02 · por qué (✓ y ✕ por régimen)
    var motivos = r.explicacion.filter(function (e) { return e.hecho !== 'regimen'; });
    if (motivos.length) {
      cuerpo.appendChild(h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: '¿Por qué esta respuesta?' }),
        h('div', { class: 'motivos' }, motivos.map(filaMotivo))));
    }

    // RER o RMT: la diferencia con números, con un deslizador para probar tu ganancia
    if (r.comparacion) cuerpo.appendChild(bloqueRerRmt(r.comparacion));

    // RF-03 · comprobantes
    var c = r.comprobantes;
    cuerpo.appendChild(h('div', { class: 'bloque' },
      h('h3', { class: 'bloque-titulo', text: 'Qué comprobantes emitir' }),
      h('p', { text: c.texto }),
      h('div', { class: 'comprobantes' },
        c.emites.map(function (t) { return h('div', { class: 'item' }, h('span', { class: 'marca-ok', 'aria-hidden': 'true', text: '✓' }), h('span', { text: t })); }),
        c.nunca.map(function (t) { return h('div', { class: 'item' }, h('span', { class: 'marca-no', 'aria-hidden': 'true', text: '✕' }), h('span', { text: 'Nunca ' + t.toLowerCase() })); }))));

    // fichas: cómo funciona cada régimen recomendado
    cuerpo.appendChild(h('div', { class: 'bloque' },
      h('h3', { class: 'bloque-titulo', text: r.fichas.length > 1 ? 'Cómo funciona cada uno' : 'Cómo funciona' }),
      h('div', { class: 'fichas' + (r.fichas.length > 1 ? ' dos' : '') }, r.fichas.map(function (f) {
        return h('details', { class: 'ficha', open: r.fichas.length === 1 },
          h('summary', { text: f.nombre }),
          h('div', { class: 'ficha-cuerpo' },
            f.filas.map(function (x) { return h('div', { class: 'ficha-fila' }, h('strong', { text: x.titulo }), h('span', { text: x.texto })); }),
            h('span', { class: 'norma' }, 'Fuente: ', enlace(f.norma.texto, f.norma.url))));
      }))));

    if (r.notas.length) {
      var notas = h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: 'Ten en cuenta' }),
        h('ul', { class: 'lista' }, r.notas.map(function (t) { return h('li', { text: t }); })));
      if (r.regimen === 'RER_RMT') notas.appendChild(h('p', {}, enlace('Ver las actividades que no pueden estar en el RER', datos.fuentes.rer_actividades.url)));
      cuerpo.appendChild(notas);
    }

    var acciones = h('div', { class: 'acciones' });
    var limiteRegimen = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;
    if (limiteRegimen) {
      acciones.appendChild(h('button', { class: 'btn', type: 'button', text: 'Ver si me acerco al límite',
        onclick: function () { prellenarRiesgo(limiteRegimen, estado.hechos.ventas_mes); mostrar('riesgo'); } }));
    }
    var copiar = h('button', { class: 'btn btn-sec', type: 'button', text: 'Copiar resumen' });
    copiar.addEventListener('click', function () { copiarTexto(resumenTexto(r), copiar, 'Copiar resumen'); });
    acciones.appendChild(h('div', { class: 'acciones-fila' },
      copiar,
      h('button', { class: 'btn btn-sec', type: 'button', text: 'Imprimir o guardar PDF', onclick: function () { window.print(); } })));
    var escuchar = botonEscuchar(function () { return textoVoz(r); });
    if (escuchar) acciones.appendChild(escuchar);
    acciones.appendChild(h('button', { class: 'btn-link', type: 'button', text: 'Empezar de nuevo', onclick: reiniciar }));
    acciones.appendChild(h('button', { class: 'btn-link', type: 'button', text: '← Cambiar mi última respuesta', onclick: atras }));
    cuerpo.appendChild(acciones);
    panelRegimen.appendChild(cuerpo);
  }

  function textoVoz(r) {
    var l = ['Tu régimen: ' + r.nombre + '.'];
    r.explicacion.forEach(function (e) { l.push(e.texto); });
    l.push('Comprobantes. ' + r.comprobantes.texto);
    l.push('Es una orientación, la decisión es tuya o de tu contador.');
    return l.join(' ');
  }

  function resumenTexto(r) {
    var l = ['Yanapa RUC · orientación tributaria', 'Régimen: ' + r.nombre, ''];
    r.explicacion.forEach(function (e) { l.push((e.valor === 'no' ? '✕ ' : '✓ ') + e.texto); });
    l.push('', 'Comprobantes: ' + r.comprobantes.texto);
    r.noVerificado.length && l.push('No verificado: ' + r.noVerificado.map(function (k) { return ETIQUETAS[k] || k; }).join(', '));
    l.push('', 'Es una orientación, la decisión es tuya o de tu contador.', 'Fuente: https://www.gob.pe/280 · Reglas del ' + fechaCorta(datos.actualizado));
    return l.join('\n');
  }

  function copiarTexto(texto, boton, original) {
    function listo() {
      boton.textContent = '¡Copiado!';
      anunciar('Resumen copiado');
      setTimeout(function () { boton.textContent = original; }, 1800);
    }
    function respaldo() {
      var t = h('textarea', { 'aria-hidden': 'true', style: 'position:fixed;opacity:0' });
      t.value = texto;
      document.body.appendChild(t);
      t.select();
      try { document.execCommand('copy'); listo(); } catch (e) { anunciar('No se pudo copiar'); }
      document.body.removeChild(t);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(listo, respaldo);
    else respaldo();
  }

  function bloqueRerRmt(c) {
    var K = motor.constantes;
    var ventasMes = c.ventasAnio / 12;
    var gan = h('input', { id: 'cmp-gan', type: 'range', min: '0', max: String(Math.round(c.ventasAnio)), step: '500', value: String(Math.round(c.ventasAnio * 0.1 / 500) * 500) });
    var etiqueta = h('strong', { class: 'cifra-chica' });
    var salida = h('div', { class: 'comparador-res', 'aria-live': 'off' });

    function pintar() {
      var g = parseFloat(gan.value);
      var k = motor.costoRentaAnual(ventasMes, g);
      etiqueta.textContent = soles(g) + ' al año';
      vaciar(salida);
      salida.appendChild(h('div', { class: 'duo' },
        h('div', { class: 'duo-col' + (k.masBarato === 'RER' ? ' gana' : '') }, h('span', { class: 'duo-nombre', text: 'RER' }), h('span', { class: 'cifra' }, soles(k.rer), h('small', { text: 'de renta al año' }))),
        h('div', { class: 'duo-col' + (k.masBarato === 'RMT' ? ' gana' : '') }, h('span', { class: 'duo-nombre', text: 'RMT' }), h('span', { class: 'cifra' }, soles(k.rmt), h('small', { text: 'de renta al año' })))));
      salida.appendChild(h('p', { class: 'regla', text: k.masBarato === 'igual'
        ? 'Con esa ganancia pagas lo mismo de renta en los dos.'
        : 'Con esa ganancia te sale más barato el ' + k.masBarato + ': ahorras ' + soles(k.ahorro) + ' al año de renta.' }));
    }
    gan.addEventListener('input', pintar);
    gan.addEventListener('change', function () { anunciar(salida.textContent); });
    pintar();

    return h('div', { class: 'bloque' },
      h('h3', { class: 'bloque-titulo', text: 'RER o RMT: ¿cuál te conviene?' }),
      h('p', { class: 'ayuda', text: 'Con ventas de ' + soles(ventasMes) + ' al mes, cada mes pagarías de renta:' }),
      h('div', { class: 'duo' },
        h('div', { class: 'duo-col' },
          h('span', { class: 'duo-nombre', text: 'RER' }),
          h('span', { class: 'cifra' }, soles(c.rerMes), h('small', { text: 'al mes' })),
          h('span', { class: 'chico', text: 'Es el impuesto final. No declaras renta al año.' })),
        h('div', { class: 'duo-col' },
          h('span', { class: 'duo-nombre', text: 'RMT' }),
          h('span', { class: 'cifra' }, soles(c.rmtAdelantoMes), h('small', { text: 'al mes' })),
          h('span', { class: 'chico', text: 'Es un adelanto. Al año pagas ' + K.rmt_renta_t1 + ' % de tu ganancia y descuentas lo adelantado.' }))),
      h('div', { class: 'comparador' },
        h('label', { for: 'cmp-gan' }, 'Prueba: si al año te queda de ganancia ', etiqueta),
        h('p', { class: 'chico', text: 'Ganancia = lo que te queda en el año después de restar todos tus gastos. Mueve la barra.' }),
        gan, salida),
      c.valido
        ? h('p', { class: 'regla', text:
            'Regla simple: el RMT te sale más barato si tu ganancia del año es menor a ' +
            soles(c.umbralGananciaAnio) + ', el ' + Y.miles(c.umbralPct) + ' % de tus ventas. Si ganas más que eso, conviene el RER.' })
        : null,
      h('p', { class: 'chico', text: 'Compara solo el impuesto a la renta con las tasas oficiales. El RMT además exige declaración anual y libros según tus ingresos. Confirma con un contador antes de decidir.' }));
  }

  /* ---------- 2. Riesgo (lógica difusa, en vivo) ---------- */

  var panelRiesgo = document.getElementById('p-riesgo');
  var riesgoForm = { regimen: 'NRUS', ventas: '', crec: '' };

  function prellenarRiesgo(regimen, ventas) {
    riesgoForm.regimen = regimen;
    riesgoForm.ventas = ventas != null ? String(ventas) : '';
    riesgoForm.crec = '';
    renderRiesgo();
  }

  function pasoDeVentas(limite) { return limite >= 500000 ? 5000 : limite >= 20000 ? 250 : 50; }

  // Barra de 0 a 130 % del límite: tres zonas, la línea del 100 %, dónde estás hoy y dónde estarías el próximo mes.
  function medidor(res) {
    var W = 340, tope = 130;
    function px(pct) { return Math.min(tope, Math.max(0, pct)) / tope * W; }
    var y = 58, alto = 22;
    var svg = s('svg', { viewBox: '0 0 ' + W + ' 128', role: 'img',
      'aria-label': 'Hoy vendes el ' + Math.round(res.usoPct) + ' % del límite. El próximo mes serías el ' + Math.round(res.usoProyectadoPct) + ' %.' });
    svg.appendChild(s('rect', { x: px(0), y: y, width: px(75) - px(0), height: alto, class: 'med-zona verde', rx: 4 }));
    svg.appendChild(s('rect', { x: px(75), y: y, width: px(95) - px(75), height: alto, class: 'med-zona ambar' }));
    svg.appendChild(s('rect', { x: px(95), y: y, width: px(tope) - px(95), height: alto, class: 'med-zona roja', rx: 4 }));
    svg.appendChild(s('line', { x1: px(100), x2: px(100), y1: y - 8, y2: y + alto + 8, class: 'med-limite' }));
    svg.appendChild(s('text', { x: px(100), y: y + alto + 24, 'text-anchor': 'middle', class: 'med-texto', text: 'Límite' }));
    svg.appendChild(s('text', { x: px(0), y: y + alto + 24, class: 'med-chico', text: '0' }));
    var hoy = px(res.usoPct), luego = px(res.usoProyectadoPct);
    if (Math.abs(luego - hoy) > 12) {
      svg.appendChild(s('line', { x1: hoy, x2: luego, y1: y + alto / 2, y2: y + alto / 2, class: 'med-flecha' }));
      svg.appendChild(s('circle', { cx: luego, cy: y + alto / 2, r: 8, class: 'med-luego' }));
    }
    svg.appendChild(s('circle', { cx: hoy, cy: y + alto / 2, r: 9, class: 'med-hoy' }));
    svg.appendChild(s('text', { x: Math.min(W - 40, Math.max(40, hoy)), y: y - 18, 'text-anchor': 'middle', class: 'med-texto', text: 'Hoy ' + Math.round(res.usoPct) + ' %' }));
    return h('div', { class: 'medidor' }, svg,
      h('p', { class: 'chico', text: 'Círculo azul: hoy. Círculo con borde rojo: el próximo mes si sigues creciendo igual.' }));
  }

  // Ventas de los próximos 12 meses frente al límite
  function grafico(ventasMes, crec, limite) {
    var W = 340, H = 168, izq = 6, der = 10, arriba = 22, abajo = 26;
    var serie = Y.proyeccion(ventasMes, crec, 12);
    var maxV = Math.max(limite * 1.2, serie.reduce(function (m, p) { return Math.max(m, p.ventas); }, 0) * 1.05);
    function x(m) { return izq + m / 12 * (W - izq - der); }
    function y(v) { return arriba + (1 - Math.min(v, maxV) / maxV) * (H - arriba - abajo); }
    var cruce = null;
    serie.forEach(function (p) { if (cruce === null && p.ventas > limite) cruce = p; });
    var svg = s('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img',
      'aria-label': cruce ? 'Con ese crecimiento pasarías el límite en el mes ' + cruce.mes + '.' : 'Con ese crecimiento no pasas el límite en los próximos 12 meses.' });
    svg.appendChild(s('line', { x1: izq, x2: W - der, y1: H - abajo, y2: H - abajo, class: 'gr-eje' }));
    svg.appendChild(s('line', { x1: izq, x2: W - der, y1: y(limite), y2: y(limite), class: 'gr-limite' }));
    svg.appendChild(s('text', { x: W - der, y: y(limite) - 6, 'text-anchor': 'end', class: 'med-chico', text: 'Límite ' + soles(limite) }));
    svg.appendChild(s('polyline', { class: 'gr-linea', points: serie.map(function (p) { return x(p.mes).toFixed(1) + ',' + y(p.ventas).toFixed(1); }).join(' ') }));
    [0, 6, 12].forEach(function (m) {
      svg.appendChild(s('text', { x: x(m), y: H - 8, 'text-anchor': m === 0 ? 'start' : m === 12 ? 'end' : 'middle', class: 'med-chico', text: m === 0 ? 'Hoy' : m + ' meses' }));
    });
    if (cruce) {
      svg.appendChild(s('circle', { cx: x(cruce.mes), cy: y(cruce.ventas), r: 7, class: 'gr-punto' }));
      var ancla = cruce.mes > 8 ? 'end' : 'start';
      svg.appendChild(s('text', { x: x(cruce.mes) + (ancla === 'end' ? -10 : 10), y: y(cruce.ventas) + 18, 'text-anchor': ancla, class: 'med-texto', text: 'Mes ' + cruce.mes }));
    }
    return h('div', { class: 'grafico' }, svg);
  }

  function barras(titulo, grados, maximo) {
    var nombres = { bajo: 'Bajo', medio: 'Medio', alto: 'Alto' };
    return h('div', { class: 'grado' },
      h('strong', { text: titulo }),
      ['bajo', 'medio', 'alto'].map(function (k) {
        var pct = Math.round(grados[k] * 100);
        return h('div', { class: 'grado-fila' + (k === maximo && pct > 0 ? ' max' : '') },
          h('span', { text: nombres[k] }),
          h('span', { class: 'grado-barra', 'aria-hidden': 'true' }, h('i', { style: 'width:' + pct + '%' })),
          h('b', { text: pct + ' %' }));
      }));
  }
  function maxGrado(g) {
    return ['bajo', 'medio', 'alto'].reduce(function (m, k) { return g[k] > g[m] ? k : m; }, 'bajo');
  }

  function renderRiesgo() {
    vaciar(panelRiesgo);
    var NOMBRES = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };

    var sel = h('select', { id: 'r-reg' },
      ['NRUS', 'RER', 'RMT'].map(function (k) {
        return h('option', { value: k, text: motor.limiteMensual(k).nombre, selected: k === riesgoForm.regimen });
      }));
    var nota = h('p', { class: 'chico' });
    var ventas = h('input', { id: 'r-ventas', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: riesgoForm.ventas });
    var ventasR = h('input', { type: 'range', min: '0', value: '0', 'aria-label': 'Mis ventas por mes, deslizador' });
    var crec = h('input', { id: 'r-crec', type: 'text', inputmode: 'decimal', autocomplete: 'off', value: riesgoForm.crec, placeholder: '0' });
    var crecR = h('input', { type: 'range', min: '-10', max: '30', step: '0.5', value: '0', 'aria-label': 'Crecimiento de ventas por mes, deslizador' });
    var error = h('p', { class: 'error', role: 'alert' });
    var vivo = h('div', { class: 'vivo', 'aria-live': 'off' });
    var detalle = h('div', { class: 'riesgo-detalle', 'aria-live': 'off' });

    function ajustarRango() {
      var lim = motor.limiteMensual(sel.value).mensual;
      var paso = pasoDeVentas(lim);
      ventasR.max = String(Math.ceil(lim * 1.3 / paso) * paso);
      ventasR.step = String(paso);
      nota.textContent = motor.limiteMensual(sel.value).nota;
    }

    function actualizar(anunciarAlFinal) {
      error.textContent = '';
      riesgoForm.regimen = sel.value;
      var v = numero(ventas.value);
      var g = crec.value.trim() === '' ? 0 : numero(crec.value, true);
      vaciar(vivo); vaciar(detalle);
      vivo.className = 'vivo';
      if (v === null || v <= 0) {
        vivo.appendChild(h('span', { text: 'Mueve la barra o escribe tus ventas para ver tu riesgo.' }));
        return;
      }
      if (g === null) { error.textContent = 'El crecimiento debe ser un número en %, por ejemplo 10. Si no crece, escribe 0.'; return; }
      riesgoForm.ventas = String(v);
      riesgoForm.crec = crec.value.trim() === '' ? '' : String(g);
      var lim = motor.limiteMensual(sel.value);
      var res = Y.riesgoDifuso(v, lim.mensual, g);

      vivo.className = 'vivo ' + res.nivel;
      var corto = NOMBRES[res.nivel] + ' · ' + Math.round(res.usoPct) + ' % del límite';
      vivo.appendChild(h('strong', { text: NOMBRES[res.nivel] }));
      vivo.appendChild(h('span', { text: Math.round(res.usoPct) + ' % del límite' + (res.superado ? ' · ya lo pasaste' : res.meses ? ' · en ' + res.meses + (res.meses === 1 ? ' mes lo pasas' : ' meses lo pasas') : '') }));
      if (anunciarAlFinal) anunciar(corto);

      var plazo = null;
      if (res.superado) plazo = 'Ya pasaste el límite de tu régimen. Debes pasar a otro régimen; consulta a SUNAT o a un contador.';
      else if (res.meses === 1) plazo = 'Si sigues creciendo ' + g + ' % cada mes, el próximo mes venderías ' + soles(res.proyeccion) + ', más que el límite de ' + soles(res.limite) + '.';
      else if (res.meses !== null) plazo = 'Si sigues creciendo ' + g + ' % cada mes, te pasarías del límite en ' + res.meses + ' meses.';
      var consejo = {
        bajo: 'Por ahora estás tranquilo. Vuelve a calcular si tus ventas suben.',
        medio: 'Empieza a prepararte: junta información sobre el régimen al que pasarías y revisa tus ventas cada mes.',
        alto: 'Prepárate para cambiar de régimen. Vuelve a “Mi régimen” con tus ventas de ahora o consulta a un contador o a SUNAT.'
      }[res.nivel];

      detalle.appendChild(h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: 'Tu riesgo de pasarte del límite' }),
        h('p', { class: 'nivel ' + res.nivel, text: NOMBRES[res.nivel] }),
        h('p', {}, 'Vendes ' + soles(v) + ' al mes: es el ' + Math.round(res.usoPct) + ' % del límite (' + soles(lim.mensual) + ' al mes).'),
        medidor(res),
        plazo ? h('p', { class: res.superado || res.superaraProximoMes ? 'alerta peligro' : 'alerta', text: plazo }) : null,
        h('p', { text: consejo })));
      detalle.appendChild(h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: 'Tus ventas en los próximos 12 meses' }),
        grafico(v, g, lim.mensual),
        h('p', { class: 'chico', text: g > 0 ? 'Si tus ventas crecen ' + g + ' % cada mes y se mantiene así.' : 'Sin crecimiento, tus ventas se quedan igual.' })));
      detalle.appendChild(h('div', { class: 'bloque' },
        h('details', { class: 'ficha' },
          h('summary', { text: 'Cómo se calculó' }),
          h('div', { class: 'ficha-cuerpo' },
            h('p', { class: 'chico', text: 'La lógica difusa no usa un corte exacto: dice cuánto encaja tu caso en cada nivel y combina las dos medidas. El puntaje final es ' + res.puntaje + ' de 100.' }),
            h('div', { class: 'grados' },
              barras('Cuánto del límite usas (' + Math.round(res.usoPct) + ' %)', res.gradosUso, maxGrado(res.gradosUso)),
              barras('Cuánto crecen tus ventas (' + g + ' % al mes)', res.gradosCrec, maxGrado(res.gradosCrec)),
              barras('Riesgo resultante', res.grados, res.nivel)))),
        h('div', { class: 'acciones' },
          h('button', { class: 'btn btn-sec', type: 'button', text: 'Revisar mi régimen', onclick: function () { mostrar('regimen'); } }))));
    }

    sel.addEventListener('change', function () { ajustarRango(); actualizar(true); });
    ventas.addEventListener('input', function () {
      var v = numero(ventas.value);
      if (v !== null) ventasR.value = String(Math.min(v, parseFloat(ventasR.max)));
      actualizar(false);
    });
    ventas.addEventListener('change', function () { actualizar(true); });
    ventasR.addEventListener('input', function () { ventas.value = ventasR.value; actualizar(false); });
    ventasR.addEventListener('change', function () { actualizar(true); });
    crec.addEventListener('input', function () {
      var g = numero(crec.value, true);
      if (g !== null) crecR.value = String(Math.max(-10, Math.min(30, g)));
      actualizar(false);
    });
    crec.addEventListener('change', function () { actualizar(true); });
    crecR.addEventListener('input', function () { crec.value = crecR.value; actualizar(false); });
    crecR.addEventListener('change', function () { actualizar(true); });

    ajustarRango();
    if (riesgoForm.ventas !== '') ventasR.value = String(Math.min(parseFloat(riesgoForm.ventas), parseFloat(ventasR.max)));
    if (riesgoForm.crec !== '') crecR.value = riesgoForm.crec;

    panelRiesgo.appendChild(h('div', { class: 'hero compacto' },
      h('h2', { class: 'hero-titulo', text: '¿Te acercas al límite de tu régimen?' }),
      h('p', { class: 'hero-texto', text: 'Mueve las barras y mira al instante cuánto falta. Mejor prepararte a tiempo que cambiar cuando ya te pasaste.' })));

    panelRiesgo.appendChild(h('div', { class: 'cuerpo' },
      h('div', { class: 'bloque' },
        h('div', { class: 'campo' }, h('label', { for: 'r-reg', text: 'Mi régimen actual' }), sel, nota),
        h('div', { class: 'campo' }, h('label', { for: 'r-ventas', text: 'Mis ventas promedio al mes' }),
          h('div', { class: 'entrada' }, h('span', { text: 'S/' }), ventas), ventasR),
        h('div', { class: 'campo' }, h('label', { for: 'r-crec', text: 'Mis ventas crecen cada mes en' }),
          h('div', { class: 'entrada' }, crec, h('span', { text: '%' })), crecR),
        error),
      vivo,
      detalle));
    actualizar(false);
  }

  /* ---------- 3. Fechas (cronograma oficial) ---------- */

  var panelFechas = document.getElementById('p-fechas');
  var digito = null;

  function descargarICS(nombre, eventos) {
    var texto = Y.crearICS(eventos, ahoraUTC());
    var blob = new Blob([texto], { type: 'text/calendar;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: nombre });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
    anunciar('Archivo de calendario descargado');
  }
  function eventoDe(f) {
    return {
      uid: 'ruc' + digito + '-' + f.periodo,
      fecha: f.fecha,
      titulo: 'Vence tu declaración y pago mensual (SUNAT)',
      descripcion: 'Período tributario ' + f.periodo + '. RUC terminado en ' + digito + '. Fuente: ' + datosCrono.fuente + '. Es una orientación; confirma en SUNAT.'
    };
  }

  function renderFechas() {
    vaciar(panelFechas);
    panelFechas.appendChild(h('div', { class: 'hero compacto' },
      h('h2', { class: 'hero-titulo', text: '¿Cuándo declaro y pago?' }),
      h('p', { class: 'hero-texto', text: 'Elige solo el último número de tu RUC. No necesitamos el RUC completo.' })));

    var cuerpo = h('div', { class: 'cuerpo' });
    var botones = h('div', { class: 'digitos', role: 'group', 'aria-label': 'Último dígito de tu RUC' });
    for (var d = 0; d <= 9; d++) {
      (function (d) {
        botones.appendChild(h('button', { type: 'button', text: String(d), 'aria-pressed': digito === d ? 'true' : 'false',
          'aria-label': 'Termina en ' + d, onclick: function () { digito = d; renderFechas(); } }));
      })(d);
    }
    cuerpo.appendChild(h('div', { class: 'bloque' }, h('h3', { class: 'bloque-titulo', text: 'Mi RUC termina en' }), botones));

    if (digito !== null) cuerpo.appendChild(resultadoFechas());
    panelFechas.appendChild(cuerpo);
  }

  function resultadoFechas() {
    var r = cronograma.proximos(digito, hoyISO(), 3);
    var bloque = h('div', { class: 'bloque', role: 'status' });
    if (r.sinDatos) {
      bloque.appendChild(h('p', { class: 'alerta', text: 'Ya pasó la última fecha del cronograma 2026 (' + fechaCorta(r.ultimaFecha) + '). El cronograma del año siguiente aún no está cargado.' }));
      bloque.appendChild(h('p', {}, 'Míralo en ', enlace('el sitio de SUNAT', datosCrono.url), '.'));
    } else {
      var p = r.proximos[0], pp = partes(p.fecha);
      bloque.appendChild(h('h3', { class: 'bloque-titulo', text: 'Tu próxima fecha' }));
      bloque.appendChild(h('div', { class: 'proxima' },
        h('div', { class: 'proxima-fecha', 'aria-hidden': 'true' }, h('span', { class: 'proxima-dia', text: String(pp[2]) }), h('span', { class: 'proxima-mes', text: MESES_CORTOS[pp[1] - 1] + ' ' + pp[0] })),
        h('div', {},
          h('p', { class: 'proxima-cuando' + (p.dias <= 3 ? ' urgente' : ''), text: cuando(p.dias) }),
          h('p', { text: fechaLarga(p.fecha) }),
          h('p', { class: 'chico', text: 'Período tributario ' + p.periodo }))));
      bloque.appendChild(h('button', { class: 'btn', type: 'button', text: 'Agregar a mi calendario (aviso 1 día antes)',
        onclick: function () { descargarICS('yanapa-vencimiento-' + p.fecha + '.ics', [eventoDe(p)]); } }));
      var oirFecha = botonEscuchar(function () { return cuando(p.dias) + ': ' + fechaLarga(p.fecha) + '. Período tributario ' + p.periodo + '.'; });
      if (oirFecha) bloque.appendChild(oirFecha);
      if (r.proximos.length > 1) {
        bloque.appendChild(h('div', {}, r.proximos.slice(1).map(function (f) {
          return h('div', { class: 'venc' }, h('span', { class: 'venc-fecha', text: fechaLarga(f.fecha) }), h('span', { class: 'chico', text: f.periodo + ' · ' + cuando(f.dias).toLowerCase() }));
        })));
      }
    }
    var siguiente = true;
    bloque.appendChild(h('details', { class: 'ficha' },
      h('summary', { text: 'Ver todo el año' }),
      h('div', { class: 'ficha-cuerpo' },
        r.todas.map(function (f) {
          var clase = 'venc' + (f.pasada ? ' pasada' : '') + (!f.pasada && siguiente ? ' siguiente' : '');
          if (!f.pasada) siguiente = false;
          return h('div', { class: clase }, h('span', { class: 'venc-fecha', text: fechaLarga(f.fecha) }), h('span', { class: 'chico', text: f.periodo }));
        }),
        h('button', { class: 'btn btn-sec', type: 'button', text: 'Descargar las fechas que faltan (.ics)',
          onclick: function () {
            var faltan = r.todas.filter(function (f) { return !f.pasada; });
            if (faltan.length) descargarICS('yanapa-vencimientos-ruc-' + digito + '.ics', faltan.map(eventoDe));
          } }))));
    bloque.appendChild(h('p', { class: 'chico' }, 'Fuente: ', enlace(datosCrono.fuente, datosCrono.url), '. Los buenos contribuyentes y las entidades del sector público tienen otras fechas.'));
    return bloque;
  }

  /* ---------- 4. Preguntar (solo con fuente) ---------- */

  var panelPreguntar = document.getElementById('p-preguntar');
  var conversacion = []; // solo en memoria, se pierde al cerrar la página

  var EJEMPLOS = [
    '¿Qué comprobantes emite el Nuevo RUS?',
    '¿Cuánto pago de impuesto en el RER?',
    '¿Cuánto vale la UIT en 2026?',
    '¿Una empresa SAC puede estar en el Nuevo RUS?',
    '¿Qué es la categoría especial del Nuevo RUS?'
  ];

  function preguntar(texto) {
    texto = texto.trim();
    if (!texto) return;
    conversacion.push({ yo: texto, resp: asistente.responder(texto) });
    renderPreguntar(true);
  }

  function renderPreguntar(enfocarUltima) {
    vaciar(panelPreguntar);
    panelPreguntar.appendChild(h('div', { class: 'hero compacto' },
      h('h2', { class: 'hero-titulo', text: 'Pregunta lo que quieras saber' }),
      h('p', { class: 'hero-texto', text: 'Respondo solo con documentos de SUNAT y siempre te digo la fuente. Si no tengo la información, te lo digo.' })));

    var cuerpo = h('div', { class: 'cuerpo' });
    var area = h('textarea', { id: 'q-texto', rows: '3', placeholder: 'Escribe tu pregunta' });
    // Enter envía; Shift+Enter hace un salto de línea
    area.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); preguntar(area.value); }
    });
    cuerpo.appendChild(h('form', { class: 'bloque', onsubmit: function (e) { e.preventDefault(); preguntar(area.value); } },
      h('div', { class: 'campo' }, h('label', { for: 'q-texto', text: 'Tu pregunta' }), area),
      h('button', { class: 'btn', type: 'submit', text: 'Preguntar' }),
      h('div', { class: 'ejemplos' }, EJEMPLOS.map(function (t) {
        return h('button', { type: 'button', text: t, onclick: function () { preguntar(t); } });
      }))));

    var ultimo = null;
    var chat = h('div', { class: 'chat' });
    conversacion.slice().reverse().forEach(function (c) {
      var oir = botonEscuchar(function () { return c.resp.texto; });
      if (oir) oir.className = 'btn btn-sec btn-chico';
      var resp = h('div', { class: 'burbuja app', role: 'status', tabindex: '-1' },
        h('p', { text: c.resp.texto }),
        h('p', { class: 'chico' }, 'Fuente: ', enlace(c.resp.fuente, c.resp.url)),
        oir);
      if (!ultimo) ultimo = resp;
      chat.appendChild(h('div', { class: 'burbuja yo', text: c.yo }));
      chat.appendChild(resp);
    });
    if (conversacion.length) cuerpo.appendChild(chat);
    panelPreguntar.appendChild(cuerpo);
    if (enfocarUltima && ultimo) ultimo.focus();
  }

  /* ---------- 5. Asesor: varios negocios a la vez ---------- */

  var panelAsesor = document.getElementById('p-asesor');
  var negocios = [];       // solo en memoria: se borra al cerrar la página
  var proximoId = 1;
  var MAX_NEGOCIOS = 40;

  function negocioNuevo() {
    return { id: proximoId++, alias: '', digito: '', tipo: 'natural', ventas: '', factura: '', compras: '' };
  }

  var FALTA = { pide_factura: 'si le piden factura', compras_mes: 'las compras del mes', ventas_mes: 'las ventas del mes' };

  // Evalúa un negocio con el mismo motor de "Mi régimen"; lo opcional que falta queda como "no verificado"
  function evaluarNegocio(n) {
    var v = numero(n.ventas);
    if (v === null) return { faltan: 'las ventas del mes' };
    var hechos = { tipo_persona: n.tipo, ventas_mes: v };
    if (n.factura) hechos.pide_factura = n.factura;
    var c = numero(n.compras);
    if (c !== null) hechos.compras_mes = c;
    var r = motor.evaluar(hechos);
    if (r.estado === 'faltan') return { faltan: FALTA[r.hecho] || r.hecho };
    var limite = r.regimen === 'NRUS' ? 'NRUS' : r.regimen === 'RMT' ? 'RMT' : r.regimen === 'RER_RMT' ? 'RER' : null;
    var riesgo = limite ? Y.riesgoDifuso(v, motor.limiteMensual(limite).mensual, 0) : null;
    var prox = null;
    if (n.digito !== '') {
      var f = cronograma.proximos(Number(n.digito), hoyISO(), 1);
      prox = f.sinDatos ? null : f.proximos[0];
    }
    return { r: r, riesgo: riesgo, limite: limite, proxima: prox };
  }

  var NOMBRES_RIESGO = { bajo: 'Riesgo bajo', medio: 'Riesgo medio', alto: 'Riesgo alto' };

  function filaCSV(n, i) {
    var e = evaluarNegocio(n);
    return {
      negocio: n.alias.trim() || 'Negocio ' + (i + 1),
      digito: n.digito,
      tipo: n.tipo === 'juridica' ? 'Empresa' : 'Persona natural',
      ventas: n.ventas,
      factura: n.factura === 'si' ? 'Sí' : n.factura === 'no' ? 'No' : '',
      compras: n.compras,
      regimen: e.r ? e.r.nombre : '',
      riesgo: e.riesgo ? NOMBRES_RIESGO[e.riesgo.nivel] + ' (' + Math.round(e.riesgo.usoPct) + ' % del límite)' : '',
      proxima: e.proxima ? e.proxima.fecha : '',
      faltan: e.faltan ? 'Falta: ' + e.faltan : (e.r && e.r.noVerificado.length ? 'Sin verificar: ' + e.r.noVerificado.map(function (k) { return ETIQUETAS[k] || k; }).join(', ') : '')
    };
  }

  var COLUMNAS_CSV = [
    { clave: 'negocio', titulo: 'Negocio' }, { clave: 'digito', titulo: 'Último dígito del RUC' }, { clave: 'tipo', titulo: 'Tipo' },
    { clave: 'ventas', titulo: 'Ventas al mes (S/)' }, { clave: 'factura', titulo: 'Le piden factura' }, { clave: 'compras', titulo: 'Compras al mes (S/)' },
    { clave: 'regimen', titulo: 'Régimen que le corresponde' }, { clave: 'riesgo', titulo: 'Riesgo de pasar el límite' },
    { clave: 'proxima', titulo: 'Próximo vencimiento' }, { clave: 'faltan', titulo: 'Observaciones' }
  ];

  function descargarCSV() {
    var texto = '﻿' + Y.crearCSV(COLUMNAS_CSV, negocios.map(filaCSV));
    var blob = new Blob([texto], { type: 'text/csv;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: 'yanapa-negocios-' + hoyISO() + '.csv' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 800);
    anunciar('Archivo de negocios descargado');
  }

  function renderAsesor() {
    vaciar(panelAsesor);
    panelAsesor.appendChild(h('div', { class: 'hero compacto' },
      h('h2', { class: 'hero-titulo', text: 'Modo asesor' }),
      h('p', { class: 'hero-texto', text: 'Para contadores, municipalidades y cámaras de comercio: revisa varios negocios a la vez, descarga la lista y llévate cada fecha de vencimiento. Piloto gratuito.' })));

    if (!negocios.length) negocios.push(negocioNuevo());

    var resumen = h('div', { class: 'resumen-asesor', role: 'status', 'aria-live': 'polite' });
    var lista = h('div', { class: 'negocios' });

    function pintarResumen() {
      vaciar(resumen);
      var cuentas = { NRUS: 0, RER_RMT: 0, RMT: 0, RG: 0 }, altos = 0, listos = 0;
      negocios.forEach(function (n) {
        var e = evaluarNegocio(n);
        if (e.r) { cuentas[e.r.regimen]++; listos++; if (e.riesgo && e.riesgo.nivel === 'alto') altos++; }
      });
      [['Evaluados', listos + ' de ' + negocios.length, false], ['Nuevo RUS', cuentas.NRUS, false], ['RER o RMT', cuentas.RER_RMT, false],
       ['RMT', cuentas.RMT, false], ['Régimen General', cuentas.RG, false], ['Riesgo alto', altos, altos > 0]].forEach(function (x) {
        resumen.appendChild(h('div', { class: 'ficha-num' + (x[2] ? ' alerta-num' : '') }, h('b', { text: String(x[1]) }), h('span', { class: 'chico', text: x[0] })));
      });
    }

    function tarjeta(n, i) {
      var id = 'neg' + n.id;
      var res = h('div', { class: 'negocio-res', 'aria-live': 'polite' });

      function pintarRes() {
        vaciar(res);
        var e = evaluarNegocio(n);
        if (e.faltan) { res.appendChild(h('p', { class: 'chico', text: 'Completa ' + e.faltan + ' para ver el régimen.' })); return; }
        res.appendChild(h('p', { class: 'regimen', text: e.r.nombre }));
        var motivo = e.r.explicacion.filter(function (x) { return x.hecho !== 'regimen'; })[0];
        if (motivo) res.appendChild(h('p', { class: 'chico', text: motivo.texto }));
        if (e.riesgo) {
          res.appendChild(h('p', {}, h('span', { class: 'etiqueta-riesgo ' + e.riesgo.nivel, text: NOMBRES_RIESGO[e.riesgo.nivel] }),
            ' ' + Math.round(e.riesgo.usoPct) + ' % del límite con ventas estables'));
        }
        if (e.proxima) res.appendChild(h('p', { text: 'Próximo vencimiento: ' + fechaLarga(e.proxima.fecha) + ' (' + cuando(e.proxima.dias).toLowerCase() + ')' }));
        if (e.r.noVerificado.length) res.appendChild(h('p', { class: 'chico', text: 'Sin verificar: ' + e.r.noVerificado.map(function (k) { return ETIQUETAS[k] || k; }).join(', ') + '.' }));
      }
      function cambio() { pintarRes(); pintarResumen(); }

      function campoTexto(clave, etiqueta, extra) {
        var inp = h('input', { id: id + '-' + clave, type: 'text', value: n[clave], autocomplete: 'off' });
        Object.keys(extra || {}).forEach(function (k) { inp.setAttribute(k, extra[k]); });
        inp.addEventListener('input', function () { n[clave] = inp.value; cambio(); });
        return inp;
      }
      function campoSelect(clave, etiquetas) {
        var sel = h('select', { id: id + '-' + clave }, etiquetas.map(function (o) { return h('option', { value: o[0], text: o[1], selected: n[clave] === o[0] }); }));
        sel.addEventListener('change', function () { n[clave] = sel.value; cambio(); });
        return sel;
      }

      var tarjeta = h('div', { class: 'negocio' },
        h('div', { class: 'negocio-campos' },
          h('div', { class: 'campo ancho' }, h('label', { for: id + '-alias', text: 'Nombre o alias (no escribas DNI ni RUC)' }),
            campoTexto('alias', '', { maxlength: '40', placeholder: 'Ej.: Bodega Rosa', class: 'simple' })),
          h('div', { class: 'campo' }, h('label', { for: id + '-digito', text: 'Último dígito del RUC' }),
            campoSelect('digito', [['', 'Sin RUC aún']].concat([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (d) { return [String(d), String(d)]; })))),
          h('div', { class: 'campo' }, h('label', { for: id + '-tipo', text: 'Tipo' }),
            campoSelect('tipo', [['natural', 'Natural'], ['juridica', 'Empresa']])),
          h('div', { class: 'campo' }, h('label', { for: id + '-ventas', text: 'Ventas al mes (S/)' }),
            h('div', { class: 'entrada' }, campoTexto('ventas', '', { inputmode: 'decimal' }))),
          h('div', { class: 'campo' }, h('label', { for: id + '-compras', text: 'Compras al mes (S/)' }),
            h('div', { class: 'entrada' }, campoTexto('compras', '', { inputmode: 'decimal' }))),
          h('div', { class: 'campo' }, h('label', { for: id + '-factura', text: 'Le piden factura' }),
            campoSelect('factura', [['', 'Elegir'], ['no', 'No'], ['si', 'Sí']]))),
        res,
        h('div', { class: 'negocio-pie' }, h('button', { class: 'btn btn-sec btn-chico', type: 'button', text: 'Quitar este negocio',
          onclick: function () { negocios = negocios.filter(function (x) { return x !== n; }); renderAsesor(); } })));
      pintarRes();
      return tarjeta;
    }

    negocios.forEach(function (n, i) { lista.appendChild(tarjeta(n, i)); });
    pintarResumen();

    var agregar = h('button', { class: 'btn', type: 'button', text: 'Agregar otro negocio', onclick: function () {
      if (negocios.length >= MAX_NEGOCIOS) { anunciar('Máximo ' + MAX_NEGOCIOS + ' negocios'); return; }
      negocios.push(negocioNuevo()); renderAsesor();
      var campos = panelAsesor.querySelectorAll('.negocio input[type="text"].simple');
      if (campos.length) campos[campos.length - 1].focus();
    } });

    panelAsesor.appendChild(h('div', { class: 'cuerpo' },
      h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: 'Resumen' }), resumen,
        h('p', { class: 'chico', text: 'Los datos se quedan en este dispositivo y se borran al cerrar la página. Usa un alias para cada negocio.' })),
      h('div', { class: 'bloque' }, h('h3', { class: 'bloque-titulo', text: 'Tus negocios' }), lista, agregar),
      h('div', { class: 'bloque' },
        h('h3', { class: 'bloque-titulo', text: 'Llévate la lista' }),
        h('div', { class: 'acciones' },
          h('button', { class: 'btn btn-sec', type: 'button', text: 'Descargar en Excel (.csv)', onclick: descargarCSV }),
          h('button', { class: 'btn btn-sec', type: 'button', text: 'Imprimir o guardar PDF', onclick: function () { window.print(); } }),
          h('button', { class: 'btn-link', type: 'button', text: 'Borrar todos los negocios', onclick: function () {
            if (window.confirm('¿Borrar todos los negocios de esta lista?')) { negocios = []; renderAsesor(); }
          } })),
        h('p', { class: 'chico', text: 'Cada resultado es una orientación con los datos que escribiste. El asesor responde por la recomendación a su cliente.' }))));
  }

  /* ---------- instalar, imprimir y red ---------- */

  function iniciarInstalar() {
    var caja = document.getElementById('instalar');
    var boton = document.getElementById('btn-instalar');
    var ios = document.getElementById('ayuda-ios');
    var evento = null;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      evento = e;
      caja.hidden = false; boton.hidden = false;
    });
    boton.addEventListener('click', function () {
      if (!evento) return;
      evento.prompt();
      evento.userChoice.then(function () { evento = null; boton.hidden = true; caja.hidden = true; });
    });
    window.addEventListener('appinstalled', function () { caja.hidden = true; });
    var esIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !navigator.standalone;
    if (esIos) { caja.hidden = false; ios.hidden = false; }
  }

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
    if (voz && voz.getVoices) voz.getVoices();
    iniciarRed();
    iniciarInstalar();
    // Al imprimir se abren todas las fichas para que salgan completas en el PDF
    window.addEventListener('beforeprint', function () {
      Array.prototype.forEach.call(document.querySelectorAll('details.ficha'), function (d) { d.open = true; });
    });
    Promise.all([cargar('data/reglas.json'), cargar('data/cronograma.json'), cargar('data/fragmentos.json'), cargar('data/guia_ruc.json')])
      .then(function (d) {
        datos = d[0]; datosCrono = d[1]; datosFrag = d[2]; datosGuia = d[3];
        motor = Y.crearMotor(datos);
        cronograma = Y.crearCronograma(datosCrono);
        asistente = Y.crearAsistente(datosFrag);
        document.getElementById('actualizado').textContent =
          'Reglas actualizadas el ' + fechaCorta(datos.actualizado) + '. Se revisan al inicio de cada año (la UIT y el cronograma cambian).';
        iniciarPestanas();
        renderRegimen();
        renderRiesgo();
        renderFechas();
        renderPreguntar();
        renderAsesor();
        // Si la ventana cambia entre celular y pantalla grande, se redibuja la escalera con su tamaño
        var cambio = function () { renderRegimen(); };
        if (movil.addEventListener) movil.addEventListener('change', cambio); else movil.addListener(cambio);
      })
      .catch(function () {
        vaciar(panelRegimen);
        panelRegimen.appendChild(h('div', { class: 'cuerpo' }, h('div', { class: 'bloque' },
          h('h2', { class: 'bloque-titulo', text: 'No se pudieron cargar los datos' }),
          h('p', { text: 'Abre esta página una vez con internet para que se guarde en tu dispositivo. Después funciona sin señal.' }))));
      });

    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* sin caché, pero la app sigue funcionando */ });
    }
  }

  iniciar();
})();
