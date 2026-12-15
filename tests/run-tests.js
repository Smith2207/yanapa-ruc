#!/usr/bin/env node
/* Pruebas de Yanapa RUC. Las pruebas mandan: todo en verde antes de mostrar.
 * Uso: node tests/run-tests.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Y = require('../lib/engine.js');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const reglas = leer('data/reglas.json');
const crono = leer('data/cronograma.json');
const frag = leer('data/fragmentos.json');
const casos = leer('data/casos.json');
const Pruebas = require('../lib/pruebas.js');

const motor = Y.crearMotor(reglas);
const leerTexto = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const COMPONENTES = fs.readdirSync(path.join(RAIZ, 'components')).filter((f) => /^[^.].*\.jsx$/.test(f)).map((f) => 'components/' + f);
const UI = COMPONENTES.concat(['app/layout.jsx', 'app/page.jsx', 'lib/perfil.js', 'lib/util.js', 'lib/datos.js']).map((f) => ({ f, t: leerTexto(f) }));
const todoUI = UI.map((x) => x.t).join('\n');
const cronograma = Y.crearCronograma(crono);
const asistente = Y.crearAsistente(frag);

let pasaron = 0, fallaron = 0;
function prueba(nombre, fn) {
  try {
    fn();
    pasaron++;
    console.log('  ✔ ' + nombre);
  } catch (e) {
    fallaron++;
    console.log('  ✘ ' + nombre + '\n      ' + e.message);
  }
}
function igual(real, esperado, msg) {
  if (JSON.stringify(real) !== JSON.stringify(esperado)) {
    throw new Error((msg || 'distinto') + ': esperado ' + JSON.stringify(esperado) + ', real ' + JSON.stringify(real));
  }
}
function cierto(cond, msg) { if (!cond) throw new Error(msg); }

/* Corre el motor como lo haría la interfaz: contesta solo lo que pregunta.
 * Lo que el caso no dice y es opcional se contesta "no sé" (null). */
function correr(entrada) {
  const hechos = {};
  const preguntadas = [];
  for (let i = 0; i < 20; i++) {
    const r = motor.inferir(hechos);
    if (r.estado === 'completo') return { r, preguntadas };
    preguntadas.push(r.hecho);
    if (entrada[r.hecho] !== undefined) hechos[r.hecho] = entrada[r.hecho];
    else if (r.opcional) hechos[r.hecho] = null;
    else throw new Error('preguntó "' + r.hecho + '", dato obligatorio que el caso no trae');
  }
  throw new Error('no terminó de preguntar');
}

console.log('\nRF-01 / RF-02 · Régimen (casos de la sección 5)');

prueba('Caso 1: bodega, ventas 4 500, compras 4 000, consumidor final → Nuevo RUS cat. 1, cuota S/ 20', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' });
  igual(r.regimen, 'NRUS');
  igual(r.categoria, 1);
  igual(r.cuota, 20);
  igual(r.comprobantes.nunca, ['Factura'], 'RF-03: nunca factura');
  cierto(r.explicacion.length >= 2 && r.explicacion.every((e) => e.texto), 'RF-02: debe explicar con reglas');
  cierto(r.explicacion.some((e) => e.norma && /gob\.pe/.test(e.norma.url)), 'RF-02: debe citar la norma');
});

prueba('Caso 2: artesano, vende 7 000, le piden factura → no Nuevo RUS, RER o RMT', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si' });
  igual(r.regimen, 'RER_RMT');
  cierto(r.comprobantes.emites.indexOf('Factura') >= 0, 'RF-03: debe poder emitir factura');
  cierto(r.explicacion.some((e) => /factura/i.test(e.texto)), 'debe explicar que pidió factura');
});

prueba('Caso 3: ferretería 30 000 al mes (360 000 al año), 4 trabajadores → RER o RMT', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 });
  igual(r.regimen, 'RER_RMT');
  cierto(r.noVerificado.indexOf('compras_mes') >= 0, 'debe avisar que no se verificaron las compras');
});

prueba('Caso 4: SAC vende 80 000 al mes (960 000 al año) → RMT', () => {
  const { r } = correr({ tipo_persona: 'juridica', ventas_mes: 80000 });
  igual(r.regimen, 'RMT');
});

prueba('Pregunta solo lo necesario (caso 4: solo tipo de persona y ventas)', () => {
  const { preguntadas } = correr({ tipo_persona: 'juridica', ventas_mes: 80000 });
  igual(preguntadas, ['tipo_persona', 'ventas_mes']);
});

prueba('Ventas sobre 1700 UIT (S/ 9 350 000 al año) → Régimen General', () => {
  const { r } = correr({ tipo_persona: 'juridica', ventas_mes: 900000 });
  igual(r.regimen, 'RG');
});

prueba('Persona natural con más de 10 personas por turno no entra al RER → RMT', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 20000, compras_mes: 10000, trabajadores: 12 });
  igual(r.regimen, 'RMT');
});

prueba('Ventas S/ 8 000 exactos con compras S/ 7 000 → Nuevo RUS categoría 2 (cuota S/ 50)', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 8000, compras_mes: 7000, pide_factura: 'no' });
  igual(r.regimen, 'NRUS');
  igual(r.categoria, 2);
  igual(r.cuota, 50);
});

console.log('\nRF-04 · Riesgo con lógica difusa');

prueba('Caso 5: Nuevo RUS cat. 2, vende 7 600 y crece 10 % → riesgo alto (7 600 × 1,10 = 8 360 > 8 000)', () => {
  const lim = motor.limiteMensual('NRUS').mensual;
  igual(lim, 8000);
  const r = Y.riesgoDifuso(7600, lim, 10);
  igual(r.nivel, 'alto');
  cierto(Math.abs(r.proyeccion - 8360) < 1e-6, 'proyección = 8 360');
  cierto(r.superaraProximoMes, 'debe avisar que se pasaría el próximo mes');
});

prueba('Ventas bajas y estables → riesgo bajo', () => {
  igual(Y.riesgoDifuso(4500, 8000, 0).nivel, 'bajo');
});

prueba('Vender S/ 7 800 con límite S/ 8 000 no es estar seguro (no es riesgo bajo)', () => {
  cierto(Y.riesgoDifuso(7800, 8000, 0).nivel !== 'bajo', 'debe ser medio o alto');
});

prueba('Ya superó el límite → riesgo alto', () => {
  const r = Y.riesgoDifuso(9000, 8000, 0);
  igual(r.nivel, 'alto');
  cierto(r.superado, 'marca límite superado');
});

prueba('El riesgo no baja cuando el crecimiento sube (monotonía)', () => {
  const orden = { bajo: 0, medio: 1, alto: 2 };
  [3000, 5000, 6000, 7000, 7600].forEach((v) => {
    let previo = -1;
    [0, 2, 5, 8, 12, 20].forEach((g) => {
      const n = orden[Y.riesgoDifuso(v, 8000, g).nivel];
      cierto(n >= previo, 'bajó el riesgo con ventas ' + v + ' y crecimiento ' + g);
      previo = n;
    });
  });
});

console.log('\nRF-05 · Fechas de vencimiento (cronograma oficial SUNAT 2026)');

// Copiado a mano del cuadro oficial (sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html)
const OFICIAL = casos.cronograma;
Object.keys(OFICIAL).forEach((periodo) => {
  prueba('Los 10 dígitos coinciden con el cronograma oficial (' + periodo + ') → 10 de 10', () => {
    for (let d = 0; d <= 9; d++) igual(cronograma.fecha(d, periodo), OFICIAL[periodo][d], 'dígito ' + d);
  });
});

prueba('Cronograma: 12 períodos y todos los dígitos tienen fecha en cada período', () => {
  igual(crono.periodos.length, 12);
  crono.periodos.forEach((p) => {
    for (let d = 0; d <= 9; d++) cierto(/^\d{4}-\d{2}-\d{2}$/.test(cronograma.fecha(d, p.etiqueta)), p.etiqueta + ' dígito ' + d);
  });
});

prueba('Las fechas no retroceden al subir de período (mismo dígito)', () => {
  for (let d = 0; d <= 9; d++) {
    let previa = '';
    crono.periodos.forEach((p) => {
      const f = cronograma.fecha(d, p.etiqueta);
      cierto(f > previa, 'dígito ' + d + ' en ' + p.etiqueta);
      previa = f;
    });
  }
});

