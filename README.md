# Yanapa RUC

Asistente tributario para emprendedores y MYPES de Puno (EST331 · Inteligencia Artificial · Unidad II).
Implementa la propuesta «Yanapa RUC» (v2): una página web en HTML, CSS y JavaScript que corre en el celular, sin servidor, sin base de datos y **sin señal** después de la primera visita.

## Cómo probarlo

```bash
node tests/run-tests.js     # pruebas: deben salir todas en verde
node tools/servir.js        # abre http://127.0.0.1:8765
```

Para publicarlo (no hay paso de compilación; todas las rutas son relativas, así que funciona en `usuario.github.io/yanapa-ruc/`):

```bash
git add -A && git commit -m "Yanapa RUC: prototipo con pruebas en verde"
gh repo create yanapa-ruc --public --source=. --push
gh api -X POST repos/{owner}/yanapa-ruc/pages -f "source[branch]=main" -f "source[path]=/"
```

GitHub Pages gratis necesita un repositorio público. Todo lo que hay aquí es información pública de SUNAT, sin datos personales.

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

## Datos y fuentes (verificados el 01/12/2026)

- Límites de NRUS, RER, RMT y RG: [gob.pe/280](https://www.gob.pe/280) (SUNAT).
- UIT 2026 = S/ 5 500, DS N.º 301-2025-EF → 1700 UIT = S/ 9 350 000.
- Cronograma de obligaciones mensuales 2026: [sunat.gob.pe](https://www.sunat.gob.pe/orientacion/cronogramas/2026/cObligacionMensual2026.html).
- Cuotas del Nuevo RUS (categoría 1: S/ 20; categoría 2: S/ 50): charlas de SUNAT. **Pendiente confirmar la cuota de la categoría 2** con una fuente oficial; la de la categoría 1 viene de la propuesta.

## Mantenimiento (al inicio de cada año)

1. Actualizar `uit` en `data/reglas.json` (y la fecha `actualizado`).
2. Actualizar la URL en `tools/generar_cronograma.py` y correr `python3 tools/generar_cronograma.py`.
3. Subir el número de versión `CACHE` en `sw.js`.
4. Correr `node tests/run-tests.js` y corregir los valores esperados del cronograma en la prueba RF-05.

## Límites conocidos

- El motor no pregunta por el valor de los activos fijos ni por la actividad económica; los muestra como advertencias («Ten en cuenta»). Algunas actividades no pueden estar en el RER.
- RNF-03 (4 de 5 emprendedores entienden la respuesta) y las entrevistas de la sección 1 requieren personas reales; no se pueden verificar por código.
- Las preguntas libres usan coincidencia de palabras clave (no un modelo de lenguaje): responden bien lo que está en los fragmentos y rechazan el resto.
- Es una orientación: la decisión es del emprendedor o de su contador.
