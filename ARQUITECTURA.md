# KALLPA · arquitectura

> **Qué es este archivo.** Las decisiones de fondo y por qué se tomaron. `PRODUCT.md` dice
> qué hace el producto, `DESIGN.md` cómo se ve, `PLANES.md` a dónde va. Esto es cómo está
> armado por dentro.

## 1. De dónde se parte

KALLPA no nace en blanco: crece sobre Yanapa RUC, que ya está en producción con 13
versiones encima. El 22/12/2026 el estado real era:

- Next.js 16.5 (App Router), React 19.3, Tailwind 4.3. **121 archivos, ~14 100 líneas.**
- **232 pruebas en verde** y `next build` limpio.
- Postgres en Neon con `pg` crudo y seis migraciones propias, aplicadas por
  `tools/migrar.mjs` (transaccional, una sola vez cada una).
- Cuenta por correo con código, contraseña con huella y sal, o Google.
- Tiendas públicas por slug, planes con módulos y cola de dominios: trabajo **sin
  commitear** del mismo día, que es exactamente KALLPA empezando.
- Asistente tributario propio: sistema experto con lógica difusa (`lib/engine.js`,
  1 170 líneas) sobre reglas con su norma (`data/reglas.json`). No redacta: decide.
- CSP estricta, cabeceras de seguridad y cron de avisos ya configurados en `vercel.json`.

Lo que **no** había, y es la distancia real hasta el producto del documento maestro:

| Falta | Hoy | Por qué importa |
|---|---|---|
| Modelo relacional | El negocio entero es un `jsonb` en `cuentas.negocio` | Sin tablas no hay consultas por empresa, ni transacciones, ni índices |
| Multi-empresa | Una cuenta **es** un negocio, 1 a 1 | El documento pide que una persona esté en varias empresas, con rol en cada una |
| Autorización en servidor | El estado vive en el navegador y se sincroniza entero | Hoy el servidor no puede negar lo que no conoce |
| Rutas | Una sola SPA bajo `/`; las pantallas son estado de cliente | El documento pide ~45 rutas en cuatro espacios |
| TypeScript | JavaScript con `jsconfig` | 35 entidades y aislamiento por empresa sin tipos se vuelve frágil |

## 2. Las tres decisiones de la Fase 1

1. **Se evoluciona Yanapa en su sitio**, no se empieza de cero ni se copia. Las 14 100
   líneas, el historial y las 232 pruebas se quedan.
2. **TypeScript estricto y Prisma.** Base sólida para multi-empresa y 35 entidades.
3. **El asistente mantiene las reglas y suma RAG como respaldo.** Las reglas contestan lo
   que saben (régimen, fechas, límites) y no pueden alucinar un monto; el RAG cubre lo que
   no calza con ninguna regla. Cada respuesta dice cuál de los dos contestó
   (`MensajeIA.motor`: `REGLAS` | `RAG` | `MODELO` | `SIN_RESPALDO`).

## 3. Dos capas de datos, a propósito

Conviven y está previsto que convivan un tiempo:

**Heredada.** `cuentas`, `sesiones`, `codigos`, `enlaces`, `avisos`, `enviados`,
`limites`, `opiniones`, `dominios`, `entregas_contador`. Es lo que la app usa hoy con
`lib/db.js` (`pg` crudo). El negocio entero vive en `cuentas.negocio` como documento, se
sincroniza por revisión (`lib/nube.js`) y resuelve conflictos entre dispositivos.

**Nueva.** 33 tablas relacionales (`empresas`, `productos`, `ventas`, …), creadas por
`db/migraciones/007_kallpa_multiempresa.sql`. **Nacen vacías y nadie las lee todavía**:
crear el esquema no cambia el comportamiento de nada.

La red de seguridad está en `prisma.config.ts`: las tablas heredadas están declaradas en
`tables.external`, así que Prisma las conoce y las consulta pero **nunca** genera una
migración que las altere o las borre. Una prueba lo comprueba en cada `npm test`.

Las migraciones las sigue aplicando `tools/migrar.mjs`, no `prisma migrate`: una sola
bitácora en producción y ninguna posibilidad de que dos sistemas se pisen. Prisma genera
el SQL y valida el esquema; aplicarlo es del runner propio.

### El traspaso del jsonb a tablas
Es una fase entera, no un paso. Orden previsto: crear `empresas` y `membresias` desde las
cuentas que ya existen → copiar productos, ventas, compras y gastos del `jsonb` a sus
tablas → leer de las tablas y escribir en ambas → dejar de escribir el `jsonb`. Las
columnas heredadas quedan marcadas en el esquema y se vacían **al final**, con los datos
ya comprobados en los dos lados.

## 4. Aislamiento entre empresas

La regla es que ninguna consulta pueda cruzar empresas, y que no dependa de que alguien se
acuerde:

- Toda entidad de negocio lleva `empresaId`, y **todos** sus índices empiezan por ahí.
- La única excepción es `Tienda.@@index([publicada])`, declarada en el esquema y en la
  prueba con su motivo: el portal público y el panel listan tiendas de todas las empresas
  a propósito. Quien agregue otra excepción tiene que justificarla en el mismo sitio.
- La autorización va en el servidor. Ocultar un botón no es autorizar.
- El dinero es `numeric(12,2)` y las cantidades `numeric(12,3)`. Una prueba falla si
  aparece un `Float` o si un monto deja de ser `Decimal`.
- Lo financiero no se borra: `borrado_el` en vez de `DELETE`. Ninguna migración contiene
  `DROP TABLE`, `TRUNCATE` ni `DELETE FROM`, y una prueba lo verifica.