prueba('Próximo vencimiento desde 2026-12-01 para RUC terminado en 5: 22 dic 2026 (21 días)', () => {
  const r = cronograma.proximos(5, '2026-12-01', 2);
  igual(r.proximos[0].fecha, '2026-12-22');
  igual(r.proximos[0].dias, 21);
  igual(r.proximos[1].fecha, '2027-01-21');
});

prueba('Después del último vencimiento no inventa fechas (sinDatos)', () => {
  cierto(cronograma.proximos(0, '2027-02-01', 3).sinDatos, 'debe marcar sinDatos');
});

console.log('\nRF-06 · Preguntas libres (20 con fuente + 5 fuera de tema)');

const PREGUNTAS = casos.preguntas;
const FUERA_DE_TEMA = casos.fueraDeTema;

PREGUNTAS.forEach((par, i) => {
  prueba('P' + (i + 1) + ' ' + par[0] + ' → ' + par[1], () => {
    const r = asistente.responder(par[0]);
    cierto(r.encontrado, 'no encontró respuesta');
    igual(r.id, par[1]);
    cierto(r.fuente && /^https:\/\//.test(r.url), 'RNF-04: sin fuente');
  });
});
FUERA_DE_TEMA.forEach((q, i) => {
  prueba('Fuera de tema ' + (i + 1) + ' → rechazo con enlace a SUNAT', () => {
    const r = asistente.responder(q);
    cierto(!r.encontrado, 'respondió algo fuera de tema: ' + r.id);
    cierto(/no tengo esa informaci/i.test(r.texto) && /sunat/i.test(r.url), 'debe decir que no tiene la información y dar el enlace');
  });
});

const MAS_PREGUNTAS = [
  ['¿Cuánto pago de impuesto en el RER?', 'rer-impuestos'],
  ['¿Cuánto es la tasa del RMT?', 'rmt-impuestos'],
  ['¿Cuál es la diferencia entre el RER y el RMT?', 'rer-o-rmt'],
  ['¿Cuándo puedo cambiar de régimen si estoy en el Régimen General?', 'rg-impuestos'],
  ['¿Qué es la categoría especial del Nuevo RUS?', 'nrus-especial'],
  ['¿Qué actividades no pueden estar en el RER?', 'rer-actividades']
];
MAS_PREGUNTAS.forEach((par, i) => {
  prueba('P' + (21 + i) + ' ' + par[0] + ' → ' + par[1], () => {
    const r = asistente.responder(par[0]);
    cierto(r.encontrado, 'no encontró respuesta');
    igual(r.id, par[1]);
    cierto(r.fuente && /^https:\/\//.test(r.url), 'RNF-04: sin fuente');
  });
});

console.log('\nCompletado · activos fijos, escalera, comparación RER/RMT, plazo del riesgo');

prueba('Nuevo RUS: pregunta por los equipos (opcional) y los salta sin cambiar el resultado', () => {
  const { r, preguntadas } = correr({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' });
  cierto(preguntadas.indexOf('activos_fijos') >= 0, 'debe preguntar por activos fijos');
  igual(r.regimen, 'NRUS');
  cierto(r.noVerificado.indexOf('activos_fijos') >= 0, 'debe avisar que no los verificó');
});

prueba('Equipos de S/ 80 000 (más de S/ 70 000) sacan del Nuevo RUS → RER o RMT', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no', activos_fijos: 80000 });
  igual(r.regimen, 'RER_RMT');
  cierto(r.explicacion.some((e) => /equipos/.test(e.texto) && e.valor === 'no'), 'debe explicar por qué');
});

prueba('Equipos de S/ 130 000 (más de S/ 126 000) sacan del RER → RMT', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 30000, compras_mes: 20000, activos_fijos: 130000, trabajadores: 4 });
  igual(r.regimen, 'RMT');
  igual(r.estados.RER, 'no');
});

prueba('Estados de la escalera en el caso 3: Nuevo RUS descartado, RER y RMT recomendados', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 });
  igual(r.estados, { NRUS: 'no', RER: 'recomendado', RMT: 'recomendado', RG: 'neutro' });
});

prueba('Escalón según ventas: 4 500→NRUS, 30 000→RER, 80 000→RMT, 800 000→RG', () => {
  igual([4500, 8000, 8001, 43750, 43751, 779000, 800000].map((v) => motor.escalonPorVentas(v)),
    ['NRUS', 'NRUS', 'RER', 'RER', 'RMT', 'RMT', 'RG']);
});

prueba('RER o RMT con ventas de S/ 30 000 al mes: RER S/ 450 al mes, RMT adelanto S/ 300, umbral de ganancia S/ 54 000 (15 %)', () => {
  const { r } = correr({ tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 });
  const c = r.comparacion;
  cierto(c, 'debe traer la comparación');
  igual(Math.round(c.rerMes), 450);
  igual(Math.round(c.rmtAdelantoMes), 300);
  igual(Math.round(c.umbralGananciaAnio), 54000);
  igual(Math.round(c.umbralPct), 15);
  cierto(c.valido, 'el umbral debe estar dentro del primer tramo del RMT (15 UIT)');
});

prueba('La comparación RER/RMT es coherente: en el umbral, ambos pagan lo mismo de renta', () => {
  [10000, 25000, 43000].forEach((v) => {
    const c = motor.compararRerRmt(v);
    const rmt = c.umbralGananciaAnio * motor.constantes.rmt_renta_t1 / 100;
    cierto(Math.abs(rmt - c.rerAnio) < 1e-6, 'ventas ' + v);
    cierto(c.valido, 'umbral dentro del primer tramo con ventas ' + v);
  });
});

