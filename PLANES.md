# Yanapa RUC: de guía tributaria a sistema del negocio

> **Estado: plan, no promesa.** Hoy la app es gratis y no cobra nada. Lo que sigue es la idea ordenada, con lo que ya está hecho, lo que falta y lo que no se puede hacer sin permisos de terceros. Precios de otros sistemas: los que publican sus páginas (revisados el 14/12/2026). Los de Yanapa son hipótesis: ningún emprendedor ni contador los ha aceptado todavía.

## 1. Qué hace de verdad un emprendedor en un día

Antes de hablar de módulos, conviene mirar el día de una bodeguera de Puno. En orden, y sin palabras de sistema:

1. **Compra mercadería.** A veces con factura, a veces con boleta, a veces sin nada.
2. **Pone precio.** Casi siempre «a ojo»: lo que costó más algo.
3. **Vende.** Cobra en efectivo, por Yape o fiado. Da boleta solo si se la piden.
4. **Repone.** Se da cuenta de que se acabó algo cuando el cliente lo pide.
5. **Paga cosas fijas:** alquiler, luz, el chico que ayuda los sábados.
6. **A fin de mes,** junta papeles y va donde el contador, o no va y se atrasa.
7. **Nunca sabe** cuánto ganó de verdad: sabe cuánto hay en la caja.

Un ERP para ella no es «módulos». Es que esos siete pasos queden anotados una sola vez y que, de ahí, salgan solos el precio, la reposición, la declaración y la ganancia.

**La idea en una línea:** se anota una vez y sirve para todo. Esa es la ventaja de Yanapa, y ningún competidor peruano la tiene completa.

## 2. En qué se parece y en qué no a lo que ya existe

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

1. **Nadie te dice qué régimen te toca ni te avisa del límite.** Todos empiezan cuando ya sabes en cuál estás. Ahí Yanapa está sola.
2. **Nadie cierra el círculo.** Treinta anota pero no declara. Nubefact factura pero no anota. Alegra hace contabilidad pero cuesta más que la cuota del Nuevo RUS.
3. **Mais MEI (Brasil) es el modelo:** la app gratis, el acompañamiento se paga.
4. **No conviene competir en facturación suelta.** Emprender SUNAT la da gratis.

## 3. Los módulos, y qué necesita cada uno

| Módulo | Qué resuelve | Estado hoy | Qué falta |
|---|---|---|---|
| **Orientación** | Qué régimen, cuándo pago, cuánto, mi límite, mis otros ingresos | **Hecho** | Nada |
| **Ventas** | Boleta y factura, clientes, fiado, cobros | **Hecho, de prueba** | Que valgan ante SUNAT |
| **Compras y gastos** | Gasto por tipo, IGV que se descuenta, gastos fijos automáticos, lectura de facturas XML | **Hecho** | Proveedores como ficha |
| **Productos** | Stock, kárdex, qué reponer, margen por producto | **Hecho** | Costo promedio ponderado, varios almacenes |
| **Impuestos** | Declaración mensual con casillas, SIRE, renta anual, libros | **Hecho** | Presentar por la persona |
| **Reportes** | Ganancia, caja, libros descargables | **Hecho** | Estado de situación, flujo proyectado |
| **Precios** | Cuánto cobrar para ganar lo que quiere | No existe | Fórmula con costo, IGV y margen deseado |
| **Proveedores** | A quién le compro, cuánto le debo, cuándo paga mejor | No existe | Ficha, cuentas por pagar, historial |
| **Caja y bancos** | Yape, efectivo y banco en un solo lugar | A medias (caja) | Conciliación, varios medios |
| **Planilla** | Trabajadores, pagos, EsSalud | No existe | Es un mundo aparte; conviene al final |
| **Tienda virtual** | Vender por internet con su catálogo | No existe | Dominio, catálogo, pedidos |

### Lo que yo agregaría, y no está en la lista de nadie

- **Precio sugerido.** Es lo que más le falta a una bodega: *si esto te cuesta S/ 95 y quieres ganar 40 %, cóbralo a S/ 160; con IGV sería S/ 189*. Sale con lo que ya hay (costo, régimen, IGV) y se nota desde el primer día.
- **Alerta de rentabilidad:** «este producto se vende mucho pero te deja 8 %». Hoy ya calculamos el margen; falta decirlo.
- **Cierre de mes guiado:** un botón que revisa qué falta antes de declarar (compras sin comprobante, ventas sin cobrar, meses sin cerrar).
- **Modo contador:** el asesor ya existe; el paso siguiente es que el emprendedor le dé acceso a su negocio y el contador lo revise desde su propia cuenta.

## 4. Cómo empieza una persona (lo que falta construir)

Hoy el registro pregunta nombre, RUC y rubro. Debería preguntar, en este orden, y configurar el sistema con las respuestas:

1. **¿Qué vendes?** Productos, servicios o los dos. → decide si se activan productos y kárdex.
2. **¿Dónde?** Local, mercado, por redes, a domicilio. → decide si se ofrece tienda virtual.
3. **¿Cuánto vendes al mes, más o menos?** → el régimen y el plan sugerido.
4. **¿Tienes gente trabajando?** → planilla (cuando exista) y el límite del RER.
5. **¿Te piden factura?** → ya se pregunta; decide el régimen.

