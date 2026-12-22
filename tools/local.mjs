/* Yanapa RUC en tu computadora, sin tocar internet: npm run local
 * Usa su propia base de datos (en ~/.yanapa-local) y no manda correos de verdad: se ven en http://localhost:3101
 * No usa la base de Neon ni el Gmail de .env.local, aunque estén puestos. */
import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), APP = 3100, CORREOS = 3101, BASE = 54329, SMTP = 2525;
const casa = path.join(os.homedir(), '.yanapa-local');
mkdirSync(casa, { recursive: true });

// La base: las mismas migraciones que en internet, una vez cada una
const db = await PGlite.create(path.join(casa, 'base'));
await db.exec('CREATE TABLE IF NOT EXISTS migraciones (nombre text PRIMARY KEY)');
const hechas = new Set((await db.query('SELECT nombre FROM migraciones')).rows.map((r) => r.nombre));
const dir = path.join(RAIZ, 'db', 'migraciones');
/* Las tablas que no llegaron a crearse porque su migración se saltó. Una migración
 * posterior que toque una de ellas falla con «no existe», y eso no es culpa suya: es la
 * consecuencia de haber saltado la anterior. Se mira qué tabla nombra el error, no se
 * tragan los fallos a ciegas. (Añadirle una columna a `fragmentos_sunat`, que vive en la
 * migración de pgvector, tumbaba `npm run local` entero.) */
const sinCrear = new Set();
for (const f of readdirSync(dir).filter((x) => x.endsWith('.sql') && !x.startsWith('._')).sort()) {
  if (hechas.has(f)) continue;
  const sql = readFileSync(path.join(dir, f), 'utf8');
  try {
    await db.exec(sql);
    await db.query('INSERT INTO migraciones (nombre) VALUES ($1)', [f]);
  } catch (e) {
    // pglite no trae todas las extensiones de Neon (pgvector, por ejemplo). Lo que
    // dependa de una extensión que falte se salta aquí y se aplica igual en Neon:
    // así trabajar en la computadora nunca se cae por algo que allá sí existe.
    if (/extension "\w+" is not available/.test(e.message)) {
      for (const m of sql.matchAll(/CREATE TABLE (?:IF NOT EXISTS )?"?(\w+)"?/gi)) sinCrear.add(m[1].toLowerCase());
      console.log('saltada en local (necesita una extensión que pglite no trae):', f, '→', e.message);
      continue;
    }
    const falta = /relation "(\w+)" does not exist/.exec(e.message);
    if (falta && sinCrear.has(falta[1].toLowerCase())) {
      console.log('saltada en local (toca una tabla de una migración saltada):', f);
      continue;
    }
    console.error('La migración', f, 'falló:', e.message);
    throw e;
  }
}
await new PGLiteSocketServer({ db, port: BASE, host: '127.0.0.1', maxConnections: 20 }).start();

// El correo: se queda en la memoria de este programa
const correos = [];
const legible = (x) => {
  const t = x.slice(x.indexOf('text/plain')), cuerpo = t.slice(t.indexOf('\r\n\r\n') + 4, t.indexOf('\r\n--'));
  const limpio = /quoted-printable/i.test(t.slice(0, 200)) ? cuerpo.replace(/=\r\n/g, '').replace(/((?:=[0-9A-F]{2})+)/g, (q) => Buffer.from(q.replace(/=/g, ''), 'hex').toString()) : /base64/i.test(t.slice(0, 200)) ? Buffer.from(cuerpo, 'base64').toString() : cuerpo;
  return { para: /^To: (.*)$/m.exec(x)?.[1] || '', hora: new Date().toLocaleTimeString('es-PE'), texto: limpio.trim() };
};
net.createServer((s) => {
  let buf = '', datos = false;
  s.write('220 local\r\n');
  s.on('error', () => {});
  s.on('data', (d) => {
    buf += d;
    for (;;) {
      if (datos) { const i = buf.indexOf('\r\n.\r\n'); if (i < 0) return; correos.unshift(legible(buf.slice(0, i))); buf = buf.slice(i + 5); datos = false; s.write('250 ok\r\n'); continue; }
      const i = buf.indexOf('\r\n');
      if (i < 0) return;
      const l = buf.slice(0, i).toUpperCase();
      buf = buf.slice(i + 2);
      if (l === 'DATA') { datos = true; s.write('354 ok\r\n'); } else if (l === 'QUIT') { s.write('221 ok\r\n'); s.end(); } else s.write('250 ok\r\n');
    }
  });
}).listen(SMTP, '127.0.0.1');

const html = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
http.createServer((_, r) => {
  r.setHeader('Content-Type', 'text/html; charset=utf-8');
  r.end('<!doctype html><html lang="es"><meta name="viewport" content="width=device-width"><meta http-equiv="refresh" content="4"><title>Correos de prueba</title><body style="font:17px/1.5 system-ui;max-width:640px;margin:32px auto;padding:0 16px"><h1>Correos de prueba</h1><p>Aquí llegan los correos que Yanapa mandaría. No salen de tu computadora.</p>'
    + (correos.map((c) => '<article style="border:1px solid #ccc;border-radius:10px;padding:16px;margin:16px 0"><b>' + html(c.para) + '</b> · ' + c.hora + '<pre style="white-space:pre-wrap;font:inherit;overflow-wrap:anywhere">' + html(c.texto).replace(/https?:\/\/[^\s]+/g, (u) => '<a href="' + u + '" target="_blank">' + u + '</a>') + '</pre></article>').join('') || '<p>Todavía no hay ninguno.</p>'));
}).listen(CORREOS, '127.0.0.1');

const env = { ...process.env, DATABASE_URL: `postgres://postgres:postgres@127.0.0.1:${BASE}/postgres?sslmode=disable`, CRON_SECRET: 'solo-en-esta-computadora', CORREO_SMTP: `smtp://127.0.0.1:${SMTP}`, GMAIL_USER: '', GMAIL_APP_PASSWORD: '' };
const next = path.join(RAIZ, 'node_modules', 'next', 'dist', 'bin', 'next');
if (spawnSync(process.execPath, [next, 'build'], { cwd: RAIZ, env, stdio: 'inherit' }).status) process.exit(1);
const app = spawn(process.execPath, [next, 'start', '-p', String(APP), '-H', '127.0.0.1'], { cwd: RAIZ, env, stdio: ['ignore', 'ignore', 'inherit'] });
console.log(`\nYanapa RUC:  http://localhost:${APP}\nCorreos:     http://localhost:${CORREOS}\nPara apagarlo: Control + C\n`);
const salir = async () => { app.kill(); await db.close().catch(() => {}); process.exit(0); };
process.on('SIGINT', salir);
process.on('SIGTERM', salir);
app.on('exit', salir);
