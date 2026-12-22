/* Yanapa RUC · los planes y qué módulo abre cada uno.
 * Regla de oro: bajar de plan NO borra nada. Los datos se quedan; el módulo se bloquea y se vuelve a abrir al subir.
 * Sin red ni pantalla: se prueba en Node. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.YanapaPlanes = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Cada módulo es una llave; las pantallas preguntan por ella, nunca por el nombre del plan
  const MODULOS = ['orientacion', 'ventas', 'compras', 'impuestos', 'libros', 'productos', 'proveedores', 'tienda', 'despachos', 'cotizador', 'contador', 'dominio'];

  const PLANES = [
    {
      id: 'radar', nombre: 'Radar Free', precio: 0, nivel: 0,
      para: 'Para saber qué te toca, sin cuenta y sin pagar nada.',
      incluye: ['orientacion'],
      regimen: null
    },
    {
      id: 'arranque', nombre: 'Arranque Perú', precio: null, nivel: 1,
      para: 'Para quien recién empieza y declara una cuota fija.',
      incluye: ['orientacion', 'ventas', 'compras', 'impuestos', 'libros'],
      regimen: 'NRUS'
    },
    {
      id: 'impulso', nombre: 'Impulso MYPE', precio: null, nivel: 2,
      para: 'Para quien ya da factura, maneja stock y vende por redes.',
      incluye: ['orientacion', 'ventas', 'compras', 'impuestos', 'libros', 'productos', 'proveedores', 'tienda'],
      regimen: 'RER'
    },
    {
      id: 'comando', nombre: 'Comando Pro', precio: null, nivel: 3,
      para: 'Para quien despacha, cotiza al por mayor y trabaja con su contador.',
      incluye: MODULOS.slice(),
      regimen: 'RMT'
    }
  ];

  const de = function (id) { return PLANES.find(function (p) { return p.id === id; }) || PLANES[0]; };

  // ¿Esta cuenta puede abrir este módulo? Es la única pregunta que hacen las pantallas
  function puede(plan, modulo) {
    return de(plan).incluye.indexOf(modulo) >= 0;
  }

  // Qué plan le calza por su régimen y por cómo vende. Es una sugerencia: nadie cambia de plan solo
  function sugerido(regimen, empresa) {
    const e = empresa || {};
    if ((e.canales || []).indexOf('redes') >= 0) return 'impulso';
    if (regimen === 'RMT' || regimen === 'RG') return 'comando';
    if (regimen === 'RER' || regimen === 'RER_RMT') return 'impulso';
    if (regimen === 'NRUS') return 'arranque';
    return 'radar';
  }

  /* Qué pasa al cambiar de plan: qué módulos se abren y cuáles se bloquean.
   * Nunca devuelve «borrar»: los datos de un módulo bloqueado siguen ahí, guardados. */
  function cambio(desde, hacia) {
    const a = de(desde).incluye, b = de(hacia).incluye;
    return {
      abre: b.filter(function (m) { return a.indexOf(m) < 0; }),
      bloquea: a.filter(function (m) { return b.indexOf(m) < 0; }),
      borra: []
    };
  }

  // El enlace gratis del negocio, a partir de su nombre. Sin tildes, sin espacios y sin repetir guiones
  function slugDe(nombre) {
    const base = String(nombre || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 32).replace(/-+$/g, '');
    return base.length >= 3 ? base : '';
  }

  return { MODULOS: MODULOS, PLANES: PLANES, de: de, puede: puede, sugerido: sugerido, cambio: cambio, slugDe: slugDe };
});
