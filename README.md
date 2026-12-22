# Yanapa RUC

Asistente tributario para emprendedores y MYPES de Puno (EST331 · Inteligencia Artificial · Unidad II).
Implementa la propuesta «Yanapa RUC» (v2) como aplicación web moderna: **Next.js 16 + React 19 + Motion (animaciones) + Tailwind CSS 4**, publicada en Vercel. Todo el razonamiento corre en el celular y funciona **sin señal** después de la primera visita; el servidor solo guarda los votos anónimos «¿Te sirvió?» y, si la persona lo pide, los avisos por correo y su cuenta.

> Cambio respecto a la propuesta: la sección 7 había descartado Next.js por tiempo. En la versión 7 se adoptó para tener una interfaz moderna y animada; la lógica del sistema experto, la lógica difusa y el cronograma siguen siendo el mismo motor probado (`lib/engine.js`).

## Cómo probarlo

```bash
npm install
npm test            # 204 pruebas: deben salir todas en verde
npm run dev         # abre http://localhost:3000
npm run build       # páginas estáticas + la API /api/opinion
npm run start       # sirve la versión compilada en http://localhost:3100
npm run migrar      # crea o actualiza las tablas en Neon (usa .env.local)
```

Para los votos se necesita `DATABASE_URL` (y `DATABASE_URL_UNPOOLED` para migrar) en `.env.local`. Se obtienen con `npx neon@latest env pull`. Sin esa variable, la app funciona igual, pero los votos muestran "No se pudo enviar".

**En línea:** https://yanapa-ruc.vercel.app (proyecto `yanapa-ruc` en Vercel, conectado a este repositorio: cada push a `main` se despliega solo).

```bash
npx vercel@latest deploy --prod   # despliegue a mano
```

`vercel.json` define las cabeceras de seguridad (CSP, sin marcos, sin cámara ni micrófono) y `.vercelignore` evita publicar pruebas, herramientas y variables de entorno. Al cambiar archivos de la app, sube el número de `CACHE` en `public/sw.js`.

## Qué hay (y a qué requerimiento responde)

| Pestaña | Requerimiento | Qué hace |
|---|---|---|
| **Mi régimen** | RF-01, RF-02, RF-03 | Sistema experto con encadenamiento hacia atrás: pregunta solo lo necesario, recomienda régimen, explica con las reglas y la norma, y dice qué comprobantes emitir. Escalera de regímenes tocable y comparador RER/RMT. |
| **Límite** | RF-04 | Lógica difusa (Mamdani) en vivo: medidor semicircular, gráfico de 12 meses y explicación de los grados. |
| **Fechas** | RF-05 | Próximos vencimientos según el último dígito del RUC (cronograma oficial 2026) y archivo de calendario. |
| **Preguntar** | RF-06 (opcional) | Respuestas solo con fragmentos de SUNAT y su fuente; lo que no sabe, lo dice. |
| **El sistema** | Con cuenta | Ventas con boleta o factura de prueba, compras, productos, declaración del mes ya preparada, reportes y un contador que anota y contesta. Tiene su propio menú: Inicio, Ventas, Compras, Productos e Impuestos. |

| Carpeta / archivo | Contenido |
|---|---|
| `lib/engine.js` | Motor: sistema experto, lógica difusa, cronograma, preguntas libres, agente, pago del mes, borrador de declaración, CSV y calendario (sin dependencias; corre en navegador y en Node). |
| `lib/datos.js`, `lib/perfil.js`, `lib/util.js` | Instancias del motor, perfil del negocio (solo se guarda si la persona marca “Recordar”) y utilidades. |
| `lib/voz.js`, `lib/guiones.js` | Cómo habla la voz (frases, tonos y pausas) y qué cuenta: los cuentos de Rosa y Julio, y el relato con tus datos. |
| `lib/contable.js`, `lib/negocio.js` | Las cuentas del negocio (mes, deudas, gastos, qué revisar) y qué mes toca declarar. |
| `lib/aprende.js` | Lo que aprende de las anotaciones y cómo entiende una frase. |
| `lib/papel.js`, `components/Impreso.jsx` | La hoja que se imprime, se guarda en PDF o se copia. |
| `lib/copia.js`, `lib/memoria.js` | Copia de seguridad en un archivo, y lo que la página recuerda mientras está abierta. |
| `app/` | Next.js: `layout.jsx` (tipografías y metadatos), `page.jsx`, `globals.css` (paleta y tema oscuro). |
| `components/` | Pantallas en React con Motion: `App`, `Regimen`, `Riesgo`, `Fechas`, `Preguntar`, `Panel`, `Registro`, `Declarar`, `Ajustes`, `Contador`, `Asesor`, `Planes`, `Escalera`, `Chat`, `Hojas` y piezas de `ui`. |
| `data/*.json` | Reglas, cronograma, fragmentos, guía del RUC (con sus fuentes oficiales) y casos de prueba. |
| `app/ia/`, `components/Ia*.jsx`, `lib/pruebas.js` | Pantalla que muestra el razonamiento y corre las pruebas en vivo. |
| `public/manifest.json` | Se puede instalar en el celular. Yanapa funciona en línea: no hay modo sin señal. |
| `tests/run-tests.js` | Casos de la propuesta, preguntas, cronograma, pago del mes, agente y RNF. |
| `tools/generar_cronograma.py` | Vuelve a generar `data/cronograma.json` desde SUNAT. |

