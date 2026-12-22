# Desplegar KALLPA en Vercel

Escrito después de probar cada cosa, no de memoria. Lo que aquí dice «falla» es porque
falló de verdad al comprobarlo.

## El orden importa: variables primero, despliegue después

**Pon las variables ANTES del primer despliegue.** Sin `DATABASE_URL`, el build no es que
arranque mal: no compila. Falla recogiendo la configuración de `/api/tienda` con
`Error: Falta DATABASE_URL`. Es a propósito —mejor caerse que publicar algo roto— pero
significa que un proyecto recién conectado y sin variables da un build fallido.

## Las que no pueden faltar

| variable | qué pasa si falta |
|---|---|
| `DATABASE_URL` | el build no compila |
| `DATABASE_URL_UNPOOLED` | la conexión directa de Neon, para migraciones |
| `CRON_SECRET` | **nadie puede entrar**: con esto se firman las sesiones |
| `GMAIL_USER` + `GMAIL_APP_PASSWORD` | nadie puede confirmar su cuenta: no salen correos |
| `ADMIN_CORREO` | el panel del sistema queda cerrado para todos, a propósito |

`CRON_SECRET` sorprende: por el nombre parece cosa de tareas programadas, pero
`lib/servidor.js` lo usa como clave HMAC de las cookies de sesión. Sin él, entrar no
funciona aunque la contraseña sea correcta.

`ADMIN_CORREO` falla cerrado por diseño: sin la variable no entra nadie, ni siquiera tú.
Ponla con tu correo o no podrás tocar planes ni precios en producción.

## Las opcionales, y por qué están vacías

`IA_PROVEEDOR`, `IA_API_KEY`, `EMBEDDINGS_MODELO`: no hay ningún proveedor conectado. El
asistente responde solo con documentos citados, que no necesita modelo. Déjalas vacías
hasta que decidas contratar uno; el código ya dice la verdad sobre que no hay ninguno.

`DOMINIOS_PRINCIPALES` y `DOMINIO_TIENDAS`: solo si le pones un dominio propio a la
plataforma. **Léete la sección siguiente antes de añadir un dominio en Vercel.**

`NEXT_PUBLIC_GOOGLE_CLIENT_ID`: solo si quieres el botón de entrar con Google.

## Si le añades un dominio propio

El proxy manda cualquier `*.vercel.app` derecho a la plataforma, así que
`yanapa-ruc.vercel.app` funciona sin configurar nada.

Pero un host que no reconoce lo trataba como el dominio de la tienda de alguien y lo
reescribía a `tienda/_dominio/<host>`, **una página que nunca se construyó**: el día que
pusieras `kallpa.pe` en Vercel sin configurar `DOMINIOS_PRINCIPALES`, la portada, el panel
y todas las tiendas daban 404 a la vez. Ya no: mientras el módulo de dominio propio no
exista, un host desconocido entra a la plataforma. Hay una prueba que lo vigila.

Aun así, cuando pongas un dominio, añádelo a `DOMINIOS_PRINCIPALES`.

## El cliente de Prisma

`lib/generado/` está en `.gitignore`, así que el checkout de Vercel no lo trae y
`next build` no lo genera solo: el primer despliegue fallaba con
`Module not found: Can't resolve './generado/prisma/client.ts'`.

Resuelto con `"postinstall": "prisma generate"` en `package.json`. Comprobado borrando la
carpeta y repitiendo la cadena entera: instala, genera, compila.

## Antes de abrirlo a gente de verdad

1. **Rota la contraseña de Neon.** Se imprimió entera en la salida de un error de Prisma
   durante el desarrollo. No está en git —el historial se revisó— pero quedó expuesta.
2. **No hay cobros.** No hay proveedor de pagos conectado. Los planes se muestran y se
   asignan a mano desde `/admin/planes`, pero no se cobra nada. Esto es deliberado:
   fingir un cobro habría sido peor.
3. **La base ya está al día**: migraciones 001–012 aplicadas y el corpus del asistente
   indexado (15 documentos, 30 fragmentos).

## Lo que todavía no está construido

- La pantalla para administrar tu tienda desde el panel (la tienda pública sí funciona).
- Pedidos desde la tienda, cotizaciones, varios almacenes, despachos, acceso para el
  contador y dominio propio. En `/planes` salen marcados con un reloj y con el aviso de
  cuántos no se pueden abrir todavía.
- El modo general del asistente, que necesita un proveedor de IA.