Con eso, el sistema **se arma solo**: una bodega ve productos y kárdex; un gasfitero no los ve, ve servicios y recibos.

## 5. Los planes

El principio no cambia: **la orientación es gratis siempre.** Cobrarle a quien todavía no se formaliza va contra el objetivo (INEI: Juliaca, 82,3 % de empleo informal en 2025).

| Plan | Para quién | Qué suma | Hipótesis de precio |
|---|---|---|---|
| **Gratis** | Cualquiera | Toda la orientación y el negocio completo: ventas, compras, productos, impuestos, reportes y libros | **S/ 0** |
| **Al día** | Quien declara cada mes | Avisos por WhatsApp, cierre de mes guiado, precios sugeridos | S/ 15 a S/ 25 al mes |
| **Tienda** | Quien vende por redes | Catálogo en internet con su dirección gratuita, pedidos que entran como ventas | S/ 25 a S/ 40 al mes |
| **Con contador** | Quien tiene trabajadores o un problema | Todo lo anterior y un contador colegiado que revisa y responde | Lo fija el contador; Yanapa cobra una parte |
| **Asesor** | Contadores con cartera | Varios negocios, riesgo, fechas, Excel | Por definir con 5 contadores |

**Cómo fijar el precio sin inventarlo:** preguntar a 5 contadores de Puno cuánto cobran al mes por un negocio pequeño, medir cuánto tiempo les ahorra la cartera, y proponer menos que ese ahorro. Si menos de 3 de 5 pagarían, el plan se queda gratis y se busca apoyo institucional.

## 6. La tienda virtual

La idea: que el negocio tenga su página con su catálogo, en una dirección como `rosa.yanaparuc.pe`, incluida en el plan. Un dominio propio (`tejidosrosa.com`) lo contrata el cliente aparte.

**Cómo encaja con lo que ya hay:** los productos, los precios y el stock **ya están**. La tienda es una vista pública de esa misma lista. Un pedido entra como una venta normal y, por lo tanto, entra solo a la declaración. Ese círculo es el valor; la tienda por sí sola no lo tiene.

**Lo que hace falta:** comprar `yanaparuc.pe` (un dominio .pe cuesta alrededor de S/ 100 al año; conviene confirmarlo), configurar subdominios, decidir si hay pago en línea (y si lo hay, la tienda factura: ahí vuelve el tema de los comprobantes con valor) y escribir los términos y la privacidad.

**Mi opinión:** la tienda es lo más vistoso y lo menos urgente. Primero precios y proveedores, que ayudan todos los días; la tienda ayuda a quien ya vende por redes, que son menos.

## 7. Lo que no depende de programar

- **Comprobantes con valor en SUNAT.** Hay que ser proveedor autorizado (OSE/PSE) o integrarse con uno. Es contrato y trámite.
- **Presentar la declaración.** Exige la Clave SOL, que la propuesta prohíbe pedir (RNF-05). Yanapa prepara; la persona presenta.
- **Cobrar.** Hace falta pasarela de pago peruana, y Yanapa tendría que emitir sus propios comprobantes: usar su propia guía.
- **Que un contador colegiado revise los cálculos.** Es el riesgo que la propuesta ya reconoce.

## 8. En qué orden construirlo

| Orden | Qué | Por qué ahí |
|---|---|---|
| 1 | **Registro que pregunta y arma el sistema** | Sin esto, todos ven todo y se pierden |
| 2 | **Precio sugerido y alerta de margen** | Lo que más se usa, y los datos ya están |
| 3 | **Proveedores y cuentas por pagar** | Cierra el lado de las compras |
| 4 | **Costo promedio y cierre de mes guiado** | Hace que la ganancia sea de verdad, no aproximada |
| 5 | **Entrevistas a 5 emprendedores y 5 contadores** | Dicen si alguien pagaría; no es código |
| 6 | **Avisos por WhatsApp** | Primera razón real para pagar |
| 7 | **Tienda virtual con subdominio** | Vistoso, pero vive de lo anterior |
| 8 | **Comprobantes con valor** | Trámite largo, en paralelo desde ya |
| 9 | **Planilla** | Lo más pesado, al final |

## 9. Lo que no se va a hacer

- Vender datos de los emprendedores.
- Publicidad, ni recomendar contadores dentro de un resultado sin decirlo.
- Pedir DNI, RUC completo ni Clave SOL (RNF-05).
- Cobrar por la orientación básica.
- Prometer que la app declara por ti mientras no sea cierto.

## 10. Riesgos de este plan

| Riesgo | Qué hacer |
|---|---|
| Crecer tanto que nada quede bien hecho | Un módulo a la vez, con pruebas, y nada se publica a medias |
| El ERP tapa lo que hoy funciona: la orientación gratis | La orientación queda siempre visible y sin cuenta |
| Un cálculo mal hecho perjudica a alguien | Cada regla con su fuente, y un contador colegiado antes de cobrar |
| Las normas cambian (hay propuestas de eliminar RER y RMT) | Las reglas viven en un archivo con su fecha, no en el código |
| Una persona confía en el margen y es aproximado | Decir siempre de dónde sale y qué no incluye |
