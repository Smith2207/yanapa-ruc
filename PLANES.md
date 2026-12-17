# Yanapa RUC: niveles y modelo de suscripción (hipótesis para validar)

> Estado: **propuesta, sin cobros en la app.** Cualquiera puede abrir una cuenta, gratis. Hoy todo es gratis. Los precios de otros sistemas son los que publican sus páginas (revisadas el 14/12/2026). Los precios de Yanapa son una hipótesis: ningún emprendedor ni contador los ha aceptado todavía.

## Sistemas similares

| Sistema | Qué hace bien | Precio publicado | Qué le falta para una bodega de Puno |
|---|---|---|---|
| [Emprender SUNAT](https://www.gob.pe/7355-acceder-a-aplicaciones-sunat) (Perú) | Emite boletas y facturas, muestra notificaciones | Gratis | En su descripción oficial no figura que recomiende un régimen ni que avise del límite |
| [SIRE](https://sire.sunat.gob.pe/) de SUNAT (Perú) | Propone tus registros de ventas y compras y tu declaración del IGV | Gratis | Solo ve comprobantes electrónicos. No explica en simple qué revisar |
| [Treinta](https://www.treinta.co/pe/) (Perú) | Ventas, gastos, inventario y deudas en el celular | Desde S/ 34.99 al mes | Su página de planes no ofrece régimen ni declaración |
| [Nubefact](https://www.nubefact.com/precios) (Perú) | Facturación electrónica, hasta 500 comprobantes al mes | Desde S/ 70 al mes | Es para emitir, no para orientar |
| [Alegra](https://www.alegra.com/peru/contabilidad/precios/) (Perú) | Contabilidad y facturación; el SIRE desde el plan Pyme | S/ 105 a S/ 353 al mes | Cuesta más que la cuota del Nuevo RUS (S/ 20 o S/ 50) |
| [Heru](https://www.heru.app/) (México) | Calcula y presenta la declaración mensual, con contadores | Desde 249 pesos mexicanos al mes | Solo México |
| [Mais MEI](https://apps.apple.com/br/app/mais-mei-abrir-mei-dasn-das/id1437671032) (Brasil) | Abre el negocio, genera el pago mensual y la declaración anual | App gratis; plan Plus 29 reales al mes | Solo Brasil |
| [Keeper](https://www.keepertax.com/pricing) (EE. UU.) | Clasifica gastos y presenta impuestos | 20 dólares al mes o desde 199 al año | Solo EE. UU. |

Como referencia de un contador, una [guía comercial](https://contabuzpro.com/blog/cuanto-cobra-contador-independiente-peru) estima en provincias de S/ 35 a S/ 90 al mes para el Nuevo RUS y de S/ 70 a S/ 180 para el RER. No es una tarifa oficial: falta preguntar los precios de Puno.

### Qué se aprende

1. **Mais MEI es el modelo más parecido:** la app es gratis y se paga por el acompañamiento. Ese orden también sirve aquí.
2. **Los programas peruanos empiezan cuando ya sabes qué régimen tienes.** Yanapa empieza antes: dice cuál te toca, por qué y cuándo cambiar.
3. **No conviene competir en facturación.** Emprender SUNAT ya la da gratis.
4. **SUNAT ya propone la declaración.** El valor de Yanapa no es repetir la cuenta, es ayudar a entenderla y a revisar si está completa.

### El plus de Yanapa

- Explica la decisión con la regla y la norma. No pide la Clave SOL ni el RUC completo, y funciona sin señal.
- Avisa meses antes de pasar el límite (lógica difusa).
- Recuerda el SIRE y compara lo que anotaste con lo que tiene SUNAT.
- **Nuevo en la 9.3:** avisa los meses vencidos con su interés, usa el IGV especial de restaurantes y hospedajes, y guarda una copia en un archivo tuyo.

## Principio

**El emprendedor no paga nunca por la orientación básica.** El problema que resuelve la propuesta es que los emprendedores de Puno pagan de más, los multan o no se formalizan (INEI: Juliaca fue la ciudad con más empleo informal en 2025, 82,3 %). Cobrarles frenaría el objetivo. Quien podría pagar son los que asesoran a muchos negocios, como dice la sección 2 de la propuesta: "contador, municipalidad o cámara de comercio de Puno".

## La idea en una línea

**Primero ayudar, gratis, a todos. Después, quien quiera más ayuda activa un servicio: "Mi negocio".** La orientación (Mi régimen, Riesgo, Fechas, Preguntar) no cambia. "Mi negocio" es un complemento opcional que acompaña al emprendedor cada mes; es lo que más adelante podría ser una suscripción.

## Niveles

| Nivel | Para quién | Qué incluye | Precio |
|---|---|---|---|
| **Gratis** | Cualquier emprendedor | Todo lo que hoy hace la app: régimen, riesgo, fechas, preguntas, Mi negocio (panel, ventas y compras, declaración preparada), el SIRE, la comparación con SUNAT, leer comprobantes electrónicos, el borrador de la renta anual, avisos por correo, la cuenta para abrirlo en otro celular y la copia en un archivo | **S/ 0.** La orientación, siempre |
| **Plus** | Quien declara cada mes y no quiere olvidarse | Avisos automáticos por WhatsApp | Hipótesis: **S/ 15 a S/ 25 al mes**, menos que el plan más barato de Treinta |
| **Con contador** | Quien tiene trabajadores, detracciones o una notificación | Todo lo de Plus y un contador colegiado de la zona que revisa y responde | Lo fija el contador. Yanapa cobraría una parte |
| **Asesor** | Contadores con varios negocios | Hoy, gratis: 40 negocios, riesgo, fechas, Excel, cartera guardada, mensaje listo para cada cliente y su logo | Por definir con 5 contadores |
| **Institucional** | Municipalidades, cámaras, universidades | Versión con su marca, capacitación y reportes anónimos | Convenio anual, por definir |

Nada de lo que hoy es gratis pasa a ser de pago sin avisar antes en la app.

## En qué orden construirlo

| Orden | Qué | Por qué en ese lugar | Qué necesita |
|---|---|---|---|
| 1 | Paso del SIRE y comparación con SUNAT | Sin eso, la guía para declarar estaba incompleta | Hecho en la 9.2 |
| 2 | Entrevistas a 5 emprendedores y 5 contadores | Dicen si alguien pagaría y cuánto | Tiempo, nada de código |
| 3 | Guardar y recuperar una copia de tus meses, en un archivo | Si se pierde el celular, se pierde todo | Hecho en la 9.3 |
| 4 | Declaración anual del RMT | La piden el RMT y el Régimen General | Borrador hecho en la 10.0. Falta que lo revise un contador |
| 5 | Leer la factura electrónica (archivo XML) | Evita escribir compra por compra | Hecho en la 10.0; los archivos no salen del dispositivo |
| 6 | Cuenta y avisos por WhatsApp | Es lo primero que justifica una suscripción | Correo y cuenta, hechos en la 10.0 y la 10.1. Falta WhatsApp y una política de privacidad |
| 7 | Contador de la zona dentro de la app | Cubre lo que Yanapa no calcula | Convenio con contadores colegiados |

### Tres preguntas para las entrevistas

1. ¿Cuánto pagas hoy para que te ayuden con SUNAT?
2. ¿Qué es lo que más se te olvida o te preocupa cada mes?
3. Si un aviso por WhatsApp te evitara una multa, ¿cuánto pagarías al mes?

## Qué no se va a hacer

- Vender datos de los emprendedores.
- Poner publicidad o recomendar contadores dentro de un resultado sin decirlo.
- Pedir DNI o RUC completo (la propuesta lo prohíbe en RNF-05).
- Cobrar por la orientación básica del emprendedor.

## Cómo funciona "Mi negocio" por dentro (y cómo crecería)

Hoy el agente es **determinista**: entiende la pregunta por palabras clave y usa las mismas herramientas de la app (sistema experto para el régimen, lógica difusa para el límite, cronograma oficial, cálculo del pago del mes con las tasas de gob.pe). Si la pregunta es general, responde con un fragmento de SUNAT con su fuente; si no sabe, lo dice. Por eso puede funcionar sin señal y no inventa.

Si el servicio llega a cobrarse, el paso natural es un servidor con un modelo de lenguaje (por ejemplo Claude) que **use esas mismas herramientas** para los números y documentos de SUNAT para las respuestas, siempre citando la fuente. Las cuentas y los cálculos los sigue haciendo el motor probado, no el modelo.

## Cómo fijar el precio sin inventarlo

1. Preguntar a 5 contadores de Puno y Juliaca: cuánto cobran hoy por llevar un negocio pequeño al mes y cuántos negocios llevan.
2. Medir cuánto tiempo les ahorra la pestaña Asesor en una cartera real de 10 negocios (con su permiso y con alias).
3. Proponer al asesor un precio mensual **menor al valor de ese tiempo ahorrado** y pedirles su reacción: ¿lo pagarían?, ¿cuánto?
4. Si menos de 3 de 5 dicen que pagarían, el nivel Asesor se queda gratis y se busca financiamiento institucional.

## Qué hace falta para cobrar de verdad (no está construido)

- Cuentas para los emprendedores: hoy solo las tiene el asesor.
- Un procesador de pagos peruano (por ejemplo Culqi o Niubiz) y apps de pago por billetera.
- **Emitir comprobantes de pago por lo que se cobre.** Quien cobra necesita su propio RUC y su régimen tributario. Es decir, Yanapa tendría que usar su propia guía.
- Política de privacidad y consentimiento para cualquier dato guardado fuera del dispositivo.

## Para la presentación del 22/12

Mostrar este modelo como una diapositiva con la hipótesis y el plan de validación. No hace falta cobrar para aprobar el curso: la prueba de que funciona son los 5 casos y las preguntas con fuente.

## Otras ideas que quedaron fuera (y por qué)

| Idea | Por qué no ahora |
|---|---|
| Quechua y aymara | Es lo que más valor daría en Puno, pero necesita hablantes que validen cada frase. La propuesta ya descartó la plataforma de quechua por eso. |
| Bot de WhatsApp con avisos de vencimiento | Requiere un número de WhatsApp Business y pagar por mensaje. Desde la 10.0 hay avisos por correo. |
| Foto del comprobante para revisarlo | Necesitaría reconocimiento de imágenes y datos de prueba que no hay. |
| Notificaciones push en la app | Necesitan servidor; el archivo de calendario (.ics) cubre el aviso sin servidor. |
