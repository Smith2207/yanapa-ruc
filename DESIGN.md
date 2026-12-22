# Design

Registra el sistema visual que ya usa la app. Los valores viven en `app/globals.css`.

## Color
Azul noche (`#101C2C`) sobre blanco humo (`#F4F6F8`), con tarjetas blancas y pizarra (`#26384B`) para el segundo nivel. El azul noche es el único color de acción. El dorado (`#D5A85D`) es de realce, no de acción: para el foco del teclado y el texto de acento va su versión oscura (`--accent`), que sí alcanza contraste; el dorado puro vive en `--dorado`. Verde, ámbar y rojo se usan solo para estados (al día, atención, riesgo). Siempre con las variables (`bg-surface`, `text-ink-2`, `bg-brand`), nunca con hexadecimales en los componentes; los videos (`components/Clips.jsx`) y el logo llevan los suyos. Los literales de la marca, para el manifiesto y el `themeColor`, están en `lib/marca.ts`.

Modo oscuro propio: manda `data-tema` en `<html>`, que se pone antes de pintar (`lib/tema.js`). En oscuro el azul noche pasa a ser la tarjeta y la acción pasa a dorado.

Gráfico del negocio: ventas `--serie-1` (azul) y compras `--serie-2` (dorado oscuro). Se distinguen por tono y por claridad, no solo por color. Solo para esas dos series; los montos van en tinta.

## Tipografía
Manrope para títulos y montos grandes; Inter para todo lo demás. Las sirve la propia app (`next/font` las descarga en el build): ninguna petición sale a un CDN, y la CSP lo fija con `font-src 'self'`. Cifras tabulares. Texto de lectura de hasta 65 caracteres por línea.

Antes la lectura iba en Atkinson Hyperlegible, elegida porque está hecha para leer con menos esfuerzo —importa, con este público—. El archivo sigue en `app/fonts` y volver es una línea en `app/layout.jsx`.

## Formas y espacio
Botones en píldora, campos con radio 16 px y alto mínimo de 44 px; tarjetas con radio 24 px, sin borde ni sombra: las separa el fondo. Sin tarjetas dentro de tarjetas.

## Distribución
Dos lugares distintos, cada uno con su navegación:

- **La página abierta** (sin cuenta): menú arriba con cinco entradas, y en el celular la barra de abajo. Es un sitio de ayuda, no un panel.
- **El sistema** (con negocio): barra lateral a la izquierda en computadora, con las pantallas por grupos —Mi negocio, Impuestos, Ver, Ajustes, y Sistema para quien lo administra— y el contenido a la derecha. Arriba de todo, «Nueva venta». En el celular, cuatro abajo (Inicio, Ventas, Compras, Mi declaración) y el resto en «Más».

Dentro de una pantalla: arriba el total y lo que se hace, abajo la lista (8/12) y lo secundario (4/12). En el panel del sistema, sus tres vistas van también al costado.

Mi perfil y los datos del negocio son dos pantallas, no una: quién eres no es lo mismo que qué vendes.

El inicio del negocio responde en orden: qué pago y hasta cuándo (lo único con color fuerte), cuánto me queda, qué tengo pendiente, cuánta plata hay y qué hizo solo el contador.

## Videos
Van primero en cada ayuda y en la página de entrada, donde están los seis. Empiezan sin voz. No se quitan: son parte del producto.

## Movimiento
Motion. Comunica estado: el razonamiento avanza paso a paso, el medidor se llena, la pestaña se desliza. Con «reducir movimiento» se muestra el resultado final completo.

## Voz
Cada animación es un cuento corto con personajes (Rosa, Julio), en frases de 12 a 66 letras, para que el texto de abajo entre en dos renglones a 320 px. Cada frase lleva su tono: alegre, sube, cuenta, dato, calma, ojo o cierre. No más de dos frases seguidas con el mismo tono. El texto de abajo sigue a la voz, y todo se entiende sin ella.

## Papel
Al imprimir sale solo la hoja de `lib/papel.js`: fondo blanco, una página si se puede, con fuentes y aviso. No depende del modo oscuro.

## Montos
«S/» y «%» van unidos a su número con un espacio que no se corta. Un monto nunca se recorta ni queda debajo de un botón.

## Evitar
Degradados, brillos, destellos y confeti. Más de un panel de color por pantalla en el negocio.

Barra de color a un lado de una caja, texto con degradado, rótulos pequeños sobre los títulos, números decorativos (01, 02), emojis como íconos (usar Lucide), cifras sin fuente.