prueba('Fichas de cada régimen: sin llaves {} sin reemplazar y con fuente oficial', () => {
  ['NRUS', 'RER_RMT', 'RMT', 'RG'].forEach((k) => {
    const info = reglas.regimenes[k];
    info.fichas.forEach((f) => {
      const d = reglas.fichas[f];
      cierto(/^https:\/\//.test(reglas.fuentes[d.norma].url), 'ficha ' + f + ' sin fuente');
      d.filas.forEach((x) => cierto(!/\{/.test(motor.texto(x.texto)), 'llave sin reemplazar en ' + f + ': ' + x.titulo));
    });
    info.notas.forEach((n) => cierto(!/\{/.test(motor.texto(n)), 'llave sin reemplazar en nota de ' + k));
  });
  reglas.reglas.filter((r) => r.texto).forEach((r) => cierto(!/\{/.test(motor.texto(r.texto)), 'llave sin reemplazar en regla ' + r.id));
});

prueba('Números con coma decimal y separador de miles', () => {
  igual(Y.miles(1.5), '1,5');
  igual(Y.miles(29.5), '29,5');
  igual(Y.miles(9350000), '9 350 000');
});

prueba('Tasas oficiales en los datos: RER 1,5 %, RMT 1 % hasta 300 UIT, renta anual 10 % hasta 15 UIT y 29,5 %, IGV 18 %', () => {
  const k = motor.constantes;
  igual([k.rer_tasa, k.rmt_cuenta_tasa, k.rmt_cuenta_uit, k.rmt_renta_t1, k.rmt_tramo_uit, k.rmt_renta_t2, k.igv], [1.5, 1, 300, 10, 15, 29.5, 18]);
  igual([k.rmt_cuenta_anio, k.rmt_tramo, k.rmt_limite_anio], [1650000, 82500, 9350000]);
});

prueba('Riesgo: meses hasta pasarse del límite (7 600 con 10 % → 1 mes; 4 000 con 10 % → 8 meses; sin crecimiento → ninguno)', () => {
  igual(Y.riesgoDifuso(7600, 8000, 10).meses, 1);
  igual(Y.riesgoDifuso(4000, 8000, 10).meses, 8);
  igual(Y.riesgoDifuso(4000, 8000, 0).meses, null);
  igual(Y.riesgoDifuso(9000, 8000, 10).meses, null);
  // comprobación directa: al mes 8 supera, al mes 7 no
  cierto(4000 * Math.pow(1.1, 8) > 8000 && 4000 * Math.pow(1.1, 7) <= 8000, 'cálculo directo');
});

prueba('Riesgo: los grados difusos explican el resultado (caso 5: uso alto 100 %, crecimiento alto 100 %)', () => {
  const r = Y.riesgoDifuso(7600, 8000, 10);
  igual([r.gradosUso.alto, r.gradosCrec.alto, r.grados.alto], [1, 1, 1]);
});

prueba('Cronograma: la lista del año marca como pasadas las fechas anteriores a hoy', () => {
  const r = cronograma.proximos(5, '2026-12-01', 3);
  igual(r.todas.length, 12);
  igual(r.todas.filter((f) => f.pasada).length, 10);
  igual(r.todas.filter((f) => !f.pasada).map((f) => f.fecha), ['2026-12-22', '2027-01-21']);
});

console.log('\nInteractivo · comparador, proyección y calendario');

prueba('Comparador: con ganancia de S/ 54 000 y ventas de S/ 30 000 al mes, RER y RMT pagan lo mismo (S/ 5 400)', () => {
  const k = motor.costoRentaAnual(30000, 54000);
  igual([Math.round(k.rer), Math.round(k.rmt), k.masBarato], [5400, 5400, 'igual']);
});

prueba('Comparador: menos ganancia conviene el RMT, más ganancia conviene el RER', () => {
  igual(motor.costoRentaAnual(30000, 20000).masBarato, 'RMT');
  igual(motor.costoRentaAnual(30000, 120000).masBarato, 'RER');
  igual(Math.round(motor.costoRentaAnual(30000, 20000).ahorro), 3400);
});

prueba('Comparador: sobre S/ 82 500 de ganancia el RMT paga 29,5 % por el exceso', () => {
  // 82 500 al 10 % = 8 250; 17 500 al 29,5 % = 5 162,5 ; total 13 412,5
  igual(Math.round(motor.costoRentaAnual(40000, 100000).rmt * 100) / 100, 13412.5);
});

prueba('Comparador: el RMT nunca baja cuando sube la ganancia (monotonía)', () => {
  let previo = -1;
  for (let g = 0; g <= 400000; g += 5000) {
    const v = motor.costoRentaAnual(30000, g).rmt;
    cierto(v >= previo, 'bajó en ' + g);
    previo = v;
  }
});

prueba('Proyección a 12 meses: 7 600 con 10 % de crecimiento supera 8 000 en el mes 1', () => {
  const p = Y.proyeccion(7600, 10, 12);
  igual(p.length, 13);
  igual(p[0].ventas, 7600);
  cierto(p[1].ventas > 8000 && p[0].ventas <= 8000, 'cruce en el mes 1');
  igual(p.find((x) => x.ventas > 8000).mes, Y.riesgoDifuso(7600, 8000, 10).meses);
});

prueba('Calendario .ics: formato válido, fecha de fin al día siguiente y aviso un día antes', () => {
  const ics = Y.crearICS([
    { uid: 'ruc5-Nov-2026', fecha: '2026-12-22', titulo: 'Vence tu declaración, SUNAT', descripcion: 'Período Nov-2026; RUC 5' },
    { uid: 'ruc5-Dic-2026', fecha: '2026-12-31', titulo: 'Fin de año', descripcion: 'x' }
  ], '20261201T120000Z');
  cierto(ics.startsWith('BEGIN:VCALENDAR\r\n') && ics.endsWith('END:VCALENDAR\r\n'), 'envoltura');
  cierto(/DTSTART;VALUE=DATE:20261222\r\nDTEND;VALUE=DATE:20261223\r\n/.test(ics), 'inicio y fin');
  cierto(/DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101\r\n/.test(ics), 'cambio de año');
  cierto(/SUMMARY:Vence tu declaración\\, SUNAT/.test(ics), 'escapa comas');
  cierto(/DESCRIPTION:Período Nov-2026\\; RUC 5/.test(ics), 'escapa punto y coma');
  cierto(/TRIGGER:-P1D/.test(ics), 'aviso un día antes');
  igual((ics.match(/BEGIN:VEVENT/g) || []).length, 2);
  cierto(!/[^\r]\n/.test(ics), 'todas las líneas terminan en CRLF');
});

prueba('Calendario: las fechas del .ics salen del cronograma oficial (dígito 5, período Nov-2026 → 22 dic 2026)', () => {
  const r = cronograma.proximos(5, '2026-12-01', 1).proximos[0];
  igual([r.periodo, r.fecha], ['Nov-2026', '2026-12-22']);
});

prueba('Interfaz: hojas accesibles, aviso para lectores de pantalla, instalación, impresión y movimiento que respeta al usuario', () => {
  const css = leerTexto('app/globals.css');
  cierto(/role="dialog" aria-modal="true"/.test(todoUI), 'hoja como diálogo accesible');
  cierto(/e\.key === 'Escape'/.test(todoUI) && /e\.key === 'Tab'/.test(todoUI), 'Esc cierra y el foco queda atrapado en la hoja');
  cierto(/aria-live="polite"/.test(todoUI), 'aviso vivo');
  cierto(/beforeinstallprompt/.test(todoUI), 'instalar');
  cierto(/@media print/.test(css), 'impresión');
  cierto(/MotionConfig reducedMotion="user"/.test(todoUI) && /prefers-reduced-motion: reduce/.test(css), 'reducir movimiento');
  cierto(/lg:grid-cols-\[minmax\(0,5fr\)_minmax\(0,7fr\)\]/.test(todoUI) && /lg:hidden/.test(todoUI), 'diseño adaptable: dos columnas en pantalla grande y barra inferior en celular');
});

console.log('\nAsesor, guía del RUC y voz');

prueba('Asesor: evalúa un negocio completo sin preguntar (lo opcional queda sin verificar)', () => {
  const r = motor.evaluar({ tipo_persona: 'natural', ventas_mes: 30000 });
  igual(r.estado, 'completo');
  igual(r.regimen, 'RER_RMT');
  cierto(r.noVerificado.length > 0, 'debe listar lo no verificado');
});

prueba('Asesor: dice qué dato obligatorio falta (si le piden factura / compras)', () => {
  igual(motor.evaluar({ tipo_persona: 'natural', ventas_mes: 7000 }).hecho, 'pide_factura');
  igual(motor.evaluar({ tipo_persona: 'natural', ventas_mes: 4500, pide_factura: 'no' }).hecho, 'compras_mes');
  igual(motor.evaluar({ tipo_persona: 'natural' }).hecho, 'ventas_mes');
});

prueba('Asesor: da lo mismo que "Mi régimen" en los casos 1 a 4', () => {
  igual(motor.evaluar({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' }).categoria, 1);
  igual(motor.evaluar({ tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si' }).regimen, 'RER_RMT');
  igual(motor.evaluar({ tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 }).regimen, 'RER_RMT');
  igual(motor.evaluar({ tipo_persona: 'juridica', ventas_mes: 80000 }).regimen, 'RMT');
});

prueba('CSV: escapa comas, comillas y saltos de línea, y neutraliza fórmulas (=, +, -, @)', () => {
  const csv = Y.crearCSV([{ clave: 'a', titulo: 'Negocio' }, { clave: 'b', titulo: 'Nota' }], [
    { a: 'Bodega "Rosa", Juliaca', b: 'línea 1\nlínea 2' },
    { a: '=HYPERLINK("http://x")', b: -5 },
    { a: '+51 999', b: '@x' }
  ]);
  const filas = csv.split('\r\n');
  igual(filas[0], 'Negocio,Nota');
  cierto(csv.indexOf('"Bodega ""Rosa"", Juliaca"') >= 0, 'comillas y comas');
  cierto(csv.indexOf('"línea 1\nlínea 2"') >= 0, 'saltos de línea');
  cierto(csv.indexOf("\"'=HYPERLINK(\"\"http://x\"\")\"") >= 0, 'fórmula neutralizada');
  cierto(/,-5\r\n/.test(csv), 'los números negativos no se alteran');
  cierto(csv.indexOf("'+51 999") >= 0 && csv.indexOf("'@x") >= 0, 'más fórmulas');
  cierto(csv.endsWith('\r\n'), 'termina en CRLF');
});

prueba('Guía del RUC: grupos con pasos, fuente oficial https y sin campos vacíos', () => {
  const g = leer('data/guia_ruc.json');
  cierto(/^https:\/\/www\.gob\.pe\//.test(g.fuente.url), 'fuente gob.pe');
  igual(g.grupos.map((x) => x.id), ['preparar', 'online', 'presencial']);
  g.grupos.forEach((x) => { cierto(x.items.length >= 3, x.id); x.items.forEach((i) => cierto(i.trim().length > 5, 'paso vacío en ' + x.id)); });
  g.grupos.forEach((x) => cierto(x.corto && x.corto.length <= 14, 'pestaña corta en ' + x.id));
  cierto(/11 dígitos/.test(leerTexto('components/Clips.jsx')), 'la animación dice que el RUC tiene 11 dígitos');
  const h = leerTexto('components/Hojas.jsx');
  cierto(!/guia\.intro/.test(h) && /<Segmentado/.test(h), 'guía con pestañas y sin párrafo largo');
});

const RUC_PREGUNTAS = [
  ['¿Qué requisitos necesito para inscribirme en el RUC?', 'ruc-requisitos'],
  ['¿Cuáles son los pasos para sacar el RUC por internet?', 'ruc-pasos'],
  ['¿Cómo saco mi RUC?', 'ruc-pasos']
];
RUC_PREGUNTAS.forEach((par, i) => {
  prueba('P' + (27 + i) + ' ' + par[0] + ' → ' + par[1], () => {
    const r = asistente.responder(par[0]);
    cierto(r.encontrado, 'no encontró respuesta');
    igual(r.id, par[1]);
    cierto(/^https:\/\/www\.gob\.pe\/284/.test(r.url), 'fuente oficial del RUC');
  });
});

prueba('Interfaz: Mi contador como pestaña, Asesor dentro del servicio, guía y voz conectadas', () => {
  const app = leerTexto('components/App.jsx');
  cierto(/id: 'contador'/.test(app) && /concat\(\['asesor'\]\)/.test(app) && /asesor: 'contador'/.test(app), 'asesor vive dentro de Mi contador');
  cierto(/speechSynthesis/.test(todoUI) && /SpeechSynthesisUtterance/.test(todoUI), 'voz');
  cierto(/guia_ruc\.json/.test(leerTexto('lib/datos.js')), 'carga de la guía');
  cierto(!/localStorage/.test(leerTexto('components/Asesor.jsx')), 'los negocios del asesor no se guardan en el navegador');
});

console.log('\nMi contador · pago del mes, tareas y agente');

prueba('Pago del mes, Nuevo RUS: ventas 4 500 y compras 4 000 → cuota S/ 20 (cat. 1); 7 600 → S/ 50 (cat. 2)', () => {
  igual(motor.liquidar('NRUS', { ventas: 4500, compras: 4000 }).total, 20);
  igual(motor.liquidar('NRUS', { ventas: 7600, compras: 4000 }).total, 50);
});

prueba('Pago del mes, Nuevo RUS: más de S/ 8 000 avisa que debe cambiar de régimen', () => {
  const L = motor.liquidar('NRUS', { ventas: 8500, compras: 1000 });
  cierto(L.excedido && L.total === null && /cambiar de régimen/.test(L.notas[0]), 'debe avisar');
});

prueba('Pago del mes, RER: cobra 11 800 (con IGV) y compra 5 900 con factura → IGV 900 + renta 150 = S/ 1 050', () => {
  const L = motor.liquidar('RER', { ventas: 11800, comprasConFactura: 5900 });
  igual([Math.round(L.baseVentas), Math.round(L.igvVentas), Math.round(L.igvCompras), Math.round(L.igvPagar), Math.round(L.renta), Math.round(L.total)],
    [10000, 1800, 900, 900, 150, 1050]);
});

prueba('Pago del mes, RMT: renta 1 % hasta 300 UIT al año; más de eso usa 1,5 % y lo avisa', () => {
  igual(Math.round(motor.liquidar('RMT', { ventas: 11800, comprasConFactura: 0 }).renta), 100);
  const grande = motor.liquidar('RMT', { ventas: 200000 * 1.18, comprasConFactura: 0 }); // 2,4 millones al año > 1 650 000
  igual(grande.tasaRenta, 1.5);
  cierto(grande.notas.some((n) => /coeficiente/.test(n)), 'avisa del coeficiente');
});

prueba('Pago del mes: si las compras con factura superan las ventas, el IGV es 0 y queda saldo a favor', () => {
  const L = motor.liquidar('RER', { ventas: 1180, comprasConFactura: 2360 });
  igual([Math.round(L.igvPagar), Math.round(L.saldoFavor), Math.round(L.renta)], [0, 180, 15]);
});

prueba('Tareas del mes: incluyen la fecha límite y la forma de pago correcta de cada régimen', () => {
  const n = motor.tareas('NRUS', 'jueves 17 de diciembre');
  cierto(n.items.some((x) => /1611/.test(x) && /hasta el jueves 17 de diciembre/.test(x)), 'NRUS: Formulario 1611 con fecha');
  cierto(n.items.some((x) => /Nunca factura/.test(x)), 'NRUS: nunca factura');
  cierto(motor.tareas('RER', null).items.some((x) => /Declara Fácil 621/.test(x) && /mira Fechas/.test(x)), 'RER: 621 y sin fecha remite a Fechas');
  ['NRUS', 'RER', 'RMT', 'RG', 'RER_RMT'].forEach((k) => {
    const t2 = motor.tareas(k, 'x');
    cierto(t2.items.length >= 4, 'pocas tareas en ' + k);
    cierto(t2.fuente && /^https:\/\//.test(t2.fuente.url), 'sin fuente en ' + k);
    t2.items.forEach((x) => cierto(!/[{}]/.test(x), 'llave sin reemplazar en ' + k));
  });
});

prueba('SIRE: los registros vencen un día hábil antes que la declaración, del 10.º al 16.º (R.S. 281-2022, Anexo II)', () => {
  // Feriados nacionales de 2026 que caen antes de algún vencimiento del mes, contados aparte del cronograma
  const FERIADOS = ['2026-01-01', '2026-04-02', '2026-04-03', '2026-05-01', '2026-06-29', '2026-07-23', '2026-07-28', '2026-07-29', '2026-08-06', '2026-10-08', '2026-12-08', '2026-12-09', '2026-12-25', '2027-01-01'];
  const habil = (mes, n) => {
    const d = new Date(mes + '-01T00:00:00Z');
    for (let k = 0; ; d.setUTCDate(d.getUTCDate() + 1)) {
      const iso = d.toISOString().slice(0, 10);
      if (d.getUTCDay() % 6 && !FERIADOS.includes(iso) && ++k === n) return iso;
    }
  };
  const orden = [0, 1, 2, 4, 6, 8];
  cronograma.datos.periodos.forEach((p) => {
    const a = Number(p.periodo.slice(0, 4)), m = Number(p.periodo.slice(5));
    const mes = m === 12 ? (a + 1) + '-01' : a + '-' + String(m + 1).padStart(2, '0');
    orden.forEach((d, i) => {
      igual(cronograma.fechaRegistros(d, p.periodo), habil(mes, 10 + i), p.periodo + ' dígito ' + d);
      igual(cronograma.fecha(d, p.etiqueta), habil(mes, 11 + i), 'declaración ' + p.periodo + ' dígito ' + d);
    });
  });
  igual(cronograma.fechaRegistros(5, '2026-11'), '2026-12-21');
});

prueba('SIRE: va antes del 621 en las tareas, y no aparece en el Nuevo RUS', () => {
  ['RER', 'RMT', 'RG', 'RER_RMT'].forEach((k) => {
    const t = motor.tareas(k, 'martes 22 de diciembre', 'lunes 21 de diciembre').items;
    const s = t.findIndex((x) => /SIRE/.test(x)), d = t.findIndex((x) => /^Declara y paga/.test(x));
    cierto(s >= 0 && s < d && /hasta el lunes 21 de diciembre/.test(t[s]), 'orden y fecha en ' + k);
  });
  cierto(!/SIRE/.test(JSON.stringify([motor.tareas('NRUS', 'x', 'y'), motor.borrador('NRUS', { ventas: 4500, compras: 4000 })])), 'NRUS sin SIRE');
});

prueba('SIRE: comparar con SUNAT dice qué falta y cuánto IGV hay en juego', () => {
  const tot = { ventas: 11800, comprasConFactura: 5900 };
  cierto(motor.compararSunat(tot, { ventas: 11800, compras: 5900.5 }).coincide, 'redondeo de hasta S/ 1');
  cierto(!motor.compararSunat(tot, { ventas: 11800, compras: null }).coincide, 'con un solo dato no da el visto bueno');
  igual(motor.compararSunat(tot, { ventas: null, compras: null }).filas.length, 0);
  const a = motor.compararSunat(tot, { ventas: 12980, compras: 4720 }).filas;
  igual(a.map((x) => [x.estado, x.diferencia, x.igv]), [['falta', 1180, 180], ['sobra', -1180, 180]]);
  const b = motor.compararSunat(tot, { ventas: 10620, compras: 7080 }).filas;
  igual(b.map((x) => x.estado), ['sobra', 'falta']);
  cierto(/proveedor/.test(a[1].texto) && /emitir/.test(b[0].texto), 'dice qué hacer');
});

const agente = Y.crearAgente(motor, cronograma, asistente);
const rNrus = motor.evaluar({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' });
const ctxNrus = { perfil: { hechos: { tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' }, resultado: rNrus, digito: 5 }, hoy: '2026-12-05' };
const rRer = motor.evaluar({ tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 });
const ctxRer = { perfil: { hechos: { tipo_persona: 'natural', ventas_mes: 30000, trabajadores: 4 }, resultado: rRer, digito: null }, hoy: '2026-12-05' };

prueba('Agente: "¿Cuánto pago este mes?" con Nuevo RUS → cuota S/ 20 con fuente', () => {
  const r = agente.responder('¿Cuánto pago este mes?', ctxNrus);
  igual(r.intencion, 'pago');
  cierto(/S\/ 20/.test(r.texto) && r.fuente && /^https/.test(r.fuente.url), r.texto);
});

prueba('Agente: "¿Cuándo vence mi declaración?" usa el dígito 5 → 22 de diciembre (en 17 días)', () => {
  const r = agente.responder('¿Cuándo vence mi declaración?', ctxNrus);
  cierto(/22 de diciembre/.test(r.texto) && /17 días/.test(r.texto), r.texto);
});

prueba('Agente: sin dígito del RUC lo pide en vez de inventar una fecha', () => {
  const r = agente.responder('¿Hasta cuándo tengo que declarar?', ctxRer);
  igual([r.intencion, r.pide], ['vencimiento', 'digito']);
});

prueba('Agente: RER o RMT → estima la renta (S/ 30 000 → S/ 381) y pide las compras para el IGV', () => {
  const r = agente.responder('¿cuánto debo pagar?', ctxRer);
  cierto(/381/.test(r.texto) && /compras con factura/.test(r.texto), r.texto);
  cierto(r.acciones.some((a) => a.vista === 'pago'), 'ofrece calcular');
});

prueba('Agente: límite, comprobantes y régimen responden con los datos de la persona', () => {
  cierto(/56 %/.test(agente.responder('¿me estoy pasando del límite?', ctxNrus).texto), 'límite');
  cierto(/boletas/.test(agente.responder('¿qué comprobantes doy?', ctxNrus).texto), 'comprobantes');
  cierto(/Nuevo RUS/.test(agente.responder('¿qué régimen me conviene?', ctxNrus).texto), 'régimen');
});

prueba('Agente: preguntas generales van a SUNAT con fuente; fuera de tema se rechazan', () => {
  igual(agente.responder('¿Cuánto pago de impuesto en el RER?', ctxNrus).intencion, 'conocimiento');
  igual(agente.responder('¿Cuál es la capital de Francia?', ctxNrus).intencion, 'fuera');
  igual(agente.responder('¿Cómo saco mi RUC?', {}).intencion, 'ruc');
});

prueba('Agente: sin perfil, lo personal pide contar el negocio (no inventa números)', () => {
  const r = agente.responder('¿cuánto pago este mes?', { perfil: {}, hoy: '2026-12-05' });
  cierto(r.acciones.some((a) => a.vista === 'regimen'), 'ofrece empezar');
  cierto(!/S\/ \d/.test(r.texto), 'no da montos sin datos');
});

console.log('\nPiloto automático · registro del mes y declaración lista');

prueba('Registro: suma ventas, compras y compras con factura; ignora montos vacíos o negativos', () => {
  const t2 = motor.totalesCuentas([
    { tipo: 'venta', comprobante: 'boleta', monto: 5900 }, { tipo: 'venta', comprobante: 'factura', monto: '5900' },
    { tipo: 'compra', comprobante: 'factura', monto: 5900 }, { tipo: 'compra', comprobante: 'boleta', monto: 300 },
    { tipo: 'venta', monto: -50 }, { tipo: 'compra', monto: 'abc' }
  ]);
  igual([t2.ventas, t2.compras, t2.comprasConFactura, t2.nVentas, t2.nCompras], [11800, 6200, 5900, 2, 2]);
});

prueba('Declaración lista RER: Declara Fácil 621, IGV 900 (código 1011) + renta 150 (código 3111) = S/ 1 050', () => {
  const b = motor.borrador('RER', { ventas: 11800, compras: 6200, comprasConFactura: 5900 });
  igual(b.total, 1050);
  cierto(/621/.test(b.formulario), b.formulario);
  igual(b.tributos.map((x) => [x.codigo, x.monto]), [['1011', 900], ['3111', 150]]);
  igual(b.filas.map((x) => x.valor), [10000, 1800, 5000, 900, 900, 150]);
  cierto(b.pasos.length >= 3 && b.pasos.every((x) => !/clave sol de/i.test(x)), 'pasos');
});

prueba('Declaración lista Nuevo RUS: Formulario 1611, cuota S/ 20; si pasa S/ 8 000 avisa', () => {
  const b = motor.borrador('NRUS', { ventas: 4500, compras: 4000 });
  igual([b.total, /1611/.test(b.formulario)], [20, true]);
  cierto(b.pasos.some((x) => /Nuevo RUS - 1611/.test(x)), 'ruta del 1611');
  cierto(motor.borrador('NRUS', { ventas: 9000, compras: 0 }).excedido, 'excedido');
});

prueba('Declaración lista RMT: no inventa el código de tributo de renta (solo el del IGV)', () => {
  const b = motor.borrador('RMT', { ventas: 11800, compras: 0, comprasConFactura: 0 });
  igual(b.tributos.map((x) => x.codigo), ['1011', null]);
});

prueba('Saldo de IGV a favor: lo que sobra en un mes se descuenta en el siguiente hasta agotarlo (Ley del IGV, art. 25)', () => {
  const v = (monto) => ({ tipo: 'venta', comprobante: 'factura', monto }), c = (monto) => ({ tipo: 'compra', comprobante: 'factura', monto });
  const cuentas = { '2026-11': [v(11800), c(17700)], '2026-12': [v(11800)], '2027-01': [v(11800)] };
  const total = (k, saldos) => motor.borrador('RER', { ...motor.totalesCuentas(cuentas[k]), saldoAnterior: motor.saldoAnterior('RER', cuentas, saldos, k) });
  igual([total('2026-11').total, total('2026-11').saldoFavor], [150, 900]);
  igual(motor.saldoAnterior('RER', cuentas, {}, '2026-12'), 900);
  igual([total('2026-12').total, total('2026-12').saldoFavor], [1050, 0]);
  igual(total('2027-01').total, 1950, 'el saldo no se usa dos veces');
  // si sobra más de lo que se debe, el resto sigue al mes siguiente
  igual(motor.saldoAnterior('RER', { '2026-10': [c(23600)], '2026-11': [v(11800)] }, {}, '2026-12'), 1800);
  // lo que escribe la persona manda; un mes sin registros no inventa saldo; en el Nuevo RUS no hay IGV
  igual(total('2026-12', { '2026-12': 300 }).total, 1650);
  igual(motor.saldoAnterior('RER', { '2026-10': [c(11800)] }, {}, '2026-12'), 0);
  igual(motor.saldoAnterior('NRUS', cuentas, {}, '2026-12'), 0);
});

prueba('Cronograma: cada fecha trae su período en formato AAAA-MM (para saber qué mes declarar)', () => {
  const r = cronograma.proximos(0, '2026-12-05', 1);
  igual([r.proximos[0].clave, r.proximos[0].periodo, r.proximos[0].fecha], ['2026-11', 'Nov-2026', '2026-12-17']);
});

prueba('Agente con registros del mes: responde el total exacto del borrador', () => {
  const ctx = { perfil: ctxRer.perfil, hoy: '2026-12-05', totales: { ventas: 11800, compras: 5900, comprasConFactura: 5900 }, periodo: 'noviembre de 2026', regimenPago: 'RER' };
  const r = agente.responder('¿cuánto pago?', ctx);
  cierto(/1\u00a0050/.test(r.texto) && /noviembre de 2026/.test(r.texto), r.texto);
});

console.log('\nRNF · No funcionales');

prueba('RNF-01: 20 consultas completas tardan menos de 5 s (95 % bajo 5 s)', () => {
  const tiempos = [];
  for (let i = 0; i < 20; i++) {
    const t0 = process.hrtime.bigint();
    correr({ tipo_persona: 'natural', ventas_mes: 7000 + i * 50, pide_factura: 'no', compras_mes: 5000 });
    Y.riesgoDifuso(7600, 8000, 10);
    asistente.responder(PREGUNTAS[i][0]);
    tiempos.push(Number(process.hrtime.bigint() - t0) / 1e6);
  }
  const lentas = tiempos.filter((t) => t >= 5000).length;
  cierto(lentas / tiempos.length <= 0.05, 'demasiado lento');
});

prueba('RNF-04: todo fragmento tiene fuente y enlace https', () => {
  frag.fragmentos.forEach((f) => cierto(f.fuente && /^https:\/\//.test(f.url), 'sin fuente: ' + f.id));
});

prueba('RNF-04: toda regla con texto de límite oficial cita su norma', () => {
  reglas.reglas.filter((r) => r.texto && r.id !== 'G1' && r.id !== 'G2').forEach((r) => cierto(r.norma, 'sin norma: ' + r.id));
});

prueba('RNF-05: ningún campo pide DNI ni RUC completo', () => {
  UI.forEach(({ f, t: x }) => {
    cierto(!/<input[^>]*id=["'{][^"'}]*(dni|ruc)/i.test(x), 'campo DNI/RUC en ' + f);
    cierto(!/inputMode="numeric"[^>]*maxLength=\{(8|11)\}/.test(x), 'campo con largo de DNI (8) o RUC (11) en ' + f);
  });
});

prueba('RNF-05: no guarda conversaciones; solo el perfil de Mi contador si la persona lo pide', () => {
  cierto(!/sessionStorage|indexedDB|document\.cookie/.test(todoUI), 'otro almacenamiento');
  UI.filter((x) => x.f !== 'lib/perfil.js').forEach(({ f, t: x }) => cierto(!/localStorage/.test(x), 'localStorage fuera de lib/perfil.js: ' + f));
  const js = leerTexto('lib/perfil.js');
  const usos = js.match(/localStorage\.\w+\([^)]*\)?/g) || [];
  igual(usos.length, 3, 'solo guardar, leer y borrar el perfil');
  usos.forEach((u) => cierto(/CLAVE_PERFIL/.test(u), 'localStorage sin la clave del perfil: ' + u));
  const guardar = js.slice(js.indexOf('function guardarPerfil'), js.indexOf('function borrarPerfilGuardado'));
  cierto(/if \(!perfil\.recordar/.test(guardar), 'solo guarda si la persona marcó Recordar');
  cierto(/\{ version: 2, hechos: perfil\.hechos, digito: perfil\.digito, cuentas: cuentas, estados: estados, saldos: saldos, guardado: hoyISO\(\) \}/.test(guardar), 'guarda solo respuestas, dígito, cuentas del mes, saldo de IGV y estado');
  cierto(/montos que registres \(ventas, compras y saldo de IGV\)/.test(leerTexto('components/Contador.jsx')), 'el aviso dice todo lo que se guarda');
  cierto(/slice\(0, 13\)/.test(guardar), 'guarda como máximo 13 meses');
  cierto(!/mensajes|chat/i.test(guardar), 'nunca guarda preguntas');
  cierto(/solo en memoria/.test(leerTexto('components/Preguntar.jsx')), 'el chat vive solo en memoria');
});

prueba('RNF-06: sin señal: service worker con caché de la página y de cada archivo que se usa', () => {
  const sw = leerTexto('public/sw.js');
  const bloque = sw.match(/const ARCHIVOS = \[([\s\S]*?)\]/);
  cierto(bloque, 'no se encontró la lista ARCHIVOS');
  const lista = [...bloque[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  ['/', '/manifest.json', '/icon.svg'].forEach((a) => cierto(lista.indexOf(a) >= 0, 'falta en la caché inicial: ' + a));
  cierto(lista.indexOf('/ia') >= 0 && fs.existsSync(path.join(RAIZ, 'app/ia/page.jsx')), 'la pantalla /ia también abre sin señal');
  lista.filter((s) => s !== '/' && s !== '/ia').forEach((a) => cierto(fs.existsSync(path.join(RAIZ, 'public', a)), 'la caché lista un archivo que no existe: ' + a));
  cierto(/caches\.open\(CACHE\)\.then\(\(c\) => c\.put\(/.test(sw), 'guarda cada archivo que se pide (scripts, estilos, tipografías)');
  cierto(/caches\.match\('\/'\)/.test(sw), 'sin señal, la navegación abre la página guardada');
  cierto(/serviceWorker\.register\('\/sw\.js'\)/.test(todoUI), 'la app registra el service worker');
  // Las páginas siguen siendo estáticas: lo único que corre en el servidor es /api/opinion
  const rutasServidor = [];
  (function buscar(d) { fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p2 = path.join(d, e.name); if (e.isDirectory()) buscar(p2); else if (/^route\.(js|jsx|ts)$/.test(e.name)) rutasServidor.push(path.relative(RAIZ, p2)); }); })(path.join(RAIZ, 'app'));
  igual(rutasServidor, [path.join('app', 'api', 'opinion', 'route.js')]);
  cierto(/startsWith\('\/api\/'\)\) return/.test(sw), 'el service worker no guarda ni intercepta los votos');
  cierto(/localFont/.test(leerTexto('app/layout.jsx')), 'la tipografía de lectura se sirve desde la app');
});

prueba('RNF-06: al instalarse guarda todos los archivos de la página y acepta solo rutas del mismo sitio', () => {
  const sw = leerTexto('public/sw.js');
  cierto(/async function archivosDeLaPagina/.test(sw) && /\\\/_next\\\/static\\\//.test(sw), 'lee los archivos de la página al instalarse');
  cierto(/e\.data\.tipo !== 'guardar'/.test(sw) && /u\.startsWith\('\/'\) && !u\.startsWith\('\/\/'\)/.test(sw), 'mensajes: solo rutas propias');
  cierto(/postMessage\(\{ tipo: 'guardar'/.test(leerTexto('components/App.jsx')), 'la app avisa lo que ya cargó');
});

prueba('Instalable: manifiesto con íconos PNG 192 y 512 (y maskable) e ícono para iPhone', () => {
  const m = JSON.parse(leerTexto('public/manifest.json'));
  ['/icon-192.png', '/icon-512.png'].forEach((s) => cierto(m.icons.some((i) => i.src === s) && fs.existsSync(path.join(RAIZ, 'public', s)), 'falta ' + s));
  cierto(m.icons.some((i) => i.purpose === 'maskable'), 'ícono maskable');
  cierto(fs.existsSync(path.join(RAIZ, 'app/apple-icon.png')), 'ícono de iPhone');
  cierto(/apple: '\/apple-icon\.png'/.test(leerTexto('app/layout.jsx')), 'la página enlaza el ícono de iPhone (apple-touch-icon)');
  cierto(fs.existsSync(path.join(RAIZ, 'app/not-found.jsx')), 'página 404 propia');
});

prueba('Accesibilidad: contraste de texto de 4,5:1 o más en claro y oscuro (WCAG AA)', () => {
  const css = leerTexto('app/globals.css');
  const bloque = (desde) => { const i = css.indexOf(desde); return css.slice(i, css.indexOf('}', i)); };
  const vars = (b) => Object.fromEntries([...b.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]));
  const claro = vars(bloque(':root {'));
  const oscuro = vars(css.slice(css.indexOf('@media (prefers-color-scheme: dark)')));
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4))); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const PARES = [['ink', 'bg'], ['ink-2', 'bg'], ['ink-2', 'surface'], ['ink-2', 'surface-2'], ['brand', 'surface'], ['brand', 'brand-soft'], ['brand-ink', 'brand'],
    ['accent-ink', 'accent-soft'], ['ok', 'ok-soft'], ['warn', 'warn-soft'], ['danger', 'danger-soft'], ['on-ok', 'ok-solid']];
  [['claro', claro], ['oscuro', oscuro]].forEach(([n, v]) => {
    PARES.forEach(([a, b]) => cierto(v[a] && v[b] && ratio(v[a], v[b]) >= 4.5, n + ': ' + a + ' sobre ' + b + ' = ' + (v[a] && v[b] ? ratio(v[a], v[b]).toFixed(2) : 'falta')));
    ['hero-1', 'hero-2', 'hero-3'].forEach((h) => cierto(ratio('#ffffff', v[h]) >= 4.5, n + ': blanco sobre ' + h + ' = ' + ratio('#ffffff', v[h]).toFixed(2)));
  });
});

prueba('Accesibilidad: enlace para saltar al contenido y títulos en orden (h1 en el panel, h2 en tarjetas)', () => {
  const app = leerTexto('components/App.jsx');
  cierto(/href="#contenido"/.test(app) && /id="contenido"/.test(app), 'saltar al contenido');
  cierto(/<h1/.test(leerTexto('components/Pantalla.jsx')) && /\{titulo && <h2/.test(leerTexto('components/ui.jsx')), 'jerarquía de títulos');
  cierto(!/<h4/.test(todoUI), 'sin saltos a h4');
});

prueba('Aviso fijo presente en los datos y en la página', () => {
  cierto(/la decisión es tuya o de tu contador/.test(reglas.aviso), 'aviso en datos');
  cierto(/la decisión es tuya o de tu contador/.test(leerTexto('components/App.jsx')), 'aviso en la página');
});

prueba('Animaciones: pasan solas en cada pantalla, sin play ni tiempo, sin archivos externos', () => {
  const clips = leerTexto('components/Clips.jsx'), anim = leerTexto('components/Animacion.jsx');
  const ids = [...clips.matchAll(/id: '(\w+)', titulo/g)].map((m) => m[1]);
  igual(ids.join(','), 'regimen,riesgo,fechas,preguntar,contador,ruc');
  cierto(/<Animacion id="ruc"/.test(leerTexto('components/Hojas.jsx')), 'la guía del RUC trae su animación');
  const escenas = [...clips.matchAll(/\{ dur: ([\d.]+), Escena: \w+, texto: '([^']+)' \}/g)];
  cierto(escenas.length >= 15, 'escenas con texto: ' + escenas.length);
  escenas.forEach((m) => cierto(+m[1] >= 4 && +m[1] <= 8 && m[2].length > 20, 'escena muy corta o sin texto: ' + m[2]));
  cierto(!/<video|<iframe|<audio|https?:\/\/|fetch\(/.test(clips + anim), 'no carga videos ni audio de internet');
  cierto(!/mmss|Reproducir|Escena siguiente/.test(clips + anim), 'sin tiempo ni controles de video');
  cierto(/useInView/.test(anim) && /visibilitychange/.test(anim), 'se detiene si no está a la vista o cambias de app');
  cierto(/aria-pressed=\{pausa\}/.test(anim), 'se puede pausar tocándola (WCAG 2.2.2)');
  cierto(/narradas/.test(anim), 'la voz narra una sola vez por visita');
  [['Regimen', 'regimen'], ['Riesgo', 'riesgo'], ['Fechas', 'fechas'], ['Preguntar', 'preguntar'], ['Contador', 'contador']].forEach(([f, id]) =>
    cierto(new RegExp("animacion=\\{?[^>]*'?" + id).test(leerTexto('components/' + f + '.jsx')), 'falta la animación en ' + f));
});

prueba('Voz: elige la voz más natural en español y evita las voces de efecto', () => {
  const U = leerTexto('lib/util.js');
  const cuerpo = U.slice(U.indexOf('const VOCES_RARAS'), U.indexOf('export function mejorVoz'));
  const puntajeVoz = new Function(cuerpo.replace('export function', 'function') + '; return puntajeVoz;')();
  const voces = [
    { name: 'Grandma (Español (México))', lang: 'es-MX' },
    { name: 'Microsoft Camila Online (Natural) - Spanish (Peru)', lang: 'es-PE' },
    { name: 'Google español de Estados Unidos', lang: 'es-US' },
    { name: 'Samantha', lang: 'en-US' },
    { name: 'Mónica', lang: 'es-ES' }
  ].sort((a, b) => puntajeVoz(b) - puntajeVoz(a));
  igual(voces[0].name, 'Microsoft Camila Online (Natural) - Spanish (Peru)');
  cierto(puntajeVoz({ name: 'Samantha', lang: 'en-US' }) < 0, 'solo voces en español');
  cierto(puntajeVoz({ name: 'Grandma', lang: 'es-MX' }) < puntajeVoz({ name: 'Mónica', lang: 'es-ES' }), 'evita voces de efecto');
});

prueba('Videos: los montos de ejemplo salen del mismo motor (RER S/ 1 230, Nuevo RUS S/ 50)', () => {
  const L = motor.liquidar('RER', { ventas: 11800, comprasConFactura: 4720 });
  igual(Math.round(L.igvVentas), 1800); igual(Math.round(L.igvCompras), 720); igual(Math.round(L.renta), 150); igual(Math.round(L.total), 1230);
  cierto(/ventas: 11800, comprasConFactura: 4720/.test(leerTexto('components/Clips.jsx')), 'ejemplo del video');
  igual(motor.liquidar('NRUS', { ventas: 6000, compras: 0 }).total, 50);
});

prueba('Íconos: de línea y uniformes (Lucide, dentro de la app), sin emojis en las pantallas', () => {
  const pkg = JSON.parse(leerTexto('package.json'));
  cierto(/^\d+\.\d+\.\d+$/.test(pkg.dependencies['lucide-react'] || ''), 'lucide-react con versión fija');
  const archivos = fs.readdirSync(path.join(RAIZ, 'components')).filter((f) => f.endsWith('.jsx'));
  const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}]/u;
  archivos.forEach((f) => {
    const lineas = leerTexto('components/' + f).split('\n').filter((l) => emoji.test(l));
    cierto(lineas.length === 0, 'emoji en ' + f + ': ' + (lineas[0] || '').trim().slice(0, 80));
  });
  cierto(/from 'lucide-react'/.test(leerTexto('components/App.jsx')), 'la barra de pestañas usa los íconos de línea');
});

prueba('Preguntar: responde “¿cuál me conviene?” y aclara que el RUC no es un régimen', () => {
  const A = Y.crearAsistente(require(path.join(RAIZ, 'data/fragmentos.json')));
  const casos = [['CUAL ME CONVIENE NRUS O RUC?', 'ruc-o-regimen'], ['nrus o ruc', 'ruc-o-regimen'], ['¿Me conviene el NRUS o el RER?', 'nrus-o-rer'],
    ['¿Qué régimen me conviene?', 'cual-conviene'], ['¿Cuántos regímenes hay?', 'regimenes'], ['¿RER o RMT, cuál es mejor?', 'rer-o-rmt']];
  casos.forEach(([q, id]) => igual(A.responder(q).id, id, q));
  igual(A.responder('¿Qué régimen me conviene?').accion, 'regimen');
  const tema = A.responder('¿Cómo funcionan las detracciones del IGV en mi rubro?');
  cierto(!tema.encontrado && /Mi régimen/.test(tema.texto), 'tema tributario sin respuesta exacta: orienta en vez de cortar');
  cierto(/No tengo esa información/.test(A.responder('¿Quién gana el partido?').texto), 'fuera de tema: lo dice');
});

prueba('Preguntar: multas por declarar tarde e intereses por pagar tarde, con fuente oficial', () => {
  const A = Y.crearAsistente(require(path.join(RAIZ, 'data/fragmentos.json')));
  [['¿Qué pasa si no pago el IGV a tiempo?', 'pagar-tarde'], ['pagué tarde, ¿cuántos intereses?', 'pagar-tarde'],
    ['me olvidé de declarar, ¿hay multa?', 'declarar-tarde'], ['¿Cuánto es la multa por declarar tarde?', 'declarar-tarde'],
    ['¿Cuánto pago de impuesto en el RER?', 'rer-impuestos']].forEach(([q, id]) => igual(A.responder(q).id, id, q));
  const d = A.responder('¿Cuánto es la multa por declarar tarde?');
  cierto(/sunat\.gob\.pe/.test(d.url) && /100 %/.test(d.texto) && /S\/ 2 750/.test(d.texto), 'multa y rebaja con fuente de SUNAT');
  igual(reglas.constantes.uit / 2, 2750);
  const G = Y.crearAgente(motor, Y.crearCronograma(require(path.join(RAIZ, 'data/cronograma.json'))), A);
  igual(G.responder('¿Qué pasa si no pago el IGV a tiempo?', { perfil: {}, hoy: '2026-12-07' }).intencion, 'conocimiento');
});

prueba('Opiniones anónimas: solo sí o no, y a qué respuesta o régimen', () => {
  const Op = require('../lib/opiniones.js');
  const ids = leer('data/fragmentos.json').fragmentos.map((f) => f.id);
  igual(Op.validar({ tipo: 'respuesta', clave: ids[0], util: true }, ids), { tipo: 'respuesta', clave: ids[0], util: true });
  igual(Op.validar({ tipo: 'regimen', clave: 'NRUS', util: false }, ids), { tipo: 'regimen', clave: 'NRUS', util: false });
  [
    null, [], 'si', { tipo: 'respuesta', clave: 'no-existe', util: true }, { tipo: 'regimen', clave: 'XYZ', util: true },
    { tipo: 'regimen', clave: 'NRUS', util: 'si' }, { tipo: 'otro', clave: 'NRUS', util: true },
    { tipo: 'regimen', clave: 'NRUS', util: true, pregunta: '¿cuánto pago?' }, { tipo: 'regimen', clave: 'NRUS', util: true, ruc: '10456789127' }
  ].forEach((x, i) => cierto(Op.validar(x, ids) === null, 'voto inválido aceptado #' + i));
  const r = Op.resumir([{ tipo: 'regimen', clave: 'NRUS', si: '3', no: '1' }, { tipo: 'respuesta', clave: ids[0], si: 1, no: 0 }]);
  igual([r.total, r.si, r.no, r.porcentajeUtil, r.regimenes.length, r.respuestas.length], [5, 4, 1, 80, 1, 1]);
  igual(Op.resumir([]).porcentajeUtil, null);
});

prueba('Opiniones: la tabla no tiene dónde guardar datos personales y la API no lee la IP', () => {
  const sql = leerTexto('db/migraciones/001_opiniones.sql').toLowerCase();
  const columnas = (sql.match(/create table[^(]*\(([\s\S]*?)\);/) || [])[1].split('\n').map((l) => l.trim().split(/\s+/)[0]).filter((c) => c && !c.startsWith('--'));
  igual(columnas, ['id', 'dia', 'tipo', 'clave', 'util']);
  const api = leerTexto('app/api/opinion/route.js');
  cierto(!/x-forwarded-for|x-real-ip|user-agent|cookies\(|geo|request\.ip/i.test(api), 'la API no lee IP, navegador ni cookies');
  cierto(/headers\.get\('origin'\)/.test(api) && /Op\.validar/.test(api) && /MAX_CUERPO/.test(api), 'valida origen, tamaño y contenido');
  cierto(/\$1, \$2, \$3/.test(api), 'consulta con parámetros (sin SQL armado a mano)');
  cierto(/import 'server-only'/.test(leerTexto('lib/db.js')) && /process\.env\.DATABASE_URL/.test(leerTexto('lib/db.js')), 'la conexión vive solo en el servidor y sale del entorno');
  cierto(!/postgres(ql)?:\/\//.test(api + leerTexto('lib/db.js') + leerTexto('tools/migrar.mjs')), 'sin contraseñas escritas en el código');
  cierto(/\.env\*/.test(leerTexto('.gitignore')), '.env.local no se sube a GitHub');
  // El único envío de red de la interfaz es el voto, y solo al tocar Sí o No
  const ui = fs.readdirSync(path.join(RAIZ, 'components')).filter((f) => f.endsWith('.jsx')).map((f) => [f, leerTexto('components/' + f)]);
  igual(ui.filter(([, t]) => /fetch\(|sendBeacon|XMLHttpRequest/.test(t)).map(([f]) => f), ['Opinion.jsx']);
  cierto(/onClick=\{\(\) => votar\(util\)\}/.test(leerTexto('components/Opinion.jsx')), 'el voto solo se envía al tocar');
  cierto(/solo se guarda sí o no/.test(leerTexto('components/App.jsx')), 'el pie de página lo avisa');
});

console.log('\nLa IA por dentro · razonamiento visible y medición con casos nuevos');

const enVivo = Pruebas.crearPruebas(Y, motor, cronograma, asistente, casos);

prueba('Las pruebas de la pantalla /ia salen todas en verde (las mismas que corre el botón)', () => {
  const todos = enVivo.grupos.flatMap((g) => g.correr());
  igual(todos.length, 4 + 1 + 2 + 20 + 5);
  todos.forEach((x) => cierto(x.ok, x.titulo + ' → ' + x.detalle));
});

prueba('Sistema experto: 7 560 negocios inventados dan lo mismo que el cuadro de SUNAT escrito aparte', () => {
  const b = enVivo.barrido();
  igual([b.total, b.iguales], [7560, 7560], JSON.stringify(b.primera));
  cierto(b.promedio < 4, 'pregunta menos de 4 de las 6 cosas en promedio: ' + b.promedio);
});

prueba('El árbol de razonamiento explica el resultado: reglas probadas en orden, con una ganadora por meta', () => {
  casos.regimen.forEach((c) => {
    const { r } = Pruebas.entrevistar(motor, c.hechos);
    (function revisar(m) {
      igual(m.reglas.filter((x) => x.ok).length, 1, c.id + ' ' + m.hecho);
      cierto(m.reglas[m.reglas.length - 1].ok, 'se detiene en la primera regla que se cumple');
      m.reglas.forEach((x) => { x.condiciones.forEach((k) => { if (k.sub) revisar(k.sub); }); cierto(x.ok === x.condiciones.every((k) => k.ok === true), x.id + ' coincide con sus condiciones'); });
    })(r.arbol);
    igual(r.arbol.valor, c.espera);
    const pasos = Y.pasosDelArbol(r.arbol);
    igual([pasos[0].tipo, pasos[0].hecho, pasos[pasos.length - 1].tipo, pasos[pasos.length - 1].valor], ['meta', 'regimen', 'logro', c.espera]);
  });
});

prueba('Lógica difusa: las 9 reglas y la salida explican el puntaje (centro de gravedad)', () => {
  const r = Y.riesgoDifuso(7000, 8000, 5);
  igual([r.reglas.length, r.salida.length], [9, 101]);
  ['bajo', 'medio', 'alto'].forEach((n) => igual(Math.max(...r.reglas.filter((x) => x.riesgo === n).map((x) => x.fuerza)), r.grados[n]));
  const c = r.salida.reduce((a, m, x) => a + m * x, 0) / r.salida.reduce((a, m) => a + m, 0);
  igual(Math.round(c), r.puntaje);
});

prueba('Preguntas nuevas: ninguna respuesta equivocada y rechaza todo lo que está fuera de tema', () => {
  casos.nuevas.forEach((g) => {
    const m = enVivo.medir(g);
    igual([m.mal, m.rechaza], [0, m.fuera], g.id);
    cierto(m.bien >= 28, g.id + ': ' + m.bien + ' de ' + m.total);
  });
});

prueba('Preguntar: sugiere preguntas parecidas cuando hay otra respuesta cercana', () => {
  const r = asistente.responder('¿Qué comprobantes doy?');
  cierto(r.encontrado && r.parecidas.some((p) => p.id === 'rer-comprobantes' && p.titulo), JSON.stringify(r.parecidas));
  frag.fragmentos.forEach((f) => cierto(f.titulo && /^¿.+\?$/.test(f.titulo), 'sin título: ' + f.id));
  frag.fragmentos.forEach((f) => igual(asistente.responder(f.titulo).id, f.id, 'la sugerencia abre su documento'));
  igual(asistente.responder('nuevo rus o rer').id, 'nrus-o-rer');
});

console.log('\n' + pasaron + ' pasaron, ' + fallaron + ' fallaron\n');
process.exit(fallaron ? 1 : 0);
