// Llamadas al servidor de Yanapa (avisos y cuenta del asesor). Siempre devuelve { ok, ... }, nunca lanza un error.
const ERRORES = {
  datos: 'Revisa lo que escribiste.', limite: 'Ya pediste varios correos hoy. Prueba mañana.', codigo: 'Ese código no es o ya venció.',
  enlace: 'Este enlace ya venció. Pide uno nuevo.', sesion: 'Tu sesión terminó. Entra otra vez.',
  apagado: 'Los correos todavía no están activos. Prueba más adelante.', servicio: 'No se pudo. Prueba en un momento.', red: 'Sin conexión. Prueba cuando tengas señal.'
};

export async function pedir(ruta, cuerpo, metodo = 'POST') {
  try {
    const r = await fetch(ruta, cuerpo ? { method: metodo, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) } : {});
    const x = await r.json().catch(() => ({ ok: false, error: 'servicio' }));
    return x.ok ? x : { ok: false, error: x.error, texto: ERRORES[x.error] || ERRORES.servicio };
  } catch {
    return { ok: false, error: 'red', texto: ERRORES.red };
  }
}
