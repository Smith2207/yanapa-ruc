/* Yanapa RUC · motor de inteligencia
 *
 * 1. Sistema experto con encadenamiento hacia atrás (como el Lab 5):
 *    para demostrar la meta "regimen" se buscan las reglas que la concluyen y,
 *    para cada condición, se demuestra el hecho (si es intermedio) o se pregunta
 *    solo cuando falta. Es determinista: se vuelve a correr con los hechos conocidos.
 * 2. Lógica difusa (Mamdani) para el riesgo de pasarse del límite.
 * 3. Cronograma de vencimientos según el último dígito del RUC.
 * 4. Asistente de preguntas libres: solo responde con fragmentos de documentos
 *    de SUNAT; si ninguno calza, dice que no tiene esa información.
 *
 * Funciona igual en el navegador (window.Yanapa) y en Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Yanapa = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- utilidades ---------- */

  // 1234567 -> "1 234 567"; 1.5 -> "1,5"
  function miles(n) {
    if (Math.round(n) !== n) return String(Math.round(n * 100) / 100).replace('.', ',');
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function quitarTildes(s) {
    return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  /* ---------- 1. Sistema experto ---------- */

  function crearMotor(datos) {
    const K = Object.assign({}, datos.constantes);
    Object.keys(datos.constantes_calculadas || {}).forEach(function (n) {
      K[n] = datos.constantes_calculadas[n].producto.reduce(function (a, c) { return a * K[c]; }, 1);
    });
    const derivados = datos.derivados || {};
    const intermedios = {};
    datos.reglas.forEach(function (r) { intermedios[r.entonces.hecho] = true; });

    function texto(t) {
      return t.replace(/\{(\w+)\}/g, function (_, k) { return k in K ? miles(K[k]) : '{' + k + '}'; });
    }

    function base(h) { return derivados[h] ? derivados[h].de : h; }

    function inferir(hechos, meta) {
      meta = meta || 'regimen';
      const traza = [];
      const noVerificado = [];
      const memo = {};

      function pedir(h, opcional) {
        const e = new Error('falta ' + h);
        e.falta = { hecho: h, opcional: !!opcional };
        throw e;
      }

      function valor(h, opcional) {
        if (derivados[h]) {
          const v = valor(derivados[h].de, opcional);
          return v === null ? null : v * derivados[h].por;
        }
        if (intermedios[h]) return demostrar(h);
        if (hechos[h] === undefined) pedir(h, opcional);
        return hechos[h]; // null = "no sé"
      }

      function cumple(c) {
        const v = valor(c.hecho, c.opcional);
        if (v === null) {
          if (noVerificado.indexOf(base(c.hecho)) < 0) noVerificado.push(base(c.hecho));
          return false;
        }
        const ref = typeof c.valor === 'string' && c.valor.charAt(0) === '@' ? K[c.valor.slice(1)] : c.valor;
        switch (c.op) {
          case '=': return v === ref;
          case '>': return v > ref;
          case '>=': return v >= ref;
          case '<': return v < ref;
          case '<=': return v <= ref;
          case 'en': return ref.indexOf(v) >= 0;
          default: throw new Error('operador desconocido ' + c.op);
        }
      }

      function demostrar(h) {
        if (h in memo) return memo[h];
        for (let i = 0; i < datos.reglas.length; i++) {
          const r = datos.reglas[i];
          if (r.entonces.hecho !== h) continue;
          if (r.por_defecto || r.si.every(cumple)) {
            if (r.texto) {
              traza.push({
                id: r.id,
                hecho: h,
                valor: r.entonces.valor,
                etiqueta: (datos.etiquetas_hecho || {})[h] || h,
                texto: texto(r.texto),
                norma: r.norma ? datos.fuentes[r.norma] : null
              });
            }
            memo[h] = r.entonces.valor;
            return memo[h];
          }
        }
        throw new Error('no se pudo demostrar ' + h);
      }

      let clave;
      try {
        clave = demostrar(meta);
      } catch (e) {
        if (!e.falta) throw e;
        const p = datos.preguntas[e.falta.hecho];
        return Object.assign({ estado: 'pregunta', hecho: e.falta.hecho, opcional: e.falta.opcional }, p);
      }

      const info = datos.regimenes[clave];
      const ventasAnual = hechos.ventas_mes == null ? null : hechos.ventas_mes * 12;
      const estados = { NRUS: 'neutro', RER: 'neutro', RMT: 'neutro', RG: 'neutro' };
      if (memo.nrus_ok === 'no') estados.NRUS = 'no';
      if (memo.rer_ok === 'no') estados.RER = 'no';
      if (ventasAnual !== null && ventasAnual > K.rmt_limite_anio) estados.RMT = 'no';
      (clave === 'RER_RMT' ? ['RER', 'RMT'] : [clave]).forEach(function (k) { estados[k] = 'recomendado'; });

      const res = {
        estado: 'completo',
        regimen: clave,
        nombre: info.nombre,
        explicacion: traza,
        noVerificado: noVerificado,
        comprobantes: info.comprobantes,
        estados: estados,
        fichas: (info.fichas || []).map(function (f) { return ficha(f); }),
        notas: info.notas.map(texto)
      };
      if (clave === 'NRUS') {
        const mayor = Math.max(hechos.ventas_mes, hechos.compras_mes);
        const cat = datos.nrus_categorias.find(function (c) { return mayor <= c.hasta; });
        res.categoria = cat.categoria;
        res.cuota = cat.cuota;
        res.nombre = 'Nuevo RUS, categoría ' + cat.categoria + ' (cuota S/ ' + cat.cuota + ')';
      }
      if (clave === 'RER_RMT' && ventasAnual !== null && ventasAnual <= K.rer_anio) {
        res.comparacion = compararRerRmt(hechos.ventas_mes);
      }
      return res;
    }

    /* Evalúa un negocio completo sin preguntar: lo opcional que falta se toma como "no sé".
     * Si falta un dato obligatorio, devuelve cuál (para el modo asesor). */
    function evaluar(hechos) {
      const h = Object.assign({}, hechos);
      for (let i = 0; i < 12; i++) {
        const r = inferir(h);
        if (r.estado === 'completo') return r;
        if (r.opcional) h[r.hecho] = null;
        else return { estado: 'faltan', hecho: r.hecho, texto: r.texto };
      }
      throw new Error('no terminó de evaluar');
    }

    function ficha(f) {
      const d = datos.fichas[f];
      return {
        clave: f,
        nombre: d.nombre,
        filas: d.filas.map(function (x) { return { titulo: x.titulo, texto: texto(x.texto) }; }),
        norma: datos.fuentes[d.norma]
      };
    }

    /* RER vs RMT (solo impuesto a la renta, con las tasas oficiales de gob.pe).
     * RER: 1,5 % de las ventas cada mes, impuesto final.
     * RMT: 1 % adelantos + al año 10 % de la ganancia hasta 15 UIT (S/ 82 500).
     * Con ventas hasta el límite del RER el RMT conviene si la ganancia del año
     * es menor que rer_tasa / rmt_renta_t1 de las ventas del año (15 %). */
    function compararRerRmt(ventasMes) {
      const ventasAnio = ventasMes * 12;
      const rerAnio = ventasAnio * K.rer_tasa / 100;
      const umbral = rerAnio / (K.rmt_renta_t1 / 100);
      return {
        ventasAnio: ventasAnio,
        rerMes: ventasMes * K.rer_tasa / 100,
        rerAnio: rerAnio,
        rmtAdelantoMes: ventasMes * K.rmt_cuenta_tasa / 100,
        umbralGananciaAnio: umbral,
        umbralPct: K.rer_tasa / K.rmt_renta_t1 * 100,
        valido: umbral <= K.rmt_tramo
      };
    }

    /* Renta anual total según la ganancia del año (ventas menos todos tus gastos).
     * RER: 1,5 % de las ventas, impuesto final. RMT: 10 % de la ganancia hasta 15 UIT y 29,5 % el resto
     * (los adelantos mensuales se descuentan, por eso no suman aparte). */
    function costoRentaAnual(ventasMes, ganancia) {
      const rer = ventasMes * 12 * K.rer_tasa / 100;
      const t1 = Math.min(ganancia, K.rmt_tramo);
      const t2 = Math.max(0, ganancia - K.rmt_tramo);
      const rmt = t1 * K.rmt_renta_t1 / 100 + t2 * K.rmt_renta_t2 / 100;
      const dif = rer - rmt;
      return { rer: rer, rmt: rmt, masBarato: Math.abs(dif) < 0.5 ? 'igual' : dif > 0 ? 'RMT' : 'RER', ahorro: Math.abs(dif) };
    }

    // Escalón de la escalera según las ventas del año (límites oficiales)
    function escalonPorVentas(ventasMes) {
      const a = ventasMes * 12;
      if (a <= K.nrus_anio) return 'NRUS';
      if (a <= K.rer_anio) return 'RER';
      if (a <= K.rmt_limite_anio) return 'RMT';
      return 'RG';
    }

    function limiteMensual(regimen) {
      const r = datos.riesgo.limites_mensuales[regimen];
      if (!r) throw new Error('régimen desconocido ' + regimen);
      const v = r.mensual || r.anual;
      const x = typeof v === 'string' ? K[v.slice(1)] : v;
      return { nombre: r.nombre, mensual: r.mensual ? x : x / 12, nota: texto(r.nota) };
    }

    return {
      inferir: inferir,
      evaluar: evaluar,
      limiteMensual: limiteMensual,
      compararRerRmt: compararRerRmt,
      costoRentaAnual: costoRentaAnual,
      escalonPorVentas: escalonPorVentas,
      ficha: ficha,
      escalera: datos.escalera,
      constantes: K,
      texto: texto,
      datos: datos
    };
  }

  /* ---------- 2. Lógica difusa ---------- */

  function izq(x, c, d) { return x <= c ? 1 : x >= d ? 0 : (d - x) / (d - c); }
  function der(x, a, b) { return x >= b ? 1 : x <= a ? 0 : (x - a) / (b - a); }
  function tri(x, a, b, c) { return x <= a || x >= c ? 0 : x <= b ? (x - a) / (b - a) : (c - x) / (c - b); }

  const USO = {
    bajo: function (x) { return izq(x, 50, 75); },
    medio: function (x) { return tri(x, 50, 75, 95); },
    alto: function (x) { return der(x, 75, 95); }
  };
  const CREC = {
    bajo: function (x) { return izq(x, 2, 5); },
    medio: function (x) { return tri(x, 2, 6, 10); },
    alto: function (x) { return der(x, 6, 10); }
  };
  const RIESGO = {
    bajo: function (x) { return izq(x, 20, 45); },
    medio: function (x) { return tri(x, 25, 50, 75); },
    alto: function (x) { return der(x, 55, 80); }
  };
  // [uso, crecimiento] -> riesgo
  const REGLAS_DIFUSAS = [
    ['bajo', 'bajo', 'bajo'], ['bajo', 'medio', 'bajo'], ['bajo', 'alto', 'medio'],
    ['medio', 'bajo', 'bajo'], ['medio', 'medio', 'medio'], ['medio', 'alto', 'alto'],
    ['alto', 'bajo', 'medio'], ['alto', 'medio', 'alto'], ['alto', 'alto', 'alto']
  ];
  const ORDEN = ['bajo', 'medio', 'alto'];

  function riesgoDifuso(ventasMes, limiteMes, crecimientoPct) {
    const uso = (ventasMes / limiteMes) * 100;
    const crec = Math.max(0, crecimientoPct);
    const proyeccion = ventasMes * (1 + crecimientoPct / 100);

    const fuerza = { bajo: 0, medio: 0, alto: 0 };
    REGLAS_DIFUSAS.forEach(function (r) {
      const f = Math.min(USO[r[0]](uso), CREC[r[1]](crec));
      if (f > fuerza[r[2]]) fuerza[r[2]] = f;
    });

    let num = 0, den = 0;
    for (let x = 0; x <= 100; x++) {
      let m = 0;
      ORDEN.forEach(function (n) { m = Math.max(m, Math.min(fuerza[n], RIESGO[n](x))); });
      num += x * m;
      den += m;
    }
    const puntaje = den ? num / den : 0;

    let nivel = 'bajo';
    ORDEN.forEach(function (n) { if (fuerza[n] > 0 && fuerza[n] >= fuerza[nivel]) nivel = n; });

    const superado = ventasMes > limiteMes;
    if (superado) nivel = 'alto';

    // Meses hasta pasarse del límite si el crecimiento mensual se mantiene
    let meses = null;
    if (!superado && crecimientoPct > 0) {
      meses = Math.floor(Math.log(limiteMes / ventasMes) / Math.log(1 + crecimientoPct / 100)) + 1;
    }

    return {
      nivel: nivel,
      puntaje: Math.round(puntaje),
      usoPct: uso,
      usoProyectadoPct: (proyeccion / limiteMes) * 100,
      proyeccion: proyeccion,
      limite: limiteMes,
      superado: superado,
      superaraProximoMes: !superado && proyeccion > limiteMes,
      meses: meses,
      grados: fuerza,
      gradosUso: { bajo: USO.bajo(uso), medio: USO.medio(uso), alto: USO.alto(uso) },
      gradosCrec: { bajo: CREC.bajo(crec), medio: CREC.medio(crec), alto: CREC.alto(crec) }
    };
  }

  // Ventas de hoy a n meses si el crecimiento mensual se mantiene
  function proyeccion(ventasMes, crecimientoPct, meses) {
    const salida = [];
    for (let m = 0; m <= meses; m++) {
      salida.push({ mes: m, ventas: ventasMes * Math.pow(1 + crecimientoPct / 100, m) });
    }
    return salida;
  }

  // Tabla en CSV (comillas dobles escapadas; las celdas que empiezan con = + - @ se neutralizan para que
  // una hoja de cálculo no las ejecute como fórmula).
  function crearCSV(columnas, filas) {
    function celda(v) {
      let t = v === null || v === undefined ? '' : String(v);
      if (/^[=+\-@\t\r]/.test(t) && isNaN(Number(t))) t = "'" + t;
      return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
    }
    const lineas = [columnas.map(function (c) { return celda(c.titulo); }).join(',')];
    filas.forEach(function (f) {
      lineas.push(columnas.map(function (c) { return celda(f[c.clave]); }).join(','));
    });
    return lineas.join('\r\n') + '\r\n';
  }

  /* ---------- 3. Cronograma ---------- */

  // Archivo de calendario (.ics) con las fechas elegidas; aviso un día antes. ahoraUTC: "20261201T120000Z"
  function crearICS(eventos, ahoraUTC) {
    function esc(t) { return String(t).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n'); }
    function ymd(iso) { return iso.replace(/-/g, ''); }
    function siguiente(iso) {
      const p = iso.split('-').map(Number);
      const d = new Date(Date.UTC(p[0], p[1] - 1, p[2] + 1));
      return d.getUTCFullYear() + ('0' + (d.getUTCMonth() + 1)).slice(-2) + ('0' + d.getUTCDate()).slice(-2);
    }
    const l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Yanapa RUC//ES', 'CALSCALE:GREGORIAN'];
    eventos.forEach(function (e) {
      l.push('BEGIN:VEVENT', 'UID:' + e.uid + '@yanapa-ruc', 'DTSTAMP:' + ahoraUTC,
        'DTSTART;VALUE=DATE:' + ymd(e.fecha), 'DTEND;VALUE=DATE:' + siguiente(e.fecha),
        'SUMMARY:' + esc(e.titulo), 'DESCRIPTION:' + esc(e.descripcion),
        'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(e.titulo), 'END:VALARM', 'END:VEVENT');
    });
    l.push('END:VCALENDAR');
    return l.join('\r\n') + '\r\n';
  }


  function crearCronograma(datos) {
    function dias(a, b) {
      const pa = a.split('-').map(Number), pb = b.split('-').map(Number);
      return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
    }
    function todas(digito) {
      const g = datos.grupos[String(digito)];
      if (!g) throw new Error('dígito inválido: ' + digito);
      return datos.periodos.map(function (p) { return { periodo: p.etiqueta, fecha: p.venc[g] }; });
    }
    function proximos(digito, hoy, n) {
      const lista = todas(digito);
      const futuros = lista.filter(function (f) { return f.fecha >= hoy; }).slice(0, n || 3);
      futuros.forEach(function (f) { f.dias = dias(hoy, f.fecha); });
      return {
        grupo: datos.grupos[String(digito)],
        proximos: futuros,
        todas: lista.map(function (f) { return { periodo: f.periodo, fecha: f.fecha, pasada: f.fecha < hoy }; }),
        ultimaFecha: lista[lista.length - 1].fecha,
        sinDatos: futuros.length === 0
      };
    }
    function fecha(digito, etiqueta) {
      const g = datos.grupos[String(digito)];
      const p = datos.periodos.find(function (x) { return x.etiqueta === etiqueta; });
      return p ? p.venc[g] : null;
    }
    return { proximos: proximos, fecha: fecha, datos: datos };
  }

  /* ---------- 4. Preguntas libres (solo con fuente) ---------- */

  const MUY_COMUNES = { que: 1, los: 1, las: 1, una: 1, uno: 1, del: 1, con: 1, por: 1, para: 1, como: 1, cual: 1, cuales: 1, mis: 1, sus: 1, hay: 0, puedo: 1, tengo: 1 };

  function tokens(s) {
    return quitarTildes(s).replace(/[^a-z0-9ñ\s]/g, ' ').split(/\s+/).filter(function (t) {
      return t.length > 2 && !MUY_COMUNES[t];
    });
  }
  function igual(a, b) {
    if (a === b) return true;
    return a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5);
  }

  function crearAsistente(datos) {
    const indice = datos.fragmentos.map(function (f) {
      return { f: f, claves: tokens(f.claves.join(' ')) };
    });
    function responder(pregunta) {
      const t = tokens(pregunta).filter(function (w, i, a) { return a.indexOf(w) === i; }); // sin repetidas
      let mejor = null, mejorN = 0;
      indice.forEach(function (it) {
        let n = 0;
        t.forEach(function (w) { if (it.claves.some(function (c) { return igual(w, c); })) n++; });
        if (n > mejorN) { mejorN = n; mejor = it.f; }
      });
      if (mejor && mejorN >= 2) {
        return { encontrado: true, texto: mejor.texto, fuente: mejor.fuente, url: mejor.url, id: mejor.id };
      }
      return {
        encontrado: false,
        texto: 'No tengo esa información. Solo puedo responder sobre regímenes tributarios, comprobantes y fechas de declaración. Consulta en SUNAT o con un contador.',
        fuente: 'Orientación tributaria de SUNAT',
        url: datos.enlace_sunat,
        id: null
      };
    }
    return { responder: responder };
  }

  return {
    miles: miles,
    crearMotor: crearMotor,
    riesgoDifuso: riesgoDifuso,
    proyeccion: proyeccion,
    crearCSV: crearCSV,
    crearICS: crearICS,
    crearCronograma: crearCronograma,
    crearAsistente: crearAsistente
  };
});
