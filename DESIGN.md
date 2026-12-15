# Design

Registra el sistema visual que ya usa la app. Los valores viven en `app/globals.css`.

## Color
Azul de confianza con grises fríos y turquesa del lago Titicaca como acento. Verde, ámbar y rojo se usan solo para estados (al día, atención, riesgo). Siempre con las variables (`bg-surface`, `text-ink-2`, `bg-brand`), nunca con hexadecimales en los componentes. Modo oscuro propio según el dispositivo.

## Tipografía
Bricolage Grotesque para títulos y montos grandes; Atkinson Hyperlegible para todo lo demás (hecha para leer sin esfuerzo). Cifras tabulares. Texto de lectura de hasta 65 caracteres por línea.

## Formas y espacio
Botones y campos con radio 16 px y alto mínimo de 44 px; tarjetas con radio 24 px y borde de 1 px. Sin tarjetas dentro de tarjetas.

## Distribución
Celular: una columna y barra de pestañas abajo. Tablet: encabezado en dos columnas. Computadora: panel o controles a la izquierda (5/12) y contenido a la derecha (7/12). `/ia` usa la misma proporción en sus cuatro partes.

## Movimiento
Motion. Comunica estado: el razonamiento avanza paso a paso, el medidor se llena, la pestaña se desliza. Con «reducir movimiento» se muestra el resultado final completo.

## Evitar
Barra de color a un lado de una caja, texto con degradado, rótulos pequeños sobre los títulos, números decorativos (01, 02), emojis como íconos (usar Lucide), cifras sin fuente.
