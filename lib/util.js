import { Y } from './datos';

export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'setiembre', 'octubre', 'noviembre', 'diciembre'];
export const MESES_CORTOS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'];
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

export const pad = (n) => (n < 10 ? '0' : '') + n;
export const soles = (n) => 'S/ ' + Y.miles(Math.round(n));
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
export function fechaLarga(iso) {
  const p = partes(iso);
  const d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return DIAS[d.getUTCDay()] + ' ' + p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
}
export const fechaSinAnio = (iso) => fechaLarga(iso).replace(/ de \d{4}$/, '');
export function fechaCorta(iso) {
  const p = partes(iso);
  return p[2] + ' de ' + MESES[p[1] - 1] + ' de ' + p[0];
}
export function diasEntre(a, b) {
  const pa = partes(a), pb = partes(b);
  return Math.round((Date.UTC(pb[0], pb[1] - 1, pb[2]) - Date.UTC(pa[0], pa[1] - 1, pa[2])) / 86400000);
}
export const cuando = (dias) => (dias === 0 ? 'Vence hoy' : dias === 1 ? 'Vence mañana' : 'Vence en ' + dias + ' días');

export function numero(texto, negativo) {
  const t = String(texto ?? '').replace(/\s/g, '').replace(',', '.');
  const re = negativo ? /^-?\d+(\.\d+)?$/ : /^\d+(\.\d+)?$/;
  return re.test(t) ? parseFloat(t) : null;
}

export const claveMes = (iso) => iso.slice(0, 7);
export function mesAnterior(clave) {
  const p = clave.split('-').map(Number);
  return p[1] === 1 ? p[0] - 1 + '-12' : p[0] + '-' + pad(p[1] - 1);
}
export function nombrePeriodo(clave) {
  const p = clave.split('-').map(Number);
  return MESES[p[1] - 1] + ' de ' + p[0];
}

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

// "S/ 8 000" se lee mal en voz alta; se convierte a "8 000 soles"
export function paraVoz(t) {
  return String(t)
    .replace(/S\/\s?([\d  ]*\d(?:,\d+)?)/g, '$1 soles')
    .replace(/ /g, ' ')
    .replace(/ ?%/g, ' por ciento')
    .replace(/\bNRUS\b/g, 'Nuevo RUS');
}

// Elige la voz más natural que tenga el dispositivo (voces "Natural", "Premium", de Google o Siri),
// de preferencia de Perú o Latinoamérica, y evita las voces de efecto (robot, susurro, etc.).
const VOCES_RARAS = /eddy|flo\b|grandma|grandpa|rocko|reed|sandy|shelley|albert|bad news|bells|boing|bubbles|cellos|jester|organ|trinoids|whisper|zarvox|superstar|wobble|bahh|junior|ralph|fred|kathy|good news|hysterical|deranged|pipe/i;
export function puntajeVoz(v) {
  const n = v.name || '', l = (v.lang || '').replace('_', '-');
  if (!/^es/i.test(l)) return -1;
  let p = 0;
  if (/es-PE/i.test(l)) p += 40;
  else if (/es-(419|MX|US|CO|AR|CL|EC|BO|VE|UY|PY|CR|GT|HN|NI|PA|SV|DO|PR|CU)/i.test(l)) p += 30;
  else p += 10;
  if (/natural|neural/i.test(n)) p += 60;
  if (/online|premium|enhanced|mejorada|siri/i.test(n)) p += 40;
  if (/google/i.test(n)) p += 35;
  if (/camila|dalia|paloma|paulina|elvira|m[oó]nica|marisol|sabina|helena|lupe|pen[eé]lope|ximena|salom[eé]|catalina|elena/i.test(n)) p += 10;
  if (VOCES_RARAS.test(n)) p -= 100;
  if (v.localService === false) p += 5;
  return p;
}
export function mejorVoz() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
  const vs = window.speechSynthesis.getVoices().filter((v) => puntajeVoz(v) >= 0);
  vs.sort((a, b) => puntajeVoz(b) - puntajeVoz(a));
  return vs[0] || null;
}
// Habla con tono alegre: un poco más agudo y ágil que la voz normal
export function decir(texto, { alTerminar, alegre = true } = {}) {
  const s = window.speechSynthesis;
  s.cancel();
  const u = new SpeechSynthesisUtterance(paraVoz(texto));
  const v = mejorVoz();
  if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'es-PE';
  u.rate = alegre ? 1.04 : 0.96;
  u.pitch = alegre ? 1.12 : 1;
  if (alTerminar) u.onend = u.onerror = alTerminar;
  s.speak(u);
  return u;
}