## 5. Planes

Los cuatro planes viven en la tabla `planes`, sembrados por la migración 007, con sus
módulos y sus topes. El panel administrativo cambia precio, módulos y límites sin tocar un
despliegue. **Los precios (S/ 0, 29, 59 y 119) y los topes son propuesta, no promesa:**
ningún emprendedor los ha aceptado todavía, igual que advierte `PLANES.md`.

Bajar de plan no borra nada: se achica la lista de módulos, las filas se quedan y vuelven a
verse al subir. Una prueba comprueba que cada nivel abre más módulos que el anterior y que
ninguno pierde los que ya tenía.

**Resuelto en la Fase 2.** En el servidor manda la tabla: `lib/planesServidor.ts` la lee
con una caché de 60 s y, si la base no contesta, se cae a los valores de `lib/planes.js`
—que una caída de la base cierre módulos que alguien paga sería peor que el fallo—.
`lib/planes.js` se queda para dos cosas que no dependen de la base: lo que necesita el
navegador, que no puede consultar Postgres, y la heurística `sugerido`.

Al unificarlas, Radar Free **gana** productos, ventas y tienda, que el documento del
producto le da y el código no. Nadie pierde un módulo: una prueba comprueba que cada plan
de la tabla incluye, como mínimo, lo que incluía en el código.

## 5 bis. Las dos puertas

Antes de tocar nada se preguntan dos cosas distintas, y hacen falta las dos:

- **¿Su rol le deja hacer esto?** `exigirRol(ctx, accion)`. Los permisos se enumeran por
  lo permitido, nunca por lo prohibido, así que una acción nueva nace cerrada para todos.
  Solo el propietario toca la suscripción o borra la empresa; el contador mira lo
  financiero pero no registra ventas.
- **¿Su plan abre este módulo?** `exigirModulo(ctx, modulo)`.

Un rol de sobra no abre un módulo que el plan no incluye, y al revés tampoco.

Las pantallas del panel vuelven a hacer las dos preguntas en el servidor, aunque el menú
ya haya escondido lo que no toca: esconder no es proteger. Y lo que el plan cierra no
desaparece sin explicación, dice qué es y cómo se abre.

La lógica pura vive en `lib/permisos.ts`, sin base, sin cookies y sin Next, para poder
probarla sin levantar la app. `lib/empresa.ts` pone encima la sesión, la membresía y el
plan. El filtro por empresa se arma siempre con `enEmpresa(ctx, …)`, que **pisa** cualquier
`empresaId` que venga de fuera: una petición no puede apuntar a otra empresa ni por
descuido ni a propósito. `tests/aislamiento.ts` lo comprueba contra un Postgres de verdad.

## 5 ter. Los números, y de dónde salen

`lib/consultas.ts` es el único sitio donde se calcula un indicador, y lo hace sumando
filas. Ningún modelo de lenguaje produce una cifra de ahí. Tres cuidados que están en
el código y en las pruebas, no solo aquí:

- **Lo que no se puede calcular se dice.** Si ninguna venta del mes tiene costo, el
  margen no sale como `S/ 0.00`: la tarjeta explica que falta el dato.
- **Una estimación se presenta como estimación, con su alcance.** El margen dice sobre
  qué porcentaje de las ventas se calculó, y cuántas líneas usaron el costo actual del
  producto porque aquella venta no guardó el suyo.
- **Lo estimado no se guarda como si fuera un dato.** El costo de hoy se usa para
  calcular al vuelo; escribirlo en la fila de una venta de hace un año sería inventarse
  un dato que nadie anotó.

El stock tampoco es un número guardado: se suma del kárdex, con el signo que le da el
tipo de movimiento. Así siempre cuadra con los movimientos que lo explican.

### El traspaso

`lib/traspaso.ts` pasa un negocio del `jsonb` a las tablas, y `tools/traspaso.ts` lo
recorre cuenta por cuenta. El ensayo no adivina: ejecuta todo dentro de una transacción
y la deshace, así que lo que informa es exactamente lo que pasaría.

Qué se mueve: identidad, plan, membresía, tienda, catálogo (con el stock como primer
movimiento del kárdex), ventas, compras, gastos, proveedores, cuentas por cobrar y por
pagar, y los pagos posteriores. Lo que **no** se mueve, porque el `jsonb` no lo tiene:
los clientes. Allí una venta nunca guardó a quién se le vendió, y poner un nombre sacado
de la nota sería inventárselo.

El IGV tampoco se reparte en el traspaso. El `jsonb` guarda el total; el desglose depende
del régimen y lo sabe el motor de reglas. Guardar un IGV calculado a ojo sería escribir
una cifra tributaria falsa en la base.

## 5 quater. Lo primero que el panel escribe

Registrar una venta (`lib/ventasServidor.ts`) es la primera operación que cambia la base
desde el panel. Toca cuatro cosas a la vez, dentro de una transacción: la venta y sus
líneas, el kárdex, la deuda si fue fiada, y el cliente si se anotó su nombre.

Lo que llega del navegador no se cree: la Server Action lo valida con Zod, vuelve a
exigir rol y plan, y busca cada producto **dentro** de la empresa, así que el id de un
producto ajeno no se puede vender ni mandándolo a mano.

Tres decisiones con su motivo:

- **El stock puede quedar negativo y la venta se registra igual.** Ya ocurrió en el
  mostrador; si el sistema la rechaza, el sistema miente sobre lo que pasó. Lo que se
  hace es avisar, porque un negativo significa que falta anotar una compra.
