/* Yanapa RUC · tres técnicas del curso que trabajan con los datos del negocio, escritas a mano y sin librerías:
 *  1. regresion: la tendencia de las ventas por mínimos cuadrados (como el laboratorio de la sesión 3).
 *  2. red: una red neuronal pequeña (3 entradas, 4 neuronas ocultas, 1 salida) que aprende de los meses anteriores.
 *  3. genetico: un algoritmo genético que arma el plan de compras que más gana con el presupuesto que hay.
 * Todo corre en el dispositivo y da lo mismo cada vez (azar con semilla), para que se pueda probar en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaIA = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const r2 = function (x) { return Math.round(x * 100) / 100; };
  // Azar repetible: con la misma semilla, los mismos números
  function azar(semilla) {
    let a = semilla >>> 0;
    return function () { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  /* ---------- 1. Regresión lineal ---------- */
  // y: montos de meses seguidos. Devuelve { a, b, r2, siguiente, linea } o null con menos de 3
  function regresion(y) {
    const n = y.length;
    if (n < 3) return null;
    const mx = (n - 1) / 2, my = y.reduce(function (s, v) { return s + v; }, 0) / n;
    let sxy = 0, sxx = 0, syy = 0;
    y.forEach(function (v, x) { sxy += (x - mx) * (v - my); sxx += (x - mx) * (x - mx); syy += (v - my) * (v - my); });
    const b = sxy / sxx, a = my - b * mx;
    return { a: r2(a), b: r2(b), r2: syy ? Math.round(sxy * sxy / (sxx * syy) * 100) / 100 : 1, siguiente: Math.max(0, Math.round(a + b * n)), linea: y.map(function (_, x) { return r2(a + b * x); }) };
  }

  /* ---------- 2. Red neuronal ---------- */
  const K = 3, OCULTAS = 4;
  function crear(semilla) {
    const u = azar(semilla), w = function () { return (u() - 0.5) * 1.2; };
    return { w1: Array.from({ length: OCULTAS }, function () { return Array.from({ length: K }, w); }), b1: Array.from({ length: OCULTAS }, function () { return 0; }), w2: Array.from({ length: OCULTAS }, w), b2: 0 };
  }
  function adelante(m, x) {
    const h = m.w1.map(function (fila, j) { return Math.tanh(fila.reduce(function (s, wi, i) { return s + wi * x[i]; }, m.b1[j])); });
    return { h: h, y: h.reduce(function (s, hj, j) { return s + hj * m.w2[j]; }, m.b2) };
  }
  // Retropropagación con descenso de gradiente sobre todos los ejemplos. Devuelve el error de cada vuelta
  function entrenar(m, ejemplos, vueltas, paso) {
    const perdidas = [];
    for (let e = 0; e < vueltas; e++) {
      const g = { w1: m.w1.map(function (f) { return f.map(function () { return 0; }); }), b1: m.b1.map(function () { return 0; }), w2: m.w2.map(function () { return 0; }), b2: 0 };
      let p = 0;
      ejemplos.forEach(function (ej) {
        const f = adelante(m, ej.x), d = f.y - ej.y;
        p += d * d;
        g.b2 += d;
        f.h.forEach(function (hj, j) {
          g.w2[j] += d * hj;
          const dh = d * m.w2[j] * (1 - hj * hj);
          g.b1[j] += dh;
          ej.x.forEach(function (xi, i) { g.w1[j][i] += dh * xi; });
        });
      });
      const n = ejemplos.length;
      m.b2 -= paso * g.b2 / n;
      m.w2 = m.w2.map(function (w, j) { return w - paso * g.w2[j] / n; });
      m.b1 = m.b1.map(function (b, j) { return b - paso * g.b1[j] / n; });
      m.w1 = m.w1.map(function (f, j) { return f.map(function (w, i) { return w - paso * g.w1[j][i] / n; }); });
      perdidas.push(p / n);
    }
    return perdidas;
  }
  /* y: ventas de meses seguidos ya cerrados. Necesita 6: con 3 de entrada, quedan 3 ejemplos para aprender.
   * Primero se prueba: aprende sin el último mes y se compara su pronóstico con lo que pasó (error).
   * Luego aprende con todos y pronostica el mes que sigue. Devuelve null si no alcanza. */
  function red(y, opc) {
    if (y.length < 6 || y.some(function (v) { return !(v >= 0); })) return null;
    const o = Object.assign({ vueltas: 1500, paso: 0.1, semilla: 7 }, opc), escala = Math.max.apply(null, y) || 1, z = y.map(function (v) { return v / escala; });
    const ejemplos = function (l) { const s = []; for (let i = K; i < l.length; i++) s.push({ x: l.slice(i - K, i), y: l[i] }); return s; };
    const prueba = crear(o.semilla);
    entrenar(prueba, ejemplos(z.slice(0, -1)), o.vueltas, o.paso);
    const dijo = adelante(prueba, z.slice(-K - 1, -1)).y * escala, real = y[y.length - 1];
    const m = crear(o.semilla), perdidas = entrenar(m, ejemplos(z), o.vueltas, o.paso);
    return {
      siguiente: Math.max(0, Math.round(adelante(m, z.slice(-K)).y * escala)),
      error: real ? Math.round(Math.abs(dijo - real) / real * 100) : null, // en %
      perdidas: perdidas.filter(function (_, i) { return i % Math.ceil(o.vueltas / 40) === 0; }).concat(perdidas[perdidas.length - 1]).map(function (p) { return Math.round(p * 1e5) / 1e5; }),
      ejemplos: y.length - K, entradas: K, ocultas: OCULTAS
    };
  }

  /* ---------- 3. Algoritmo genético ---------- */
  /* productos: [{ id, nombre, precio, costo, stock, ritmo }] (ritmo: cuántos vende al día). dias: para cuánto tiempo comprar.
   * Cada individuo dice cuántos comprar de cada producto. Gana el que más ganancia espera sin pasarse del presupuesto:
   * lo que no se alcanza a vender en esos días no suma. */
  function genetico(productos, presupuesto, opc) {
    const o = Object.assign({ dias: 30, poblacion: 40, generaciones: 60, mutacion: 0.15, semilla: 11 }, opc);
    const l = productos.filter(function (p) { return p.costo > 0 && p.precio > p.costo && p.ritmo > 0; }).map(function (p) {
      const falta = Math.max(0, Math.ceil(p.ritmo * o.dias - Math.max(0, p.stock || 0)));
      return Object.assign({}, p, { falta: falta, gana: p.precio - p.costo });
    }).filter(function (p) { return p.falta > 0; });
    if (!l.length || !(presupuesto > 0)) return null;
    const u = azar(o.semilla), entero = function (n) { return Math.floor(u() * (n + 1)); };
    const costo = function (g) { return g.reduce(function (s, q, i) { return s + q * l[i].costo; }, 0); };
    const valor = function (g) { const c = costo(g); return c > presupuesto ? presupuesto - c : g.reduce(function (s, q, i) { return s + Math.min(q, l[i].falta) * l[i].gana; }, 0); };
    let pob = Array.from({ length: o.poblacion }, function () { return l.map(function (p) { return entero(Math.min(p.falta, Math.floor(presupuesto / p.costo))); }); });
    const mejores = [];
    let mejor = null;
    for (let gen = 0; gen < o.generaciones; gen++) {
      const notas = pob.map(valor);
      notas.forEach(function (v, i) { if (!mejor || v > mejor.v) mejor = { g: pob[i].slice(), v: v }; });
      mejores.push(Math.round(Math.max(0, mejor.v)));
      const torneo = function () { const a = entero(pob.length - 1), b = entero(pob.length - 1); return notas[a] >= notas[b] ? pob[a] : pob[b]; };
      const hijos = [mejor.g.slice()]; // el mejor pasa siempre (elitismo)
      while (hijos.length < o.poblacion) {
        const p1 = torneo(), p2 = torneo();
        hijos.push(p1.map(function (q, i) {
          let x = u() < 0.5 ? q : p2[i]; // cruce uniforme
          if (u() < o.mutacion) x = Math.max(0, Math.min(l[i].falta, x + Math.round((u() - 0.5) * Math.max(2, l[i].falta / 3))));
          return x;
        }));
      }
      pob = hijos;
    }
    const plan = l.map(function (p, i) { return { id: p.id, nombre: p.nombre, cant: mejor.g[i], costo: r2(mejor.g[i] * p.costo), gana: r2(Math.min(mejor.g[i], p.falta) * p.gana) }; }).filter(function (x) { return x.cant > 0; });
    return { plan: plan, costo: r2(costo(mejor.g)), ganancia: r2(mejor.v), generaciones: mejores, poblacion: o.poblacion, dias: o.dias };
  }

  /* ---------- 4. k-means: grupos de clientes ---------- */
  /* puntos: [{ id, nombre, x: veces que compró, y: cuánto gastó }]. Agrupa en k grupos por cercanía.
   * Las dos medidas se llevan a la misma escala (0 a 1) para que una no pese más que la otra. */
  function kmeans(puntos, k, opc) {
    const o = Object.assign({ vueltas: 50, semilla: 3 }, opc);
    if (puntos.length < k || k < 2) return null;
    const mx = Math.max.apply(null, puntos.map(function (p) { return p.x; })) || 1, my = Math.max.apply(null, puntos.map(function (p) { return p.y; })) || 1;
    const z = puntos.map(function (p) { return [p.x / mx, p.y / my]; });
    const d2 = function (a, b) { return (a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]); };
    // k-means++: el primer centro al azar, los demás lejos de los ya elegidos
    const u = azar(o.semilla), centros = [z[Math.floor(u() * z.length)]];
    while (centros.length < k) {
      const dist = z.map(function (p) { return Math.min.apply(null, centros.map(function (c) { return d2(p, c); })); });
      const tot = dist.reduce(function (s, v) { return s + v; }, 0); let r = u() * tot, i = 0;
      while (i < z.length - 1 && (r -= dist[i]) > 0) i++;
      centros.push(z[i]);
    }
    let grupo = [], vueltas = 0;
    for (; vueltas < o.vueltas; vueltas++) {
      const nuevo = z.map(function (p) { let m = 0; centros.forEach(function (c, j) { if (d2(p, c) < d2(p, centros[m])) m = j; }); return m; });
      if (nuevo.join() === grupo.join()) break;
      grupo = nuevo;
      centros.forEach(function (_, j) { const l = z.filter(function (__, i) { return grupo[i] === j; }); if (l.length) centros[j] = [l.reduce(function (s, p) { return s + p[0]; }, 0) / l.length, l.reduce(function (s, p) { return s + p[1]; }, 0) / l.length]; });
    }
    // Los grupos van de los que más gastan a los que menos
    const orden = centros.map(function (c, j) { return [c[1] + c[0] * 0.01, j]; }).sort(function (a, b) { return b[0] - a[0]; }).map(function (x) { return x[1]; });
    return { grupos: orden.map(function (j) { return { centro: { x: r2(centros[j][0] * mx), y: r2(centros[j][1] * my) }, miembros: puntos.filter(function (_, i) { return grupo[i] === j; }) }; }), vueltas: vueltas };
  }

  /* ---------- 5. Árbol de decisión (ID3) ---------- */
  /* filas: [{ ...atributos con pocos valores, clase }]. En cada paso elige la pregunta que más ordena las clases
   * (la de mayor ganancia de información, con entropía). Para cuando el grupo es de una sola clase o es chico. */
  const entropia = function (l) {
    const c = {}; l.forEach(function (f) { c[f.clase] = (c[f.clase] || 0) + 1; });
    return Object.keys(c).reduce(function (s, k) { const p = c[k] / l.length; return s - p * Math.log2(p); }, 0);
  };
  const mayoria = function (l) { const c = {}; l.forEach(function (f) { c[f.clase] = (c[f.clase] || 0) + 1; }); return Object.keys(c).sort(function (a, b) { return c[b] - c[a] || (a < b ? -1 : 1); })[0]; };
  function arbol(filas, atributos, minimo) {
    minimo = minimo || 2;
    const base = { n: filas.length, clase: mayoria(filas), pureza: filas.filter(function (f) { return f.clase === mayoria(filas); }).length / filas.length };
    const h = entropia(filas);
    if (!filas.length || h === 0 || !atributos.length || filas.length < minimo * 2) return base;
    let mejor = null;
    atributos.forEach(function (a) {
      const valores = Array.from(new Set(filas.map(function (f) { return f[a]; }))).sort();
      if (valores.length < 2) return;
      const resto = valores.reduce(function (s, v) { const l = filas.filter(function (f) { return f[a] === v; }); return s + l.length / filas.length * entropia(l); }, 0);
      if (!mejor || h - resto > mejor.ganancia) mejor = { atributo: a, ganancia: h - resto, valores: valores };
    });
    if (!mejor || mejor.ganancia < 0.01) return base;
    return Object.assign(base, { pregunta: mejor.atributo, ganancia: Math.round(mejor.ganancia * 100) / 100,
      ramas: mejor.valores.map(function (v) { return { valor: v, hijo: arbol(filas.filter(function (f) { return f[mejor.atributo] === v; }), atributos.filter(function (x) { return x !== mejor.atributo; }), minimo) }; }) });
  }
  function clasificar(nodo, fila) {
    while (nodo.ramas) { const r = nodo.ramas.find(function (x) { return x.valor === fila[nodo.pregunta]; }); if (!r) break; nodo = r.hijo; }
    return nodo.clase;
  }

  return { azar: azar, regresion: regresion, red: red, genetico: genetico, kmeans: kmeans, arbol: arbol, clasificar: clasificar, entropia: entropia };
});
