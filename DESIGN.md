# Design

Registra el sistema visual que ya usa la app. Los valores viven en `app/globals.css`.

## Color
Verde lago, por el Titicaca, sobre un fondo verde muy claro y tarjetas blancas. Es el único color de acción. El magenta del awayo queda para el foco del teclado y acentos puntuales. Verde oliva, ámbar y rojo se usan solo para estados (al día, atención, riesgo). Siempre con las variables (`bg-surface`, `text-ink-2`, `bg-brand`), nunca con hexadecimales en los componentes; los videos (`components/Clips.jsx`) y el logo llevan los suyos. Modo oscuro propio: manda `data-tema` en `<html>`, que se pone antes de pintar (`lib/tema.js`).

Gráfico del negocio: ventas `--serie-1` (verde lago) y compras `--serie-2` (naranja). Solo para esas dos series; los montos van en tinta.

## Tipografía
Bricolage Grotesque para títulos y montos grandes; Atkinson Hyperlegible para todo lo demás (hecha para leer sin esfuerzo). Cifras tabulares. Texto de lectura de hasta 65 caracteres por línea.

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