- **El costo se copia a la línea al vender.** Así el margen de esa venta queda fijado
  con el costo que el producto tenía ese día, y no cambia si mañana sube.
- **El número es interno y correlativo, con serie «A».** No es la serie de una boleta ni
  de una factura: esas las da SUNAT y todavía no se emiten desde aquí.

El IGV sigue sin calcularse, por lo mismo de siempre: depende del régimen, y ponerlo a
ojo sería inventarse una cifra tributaria.

### Comprar: el stock sube y el costo se promedia

`lib/comprasServidor.ts` registra compras de mercadería y gastos, que son cosas distintas
y por eso pasan por puertas distintas: la compra pide `comprar`, el gasto pide `finanzas`.
El almacenero anota mercadería; el contador anota el alquiler. Un gasto **no** toca el
kárdex: si el alquiler entrara al inventario, el stock dejaría de significar nada.

Una compra sube el stock y recalcula el costo del producto por **promedio ponderado**:
lo que ya había, al costo que tenía, más lo que entra, al costo que costó. Si no había
stock, manda el costo nuevo. El cambio **se dice en pantalla**: que el costo de un
producto cambie solo y en silencio es de las cosas que hacen desconfiar de un sistema.

### Las cifras de una norma no se escriben en el código

El aviso de bancarización usa el monto de `data/reglas.json` (`constantes.bancarizacion`)
y enseña el enlace de SUNAT que está en `fuentes`. `lib/constantes.ts` es el único sitio
que las lee, y falla si falta la constante en vez de poner un número por defecto. Si
SUNAT cambia el monto, se cambia el archivo de reglas y no hay que tocar código. Una
prueba comprueba que el código y el archivo digan lo mismo.

### Una Server Action es una puerta a la base desde internet

Las tres que hay (`ventas`, `compras`, `finanzas`) hacen lo mismo y en el mismo orden:
validan con Zod lo que llega, exigen sesión, exigen rol y módulo, y escriben dentro de
una transacción. Una prueba recorre todos los `acciones.ts` del proyecto y falla si a
alguno le falta cualquiera de esas cinco cosas, para que una acción nueva no nazca
abierta por descuido.

### Cobrar lo fiado, que es lo que cierra el círculo

Una venta al fiado deja una deuda. `lib/cobrosServidor.ts` registra la plata cuando
entra, y el pago **no se guarda suelto**: en la misma transacción baja el saldo de la
deuda y se recalcula su estado. Un pago anotado junto a una deuda que sigue entera es
peor que no haber anotado nada.

Tampoco se puede cobrar de más. No es escrúpulo: un saldo negativo se arrastraría a
los totales de finanzas y nadie entendería de dónde salió. La deuda se busca siempre
dentro de la empresa, así que el id de una deuda ajena no es un error de permisos: es
una deuda que no existe.

### El inventario se corrige contando, no editando

El kárdex es un libro al que solo se añade. Por eso «corregir el stock» escribe un
movimiento nuevo con la diferencia y no toca ninguna fila vieja: si alguien contó mal
ayer, se ve que contó mal ayer.

Se pide **lo contado**, no la diferencia. Quien hace inventario cuenta sacos; pedirle
la resta es pedirle que se equivoque. Y el signo sigue viniendo del tipo: un ajuste
que baja el stock se guarda como SALIDA, no como AJUSTE negativo, para no romper esa
regla en el resto del sistema. Para poder distinguirlo igualmente de una venta, el
movimiento lleva `referenciaTipo = 'ajuste'`: queda en una columna que se filtra, no
perdido dentro de un texto libre.

### Impuestos: aquí no se calcula ningún impuesto

`lib/impuestosServidor.ts` suma filas y se las entrega al motor que ya existía
(`lib/engine.js`), que es quien conoce las tasas, los topes y los regímenes, con sus
fuentes en `data/reglas.json`. Si mañana cambia el IGV, ese archivo no se toca. Si
alguna vez aparece una tasa escrita ahí, es un error.

Las pruebas siguen la misma regla: **no repiten ninguna tasa**. Comprueban que lo que
sale a pantalla sea exactamente lo que el motor calcula con esos mismos totales. Una
prueba que repitiera el 18 % sería una segunda copia de la ley, y la copia envejece
sola.

Tres cuidados más:

- Solo lo comprado **con factura** da crédito fiscal. Una boleta no, y la pantalla
  dice cuánto se quedó fuera por eso.
- El saldo a favor del IGV se arrastra de un mes al siguiente, y **un mes sin nada
  anotado corta la cadena**: suponer que siguió igual sería inventar.
- Sin régimen no se estima nada y sin RUC válido no se dan fechas. Se nombra lo que
  falta y se enlaza dónde ponerlo. El RUC se comprueba con su dígito verificador, que
  existe justo para cazar el error de tecleo: un RUC mal escrito daría las fechas de
  otro contribuyente.

Todo lo que sale de ahí es una **estimación**, y la pantalla lo dice con el aviso que
está escrito en las reglas, con la fecha de las reglas. No reemplaza a un contador.

### El respaldo del apagón tenía un agujero

`lib/planesServidor.ts` sirve los planes de la tabla y, si la base no contesta, un
respaldo del código. Ese respaldo salía de `lib/planes.js`, cuyo `incluye` es la lista
que se le enseña a la gente en la página de precios, redactada para leerse. No
coincidía con los módulos que abren pantallas, así que **cada vez que Neon tardaba un
segundo, a un cliente de pago se le cerraban finanzas, clientes e inventario**: justo
lo que el respaldo tenía que evitar.

