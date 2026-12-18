/* Yanapa RUC · el contador del negocio: contesta con lo que la persona anotó y vendió.
 * Solo responde lo que puede calcular; lo demás devuelve null y lo contesta SUNAT (lib/engine.js).
 * x: { motor, negocio, docs, productos, hoy, soles } */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./contable'), require('./ventas'), require('./libros'));
  else root.YanapaContador = factory(root.YanapaContable, root.YanapaVentas, root.YanapaLibros);
})(typeof self !== 'undefined' ? self : this, function (Contable, Ventas, Libros) {
  'use strict';

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
  const llano = function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/septiembre/g, 'setiembre').replace(/[¿?¡!.,;:]/g, ' ').replace(/\s+/g, ' ').trim(); };
  const ir = function (vista, texto) { return [{ tipo: 'ir', vista: vista, texto: texto }]; };
  const cantidad = function (n) { return String(n).replace('.', ','); };

  // «en octubre», «el mes pasado», «hoy»: qué tiempo pregunta
  function cuando(q, hoy) {
    const este = hoy.slice(0, 7);
    if (/\bhoy\b/.test(q)) return { dia: hoy, nombre: 'hoy' };
    if (/\bayer\b/.test(q)) return { dia: new Date(Date.parse(hoy + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10), nombre: 'ayer' };
    if (/mes (pasado|anterior)/.test(q)) return { mes: Contable.moverMes(este, -1) };
    const i = MESES.findIndex(function (m) { return new RegExp('\\b' + m + '\\b').test(q); });
    if (i >= 0) { const m = String(i + 1).padStart(2, '0'), a = Number(este.slice(0, 4)); return { mes: (a + '-' + m > este ? a - 1 : a) + '-' + m }; }
    return { mes: este };
  }

  function responder(pregunta, x) {
    const q = llano(pregunta), S = x.soles, cuentas = x.negocio.cuentas || {};
    if (!q || /^(que es|que son|que pasa|que significa|como (saco|declaro|pago|emito|hago))\b/.test(q)) return null; // eso lo contesta SUNAT
    const decir = function (texto, acciones) { return { intencion: 'negocio', texto: texto, acciones: acciones || [] }; };
    const deudas = Contable.deudas(cuentas);

    if (/(me deben|quien(es)? me debe|por cobrar|debe(n)? (mis )?clientes|fiad[oa]s?\b)/.test(q)) {
      if (!deudas.nCobrar) return decir('Nadie te debe.');
      const l = []; Object.keys(cuentas).forEach(function (m) { cuentas[m].forEach(function (e) { if (e.tipo === 'venta' && e.debe) l.push(e); }); });
      l.sort(function (a, b) { return b.monto - a.monto; });
      return decir('Te deben ' + S(deudas.porCobrar) + '. ' + l.slice(0, 3).map(function (e) { return (e.nota || 'Sin nombre') + ': ' + S(e.monto); }).join('. ') + '.', ir('ventas:deben', 'Ver quién me debe'));
    }
    if (/(cuanto|a quien(es)?|que) (les )?debo\b|por pagar a proveedor/.test(q) && !/sunat|impuesto|declar/.test(q)) {
      return deudas.nPagar ? decir('Debes ' + S(deudas.porPagar) + ' de ' + (deudas.nPagar === 1 ? 'una compra' : deudas.nPagar + ' compras') + '.', ir('compras:debo', 'Ver qué debo')) : decir('No debes nada de tus compras.');
    }

    const productos = x.productos || [], pl = function (s) { return llano(s).replace(/(es|s)\b/g, ''); };
    if (/(queda|quedan|hay|stock|tengo) /.test(q + ' ') && /(cuant|stock|queda)/.test(q)) {
      const p = productos.find(function (y) { const n = pl(y.nombre); return n && (pl(q).indexOf(n) >= 0 || n.split(' ').some(function (w) { return w.length > 3 && pl(q).split(' ').indexOf(w) >= 0; })); });
      if (p) {
        if (p.stock == null) return decir('De «' + p.nombre + '» no llevas la cuenta de cuánto queda.', ir('productos', 'Ver productos'));
        const d = Ventas.dura(p, x.docs, x.hoy);
        return decir('Te quedan ' + cantidad(p.stock) + ' de «' + p.nombre + '»' + (d == null ? '.' : '. Al ritmo que vendes, alcanza para ' + (d < 1 ? 'menos de un día.' : d === 1 ? '1 día.' : d + ' días.')), ir('productos', 'Ver productos'));
      }
    }
    if (/(que|cual(es)?).*(se (me )?(acaba|agota|termina)|falta(n)? (comprar|reponer)|debo (comprar|reponer)|repongo)|poco stock|se me acaba/.test(q)) {
      if (!productos.length) return decir('Aún no tienes productos anotados. Agrégalos y te aviso antes de que se acaben.', ir('productos', 'Agregar productos'));
      const l = Ventas.reponer(productos, x.docs, x.hoy);
      return l.length ? decir('Conviene reponer: ' + l.slice(0, 4).map(function (r) { return r.producto.nombre + (r.producto.stock <= 0 ? ' (se acabó)' : ' (quedan ' + cantidad(r.producto.stock) + ')'); }).join(', ') + '.', ir('productos', 'Ver productos')) : decir('Por ahora no te falta nada.', ir('productos', 'Ver productos'));
    }
    if (/(mas (se )?vend|mejor producto|que vendo mas)/.test(q)) {
      const l = Ventas.masVendidos(x.docs);
      return l.length ? decir('Lo que más vendes es «' + l[0].nombre + '»: ' + S(l[0].monto) + '.' + (l[1] ? ' Le sigue «' + l[1].nombre + '», con ' + S(l[1].monto) + '.' : ''), ir('reportes', 'Ver reportes')) : decir('Todavía no lo sé. Lo aprendo de tus boletas y facturas.', ir('vender', 'Hacer una venta'));
    }
    if (/(mejor(es)? cliente|quien me compra mas|cliente.*mas compra)/.test(q)) {
      const c = Ventas.clientes(x.docs, cuentas)[0];
      return c ? decir('Tu mejor cliente es ' + c.nombre + ': te compró ' + S(c.total) + ' en ' + (c.veces === 1 ? 'una compra' : c.veces + ' compras') + '.') : decir('Todavía no lo sé. Pon el nombre del cliente en tus boletas y lo aprendo.', ir('vender', 'Hacer una venta'));
    }

    const que = /(gan[eo]|ganancia|me queda|utilidad|como (me )?va|como voy|resumen)/.test(q) ? 'queda' : /(vend|venta)/.test(q) ? 'ventas' : /(gast|compr)/.test(q) ? 'compras' : null;
    if (que && (/(cuanto|cuanta|como (me )?va|como voy|resumen|total)/.test(q))) {
      const t = cuando(q, x.hoy);
      if (t.dia) {
        const l = (cuentas[t.dia.slice(0, 7)] || []).filter(function (e) { return e.fecha === t.dia && e.tipo === (que === 'compras' ? 'compra' : 'venta'); });
        const s = l.reduce(function (a, e) { return a + (e.resta ? -e.monto : e.monto); }, 0), v = que === 'compras' ? 'compraste' : 'vendiste';
        return decir(l.length ? (t.nombre === 'hoy' ? 'Hoy ' : 'Ayer ') + v + ' ' + S(s) + '.' : (t.nombre === 'hoy' ? 'Hoy' : 'Ayer') + ' no hay nada anotado.', ir(que === 'compras' ? 'compras' : 'ventas', que === 'compras' ? 'Ver compras' : 'Ver ventas'));
      }
      const d = Contable.mes(x.motor, x.negocio, t.mes), nombre = MESES[Number(t.mes.slice(5)) - 1];
      if (!d) return decir('De ' + nombre + ' no hay nada anotado.', ir('ventas', 'Anotar'));
      if (que === 'ventas') return decir('En ' + nombre + ' vendiste ' + S(d.ventas) + '.', ir('ventas', 'Ver ventas'));
      if (que === 'compras') return decir('En ' + nombre + ' compraste ' + S(d.compras) + '.' + (d.gastos[0] && d.gastos[0].id ? ' Lo más alto fue ' + d.gastos[0].nombre.toLowerCase() + ': ' + S(d.gastos[0].monto) + '.' : ''), ir('compras', 'Ver compras'));
      if (/(gan[eo]|ganancia|utilidad)/.test(q) && (cuentas[t.mes] || []).length) {
        const g = Libros.delMes(x.motor, x.negocio, t.mes);
        return decir('En ' + nombre + (g.ganancia < 0 ? ' perdiste ' : ' ganaste ') + 'cerca de ' + S(Math.abs(g.ganancia)) + ', ya sin el IGV ni la renta.', ir('reportes', 'Ver la cuenta'));
      }
      return decir('En ' + nombre + ' vendiste ' + S(d.ventas) + ' y compraste ' + S(d.compras) + '. ' + (d.sunat ? 'Después de pagar ' + S(d.sunat) + ' a SUNAT, ' : '') + (d.queda < 0 ? (d.sunat ? 'te faltan ' : 'Te faltan ') + S(-d.queda) : (d.sunat ? 'te quedan ' : 'Te quedan ') + S(d.queda)) + '.', ir('reportes', 'Ver reportes'));
    }
    return null;
  }

  // «Vendí 3 chompas a 160»: son 3 × 160. Devuelve { cant, precio } o null
  function porCada(frase) {
    const m = /\b(\d{1,4}) [a-z][^\d]*? a (?:s\/ ?)?(\d+(?:[.,]\d{1,2})?)(?: soles)?(?: cada un[oa]| c\/u)?\b/.exec(String(frase).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''));
    return m && Number(m[1]) > 1 ? { cant: Number(m[1]), precio: Number(m[2].replace(',', '.')) } : null;
  }

  return { responder: responder, porCada: porCada };
});
