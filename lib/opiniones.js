/* Yanapa RUC · opiniones anónimas
 *
 * Lo único que se guarda cuando alguien toca «¿Te sirvió?»: sí o no, y a qué
 * respuesta de SUNAT o a qué régimen se refiere. Nada más: ni la pregunta,
 * ni montos, ni DNI, ni RUC, ni IP, ni hora exacta (solo el día).
 *
 * Funciona igual en el navegador, en el servidor y en Node (require) para las pruebas.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaOpiniones = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var TIPOS = ['respuesta', 'regimen'];
  var REGIMENES = ['NRUS', 'RER', 'RER_RMT', 'RMT', 'RG'];
  var MAX_CUERPO = 300; // bytes: un voto válido nunca pesa más

  // Devuelve { tipo, clave, util } si el voto es válido; si no, null.
  // idsRespuesta: ids de los fragmentos de SUNAT que existen.
  function validar(x, idsRespuesta) {
    if (!x || typeof x !== 'object' || Array.isArray(x)) return null;
    var claves = Object.keys(x);
    if (claves.length !== 3 || claves.some(function (k) { return ['tipo', 'clave', 'util'].indexOf(k) < 0; })) return null;
    if (typeof x.util !== 'boolean' || TIPOS.indexOf(x.tipo) < 0 || typeof x.clave !== 'string') return null;
    if (x.tipo === 'regimen' && REGIMENES.indexOf(x.clave) < 0) return null;
    if (x.tipo === 'respuesta' && (idsRespuesta || []).indexOf(x.clave) < 0) return null;
    return { tipo: x.tipo, clave: x.clave, util: x.util };
  }

  // Filas de la base ({ tipo, clave, si, no }) → resumen para el informe
  function resumir(filas) {
    var r = { total: 0, si: 0, no: 0, respuestas: [], regimenes: [] };
    (filas || []).forEach(function (f) {
      var si = Number(f.si) || 0, no = Number(f.no) || 0;
      r.si += si; r.no += no; r.total += si + no;
      (f.tipo === 'regimen' ? r.regimenes : r.respuestas).push({ clave: f.clave, si: si, no: no });
    });
    r.porcentajeUtil = r.total ? Math.round((r.si / r.total) * 100) : null;
    return r;
  }

  return { TIPOS: TIPOS, REGIMENES: REGIMENES, MAX_CUERPO: MAX_CUERPO, validar: validar, resumir: resumir };
});