Ahora la lista de respaldo vive en `planesServidor.ts` y una prueba la compara con la
semilla de la migración 007, y falla si se separan.

### Dos trampas que ya costaron caras

**Un `.ts` nunca puede llamarse como un `.js` que ya existe.** Pasó con `lib/planes.ts` y
con `lib/ventas.ts`: el import se resolvía al archivo nuevo sin avisar, TypeScript no
decía nada y el build reventaba lejos de la causa. Por eso los módulos nuevos que chocan
llevan sufijo (`planesServidor`, `ventasServidor`), y hay una prueba que lo vigila.

**Una columna `date` se formatea en UTC, no en hora de Lima.** Prisma la devuelve como
medianoche UTC; en Lima (UTC−5) eso retrocede cinco horas y toda la app mostraba el día
anterior. Para «ahora» sí manda Lima, y eso vive aparte en `hoyISO` y `mesActual`.

## 6. Las tiendas y sus direcciones

Primera implementación: **`<dominio>/tienda/<slug>`**, un solo proyecto en Vercel. No se
crea un proyecto ni un subdominio `*.vercel.app` por negocio: Vercel no reparte subdominios
arbitrarios dentro de un mismo proyecto.

La ruta pasó de `/t/<slug>` a `/tienda/<slug>`. El prefijo corto se repartió en enlaces, así
que `next.config.mjs` lo redirige permanente en vez de romperlo.

`proxy.ts` (antes `middleware.js`; Next 16 renombró la convención y el proxy siempre corre
en Node) resuelve por host: el dominio de la plataforma entra derecho, `<negocio>.<dominio>`
reescribe a la tienda de ese negocio, y un dominio propio entra a buscarse en la tabla
`dominios`. Los dominios de la plataforma salen de `DOMINIOS_PRINCIPALES` y
`DOMINIO_TIENDAS`, no del código.

> **Incompleto, y era así antes de esta fase:** la rama de dominio propio reescribe hacia
> `/tienda/_dominio/<host>`, y esa página todavía no existe. Hoy termina en «esta tienda no
> está abierta». La cola de `dominios` sí está; falta resolverla.

## 7. Variables de entorno

Las que el código ya lee:

| Variable | Para qué | Dónde |
|---|---|---|
| `DATABASE_URL` | Postgres de Neon, agrupada (pooler). La usan `lib/db.js` y `lib/prisma.ts` | Vercel y `.env.local` |
| `DATABASE_URL_UNPOOLED` | Conexión directa, para migraciones | Vercel y `.env.local` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Entrar con Google (público, va al navegador) | Vercel y `.env.local` |
| `ADMIN_CORREO` | Quién abre el panel del sistema. Se comprueba **en el servidor** | Vercel y `.env.local` |
| `GMAIL_USER`, `GMAIL_APP_PASSWORD` | Enviar los avisos por correo | Solo Vercel |
| `CORREO_SMTP` | Servidor de correo alterno (en local apunta al de mentira) | Opcional |
| `CRON_SECRET` | Que solo Vercel dispare `/api/cron/avisos` | Solo Vercel |
| `VERCEL_TOKEN`, `VERCEL_PROJECT_ID`, `VERCEL_TEAM_ID` | Dar de alta dominios propios | Solo Vercel |
| `DOMINIOS_PRINCIPALES` | Dominios que son la plataforma, separados por coma | Opcional, tiene valor por defecto |
| `DOMINIO_TIENDAS` | Sufijo bajo el cual `<negocio>.<dominio>` es una tienda | Opcional, tiene valor por defecto |

Las que harán falta y **todavía no existen** (no hay proveedor conectado; la arquitectura
queda lista y nada finge funcionar sin ellas):

| Variable | Para qué | Cuándo |
|---|---|---|
| `IA_PROVEEDOR`, `IA_API_KEY`, `IA_MODELO` | Modo general del asistente y redacción de recomendaciones | Fase 4–5 |
| `EMBEDDINGS_MODELO` | Vectores de los fragmentos de SUNAT (`vector(1536)`) | Fase 4 |
| `PAGOS_PROVEEDOR`, `PAGOS_API_KEY`, `PAGOS_WEBHOOK_SECRET` | Cobrar las suscripciones | Fase 8 |
| `S3_*` | Fotos de productos y logos (hoy van como data URL en el `jsonb`) | Fase 6–7 |

Ninguna clave de IA, de base o de Vercel se expone al navegador: solo `NEXT_PUBLIC_*` sale,
y la única que hay es el cliente de Google, que es público por diseño.

## 8. Fases

| Fase | Qué | Estado |
|---|---|---|
| 1 | Auditoría, TypeScript, Prisma, identidad visual, `proxy.ts` | **Hecha** |
| 2 | Empresas, membresías, roles; planes leídos de la base; traspaso del `jsonb` | Hecha |
| 3 | Rutas de los cuatro espacios y módulos sobre tablas; el resto del `jsonb` | **En curso**: el panel `/app` está completo — resumen, ventas, productos, compras, clientes, inventario, finanzas, impuestos y los datos del negocio. Faltan los espacios público y administrativo |
| 4 | Asistente: reglas primero, RAG con citas después | |
| 5 | Inteligencia empresarial: hallazgos calculados en servidor | |
| 6 | Tienda por rubro, pedidos, fotos, SEO | |
| 7 | Inventario avanzado, compras, proveedores, finanzas | |
| 8 | Panel administrativo, suscripciones y pagos | |
| 9 | Pruebas de aislamiento, seguridad, optimización | |

