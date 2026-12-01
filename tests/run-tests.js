#!/usr/bin/env node
/* Pruebas de Yanapa RUC. Las pruebas mandan: todo en verde antes de mostrar.
 * Uso: node tests/run-tests.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Y = require('../js/engine.js');

const RAIZ = path.join(__dirname, '..');
const leer = (p) => JSON.parse(fs.readFileSync(path.join(RAIZ, p), 'utf8'));
const reglas = leer('data/reglas.json');
const crono = leer('data/cronograma.json');
const frag = leer('data/fragmentos.json');

const motor = Y.crearMotor(reglas);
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
const OFICIAL = {
  'Ene-2026': ['2026-02-16', '2026-02-17', '2026-02-18', '2026-02-18', '2026-02-19', '2026-02-19', '2026-02-20', '2026-02-20', '2026-02-23', '2026-02-23'],
  'Dic-2026': ['2027-01-18', '2027-01-19', '2027-01-20', '2027-01-20', '2027-01-21', '2027-01-21', '2027-01-22', '2027-01-22', '2027-01-25', '2027-01-25']
};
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

const PREGUNTAS = [
  ['¿Cuál es el límite de ventas del Nuevo RUS?', 'nrus-limites'],
  ['¿Qué comprobantes puedo emitir en el Nuevo RUS?', 'nrus-comprobantes'],
  ['¿Puedo dar factura si estoy en el NRUS?', 'nrus-comprobantes'],
  ['¿Cuánto es la cuota del Nuevo RUS categoría 1?', 'nrus-categorias'],
  ['¿Una empresa SAC puede estar en el Nuevo RUS?', 'nrus-persona'],
  ['¿Hasta cuánto puedo vender en el RER?', 'rer-limites'],
  ['¿Cuántos trabajadores puedo tener en el RER?', 'trabajadores'],
  ['¿Qué comprobantes emite el Régimen Especial de Renta?', 'rer-comprobantes'],
  ['¿Qué es el Régimen MYPE Tributario?', 'rmt'],
  ['¿Hasta cuántas UIT de ingresos puedo tener en el RMT?', 'rmt'],
  ['¿Cuánto vale la UIT en 2026?', 'uit-2026'],
  ['¿Qué régimen es mejor para una persona natural con negocio?', 'regimenes'],
  ['¿Cuántos regímenes tributarios hay?', 'regimenes'],
  ['¿Qué es el Régimen General?', 'rg'],
  ['¿Tengo que presentar declaración jurada anual si estoy en el RER?', 'dj-anual'],
  ['¿Cuándo vence mi declaración según el último dígito del RUC?', 'cronograma'],
  ['¿Cuál es el cronograma de vencimientos de SUNAT?', 'cronograma'],
  ['¿Cuál es el límite de activos fijos en el RER?', 'activos-fijos'],
  ['¿Cuántos trabajadores puedo tener en el Nuevo RUS?', 'trabajadores'],
  ['¿El Nuevo RUS da derecho a crédito fiscal?', 'nrus-comprobantes']
];
const FUERA_DE_TEMA = [
  '¿Cuál es la capital de Francia?',
  'Dame una receta de ceviche',
  '¿Quién ganó el último partido de la selección?',
  '¿Cómo se prepara una pizza?',
  '¿Qué clima hará mañana en Puno?'
];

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
  const html = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const js = fs.readFileSync(path.join(RAIZ, 'js/app.js'), 'utf8');
  cierto(!/<input[^>]*(dni|ruc)/i.test(html), 'campo DNI/RUC en index.html');
  cierto(!/name:\s*['"](dni|ruc)/i.test(js), 'campo DNI/RUC en app.js');
});

prueba('RNF-05: la app no guarda conversaciones (sin localStorage/sessionStorage/IndexedDB/cookies)', () => {
  const js = fs.readFileSync(path.join(RAIZ, 'js/app.js'), 'utf8');
  cierto(!/localStorage|sessionStorage|indexedDB|document\.cookie/.test(js), 'usa almacenamiento');
});

prueba('RNF-06: el service worker guarda en caché todos los archivos de la app', () => {
  const sw = fs.readFileSync(path.join(RAIZ, 'sw.js'), 'utf8');
  const bloque = sw.match(/const ARCHIVOS = \[([\s\S]*?)\]/);
  cierto(bloque, 'no se encontró la lista ARCHIVOS en sw.js');
  const lista = [...bloque[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  ['./', 'index.html', 'css/styles.css', 'js/engine.js', 'js/app.js', 'data/reglas.json', 'data/cronograma.json', 'data/fragmentos.json', 'manifest.json']
    .forEach((a) => cierto(lista.indexOf(a) >= 0, 'falta en la caché: ' + a));
  lista.filter((s) => s !== './').forEach((a) => cierto(fs.existsSync(path.join(RAIZ, a)), 'la caché lista un archivo que no existe: ' + a));
});

prueba('Aviso fijo presente en los datos y en la página', () => {
  cierto(/la decisión es tuya o de tu contador/.test(reglas.aviso), 'aviso en datos');
  cierto(/la decisión es tuya o de tu contador/.test(fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8')), 'aviso en index.html');
});

console.log('\n' + pasaron + ' pasaron, ' + fallaron + ' fallaron\n');
process.exit(fallaron ? 1 : 0);
