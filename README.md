# Yanapa RUC

Asistente tributario para emprendedores y MYPES de Puno (EST331 · Inteligencia Artificial · Unidad II).
Implementa la propuesta «Yanapa RUC» (v2): una página web en HTML, CSS y JavaScript que corre en el celular, sin servidor, sin base de datos y **sin señal** después de la primera visita.

## Cómo probarlo

```bash
node tests/run-tests.js     # pruebas: deben salir todas en verde
node tools/servir.js        # abre http://127.0.0.1:8765
```

**En línea:** https://yanapa-ruc.vercel.app (proyecto `yanapa-ruc` en Vercel). No hay paso de compilación.

Para publicar un cambio basta con subirlo a `main`: Vercel está conectado al repositorio de GitHub y despliega solo.

```bash
git add -A && git commit -m "Describe el cambio" && git push
```

Para desplegar a mano desde la terminal:

```bash
npx vercel@latest deploy --prod
```

`vercel.json` define las cabeceras de seguridad (CSP estricta) y la caché; `.vercelignore` evita publicar pruebas, herramientas y variables de entorno. Antes de cada cambio que toque archivos de la app, sube el número de `CACHE` en `sw.js`. La copia antigua en GitHub Pages se apagó el 05/12/2026.

## Qué hay (y a qué requerimiento responde)

| Pestaña / archivo | Requerimiento | Qué hace |
|---|---|---|
| **Mi régimen** | RF-01, RF-02, RF-03 | Sistema experto con encadenamiento hacia atrás: pregunta solo lo necesario, recomienda régimen, explica con las reglas y la norma, y dice qué comprobantes emitir (Nuevo RUS: nunca factura). |
| **Riesgo** | RF-04 | Lógica difusa (Mamdani): ventas como % del límite + crecimiento mensual → riesgo bajo, medio o alto. |
| **Fechas** | RF-05 | Próximos vencimientos según el último dígito del RUC (cronograma oficial SUNAT 2026). |
| **Preguntar** | RF-06 (opcional) | Preguntas libres respondidas solo con fragmentos de documentos de SUNAT; si no hay uno que calce, dice «No tengo esa información» y da el enlace de SUNAT. |

| Archivo | Contenido |
|---|---|
| `js/engine.js` | Motor: sistema experto, lógica difusa, cronograma y preguntas libres (sin dependencias; corre en navegador y en Node). |
| `js/app.js`, `css/styles.css`, `index.html` | Interfaz móvil (375 px sin desplazamiento horizontal), modo oscuro, teclado y lectores de pantalla. |
| `data/reglas.json` | Las reglas del sistema experto, los límites de cada régimen y los textos. Aquí se cambia una regla sin tocar el código. |
| `data/cronograma.json` | 12 períodos × 10 dígitos, generado desde la tabla oficial de SUNAT. |
| `data/fragmentos.json` | Fragmentos con fuente para las preguntas libres. |
| `sw.js`, `manifest.json` | Funciona sin señal (RNF-06) y se puede instalar en el celular. |
| `tests/run-tests.js` | Los 5 casos de la sección 5, las 20 preguntas + 5 fuera de tema, el cronograma y los RNF. |
| `tools/generar_cronograma.py` | Vuelve a generar `data/cronograma.json` desde SUNAT. |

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

- **Pestaña Asesor (piloto gratuito):** hasta 40 negocios a la vez con alias, último dígito del RUC, ventas, compras y si piden factura. Cada negocio muestra su régimen, el riesgo de pasar el límite y su próximo vencimiento; hay resumen general, descarga en Excel (.csv, con protección contra fórmulas) e impresión. Los datos viven solo en la página abierta.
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

1. Actualizar `uit` en `data/reglas.json` (y la fecha `actualizado`).
2. Actualizar la URL en `tools/generar_cronograma.py` y correr `python3 tools/generar_cronograma.py`.
3. Subir el número de versión `CACHE` en `sw.js`.
4. Correr `node tests/run-tests.js` y corregir los valores esperados del cronograma en la prueba RF-05.

## Límites conocidos

- El motor no pregunta por la actividad económica; algunas actividades no pueden estar en el RER y se avisa con el enlace de SUNAT.
- La comparación RER/RMT solo mira el impuesto a la renta (no el costo de llevar libros ni la declaración anual del RMT).
- RNF-03 (4 de 5 emprendedores entienden la respuesta) y las entrevistas de la sección 1 requieren personas reales; no se pueden verificar por código.
- Las preguntas libres usan coincidencia de palabras clave (no un modelo de lenguaje): responden bien lo que está en los fragmentos y rechazan el resto.
- Es una orientación: la decisión es del emprendedor o de su contador.