Al cerrar cada fase: `npm test`, `npm run build`, y las pantallas a 320, 390, 768, 1024 y
1440 px en claro y oscuro, como pide `AGENTS.md`.

## 9. Lo que la IA no puede hacer

Vale para el asistente y para la inteligencia empresarial, y el esquema lo sostiene:

- **Ningún número lo inventa un modelo.** Los indicadores se calculan en el servidor y se
  guardan en `hallazgos.datos` con los números que los respaldan.
- `hallazgos.naturaleza` distingue `DATO`, `ESTIMACION` y `PREDICCION`. Una estimación
  nunca se presenta como un hecho.
- Una recomendación explica qué se detectó, qué lo respalda, qué significa, qué hacer y qué
  mirar después. **No ejecuta nada sola:** no compra, no cambia precios, no mueve stock.
- Sin datos suficientes no hay conclusión. El motor de reglas ya se comporta así y las
  pruebas lo fijan («con menos de 3 meses no opina»).
- En modo SUNAT estricto, sin documento que respalde no hay respuesta: se dice que no se
  encontró respaldo. Las fuentes no cambian según el plan.

## El portal público, y por qué la app se mudó de `/`

`/` era la aplicación entera: un SPA de cliente que elige pantalla por el ancla. Funciona,
y el documento maestro prohíbe quitar lo que funciona, pero `/` también tiene que ser la
puerta de entrada de alguien que todavía no sabe qué es esto —y una página que solo existe
después de ejecutar JavaScript no la lee un buscador ni se ve al pegar el enlace.

Se eligió mudar el SPA a `/asistente` y dejar `/` para el portal. Las otras dos opciones
que había eran dejar `/` como estaba y colgar el portal de otra dirección (el portal
quedaba en segundo plano, que es justo lo contrario de lo que hace falta), o que `/`
decidiera según la galleta de sesión (deja de poder servirse estático, que es lo que hace
que abra rápido con datos móviles).

Mudarse obligó a mover con la app todo lo que apuntaba a ella, que es donde estaba el
riesgo de romper algo sin enterarse: el `start_url` del manifiesto —si no, la app instalada
abriría en una página de marketing—, el salto después de confirmar la cuenta, el `redirect`
del panel cuando no hay sesión (ahora va a `/asistente#entrar`, directo al formulario, que
es mejor que antes) y el logo. Hay una prueba, «El asistente siguió existiendo al mudarse
de ruta», que comprueba esas cuatro: son las que al romperse no dan error, solo dejan a
alguien en el sitio equivocado.

El portal vive en un grupo de rutas, `app/(portal)/`, para compartir cabecera y pie sin que
el paréntesis salga en la dirección. `/` y `/funcionalidades` se sirven estáticas; `/planes`
no, porque lee la tabla `planes`.

### Lo que el portal no hace, a propósito

No hay botón de pagar. No hay proveedor de pagos conectado, y un botón que no cobra hace
creer que ya se paga. Los precios no están escritos en el código: salen de la tabla, la
misma que mira el servidor para decidir qué abre cada plan, porque si pudieran separarse
alguien leería un precio y se le cobraría otro. Una prueba comprueba que no haya ni un
precio literal en esa página.

El listado de cada plan tampoco está escrito a mano: sale de los módulos de verdad del
plan, pasados por `lib/modulos.ts`, que les pone nombre en castellano y dice cuáles todavía
no se pueden abrir. Los que no, salen marcados con un reloj en vez de escondidos: esconderlos
sería mentir sobre lo que el plan dice incluir, y enseñarlos como listos sería vender humo.
Otra prueba comprueba que todo módulo de la semilla tenga su nombre, para que ninguno
aparezca como un código suelto delante de quien está decidiendo si paga.

Y la portada dice las tres cosas que no hace —no emite ante SUNAT, no presenta la
declaración, no cobra— en la portada y no en una página de términos. Quien se entera tarde
de la primera puede dejar de emitir por su cuenta y llevarse una multa.

## El panel del sistema, y la única excepción al aislamiento

`/admin` es para quien lleva KALLPA, no para quien lleva un negocio. Ya existía un panel
así sobre el mundo heredado (`/api/admin` sobre el jsonb de `cuentas.negocio`); sigue
donde estaba. El nuevo mira lo que mira el resto del sistema: las empresas, sus planes y
sus suscripciones.

`lib/adminServidor.ts` es **el único archivo que consulta por encima de todas las
empresas**. Todo lo demás pasa por `enEmpresa(a, …)`, que mete el `empresaId` del contexto
en cada `where` para que una empresa no pueda ver a otra ni equivocándose. Por eso ese
archivo lleva tres reglas escritas en su cabecera y vigiladas por pruebas:

1. **Cada consulta empieza por `exigirAdmin()`**, aunque el layout ya lo haya comprobado.
   El layout se puede olvidar en una ruta nueva; una consulta que mira a través de todas
   las empresas no puede fiarse de eso. Una prueba recorre las funciones exportadas y
   falla si alguna no la llama.
2. **Se devuelven cuentas y fichas, no contenidos.** Cuántas ventas lleva una empresa, qué
   plan tiene y cuándo se movió: sí. Qué le vendió a quién y por cuánto: no. Hay una
   prueba que falla si el panel empieza a pedir renglones de venta, clientes o pagos.
   «No utilices información de una empresa en el contexto de otra» no deja de valer porque
   quien mire sea el administrador.
