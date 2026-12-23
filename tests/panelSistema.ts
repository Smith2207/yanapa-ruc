/* El panel del sistema: la puerta, y que ninguna consulta se quede sin ella.
 *
 * Lo que aquí NO se prueba, y conviene saberlo: las consultas que miran por encima de
 * todas las empresas no se pueden llamar desde una prueba suelta, porque empiezan por
 * `exigirAdmin()` → `usuarioActual()` → la galleta de sesión, y fuera de una petición de
 * Next no hay galleta que leer. Así que aquí se prueba la decisión de la puerta, que es
 * una función pura, y se comprueba leyendo el código que ninguna consulta se la salte.
 * Lo otro se verifica con el panel levantado.
 *
 * Uso: node tests/panelSistema.ts
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RAIZ, cerrarCon, cierto, igual, prueba } from './baseDePrueba.ts';

console.log('\nEl panel del sistema\n');

/* `lib/adminServidor.ts` lleva 'server-only' y tira de lib/prisma, que exige la variable
 * al cargarse. La puerta, que es lo que se prueba, no toca la base: se le pone una
 * dirección cualquiera para poder importar el módulo. */
process.env['DATABASE_URL'] = 'postgresql://postgres@127.0.0.1:1/postgres';

const guardado = process.env['ADMIN_CORREO'];
process.env['ADMIN_CORREO'] = 'quien.manda@kallpa.test';
const { esAdmin } = await import('../lib/admin.ts');

await prueba('Solo el correo de ADMIN_CORREO es el administrador', async () => {
  cierto(esAdmin('quien.manda@kallpa.test'), 'el que manda entra');
  cierto(!esAdmin('otro@kallpa.test'), 'otro no');
  cierto(!esAdmin(''), 'el vacío no');
  cierto(!esAdmin(null), 'sin correo, no');
  cierto(!esAdmin(undefined), 'sin correo tampoco');
});

await prueba('Da igual cómo se escriba el correo: mayúsculas y espacios no abren la puerta', async () => {
  cierto(esAdmin('Quien.Manda@Kallpa.TEST'), 'las mayúsculas no importan');
  cierto(esAdmin('  quien.manda@kallpa.test  '), 'los espacios de los lados tampoco');
  // Y lo que sí tiene que seguir fuera
  cierto(!esAdmin('quien.manda@kallpa.test.evil.com'), 'un correo que lo contiene no entra');
  cierto(!esAdmin('xquien.manda@kallpa.test'), 'ni uno que empieza distinto');
});

await prueba('Sin ADMIN_CORREO configurado no entra NADIE, ni con el correo vacío', async () => {
  /* Es la que más importa: un despliegue al que se le olvidó la variable no puede
   * quedarse con el panel del sistema abierto de par en par. */
  process.env['ADMIN_CORREO'] = '';
  cierto(!esAdmin(''), 'el correo vacío no coincide con la variable vacía');
  cierto(!esAdmin('quien.manda@kallpa.test'), 'ni el que mandaba antes');
  delete process.env['ADMIN_CORREO'];
  cierto(!esAdmin('quien.manda@kallpa.test'), 'sin la variable, tampoco');
  cierto(!esAdmin(''), 'y el vacío sigue sin entrar');
  process.env['ADMIN_CORREO'] = 'quien.manda@kallpa.test';
});

/* ---------- que ninguna consulta se salte la puerta ---------- */

const fuente = readFileSync(join(RAIZ, 'lib/adminServidor.ts'), 'utf8')
  // Sin comentarios: este archivo explica su puerta, y la explicación no es la puerta
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/^\s*\/\/.*$/gm, '');

await prueba('Toda consulta del panel empieza por exigir ser el administrador', async () => {
  /* Está comprobado en el layout, pero el layout se puede olvidar en una ruta nueva y
   * estas consultas miran por encima de TODAS las empresas. Dos veces, a propósito. */
  const cuerpos = fuente.split(/\nexport (?:async )?function /).slice(1);
  cierto(cuerpos.length >= 6, 'se leyeron las funciones del panel: ' + cuerpos.length);

  // Las que no tocan la base y por eso no llevan puerta, cada una por su razón
  const SIN_PUERTA = new Set([
    'esAdmin',      // es la decisión en sí: una función pura sobre un correo
    'adminActual',  // devuelve null en vez de lanzar, para decidir si se pinta un enlace
    'exigirAdmin'   // es la puerta
  ]);

  const sinPuerta: string[] = [];
  for (const cuerpo of cuerpos) {
    const nombre = cuerpo.slice(0, cuerpo.indexOf('(')).trim();
    if (SIN_PUERTA.has(nombre)) continue;
    if (!/exigirAdmin\(\)/.test(cuerpo)) sinPuerta.push(nombre);
  }
  igual(sinPuerta, [], 'consultas del panel que no exigen ser administrador');
});