## Versión 12.0: la ayuda por un lado, el sistema por otro

Todavía **solo en local** (rama `v12`). Para abrirla: `npm run local`. Usa su propia base de datos y muestra los correos en `http://localhost:3101`; no toca Neon ni Gmail.

- **Página de inicio** (`Portada.jsx`): en qué ayuda Yanapa, gratis y sin cuenta, y la puerta al sistema. «Mirar un ejemplo» abre un negocio inventado que no se guarda (`lib/ejemplo.js`).
- **Cuenta completa** (`Entrar.jsx`, `Cuenta.jsx`): nombre, celular, foto y negocio en una sola pantalla. El correo se confirma con un enlace de un solo uso. Con Google, si se pone `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (`lib/google.js` comprueba la firma). Al publicarla hay que aplicar la migración 005.
- **Vender** (`Vender.jsx`, `lib/ventas.js`): boleta o factura numerada, que se anota sola, descuenta productos y se puede anular. **Es de prueba: no se envía a SUNAT.**
- **Productos:** cuánto queda y para cuántos días alcanza, al ritmo de los últimos 30 días.
- **Tu contador** (`Preguntar.jsx`, `lib/contador.js`): «Compré lana por 350» se anota con un sí. Contesta quién debe, cuánto se ganó y qué se vende más.
- **Reportes** (`lib/libros.js`): ganancia del mes y libro diario con las cuentas del PCGE, en borrador.
- **Que se presente sola** (`EnvioSunat.jsx`): revisa si todo está listo y simula los pasos. No se conecta con SUNAT ni pide la Clave SOL.
- **Dos planes**, sin cobro. Se quitó lo repetido: el tema se cambia solo arriba, y la lista de tareas que duplicaba los pasos de la declaración.

## Versión 11.0: contraseña, panel y declaración preparada sola

- **Correo y contraseña** (`#entrar`). Un código al correo confirma que es tuyo al crear la cuenta o si olvidas la contraseña. Solo se guarda la huella de la contraseña (scrypt con sal, `lib/claves.js`). Tras 10 intentos fallidos en un día, se entra con un código. Cambiarla cierra las otras sesiones. La cuenta sigue siendo opcional.
- **Panel:** qué pagar y hasta cuándo, ventas, compras y lo que queda, seis meses en un gráfico, en qué se gasta y qué conviene revisar (compras sin factura, deudas, límite del régimen).
- **Ventas y compras:** cada anotación con fecha, comprobante, tipo de gasto y si falta cobrar o pagar. Se corrige, se filtra y se descarga.
- **La declaración se arma sola** con lo anotado y abre ya hecha. Cada monto dice su casilla del Formulario 621 y se copia con un toque. El aviso por correo lleva el monto.
- **Lo que no hace:** presentar la declaración. SUNAT pide la Clave SOL del contribuyente, que es personal: el último paso lo da la persona.
- **Aprende de cada negocio** (`lib/aprende.js`, todo en el dispositivo): reconoce en qué se gastó por las palabras (Bayes ingenuo, cada anotación es un ejemplo), recuerda el comprobante de cada cliente o proveedor, avisa montos fuera de lo común y calcula cómo cerrará el mes. Si la persona borra sus anotaciones, también lo olvida.
- **Anotar con una frase:** «Compré lana por 350 con factura» llena el formulario.
- **Diseño más sobrio:** sin degradados, destellos ni confeti; las animaciones se abren con un botón.
- Base de datos: `db/migraciones/004_clave_de_cuenta.sql` (`npm run migrar`, antes de publicar).

## Versión 10.1: cuenta para todos y tema claro u oscuro

- **Cuenta para cualquiera**, con un código que llega al correo. Guarda «Mi contador» y se abre en otro celular. Se guarda sola un momento después de cada cambio, y lo pendiente sube al volver la señal (`lib/nube.js`).
- **Dos dispositivos a la vez:** cada versión tiene un número (`rev`). Si otro dispositivo guardó antes y aquí también hay cambios, la persona elige con cuál sigue.
- Al cerrar sesión, el negocio se quita de ese dispositivo. Al borrar la cuenta se borra todo lo guardado en internet, también los avisos. Un DNI o RUC escrito en una nota no se sube.
- Con la cuenta abierta, los avisos por correo se prenden y apagan con un toque.
- **Tema** Claro, Oscuro o Automático, sin parpadeo al abrir (`lib/tema.js`). Al imprimir siempre es claro.
- Base de datos: `db/migraciones/003_negocio_en_cuenta.sql` (`npm run migrar`).

## Versión 10.0: avisos, comprobantes, renta anual y cuenta de asesor