3. **Nada de lo que hace el panel borra una fila.** Una prueba busca cualquier `delete` y
   falla si aparece.

### Por qué contesta 404 y no «no tienes permiso»

Un 403 confirma que ahí hay un panel; un 404 no cuenta nada. `app/admin/layout.tsx` llama
a `notFound()`, así que para cualquiera que no sea el administrador las rutas del panel son
indistinguibles de una inventada. Comprobado con el servidor levantado: `/admin`,
`/admin/empresas` y `/admin/planes` contestan 404 sin sesión, igual que `/no-existe`.

Esa indistinguibilidad costó un arreglo que no se veía venir. El layout tenía un
`metadata.title`, y ese título se le ponía **también al 404** que ve quien no es
administrador: su `<title>` quedaba distinto al de una ruta inventada, y comparando los dos
se podía saber que `/admin` existe. El título lo pone ahora cada pantalla, y los dos 404
salen idénticos.

Quién manda sale de `ADMIN_CORREO`, una variable de entorno: no está en el código, no se
decide en el navegador y no hay pantalla que lo regale con un clic. La decisión vive en
`lib/admin.ts`, aparte de `lib/adminServidor.ts`, porque aquel importa `next/headers` para
leer la sesión y un archivo que lo importa no se puede cargar en una prueba suelta. Así la
puerta se prueba a conciencia, que es lo menos que merece el permiso más alto del sistema.
Lo más importante que comprueba: **sin la variable configurada no entra nadie**, ni con el
correo vacío.

### Bajar de plan no borra nada: comprobado, no prometido

Se movió un negocio de verdad de `impulso` a `radar` desde el panel y se contaron las filas
antes y después:

| | productos | ventas | renglones | kárdex | clientes | deudas | gastos |
|---|---|---|---|---|---|---|---|
| antes | 5 | 7 | 4 | 7 | 1 | 2 | 3 |
| después | 5 | 7 | 4 | 7 | 1 | 2 | 3 |

Se cerraron 12 módulos y no se borró ni una fila. `/app/inventario`, `/app/finanzas` y
`/app/clientes` pasaron a decir «tu plan todavía no abre esta sección» —la restricción es
real, no un menú escondido— y `/app/productos` siguió abierta, que es lo que radar incluye.
Al devolverlo a `impulso` volvieron a abrirse las tres, con todo dentro. El cambio queda en
`cambios_suscripcion` con quién lo hizo, por qué y qué módulos se cerraron.

### Los planes se editan sin desplegar

`/admin/planes` cambia precio, nombre y descripción, y abre o cierra un plan a nuevas altas.
Lo que se cambia ahí sale al momento en `/planes`, la página pública, porque las dos leen la
misma tabla: comprobado subiendo Arranque Perú de S/ 29 a S/ 35 y viéndolo en la página
pública, y devuelto después. Eso obliga a llamar a `olvidarPlanes()` tras cada edición, y
hay una prueba que falla si una función que edita un plan se olvida de hacerlo.

**Los módulos no se editan desde ahí**, a propósito: son lo que decide qué ve cada negocio,
y tocarlos con un clic le cerraría pantallas a gente que está trabajando sin que quede
constancia de por qué. Van en una migración, que se revisa y queda escrita.

### Dos guardianes que no servían

Al escribir las acciones del panel, la prueba que vigila las Server Actions las pilló: les
exigía `exigirContexto()`, que pregunta «¿cuál es tu empresa?», y el administrador no es de
ninguna. Se le enseñó la regla que les toca en vez de dejarlas fuera.

Y al comprobar que el guardián nuevo mordía —quitando la llamada a mano— resultó que **no
mordía**: estos archivos explican en su cabecera por qué puerta pasan, y buscar
`exigirAdmin()` en el texto entero lo encontraba en la explicación aunque la llamada no
estuviera. El guardián viejo tenía el mismo agujero desde siempre. Ahora los dos quitan los
comentarios antes de mirar: se vigila el código, no lo que el código dice de sí mismo.

## El asistente tributario: responde con documentos o no responde

El documento pide un RAG con citas verificables. Lo que había ya era medio camino, y mejor
de lo que parecía: `lib/engine.js` traía un buscador TF-IDF afinado para esto —sabe que
«¿Nuevo RUS o RER?» es una comparación, y que «¿qué pasa si declaro tarde?» pregunta por la
multa y no por la fecha— y `data/fragmentos.json` traía treinta trozos de documentos
oficiales de SUNAT, gob.pe y El Peruano, copiados con su enlace. No se reescribió ninguno
de los dos.

### Por qué esto no puede inventarse una norma

No es que se le pida que no invente: **es que no tiene con qué**. Lo único que devuelve
cuando encuentra algo es el texto guardado de un fragmento, con su enlace. No hay ningún
paso donde se redacte, se resuma ni se complete. Un modelo que redactara la respuesta podría
equivocarse en una tasa y sonaría igual de seguro; esto no puede, porque no escribe.

De ahí que `encontrado: false` sea una respuesta normal y no un fallo. Hay tres pruebas que
lo sostienen, y las tres corren contra el corpus entero:

1. **Nunca contesta sin cita.** Se preguntan las treinta preguntas del corpus y se comprueba
   que ninguna respuesta afirmativa sale sin enlace.
2. **El texto está guardado tal cual.** Aunque hubiera cita, si el texto no fuera el del
   documento, la cita estaría respaldando algo que el documento no dice.
3. **Lo que no sabe lo dice.** Incluso con una pregunta tributaria que suena a lo que sabe
   —la tasa del ISC para cerveza artesanal— contesta que no la tiene. Comprobado también en
   el navegador, con el servidor levantado.

