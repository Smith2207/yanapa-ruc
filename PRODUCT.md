# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Emprendedores persona natural de Puno y Juliaca (bodega, puesto de mercado, artesanía, ventas por redes) que usan el celular con datos móviles. Entran cuando van a sacar su RUC, cuando sus ventas crecen o cuando un cliente les pide factura. Segundo público: quien evalúa el proyecto (curso EST331, Inteligencia Artificial), que necesita ver cómo decide el sistema.

## Product Purpose
Decir qué régimen tributario corresponde, qué comprobantes emitir, cuándo declarar y qué tan cerca se está del límite, siempre con la regla y la fuente de SUNAT a la vista. Funciona bien si la persona entiende la respuesta sin ayuda.

## Positioning
Un sistema, no una guía: orienta y además lleva las cuentas. Cada respuesta se puede seguir hasta la norma: sistema experto y lógica difusa con código propio, no un modelo que redacta. Si no hay documento que calce, dice que no sabe.

## Operating Context
- App: celular, una mano, con internet. Yanapa funciona en línea: sin conexión, no abre.
- `/ia`: proyector o laptop en clase, y celular del que pregunta. Debe funcionar sin internet.

## Capabilities and Constraints
Un solo producto con dos partes, y así se presenta en la entrada:
- **Para saber qué te toca** (gratis, sin cuenta): Mi régimen, Mis fechas, Mis ingresos, Mi límite y Mis dudas. No pide RUC ni DNI: solo el último número, para las fechas.
- **Para llevar tu negocio** (con cuenta gratis), en una barra lateral por grupos: Mi negocio (Inicio, Ventas, Compras y gastos, Productos), Impuestos (Mi declaración, Mis fechas, Mi límite, Mis otros ingresos), Ver (Reportes y libros, Tu IA) y Ajustes (Mi perfil, Datos del negocio, Mi cartera, Planes). «Mirar un ejemplo» lo abre con datos inventados que nunca se guardan.

Los seis videos van primero: en la entrada, como lista, y arriba de cada ayuda.

- Nunca pide ni guarda la Clave SOL. No guarda preguntas.
- La cuenta se crea confirmando el correo con un enlace, o con Google. Guarda nombre, correo, celular y foto (si los pone), y su negocio: RUC, clientes, productos, ventas, compras e impuestos.
- Sin cuenta, los datos del negocio no salen del dispositivo, y ahí se guardan solo si la persona marca «Recordar».
- Boletas y facturas: **de prueba**. Se ven, se imprimen y se anotan, pero no se envían a SUNAT. Siempre lo dicen, en pantalla, en papel y al compartir.
- Prepara la declaración del mes, pero no la presenta. «Que se presente sola» es una simulación: no se conecta con SUNAT ni marca el mes como declarado.
- Contabilidad: ganancia del mes y del año, caja, y los libros (Registro de Ventas, Registro de Compras y Libro Diario) con cuáles le tocan según su régimen e ingresos. Son borradores para su contador y se descargan en Excel; aquí no se presentan al SIRE ni al PLE.
- Reglas de contador que el sistema aplica solo: bancarización (factura de S/ 2 000 o más pagada en efectivo), detracción en servicios de más de S/ 700, gasto sin comprobante y gastos fijos que se anotan solos.
- «Tu contador» anota solo con un sí de la persona. Aprende de sus anotaciones, en su dispositivo. No es un modelo que redacta.
- Los textos con datos de la persona solo los lee una voz instalada en el dispositivo.
- Ningún monto, tasa ni fecha sin fuente oficial. Las reglas viven en `data/reglas.json` con su norma.
- Términos: Nuevo RUS, RER, RMT, Régimen General, comprobante, período, UIT.
- Panel del sistema: solo para el correo de `ADMIN_CORREO`, comprobado en el servidor. Cuentas, avisos enviados, votos y el resumen del negocio de cada cuenta, para dar soporte y borrar cuentas a pedido. Para cualquier otra cuenta, esa dirección contesta 404.
- Pendiente: entrevistas a 5 emprendedores (RNF-03). No inventar sus resultados.

## Brand Commitments
Nombre Yanapa RUC («yanapa» es ayuda en quechua y aimara). Logo de escalones. Aviso fijo: «Es una orientación, la decisión es tuya o de tu contador.» Tono cercano, de tú, castellano simple.

## Evidence on Hand
- `data/casos.json`: casos con respuesta conocida. `tests/run-tests.js`: pruebas. `/ia` las corre en vivo.
- `/api/opinion`: votos reales acumulados.
- No hay testimonios ni cifras de usuarios: no mostrarlos hasta tenerlos.

## Product Principles
1. La orientación es gratis y completa; la contabilidad es la otra mitad del mismo sistema, para quien la quiera.
2. Mostrar la regla antes que pedir confianza.
3. Decir «no sé» antes que adivinar.
4. Menos texto: una idea por pantalla.

## Accessibility & Inclusion
WCAG AA en claro y oscuro (lo mide una prueba), teclado completo, respeta «reducir movimiento», voz opcional.
