# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Emprendedores persona natural de Puno y Juliaca (bodega, puesto de mercado, artesanía, ventas por redes) que usan el celular con datos móviles. Entran cuando van a sacar su RUC, cuando sus ventas crecen o cuando un cliente les pide factura. Segundo público: quien evalúa el proyecto (curso EST331, Inteligencia Artificial), que necesita ver cómo decide el sistema.

## Product Purpose
Decir qué régimen tributario corresponde, qué comprobantes emitir, cuándo declarar y qué tan cerca se está del límite, siempre con la regla y la fuente de SUNAT a la vista. Funciona bien si la persona entiende la respuesta sin ayuda.

## Positioning
Cada respuesta se puede seguir hasta la norma: un sistema experto y lógica difusa con código propio, no un modelo que redacta. Si no hay documento que calce, dice que no sabe.

## Operating Context
- App: celular, una mano, a veces sin señal.
- `/ia`: proyector o laptop en clase, y celular del que pregunta. Debe funcionar sin internet.

## Capabilities and Constraints
Dos lugares, cada uno con su menú:
- **La página, gratis y sin cuenta:** Inicio, Mi régimen, Fechas y Preguntar. No pide RUC ni DNI: solo el último número, para las fechas.
- **El sistema, con cuenta:** Inicio, Ventas, Compras, Productos e Impuestos, más «Tu contador» y «Tu cuenta» arriba. «Mirar un ejemplo» lo abre con datos inventados que nunca se guardan.

- Nunca pide ni guarda la Clave SOL. No guarda preguntas.
- La cuenta se crea confirmando el correo con un enlace, o con Google. Guarda nombre, correo, celular y foto (si los pone), y su negocio: RUC, clientes, productos, ventas, compras e impuestos.
- Sin cuenta, los datos del negocio no salen del dispositivo, y ahí se guardan solo si la persona marca «Recordar».
- Boletas y facturas: **de prueba**. Se ven, se imprimen y se anotan, pero no se envían a SUNAT. Siempre lo dicen, en pantalla, en papel y al compartir.
- Prepara la declaración del mes, pero no la presenta. «Que se presente sola» es una simulación: no se conecta con SUNAT ni marca el mes como declarado.
- «Tu contador» anota solo con un sí de la persona. Aprende de sus anotaciones, en su dispositivo. No es un modelo que redacta.
- Los textos con datos de la persona solo los lee una voz instalada en el dispositivo.
- Ningún monto, tasa ni fecha sin fuente oficial. Las reglas viven en `data/reglas.json` con su norma.
- Términos: Nuevo RUS, RER, RMT, Régimen General, comprobante, período, UIT.
- Pendiente: entrevistas a 5 emprendedores (RNF-03). No inventar sus resultados.

## Brand Commitments
Nombre Yanapa RUC («yanapa» es ayuda en quechua y aimara). Logo de escalones. Aviso fijo: «Es una orientación, la decisión es tuya o de tu contador.» Tono cercano, de tú, castellano simple.

## Evidence on Hand
- `data/casos.json`: casos con respuesta conocida. `tests/run-tests.js`: pruebas. `/ia` las corre en vivo.
- `/api/opinion`: votos reales acumulados.
- No hay testimonios ni cifras de usuarios: no mostrarlos hasta tenerlos.

## Product Principles
1. La ayuda es gratis y completa; el contador virtual es aparte, para quien lo quiera.
2. Mostrar la regla antes que pedir confianza.
3. Decir «no sé» antes que adivinar.
4. Menos texto: una idea por pantalla.

## Accessibility & Inclusion
WCAG AA en claro y oscuro (lo mide una prueba), teclado completo, respeta «reducir movimiento», voz opcional.