- **Avisos por correo.** 3 días antes y 1 día antes de cada fecha. Nada se guarda hasta que la persona confirma desde su correo, y se dejan con un toque. Se guardan el correo, el último dígito del RUC y si está en el Nuevo RUS.
- **Leer facturas y boletas electrónicas** (XML, varios a la vez o en ZIP). Todo en el dispositivo. Cada una va a su mes, las notas de crédito restan y no se duplican. Lo que no calza (dólares, exonerados, otra tasa de IGV) no se suma: se dice cuál y por qué.
- **Borrador de la renta anual 2026** para el RMT y el Régimen General. No incluye pérdidas de años anteriores ni la fecha límite: SUNAT aún no la había publicado al 16/12/2026.
- **Cuenta de asesor** con un código que llega al correo, sin contraseña. Guarda la cartera y el logo, y puede avisar por correo qué clientes vencen. El mensaje para cada cliente sale listo para WhatsApp o correo: lo envía el asesor.
- **No existe todavía:** avisos automáticos por WhatsApp, presentar la declaración por la persona y un contador humano.

### Para que salgan los correos

Estas variables van en Vercel (Settings → Environment Variables, solo Production). Nunca en el código:

| Variable | Qué es |
|---|---|
| `GMAIL_USER` | El correo que envía |
| `GMAIL_APP_PASSWORD` | Su contraseña de aplicación de Google |
| `CRON_SECRET` | Una clave larga al azar. Protege la tarea diaria y firma enlaces, códigos y sesiones. Si cambia, los enlaces ya enviados dejan de servir |

Sin ellas la app funciona igual y dice que los correos aún no están activos. La tarea diaria (`/api/cron/avisos`, en `vercel.json`) corre cerca de las 8 a. m. de Perú. Gmail permite unos 500 correos al día: para más personas hace falta un servicio de correo. Para probar en la computadora sin enviar nada, `CORREO_SMTP` apunta a un servidor de correo local.

Tablas: `avisos`, `cuentas`, `codigos`, `sesiones`, `enviados` y `limites` (`db/migraciones/002_avisos_y_cuentas.sql`). De los códigos y las sesiones solo se guarda una huella.

## Versión 9.4: directo al punto

Comparada con sistemas parecidos: la app de monotributo de ARCA (Argentina), el App MEI (Brasil), Emprender SUNAT y los cuestionarios de GOV.UK.

- **La pregunta va primero.** En el celular la animación espera detrás de «Ver la historia»; en tablet y computadora sigue igual.
- **El resultado empieza por el resumen:** qué pagas cada mes, qué comprobantes entregas y si declaras al año. Los motivos y las fuentes van después.
- **Cambiar una sola respuesta**, sin empezar de nuevo ni perder las demás.
- **Si guardaste tus datos, abre en lo que toca este mes** y no repite el cuestionario.
- **Riesgo** usa las ventas que ya dijiste y responde cuánto te falta para el límite, en soles.

## Versión 9.3: menos en pantalla, más lógica y una voz que cuenta

**Menos en pantalla.** Se ve lo que toca ahora; lo demás queda plegado. Medido en un celular de 375 px:

| Pantalla | Alto antes | Alto ahora | Palabras antes | Palabras ahora |
|---|---|---|---|---|
| Mi contador, con los totales del mes | 5 021 px | 1 236 px | 527 | 108 |
| Resultado: RER o RMT | 3 156 px | 2 331 px | 330 | 241 |
| Resultado: Nuevo RUS | 2 617 px | 1 889 px | 258 | 178 |
| Modo asesor | 1 786 px | 958 px | 129 | 63 |

- **Mi contador va en tres pasos:** Anota, Revisa y Paga, uno a la vez. Las tareas, las preguntas, los meses y los datos quedan a un toque.

**Cálculos que faltaban o estaban incompletos:**

