#!/usr/bin/env node
/* Servidor local mínimo para probar Yanapa RUC (el service worker y fetch necesitan http, no file://).
 * Uso: node tools/servir.js [puerto]
 */
'use strict';
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.join(__dirname, '..');
const PUERTO = Number(process.env.PORT) || Number(process.argv[2]) || 8765;
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml'
};

http.createServer((req, res) => {
  let ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (ruta.endsWith('/')) ruta += 'index.html';
  const archivo = path.join(RAIZ, path.normalize(ruta));
  if (!archivo.startsWith(RAIZ + path.sep) || /(^|\/)(\.|tests|tools)/.test(path.relative(RAIZ, archivo))) {
    res.writeHead(404); return res.end('No encontrado');
  }
  fs.readFile(archivo, (err, datos) => {
    if (err) { res.writeHead(404); return res.end('No encontrado'); }
    res.writeHead(200, { 'Content-Type': TIPOS[path.extname(archivo)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(datos);
  });
}).listen(PUERTO, '127.0.0.1', () => console.log('Yanapa RUC en http://127.0.0.1:' + PUERTO));
