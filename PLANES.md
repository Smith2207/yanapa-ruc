# Yanapa RUC: niveles y modelo de suscripción (hipótesis para validar)

> Estado: **propuesta, sin cobros ni cuentas en la app.** Hoy todo es gratis. Los niveles de abajo son una hipótesis para presentar en el curso y validar con personas reales antes de construir nada de pago. No hay datos de mercado detrás de los precios; están marcados como "por definir".

## Principio

**El emprendedor no paga nunca por la orientación básica.** El problema que resuelve la propuesta es que los emprendedores de Puno pagan de más, los multan o no se formalizan (INEI: Juliaca fue la ciudad con más empleo informal en 2025, 82,3 %). Cobrarles frenaría el objetivo. Quien podría pagar son los que asesoran a muchos negocios, como dice la sección 2 de la propuesta: "contador, municipalidad o cámara de comercio de Puno".

## Niveles

| Nivel | Para quién | Qué incluye | Precio |
|---|---|---|---|
| **Emprendedor** | Bodegas, mercados, artesanos, vendedores por redes, quien va a sacar su RUC | Todo lo que hay hoy: régimen y comprobantes, riesgo de pasar el límite, fechas con aviso en el calendario, preguntas con fuente, guía para sacar el RUC, escuchar en voz alta, funciona sin señal | **Gratis, siempre** |
| **Asesor** | Contadores y estudios pequeños que llevan varios negocios | Hoy (piloto gratuito): pestaña Asesor con hasta 40 negocios, resumen, riesgo por cliente, próximo vencimiento de cada uno, descarga en Excel (.csv) e impresión. Para cobrar haría falta: guardar la cartera con cuenta (cifrada), avisos de vencimiento por WhatsApp o correo a los clientes, logo del estudio en los PDF | **Por definir** (ver validación) |
| **Institucional** | Municipalidades, cámaras de comercio, universidades, incubadoras | Versión con su marca, capacitación a emprendedores, reportes **anónimos y agregados** (cuántos negocios cerca del límite, qué dudas son más frecuentes) y soporte | **Convenio o patrocinio anual, por definir** |

## Qué no se va a hacer

- Vender datos de los emprendedores.
- Poner publicidad o recomendar contadores dentro de un resultado sin decirlo.
- Pedir DNI o RUC completo (la propuesta lo prohíbe en RNF-05).
- Cobrar por la orientación básica del emprendedor.

## Cómo fijar el precio sin inventarlo

1. Preguntar a 5 contadores de Puno y Juliaca: cuánto cobran hoy por llevar un negocio pequeño al mes y cuántos negocios llevan.
2. Medir cuánto tiempo les ahorra la pestaña Asesor en una cartera real de 10 negocios (con su permiso y con alias).
3. Proponer un precio mensual **menor al valor de ese tiempo ahorrado** y pedirles su reacción: ¿lo pagarían?, ¿cuánto?
4. Si menos de 3 de 5 dicen que pagarían, el nivel Asesor se queda gratis y se busca financiamiento institucional.

## Qué hace falta para cobrar de verdad (no está construido)

- Un servidor y cuentas de usuario: hoy no hay ninguno y los datos no salen del dispositivo.
- Un procesador de pagos peruano (por ejemplo Culqi o Niubiz) y apps de pago por billetera.
- **Emitir comprobantes de pago por lo que se cobre.** Quien cobra necesita su propio RUC y su régimen tributario. Es decir, Yanapa tendría que usar su propia guía.
- Política de privacidad y consentimiento para cualquier dato guardado fuera del dispositivo.

## Para la presentación del 22/12

Mostrar este modelo como una diapositiva con la hipótesis y el plan de validación. No hace falta cobrar para aprobar el curso: la prueba de que funciona son los 5 casos y las preguntas con fuente.

## Otras ideas que quedaron fuera (y por qué)

| Idea | Por qué no ahora |
|---|---|
| Quechua y aymara | Es lo que más valor daría en Puno, pero necesita hablantes que validen cada frase. La propuesta ya descartó la plataforma de quechua por eso. |
| Bot de WhatsApp con avisos de vencimiento | Requiere servidor, número de WhatsApp Business y consentimiento. Es el primer paso del nivel Asesor de pago. |
| Foto del comprobante para revisarlo | Necesitaría reconocimiento de imágenes y datos de prueba que no hay. |
| Notificaciones push en la app | Necesitan servidor; el archivo de calendario (.ics) cubre el aviso sin servidor. |