- **Restaurantes, hoteles y hospedajes** que son micro o pequeña empresa pagan 10,5 % de IGV en 2026 y 15 % en 2027 ([SUNAT](https://orientacion.sunat.gob.pe/node/1981)). Con las mismas ventas y compras, el ejemplo de S/ 1 050 pasa a S/ 381.
- **Meses vencidos:** si un mes pasó sin marcarse como pagado, lo avisa primero y suma el interés (TIM de 0,9 % al mes).
- **Si pasó el plazo del SIRE:** la app seguía diciendo «hasta el 21» aunque ya fuera 22. Ahora dice que el plazo pasó y que, por los períodos de agosto de 2026 a enero de 2027, SUNAT no multa si se regulariza hasta el 28 de febrero de 2027 ([Resolución 000041-2026](https://www.sunat.gob.pe/legislacion/superAdjunta/rsnati/2026/rsnati-000041-2026.pdf)). Preguntar también lo responde. Una prueba recorre cada día de diciembre a febrero con los 10 dígitos y falla si algún texto promete un plazo que ya pasó.
- **El día del vencimiento** lo dice en el título («Hoy vence tu declaración») y lleva a prepararla, en vez de ofrecer un aviso de calendario que ya no sirve.
- **El límite del RER y del RMT** se mide sin el IGV. Antes el agente comparaba lo cobrado con IGV.
- **Totales de cada mes:** el saldo de IGV a favor pasa al mes siguiente también cuando se escribe solo el total.
- **Códigos de tributo** del RMT (3121) y del Régimen General (3031).
- **Montos escritos como en SUNAT:** entiende `11,800.50`, `11 800,50` y `S/ 11800`.

**Nada se pierde:**

- **Corregido:** al abrir «Mira cómo decide Yanapa» y volver, o al tocar el logo, se borraban las respuestas. El modo asesor perdía los negocios al cambiar de pestaña. Ahora quedan mientras la página esté abierta, y no se escriben en el dispositivo.
- **El botón Atrás del celular** vuelve a la pantalla, hoja o pregunta anterior en vez de cerrar la app.
- **Copia de seguridad:** Mi contador se guarda en un archivo y se abre en otro celular. El archivo lo tiene la persona; Yanapa no lo recibe. Se revisa antes de abrirlo, y no incluye preguntas.

**La voz cuenta, no lee:**

- Cada animación es un cuento corto: la bodega de Rosa en Puno y el taller de Julio en Juliaca. Los montos salen del motor.
- Cada frase tiene su tono (`lib/voz.js`): sube en las preguntas, se anima en las buenas noticias, baja y va más lento en las advertencias, y se suaviza al calmar. Medido con la voz Paulina de una Mac, la diferencia entre la frase más aguda y la más grave pasó de 0,6 a 5 semitonos.
- «Escuchar» cuenta el resultado, el mes, la fecha y las tareas con los datos de la persona, y solo con una voz instalada en el dispositivo.
- La calidad depende de la voz que tenga cada dispositivo. Si la misma voz está instalada en varias calidades, usa la mejor.

**Para imprimir o guardar en PDF:** una hoja limpia con los montos, los pasos, las fuentes y el aviso, para el resultado, el mes, las fechas y la lista del asesor.

**Adaptado a cada pantalla:** en celulares angostos un botón tapaba los montos grandes, y `/ia` se salía por el costado. Las 26 vistas se revisaron a 320, 375, 768, 1024 y 1440 px, en claro y oscuro.

## Versión 9.2: el SIRE, antes de declarar

- **Faltaba un paso:** en el RER, el RMT y el Régimen General, SUNAT pide presentar el registro de ventas y el de compras (SIRE) antes del Formulario 621. La app no lo decía. Ahora está en Mi contador, en las tareas, en Fechas, en el aviso del calendario y en Preguntar. En el Nuevo RUS no aparece.
- **La fecha del SIRE:** vence un día hábil antes que la declaración (R.S. 281-2022, Anexo II). Una prueba la compara con un conteo aparte de días hábiles de 2026.
- **Comparar con SUNAT:** la persona copia dos totales del SIRE y la app dice qué comprobante buscar y cuánto IGV hay en juego. Esos dos montos no se guardan.
- `PLANES.md` ahora compara con sistemas similares y sus precios publicados.

## Versión 9.1: saldo de IGV a favor

- **Corregido en Mi contador:** cuando las compras con factura superaban a las ventas, avisaba un saldo a favor «para el próximo mes» pero no lo descontaba. Ahora pasa al mes siguiente hasta agotarse (Ley del IGV, art. 25). Si el mes pasado no se registró en la app, la persona puede escribir el saldo de su última constancia.
- Ese saldo se guarda igual que las ventas y compras: solo en el dispositivo y solo con «Recordar».

## Versión 9.0: la IA por dentro

- **Pantalla nueva `/ia` («Cómo decide Yanapa RUC»)**, enlazada desde el pie de página y desde Riesgo. Tiene cuatro partes:
  - **Reglas:** el árbol del encadenamiento hacia atrás, paso a paso, con los 4 negocios de la propuesta. Muestra qué regla se probó, con qué dato, si se cumplió y su norma.
  - **Lógica difusa:** dos deslizadores mueven las funciones de pertenencia, la fuerza de las 9 reglas y el centro de gravedad. Al lado, lo que diría un corte exacto.
  - **Preguntas:** qué conceptos encontró, cuánto pesa cada documento y cuál ganó.
  - **Pruebas:** un botón corre en el dispositivo las mismas pruebas de la terminal. También funciona sin señal.
- **Buscador de preguntas rehecho** (TF-IDF, sinónimos y régimen nombrado). Medido con preguntas nuevas, escritas como habla la gente y distintas a las 20 de la propuesta:

  | Grupo | Antes (v8) | Ahora |
  |---|---|---|
  | Ajuste (30 preguntas, se usaron para corregir) | 18 bien, 7 equivocadas | 29 bien, 0 equivocadas |
  | Control (30 preguntas, no se usaron para ajustar) | 21 bien, 5 equivocadas | 28 bien, 0 equivocadas |
  | Fuera de tema (24) | 24 rechazadas | 24 rechazadas |

  En las demás dice que no sabe. Las preguntas están en `data/casos.json` y `npm test` repite la medición. Las redactó el asistente de programación: falta medir con preguntas de emprendedores reales.
- **Barrido del sistema experto:** 7 560 negocios inventados, muchos justo en los límites, dan lo mismo que una segunda versión escrita directo del cuadro de SUNAT (`lib/pruebas.js`). Pregunta en promedio 3,7 de 6 datos.
- **Preguntar** sugiere «¿O buscabas esto?» cuando otra respuesta quedó cerca.
- **Corregido:** los enlaces con forma de botón salían azul sobre azul (por ejemplo, en la página 404).
- `data/casos.json` reúne los casos; `PRODUCT.md`, `DESIGN.md` y `AGENTS.md` dicen qué es el producto, cómo se ve y cómo se trabaja.

## Versión 8.0: opiniones anónimas «¿Te sirvió?» con Neon

- Cada respuesta de Preguntar que tiene fuente de SUNAT, y el resultado de Mi régimen, muestran **«¿Te sirvió? Sí / No»**.
- **Qué se guarda** en Postgres (Neon), en la tabla `opiniones`: el día, el tipo (respuesta o régimen), cuál fue (por ejemplo `declarar-tarde` o `NRUS`) y sí o no.
- **Qué no se guarda:** la pregunta, montos, DNI, RUC, IP, navegador ni la hora exacta. La tabla no tiene columnas para esos datos y la API no lee esas cabeceras.
- **Cuándo se envía:** solo al tocar Sí o No. Nada se envía solo, y el pie de página lo avisa.
- **Resumen para el informe:** `GET /api/opinion` da el total, los sí y los no, y el porcentaje útil por respuesta y por régimen.
- **Seguridad:** la API valida el origen, el tamaño (máximo 300 bytes) y el contenido; los únicos valores aceptados son una lista cerrada de ids y regímenes, y las consultas van con parámetros. La conexión vive solo en el servidor (`lib/db.js`, `server-only`) y la contraseña está solo en `.env.local` y en Vercel, nunca en el código.
- **Arquitectura:** las páginas siguen siendo estáticas y se sirven desde Vercel; para usarlas hace falta internet. Ya no se usa `output: 'export'` porque `/api/opinion` corre en Vercel con `pg` y `attachDatabasePool`, como recomienda Neon para Vercel. El service worker no intercepta `/api/`.
- **Base de datos:**
  - migraciones en `db/migraciones/`;
  - se aplican con `npm run migrar`, por la conexión directa;
  - proyecto Neon enlazado en `.neon` y `neon.ts`.

## Versión 7.9: pantallas más livianas y adaptadas a cada tamaño

- **Menos texto:** los encabezados de cada pantalla tienen una sola frase corta, porque la animación ya explica el resto. El pie de página bajó de tres párrafos a dos líneas (con el aviso oficial completo).
- **Mi contador (antes de activarlo):** bajó de 295 a 37 palabras y de unos 3 170 a unos 1 060 px de alto en celular. Quedan 4 beneficios de una línea, el botón "Activar gratis" y un enlace a los planes (que también están en el botón Planes de arriba).
- **Mi contador (activado):** "Tu negocio y tus datos" ahora es una sección plegable, y se quitaron las notas repetidas y los planes duplicados.
- **Resultado del régimen:** "Ten en cuenta" es plegable y la invitación a Mi contador es más corta.
- **Según el tamaño de pantalla:**
  - celular: una columna;
  - tablet: el encabezado pone el texto a la izquierda y la animación a la derecha, para no alargar la pantalla;
  - computadora: el encabezado queda fijo a la izquierda y el contenido a la derecha.

## Versión 7.8: menos texto y tarjetas más claras

- **Planes:** las tarjetas se adaptan al espacio disponible (container queries). Si hay sitio, van en 3 columnas; si no, una debajo de otra, con el nombre, el precio y el botón a la izquierda y la lista a la derecha. Ya no quedan columnas angostas con pocas palabras por línea.
- **Escena "Tú solo pagas":** el celular muestra una pantalla de pago real (monto que sube, IGV y renta, botón Pagar) y luego "¡Pagado!" con un check.
- **Guía del RUC:** se quitó el párrafo largo porque la animación ya lo explica. Los pasos son más cortos y están en 3 pestañas (Ten a la mano, Por internet, En persona), cada una con su avance; se ve un grupo a la vez.

## Versión 7.7: animación de "Sacar tu RUC"

- La guía "Sacar tu RUC (persona natural)" empieza con una animación automática y narrada en 6 escenas, igual que las demás pantallas:
  - qué es el RUC;
  - qué tener a la mano;
  - el trámite por internet con la App Personas SUNAT;
  - la Clave SOL y la constancia que llega al correo;
  - el trámite en persona con el Formulario 2119;
  - el último dígito para ver las fechas.
- Funciona igual que las otras animaciones: no tiene botón de play ni muestra el tiempo, se pausa al tocarla y tiene un botón para apagar la voz. La lista de pasos para marcar se mantiene debajo.

## Versión 7.6: multas e intereses por atraso

- Preguntar y Mi contador responden “¿Qué pasa si no pago a tiempo?” y “¿Hay multa si declaro tarde?”, con fuente oficial de SUNAT:
  - **Pagar tarde:** intereses moratorios de 0,9 % al mes (TIM en soles, página de SUNAT de índices y tasas); desde 2024 a las multas se les aplica el interés legal y no la TIM (Ley 31962).
  - **Declarar tarde:** multa de 1 UIT o media UIT según el régimen (S/ 5 500 o S/ 2 750 en 2026) y rebaja del 100 % si se presenta antes de que SUNAT notifique, para el RER, el RMT y el Régimen General con ingresos de hasta 150 UIT el año anterior (R. S. 007-2025/SUNAT, verificada el 07/12/2026).

## Versión 7.5: paleta azul y respuestas a “¿cuál me conviene?”

- **Paleta nueva:** azul sobrio con grises neutros en lugar del morado (claro y oscuro), con el turquesa como acento. Se actualizaron los íconos de la app (PNG regenerados con `sharp`), el color del navegador y el manifiesto. La prueba de contraste WCAG AA sigue pasando.
- **Preguntar responde comparaciones:** “¿Cuál me conviene, NRUS o RUC?” ahora aclara que el RUC no es un régimen (es tu número de contribuyente) y compara Nuevo RUS con RER; también “¿Qué régimen me conviene?” y “¿NRUS o RER?”. Estas respuestas traen el botón “Ver cuál me toca”.
- Si la pregunta es tributaria pero no hay respuesta exacta, ya no corta con “No tengo esa información”: lo dice, sugiere cómo preguntar y lleva a Mi régimen. Para temas que no son de SUNAT sigue diciendo que no tiene la información.

## Versión 7.4: íconos de línea

- Los emojis se cambiaron por íconos de línea finos y uniformes (Lucide, licencia ISC, empaquetados dentro de la app: funcionan sin señal y se ven igual en todos los celulares). Van en la barra de pestañas, las opciones de las preguntas, los beneficios de Mi contador, las marcas de listo/descartado y las animaciones.

## Versión 7.3: animaciones automáticas y voz alegre

- Cada pantalla trae su animación dentro del panel (régimen, riesgo, fechas, preguntar y Mi contador). **Pasan solas y en bucle**: no hay botón de play, ni barra, ni tiempo. Son animaciones hechas con Motion dentro de la app (no archivos de video): no gastan datos y se ven sin señal.
- **Voz más humana y alegre:** la app elige la voz más natural que tenga el dispositivo (voces “Natural” de Microsoft, de Google, Siri o “Premium”, de preferencia de Perú o Latinoamérica), evita las voces de efecto y habla un poco más ágil y con tono más alto. Los textos se reescribieron en tono cercano.
- La voz narra cada escena una sola vez por visita y luego la animación sigue en silencio; un botón 🔊/🔇 la apaga. Los navegadores solo dejan hablar después del primer toque en la página, así que empieza ahí.
- Se detiene sola si no está a la vista o cambias de app, y se pausa con un toque (para leer con calma).
- Los montos de ejemplo salen del mismo motor (RER: S/ 1 230; Nuevo RUS: cuota S/ 50) y la fecha de ejemplo sale del cronograma real.
- Más movimiento en toda la app: las pantallas entran desde el lado de la pestaña elegida, el título aparece palabra por palabra, luces que flotan en el panel, destello en el botón principal y una barra de avance al bajar. Todo respeta “reducir movimiento”.

## Versión 7.1: revisión de calidad

- **Sin señal, corregido:** en la versión 7 los archivos de la app se descargaban antes de que el modo sin señal tomara el control y no quedaban guardados. Ahora el service worker guarda la página y todos sus archivos al instalarse, y la app le avisa lo que ya cargó. Probado apagando el servidor: la app recarga y funciona (Mi régimen, Fechas, Preguntar).
- **Contraste (WCAG AA):** el blanco sobre turquesa (2,96:1) y sobre el verde de "listo" (3,37:1 en claro, 2,38:1 en oscuro) quedó bajo el mínimo; se corrigió y una prueba mide ahora 15 pares de colores en claro y oscuro.
- **Instalación:** ícono para iPhone (`app/apple-icon.png`), íconos PNG 192 y 512 (y maskable) en el manifiesto, e ícono nuevo con la paleta actual.
- **Accesibilidad:** enlace "Saltar al contenido" y títulos en orden (h1, h2, h3).
- **Página 404 propia** (`app/not-found.jsx`).
- 110 pruebas en verde.

## Versión 7: interfaz nueva con Next.js, React y Motion

- **Paleta nueva:** violeta índigo como marca, turquesa (lago Titicaca) como acento, verde, ámbar y rojo para los estados; modo oscuro propio. Contraste de texto revisado para lectura fácil.
- **Tipografía:** Bricolage Grotesque para títulos y Atkinson Hyperlegible para leer, servidas desde la app (funcionan sin señal).
- **Movimiento con Motion:** indicador de pestaña que se desliza, transición entre pantallas, preguntas que entran desde el lado según avances o retrocedas, opciones que se marcan al tocarlas, escalera que crece con efecto de resorte y marca “Tus ventas” que se mueve de escalón, medidor de riesgo que se llena, gráfico que se dibuja, totales que cuentan hasta el monto, hojas que suben desde abajo, avisos breves y celebración al quedar al día. Todo respeta “reducir movimiento”.
- **Diseño adaptable:** barra inferior en celular; navegación superior y dos columnas en pantalla grande. Probado a 375 y 1280 px en claro y oscuro, sin desplazamiento horizontal.

## Versión 6: piloto automático, movimiento y Vercel

- **Piloto automático de la declaración (en Mi contador):** 1) registras cada venta o compra (o solo los totales del mes); 2) Yanapa arma la declaración del período que toca, con el formulario (1611 o Declara Fácil 621), los montos con nombre claro, los códigos de tributo verificados (IGV 1011, renta RER 3111), el total y la fecha límite; 3) tú declaras y pagas con los pasos en pantalla y marcas "Ya declaré y pagué". Queda un historial de tus meses. Yanapa **no entra a SUNAT por ti ni pide tu Clave SOL**.
- **Planes a un toque:** botón "Planes" en la barra superior, selector "¿Quién eres?" que recomienda un plan, y botones claros en cada plan (Empezar gratis, Activar gratis, Abrir el modo asesor).
- **Movimiento:** entrada suave entre pestañas, preguntas que deslizan hacia adelante o atrás, escalera que crece al dar el resultado, total que cuenta hasta el monto, avisos breves en pantalla, celebración al quedar al día. Todo se apaga si el sistema pide "reducir movimiento".
- **Despliegue en Vercel** con `vercel.json` (cabeceras de seguridad, CSP estricta y caché) y `.vercelignore` (no se publican pruebas ni herramientas).

## Versión 5: servicio opcional "Mi contador"

La orientación gratuita (Mi régimen, Riesgo, Fechas, Preguntar) **no cambia**. Encima hay un servicio que el usuario activa solo si quiere que lo acompañen cada mes:

- **Se activa desde el resultado de Mi régimen** ("¿Quieres que te acompañe cada mes?") o desde la pestaña Mi contador. Después pide el último dígito del RUC (o "aún no tengo RUC").
- **Tu plan de este mes:** la fecha límite para declarar y pagar, y las tareas del mes según el régimen (boletas o facturas, pedir factura al comprar, registros o libros, Formulario 1611 o Declara Fácil 621), con su fuente oficial.
- **¿Cuánto pago este mes?:** en el Nuevo RUS, la cuota (S/ 20 o S/ 50) o el aviso de que debe cambiar de régimen. En RER, RMT y RG calcula el IGV (18 % de lo cobrado menos el de las compras con factura, con saldo a favor si corresponde) y la renta (1,5 %, o 1 % en el RMT hasta 300 UIT), con las tasas de gob.pe.
- **Pregúntale a tu contador:** un agente que entiende la pregunta y responde con los datos de la persona (cuánto pago, cuándo vence, si me paso del límite, qué comprobantes doy, qué régimen me toca). Lo general lo responde con SUNAT y su fuente, y si no sabe, lo dice. Si falta el dígito del RUC, lo pide en vez de inventar una fecha.
- **Privacidad (RNF-05):** las preguntas nunca se guardan. El negocio (respuestas, régimen y último dígito del RUC) se guarda **solo si la persona marca "Recordar"** y solo en su dispositivo; se borra con "Desactivar Mi contador y borrar mis datos".
- **Planes:** el modo asesor ahora vive dentro de Mi contador, junto a los planes (Orientación gratis siempre; Mi contador y Modo asesor gratis durante el piloto, con lo que vendría después marcado como "próximamente"). Ver [PLANES.md](PLANES.md).
- 100 pruebas en verde, incluidas las del pago del mes, las tareas y el agente.

## Versión 4: asesor, guía del RUC y voz

- **Pestaña Asesor (piloto gratuito):** hasta 40 negocios a la vez con alias, último dígito del RUC, ventas, compras y si piden factura. Cada negocio muestra su régimen, el riesgo de pasar el límite y su próximo vencimiento; hay resumen general, descarga en Excel (.csv, con protección contra fórmulas) e impresión. Sin cuenta, los datos viven solo en la página abierta.
- **Guía "Sacar mi RUC":** lista para ir marcando con los pasos oficiales de SUNAT (requisitos, por internet con la App Personas y en persona), con barra de avance. Las preguntas libres también responden sobre requisitos y pasos del RUC.
- **Escuchar:** el resultado, cada respuesta y la próxima fecha se pueden oír en voz alta (voz del dispositivo, sin enviar nada a ningún servidor).
- **[PLANES.md](PLANES.md):** niveles Emprendedor (gratis siempre), Asesor e Institucional como hipótesis a validar, qué falta para cobrar de verdad y por qué no se hizo.

## Versión 3: adaptable a celular, tablet y computadora, y más interactiva

- **Diseño adaptable:** en celular, barra de pestañas abajo y pregunta siempre visible; en tablet, columna más ancha y fichas en dos columnas; en pantallas grandes (1024 px o más), menú lateral y dos columnas (la escalera queda fija a la izquierda mientras respondes a la derecha). Probado a 375, 768 y 1280 px, en claro y oscuro, con teclado (flechas en el menú, Esc para cerrar) y con "reducir movimiento".
- **Escalera tocable:** toca cualquier escalón (o usa Tab y Enter) y se abre una hoja con cómo funciona ese régimen: qué pagas cada mes y cada año, límites, comprobantes y la fuente oficial.
- **Riesgo en vivo:** deslizadores y casillas sincronizados; el nivel se actualiza mientras mueves, con una barra fija que siempre se ve, el medidor de uso del límite y un gráfico de los próximos 12 meses con el mes en que pasarías el límite.
- **Comparador RER/RMT:** mueve la ganancia anual y ve al instante cuánto pagas de renta en cada régimen (RMT: 10 % hasta S/ 82 500 y 29,5 % el resto; RER: 1,5 % de las ventas).
- **Fechas:** botón para agregar tu próxima fecha al calendario del celular o la computadora (archivo `.ics` con aviso un día antes) y para descargar todas las que faltan. El archivo se genera en tu dispositivo.
- **Resultado:** copiar resumen, imprimir o guardar como PDF (con las fichas abiertas y las fuentes escritas) e instalar la app (en iPhone o iPad se explica cómo).
- **Preguntas:** Enter envía y Shift+Enter hace salto de línea.

## Versión 2 (02/12/2026): qué mejoró

- **Escalera de regímenes:** los cuatro regímenes como escalones con sus límites oficiales; marca dónde caen tus ventas y qué regímenes quedaron descartados (✕) o recomendados (✓).
- **"RER o RMT" ahora ayuda a decidir:** muestra lo que pagarías de renta en cada uno con las tasas oficiales y una regla simple (el RMT sale más barato si tu ganancia anual es menor al 15 % de tus ventas).
- **Reglas más completas:** pregunta opcional por el valor de equipos (límite del Nuevo RUS y del RER), botón para saltar las preguntas opcionales, aviso de la Categoría Especial del Nuevo RUS y fichas por régimen (qué pagas cada mes y cada año).
- **Riesgo:** además del nivel, dice en cuántos meses te pasarías del límite, dibuja la barra de uso del límite y explica el cálculo difuso (grados de cada nivel).
- **Fechas:** próxima fecha destacada y lista de todo el año por dígito.
- **Preguntas libres:** 8 fragmentos nuevos con fuente oficial (impuestos de cada régimen, diferencias RER/RMT, cambio de régimen, actividades excluidas del RER).
- **Diseño:** tipografía Atkinson Hyperlegible (hecha para leer fácil, guardada en la app para funcionar sin señal), paleta del altiplano, modo oscuro, y la pregunta siempre visible en pantallas de 375 px.

## Datos y fuentes (verificados el 02/12/2026)

- Límites de NRUS, RER, RMT y RG: [gob.pe/280](https://www.gob.pe/280) (SUNAT).
- UIT 2026 = S/ 5 500, DS N.º 301-2025-EF → 1700 UIT = S/ 9 350 000.
- Cronograma de obligaciones mensuales 2026: [sunat.gob.pe](https://www.sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html).
- Cuotas del Nuevo RUS (categoría 1: S/ 20; categoría 2: S/ 50) y Categoría Especial (hasta S/ 60 000 al año, sin cuota, para quien vende frutas, verduras o tubérculos en mercados de abastos): [SUNAT, categorías del NRUS](https://orientacion.sunat.gob.pe/3100-04-determinacion-y-pago-categorias-del-nrus).
- Tasas: RER 1,5 % ([gob.pe/6989](https://www.gob.pe/6989), [gob.pe/1165](https://www.gob.pe/1165)); RMT 1 % hasta 300 UIT y renta anual 10 % hasta 15 UIT y 29,5 % el resto ([gob.pe/6990](https://www.gob.pe/6990)); Régimen General ([gob.pe/6991](https://www.gob.pe/6991)); IGV 18 %.

## Mantenimiento (al inicio de cada año)

1. Actualizar `uit` en `data/reglas.json` (y la fecha `actualizado`). Revisar también la TIM (`tim_mes`), la tabla `igv_reducido`, `sire_sin_multa` y la respuesta `sire-tarde` de `data/fragmentos.json` (valen hasta el 28 de febrero de 2027).
2. Actualizar la URL en `tools/generar_cronograma.py` y correr `python3 tools/generar_cronograma.py`. El cronograma cargado llega hasta el 26 de enero de 2027.
3. Subir el número de versión `CACHE` en `public/sw.js`.
4. Correr `node tests/run-tests.js` y corregir los valores esperados del cronograma en la prueba RF-05.

## Límites conocidos

- El motor no pregunta por la actividad económica; algunas actividades no pueden estar en el RER y se avisa con el enlace de SUNAT.
- La comparación RER/RMT solo mira el impuesto a la renta (no el costo de llevar libros ni la declaración anual del RMT).
- RNF-03 (4 de 5 emprendedores entienden la respuesta) y las entrevistas de la sección 1 requieren personas reales; no se pueden verificar por código.
- Las preguntas libres usan coincidencia de palabras clave (no un modelo de lenguaje): responden bien lo que está en los fragmentos y rechazan el resto.
- Es una orientación: la decisión es del emprendedor o de su contador.