await prueba('El panel enseña cuentas, no los libros de nadie', async () => {
  /* La línea que no se cruza: administrar la plataforma no es leerle las ventas a una
   * empresa. Si algún día una consulta de aquí pide los renglones de una venta o el
   * nombre de un cliente, esta prueba lo dice. */
  const prohibidos = [
    /prisma\.venta\.findMany[\s\S]{0,400}?select:[\s\S]{0,200}?items/,
    /prisma\.ventaItem\./,
    /prisma\.cliente\.findMany/,
    /prisma\.cuentaPorCobrar\./,
    /prisma\.pago\./
  ];
  const pillados = prohibidos.filter((r) => r.test(fuente)).map((r) => String(r).slice(0, 40));
  igual(pillados, [], 'el panel se está asomando al detalle de una empresa');

  // Y lo que sí puede: contar
  cierto(/_count:/.test(fuente), 'cuenta filas');
  cierto(/groupBy/.test(fuente), 'y agrupa');
});

await prueba('Nada de lo que hace el panel borra una fila', async () => {
  /* «Cambiar de plan nunca debe eliminar información.» El panel mueve de plan; si
   * alguna vez apareciera aquí un delete, sería exactamente lo que no puede pasar. */
  const borra = fuente.match(/prisma\.\w+\.delete\w*\(|deleteMany|\.delete\(/g) || [];
  igual(borra, [], 'el panel del sistema borra filas');
});

await prueba('Mover de plan deja constancia de quién y de qué se cerró', async () => {
  cierto(/cambioSuscripcion\.create/.test(fuente), 'se registra el cambio');
  cierto(/porUsuarioId: yo\.id/.test(fuente), 'con quién lo hizo');
  cierto(/cerrados: cierra/.test(fuente) && /abiertos: abre/.test(fuente), 'y qué se cerró y qué se abrió');
  cierto(/\$transaction/.test(fuente), 'las dos cosas en una transacción, o ninguna');
});

await prueba('Editar un plan olvida la caché, o la página pública mentiría', async () => {
  /* `planes()` cachea. Si se cambia el precio y no se olvida, la página de planes
   * seguiría enseñando el viejo y alguien leería un precio que ya no es. */
  const guardan = fuente.split(/\nexport async function /).slice(1)
    .filter((c) => /prisma\.plan\.update/.test(c));
  cierto(guardan.length >= 2, 'hay funciones que editan un plan: ' + guardan.length);
  const olvidadizas = guardan
    .filter((c) => !/olvidarPlanes\(\)/.test(c))
    .map((c) => c.slice(0, c.indexOf('(')).trim());
  igual(olvidadizas, [], 'editan un plan sin olvidar la caché');
});

await prueba('La ruta del panel contesta «no existe», no «no puedes»', async () => {
  /* Un 403 confirma que hay un panel ahí; un 404 no cuenta nada. */
  const layout = readFileSync(join(RAIZ, 'app/admin/layout.tsx'), 'utf8');
  cierto(/notFound\(\)/.test(layout), 'usa notFound()');
  cierto(!/redirect\(/.test(layout), 'no redirige a ningún sitio que delate el panel');
  cierto(/adminActual\(\)/.test(layout), 'y comprueba quién es en el servidor');
  cierto(/index: false/.test(layout), 'y pide que no lo indexen');
});

await prueba('El correo que manda no viaja al navegador', async () => {
  /* «Nunca expongas claves […] en el frontend.» El correo del administrador es de esa
   * familia: una pantalla de cliente que lo llevara dentro lo estaría publicando en el
   * código que se descarga cualquiera. Quién manda lo decide el servidor y punto. */
  const fs = await import('node:fs');
  const malos: string[] = [];
  const buscar = (dir: string) => {
    for (const e of fs.readdirSync(join(RAIZ, dir), { withFileTypes: true })) {
      if (e.name.startsWith('._') || e.name === 'node_modules') continue;
      const ruta = dir + '/' + e.name;
      if (e.isDirectory()) { buscar(ruta); continue; }
      if (!/\.(tsx|jsx|ts|js)$/.test(e.name)) continue;
      const t = fs.readFileSync(join(RAIZ, ruta), 'utf8');
      if (!/^'use client'|^"use client"/m.test(t)) continue;
      if (/ADMIN_CORREO/.test(t)) malos.push(ruta + ': nombra ADMIN_CORREO');
      if (/lib\/admin(Servidor)?['.]/.test(t)) malos.push(ruta + ': importa el módulo del administrador');
    }
  };
  buscar('app');
  buscar('components');
  igual(malos, [], 'pantallas de cliente que saben quién manda');
});

/* ---------- que las pantallas nuevas no filtren ---------- */

/* El código sin comentarios: lo que se vigila es lo que se ejecuta. Una explicación que
 * nombra `clave` haría pasar una prueba que mira el archivo entero. */
const sinComentarios = (f: string): string =>
  readFileSync(join(RAIZ, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

await prueba('Las consultas nuevas también empiezan por la puerta', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  for (const fn of ['genteDelSistema', 'saludDelSistema']) {
    const i = t.indexOf('export async function ' + fn);
    cierto(i > 0, 'existe ' + fn);
    const cuerpo = t.slice(i, i + 400);
    cierto(/exigirAdmin\(\)/.test(cuerpo), fn + ' no llama a exigirAdmin()');
  }
});

await prueba('La lista de gente no devuelve la huella de la contraseña', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  const i = t.indexOf('export type PersonaDelSistema');
  const tipo = t.slice(i, t.indexOf('}', i));
  for (const prohibido of ['clave', 'google', 'negocio', 'negocios', 'tienda', 'foto']) {
    cierto(!new RegExp('\\b' + prohibido + '\\s*:').test(tipo), 'PersonaDelSistema expone «' + prohibido + '»');
  }
});

await prueba('Y tampoco los trae de la base para nada', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  const i = t.indexOf('export async function genteDelSistema');
  const cuerpo = t.slice(i, t.indexOf('export ', i + 10));
  // `clave` y `google` sí se consultan, pero solo para decir CÓMO entra, nunca su valor
  cierto(/u\.clave \? /.test(cuerpo), 'clave debe usarse solo como sí/no');
  cierto(!/clave: u\.clave/.test(cuerpo), 'la huella de la contraseña sale tal cual');
  cierto(!/google: u\.google/.test(cuerpo), 'el identificador de Google sale tal cual');
  for (const blob of ['negocio:', 'negocios:', 'tienda:']) {
    cierto(!cuerpo.includes(blob + ' true'), 'se consulta el jsonb del negocio: ' + blob);
  }
});

await prueba('La salud del sistema dice si una variable está, nunca cuánto vale', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  const i = t.indexOf('export async function saludDelSistema');
  const cuerpo = t.slice(i, t.length);
  // Lo único que toca el entorno es `hay()`, y devuelve un booleano
  cierto(/const hay = \(k: string\): boolean/.test(cuerpo), 'hay() debe devolver booleano');
  const usos = cuerpo.match(/process\.env\[[^\]]+\]/g) ?? [];
  igual(usos.length, 1, 'el entorno se lee en un solo sitio, dentro de hay(): ' + usos.join(', '));
});

await prueba('Ninguna pantalla del panel imprime una variable de entorno', async () => {
  const fs = await import('node:fs');
  const malas: string[] = [];
  const mirar = (dir: string): void => {
    for (const e of fs.readdirSync(join(RAIZ, dir), { withFileTypes: true })) {
      if (e.name.startsWith('._')) continue;
      if (e.isDirectory()) mirar(dir + '/' + e.name);
      else if (e.name.endsWith('.tsx') && /process\.env/.test(sinComentarios(dir + '/' + e.name))) malas.push(dir + '/' + e.name);
    }
  };
  mirar('app/admin');
  igual(malas, [], 'pantallas que leen el entorno en vez de pedírselo al servidor');
});

/* Lo que se cambia desde el panel se puede rastrear.
 *
 * La tabla `auditoria` llevaba desde el principio en el esquema sin que nadie
 * escribiera en ella: cambiar el precio de un plan, que lo ve cualquiera que entre a
 * /planes, no dejaba ni una línea. Esto evita que vuelva a pasar con lo próximo que se
 * añada: si una función del panel toca la base, o anota o escribe el cambio de
 * suscripción, pero algo tiene que quedar.
 */
await prueba('Lo que el panel cambia en la base deja rastro', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  /* Se corta por `export`, y además por las funciones sueltas, para que un ayudante sin
   * exportar no se cuele en el trozo de la de arriba y le preste su rastro. */
  const trozos = t.split(/\n(?:export )?(?:async )?function /).slice(1);
  const sinRastro: string[] = [];
  for (const z of trozos) {
    const nombre = z.slice(0, z.indexOf('('));
    if (nombre === 'anotar') continue; // es el que anota
    const muta = /prisma\.\w+\.(update|create|delete|updateMany|deleteMany|upsert)/.test(z);
    if (!muta) continue;
    if (!/anotar\(/.test(z) && !/cambioSuscripcion\.create/.test(z)) sinRastro.push(nombre);
  }
  igual(sinRastro, [], 'funciones del panel que cambian la base sin dejar rastro');
});

/* Un apunte que no se pudo escribir no puede tumbar lo que el administrador estaba
 * haciendo: el cambio ya ocurrió, y reventarle la pantalla encima sería peor. */
await prueba('No poder anotar nunca rompe la operación', () => {
  const t = sinComentarios('lib/adminServidor.ts');
  const i = t.indexOf('async function anotar');
  cierto(i > 0, 'existe el que anota');
  const cuerpo = t.slice(i, t.indexOf('\n}', i));
  cierto(/try\s*\{/.test(cuerpo) && /\}\s*catch/.test(cuerpo), 'anotar() debe tragarse su propio fallo');
});

if (guardado === undefined) delete process.env['ADMIN_CORREO'];
else process.env['ADMIN_CORREO'] = guardado;

cerrarCon('panel del sistema');
