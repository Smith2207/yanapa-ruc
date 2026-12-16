import { Y } from './datos';

export const MESES = Y.MESES;
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];

export const pad = (n) => (n < 10 ? '0' : '') + n;
export const soles = Y.soles;
export const miles = (n) => Y.miles(n);

export function hoyISO() {
  const d = new Date();
  return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
}
export function ahoraUTC() {
  const d = new Date();
  return d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()) + 'T' + pad(d.getUTCHours()) + pad(d.getUTCMinutes()) + pad(d.getUTCSeconds()) + 'Z';
}
export const partes = (iso) => iso.split('-').map(Number);
export const fechaLarga = Y.fechaLarga;
export const fechaSinAnio = (iso) => fechaLarga(iso).replace(/ de \d{4}$/, ''); // martes 22 de diciembre
export const fechaCorta = (iso) => fechaLarga(iso).replace(/^\S+ /, ''); // 22 de diciembre de 2026
export function diasEntre(a, b) {
  const pa = partes(a), pb = partes(b);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
export const cuando = (dias) => (dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : 'Vence en ' + dias + ' días');

export const numero = Y.leerNumero;

export const claveMes = (iso) => iso.slice(0, 7);
export function mesAnterior(clave) {
  const p = clave.split('-').map(Number);
  return p[1] === 1 ? p[0] - 1 + '-12' : p[0] + '-' + pad(p[1] - 1);
}
export function nombrePeriodo(clave) {
  const p = clave.split('-').map(Number);
  return MESES[p[1] - 1] + ' de ' + p[0];
}

export const nombreMes = (clave) => MESES[Number(clave.slice(5)) - 1];
export const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
export const hace = (dias) => 'hace ' + dias + (dias === 1 ? ' día' : ' días');

// Archivo generado en el dispositivo (calendario, Excel): nunca pasa por un servidor
export function descargar(nombre, texto, tipo) {
  const blob = new Blob([texto], { type: tipo });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 800);
}

export async function copiar(texto) {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch (e) {
    const t = document.createElement('textarea');
    t.value = texto;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (e2) { ok = false; }
    t.remove();
    return ok;
  }
}
