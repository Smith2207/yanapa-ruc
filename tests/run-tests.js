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
const papel = require('../lib/papel.js')(Y, reglas);
const leerTexto = (p) => fs.readFileSync(path.join(RAIZ, p), 'utf8');
const COMPONENTES = fs.readdirSync(path.join(RAIZ, 'components')).filter((f) => /^[^.].*\.jsx$/.test(f)).map((f) => 'components/' + f);
const UI = COMPONENTES.concat(['app/layout.jsx', 'app/asistente/page.jsx', 'app/(portal)/page.tsx', 'app/(portal)/_marca.tsx', 'lib/perfil.js', 'lib/memoria.js', 'lib/util.js', 'lib/datos.js', 'lib/voz.js', 'lib/guiones.js', 'lib/copia.js', 'lib/papel.js']).map((f) => ({ f, t: leerTexto(f) }));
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

prueba('Interfaz: la página abierta y el sistema tienen cada uno su menú; guía y voz conectadas', () => {
  const app = leerTexto('components/App.jsx');
  const menu = (n) => [...app.slice(app.indexOf('const ' + n + ' = ['), app.indexOf('\n];', app.indexOf('const ' + n + ' = ['))).matchAll(/texto: '([^']+)'/g)].map((m) => m[1]);
  igual(menu('PAGINA'), ['Inicio', 'Mi régimen', 'Fechas', 'Mis ingresos', 'Preguntar'], 'la página abierta');
  // El sistema va por grupos en la barra lateral, y abajo en el celular solo los cuatro de siempre
  const grupos = [...app.matchAll(/\n  \['([^']+)', \[/g)].map((m) => m[1]);
  igual(grupos, ['Mi negocio', 'Impuestos', 'Ver', 'Vender más', 'Ajustes'], 'los grupos del sistema');
  igual(menu('MENU').length, 15, 'todas sus pantallas están en el menú');
  cierto(/const ABAJO = \['contador', 'ventas', 'compras', 'declarar'\]/.test(app), 'la barra del celular lleva cuatro y «Más»');
  cierto((app.match(/BotonTema className/g) || []).length === 1 && !/BotonTema|ElegirTema/.test(UI.filter((x) => !/App|Tema|Inteligencia/.test(x.f)).map((x) => x.t).join('')), 'el tema se cambia en un solo lugar');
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
    const t = motor.tareas(k, 'martes 22 de diciembre', 'hasta el lunes 21 de diciembre').items;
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
  cierto(/S\/\s20/.test(r.texto) && r.fuente && /^https/.test(r.fuente.url), r.texto);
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
  cierto(/56\s%/.test(agente.responder('¿me estoy pasando del límite?', ctxNrus).texto), 'límite');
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
  cierto(!/S\/\s\d/.test(r.texto), 'no da montos sin datos');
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

prueba('Declaración lista RMT y Régimen General: la renta lleva su código oficial, y cada código tiene fuente de SUNAT', () => {
  const codigos = (reg) => motor.borrador(reg, { ventas: 11800, compras: 0, comprasConFactura: 0 }).tributos.map((x) => x.codigo);
  igual(codigos('RMT'), ['1011', '3121']);
  igual(codigos('RG'), ['1011', '3031']);
  ['tributos', 'tributo_rmt'].forEach((f) => cierto(/^https:\/\/orientacion\.sunat\.gob\.pe\//.test(reglas.fuentes[f].url), f));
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

console.log('\nMi contador · restaurantes, meses guardados y atrasos');

prueba('IGV de restaurantes y hospedajes: 10,5 % en 2026 y 15 % en 2027 (tabla de SUNAT); los demás, 18 %', () => {
  igual([motor.tasaIgv(true, '2026-11'), motor.tasaIgv(true, '2027-01'), motor.tasaIgv(true, '2028-01'), motor.tasaIgv(false, '2026-11')], [10.5, 15, 18, 18]);
  const f = reglas.fuentes.igv_reducido;
  cierto(f && /^https:\/\/orientacion\.sunat\.gob\.pe\//.test(f.url), 'con fuente de SUNAT');
});

prueba('Restaurante en el RER: cobra 11 800 y compra 5 900 → IGV 1 121 − 900 = 221, renta 160, paga S/ 381 (no S/ 1 050)', () => {
  // Cuenta hecha aparte: 11 800 / 1,105 = 10 678,73; las compras siguen con 18 %
  const L = motor.liquidar('RER', { ventas: 11800, comprasConFactura: 5900, tasaIgv: 10.5 });
  igual([L.baseVentas, L.igvVentas, L.igvCompras, L.igvPagar, L.renta].map((x) => Math.round(x * 100) / 100), [10678.73, 1121.27, 900, 221.27, 160.18]);
  const m = motor.mesCompleto({ reg: 'RER', reducido: true, totales: { '2026-11': { ventas: 11800, compras: 5900 } } }, '2026-11');
  igual(m.borrador.total, 381);
  cierto(m.borrador.filas.some((x) => /10,5\s%/.test(x.concepto)) && m.borrador.liquidacion.notas.some((n) => /70\s%/.test(n)), 'dice la tasa y la condición');
  igual(motor.mesCompleto({ reg: 'RER', totales: { '2026-11': { ventas: 11800, compras: 5900 } } }, '2026-11').borrador.total, 1050, 'los demás negocios no cambian');
  cierto(/10,5\s%/.test(motor.tareas('RER', 'x', 'y', 10.5).items.join(' ')) && !/\(18\s%\)/.test(motor.tareas('RER', 'x', 'y', 10.5).items.join(' ')), 'las tareas dicen la misma tasa');
});

prueba('Preguntar: ¿cuánto IGV paga un restaurante o un hotel? responde con la tasa especial y su fuente', () => {
  ['¿Cuánto IGV paga un restaurante?', 'tengo un hotel, ¿cuál es mi IGV?', '¿El hospedaje paga 18 de IGV?', 'tengo una pollería, ¿cuánto de igv me toca?'].forEach((q) => {
    igual(asistente.responder(q).id, 'igv-restaurantes', q);
    igual(agente.responder(q, ctxRer).intencion, 'conocimiento', q);
  });
  igual(asistente.responder('¿Cuánto pago en el RER?').id, 'rer-impuestos', 'lo general no cambia');
});

prueba('Totales escritos a mano: son de cada mes, pasan el saldo de IGV al siguiente y los registros mandan', () => {
  const n = { reg: 'RER', cuentas: {}, saldos: {}, totales: { '2026-10': { ventas: 11800, compras: 17700 }, '2026-11': { ventas: 11800, compras: 0 } } };
  igual([motor.mesCompleto(n, '2026-10').borrador.total, motor.mesCompleto(n, '2026-10').borrador.saldoFavor], [150, 900]);
  igual(motor.mesCompleto(n, '2026-11').borrador.total, 1050, 'descuenta los 900 de octubre');
  igual(motor.mesCompleto(n, '2026-12'), null, 'un mes sin datos no hereda montos de otro');
  const c = { ...n, cuentas: { '2026-11': [{ tipo: 'venta', comprobante: 'factura', monto: 1180 }] } };
  igual(motor.mesCompleto(c, '2026-11').totales.ventas, 1180, 'si anotó uno por uno, vale eso');
  igual(motor.mesCompleto({ reg: 'NRUS', totales: { '2026-11': { ventas: 4500, compras: 4000 } } }, '2026-11').borrador.total, 20);
  igual(motor.mesCompleto({ reg: 'RER', totales: { '2026-11': { ventas: null, compras: 500 } } }, '2026-11'), null, 'sin ventas no hay declaración');
});

prueba('Atrasos: avisa el mes vencido y sin pagar, solo desde que Yanapa acompaña', () => {
  igual(cronograma.atrasados(5, '2026-12-22', '2026-11', {}), [], 'el mismo día todavía está a tiempo');
  igual(cronograma.atrasados(5, '2026-12-25', '2026-11', {}).map((x) => [x.clave, x.dias]), [['2026-11', 3]]);
  igual(cronograma.atrasados(5, '2026-12-25', '2026-11', { '2026-11': { declarado: true } }), [], 'si ya lo marcó, no molesta');
  igual(cronograma.atrasados(5, '2026-12-25', null, {}), [], 'no reclama meses de antes');
  igual(cronograma.atrasados(5, '2027-01-27', '2026-11', {}).map((x) => x.clave), ['2026-11', '2026-12']);
});

prueba('Interés por pagar tarde: 0,9 % al mes, por cada día (S/ 1 050 con 30 días → S/ 9,45)', () => {
  igual(Math.round(motor.interes(1050, 30) * 100) / 100, 9.45);
  igual(motor.interes(1050, 0), 0);
  cierto(/tim\.html$/.test(reglas.fuentes.tim.url), 'con la página de la TIM');
});

prueba('Agente: usa la tasa del negocio y avisa primero lo atrasado', () => {
  const m = motor.mesCompleto({ reg: 'RER', reducido: true, totales: { '2026-11': { ventas: 11800, compras: 5900 } } }, '2026-11');
  const r = agente.responder('¿cuánto pago?', { perfil: ctxRer.perfil, hoy: '2026-12-05', totales: m.totales, periodo: 'noviembre de 2026', regimenPago: 'RER' });
  cierto(/S\/\s381/.test(r.texto), r.texto);
  const v = agente.responder('¿Cuándo vence mi declaración?', { ...ctxNrus, hoy: '2026-12-25', atrasos: cronograma.atrasados(5, '2026-12-25', '2026-11', {}) });
  cierto(/noviembre/i.test(v.texto) && /hace 3 días/.test(v.texto), v.texto);
});

prueba('Tareas: cada una tiene su nombre fijo para recordar cuál marcaste', () => {
  ['NRUS', 'RER', 'RMT', 'RG', 'RER_RMT'].forEach((k) => {
    const t2 = motor.tareas(k, 'x', 'y');
    igual(t2.ids.length, t2.items.length);
    igual(new Set(t2.ids).size, t2.ids.length, 'nombres repetidos en ' + k);
    igual(motor.tareas(k, 'otra fecha', 'otra').ids, t2.ids, 'no cambian con la fecha');
  });
});

prueba('Montos: entiende la coma de miles que usa SUNAT, la coma decimal, los espacios y el «S/»', () => {
  [['11800', 11800], ['11,800', 11800], ['11.800', 11800], ['11 800', 11800], ['11\u00a0800', 11800], ['1,234,567', 1234567], ['96,000.00', 96000], ['1.234,56', 1234.56],
    ['350,5', 350.5], ['350.50', 350.5], ['0,500', 0.5], ['S/ 8,000', 8000], ['s/.350', 350], ['0', 0], ['10,5', 10.5]].forEach(([x, v]) => igual(Y.leerNumero(x), v, x));
  ['', ' ', 'mil', '12a', '1,2,3', '-5', '1..5', ','].forEach((x) => igual(Y.leerNumero(x), null, '«' + x + '»'));
  igual([Y.leerNumero('-5', true), Y.leerNumero('1,5', true)], [-5, 1.5], 'el crecimiento puede ser negativo');
});

prueba('Ventas del año: suma lo anotado y lo compara con el límite anual del régimen', () => {
  const tres = { '2025-12': { ventas: 9999, compras: 0 }, '2026-09': { ventas: 8000, compras: 100 }, '2026-10': { ventas: 8000, compras: 100 }, '2026-11': { ventas: 8000, compras: 100 } };
  const a = motor.acumulado({ reg: 'NRUS', totales: tres }, '2026');
  igual([a.meses, a.ventas, a.limite, a.pct], [3, 24000, 96000, 25]);
  // En el RER el límite es de ingresos netos, sin IGV: 11 800 cobrados son 10 000
  const b = motor.acumulado({ reg: 'RER', cuentas: { '2026-10': [{ tipo: 'venta', comprobante: 'factura', monto: 11800 }] }, totales: { '2026-11': { ventas: 11800, compras: 0 } } }, '2026');
  igual([b.meses, b.ventas, b.limite], [2, 20000, 525000]);
  igual(motor.acumulado({ reg: 'RMT', totales: tres }, '2026').limite, 9350000);
  igual(motor.acumulado({ reg: 'RG', totales: tres }, '2026').limite, null, 'el Régimen General no tiene límite');
  igual(motor.acumulado({ reg: 'RER' }, '2026').meses, 0);
});

prueba('Mis meses: una fila por mes con lo anotado y lo pagado, del más reciente al más antiguo', () => {
  const n = { reg: 'RER', totales: { '2026-10': { ventas: 11800, compras: 17700 }, '2026-11': { ventas: 11800, compras: 0 } } };
  const m = motor.resumenMeses(n, { '2026-10': { declarado: true, fecha: '2026-11-20', total: 150 }, '2026-09': { declarado: true, fecha: '2026-10-20', total: 90 } });
  igual(m.map((x) => [x.clave, x.igv, x.renta, x.total, x.pagado]), [['2026-11', 900, 150, 1050, false], ['2026-10', 0, 150, 150, true], ['2026-09', null, null, 90, true]]);
  igual(m[2].ventas, null, 'de un mes marcado sin datos no inventa ventas');
});

prueba('Agente: recuerda si estás en el RER o el RMT y usa las ventas del mes que anotaste', () => {
  const rDos = motor.evaluar({ tipo_persona: 'natural', ventas_mes: 10000, pide_factura: 'si', compras_mes: null, activos_fijos: null, trabajadores: null });
  igual(rDos.regimen, 'RER_RMT');
  const ctx = { perfil: { hechos: { ventas_mes: 10000 }, resultado: rDos, digito: 5 }, hoy: '2026-12-05', regimenPago: 'RMT' };
  const r = agente.responder('¿cuánto pago este mes?', ctx);
  cierto(/RMT/.test(r.texto) && /S\/\s85/.test(r.texto), r.texto); // 10 000 / 1,18 × 1 %
  const l = agente.responder('¿me estoy pasando del límite?', { ...ctxNrus, totales: { ventas: 7840, compras: 10 }, periodo: 'noviembre de 2026' });
  cierto(/noviembre/.test(l.texto) && /98\s%/.test(l.texto), l.texto);
});

prueba('Agente: si el mes ya está pagado lo dice y sigue con el próximo; si está vencido, suma el interés', () => {
  const base = { hoy: '2026-12-15', totales: { ventas: 11800, compras: 5900, comprasConFactura: 5900 }, periodo: 'noviembre de 2026', clave: '2026-11', regimenPago: 'RER' };
  const pagado = { ...ctxRer.perfil, digito: 5, estados: { '2026-11': { declarado: true, fecha: '2026-12-15', total: 1050 } } };
  const p = agente.responder('¿cuánto pago este mes?', { ...base, perfil: pagado });
  cierto(/Noviembre ya está declarado y pagado/.test(p.texto) && /1\u00a0050/.test(p.texto) && /diciembre.*21 de enero/.test(p.texto), p.texto);
  const v = agente.responder('¿Cuándo vence mi declaración?', { ...base, perfil: pagado });
  cierto(/Noviembre ya está/.test(v.texto) && /21 de enero/.test(v.texto) && !/22 de diciembre/.test(v.texto), v.texto);
  const sinMontos = agente.responder('¿cuánto pago este mes?', { ...base, totales: null, perfil: { ...pagado, estados: { '2026-11': { declarado: true, fecha: '2026-12-15', total: null } } } });
  cierto(/ya está declarado y pagado/.test(sinMontos.texto) && !/fueron/.test(sinMontos.texto), sinMontos.texto);
  const tarde = agente.responder('¿cuánto pago?', { ...base, hoy: '2027-01-21', perfil: { ...pagado, estados: {} }, atrasos: [{ clave: '2026-11', dias: 30 }] });
  cierto(/Venció hace 30 días/.test(tarde.texto) && /S\/\s9/.test(tarde.texto), tarde.texto); // 1 050 × 0,9 %
});

prueba('Agente: si el mes todavía no termina, no dice que ya está listo para declarar', () => {
  const ctx = { ...ctxRer, hoy: '2026-12-23', totales: { ventas: 11800, compras: 5900, comprasConFactura: 5900 } };
  const enCurso = agente.responder('¿cuánto pago este mes?', { ...ctx, periodo: 'diciembre de 2026', clave: '2026-12' });
  cierto(/S\/\s1\s050/.test(enCurso.texto) && /se declara cuando termine/.test(enCurso.texto) && !/listo para declarar/.test(enCurso.texto), enCurso.texto);
  igual(enCurso.acciones[0].texto, 'Ver mi cuenta');
  const listo = agente.responder('¿cuánto pago este mes?', { ...ctx, periodo: 'noviembre de 2026', clave: '2026-11' });
  cierto(/listo para declarar/.test(listo.texto), listo.texto);
});

prueba('Agente: en el RER mide el límite con las ventas sin IGV (11 800 cobrados son 10 000)', () => {
  const l = agente.responder('¿me estoy pasando del límite?', { ...ctxRer, totales: { ventas: 11800, compras: 5900, comprasConFactura: 5900 }, periodo: 'noviembre de 2026', clave: '2026-11' });
  cierto(/10\u00a0000 sin IGV/.test(l.texto) && /23\s%/.test(l.texto), l.texto); // 10 000 / 43 750
});

prueba('Tareas: al marcar el mes como pagado se cumplen las de declarar, no las demás', () => {
  ['NRUS', 'RER', 'RMT', 'RG', 'RER_RMT'].forEach((k) => {
    const t2 = motor.tareas(k, 'x', 'y');
    const cierran = t2.items.filter((_, i) => t2.cierre[i]);
    cierto(cierran.some((x) => /Declara y paga|pago único/.test(x)), k);
    cierto(!cierran.some((x) => /boleta por cada venta|pide factura/.test(x)), 'los hábitos no se marcan solos');
  });
});

console.log('\nCopia de seguridad · lo que se guarda y lo que se abre');

const Copia = require('../lib/copia.js');
const PERFIL = {
  activo: true, recordar: true, configurando: false, resultado: { nombre: 'x' }, mensajes: [{ yo: '¿cuánto pago?' }],
  hechos: { tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si', compras_mes: null },
  digito: 5, regPago: 'RMT', reducido: true, desde: '2026-11',
  cuentas: { '2026-11': [{ id: 1, tipo: 'venta', comprobante: 'boleta', monto: 350, nota: 'venta del día', fecha: '2026-12-15' }] },
  totales: { '2026-10': { ventas: 11800, compras: 5900 } }, estados: { '2026-10': { declarado: true, fecha: '2026-11-20', total: 1050 } },
  saldos: { '2026-11': 300 }, tareas: { '2026-11': ['emite-factura-o'] }
};

prueba('RNF-05: se guardan solo los datos del negocio; nunca preguntas, contraseñas ni Clave SOL', () => {
  const g = Copia.limpiar(PERFIL);
  igual(Object.keys(g).sort(), ['caja', 'cuentas', 'desde', 'digito', 'docs', 'empresa', 'estados', 'fijos', 'hechos', 'productos', 'reducido', 'regPago', 'regimen', 'saldos', 'tareas', 'totales']);
  cierto(!/cuánto pago|mensajes/.test(JSON.stringify(g)), 'sin preguntas');
  const con = Copia.limpiar({ ...PERFIL, claveSol: 'ABCDEF12', mensajes: ['hola'], empresa: { nombre: 'Bodega', clave: 'ABCDEF12' }, hechos: { ...PERFIL.hechos, dni: '45678912', nombre: 'Rosa' } });
  cierto(!/ABCDEF12|hola|45678912|Rosa/.test(JSON.stringify(con)), 'lo que no es del negocio se descarta');
});

prueba('Copia: conoce todas las preguntas de las reglas (una pregunta nueva no se perdería al guardar)', () => {
  Object.keys(reglas.preguntas).forEach((k) => {
    const q = reglas.preguntas[k];
    (q.tipo === 'opcion' ? q.opciones.map((o) => o.valor) : [0, 4500.5]).forEach((v) => {
      igual(Copia.limpiar({ hechos: { tipo_persona: 'natural', [k]: v } }).hechos[k], v, k);
    });
  });
});

prueba('Copia: se abre igual que se guardó', () => {
  const texto = Copia.crear(PERFIL, '2026-12-15');
  const r = Copia.abrir(texto);
  cierto(r.ok, r.error);
  igual(r.datos, Copia.limpiar(PERFIL));
});

prueba('Copia: un archivo dañado, ajeno o con trampas no entra', () => {
  ['', '{', 'null', '[]', '{"app":"otra"}', JSON.stringify({ app: 'yanapa-ruc' }), JSON.stringify({ app: 'yanapa-ruc', hechos: { tipo_persona: 'robot' } })].forEach((x) => cierto(!Copia.abrir(x).ok && Copia.abrir(x).error, 'aceptó: ' + x));
  const malo = JSON.parse(Copia.crear(PERFIL, '2026-12-15'));
  malo.digito = 77; malo.regPago = 'XX'; malo.desde = 'ayer';
  malo.cuentas = { '2026-11': [{ tipo: 'venta', comprobante: 'boleta', monto: 'gratis' }, { tipo: 'robo', monto: 5 }, { tipo: 'compra', comprobante: 'factura', monto: 20, nota: 'x'.repeat(300) }], 'constructor': [{ tipo: 'venta', monto: 9 }], '2026-13': [{ tipo: 'venta', monto: 9 }] };
  malo.saldos = { '2026-11': -50 }; malo.totales = { '2026-11': 'mucho' }; malo.tareas = { '2026-11': ['<b>', 'emite-factura-o'] };
  const d = Copia.abrir(JSON.stringify(malo)).datos;
  igual([d.digito, d.regPago, d.desde, Object.keys(d.cuentas), d.cuentas['2026-11'].length, d.cuentas['2026-11'][0].nota.length], [null, 'RER', null, ['2026-11'], 1, 40]);
  igual([d.saldos, d.totales, d.tareas], [{}, {}, { '2026-11': ['emite-factura-o'] }]);
  cierto(!Copia.abrir('x'.repeat(Copia.MAX_TEXTO + 1)).ok, 'demasiado grande');
  cierto({}.tipo === undefined, 'no contamina los objetos del navegador');
});

prueba('Copia: guarda como máximo 13 meses, los más recientes', () => {
  const totales = {};
  for (let a = 2025; a < 2027; a++) for (let m = 1; m < 13; m++) totales[a + '-' + String(m).padStart(2, '0')] = { ventas: 100, compras: 0 };
  const k = Object.keys(Copia.limpiar({ ...PERFIL, cuentas: {}, estados: {}, saldos: {}, tareas: {}, totales }).totales);
  igual([k.length, k.sort()[0], k[12]], [13, '2025-12', '2026-12']);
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

prueba('RNF-05: la ayuda gratis no pide RUC ni DNI, y ninguna pantalla pide la Clave SOL', () => {
  ['Portada', 'Regimen', 'Riesgo', 'Fechas', 'Preguntar'].forEach((f) => cierto(!/maxLength=\{[^}]*\b(8|11)\b/.test(leerTexto('components/' + f + '.jsx')), 'campo con largo de DNI o RUC en ' + f));
  UI.forEach(({ f, t: x }) => (x.match(/<(?:Campo|input)\b[^>]*>/g) || []).forEach((c) => cierto(!/(etiqueta|placeholder|id)=["{'][^"}]*clave.?sol/i.test(c), 'campo de Clave SOL en ' + f)));
  cierto(/Nunca pedimos tu Clave SOL/.test(leerTexto('components/App.jsx')), 'lo dice el pie');
});

prueba('RNF-05: no guarda conversaciones; solo el perfil de Mi contador si la persona lo pide', () => {
  cierto(!/sessionStorage|indexedDB|document\.cookie/.test(todoUI), 'otro almacenamiento');
  UI.filter((x) => x.f !== 'lib/perfil.js' && x.f !== 'lib/tema.js').forEach(({ f, t: x }) => cierto(!/localStorage/.test(x), 'localStorage fuera de lib/perfil.js: ' + f));
  (leerTexto('lib/tema.js').match(/localStorage\.\w+\([^)]*/g) || []).forEach((u) => cierto(/CLAVE_TEMA/.test(u), 'el tema solo guarda su elección: ' + u));
  const js = leerTexto('lib/perfil.js');
  const usos = js.match(/localStorage\.\w+\([^)]*\)?/g) || [];
  igual(usos.length, 3, 'solo guardar, leer y borrar el perfil');
  usos.forEach((u) => cierto(/CLAVE_PERFIL/.test(u), 'localStorage sin la clave del perfil: ' + u));
  const guardar = js.slice(js.indexOf('function guardarPerfil'), js.indexOf('function borrarPerfilGuardado'));
  cierto(/if \(!perfil\.recordar/.test(guardar), 'solo guarda si la persona marcó Recordar');
  cierto(/JSON\.stringify\(\{ version: 3, \.\.\.Copia\.limpiar\(perfil\), nube: perfil\.nube, guardado: hoyISO\(\) \}\)/.test(guardar), 'guarda solo lo que deja pasar Copia.limpiar (ver las pruebas de la copia)');
  cierto(/Tu negocio, tus clientes, productos, ventas, compras e impuestos\. Nunca tus preguntas/.test(leerTexto('components/Cuenta.jsx')), 'el aviso dice todo lo que se guarda');
  cierto(/perfil\.demo\) return/.test(guardar), 'los datos de ejemplo no se guardan');
  cierto(!/mensajes|chat/i.test(guardar), 'nunca guarda preguntas');
  cierto(/solo en memoria/.test(leerTexto('components/Preguntar.jsx')), 'el chat vive solo en memoria');
});

prueba('RNF-06: Yanapa funciona en línea; no queda nada del modo sin señal', () => {
  const app = leerTexto('components/App.jsx');
  cierto(!fs.existsSync(path.join(RAIZ, 'public/sw.js')), 'el service worker ya no existe');
  cierto(!/serviceWorker\.register/.test(todoUI), 'ninguna pantalla lo registra');
  cierto(/getRegistrations/.test(app) && /unregister\(\)/.test(app) && /caches\.delete/.test(app), 'a quien lo tenía instalado, se le quita solo');
  cierto(!/sin señal/i.test(todoUI.replace(/\/\/[^\n]*/g, '') + leerTexto('public/manifest.json') + leerTexto('lib/guiones.js') + leerTexto('app/layout.jsx')), 'y ya no se promete en ningún texto');
  // Las páginas siguen siendo estáticas: en el servidor solo corren los votos, los avisos, la cuenta y el panel
  const rutasServidor = [];
  (function buscar(d) { fs.readdirSync(d, { withFileTypes: true }).forEach((e) => { const p2 = path.join(d, e.name); if (e.isDirectory()) buscar(p2); else if (/^route\.(js|jsx|ts)$/.test(e.name)) rutasServidor.push(path.relative(RAIZ, p2)); }); })(path.join(RAIZ, 'app', 'api'));
  igual(rutasServidor.sort(), ['admin', 'avisos', 'cartera', 'cron/avisos', 'cuenta', 'negocio', 'opinion', 'tienda'].map((r) => path.join('app', 'api', r, 'route.js')));
  /* La tipografía la sirve la propia app, nunca un CDN. Antes se comprobaba buscando
   * `localFont`; ahora Inter y Manrope entran por next/font, que las descarga en el build
   * y las deja en /_next/static/media. Lo que importa es el resultado: ninguna petición
   * a un servidor de fuentes. La CSP de vercel.json lo sostiene con font-src 'self'. */
  const layout = leerTexto('app/layout.jsx');
  cierto(/localFont|next\/font/.test(layout), 'la tipografía de lectura se sirve desde la app');
  cierto(!/fonts\.googleapis|fonts\.gstatic|use\.typekit|cdn\.jsdelivr.*font/i.test(todoUI), 'ninguna fuente viene de un CDN');
  cierto(/font-src 'self'/.test(leerTexto('vercel.json')), "la CSP solo permite fuentes propias");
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
  const oscuro = vars(css.slice(css.indexOf(':root[data-tema="oscuro"]')));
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
  ['App', 'Inteligencia'].forEach((f) => cierto(/<Saltar \/>/.test(leerTexto('components/' + f + '.jsx')) && /<main id="contenido" tabIndex=\{-1\}/.test(leerTexto('components/' + f + '.jsx')), 'saltar al contenido en ' + f));
  cierto(/<h1/.test(leerTexto('components/Pantalla.jsx')) && /\{titulo && <h2/.test(leerTexto('components/ui.jsx')), 'jerarquía de títulos');
  cierto(!/<h4/.test(todoUI), 'sin saltos a h4');
});

prueba('Atrás: cada pantalla, hoja y respuesta es un paso; en el historial solo va un número, nunca las respuestas', () => {
  const app = leerTexto('components/App.jsx');
  cierto(/addEventListener\('popstate'/.test(app), 'escucha el botón Atrás');
  const llamadas = UI.map((x) => x.t).join('\n').match(/history(?:\.|\[)(?:pushState|replaceState|modo\])\([^;]*/g) || [];
  igual(llamadas.length, 1, 'el historial se escribe en un solo lugar');
  cierto(/^history\[modo\]\(\{ paso: camino\.paso, sigue \}, '', v && '#' \+ v\)/.test(llamadas[0]), llamadas[0]);
});

prueba('Memoria de la página: cambiar de pantalla o ir a «Cómo decide Yanapa» no borra lo que llevas, y nada se escribe', () => {
  // Un enlace común a otra página de Yanapa la recarga y borra las respuestas: todos van con <Link>
  UI.concat({ f: 'app/not-found.jsx', t: leerTexto('app/not-found.jsx') }).forEach((x) => cierto(!/<a\s[^>]*href="(?:\/(?!\/)|\.\/)/.test(x.t), x.f + ' tiene un enlace que recarga la página'));
  cierto(/<Link href="\/ia">/.test(leerTexto('components/App.jsx')) && /<Link href="\/asistente"/.test(leerTexto('components/Inteligencia.jsx')), 'ida y vuelta con Link');
  const memoria = leerTexto('lib/memoria.js');
  cierto(!/localStorage|sessionStorage|indexedDB|cookie|fetch\(/.test(memoria), 'solo memoria');
  [['App', 'wizard'], ['App', 'vista'], ['App', 'riesgo'], ['Asesor', 'negocios'], ['Preguntar', 'preguntas'], ['Preguntar', 'contador:chat'], ['Declarar', 'contador:paso-'], ['Ventas', 'contador:mes'], ['Vender', 'contador:venta']].forEach(([f, k]) =>
    cierto(leerTexto('components/' + f + '.jsx').indexOf("useMemoria('" + k) >= 0, f + ' recuerda ' + k));
  const perfil = leerTexto('lib/perfil.js');
  cierto(/useMemoria\('perfil', vacio\)/.test(perfil), 'el perfil sin guardar sigue ahí');
  cierto(/borrarPerfilGuardado\(\);\s+olvidar\('contador:'\);\s+setP\(vacio\(\)\)/.test(perfil), 'borrar los datos borra también la conversación');
});

/* Lo que sale en papel o copiado: todo el texto de la hoja, en una sola línea */
const enPapel = (h) => JSON.stringify(h).replace(/\u00a0/g, ' ');

prueba('Textos: «S/» y «%» nunca quedan solos en un renglón (van unidos a su número)', () => {
  const suelto = /S\/ \d|\d %/;
  const textos = JSON.stringify([
    motor.evaluar({ tipo_persona: 'natural', ventas_mes: 6000, pide_factura: 'no', compras_mes: 3000, activos_fijos: 5000 }),
    ['NRUS', 'RER', 'RMT', 'RG'].map((r) => motor.ficha(r)), motor.borrador('NRUS', { ventas: 9000, compras: 0 }),
    frag.fragmentos.map((f) => asistente.responder(f.pregunta || f.titulo || f.texto).texto)
  ]);
  cierto(!suelto.test(textos), (textos.match(/.{40}(?:S\/ \d|\d %).{12}/) || [])[0]);
});

prueba('Papel: la hoja del resultado lleva tus respuestas, los motivos, las fuentes con su dirección y el aviso', () => {
  const hechos = { tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si', compras_mes: null, activos_fijos: null, trabajadores: null };
  const h = papel.resultado(motor.evaluar(hechos), hechos), t = enPapel(h);
  igual(h.titulo, 'Tu régimen: RER o RMT');
  ['Persona natural', 'S/ 7 000', 'No lo sé todavía', 'Tus clientes te piden factura', 'Factura, boleta de venta', 'Formulario', 'Reglas al 16 de diciembre de 2026'].filter((x) => x !== 'Formulario').forEach((x) => cierto(t.includes(x), 'falta: ' + x));
  cierto(h.fuentes.length >= 3 && h.fuentes.every((f) => /^https:\/\//.test(f.url)), 'fuentes con dirección');
  igual(new Set(h.fuentes.map((f) => f.url)).size, h.fuentes.length, 'cada fuente una sola vez');
  igual(h.aviso, 'Es una orientación, la decisión es tuya o de tu contador.');
  // Un Nuevo RUS con todo contestado no arrastra frases de «falta»
  const bodega = { tipo_persona: 'natural', ventas_mes: 6000, pide_factura: 'no', compras_mes: 3000, activos_fijos: 5000 };
  const b = enPapel(papel.resultado(motor.evaluar(bodega), bodega));
  const copia = papel.texto(h).replace(/\u00a0/g, ' ');
  ['Por qué', 'Qué comprobantes emitir', 'gob.pe/280'].forEach((x) => cierto(copia.includes(x), 'al copiar falta: ' + x));
  cierto(!/Faltan |No lo sé/.test(b), 'sin pendientes'); cierto(/Nunca: factura/.test(b), 'dice qué no puede emitir');
});

prueba('Papel: la hoja del mes lleva los montos con su código, la fecha, los pasos y el total que se ve en pantalla', () => {
  const tot = { ventas: 11800, compras: 5900, comprasConFactura: 5900, saldoAnterior: 0 };
  const b = motor.borrador('RER', tot);
  const h = papel.mes({ reg: 'RER', periodo: '2026-11', borrador: b, totales: tot, vence: '2026-12-22', registros: '2026-12-21', digito: 5 }), t = enPapel(h);
  igual(h.titulo, 'Declaración de noviembre 2026');
  ['Declara Fácil 621', 'martes 22 de diciembre de 2026', 'código 1011', 'código 3111', 'S/ 1 050', 'SIRE', 'lunes 21 de diciembre', 'Clave SOL'].forEach((x) => cierto(t.includes(x), 'falta: ' + x));
  const n = enPapel(papel.mes({ reg: 'NRUS', periodo: '2026-11', borrador: motor.borrador('NRUS', { ventas: 4000, compras: 1000 }), totales: { ventas: 4000, compras: 1000 }, vence: '2026-12-22', digito: 5 }));
  cierto(!/SIRE/.test(n), 'el Nuevo RUS no lleva registros en el SIRE'); cierto(/1611/.test(n), 'formulario del Nuevo RUS');
});

prueba('Papel: copiar usa el mismo contenido que la hoja, pero corto y sin pasos', () => {
  const tot = { ventas: 11800, compras: 5900, comprasConFactura: 5900, saldoAnterior: 0 };
  const h = papel.mes({ reg: 'RER', periodo: '2026-11', borrador: motor.borrador('RER', tot), totales: tot, vence: '2026-12-22', registros: '2026-12-21', digito: 5 });
  const t = papel.texto(h).replace(/\u00a0/g, ' ');
  ['Declaración de noviembre 2026', 'IGV a pagar · código 1011: S/ 900', 'Pagas a SUNAT: S/ 1 050', 'Es una orientación'].forEach((x) => cierto(t.includes(x), 'falta: ' + x));
  cierto(!/Clave SOL/.test(t), 'sin los pasos'); cierto(t.split('\n').length <= 16, t.split('\n').length + ' líneas');
});

prueba('Papel: la lista del asesor es una tabla con un renglón por negocio', () => {
  const h = papel.cartera([{ negocio: 'Bodega Rosa', digito: '5', regimen: 'Nuevo RUS', riesgo: 'Riesgo bajo', proxima: '2026-12-22', faltan: '' }]);
  igual(h.titulo, '1 negocio evaluado'); igual(h.tabla.filas.length, 1); igual(h.tabla.columnas.length, h.tabla.filas[0].length);
  cierto(/22 de diciembre/.test(enPapel(h)), 'fecha escrita, no 2026-12-22');
});

prueba('Papel: tus fechas para pegar en la pared: las que quedan, con el plazo del SIRE al lado', () => {
  const l = cronograma.proximos(5, '2026-12-16', 12).proximos.map((f) => ({ clave: f.clave, fecha: f.fecha, registros: cronograma.fechaRegistros(5, f.clave) }));
  const h = papel.fechas({ digito: 5, lista: l, fuentes: [reglas.fuentes.sire_plazo] });
  igual(h.titulo, 'Tus fechas: RUC terminado en 5');
  igual(h.tabla.filas[0], ['noviembre 2026', 'lunes 21 de diciembre de 2026', 'martes 22 de diciembre de 2026']);
  igual(h.tabla.filas.length, l.length);
  igual(papel.fechas({ digito: 5, lista: l.map((x) => ({ ...x, registros: null })), fuentes: [] }).tabla.columnas, ['Declaras lo de', 'Declara y paga hasta'], 'el Nuevo RUS no lleva la columna del SIRE');
});

prueba('Papel: al imprimir sale solo la hoja; los botones de imprimir tienen la suya', () => {
  cierto(/body:has\(> \.impreso\) > :not\(\.impreso\) \{ display: none !important; \}/.test(leerTexto('app/globals.css')), 'el resto se oculta');
  UI.filter((x) => /window\.print\(\)/.test(x.t)).forEach((x) => cierto(/<Impreso /.test(x.t), x.f + ' imprime la pantalla en vez de la hoja'));
});

prueba('Directo al punto: el resumen dice qué pagas, qué entregas y si declaras al año, en los cuatro regímenes', () => {
  const de = (h) => { const r = motor.evaluar(h); return [r.regimen].concat(motor.resumen(r, h).map((x) => x.valor.replace(/\u00a0/g, ' '))); };
  igual(de({ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no' }), ['NRUS', 'S/ 20', 'Boleta o ticket', 'No']);
  igual(de({ tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si' }), ['RER_RMT', 'IGV + renta', 'Factura o boleta', 'Solo en el RMT']);
  igual(de({ tipo_persona: 'juridica', ventas_mes: 80000 }), ['RMT', 'IGV + 1 %', 'Factura o boleta', 'Sí']);
  igual(de({ tipo_persona: 'juridica', ventas_mes: 300000 }), ['RMT', 'IGV + 1,5 %', 'Factura o boleta', 'Sí']);
  igual(de({ tipo_persona: 'juridica', ventas_mes: 900000 }), ['RG', 'IGV + 1,5 %', 'Factura o boleta', 'Sí']);
});

prueba('Directo al punto: al cambiar una respuesta se vuelve a preguntar justo esa, y contestarla igual da lo mismo', () => {
  [{ tipo_persona: 'natural', ventas_mes: 4500, pide_factura: 'no', compras_mes: 4000, activos_fijos: 100, trabajadores: 1 },
    { tipo_persona: 'natural', ventas_mes: 30000, pide_factura: 'si', compras_mes: 9000, activos_fijos: 500, trabajadores: 4 },
    { tipo_persona: 'juridica', ventas_mes: 80000, pide_factura: 'si', compras_mes: 100, activos_fijos: 0, trabajadores: 2 }].forEach((todo) => {
    const h = {};
    let r;
    while ((r = motor.inferir(h)).estado === 'pregunta') h[r.hecho] = todo[r.hecho];
    Object.keys(h).forEach((k) => {
      const sin = { ...h };
      delete sin[k];
      igual(motor.inferir(sin).hecho, k);
      igual(motor.inferir({ ...sin, [k]: h[k] }).regimen, r.regimen);
    });
    igual(papel.respuestas(h).length, Object.keys(h).length, 'todas las respuestas se pueden cambiar');
  });
});

prueba('Aviso fijo presente en los datos y en la página', () => {
  cierto(/la decisión es tuya o de tu contador/.test(reglas.aviso), 'aviso en datos');
  cierto(/la decisión es tuya o de tu contador/.test(leerTexto('components/App.jsx')), 'aviso en la página');
});

const Voz = require('../lib/voz.js');
const GUIONES = require('../lib/guiones.js')(motor, Y);

prueba('Animaciones: pasan solas en cada pantalla, sin play ni tiempo, sin archivos externos', () => {
  const clips = leerTexto('components/Clips.jsx'), anim = leerTexto('components/Animacion.jsx');
  igual(Object.keys(GUIONES), ['regimen', 'riesgo', 'fechas', 'preguntar', 'contador', 'ruc']);
  cierto(/<Animacion id="ruc"/.test(leerTexto('components/Hojas.jsx')), 'la guía del RUC trae su animación');
  Object.keys(GUIONES).forEach((id) => {
    const m = clips.match(new RegExp(id + ': \\[([^\\]]+)\\]'));
    cierto(m && (m[1].match(/\w+/g) || []).length === GUIONES[id].escenas.length, 'cada escena del guion de ' + id + ' tiene su dibujo');
  });
  cierto(!/<video|<iframe|<audio|https?:\/\/|fetch\(/.test(clips + anim), 'no carga videos ni audio de internet');
  cierto(!/mmss|Reproducir|Escena siguiente/.test(clips + anim), 'sin tiempo ni controles de video');
  cierto(/useInView/.test(anim) && /visibilitychange/.test(anim), 'se detiene sola fuera de la vista');
  cierto(/aria-pressed=\{pausa\}/.test(anim), 'un toque la pausa y otro la sigue');
  cierto(/narradas/.test(anim), 'la voz narra una sola vez por visita');
  [['Regimen', 'regimen'], ['Riesgo', 'riesgo'], ['Fechas', 'fechas'], ['Preguntar', 'preguntar'], ['Planes', 'contador']].forEach(([f, id]) =>
    cierto(new RegExp("animacion=\\{?[^>]*'?" + id).test(leerTexto('components/' + f + '.jsx')), 'falta la animación en ' + f));
});

prueba('Guiones: cuentan una historia, con frases cortas y tonos que cambian', () => {
  Object.keys(GUIONES).forEach((id) => {
    const frases = GUIONES[id].escenas.flat();
    const tonos = frases.map((f) => f[0]);
    frases.forEach(([tono, f]) => { cierto(Voz.TONOS[tono], id + ': tono desconocido ' + tono); cierto(f.length >= 12 && f.length <= 66, id + ': frase de ' + f.length + ' letras, no cabe en dos renglones del celular: ' + f); });
    cierto(new Set(tonos).size >= 4, id + ': usa ' + new Set(tonos).size + ' tonos');
    cierto(tonos.indexOf('sube') >= 0 && frases.some((f) => /\?$/.test(f[1])), id + ': tiene una pregunta que sube');
    cierto(tonos.some((x) => x === 'ojo' || x === 'calma'), id + ': tiene un momento que baja');
    cierto(!tonos.some((x, i) => i > 1 && x === tonos[i - 1] && x === tonos[i - 2]), id + ': tres frases seguidas con el mismo tono suenan planas');
    GUIONES[id].escenas.forEach((e, i) => cierto(e.length >= 2 && e.length <= 4, id + ' escena ' + (i + 1) + ': ' + e.length + ' frases'));
  });
});

prueba('Guiones: los números del cuento son los que calcula el motor', () => {
  const todo = (id) => GUIONES[id].escenas.flat().map((f) => f[1]).join(' ').replace(/\u00a0/g, ' ');
  // Rosa: persona, vende 6 000 al mes y no le piden factura
  const rosa = motor.evaluar({ tipo_persona: 'natural', ventas_mes: 6000, pide_factura: 'no', compras_mes: 3000, activos_fijos: 5000 });
  igual([rosa.regimen, rosa.cuota], ['NRUS', 50]);
  cierto(/Nuevo RUS/.test(todo('regimen')) && /S\/\s50 al mes/.test(todo('regimen')), todo('regimen'));
  const rz = Y.riesgoDifuso(6240, 8000, 6);
  igual([Math.round(rz.usoPct), rz.meses, rz.nivel], [78, 5, 'medio']);
  cierto(/78\s%/.test(todo('riesgo')) && /6\s% cada mes/.test(todo('riesgo')) && /unos 5 meses/.test(todo('riesgo')) && /S\/\s8 000 al mes/.test(todo('riesgo')), todo('riesgo'));
  const julio = motor.liquidar('RER', { ventas: 11800, comprasConFactura: 4720 });
  igual(Math.round(julio.total), 1230);
  cierto(/S\/\s1 230/.test(todo('contador')), todo('contador'));
  cierto(/11 dígitos/.test(todo('ruc')) && /Formulario 2119/.test(todo('ruc')), 'los pasos del RUC');
  const clips = leerTexto('components/Clips.jsx');
  cierto(!/~4|medio-alto/.test(clips), 'los dibujos usan los números del motor, no otros');
});

const RELATOS = require('../lib/guiones.js').crearRelatos(Y);

prueba('Relatos: el resultado, el mes, la fecha y las tareas se cuentan con tus datos, no se leen', () => {
  const limpio = (f) => f.map((x) => x[1]).join(' ').replace(/\u00a0/g, ' ');
  const revisar = (f, que) => {
    f.forEach(([tono, x]) => { cierto(Voz.TONOS[tono], que + ': tono ' + tono); cierto(!/undefined|null|NaN|\[object/.test(x), que + ': ' + x); });
    cierto(new Set(f.map((x) => x[0])).size >= 3, que + ': la entonación cambia');
    cierto(!f.some((x, i) => i > 1 && x[0] === f[i - 1][0] && x[0] === f[i - 2][0]), que + ': tres tonos iguales seguidos');
    return limpio(f);
  };
  // Los seis resultados posibles del sistema experto
  const casos = [
    [{ tipo_persona: 'natural', ventas_mes: 4500, compras_mes: 4000, pide_factura: 'no', activos_fijos: 5000 }, /Te toca el Nuevo RUS\..*cuota fija de S\/\s20/],
    [{ tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si', compras_mes: null, activos_fijos: null, trabajadores: null }, /Te toca el RER o el RMT\..*S\/\s105 en el RER, o S\/\s70 en el RMT.*te faltó contestar/],
    [{ tipo_persona: 'natural', ventas_mes: 60000, pide_factura: 'si' }, /Te toca el RMT\./],
    [{ tipo_persona: 'natural', ventas_mes: 900000, pide_factura: 'si' }, /Te toca el Régimen General\./]
  ];
  casos.forEach(([h, espera]) => { const x = revisar(RELATOS.resultado(motor.evaluar(h)), h.ventas_mes); cierto(espera.test(x), x); });

  const n = { reg: 'RER', totales: { '2026-10': { ventas: 11800, compras: 17700 }, '2026-11': { ventas: 11800, compras: 5900 } } };
  const mes = (reg, k, mas) => { const m = motor.mesCompleto({ ...n, reg }, k); return RELATOS.mes({ reg, mes: 'noviembre', totales: m.totales, borrador: m.borrador, hasta: 'martes 22 de diciembre', ...mas }); };
  const favor = revisar(mes('RER', '2026-10'), 'mes con saldo');
  cierto(/no te toca pagar IGV/.test(favor) && /S\/\s900 de IGV a favor/.test(favor) && /En total, pagas S\/\s150/.test(favor), favor);
  const solo = motor.mesCompleto({ reg: 'RER', totales: { '2026-11': { ventas: 11800, compras: 5900 } } }, '2026-11');
  const uno = revisar(RELATOS.mes({ reg: 'RER', mes: 'noviembre', totales: solo.totales, borrador: solo.borrador, hasta: 'martes 22 de diciembre' }), 'mes');
  cierto(/cobraste S\/\s11 800, y compraste con factura S\/\s5 900/.test(uno) && /IGV te salen S\/\s900, y de renta S\/\s150/.test(uno) && /pagas S\/\s1 050/.test(uno) && /Tienes hasta el martes 22/.test(uno), uno);
  cierto(/pagaste S\/\s1 050.*al día/.test(limpio(RELATOS.mes({ reg: 'RER', mes: 'noviembre', totales: solo.totales, borrador: solo.borrador, pagado: true }))), 'ya pagado');
  cierto(/venció el martes 22/.test(limpio(RELATOS.mes({ reg: 'RER', mes: 'noviembre', totales: solo.totales, borrador: solo.borrador, hasta: 'martes 22 de diciembre', vencido: true }))), 'vencido');
  const rus = motor.mesCompleto({ reg: 'NRUS', totales: { '2026-11': { ventas: 4500, compras: null } } }, '2026-11');
  const x = revisar(RELATOS.mes({ reg: 'NRUS', mes: 'noviembre', totales: rus.totales, borrador: rus.borrador, hasta: 'martes 22 de diciembre' }), 'mes NRUS');
  cierto(/vendiste S\/\s4 500, y no anotaste compras/.test(x) && /categoría 1/.test(x) && /pagas S\/\s20/.test(x), x);

  const f = revisar(RELATOS.fecha({ dias: 7, fecha: 'martes 22 de diciembre de 2026', mes: 'noviembre', sire: motor.plazoSire('2026-11', '2026-12-21', '2026-12-15').texto }), 'fecha');
  cierto(/martes 22 de diciembre/.test(f) && /quedan 7 días/.test(f) && /en el SIRE\. Hasta el lunes 21 de diciembre\./.test(f), f);
  cierto(/Es hoy/.test(limpio(RELATOS.fecha({ dias: 0, fecha: 'martes 22', mes: 'noviembre' }))) && /Es mañana/.test(limpio(RELATOS.fecha({ dias: 1, fecha: 'martes 22', mes: 'noviembre' }))), 'hoy y mañana');
  const t2 = motor.tareas('RER', 'martes 22 de diciembre', 'hasta el lunes 21 de diciembre');
  const y = revisar(RELATOS.tareas({ mes: 'noviembre', pendientes: t2.items }), 'tareas');
  cierto(/Te quedan 5 tareas de noviembre/.test(y), y);
  cierto(/Te queda una tarea/.test(limpio(RELATOS.tareas({ mes: 'noviembre', pendientes: t2.items.slice(4) }))), 'una');
  cierto(/Todo hecho/.test(limpio(RELATOS.tareas({ mes: 'noviembre', pendientes: [] }))), 'ninguna');
});

prueba('SIRE: hasta su día dice el plazo; si ya pasó, lo dice y avisa hasta cuándo no hay multa (Resolución 000041-2026)', () => {
  const ver = (periodo, limite, hoy) => motor.plazoSire(periodo, limite, hoy);
  igual(ver('2026-11', '2026-12-21', '2026-12-16'), { texto: 'hasta el lunes 21 de diciembre', tarde: false, fuente: null });
  igual(ver('2026-11', '2026-12-21', '2026-12-21').tarde, false, 'el mismo día todavía está a tiempo');
  const t = ver('2026-11', '2026-12-21', '2026-12-22'); // el día de la declaración: su plazo fue ayer
  igual(t.texto, 'el plazo fue el lunes 21 de diciembre, pero SUNAT no multa si lo haces hasta el 28 de febrero de 2027');
  cierto(t.tarde && t.fuente.url.includes('rsnati-000041-2026'), 'con la resolución a la vista');
  // Fuera de lo que cubre la resolución no promete nada
  [['2026-07', '2026-08-18', '2026-12-22'], ['2026-11', '2026-12-21', '2027-03-01']].forEach((x) => {
    const f = ver(...x);
    cierto(/^el plazo fue el .*\. Hazlo cuanto antes$/.test(f.texto) && !/multa/.test(f.texto) && !f.fuente, f.texto);
  });
  igual(ver('2026-11', null, '2026-12-22').texto, 'un día hábil antes de declarar');
  // El agente y la voz dicen lo mismo que la pantalla
  const a = agente.responder('¿cuándo vence mi declaración?', { perfil: { ...ctxRer.perfil, digito: 5 }, hoy: '2026-12-22' }).texto;
  cierto(/, hoy\./.test(a) && /SIRE: el plazo fue el lunes 21 de diciembre, pero SUNAT no multa/.test(a), a);
  const voz = RELATOS.fecha({ dias: 0, fecha: 'martes 22 de diciembre', mes: 'noviembre', sire: t.texto }).map((x) => x[1]).join(' ');
  cierto(/Es hoy/.test(voz) && /El plazo fue el lunes 21/.test(voz) && !/hasta el lunes 21/.test(voz), voz);
});

prueba('Fechas: ningún texto promete un plazo que ya pasó, cada día de diciembre a febrero y con los 10 dígitos', () => {
  const pasados = (x, hoy) => [...x.matchAll(/hasta el (?:\S+ )?(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?/g)].filter((m) => {
    const mes = Y.MESES.indexOf(m[2]) + 1, anio = m[3] || Number(hoy.slice(0, 4)) + (mes === 1 && hoy.slice(5, 7) === '12' ? 1 : 0);
    return anio + '-' + String(mes).padStart(2, '0') + '-' + m[1].padStart(2, '0') < hoy;
  });
  igual([pasados('hasta el lunes 21 de diciembre', '2026-12-22').length, pasados('hasta el jueves 21 de enero', '2026-12-22').length], [1, 0]);
  for (let dia = Date.parse('2026-12-01'); dia <= Date.parse('2027-02-10'); dia += 864e5) {
    const hoy = new Date(dia).toISOString().slice(0, 10);
    for (let digito = 0; digito < 10; digito++) {
      const r = cronograma.proximos(digito, hoy, 1), p = r.sinDatos ? null : r.proximos[0];
      const textos = [agente.responder('¿cuándo vence mi declaración?', { perfil: { ...ctxRer.perfil, digito }, hoy }).texto];
      if (p) {
        const sire = motor.plazoSire(p.clave, cronograma.fechaRegistros(digito, p.clave), hoy).texto, fecha = Y.fechaLarga(p.fecha).replace(/ de \d{4}$/, '');
        textos.push(...motor.tareas('RER', fecha, sire).items, ...RELATOS.fecha({ dias: p.dias, fecha, mes: 'noviembre', sire }).map((x) => x[1]));
      }
      textos.forEach((x) => cierto(!pasados(x, hoy).length && !/undefined|NaN|null|[{}]/.test(x), hoy + ', dígito ' + digito + ': ' + x));
    }
  }
});

prueba('Preguntar: ¿qué pasa si confirmo tarde el SIRE? responde con la resolución vigente', () => {
  ['¿Qué pasa si confirmo tarde el SIRE?', 'se me pasó el plazo del SIRE', '¿hay multa si no confirmé el sire a tiempo?', 'me olvidé de confirmar el registro en el SIRE, ¿me multan?'].forEach((q) => {
    igual(asistente.responder(q).id, 'sire-tarde', q);
  });
  igual(asistente.responder('¿Qué es el SIRE?').id, 'sire', 'lo general no cambia');
  igual(asistente.responder('¿Hay multa si declaro tarde?').id, 'declarar-tarde', 'declarar tarde es otra cosa');
});

prueba('El día del vencimiento: lo dice, y no ofrece un aviso de calendario que ya pasó', () => {
  const f = leerTexto('components/Fechas.jsx'), k = leerTexto('lib/negocio.js');
  cierto(/p\.dias > 1 \?/.test(f), 'el aviso de un día antes solo sirve si falta más de un día');
  cierto(/'Mañana' : 'Hoy'\) \+ ' vence tu declaración'/.test(k), 'el encabezado dice que es hoy o mañana');
});

prueba('Voz: elige la voz más natural en español y evita las voces de efecto', () => {
  const voces = [
    { name: 'Samantha', lang: 'en-US', localService: true },
    { name: 'Eddy (Spanish (Mexico))', lang: 'es-MX', localService: true },
    { name: 'Mónica', lang: 'es-ES', localService: true },
    { name: 'Paulina', lang: 'es-MX', localService: true },
    { name: 'Google español de Estados Unidos', lang: 'es-US', localService: false },
    { name: 'Microsoft Camila Online (Natural) - Spanish (Peru)', lang: 'es-PE', localService: false }
  ];
  igual(Voz.elegirVoz(voces).name, 'Microsoft Camila Online (Natural) - Spanish (Peru)');
  igual(Voz.elegirVoz(voces.slice(0, 5)).name, 'Google español de Estados Unidos');
  igual(Voz.elegirVoz(voces, { local: true }).name, 'Paulina', 'tus datos solo los lee una voz del dispositivo');
  igual(Voz.elegirVoz([voces[0], voces[4]], { local: true }), null, 'sin voz propia en español, no lee tus datos');
  igual(Voz.elegirVoz([voces[0]]), null);
  cierto(Voz.puntajeVoz({ name: 'Samantha', lang: 'en-US' }) < 0, 'solo voces en español');
  cierto(Voz.puntajeVoz({ name: 'Grandma', lang: 'es-MX' }) < Voz.puntajeVoz({ name: 'Mónica', lang: 'es-ES' }), 'evita voces de efecto');
});

prueba('Voz: si la misma voz está instalada en varias calidades, usa la mejor', () => {
  const v = (calidad) => ({ name: 'Paulina', lang: 'es-MX', localService: true, voiceURI: 'com.apple.voice.' + calidad + '.es-MX.Paulina' });
  const mejor = (...lista) => Voz.elegirVoz(lista.map(v)).voiceURI.split('.')[3];
  igual(mejor('super-compact', 'compact'), 'compact', 'mismo nombre: el identificador dice cuál es');
  igual(mejor('super-compact', 'compact', 'enhanced'), 'enhanced');
  igual(mejor('enhanced', 'premium', 'compact'), 'premium');
  const n = (name) => ({ name, lang: 'es-MX', localService: true, voiceURI: name }); // en Chrome el identificador es el nombre
  igual(Voz.elegirVoz([n('Paulina'), n('Paulina (mejorada)')]).name, 'Paulina (mejorada)');
  igual(Voz.elegirVoz([n('Paulina (mejorada)'), n('Paulina (prémium)')]).name, 'Paulina (prémium)');
  cierto(Voz.puntajeVoz({ name: 'Abuela', lang: 'es-MX', voiceURI: 'com.apple.eloquence.es-MX.Grandma' }) < 0, 'las de efecto, aunque cambien de nombre');
});

prueba('Voz: los montos y las siglas se leen como se dicen', () => {
  igual(Voz.paraVoz('Pagas S/ 1 050 hasta el 22.'), 'Pagas 1050 soles hasta el 22.');
  igual(Voz.paraVoz('S/ 9\u00a0350\u00a0000 al año'), '9350000 soles al año');
  igual(Voz.paraVoz('Interés: S/ 9,45'), 'Interés: 9 soles con 45 céntimos');
  igual(Voz.paraVoz('Solo S/ 1.'), 'Solo 1 sol.');
  igual(Voz.paraVoz('IGV (18 %) y UIT'), 'i ge ve, 18 por ciento, y u i te');
  igual(Voz.paraVoz('RER o RMT en SUNAT con tu Clave SOL'), 'Rer o erre eme te en Sunat con tu Clave Sol');
  igual(Voz.paraVoz('Fuente: «Declara Fácil 621»'), 'Fuente: Declara Fácil 621');
  cierto(!/[()«»“”·]|\d \d{3}\b/.test(Voz.paraVoz('Vendes S/ 525 000 (al año) · RER «ejemplo»')), 'sin signos que la voz lea mal');
});

prueba('Voz: parte un texto en frases y le da a cada una su entonación', () => {
  const f = Voz.frasear('Tu régimen es el RER. Pagas S/ 1 050 de IGV al 10,5 %. ¿Vendes más? ¡Vas muy bien! Ojo: no pases el límite. Guarda tu constancia.');
  igual(f.map((x) => x[0]), ['cuenta', 'dato', 'sube', 'alegre', 'ojo', 'cierre']);
  igual(f[1][1], 'Pagas S/ 1 050 de IGV al 10,5 %.', 'no corta en los decimales');
  igual(Voz.frasear('R.S. 281-2022, art. 25 de la ley.').length, 1, 'no corta en las abreviaturas');
  igual(Voz.frasear('   '), []);
  igual(Voz.frasear('Sin punto final').map((x) => x[1]), ['Sin punto final']);
});

prueba('Voz: cada tono sube, baja o se suaviza de verdad, sin exagerar', () => {
  const T = Voz.TONOS;
  cierto(T.alegre.tono > T.sube.tono && T.sube.tono > T.cuenta.tono && T.cuenta.tono > T.calma.tono && T.calma.tono > T.ojo.tono, 'del más agudo al más grave');
  cierto(T.ojo.ritmo < T.dato.ritmo && T.dato.ritmo < T.cuenta.ritmo && T.cuenta.ritmo < T.alegre.ritmo, 'las advertencias van despacio; lo alegre, ágil');
  cierto(T.calma.volumen < T.ojo.volumen && T.ojo.volumen < T.cuenta.volumen, 'lo calmado se dice más bajito');
  const semitonos = 12 * Math.log2(T.alegre.tono / T.ojo.tono);
  cierto(semitonos >= 3 && semitonos <= 6, 'diferencia entre alegre y ojo: ' + semitonos.toFixed(1) + ' semitonos');
  const a = Voz.ajustar('alegre', 0, false), n = Voz.ajustar('alegre', 0, true);
  cierto(n.tono > 1 && n.tono < a.tono, 'una voz natural ya entona sola: se le pide menos');
  cierto(Voz.ajustar('cuenta', 0).tono !== Voz.ajustar('cuenta', 1).tono, 'dos frases iguales no suenan calcadas');
});

// Sintetizador y reloj de mentira: comprueban el orden, las pausas y los cortes sin usar parlantes
function escenarioVoz({ voces, falla, mudo } = {}) {
  let ahora = 0, pendientes = [];
  const dichas = [];
  const synth = {
    speaking: false, pending: false, getVoices: () => voces || [{ name: 'Paulina', lang: 'es-MX', localService: true }],
    cancel() { synth.speaking = false; const u = synth.actual; synth.actual = null; if (u && u.onerror) poner(1, () => u.onerror({ error: 'interrupted' })); },
    speak(u) {
      dichas.push({ texto: u.text, tono: u.pitch, ritmo: u.rate, volumen: u.volume, voz: u.voice && u.voice.name, t: ahora });
      synth.actual = u; synth.speaking = true;
      if (mudo) return; // algunos navegadores nunca avisan que terminaron
      const error = falla && falla(u);
      if (error) { poner(5, () => { if (synth.actual === u) { synth.speaking = false; synth.actual = null; u.onerror({ error }); } }); return; }
      poner(20, () => synth.actual === u && u.onstart && u.onstart());
      poner(1000, () => { if (synth.actual === u) { synth.speaking = false; synth.actual = null; u.onend(); } });
    }
  };
  const poner = (ms, f) => { const x = { t: ahora + ms, f }; pendientes.push(x); return x; };
  const correr = (ms) => {
    const fin = ahora + ms;
    for (;;) {
      pendientes.sort((a, b) => a.t - b.t);
      if (!pendientes.length || pendientes[0].t > fin) break;
      const x = pendientes.shift(); ahora = x.t; x.f();
    }
    ahora = fin;
  };
  const narrador = Voz.crearNarrador({ synth, Frase: function (t) { this.text = t; }, esperar: poner, dejar: (x) => { pendientes = pendientes.filter((y) => y !== x); }, ahora: () => ahora });
  return { narrador, dichas, correr, synth };
}

prueba('Voz: cuenta las frases en orden, con su pausa, y avisa cuál va diciendo', () => {
  const e = escenarioVoz();
  const vistas = []; let fin = 0;
  e.narrador.contar([['alegre', '¡Hola!'], ['ojo', 'Pero ojo… hay un límite.'], ['cierre', 'Eso es todo.']], { alFrase: (i) => vistas.push(i), alTerminar: () => fin++ });
  e.correr(20000);
  igual(e.dichas.map((d) => d.texto), ['¡Hola!', 'Pero ojo…', 'hay un límite.', 'Eso es todo.'], 'los puntos suspensivos son una pausa de verdad');
  igual(vistas, [0, 1, 2], 'el texto en pantalla sigue a la voz');
  igual(fin, 1);
  cierto(e.dichas[0].tono > e.dichas[1].tono && e.dichas[1].ritmo < e.dichas[0].ritmo, 'baja y se frena en la advertencia');
  cierto(e.dichas[2].t - e.dichas[1].t > 1200, 'deja suspenso después de «Pero ojo…»');
});

prueba('Voz: al detenerla no dice nada más, y una historia nueva corta la anterior', () => {
  const e = escenarioVoz(); let fin = 0;
  const parar = e.narrador.contar([['cuenta', 'Primera.'], ['cuenta', 'Segunda.']], { alTerminar: () => fin++ });
  e.correr(500); parar(); e.correr(20000);
  igual([e.dichas.length, fin], [1, 0]);
  let cortes = 0;
  e.narrador.contar([['cuenta', 'Vieja.'], ['cuenta', 'Vieja dos.']], { alCortar: () => cortes++ });
  e.correr(300);
  e.narrador.contar([['cuenta', 'Nueva.']], { alTerminar: () => fin++ });
  e.correr(20000);
  igual(e.dichas.map((d) => d.texto).slice(1), ['Vieja.', 'Nueva.']);
  igual([fin, cortes], [1, 1], 'la cortada se entera, para que su botón deje de decir «Detener»');
});

prueba('Voz: no se queda pegada si el navegador no avisa, y sin internet pasa a la voz del dispositivo', () => {
  const m = escenarioVoz({ mudo: true }); let fin = 0;
  m.narrador.contar([['cuenta', 'Uno.'], ['cuenta', 'Dos.']], { alTerminar: () => fin++ });
  m.correr(60000);
  igual([m.dichas.length, fin], [2, 1]);
  const voces = [{ name: 'Google español', lang: 'es-ES', localService: false }, { name: 'Paulina', lang: 'es-MX', localService: true }];
  const s = escenarioVoz({ voces, falla: (u) => (u.voice.localService ? null : 'network') });
  s.narrador.contar([['cuenta', 'Uno.'], ['cuenta', 'Dos.']], { alTerminar: () => fin++ });
  s.correr(60000);
  igual(s.dichas.map((d) => d.texto + ' ' + d.voz), ['Uno. Google español', 'Uno. Paulina', 'Dos. Paulina']);
  igual(fin, 2);
  const b = escenarioVoz({ falla: () => 'not-allowed' }); let bloqueada = 0;
  b.narrador.contar([['cuenta', 'Uno.'], ['cuenta', 'Dos.']], { alTerminar: () => fin++, alFallar: () => bloqueada++ });
  b.correr(60000);
  igual([b.dichas.length, bloqueada, fin], [1, 1, 2], 'si el navegador no deja hablar todavía, avisa una vez y no insiste');
});

prueba('Voz: tus datos solo los lee una voz del dispositivo (no viajan a ningún servicio de voz)', () => {
  const ui = leerTexto('components/ui.jsx');
  const boton = ui.slice(ui.indexOf('export function Escuchar'), ui.indexOf('// Hoja modal'));
  cierto(/local: true/.test(boton), 'el botón Escuchar pide voz local');
  UI.filter((x) => x.f !== 'lib/voz.js').forEach(({ f, t: x }) => cierto(!/new SpeechSynthesisUtterance/.test(x), 'solo lib/voz.js crea la voz: ' + f));
});

prueba('Videos: los montos de ejemplo salen del mismo motor (RER S/ 1 230, Nuevo RUS S/ 50)', () => {
  const L = motor.liquidar('RER', { ventas: 11800, comprasConFactura: 4720 });
  igual(Math.round(L.igvVentas), 1800); igual(Math.round(L.igvCompras), 720); igual(Math.round(L.renta), 150); igual(Math.round(L.total), 1230);
  cierto(/ventas: 11800, comprasConFactura: 4720/.test(leerTexto('lib/guiones.js')), 'ejemplo de la animación');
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
  cierto(/sunat\.gob\.pe/.test(d.url) && /100\s%/.test(d.texto) && /S\/\s2 750/.test(d.texto), 'multa y rebaja con fuente de SUNAT');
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

prueba('Textos: no nombran un color que cambia en modo oscuro', () => {
  fs.readdirSync(path.join(RAIZ, 'components')).filter((f) => /^[^.].*\.jsx$/.test(f)).forEach((f) => {
    const hallado = leerTexto('components/' + f).replace(/\/\*[\s\S]*?\*\/|\/\/ .*/g, '').match(/.{0,40}\b(negr[oa]s?|blanc[oa]s?|gris(es)?|azul(es)?)\b.{0,20}/i);
    cierto(!hallado, f + ': ' + (hallado || [''])[0].trim());
  });
});

prueba('Cifras de las diapositivas y del artículo: si una cambia aquí, también hay que cambiarla allá', () => {
  const [ajuste, control] = ['ajuste', 'control'].map((id) => enVivo.medir(casos.nuevas.find((g) => g.id === id)));
  igual([ajuste.bien, ajuste.mal, ajuste.nose], [29, 0, 1], '30 preguntas de ajuste');
  igual([control.bien, control.mal, control.nose], [28, 0, 2], '30 preguntas de control');
  igual(casos.fueraDeTema.length + ajuste.rechaza + control.rechaza, 29, 'preguntas fuera de tema');
  igual(enVivo.barrido().promedio.toFixed(1), '3.7', 'datos que pregunta en promedio');
  const r = Y.riesgoDifuso(7000, motor.limiteMensual('NRUS').mensual, 5);
  igual([r.puntaje, r.nivel, r.meses, r.usoPct, r.grados.medio, r.grados.alto], [70, 'alto', 3, 87.5, 0.375, 0.625], 'el ejemplo de lógica difusa');
});

prueba('Preguntar: sugiere preguntas parecidas cuando hay otra respuesta cercana', () => {
  const r = asistente.responder('¿Qué comprobantes doy?');
  cierto(r.encontrado && r.parecidas.some((p) => p.id === 'rer-comprobantes' && p.titulo), JSON.stringify(r.parecidas));
  frag.fragmentos.forEach((f) => cierto(f.titulo && /^¿.+\?$/.test(f.titulo), 'sin título: ' + f.id));
  frag.fragmentos.forEach((f) => igual(asistente.responder(f.titulo).id, f.id, 'la sugerencia abre su documento'));
  igual(asistente.responder('nuevo rus o rer').id, 'nrus-o-rer');
});

console.log('\nComprobantes, renta anual, avisos y cuenta');

const Lector = require('../lib/comprobantes.js');
const AV = require('../lib/avisos.js')(Y, cronograma);
const { deflateRawSync } = require('zlib');

// Un comprobante con las etiquetas de SUNAT; las líneas también llevan ID, fecha y montos, y no deben confundirse
const xmlDe = ({ raiz = 'Invoice', num = 'F001-12', fecha = '2026-11-05', tipo = '01', moneda = 'PEN', total = '118.00', igv = '18.00' } = {}) =>
  '<?xml version="1.0" encoding="ISO-8859-1"?><!-- prueba --><' + raiz + ' xmlns="urn:x" xmlns:cac="a" xmlns:cbc="b"><ext:UBLExtensions><ext:UBLExtension><ds:Signature Id="S"/></ext:UBLExtension></ext:UBLExtensions>'
  + '<cbc:UBLVersionID>2.1</cbc:UBLVersionID><cbc:ID>' + num + '</cbc:ID><cbc:IssueDate>' + fecha + '</cbc:IssueDate>' + (raiz === 'Invoice' ? '<cbc:InvoiceTypeCode listID="0101">' + tipo + '</cbc:InvoiceTypeCode>' : '')
  + '<cbc:DocumentCurrencyCode>' + moneda + '</cbc:DocumentCurrencyCode><cac:Signature><cbc:ID>OTRO</cbc:ID></cac:Signature>'
  + '<cac:TaxTotal><cbc:TaxAmount currencyID="PEN">' + igv + '</cbc:TaxAmount><cac:TaxSubtotal><cbc:TaxAmount currencyID="PEN">' + igv + '</cbc:TaxAmount><cac:TaxCategory><cac:TaxScheme><cbc:ID>1000</cbc:ID></cac:TaxScheme></cac:TaxCategory></cac:TaxSubtotal></cac:TaxTotal>'
  + '<cac:LegalMonetaryTotal><cbc:PayableAmount currencyID="PEN">' + total + '</cbc:PayableAmount></cac:LegalMonetaryTotal>'
  + '<cac:InvoiceLine><cbc:ID>1</cbc:ID><cbc:Description><![CDATA[Arroz > 5 kg]]></cbc:Description><cac:TaxTotal><cbc:TaxAmount>18.00</cbc:TaxAmount></cac:TaxTotal></cac:InvoiceLine></' + raiz + '>';
const opciones = (x) => ({ tipo: 'venta', nrus: false, tasa: () => 18, igv: 18, hoy: '2026-12-16', cuentas: {}, totales: {}, ...x });
const leidos = (...l) => l.map((o, i) => ({ nombre: i + '.xml', doc: Lector.leerXML(xmlDe(o)) }));

prueba('Comprobantes: lee serie y número, fecha, total e IGV, y nada más', () => {
  igual(Lector.leerXML(xmlDe()), { tipo: 'factura', numero: 'F001-12', fecha: '2026-11-05', moneda: 'PEN', total: 118, igv: 18, resta: false });
  igual(Lector.leerXML(xmlDe({ tipo: '03', num: 'B001-7' })).tipo, 'boleta');
  const nc = Lector.leerXML(xmlDe({ raiz: 'CreditNote', num: 'BC01-3' }));
  igual([nc.tipo, nc.resta], ['boleta', true]);
  igual(Lector.leerXML('<ar:ApplicationResponse xmlns:ar="x"></ar:ApplicationResponse>'), { aparte: true }, 'la constancia de SUNAT');
});

prueba('Comprobantes: rechaza lo que no es un comprobante, sin caerse', () => {
  ['', 'hola', '<a><b></a>', '<Invoice></Invoice>', '<!DOCTYPE x [<!ENTITY a "b">]>' + xmlDe(), xmlDe({ tipo: '08' }), xmlDe({ total: '-5' }), xmlDe({ fecha: '2026-13-40' }), '<'.repeat(5000), null]
    .forEach((x) => igual(Lector.leerXML(x), null, String(x).slice(0, 30)));
});

prueba('Comprobantes: cada uno va a su mes y lo que no calza se dice, no se suma', () => {
  const r = Lector.preparar(leidos({}, {}, { num: 'F001-13', fecha: '2026-10-30' }, { num: 'F001-14', moneda: 'USD' }, { num: 'F001-15', igv: '0.00' }, { num: 'F001-16', fecha: '2026-12-17' }, { num: 'F001-17', fecha: '2025-10-01' })
    .concat({ nombre: 'foto.xml', doc: null }, { nombre: 'R-1.xml', doc: { aparte: true } }), opciones({ totales: { '2026-10': { ventas: 5 } } }));
  igual(r.meses, ['2026-10', '2026-11']);
  igual([r.nuevas.length, r.repetidos, r.omitidos.length], [2, 1, 5]);
  igual(r.reemplaza, ['2026-10'], 'avisa que reemplaza el total escrito');
  ['soles', 'IGV', 'todavía no llega', 'más de un año', 'no es una factura'].forEach((x) => cierto(r.omitidos.some((o) => o.motivo.includes(x)), x));
  igual(Lector.preparar(leidos({ igv: '0.00' }), opciones({ nrus: true })).nuevas.length, 1, 'en el Nuevo RUS no hay IGV aparte');
  const otra = Lector.preparar(leidos({}), opciones({ cuentas: { '2026-11': [r.nuevas[0].entrada] } }));
  igual([otra.nuevas.length, otra.repetidos], [0, 1], 'leer dos veces no duplica');
});

prueba('Comprobantes: una nota de crédito resta, también después de guardar y abrir la copia', () => {
  const Copia = require('../lib/copia.js');
  const r = Lector.preparar(leidos({}, { raiz: 'CreditNote', num: 'FC01-1', total: '59.00', igv: '9.00' }), opciones());
  const cuentas = { '2026-11': r.nuevas.map((x) => x.entrada) };
  igual(motor.totalesCuentas(cuentas['2026-11']).ventas, 59);
  const d = Copia.limpiar({ hechos: { tipo_persona: 'natural', ventas_mes: 100 }, cuentas });
  igual(motor.totalesCuentas(d.cuentas['2026-11']).ventas, 59);
  igual(motor.totalesCuentas([{ tipo: 'venta', monto: 10, resta: true }]).ventas, 0, 'nunca baja de cero');
});

prueba('Renta anual: RMT 10 % hasta 15 UIT y 29,5 % el resto; RG 29,5 % de todo', () => {
  // 300 000 - 180 000 = 120 000 → 82 500 × 10 % + 37 500 × 29,5 % = 19 312,50
  const a = motor.anual('RMT', 2026, { ingresos: 300000, gastos: 180000, adelantos: 3000 });
  igual([a.ganancia, a.impuesto, a.porPagar, a.aFavor], [120000, 19313, 16313, 0]);
  igual(motor.anual('RG', 2026, { ingresos: 300000, gastos: 180000, adelantos: 40000 }).aFavor, 4600);
  const p = motor.anual('RMT', 2026, { ingresos: 100, gastos: 500, adelantos: 20 });
  igual([p.ganancia, p.impuesto, p.aFavor], [-400, 0, 20], 'con pérdida no hay impuesto');
  cierto(motor.anual('RMT', 2026, { ingresos: 9350001, gastos: 0, adelantos: 0 }).general, 'más de 1 700 UIT: Régimen General');
  igual([motor.anual('RER', 2026, { ingresos: 1, gastos: 0, adelantos: 0 }), motor.anual('RMT', 2027, { ingresos: 1, gastos: 0, adelantos: 0 }), motor.anual('RMT', 2026, { ingresos: 1, gastos: null, adelantos: 0 })], [null, null, null]);
});

prueba('Renta anual: parte de lo anotado; los adelantos son solo de meses marcados como pagados', () => {
  const n = { reg: 'RMT', cuentas: {}, saldos: {}, totales: { '2025-12': { ventas: 11800, compras: 0 }, '2026-01': { ventas: 11800, compras: 5900 }, '2026-02': { ventas: 23600, compras: 0 } } };
  const b = motor.baseAnual(n, 2026, { '2026-01': { declarado: true } });
  igual([b.meses, Math.round(b.ingresos), b.compras, b.adelantos], [2, 30000, 5000, 100]);
});

prueba('Avisos: 3 días antes y 1 día antes; nunca fuera de ese rango', () => {
  // Dígito 0: noviembre vence el 17 de diciembre de 2026
  const en = (h) => { const t = AV.toca(0, h); return t && t.tipo; };
  igual(['2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18'].map(en), [null, 'pronto', 'pronto', 'ultimo', 'ultimo', null]);
  igual(AV.hoyEnPeru(Date.parse('2026-12-17T02:00:00Z')), '2026-12-16', 'la fecha es la de Perú');
});

prueba('Avisos: el correo dice qué mes, hasta cuándo y cómo dejarlos; el texto ajeno no entra como código', () => {
  const t = { ...AV.toca(0, '2026-12-14'), digito: 0, hoy: '2026-12-14' };
  const m = AV.vence(t, false, 'https://x.pe', 'https://x.pe/avisos#baja=1');
  ['noviembre', '17 de diciembre', 'SIRE', 'Clave SOL', '#baja=1'].forEach((x) => cierto(m.texto.includes(x) && m.html.includes(x), x));
  cierto(!/SIRE/.test(AV.vence(t, true, '', '').texto), 'el Nuevo RUS no lleva SIRE');
  cierto(AV.cartera([{ alias: '<img src=x>', ...t }], '').html.includes('&lt;img'), 'el nombre del negocio va escapado');
});

prueba('Avisos y cuenta: solo entra lo que está en la lista', () => {
  igual(AV.pedido({ correo: ' Rosa@Correo.PE ', digito: 3, nrus: true, ruc: '1' }), { correo: 'rosa@correo.pe', digito: 3, nrus: true });
  ['a@b', 'a@b.pe,c@d.pe', 'a@b.pe\nBcc: c@d.pe', 'a b@c.pe', '"x"@c.pe', null].forEach((c) => igual(AV.pedido({ correo: c, digito: 1, nrus: false }), null, String(c)));
  igual(AV.negocios([{ alias: 'Rosa 20123456789', digito: '12', ventas: '<b>', tipo: 'x', dni: '1' }]), [{ alias: 'Rosa', digito: '', tipo: 'natural', ventas: '', compras: '', factura: '' }]);
  igual(AV.negocios(Array(60).fill({})).length, 40);
  igual([AV.logo('data:image/svg+xml;base64,AAAA'), AV.logo('https://x.pe/a.png')], [null, null]);
  cierto(AV.logo('data:image/png;base64,AAAA'), 'PNG');
});

prueba('Avisos y cuenta: nada se activa al abrir un enlace, y de códigos y sesiones solo se guarda la huella', () => {
  const pagina = leerTexto('components/ConfirmarAviso.jsx');
  cierto(/onClick=\{hacer\}/.test(pagina) && (pagina.match(/pedir\(/g) || []).length === 1, 'solo con el botón');
  const sql = (leerTexto('db/migraciones/002_avisos_y_cuentas.sql') + leerTexto('db/migraciones/003_negocio_en_cuenta.sql') + leerTexto('db/migraciones/004_clave_de_cuenta.sql')).replace(/--.*/g, '');
  cierto(!/\b(ip|dni|ruc|clave_sol|contrasena|password)\b/i.test(sql), 'sin columnas de más');
  const s = leerTexto('lib/servidor.js');
  cierto(/httpOnly: true/.test(s) && /sameSite: 'strict'/.test(s) && /import 'server-only'/.test(s), 'sesión protegida');
  cierto(!/x-forwarded-for|user-agent/i.test(s + leerTexto('app/api/avisos/route.js') + leerTexto('app/api/cuenta/route.js')), 'no lee la IP ni el navegador');
  igual(leer('vercel.json').crons, [{ path: '/api/cron/avisos', schedule: '0 13 * * *' }]);
});

prueba('Cuenta: al guardar en internet se quitan los DNI y RUC de las notas, y el número de un comprobante se queda', () => {
  const x = { hechos: { tipo_persona: 'natural', ventas_mes: 100 }, preguntas: ['hola'], cuentas: { '2026-11': ['Rosa 20123456789', '12345678 fiado', 'F001-12345678', 'venta 500'].map((nota, i) => ({ id: i + 1, tipo: 'venta', comprobante: 'boleta', monto: 5, nota })) } };
  const d = Copia.paraCuenta(x);
  igual(d.cuentas['2026-11'].map((e) => e.nota), ['Rosa', 'fiado', 'F001-12345678', 'venta 500']);
  cierto(!('preguntas' in d) && Copia.paraCuenta({}) === null, 'solo la lista cerrada');
});

prueba('Cuenta: la huella cambia con un dato y no con el orden en que la base devuelve los campos', () => {
  const x = { hechos: { tipo_persona: 'natural', ventas_mes: 100 }, digito: 3, totales: { '2026-10': { ventas: 5, compras: null }, '2026-11': { ventas: 9, compras: 1 } } };
  const alReves = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.fromEntries(Object.keys(o).reverse().map((k) => [k, alReves(o[k])])) : o);
  igual(Copia.huella(alReves(Copia.limpiar(x))), Copia.huella(x));
  cierto(Copia.huella({ ...x, digito: 4 }) !== Copia.huella(x) && Number.isSafeInteger(Copia.huella(x)) && Copia.huella(null) === 0, 'cambia, es un número exacto y sin negocio es 0');
});

prueba('Tema: lo que se pinta primero decide igual que la app, y al imprimir siempre es claro', () => {
  const t = leerTexto('lib/tema.js'), css = leerTexto('app/globals.css');
  const script = new Function('clave', 'return ' + t.match(/ANTES_DE_PINTAR = (`[^`]*`)/)[1].replace('${CLAVE_TEMA}', 'yanapa-tema'))();
  const pintar = (guardado, oscuro) => { const d = { documentElement: { dataset: {} } }; new Function('document', 'localStorage', 'matchMedia', script)(d, { getItem: () => guardado }, () => ({ matches: oscuro })); return d.documentElement.dataset.tema; };
  igual([pintar('claro', true), pintar('oscuro', false), pintar(null, true), pintar(null, false), pintar('<x>', false)], ['claro', 'oscuro', 'oscuro', 'claro', 'claro']);
  cierto(/@media screen \{\s+:root\[data-tema="oscuro"\]/.test(css), 'oscuro solo en pantalla');
});

const Contable = require('../lib/contable.js');
const NEG = (x) => ({ reg: 'RER', cuentas: {}, totales: {}, saldos: {}, reducido: false, ...x });

prueba('Contabilidad: el mes suma ventas, compras y gastos por tipo, y resta lo de SUNAT', () => {
  const n = NEG({ cuentas: { '2026-11': [
    { id: 1, tipo: 'venta', comprobante: 'boleta', monto: 11800 }, { id: 2, tipo: 'compra', comprobante: 'factura', monto: 5900, gasto: 'mercaderia' },
    { id: 3, tipo: 'compra', comprobante: 'ninguno', monto: 300, gasto: 'transporte' }, { id: 4, tipo: 'compra', comprobante: 'boleta', monto: 100 }] } });
  const m = Contable.mes(motor, n, '2026-11');
  igual([m.ventas, m.compras, m.sunat, m.queda, m.sinFactura], [11800, 6300, 1050, 4450, 400]);
  igual(m.gastos.map((g) => [g.nombre, g.monto]), [['Mercadería', 5900], ['Transporte', 300], ['Sin clasificar', 100]]);
  igual(m.sunat, motor.mesCompleto(n, '2026-11').borrador.total, 'el mismo monto que la declaración');
  igual(Contable.mes(motor, n, '2026-10'), null, 'un mes sin anotar no es un cero');
  igual(Contable.serie(motor, n, '2027-01', 4).map((s) => s.clave), ['2026-10', '2026-11', '2026-12', '2027-01'], 'cruza el año');
});

prueba('Contabilidad: deudas de todos los meses; al cobrar, la venta sigue contando para SUNAT', () => {
  const l = [{ id: 1, tipo: 'venta', comprobante: 'boleta', monto: 100, debe: true }, { id: 2, tipo: 'compra', comprobante: 'factura', monto: 40.5, debe: true }];
  igual(Contable.deudas({ '2026-10': l, '2026-11': [l[0]] }), { porCobrar: 200, porPagar: 40.5, nCobrar: 2, nPagar: 1 });
  igual(motor.totalesCuentas(l).ventas, 100);
});

prueba('Contabilidad: cómo va la declaración de cada mes', () => {
  const n = NEG({ totales: { '2026-11': { ventas: 11800, compras: 5900 }, '2026-12': { ventas: 10, compras: 0 } } });
  const e = (k, d) => Contable.estado(motor, n, k, { hoy: '2026-12-16', ...d }).tipo;
  igual([e('2026-11'), e('2026-12'), e('2026-10'), e('2026-11', { atrasos: [{ clave: '2026-11' }] }), e('2026-11', { estados: { '2026-11': { declarado: true } }, atrasos: [{ clave: '2026-11' }] })], ['lista', 'curso', 'falta', 'vencida', 'pagada']);
});

prueba('Contabilidad: revisa como un contador, sin opinar cuando no hay datos', () => {
  const ids = (n, d) => Contable.revisar(motor, n, { hoy: '2026-12-03', digito: 5, ...d }).map((a) => a.id);
  igual(ids(NEG()), []);
  igual(ids(NEG(), { digito: null }), ['digito']);
  const n = NEG({ cuentas: { '2026-11': [{ tipo: 'venta', comprobante: 'boleta', monto: 100, debe: true }, { tipo: 'compra', comprobante: 'ninguno', monto: 1180 }] } });
  igual(ids(n), ['factura', 'perdida', 'cobrar'], 'lo urgente primero');
  cierto(/S\/\s180 bajarían/.test(Contable.revisar(motor, n, { hoy: '2026-12-03', digito: 5 })[0].texto), 'el IGV de 1 180 es 180');
  cierto(ids({ ...NEG({ totales: { '2026-11': { ventas: 8100, compras: 0 } } }), reg: 'NRUS' }).includes('excedido'));
});

prueba('Contabilidad: los datos nuevos de una anotación se guardan solo si son de la lista', () => {
  const x = { hechos: { tipo_persona: 'natural' }, cuentas: { '2026-11': [{ tipo: 'compra', monto: 5, gasto: 'local', debe: true }, { tipo: 'compra', monto: 5, gasto: '<b>', debe: 'si' }, { tipo: 'venta', monto: 5, gasto: 'local' }] } };
  igual(Copia.limpiar(x).cuentas['2026-11'].map((e) => [e.gasto, e.debe]), [['local', true], [undefined, undefined], [undefined, undefined]]);
});

const Aprende = require('../lib/aprende.js');

prueba('Aprende: con un solo ejemplo del negocio reconoce una palabra nueva, y si no conoce ninguna no adivina', () => {
  igual(Aprende.clasificar({}, 'Feria de Ilave'), null);
  const c = { '2026-11': [{ tipo: 'compra', monto: 20, nota: 'Ilave, feria', gasto: 'transporte' }] }, r = Aprende.clasificar(c, 'Feria de Ilave');
  igual([r.gasto, r.seguro, r.propia], ['transporte', true, true]);
  const b = Aprende.clasificar({}, 'alquiler del puesto');
  igual([b.gasto, b.seguro, b.propia], ['local', true, false]);
  cierto(Math.abs(r.lista.reduce((a, x) => a + x.p, 0) - 1) < 1e-9, 'las probabilidades suman 1');
  const corregido = Aprende.clasificar({ '2026-11': [1, 2].map(() => ({ tipo: 'compra', monto: 5, nota: 'limpieza', gasto: 'personal' })) }, 'limpieza');
  igual(corregido.gasto, 'personal', 'lo que la persona corrige le gana a lo que traía');
  igual(Aprende.clasificar({ '2026-11': [{ tipo: 'venta', monto: 5, nota: 'feria', gasto: 'local' }] }, 'feria'), null, 'las ventas no enseñan gastos');
});

prueba('Aprende: entiende una frase de todos los días y no inventa lo que falta', () => {
  const f = (t) => Aprende.frase(t, '2026-12-16');
  igual(f('compré lana por 350 con factura'), { monto: 350, comprobante: 'factura', tipo: 'compra', nota: 'Lana' });
  igual(f('Vendí 12 mantas al Hotel Qala por S/ 2 300 con factura, me debe'), { monto: 2300, comprobante: 'factura', debe: true, tipo: 'venta', nota: '12 mantas al Hotel Qala' });
  igual(f('flete a Juliaca 180 ayer sin comprobante'), { fecha: '2026-12-15', monto: 180, comprobante: 'ninguno', nota: 'Flete a Juliaca', tipo: 'compra' });
  igual([f('vendí 1,200.50 el 5 de diciembre').monto, f('vendí 99 el 28 de diciembre').fecha, f('gasté 40 el lunes').fecha], [1200.5, '2025-12-28', '2026-12-14']);
  igual([f('hola').monto, f('').monto, f('vendí').monto], [undefined, undefined, undefined]);
});

prueba('Aprende: avisa un monto que se sale de lo de siempre, no uno normal ni sin datos', () => {
  const c = { '2026-11': [80, 100, 120, 90, 150, 110, 100].map((monto, id) => ({ id, tipo: 'venta', monto })) };
  igual([Aprende.raro(c, 'venta', 10000), Aprende.raro(c, 'venta', 300), Aprende.raro(c, 'compra', 10000)], [{ usual: 100 }, null, null]);
  const pocas = { '2026-11': c['2026-11'].slice(0, 3) };
  igual([Aprende.raro(pocas, 'venta', 900000), Aprende.raro(pocas, 'venta', 1500)], [{ usual: 100 }, null], 'con pocas, solo lo evidente');
});

prueba('Aprende: el pronóstico necesita tres meses y elige la memoria con menos error', () => {
  igual([Aprende.pronostico([100, 200]), Aprende.pronostico([100, 0, 100])], [null, null]);
  igual([Aprende.pronostico([500, 500, 500]).valor, Aprende.pronostico([500, 500, 500]).error], [500, 0]);
  igual(Aprende.pronostico([1000, 2000, 4000, 8000]).alfa, 1, 'si crece, manda el último mes');
  cierto(Aprende.pronostico([1000, 1500, 1000, 1500, 1000, 1500]).alfa < 0.7, 'si sube y baja, promedia');
});

prueba('Declaración: cada monto dice su casilla del Formulario 621, también con la tasa de restaurantes', () => {
  const c = (t) => motor.borrador('RER', { ventas: 11800, comprasConFactura: 5900, saldoAnterior: 10, tasaIgv: t }).filas.map((f) => f.casilla);
  igual(c(18), ['100 y 301', '101', '107', '108', '145', '184', '312']);
  igual(c(10.5).slice(0, 2), ['154 y 301', '155']);
  cierto(/sunat\.gob\.pe/.test(reglas.fuentes.f621_casillas.url), 'con su fuente');
});

prueba('Aviso por correo: lleva el monto ya calculado, y no sale si el mes está pagado', () => {
  const g = { hechos: { tipo_persona: 'natural', ventas_mes: 7000, pide_factura: 'si', compras_mes: null, activos_fijos: null, trabajadores: null }, regPago: 'RER', cuentas: {}, saldos: {}, estados: {}, totales: { '2026-11': { ventas: 11800, compras: 5900 } } };
  igual(Contable.paraAviso(motor, g, '2026-11'), { total: 1050 });
  igual(Contable.paraAviso(motor, { ...g, estados: { '2026-11': { declarado: true } } }, '2026-11'), { pagado: true });
  igual([Contable.paraAviso(motor, g, '2026-10'), Contable.paraAviso(motor, null, '2026-11')], [{ falta: true }, null]);
  const t = { ...AV.toca(0, '2026-12-14'), digito: 0, hoy: '2026-12-14' }, m = AV.vence(t, false, 'https://x.pe', '', { total: 1050 });
  cierto(/pagas S\/\s1 050/.test(m.texto.replace(/\u00a0/g, ' ')) && !/1.050/.test(m.asunto), 'el monto va dentro, no en el asunto');
});

prueba('Planes: son dos, y lo que aún no existe se dice', () => {
  const p = leerTexto('components/Planes.jsx');
  igual([...p.matchAll(/\{ id: '(\w+)'/g)].map((m) => m[1]), ['ayuda', 'contador']);
  igual(p.match(/luego: \[(.*)\]/)[1].split("', '").length, 3);
  ['con valor en SUNAT', 'Presentar la declaración por ti', 'Avisos por WhatsApp', 'en prueba'].forEach((x) => cierto(p.includes(x), x));
});

/* El proxy no puede tumbar el sitio por una variable sin poner.
 *
 * Reescribía cualquier host desconocido a `tienda/_dominio/<host>`, que no existe: el
 * día que se le ponga un dominio propio a la plataforma en Vercel, sin configurar
 * DOMINIOS_PRINCIPALES, la portada entera daba 404. */
prueba('Un host desconocido entra a la plataforma, no a una página que no existe', () => {
  // Sin comentarios: la explicación de este arreglo NOMBRA la ruta, y mirarla entera
  // hacía fallar la prueba por el texto que la documenta.
  const t = leerTexto('proxy.ts').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const destino = /_dominio/.test(t);
  const existe = require('fs').existsSync(require('path').join(RAIZ, 'app/tienda/_dominio'));
  cierto(!destino || existe, 'el proxy reescribe a tienda/_dominio, que no está construida');
});

/* Un icono que el menú no conoce tumba la pantalla entera.
 *
 * Al unificar los dos menús se quedó fuera `Wallet`, que usa Finanzas: el componente
 * salía `undefined` y React revienta al pintarlo. Compila igual, porque la tabla se
 * indexa por nombre. Esto lo caza antes. */
prueba('Todo icono que pide un menú existe en la tabla del menú', () => {
  const tabla = leerTexto('components/MenuPanel.tsx');
  const dentro = (tabla.match(/^const ICONOS = \{([\s\S]*?)\} as const;/m) || ['', ''])[1];
  const tiene = new Set((dentro.match(/[A-Z][A-Za-z0-9]+/g) || []));
  const pedidos = new Set();
  for (const f of ['lib/navegacion.ts', 'app/admin/layout.tsx']) {
    for (const m of leerTexto(f).matchAll(/icono: '([A-Za-z0-9]+)'/g)) pedidos.add(m[1]);
  }
  cierto(pedidos.size > 0, 'se encontraron iconos que comprobar');
  const faltan = [...pedidos].filter((x) => !tiene.has(x));
  igual(faltan, [], 'iconos que un menú pide y MenuPanel no tiene');
});

/* El dinero se escribe de una sola manera en todo el sistema nuevo.
 *
 * Había cinco: el `money()` compartido, dos variantes de `'S/ ' + n.toFixed(2)`, un
 * `toLocaleString` a mano y el `miles()` del motor viejo, que parte el número por el
 * punto y pega un decimal suelto —S/ 9.50 salía «S/ 9,5»—. La misma cantidad se veía
 * distinta según la pantalla, y en la tienda pública se veía mal.
 *
 * `money()` además cuida dos cosas que a mano se pierden: el espacio tras «S/» es duro,
 * para que el símbolo no quede solo al final de una línea, y el menos es U+2212, porque
 * con guion el navegador puede cortar detrás y dejar una pérdida con cara de ganancia. */
prueba('Ninguna pantalla nueva se inventa su propio formato de dinero', () => {
  const malas = [];
  const mirar = (dir) => {
    for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      if (e.name.startsWith('._') || e.name === 'generado') continue;
      const ruta = dir + '/' + e.name;
      if (e.isDirectory()) { mirar(ruta); continue; }
      if (!/\.(tsx?|jsx?)$/.test(e.name)) continue;
      if (ruta === 'lib/formato.ts') continue; // es el que define el formato
      const t = leerTexto(ruta).replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, '');
      // Un «S/» pegado a mano a un número, en vez de pedírselo a money()
      if (/['"`]S\/[^'"`]*['"`]\s*\+|toFixed\(2\)/.test(t)) malas.push(ruta);
    }
  };
  for (const d of ['app/app', 'app/admin', 'app/tienda']) mirar(d);
  igual(malas, [], 'pantallas que arman el dinero a mano en vez de usar money()');
});

/* Los colores de YANAPA no vuelven.
 *
 * El verde azulado seguía en las ilustraciones y, peor, en la barra del navegador, que
 * en un celular ocupa toda la franja de arriba: marca ajena a pantalla completa. No lo
 * veía ningún grep del nombre, porque un color no se llama. */
prueba('No queda ningún color de la marca vieja', () => {
    /* Los verdes (#1f6b3a y compañía) NO están aquí: esos son el token «ok», que
   * significa «bien» y no es marca de nadie. Estos son los turquesa de YANAPA. */
  const VIEJOS = ['#0b625c', '#06302c', '#0b2e33', '#5fd6c6', '#d8ece8', '#d6f5f2', '#0a1516', '#0d9488', '#2bd4c5', '#8af3e8'];
  const malas = [];
  const mirar = (dir) => {
    for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
      if (e.name.startsWith('._') || e.name === 'generado' || e.name === 'node_modules') continue;
      const ruta = dir + '/' + e.name;
      if (e.isDirectory()) { mirar(ruta); continue; }
      if (!/\.(tsx?|jsx?|css)$/.test(e.name)) continue;
      const t = leerTexto(ruta).toLowerCase();
      for (const c of VIEJOS) if (t.includes(c)) malas.push(ruta + ' → ' + c);
    }
  };
  for (const d of ['app', 'components', 'lib', 'tools']) mirar(d);
  igual(malas, [], 'sitios con un color de la marca vieja');
});

console.log('\nEl sistema · vender, productos, libros y contador');

const Ingresos = require('../lib/ingresos.js'), IA = require('../lib/ia.js'), Ventas = require('../lib/ventas.js'), Libros = require('../lib/libros.js'), Contador = require('../lib/contador.js');
const EMPRESA = { nombre: 'Tejidos Rosa', ruc: '10000000006' };
const CHOMPA = { id: 1, nombre: 'Chompa de alpaca', precio: 118, costo: 60, stock: 10, minimo: 2 };
const NUEVO = { cuentas: {}, docs: {}, productos: [CHOMPA, { id: 2, nombre: 'Bordado', precio: 50, stock: null }] };
const VENTA = (x) => ({ tipo: 'boleta', items: [{ producto: 1, nombre: 'Chompa de alpaca', cant: 2, precio: 118 }], cliente: { nombre: '', doc: '' }, ...x });

prueba('RUC: el último número se comprueba con los otros diez', () => {
  igual(['10000000006', '20000000001', '20131312955', '20131312956', '10000000007', '2013131295', 'x', null].map(Ventas.rucValido), [true, true, true, false, false, false, false, false]);
});
prueba('Venta: separa el IGV del total, y en el Nuevo RUS no hay IGV que separar', () => {
  igual(Ventas.cuenta([{ cant: 2, precio: 118 }], 18), { total: 236, base: 200, igv: 36 });
  igual(Ventas.cuenta([{ cant: 3, precio: 0.1 }], 18), { total: 0.3, base: 0.25, igv: 0.05 });
  igual(Ventas.cuenta([{ cant: 2, precio: 118 }], null), { total: 236, base: 236, igv: 0 });
});
prueba('Venta: dice qué falta antes de hacer el comprobante', () => {
  const v = (x, n) => (Ventas.revisar(VENTA(x), EMPRESA, n) || {}).campo || null;
  igual([v({}), v({ items: [] }), v({ tipo: 'factura' }), v({ tipo: 'factura', cliente: { doc: '20000000001', nombre: '' } }), v({ tipo: 'factura', cliente: { doc: '20000000001', nombre: 'Hotel' } }), v({ tipo: 'factura' }, true)], [null, 'items', 'doc', 'nombre', null, 'tipo']);
  const caro = { items: [{ nombre: 'Manta', cant: 1, precio: 700.01 }] };
  igual([v({ items: [{ nombre: 'Manta', cant: 1, precio: 700 }] }), v(caro), v({ ...caro, cliente: { doc: '12345678', nombre: 'Ana' } })], [null, 'doc', null]);
  igual(Ventas.revisar(VENTA(), { nombre: 'X', ruc: '' }, false).campo, 'empresa');
});
prueba('Venta: se numera, se anota y descuenta el producto; al anular vuelve todo y el número no se repite', () => {
  const a = Ventas.emitir(NUEVO, { borrador: VENTA(), fecha: '2026-12-16', tasa: 18, id: 11 }), p = { ...NUEVO, ...a.cambios };
  igual([a.doc.serie, a.doc.numero, a.doc.prueba, a.doc.total, p.productos[0].stock, p.productos[1].stock], ['B001', 1, true, 236, 8, null]);
  igual(p.cuentas['2026-12'], [{ id: 11, tipo: 'venta', comprobante: 'boleta', monto: 236, nota: 'Chompa de alpaca', fecha: '2026-12-16', doc: true }]);
  igual([NUEVO.productos[0].stock, Object.keys(NUEVO.docs).length], [10, 0], 'no toca lo anterior');
  const q = { ...p, ...Ventas.anular(p, 11) };
  igual([q.productos[0].stock, q.cuentas, q.docs['2026-12'][0].anulado, Ventas.anular(q, 11)], [10, {}, true, null]);
  igual([Ventas.siguiente(q.docs, 'boleta').numero, Ventas.siguiente(q.docs, 'factura')], [2, { serie: 'F001', numero: 1 }]);
  igual(Copia.limpiar({ ...PERFIL, ...p, empresa: EMPRESA }).docs['2026-12'][0], a.doc, 'se guarda igual');
});
prueba('Copia: un comprobante o un producto dañado no entra', () => {
  const d = Ventas.emitir(NUEVO, { borrador: VENTA(), fecha: '2026-12-16', tasa: 18, id: 11 }).doc;
  const l = Copia.limpiar({ ...PERFIL, docs: { '2026-12': [d, { ...d, numero: 0 }, { ...d, serie: '<b>' }, { ...d, items: [] }, { ...d, total: 'x' }, null] }, productos: [CHOMPA, { id: 'x', nombre: 'A', precio: 1 }, { id: 3, nombre: '', precio: 1 }, { id: 4, nombre: 'B<script>', precio: 2 }], empresa: { nombre: '<b>Rosa', ruc: '1', rubro: 'banco' } });
  igual([l.docs['2026-12'].length, l.productos.map((q) => q.nombre), l.empresa], [1, ['Chompa de alpaca', 'Bscript'], { nombre: 'bRosa', ruc: '', rubro: '', vende: '', canales: [], ciudad: '', direccion: '' }]);
});
prueba('Productos: calcula para cuántos días alcanza y qué reponer; con un solo día de ventas no adivina', () => {
  const uno = Ventas.emitir(NUEVO, { borrador: VENTA(), fecha: '2026-12-13', tasa: 18, id: 11 }), p = { ...NUEVO, ...uno.cambios };
  igual(Ventas.dura(p.productos[0], p.docs, '2026-12-16'), null);
  const dos = Ventas.emitir(p, { borrador: VENTA(), fecha: '2026-12-15', tasa: 18, id: 12 }), q = { ...p, ...dos.cambios };
  igual(Ventas.dura(q.productos[0], q.docs, '2026-12-16'), 6); // vendió 4 en 4 días y quedan 6
  igual(Ventas.reponer(q.productos, q.docs, '2026-12-16').map((x) => [x.producto.id, x.dias]), [[1, 6]]);
  igual(Ventas.reponer([CHOMPA], {}, '2026-12-16'), []);
});
prueba('Libro diario: cada asiento cuadra, con IGV, sin factura, por cobrar y con nota de crédito', () => {
  const l = [{ tipo: 'venta', comprobante: 'factura', monto: 1180, debe: true }, { tipo: 'compra', comprobante: 'factura', gasto: 'mercaderia', monto: 590.55 }, { tipo: 'compra', comprobante: 'ninguno', gasto: 'local', monto: 450 }, { tipo: 'venta', comprobante: 'boleta', monto: 99.99, resta: true }];
  ['RER', 'NRUS'].forEach((reg) => Libros.diario(l, reg, { venta: 18, compra: 18 }).forEach((a) => { const s = (k) => Math.round(a.lineas.reduce((t, x) => t + x[k], 0) * 100); igual(s('debe'), s('haber'), reg); }));
  igual(Libros.diario([l[0]], 'RER', { venta: 18, compra: 18 })[0].lineas.map((x) => [x.cuenta, x.debe, x.haber]), [[12, 1180, 0], [40, 0, 180], [70, 0, 1000]]);
  cierto(!Libros.diario(l, 'NRUS', { venta: 18, compra: 18 }).some((a) => a.lineas.some((x) => x.cuenta === 40)), 'el Nuevo RUS no separa IGV');
});
prueba('Ganancia: ventas sin IGV menos mercadería, gastos y renta', () => {
  const n = { reg: 'RER', cuentas: { '2026-11': [{ id: 1, tipo: 'venta', comprobante: 'factura', monto: 11800 }, { id: 2, tipo: 'compra', comprobante: 'factura', gasto: 'mercaderia', monto: 5900 }, { id: 3, tipo: 'compra', comprobante: 'ninguno', gasto: 'local', monto: 450 }] }, totales: {}, saldos: {} };
  const r = Libros.delMes(motor, n, '2026-11');
  igual([r.ventas, r.mercaderia, r.gastos, r.renta, r.ganancia], [10000, 5000, 450, 150, 4400]);
  igual(Libros.delMes(motor, n, '2026-10'), null);
});
prueba('Contador: contesta con los números del negocio y deja lo de SUNAT para SUNAT', () => {
  const a = Ventas.emitir(NUEVO, { borrador: VENTA({ debe: true, cliente: { nombre: 'Ana', doc: '' } }), fecha: '2026-12-16', tasa: 18, id: 11 }), p = { ...NUEVO, ...a.cambios };
  p.cuentas = { ...p.cuentas, '2026-11': [{ id: 1, tipo: 'compra', comprobante: 'factura', gasto: 'mercaderia', monto: 500, fecha: '2026-11-03' }] };
  const x = { motor, negocio: { reg: 'RER', cuentas: p.cuentas, totales: {}, saldos: {} }, docs: p.docs, productos: p.productos, hoy: '2026-12-16', soles: Y.soles };
  const q = (t) => { const r = Contador.responder(t, x); return r && r.texto.replace(/\u00a0/g, ' '); };
  igual(q('¿Quién me debe?'), 'Te deben S/ 236. Ana: S/ 236.');
  igual(q('¿Cuántas chompas me quedan?'), 'Te quedan 8 de «Chompa de alpaca».');
  igual(q('cuanto vendi hoy'), 'Hoy vendiste S/ 236.');
  igual(q('¿Cuánto gasté en noviembre?'), 'En noviembre compraste S/ 500. Lo más alto fue mercadería: S/ 500.');
  cierto(/ganaste cerca de S\/ 197/.test(q('¿Cuánto gané este mes?')), q('¿Cuánto gané este mes?'));
  cierto(/Chompa/.test(q('¿Qué vendo más?')) && /Ana/.test(q('¿Quién es mi mejor cliente?')), 'más vendido y mejor cliente');
  ['¿Qué es el SIRE?', '¿Cuánto pago a SUNAT?', '¿Cuándo vence mi declaración?', '¿Qué pasa si declaro tarde?', '¿Qué comprobantes puedo dar?', ''].forEach((t) => igual(q(t), null, t));
  igual([Contador.porCada('Vendí 3 chompas a 160'), Contador.porCada('Compré lana a 350'), Contador.porCada('vendí 2 mantas a S/ 12.50 cada una')], [{ cant: 3, precio: 160 }, null, { cant: 2, precio: 12.5 }]);
});
prueba('Régimen: vale el que la persona dice y, si no lo sabe, el que sale de sus respuestas', () => {
  const h = { tipo_persona: 'natural' };
  igual(['NRUS', 'RER', 'RMT', 'RG'].map((r) => { const x = Contable.regimenDe(motor, { hechos: h, regimen: r }); return [x.regimen, x.nombre, x.comprobantes.nunca.length > 0]; }), [['NRUS', 'Nuevo RUS', true], ['RER_RMT', 'RER', false], ['RMT', 'RMT', false], ['RG', 'Régimen General', false]]);
  igual([Contable.regimenDe(motor, { hechos: h }), Contable.regimenDe(motor, null)], [null, null]);
  igual(Contable.paraAviso(motor, { hechos: h, regimen: 'RER', regPago: 'RER', totales: { '2026-11': { ventas: 11800, compras: 5900 } }, cuentas: {}, saldos: {} }, '2026-11'), { total: 1050 });
});
prueba('Regresión: con meses en línea recta da la recta exacta; con menos de 3 meses no opina', () => {
  igual(IA.regresion([100, 120, 140, 160]), { a: 100, b: 20, r2: 1, siguiente: 180, linea: [100, 120, 140, 160] });
  const r = IA.regresion([7200, 8100, 8800, 9900, 10200, 11800]);
  cierto(r.b > 800 && r.b < 900 && r.r2 > 0.95 && r.siguiente > 11800, 'sube con las ventas');
  igual([IA.regresion([1, 2]), IA.regresion([5, 5, 5]).b], [null, 0]);
});
prueba('Red neuronal: aprende (su error baja), da lo mismo cada vez y pide 6 meses', () => {
  const y = [7200, 8100, 8800, 9900, 10200, 11800], a = IA.red(y), b = IA.red(y);
  igual(a, b, 'repetible');
  cierto(a.perdidas[a.perdidas.length - 1] < a.perdidas[0] / 50, 'el error baja: ' + a.perdidas[0] + ' → ' + a.perdidas[a.perdidas.length - 1]);
  cierto(a.siguiente > 9000 && a.siguiente < 14000 && a.error < 25, 'pronóstico razonable: ' + a.siguiente + ', error ' + a.error + ' %');
  igual([IA.red(y.slice(1)), a.ejemplos, a.entradas, a.ocultas], [null, 3, 3, 4]);
});
prueba('Algoritmo genético: no pasa el presupuesto, gana al menos lo del método directo y es repetible', () => {
  const P = [{ id: 1, nombre: 'Chompa', precio: 160, costo: 95, stock: 13, ritmo: 1.5 }, { id: 2, nombre: 'Manta', precio: 220, costo: 130, stock: 17, ritmo: 1 }, { id: 3, nombre: 'Gorro', precio: 35, costo: 16, stock: 4, ritmo: 2.5 }, { id: 4, nombre: 'Bordado', precio: 50, costo: null, stock: null, ritmo: 2 }];
  // El método directo: primero lo que más gana por sol invertido
  const directo = (presu) => { let s = 0, g = 0; P.filter((p) => p.costo).map((p) => ({ ...p, falta: Math.ceil(p.ritmo * 30 - p.stock) })).sort((a, b) => (b.precio - b.costo) / b.costo - (a.precio - a.costo) / a.costo).forEach((p) => { const q = Math.min(p.falta, Math.floor((presu - s) / p.costo)); s += q * p.costo; g += q * (p.precio - p.costo); }); return g; };
  [500, 3000, 50000].forEach((presu) => {
    const r = IA.genetico(P, presu);
    cierto(r.costo <= presu, 'se pasa: ' + r.costo + ' de ' + presu);
    cierto(r.ganancia >= directo(presu) * 0.97, presu + ': ' + r.ganancia + ' contra ' + directo(presu));
    cierto(r.generaciones.every((v, i) => !i || v >= r.generaciones[i - 1]), 'el mejor nunca empeora');
    cierto(!r.plan.some((x) => x.id === 4), 'sin costo no entra');
  });
  igual(IA.genetico(P, 3000), IA.genetico(P, 3000));
  igual([IA.genetico(P, 0), IA.genetico([], 100)], [null, null]);
});
prueba('k-means: separa a quien compra mucho de quien compra poco, y es repetible', () => {
  const P = [{ id: 1, x: 8, y: 9000 }, { id: 2, x: 7, y: 8000 }, { id: 3, x: 1, y: 200 }, { id: 4, x: 2, y: 300 }, { id: 5, x: 1, y: 150 }, { id: 6, x: 4, y: 2000 }, { id: 7, x: 5, y: 2500 }];
  const k = IA.kmeans(P, 3);
  igual(k.grupos.map((g) => g.miembros.map((m) => m.id)), [[1, 2], [6, 7], [3, 4, 5]]);
  igual(IA.kmeans(P, 3), k);
  igual([IA.kmeans(P.slice(0, 2), 3), IA.kmeans(P, 1)], [null, null]);
});
prueba('Árbol de decisión: elige la pregunta que más ordena y clasifica una venta nueva', () => {
  const F = [['factura', 'alto', 'fiado'], ['factura', 'alto', 'fiado'], ['factura', 'bajo', 'contado'], ['boleta', 'alto', 'contado'], ['boleta', 'bajo', 'contado'], ['boleta', 'bajo', 'contado'], ['factura', 'alto', 'fiado'], ['boleta', 'bajo', 'contado']].map(([comp, monto, clase]) => ({ comp, monto, clase }));
  const t = IA.arbol(F, ['comp', 'monto'], 1);
  igual([t.pregunta, t.ramas.find((r) => r.valor === 'factura').hijo.pregunta], ['comp', 'monto']);
  igual([IA.clasificar(t, { comp: 'factura', monto: 'alto' }), IA.clasificar(t, { comp: 'boleta', monto: 'alto' }), IA.clasificar(t, { comp: 'factura', monto: 'bajo' })], ['fiado', 'contado', 'contado']);
  igual([IA.entropia([{ clase: 'a' }, { clase: 'b' }]), IA.entropia([{ clase: 'a' }])], [1, 0]);
  igual(IA.arbol(F.filter((f) => f.clase === 'contado'), ['comp', 'monto']).pregunta, undefined, 'si todas son iguales, no pregunta');
});
prueba('Caja: entra lo cobrado y sale lo pagado; lo fiado entra el día que pagan', () => {
  const c = Libros.caja({ '2026-11': [{ tipo: 'venta', monto: 100, fecha: '2026-11-02' }, { tipo: 'venta', monto: 50, fecha: '2026-11-03', debe: true }, { tipo: 'venta', monto: 80, fecha: '2026-11-04', cobro: '2026-12-01' }, { tipo: 'compra', monto: 30, fecha: '2026-11-05' }, { tipo: 'venta', monto: 10, fecha: '2026-11-06', resta: true }] }, 200);
  igual([c.saldo, c.meses], [340, [{ mes: '2026-11', entra: 100, sale: 40 }, { mes: '2026-12', entra: 80, sale: 0 }]]);
  igual(Libros.caja({}, null).saldo, null);
});
prueba('Kárdex: cada salida y entrada del producto, con lo que quedaba después', () => {
  const a = Ventas.emitir(NUEVO, { borrador: VENTA(), fecha: '2026-12-10', tasa: 18, id: 11 }), p = { ...NUEVO, ...a.cambios };
  p.cuentas['2026-12'] = p.cuentas['2026-12'].concat({ id: 12, tipo: 'compra', monto: 300, comprobante: 'factura', fecha: '2026-12-12', producto: 1, cant: 5, nota: 'Lana' });
  p.productos = Ventas.mover(p.productos, [{ producto: 1, cant: 5 }], 1);
  igual(Ventas.kardex(p.productos[0], p.docs, p.cuentas).map((m) => [m.fecha, m.cant, m.queda]), [['2026-12-12', 5, 13], ['2026-12-10', -2, 8]]);
});
prueba('Copia: guarda el día en que se cobró lo fiado y con cuánto empezó la caja', () => {
  const g = Copia.limpiar({ ...PERFIL, caja: 1500, cuentas: { '2026-11': [{ id: 1, tipo: 'venta', monto: 5, comprobante: 'boleta', fecha: '2026-11-02', cobro: '2026-11-20' }, { id: 2, tipo: 'venta', monto: 5, comprobante: 'boleta', fecha: '2026-11-02', cobro: 'ayer' }] } });
  igual([g.caja, g.cuentas['2026-11'][0].cobro, g.cuentas['2026-11'][1].cobro], [1500, '2026-11-20', undefined]);
});
prueba('Mis ingresos: entiende la frase y reparte cada monto al ingreso que se nombró antes', () => {
  igual(Ingresos.entender('Soy importador y también doy servicios por honorarios a una empresa, unos 3 500 al mes, y trabajo en planilla ganando 2500'), { fuentes: ['importa', 'honorarios', 'planilla'], honorarios_mes: 3500, planilla_mes: 2500, empresa_paga: true });
  igual(Ingresos.entender('alquilo un cuarto en 600 soles'), { fuentes: ['alquiler'], alquiler_mes: 600 });
  igual(Ingresos.entender('tengo una bodega en Desaguadero y traigo de Bolivia'), { fuentes: ['importa', 'negocio'], frontera: true });
  igual(Ingresos.entender('hola').fuentes, []);
});
prueba('Mis ingresos: recibos y planilla se suman para la suspensión y el impuesto usa 7 UIT una sola vez', () => {
  const D = require('../data/ingresos.json'), u = motor.constantes.uit, t = (r, txt) => r.conclusiones.some((c) => c.puntos.some((p) => p.replace(/\u00a0/g, ' ').includes(txt)));
  const solo = Ingresos.evaluar({ fuentes: ['honorarios'], honorarios_mes: 3000, empresa_paga: true }, D, u);
  cierto(t(solo, 'pide la suspensión') && t(solo, 'te retiene el 8 %'), 'solo recibos de 3 000: puede suspender');
  const ambos = Ingresos.evaluar({ fuentes: ['honorarios', 'planilla'], honorarios_mes: 3000, planilla_mes: 2000, empresa_paga: true }, D, u);
  cierto(t(ambos, 'Pasas el límite') && ambos.cruces.some((c) => /se suman/.test(c)), 'recibos más planilla pasan el límite');
  cierto(t(ambos, 'S/ 1 144'), 'impuesto: (36 000 × 0,8 + 24 000 − 38 500) × 8 % = 1 144; con la escala: ' + JSON.stringify(ambos.conclusiones.find((c) => c.tipo === 'trabajo').puntos));
  igual(Ingresos.escala(100000, u, D.trabajo.escala), 12350);
  igual(Ingresos.escala(27500, u, D.trabajo.escala), 2200);
});
prueba('Mis ingresos: alquiler al 5 %, importaciones con RUC y sin Nuevo RUS, y pregunta lo que falta', () => {
  const D = require('../data/ingresos.json'), u = motor.constantes.uit, txt = (r) => JSON.stringify(r).replace(/\\u00a0|\u00a0/g, ' ');
  cierto(/pagas el 5 % de lo que cobras: S\/ 30 de S\/ 600/.test(txt(Ingresos.evaluar({ fuentes: ['alquiler'], alquiler_mes: 600 }, D, u))), 'alquiler');
  igual(Ingresos.evaluar({ fuentes: [] }, D, u).pregunta.id, 'fuentes');
  igual(Ingresos.evaluar({ fuentes: ['honorarios'] }, D, u).pregunta.id, 'honorarios_mes');
  igual(Ingresos.evaluar({ fuentes: ['importa'] }, D, u).pregunta.id, 'importa_veces');
  const imp = Ingresos.evaluar({ fuentes: ['importa'], importa_veces: 'seguido', frontera: false, negocio: { regimen: 'NRUS', nombre: 'Nuevo RUS' } }, D, u);
  cierto(imp.cruces.some((c) => /no puedes estar en el Nuevo RUS/.test(c)) && /el Nuevo RUS no permite importar/.test(txt(imp)), 'importar saca del Nuevo RUS');
  cierto(Ingresos.evaluar({ fuentes: ['importa'], importa_veces: 'seguido', frontera: true }, D, u).cruces.some((c) => /US\$ 500/.test(c)), 'en frontera, hasta US$ 500');
  cierto(Ingresos.evaluar({ fuentes: ['importa'], importa_veces: 'pocas' }, D, u).pregunta === null, 'ocasional: no pide más');
  cierto(Object.values(D.fuentes).every((f) => /^https:\/\/(www\.)?(sunat|gob|orientacion|personas\.sunat)/.test(f.url) || /sunat\.gob\.pe|gob\.pe/.test(f.url)), 'cada fuente es de SUNAT o gob.pe');
});
prueba('Contador automático: los gastos fijos se anotan solos el día que toca, una vez por mes', () => {
  const f = { id: 9000, nota: 'Alquiler', monto: 450, gasto: 'local', comprobante: 'ninguno', dia: 31, desde: '2026-10' };
  const l = Contable.fijosPendientes([f], { '2026-11': [{ id: 1, tipo: 'compra', monto: 450, fijo: 9000 }] }, '2026-12-16');
  igual(l.map((x) => [x.mes, x.entrada.fecha, x.entrada.fijo]), [['2026-10', '2026-10-31', 9000]], 'noviembre ya estaba y el 31 de diciembre aún no llega');
  igual(Contable.fijosPendientes([{ ...f, dia: 30, desde: '2027-02' }], {}, '2027-03-31').map((x) => x.entrada.fecha), ['2027-02-28', '2027-03-30'], 'en febrero va el último día');
  const g = Copia.limpiar({ ...PERFIL, fijos: [f, { ...f, id: 'x' }, { ...f, dia: 40 }, { ...f, monto: 0 }], cuentas: { '2026-10': [l[0].entrada] } });
  igual([g.fijos.length, g.cuentas['2026-10'][0].fijo], [1, 9000], 'se guarda y no se repite al volver a abrir');
  igual(Contable.fijosPendientes(g.fijos, g.cuentas, '2026-10-31'), []);
});
prueba('Contador: una factura de S/ 2 000 o más pagada en efectivo no baja el IGV (bancarización)', () => {
  const c = (efectivo, monto) => motor.totalesCuentas([{ tipo: 'venta', comprobante: 'boleta', monto: 5000 }, { tipo: 'compra', comprobante: 'factura', monto, ...(efectivo ? { efectivo: true } : {}) }]).comprasConFactura;
  igual([c(false, 2360), c(true, 2360), c(true, 1999)], [2360, 0, 1999], 'en efectivo solo pierde el crédito desde S/ 2 000');
  const g = Copia.limpiar({ ...PERFIL, cuentas: { '2026-12': [{ id: 1, tipo: 'compra', comprobante: 'factura', monto: 2360, fecha: '2026-12-10', efectivo: true }] } });
  cierto(g.cuentas['2026-12'][0].efectivo === true, 'se guarda');
  cierto(Contable.revisar(motor, { reg: 'RER', cuentas: g.cuentas }, { hoy: '2026-12-16', digito: 5 }).some((x) => x.id === 'efectivo'), 'el contador lo avisa');
  cierto(reglas.fuentes.bancarizacion && reglas.fuentes.detracciones && reglas.fuentes.libros, 'con su fuente oficial');
});
prueba('Libros: los que te tocan según SUNAT, y los registros de ventas y compras cuadran', () => {
  const d = reglas.libros_obligatorios, uit = motor.constantes.uit;
  igual(Libros.obligatorios(d, 'NRUS', 90000, uit).libros, [], 'el Nuevo RUS no lleva libros contables');
  igual(Libros.obligatorios(d, 'RER', 500000, uit).libros.length, 2, 'en el RER, ventas y compras');
  cierto(/Formato Simplificado/.test(Libros.obligatorios(d, 'RMT', 300 * uit, uit).libros.join(' ')), 'hasta 300 UIT, diario simplificado');
  cierto(/Mayor/.test(Libros.obligatorios(d, 'RMT', 400 * uit, uit).libros.join(' ')), 'pasadas las 300 UIT, libro mayor');
  igual(Libros.obligatorios(d, 'RG', 2000 * uit, uit).libros, ['Contabilidad completa'], 'arriba de 1 700 UIT');
  cierto(reglas.fuentes[d.fuente].url.includes('sunat'), 'con su fuente oficial');

  const tasa = { venta: 18, compra: 18 };
  const entradas = [
    { id: 1, tipo: 'venta', comprobante: 'factura', monto: 1180, fecha: '2026-11-04', nota: 'Hotel' },
    { id: 2, tipo: 'venta', comprobante: 'boleta', monto: 236, fecha: '2026-11-06', resta: true },
    { id: 3, tipo: 'compra', comprobante: 'factura', monto: 590, fecha: '2026-11-03', nota: 'Lana', ruc: '20000000001', num: 'F002-9' }
  ];
  const v = Libros.registro(entradas, 'venta', 'RER', tasa, [{ id: 1, serie: 'F001', numero: 3, cliente: { nombre: 'Hotel SAC', doc: '20000000001' } }]);
  igual([v[0].numero, v[0].quien, v[0].base, v[0].igv], ['F001-3', 'Hotel SAC', 1000, 180], 'la venta sale de su comprobante, sin IGV');
  cierto(v[1].total === -236 && v[1].comprobante === 'Nota de crédito', 'la nota de crédito resta');
  igual(Libros.sumar(v), { base: 800, igv: 144, total: 944 }, 'el registro de ventas cuadra');
  const c = Libros.registro(entradas, 'compra', 'RER', tasa, null);
  igual([c[0].numero, c[0].doc, c[0].base], ['F002-9', '20000000001', 500], 'la compra lleva su número y el RUC de quien vendió');
  const g = Copia.limpiar({ ...PERFIL, cuentas: { '2026-11': [entradas[2]] } });
  igual([g.cuentas['2026-11'][0].ruc, g.cuentas['2026-11'][0].num], ['20000000001', 'F002-9'], 'se guardan');
  cierto(!Copia.limpiar({ ...PERFIL, cuentas: { '2026-11': [{ ...entradas[2], ruc: '123' }] } }).cuentas['2026-11'][0].ruc, 'un RUC que no es RUC no se guarda');
});

prueba('Panel del sistema: cerrado por el servidor, y para los demás ni existe', () => {
  const api = leerTexto('app/api/admin/route.js'), pantalla = leerTexto('components/Admin.jsx'), cuenta = leerTexto('components/App.jsx');
  cierto(/process\.env\.ADMIN_CORREO/.test(api), 'el correo que manda sale de una variable, no del código');
  cierto((api.match(/await guardia\(\)/g) || []).length >= 2, 'cada entrada comprueba la sesión');
  cierto(/fallo\('nada', 404\)/.test(api), 'a quien no es, le contesta que no existe');
  cierto(!/ADMIN_CORREO|yanaparuc/.test(pantalla + cuenta), 'la pantalla no lleva el correo: lo decide el servidor');
  cierto(/id === yo\.id/.test(api), 'el panel no borra su propia cuenta');
  cierto(/'\/api\/admin\?ver=resumen'/.test(leerTexto('components/App.jsx')), 'la puerta al panel solo sale si el servidor contesta que sí');
});

prueba('Margen: cuánto deja cada producto, solo si escribió su costo', () => {
  const productos = [{ id: 1, nombre: 'Chompa', precio: 160, costo: 95 }, { id: 2, nombre: 'Gorro', precio: 35, costo: null }];
  const docs = { '2026-11': [{ id: 9, tipo: 'boleta', serie: 'B001', numero: 1, fecha: '2026-11-04', total: 390, items: [{ producto: 1, nombre: 'Chompa', precio: 160, cant: 2 }, { producto: 2, nombre: 'Gorro', precio: 35, cant: 2 }] }] };
  const l = Ventas.masVendidos(docs, '2026-11', productos);
  igual([l[0].nombre, l[0].monto, l[0].costo, l[0].margen], ['Chompa', 320, 190, 130], 'con costo, dice lo que deja');
  igual([l[1].nombre, l[1].monto, l[1].margen], ['Gorro', 70, null], 'sin costo escrito, no inventa un margen');
  igual(Ventas.masVendidos(docs, '2026-11')[0].margen, null, 'sin la lista de productos tampoco');
});

prueba('ERP: precio sugerido, costo promedio y cierre de mes', () => {
  // A cuánto vender para que quede el margen que quiere, sobre el precio y no sobre el costo
  const s1 = Ventas.precioSugerido(95, 40, 18);
  igual([s1.precio, s1.deja, s1.conIgv], [158.33, 63.33, 186.83], '40 % de S/ 158,33 son los S/ 63,33 que le quedan');
  igual(Ventas.precioSugerido(0, 40, 18), null, 'sin costo no inventa');
  igual(Ventas.precioSugerido(95, 95, 18), null, 'un margen imposible tampoco');
  // Lo que ya tenía mezclado con lo que acaba de comprar
  igual(Ventas.costoPromedio({ stock: 10, costo: 90 }, 10, 110), 100, 'diez a 90 y diez a 110 dan 100');
  igual(Ventas.costoPromedio({ stock: 0, costo: 90 }, 5, 120), 120, 'sin stock, manda lo nuevo');
  igual(Ventas.costoPromedio({ stock: 10, costo: null }, 5, 120), 120, 'sin costo anterior, también');
  // La lista antes de declarar
  const n = { reg: 'RER', cuentas: { '2026-11': [
    { id: 1, tipo: 'compra', comprobante: 'ninguno', monto: 300, fecha: '2026-11-03' },
    { id: 2, tipo: 'compra', comprobante: 'factura', monto: 2360, efectivo: true, fecha: '2026-11-05' },
    { id: 3, tipo: 'venta', comprobante: 'boleta', monto: 500, debe: true, fecha: '2026-11-09' }
  ] } };
  const c = Contable.cierreDeMes(motor, n, '2026-11', [{ id: 1, nombre: 'Lana', costo: null }]);
  igual(c.filter((x) => !x.ok).length, 5, 'avisa de lo que falta: comprobante, efectivo, número, por cobrar y costo');
  cierto(c[0].ok, 'y reconoce lo que sí está');
  igual(Contable.cierreDeMes(motor, { reg: 'RER', cuentas: {} }, '2026-11', []).filter((x) => !x.ok).length, 1, 'un mes vacío solo avisa que no anotó nada');
});

prueba('Planes: abren módulos, nunca borran datos, y el enlace de la tienda es limpio', () => {
  const P = require('../lib/planes.js');
  igual(P.PLANES.map((x) => x.nombre), ['Radar Free', 'Arranque Perú', 'Impulso MYPE', 'Comando Pro']);
  cierto(!P.puede('radar', 'ventas') && P.puede('arranque', 'ventas'), 'el gratis orienta; el primero ya lleva cuentas');
  cierto(!P.puede('arranque', 'tienda') && P.puede('impulso', 'tienda'), 'la tienda entra en Impulso MYPE');
  cierto(P.puede('comando', 'dominio') && !P.puede('impulso', 'dominio'), 'el dominio propio, en Comando Pro');
  // Bajar de plan bloquea, nunca borra
  const baja = P.cambio('comando', 'arranque');
  igual(baja.borra, [], 'bajar de plan no borra nada');
  cierto(baja.bloquea.includes('productos') && baja.bloquea.includes('tienda'), 'solo bloquea');
  igual(P.cambio('arranque', 'comando').abre.length, 7, 'y subir vuelve a abrirlos');
  igual([P.sugerido('NRUS', {}), P.sugerido('RER', {}), P.sugerido('RG', {}), P.sugerido('NRUS', { canales: ['redes'] })], ['arranque', 'impulso', 'comando', 'impulso']);
  igual([P.slugDe('Tejidos Rosa EIRL'), P.slugDe('Bodega  Ñaña!!'), P.slugDe('ab')], ['tejidos-rosa-eirl', 'bodega-nana', ''], 'el enlace sale limpio del nombre');
  const api = leerTexto('app/api/tienda/route.js');
  // Sigue mirando el plan en el servidor; desde la Fase 2 lo pregunta a la tabla «planes»
  cierto(/cuentaActual\(\)/.test(api) && /await puede\(/.test(api), 'la tienda pide sesión y mira el plan en el servidor');
  cierto(/RESERVADOS/.test(api), 'hay nombres que nadie puede tomar');
});

prueba('Nada de prueba se confunde con algo de verdad', () => {
  const v = leerTexto('components/Vender.jsx'), e = leerTexto('components/EnvioSunat.jsx');
  cierto(/DE PRUEBA, SIN VALOR/.test(v) && /no se envía a SUNAT ni tiene valor/.test(v) && /de prueba, sin valor/.test(v), 'en pantalla, en papel y al compartir');
  cierto(/no se envió nada a SUNAT/.test(e) && !/delMes|actualizar|pedir|fetch/.test(e), 'probar el envío no marca el mes ni llama a nadie');
});

// Un .zip con dos archivos: uno comprimido y otro sin comprimir
function zipDe(archivos) {
  const partes = [], indice = [];
  let pos = 0;
  archivos.forEach(([nombre, texto, metodo]) => {
    const n = Buffer.from(nombre), d = metodo ? deflateRawSync(Buffer.from(texto)) : Buffer.from(texto), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.writeUInt32LE(0x04034b50); l.writeUInt16LE(metodo, 8); l.writeUInt32LE(d.length, 18); l.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(metodo, 10); c.writeUInt32LE(d.length, 20); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(pos, 42);
    partes.push(l, n, d); indice.push(c, n); pos += 30 + n.length + d.length;
  });
  const i = Buffer.concat(indice), f = Buffer.alloc(22);
  f.writeUInt32LE(0x06054b50); f.writeUInt16LE(archivos.length, 10); f.writeUInt32LE(i.length, 12); f.writeUInt32LE(pos, 16);
  return Buffer.concat(partes.concat(i, f));
}
const archivo = (name, b) => ({ name, size: b.length, arrayBuffer: async () => new Uint8Array(b).buffer });

(async () => {
  const Claves = require('../lib/claves.js');
  const g = await Claves.guardar('mi bodega 2026'), g2 = await Claves.guardar('mi bodega 2026');
  const vale = [await Claves.comprobar('mi bodega 2026', g), await Claves.comprobar('mi bodega 2027', g), await Claves.comprobar('', null), await Claves.comprobar(null, g)];
  prueba('Contraseña: solo se guarda su huella, distinta en cada cuenta, y las muy fáciles no pasan', () => {
    igual(vale, [true, false, false, false]);
    cierto(g !== g2 && !g.includes('bodega') && g.length < 200, 'huella con sal');
    igual(['corta', '12345678', 'aaaaaaaa', 'rosa@x.pe', 'mi bodega 2026'].map((c) => Claves.revisar(c, 'rosa@x.pe')), ['corta', 'facil', 'facil', 'facil', null]);
  });
  let r = null, malo = null;
  try {
    r = await Lector.leerArchivos([archivo('a.zip', zipDe([['x/f.xml', xmlDe(), 8], ['b.xml', xmlDe({ num: 'F001-13' }), 0], ['f.pdf', 'x', 0], ['bomba.xml', ' '.repeat(3000000), 8]])), archivo('s.xml', Buffer.from(xmlDe({ num: 'F001-14' })))]);
    malo = await Lector.leerArchivos([archivo('roto.zip', Buffer.from('PK\x03\x04roto')), archivo('foto.jpg', Buffer.from([1, 2, 3]))]);
  } catch (e) { r = r || e; }
  prueba('Comprobantes: abre un .zip, salta lo que no es XML y corta un archivo inflado a propósito', () => {
    igual(r.map((x) => x.doc && x.doc.numero), ['F001-12', 'F001-13', null, 'F001-14']);
    igual(malo.map((x) => [x.nombre, x.doc]), [['roto.zip', null], ['foto.jpg', null]]);
  });

  /* ── KALLPA · el esquema y las migraciones ──────────────────────────
   * No abren la base: leen los archivos. Cuidan las tres reglas que, si se rompen,
   * se rompen en silencio y se notan recién en producción. */
  const esquema = leerTexto('prisma/schema.prisma');
  const migras = fs.readdirSync(path.join(RAIZ, 'db/migraciones')).filter((f) => /^[^.].*\.sql$/.test(f)).sort();
  const sqlTodo = migras.map((f) => leerTexto('db/migraciones/' + f)).join('\n');

  // Los modelos del negocio: los nuevos, no los heredados que viven en cuentas.negocio
  const MODELOS_EMPRESA = ['Membresia', 'Categoria', 'Producto', 'Almacen', 'MovimientoInventario', 'Cliente', 'Proveedor',
    'Venta', 'Compra', 'Gasto', 'Pago', 'CuentaPorCobrar', 'CuentaPorPagar', 'Cotizacion', 'Pedido', 'Tienda', 'Hallazgo', 'Recomendacion'];
  const bloqueDe = (modelo) => {
    const i = esquema.indexOf('\nmodel ' + modelo + ' {');
    if (i < 0) return '';
    return esquema.slice(i, esquema.indexOf('\n}', i));
  };

  prueba('Esquema: todo modelo de negocio lleva empresaId y sus índices empiezan por ahí', () => {
    const sin = MODELOS_EMPRESA.filter((m) => !/empresaId\s+BigInt/.test(bloqueDe(m)));
    igual(sin, [], 'modelos sin empresaId');
    /* Un índice que no empieza por empresaId deja la puerta abierta a barrer la tabla entera.
     * Las excepciones se declaran aquí, con su motivo: si alguien agrega una, tiene que justificarla. */
    const GLOBALES = {
      'Tienda: @@index([publicada]': 'el portal público y el panel listan tiendas publicadas de todas las empresas, a propósito'
    };
    const malos = [];
    for (const m of MODELOS_EMPRESA) {
      for (const idx of bloqueDe(m).match(/@@(index|unique)\(\[[^\]]+\]/g) || []) {
        const primera = idx.slice(idx.indexOf('[') + 1).split(/[,\]]/)[0].trim();
        const clave = m + ': ' + idx;
        if (primera !== 'empresaId' && primera !== 'usuarioId' && !GLOBALES[clave]) malos.push(clave);
      }
    }
    igual(malos, [], 'índices que no empiezan por empresaId y no están declarados como globales');
  });

  prueba('Esquema: el dinero es Decimal y las cantidades también; ningún Float', () => {
    cierto(!/\bFloat\b/.test(esquema), 'hay un Float en el esquema');
    const DINERO = ['costo', 'precio', 'subtotal', 'igv', 'total', 'monto', 'saldo', 'descuento', 'precioMensual', 'otrosCostos', 'limiteCredito', 'costoUnitario', 'precioUnitario'];
    const malos = [];
    for (const linea of esquema.split('\n')) {
      const m = /^\s{2}(\w+)\s+(\w+)/.exec(linea);
      if (m && DINERO.includes(m[1]) && m[2] !== 'Decimal') malos.push(m[1] + ' es ' + m[2]);
    }
    igual(malos, [], 'montos que no son Decimal');
  });

  prueba('Migraciones: ninguna borra ni altera una tabla que ya está en producción', () => {
    const HEREDADAS = ['cuentas', 'sesiones', 'codigos', 'enlaces', 'avisos', 'enviados', 'limites', 'opiniones', 'dominios', 'entregas_contador', 'migraciones'];
    // Nada destructivo en ninguna migración
    igual(sqlTodo.match(/^\s*(DROP TABLE|TRUNCATE|DELETE FROM)/gim) || [], [], 'sentencia destructiva');
    // Las migraciones nuevas (007 en adelante) no tocan las tablas heredadas
    const nuevas = migras.filter((f) => parseInt(f, 10) >= 7).map((f) => leerTexto('db/migraciones/' + f)).join('\n');
    const tocadas = HEREDADAS.filter((t) => new RegExp('ALTER TABLE\\s+"?' + t + '"?\\b', 'i').test(nuevas));
    igual(tocadas, [], 'tablas heredadas alteradas por una migración nueva');
  });

  prueba('Planes: cada nivel abre más módulos y ninguno pierde los del anterior', () => {
    const semilla = leerTexto('db/migraciones/007_kallpa_multiempresa.sql');
    const porPlan = {};
    for (const m of semilla.matchAll(/\('(radar|arranque|impulso|comando)',[\s\S]*?ARRAY\[([^\]]+)\]/g)) {
      porPlan[m[1]] = m[2].split(',').map((x) => x.trim().replace(/'/g, ''));
    }
    const orden = ['radar', 'arranque', 'impulso', 'comando'];
    igual(Object.keys(porPlan).sort(), orden.slice().sort(), 'los cuatro planes sembrados');
    for (let i = 1; i < orden.length; i++) {
      const antes = porPlan[orden[i - 1]], ahora = porPlan[orden[i]];
      cierto(ahora.length > antes.length, orden[i] + ' no abre más que ' + orden[i - 1]);
      const perdidos = antes.filter((m) => !ahora.includes(m));
      igual(perdidos, [], orden[i] + ' pierde módulos de ' + orden[i - 1]);
    }
    // Lo que el plan gratis abre tiene que existir también en el código que hoy manda
    const Planes = require('../lib/planes.js');
    cierto(Planes.PLANES.length === 4 && Planes.de('comando').nivel === 3, 'lib/planes.js sigue con cuatro planes');
  });


  prueba('Planes: pasar a la tabla no le quita un módulo a nadie', () => {
    const semilla = leerTexto('db/migraciones/007_kallpa_multiempresa.sql');
    const enTabla = {};
    for (const m of semilla.matchAll(/\('(radar|arranque|impulso|comando)',[\s\S]*?ARRAY\[([^\]]+)\]/g)) {
      enTabla[m[1]] = m[2].split(',').map((x) => x.trim().replace(/'/g, ''));
    }
    const Planes = require('../lib/planes.js');
    /* La tabla manda en el servidor. Lo que no puede pasar es que alguien ABRA la app
     * y encuentre cerrado algo que ayer tenía: cada plan de la tabla debe incluir, como
     * mínimo, lo que incluía en el código. Que abra de más está bien; de menos, no. */
    const perdidos = [];
    for (const p of Planes.PLANES) {
      for (const m of p.incluye) if (!enTabla[p.id].includes(m)) perdidos.push(p.id + ':' + m);
    }
    igual(perdidos, [], 'módulos que la tabla le quita a un plan');

    /* Radar Free abre de más a propósito: el documento del producto le da productos,
     * ventas y tienda, y el código solo le daba orientación. Se gana, no se pierde. */
    igual(enTabla.radar.filter((m) => !Planes.de('radar').incluye.includes(m)).sort(),
      ['productos', 'tienda', 'ventas'], 'lo que Radar Free gana al pasar a la tabla');
  });

  prueba('La tienda decide con la tabla «planes», no con las constantes del código', () => {
    const ruta = leerTexto('app/api/tienda/route.js');
    cierto(/from '@\/lib\/planesServidor'/.test(ruta), 'la ruta lee los planes de la base');
    cierto(!/Planes\.puede\(/.test(ruta), 'ya no decide con Planes.puede del código');
    // `sugerido` sí puede quedarse: es heurística pura, no depende de la base
    cierto(/Planes\.sugerido\(/.test(ruta), 'sugerido sigue siendo del módulo puro');
  });


  prueba('El dinero se escribe de una pieza: ni el símbolo ni el menos quedan colgando', async () => {
    const { money } = await import('../lib/formato.ts');
    /* A 320 px esto importaba de verdad: con guion normal el navegador cortaba después
     * del «-» y «lo que quedó» parecía una ganancia en vez de una pérdida. */
    cierto(!/^-/.test(money(-2924.7)), 'el menos no es guion, es U+2212: ' + money(-2924.7));
    cierto(money(-2924.7).startsWith('\u2212'), 'y va pegado delante');
    cierto(!/ /.test(money(1234.5)), 'ningún espacio que se pueda cortar: ' + money(1234.5));
    igual(money(0), 'S/\u00a00.00', 'el cero también lleva el espacio duro');
  });


  prueba('Ningún valor de la base llega crudo a la pantalla', async () => {
    const E = await import('../lib/etiquetas.ts');
    const esquema = leerTexto('prisma/schema.prisma');
    const enumDe = (nombre) => {
      const m = esquema.match(new RegExp('enum ' + nombre + ' \\\\{([^}]+)\\\\}'));
      return m ? m[1].split('\n').map((x) => x.replace(/\/\/.*/, '').trim()).filter(Boolean) : [];
    };
    /* Si mañana se añade un comprobante al esquema y nadie le pone nombre, aparecería
     * en pantalla como NOTA_DEBITO. Esta prueba lo caza antes de que lo vea nadie. */
    for (const [tabla, nombre] of [[E.COMPROBANTE, 'Comprobante'], [E.PAGO, 'MetodoPago'], [E.ROL, 'Rol']]) {
      const valores = enumDe(nombre);
      cierto(valores.length > 0, 'el enum ' + nombre + ' existe en el esquema');
      igual(valores.filter((v) => !tabla[v]), [], 'valores de ' + nombre + ' sin nombre en lib/etiquetas.ts');
    }
  });


  prueba('Ninguna frase de pantalla suelta una fecha en crudo', () => {
    /* Pasó: el motor arma «Declara y paga … hasta el {hasta}» y se le estaba pasando
     * un 2026-12-24. Dentro de una oración en castellano eso se lee como un código.
     * `fechaLarga` lo pone en palabras; esta prueba vigila que se siga usando. */
    const fuente = fs.readFileSync(path.join(RAIZ, 'lib/impuestosServidor.ts'), 'utf8');
    const linea = fuente.split('\n').find((l) => l.includes('const cuando =')) || '';
    cierto(/fechaLarga\(/.test(linea), 'la fecha que se le da al motor va en palabras: ' + linea.trim());
  });

  prueba('Ningún módulo .ts tapa a un .js del mismo nombre', () => {
    /* Pasó dos veces y las dos costó un rato: `lib/planes.ts` y `lib/ventas.ts` tapaban
     * a los `.js` que ya usaba la app, y el import se resolvía al nuevo sin avisar.
     * TypeScript no se queja; el build revienta después, lejos de la causa. */
    const fs = require('node:fs');
    const choques = [];
    for (const dir of ['lib', 'components', 'tools']) {
      if (!fs.existsSync(dir)) continue;
      const hay = new Set(fs.readdirSync(dir));
      for (const f of hay) {
        if (!f.endsWith('.ts') || f.endsWith('.d.ts')) continue;
        if (hay.has(f.slice(0, -3) + '.js')) choques.push(dir + '/' + f);
      }
    }
    igual(choques, [], 'un .ts con el mismo nombre que un .js (renómbralo, p. ej. algoServidor.ts)');
  });


  prueba('Una fecha de la base se muestra en su día, no uno antes', async () => {
    const F = await import('../lib/formato.ts');
    /* Las columnas `date` llegan como medianoche UTC. Formateadas en hora de Lima
     * retrocedían cinco horas y toda la app mostraba el día anterior. */
    const venta = new Date('2026-12-22T00:00:00Z');
    cierto(/22/.test(F.fecha(venta)), 'el 22 se ve como 22, no como 21: ' + F.fecha(venta));
    cierto(/22/.test(F.fechaCorta(venta)), 'y en corto también: ' + F.fechaCorta(venta));
    igual(F.fecha(null), '—', 'sin fecha no se inventa una');
    // Y lo que sí es un instante sigue en hora de Perú: a medianoche UTC en Lima aún es el 21
    igual(F.hoyISO(new Date('2026-12-22T03:00:00Z')), '2026-12-21', 'las 22:00 del 21 en Lima');
    igual(F.mesActual(new Date('2027-01-01T02:00:00Z')), '2026-12', 'en Lima todavía es diciembre');
  });


  /* ---------- el espacio público ---------- */

  prueba('Ningún enlace del portal lleva a una ruta que no existe', () => {
    /* «No dejes botones sin funcionalidad.» Un enlace a una página que no existe es
     * exactamente eso, y en el portal lo ve quien todavía no confía en el producto. */
    const fs = require('node:fs');
    const paginas = [];
    // Relativas a la raíz, que es lo que leerTexto espera. Y sin los «._» que
    // siembra el disco: no son archivos del proyecto.
    const buscar = (dir) => {
      for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
        if (e.name.startsWith('._')) continue;
        const ruta = dir + '/' + e.name;
        if (e.isDirectory()) { buscar(ruta); continue; }
        if (/\.(tsx|jsx)$/.test(e.name)) paginas.push(ruta);
      }
    };
    buscar('app/(portal)');
    cierto(paginas.length >= 4, 'se encontraron las páginas del portal: ' + paginas.length);

    // Una ruta existe si hay carpeta con page.* bajo app/, contando los grupos (…)
    const existe = (href) => {
      const limpio = href.split('#')[0].split('?')[0];
      if (limpio === '/') return true;
      const trozos = limpio.replace(/^\//, '').split('/');
      for (const grupo of ['', '(portal)']) {
        const base = path.join(RAIZ, 'app', grupo, ...trozos);
        if (['page.tsx', 'page.jsx'].some((f) => fs.existsSync(path.join(base, f)))) return true;
      }
      return false;
    };

    const rotos = [];
    for (const f of paginas) {
      for (const m of leerTexto(f).matchAll(/href="(\/[^"]*)"/g)) {
        if (!existe(m[1])) rotos.push(path.basename(f) + ' → ' + m[1]);
      }
    }
    igual(rotos, [], 'enlaces del portal que no llevan a ninguna página');
  });

  prueba('El asistente no trae ninguna clave ni ningún proveedor escrito en el código', () => {
    /* «Nunca expongas claves de IA, base de datos o Vercel en el frontend.» Y tampoco en
     * el servidor: una clave en el código está en el repositorio para siempre. Si algún
     * día se conecta un proveedor, su clave sale de una variable de entorno. */
    const fs = require('node:fs');
    const malos = [];
    const mirar = (ruta) => {
      const t = leerTexto(ruta);
      // Una clave de verdad: sk-…, claves largas en comillas junto a una palabra de clave
      if (/['"`](sk-|sk_live|AIza|xoxb-)[A-Za-z0-9_-]{8,}/.test(t)) malos.push(ruta + ': parece una clave');
      if (/\b(api_?key|apiKey)\s*[:=]\s*['"`][A-Za-z0-9_-]{12,}/.test(t)) malos.push(ruta + ': una clave escrita');
      // Un cliente de IA importado sin que nadie haya conectado nada
      if (/from\s+['"](openai|@anthropic-ai|@google\/gen|cohere)/.test(t)) malos.push(ruta + ': importa un cliente de IA');
    };
    const buscar = (dir) => {
      for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
        if (e.name.startsWith('._') || e.name === 'generado') continue;
        const ruta = dir + '/' + e.name;
        if (e.isDirectory()) { buscar(ruta); continue; }
        if (/\.(ts|tsx|js|jsx|mjs)$/.test(e.name)) mirar(ruta);
      }
    };
    buscar('lib'); buscar('app'); buscar('tools');
    igual(malos, [], 'claves o clientes de IA en el código');
  });

  prueba('El asistente solo enseña una respuesta si trae su cita', () => {
    /* La pantalla no puede pintar una afirmación sobre impuestos sin el enlace que la
     * respalda. En el módulo está garantizado; aquí se comprueba que la pantalla no se
     * salte la condición por su cuenta. */
    const t = leerTexto('app/app/asistente/page.tsx');
    cierto(/r\.encontrado && r\.cita/.test(t), 'pinta la respuesta solo con encontrado Y cita');
    cierto(/r && !r\.encontrado/.test(t), 'y tiene su caso para cuando no sabe');
    cierto(/no redacto|copiado del documento/i.test(t), 'y dice que no redacta');
  });

  prueba('Ningún enlace con pinta de botón se queda subrayado', () => {
    /* globals.css subraya TODO enlace, que para una frase está bien y para un botón no:
     * un botón relleno con el texto subrayado se ve como un enlace roto. Se descubrió
     * mirando el portal en un celular, con los seis botones subrayados. */
    const fs = require('node:fs');
    const sospechosos = [];
    const buscar = (dir) => {
      for (const e of fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true })) {
        if (e.name.startsWith('._')) continue;
        const ruta = dir + '/' + e.name;
        if (e.isDirectory()) { buscar(ruta); continue; }
        if (!/\.(tsx|jsx)$/.test(e.name)) continue;
        const t = leerTexto(ruta);
        // Cada <Link …>, con sus clases, aunque ocupe varias líneas
        for (const m of t.matchAll(/<Link\b[\s\S]{0,600}?>/g)) {
          const etiqueta = m[0];
          const clases = /className=["'`]([\s\S]*?)["'`]/.exec(etiqueta)?.[1] ?? '';
          const pareceBoton = /\bbg-brand\b|\bborder-borde\b/.test(clases);
          if (pareceBoton && !/no-underline/.test(etiqueta)) {
            sospechosos.push(ruta + ': ' + clases.slice(0, 45));
          }
        }
      }
    };
    buscar('app/(portal)');
    buscar('app/admin');
    igual(sospechosos, [], 'botones que se verían subrayados');
  });

  prueba('El portal dice las tres cosas que todavía no hace', () => {
    /* Quien se entera tarde de que los comprobantes no se envían puede dejar de emitir
     * por su cuenta y llevarse una multa. Por eso van en la portada, no en una página
     * de términos que nadie abre. */
    const portada = leerTexto('app/(portal)/page.tsx');
    cierto(/No emite ante SUNAT/.test(portada), 'que no emite ante SUNAT');
    cierto(/No presenta tu declaraci[oó]n/.test(portada), 'que no presenta la declaración');
    cierto(/No cobra todav[ií]a/.test(portada), 'que todavía no cobra');

    const pie = leerTexto('app/(portal)/_marca.tsx');
    cierto(/Clave SOL/.test(pie), 'y el pie recuerda que nunca se pide la Clave SOL');
  });

  prueba('La página de planes no escribe ningún precio en el código', () => {
    /* Los precios viven en la tabla «planes», que el panel edita. Si además estuvieran
     * escritos aquí, alguien leería un precio y se le cobraría otro. */
    const t = leerTexto('app/(portal)/planes/page.tsx');
    cierto(/planesServidor/.test(t), 'los lee de la base');
    const precios = t.match(/S\/\s?\d+|\b(?:29|59|119)\b/g) || [];
    igual(precios, [], 'precios escritos a mano en la página');
    cierto(/no se cobra nada|propuesta/i.test(t), 'y dice que todavía no se cobra');
    cierto(!/\bhref="[^"]*pagar|checkout|Pagar ahora/i.test(t), 'sin botón de pagar, porque no hay pago conectado');
  });

  prueba('Todo módulo que vende un plan tiene nombre en castellano', () => {
    /* La página de planes enseña los módulos de cada plan. Si uno no está en la tabla
     * de nombres, saldría su clave cruda («cobrar», «orientacion») en la cara de quien
     * está decidiendo si paga. */
    const sql = leerTexto('db/migraciones/007_kallpa_multiempresa.sql');
    const mods = new Set();
    for (const m of sql.matchAll(/ARRAY\[([^\]]+)\]/g)) {
      for (const x of m[1].matchAll(/'([^']+)'/g)) mods.add(x[1]);
    }
    cierto(mods.size > 10, 'se leyeron los módulos de la semilla: ' + mods.size);

    const tabla = leerTexto('lib/modulos.ts');
    const faltan = [...mods].filter((m) => !new RegExp('^\\s+' + m + ':', 'm').test(tabla));
    igual(faltan, [], 'módulos sin nombre para enseñar');
  });

  prueba('El asistente siguió existiendo al mudarse de ruta', () => {
    /* `/` pasó a ser el portal y la app se mudó a /asistente. Lo que apuntaba a la
     * app tuvo que mudarse con ella; si no, la cuenta se confirma y cae en el vacío. */
    const fs = require('node:fs');
    cierto(fs.existsSync(path.join(RAIZ, 'app/asistente/page.jsx')), 'la app vive en /asistente');
    cierto(/components\/App/.test(leerTexto('app/asistente/page.jsx')), 'y es la misma app de siempre');

    const manifiesto = JSON.parse(leerTexto('public/manifest.json'));
    igual(manifiesto.start_url, '/asistente', 'la app instalada abre en la app, no en el portal');

    const confirmar = leerTexto('components/ConfirmarCuenta.jsx');
    cierto(/\/asistente#(contador|empezar)/.test(confirmar), 'tras confirmar la cuenta se entra a la app');

    const panel = leerTexto('app/app/layout.tsx');
    cierto(/\/asistente#entrar/.test(panel), 'y sin sesión el panel manda al formulario de entrar');
  });

  prueba('Toda acción que escribe valida con Zod y pasa por las dos puertas', () => {
    const fs = require('node:fs');
    const faltas = [];
    const buscar = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const ruta = dir + '/' + e.name;
        if (e.isDirectory()) { buscar(ruta); continue; }
        if (e.name !== 'acciones.ts') continue;

        /* Sin los comentarios. Hace falta: estos archivos EXPLICAN en su cabecera por qué
         * puerta pasan, así que buscar «exigirAdmin()» en el texto entero lo encontraba en
         * la explicación aunque la llamada no estuviera. Se comprobó quitando la llamada a
         * mano: el guardián seguía pasando. Lo que se vigila es el código, no lo que el
         * código dice de sí mismo. */
        const t = leerTexto(ruta).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
        /* Una Server Action es una puerta abierta a la base desde internet. Las tres
         * cosas tienen que estar: validar lo que llega, saber quién es, y comprobar
         * que su rol y su plan se lo permiten. */
        if (!/'use server'/.test(t)) faltas.push(ruta + ': sin «use server»');
        if (!/safeParse/.test(t)) faltas.push(ruta + ': no valida con Zod');

        /* El panel del sistema tiene otra puerta, no ninguna. `exigirContexto()`
         * pregunta «¿cuál es tu empresa?» y el administrador no es de ninguna: lo suyo
         * es el correo de ADMIN_CORREO. Y como esas acciones miran por encima de todas
         * las empresas, se les exige además que no escriban la consulta aquí, sino que
         * pasen por lib/adminServidor.ts, donde la puerta se vuelve a comprobar. */
        if (ruta.startsWith('app/admin/')) {
          if (!/exigirAdmin\(\)/.test(t)) faltas.push(ruta + ': no exige ser el administrador');
          if (!/NoEsAdmin/.test(t)) faltas.push(ruta + ': no contesta «no existe» a quien no lo es');
          if (/prisma\.\w+\.(create|update|delete|upsert)/.test(t)) faltas.push(ruta + ': escribe en la base sin pasar por adminServidor');
          continue;
        }

        if (!/exigirContexto\(\)/.test(t)) faltas.push(ruta + ': no exige sesión');
        if (!/\bexigir\(/.test(t)) faltas.push(ruta + ': no exige rol y módulo');
        if (!/\$transaction/.test(t)) faltas.push(ruta + ': escribe fuera de una transacción');
      }
    };
    buscar('app');
    igual(faltas, [], 'acciones de servidor sin su guardia completa');
  });

  console.log('\n' + pasaron + ' pasaron, ' + fallaron + ' fallaron\n');
  process.exit(fallaron ? 1 : 0);
})();
