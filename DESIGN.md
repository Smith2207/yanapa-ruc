# Design

Registra el sistema visual que ya usa la app. Los valores viven en `app/globals.css`.

## Color
Azul de confianza con grises fríos y turquesa del lago Titicaca como acento. Verde, ámbar y rojo se usan solo para estados (al día, atención, riesgo). Siempre con las variables (`bg-surface`, `text-ink-2`, `bg-brand`), nunca con hexadecimales en los componentes. Modo oscuro propio: lo elige la persona (Claro, Oscuro o Automático, según el dispositivo). Manda `data-tema` en `<html>`, que se pone antes de pintar (`lib/tema.js`).

Gráfico del negocio: ventas `--serie-1` (azul) y compras `--serie-2` (naranja). Solo para esas dos series; los montos van en tinta.

## Tipografía
Bricolage Grotesque para títulos y montos grandes; Atkinson Hyperlegible para todo lo demás (hecha para leer sin esfuerzo). Cifras tabulares. Texto de lectura de hasta 65 caracteres por línea.

## Formas y espacio
Botones y campos con radio 10 px y alto mínimo de 44 px; tarjetas con radio 14 px y borde de 1 px, casi sin sombra. Sin tarjetas dentro de tarjetas.

## Distribución
Celular: una columna y barra de pestañas abajo. Tablet: encabezado en dos columnas. Computadora: panel o controles a la izquierda (5/12) y contenido a la derecha (7/12). `/ia` usa la misma proporción en sus cuatro partes.

## Primero la respuesta
La pregunta y sus botones se ven sin bajar. La animación espera detrás de «Ver un ejemplo». Un resultado empieza por lo que la persona tiene que hacer o pagar; los motivos y las fuentes van después.

## Movimiento
Motion. Comunica estado: el razonamiento avanza paso a paso, el medidor se llena, la pestaña se desliza. Con «reducir movimiento» se muestra el resultado final completo.

## Voz
Cada animación es un cuento corto con personajes (Rosa, Julio), en frases de 12 a 66 letras, para que el texto de abajo entre en dos renglones a 320 px. Cada frase lleva su tono: alegre, sube, cuenta, dato, calma, ojo o cierre. No más de dos frases seguidas con el mismo tono. El texto de abajo sigue a la voz, y todo se entiende sin ella.

## Papel
Al imprimir sale solo la hoja de `lib/papel.js`: fondo blanco, una página si se puede, con fuentes y aviso. No depende del modo oscuro.

## Montos
«S/» y «%» van unidos a su número con un espacio que no se corta. Un monto nunca se recorta ni queda debajo de un botón.

## Evitar
Degradados, brillos, destellos y confeti. Paneles de color en las pantallas del negocio: ahí va un título y los datos.

Barra de color a un lado de una caja, texto con degradado, rótulos pequeños sobre los títulos, números decorativos (01, 02), emojis como íconos (usar Lucide), cifras sin fuente.