### El modo general, que no existe

El documento pide dos modos. El general necesita un proveedor de IA y no hay ninguno
conectado: `IA_PROVEEDOR` e `IA_API_KEY` están documentadas más arriba y vacías.
`hayGenerador()` dice la verdad sobre eso y la pantalla la enseña: «no hay ninguna
inteligencia artificial conectada, así que no puedo conversar ni opinar sobre tu caso».
No se simula. Un modo general fingido sería texto inventado con aspecto de respuesta
oficial, que es lo peor que puede hacer algo que la gente usa para decidir cuánto paga.
Hay una prueba que falla si aparece una clave escrita en el código o un cliente de IA
importado sin que nadie haya conectado nada.

### El corpus: de la base, y si no, de la semilla

`npm run indexar` pasa `data/fragmentos.json` a `documentos_sunat` + `fragmentos_sunat`.
Es idempotente: un documento se reconoce por su enlace y solo se vuelve a trocear si cambió
su texto (el hash va sobre el texto, no sobre las claves de búsqueda: afinar la búsqueda no
es que el documento haya cambiado). Los slugs se conservan porque son lo que guardan las
opiniones de la gente; si un reindexado los cambiara, «esta respuesta me sirvió» quedaría
apuntando a otra cosa.

Si la base está vacía o no contesta, se lee la semilla. Igual que con los planes: que la
base falle no puede dejar sin respuesta a quien pregunta cuándo declara. **El buscador es el
mismo en los dos casos**, y hay una prueba que compara las treinta respuestas por los dos
caminos: dos buscadores darían dos respuestas distintas a la misma pregunta y nadie lo
notaría.

Los embeddings quedan nulos. `EMBEDDINGS_MODELO` está documentada y vacía; la búsqueda por
palabras clave funciona sin modelo, que es como funciona hoy.

### Lo que costó: una migración que tumbó todo lo demás

La migración 012 añade tres columnas a `fragmentos_sunat`, que es una tabla de la migración
008, la de pgvector. Y pglite no trae pgvector, así que tanto las pruebas como
`npm run local` se saltan la 008 entera… y la 012 fallaba con «la tabla no existe», lo que
**tumbó todas las pruebas con base y el entorno local completo**.

El arreglo va en los dos sitios y es el mismo: una migración que falla porque le falta una
tabla que otra migración saltada no llegó a crear, se salta también. Se mira qué tabla
nombra el error contra las que se sabe que no se crearon, no se tragan los fallos a ciegas.

### Qué se puede responder, y cómo ampliarlo

`/admin/documentos` enseña el corpus. No es un detalle técnico: **es exactamente el alcance
del producto**. Si una pregunta frecuente no tiene documento, la respuesta es «no lo sé»
hasta que alguien añada ese documento. Ampliar lo que el asistente sabe es añadir documentos,
no ajustar un modelo.

## Inteligencia del negocio: cada número con su grado

El documento pide indicadores calculados en el servidor, que el modelo no invente cifras,
y que se distinga dato de estimación, de predicción y de recomendación. Esto último no es
un detalle de presentación: **es la funcionalidad**.

### La escalera

Cada cosa que se le dice a alguien sobre su negocio es de uno de cuatro tipos, y
confundirlos es la manera más fácil de mentir sin decir una sola mentira:

| grado | qué es | ejemplo |
|---|---|---|
| dato | pasó, está en las filas | «Tienes S/ 2 517.93 parados en mercadería» |
| estimación | pasó, pero el cálculo supone algo | un margen sobre las ventas que sí guardaron su costo |
| predicción | no ha pasado | «si sigues a este ritmo, el mes cerraría en…» |
| consejo | qué conviene mirar | «repón el arroz: te queda para 4 días» |

El grado viaja con cada hallazgo y la pantalla lo enseña como etiqueta. Una predicción
pintada como dato es lo que hace que alguien compre mercadería que no va a vender.

### Todo número trae sus cuentas

Cada hallazgo lleva un `porque`: las cifras con las que se sacó, escritas de forma que se
puedan rehacer a mano. `S/ 235.80 ÷ 22 × 31 = S/ 332.26` no es decoración; es la manera de
que quien lo lee pueda no creerse el número.

Hay una prueba que **resuelve esa aritmética** y comprueba que da lo que dice que da. Hizo
falta: la primera versión solo miraba que el número apareciera escrito en el texto, y al
inflar a propósito la proyección por 1.5 no saltó, porque el hallazgo construye su
explicación a partir del mismo número que enseña y la mentira quedaba citada en los dos
sitios. Un guardián que no muerde es peor que ninguno, porque da tranquilidad.

### Con pocos datos no se calcula

Tres ventas no son una tendencia. `SUFICIENTE` fija dónde está la raya y por qué:

- **tres días distintos con venta** para hablar del ritmo de un producto. Lo que decide si
  hay ritmo no es cuánto se vendió, sino en cuántos días: veinte unidades en una tarde es
  un golpe, no una costumbre.
- **diez días del mes** para proyectar el cierre. A día 3, multiplicar por diez lo que se
  lleva convierte una buena mañana en un mes récord, y alguien compra con eso.

Cuando no llega, se dice qué falta: «solo se vendió en 1 día de los últimos 30: con eso no
hay ritmo del que fiarse». Eso es más útil que un número con dos decimales sacado de nada,
y la pantalla lista aparte los productos de los que no puede decir nada.

### Los consejos no hacen nada

