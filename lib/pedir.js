// Llamadas al servidor de Yanapa (avisos y cuenta). Siempre devuelve { ok, ... }, nunca lanza un error.
const ERRORES = {
  datos: 'Revisa lo que escribiste.', limite: 'Ya pediste varios correos hoy. Prueba mañana.', google: 'Google no confirmó tu cuenta. Prueba otra vez.', usaclave: 'Ese correo ya tiene una cuenta. Entra con tu contraseña.',
  clave: 'El correo o la contraseña no coinciden.', facil: 'Esa contraseña es muy fácil. Usa 8 letras o números, o más.', intentos: 'Muchos intentos por hoy. Toca «Olvidé mi contraseña» para crear una nueva.',
  enlace: 'Este enlace ya se usó o venció. Pide uno nuevo.', slug: 'Ese nombre no vale. Usa letras, números y guiones.', ocupado: 'Ese nombre ya está tomado. Prueba con otro.', plan: 'Tu plan todavía no abre eso.',
  dominio: 'Ese dominio no se entiende. Escríbelo como tunegocio.com.', repetido: 'Ya lo pediste: está en la cola.', limite: 'Ya pediste varios dominios. Espera a que los revisemos.', sesion: 'Tu sesión terminó. Entra otra vez.',
  apagado: 'Los correos todavía no están activos. Prueba más adelante.', servicio: 'No se pudo. Prueba en un momento.', red: 'Sin conexión. Prueba cuando tengas señal.'
};

export async function pedir(ruta, cuerpo, metodo = 'POST') {
  try {
    const body = cuerpo && JSON.stringify(cuerpo);
    const r = await fetch(ruta, cuerpo ? { method: metodo, headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60000 } : {}); // keepalive: termina aunque se cierre la página
    const x = await r.json().catch(() => ({ ok: false, error: 'servicio' }));
    return x.ok ? x : { ...x, ok: false, texto: ERRORES[x.error] || ERRORES.servicio };
  } catch {
    return { ok: false, error: 'red', texto: ERRORES.red };
  }
}