No cambian un precio, no encargan mercadería, no mandan mensajes. Proponen, enseñan de
dónde salen y dejan un enlace a la pantalla donde hacerlo a mano. Hay una prueba que
comprueba que el destino de un consejo es una ruta de la app sin parámetros: nada que
dispare una acción al abrirse.

### Dónde vive cada cosa

`lib/inteligencia.ts` no toca la base: ahí está todo el criterio, y por eso se prueba
entero con datos de mentira. `lib/inteligenciaServidor.ts` solo trae filas y las suma.
Ningún modelo de lenguaje produce una cifra de aquí, y hay una prueba que falla si aparece
un cliente de IA importado.

La pantalla pide la acción `finanzas`, no `leer`: enseña márgenes, costos y quién debe, y
quien atiende el mostrador no tiene por qué ver cuánto gana el negocio en cada cosa.

### El aislamiento, probado

La pantalla lee de seis tablas, y cualquiera mal acotada mezclaría dos negocios. Hay cinco
pruebas con dos empresas sembradas: que la inteligencia de una no nombre ni un producto de
la otra, que cada una saque sus propias cuentas y no las sumadas, y que un negocio recién
abierto reciba un aviso en vez de un informe lleno de ceros.

## El panel del sistema, ampliado: la gente y la salud

El panel ya enseñaba los negocios. Faltaban las dos cosas que se preguntan cuando algo
va mal: **quién está usando esto** y **qué está conectado**.

### Gente

`/admin/gente` lista a las personas con cuenta: cuándo se dieron de alta, cómo entran
—contraseña, Google, o todavía no entraron—, si tienen la sesión abierta ahora mismo, y
en qué negocios están con qué rol.

Lo que **no** sale, a propósito: la huella de la contraseña, el identificador de Google y
los jsonb `negocio`, `negocios` y `tienda`, que traen el negocio entero de cada persona.
Poder ver todo el sistema no es poder leerle los papeles a nadie. Para saber el tamaño de
un negocio está su ficha, que enseña cuentas —cuántas ventas, cuántos productos— y no sus
datos crudos.

Esto se vigila en dos niveles, porque uno solo no basta: hay pruebas que leen el código
—que el tipo `PersonaDelSistema` no tenga esos campos, que `clave` solo se use como sí/no—
y además se comprobó sobre el HTML que sirve la página, buscando la forma de un hash y la
de los jsonb. Lo segundo es lo que de verdad prueba que no se filtra; lo primero es lo que
avisa el día que alguien lo rompa sin darse cuenta.

### Sistema

`/admin/sistema` dice qué piezas están puestas y **qué se rompe cuando falta cada una**,
que es lo que hace falta saber cuando algo no anda:

- Firma de sesiones: sin esto nadie puede entrar, aunque la contraseña sea correcta.
- Correo: sin esto nadie puede confirmar su cuenta ni recuperar su contraseña.
- Administrador: sin esto este panel queda cerrado para todos.

Enseña **si** una variable está puesta, nunca su valor. Un panel que imprime la cadena de
conexión convierte una pantalla de administración en una filtración: basta con que alguien
mire por encima del hombro. Hay una prueba que comprueba que el entorno se lee en un solo
sitio, dentro de un `hay()` que devuelve un booleano, y otra que ninguna pantalla del panel
toque `process.env` por su cuenta.

También lleva el estado de la base: migraciones aplicadas, tamaño del corpus, sesiones
vivas y negocios borrados —que conservan sus filas, porque en un sistema que lleva plata
borrar de verdad es perder el rastro de lo que pasó—.

## El rastro de lo que se cambia desde el panel

`auditoria` llevaba desde el primer esquema sin que nadie escribiera en ella. Cambiar el
precio de un plan —que lo ve cualquiera que entre a `/planes`— no dejaba ni una línea, así
que si mañana un precio estaba mal no había forma de saber quién lo puso ni qué había
antes.

Ahora `guardarPrecio` y `activarPlan` llaman a `anotar()`, que guarda quién, cuándo, el
antes y el después. `anotar()` **nunca hace fallar la operación**: si no se puede escribir
el apunte, el cambio ya ocurrió y deshacerlo por eso sería peor; se pierde el rastro de esa
vez y se le deja la pantalla en pie a quien estaba trabajando.

`/admin/movimientos` junta dos fuentes, porque así quedó escrito: los cambios de plan de una
empresa viven en `cambios_suscripcion` desde que se construyó esa pantalla, y lo demás en
`auditoria`. La pantalla dice en voz alta lo que **no** cubre —lo que cada negocio hace en
el suyo—, porque un historial que parece de todo el sistema y no lo es hace que alguien
busque ahí algo que nunca va a aparecer.

Un apunte no se borra ni se corrige. Si algo se hizo mal, lo que queda es el apunte de
haberlo deshecho; se ven los dos.

Dos pruebas lo sostienen: una recorre `adminServidor.ts` y exige que toda función que toque
la base o anote o escriba el cambio de suscripción, y otra que `anotar()` conserve su
`try/catch`.

## Los dos paneles comparten menú

`components/MenuPanel.tsx` lo usan el panel del negocio y el del sistema. Marca la sección
abierta por prefijo, para que la ficha de un negocio siga marcando «Negocios»; la raíz solo
se marca si es exactamente ella, o sería la única entrada siempre encendida.

Los iconos se indexan por nombre, así que un icono que falte compila igual y revienta al
pintar —pasó con el de Finanzas al unificar los menús—. Hay una prueba que compara los
iconos que los menús piden contra los que la tabla tiene.
