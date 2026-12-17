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
- Nunca pide DNI ni RUC completo ni Clave SOL. No guarda preguntas.
- El correo se guarda solo si la persona pide avisos (y lo confirma) o abre una cuenta. La cuenta es opcional: se entra con correo y contraseña, y guarda el negocio (datos y montos), la cartera y el logo del asesor. Sin cuenta, los montos no salen del dispositivo.
- Prepara la declaración del mes, pero no la presenta: eso lo hace la persona en SUNAT con su Clave SOL.
- El aviso por correo lleva el monto a pagar si la persona tiene cuenta y pidió avisos.
- El perfil se guarda solo en el dispositivo y solo si la persona marca «Recordar».
- La copia de seguridad es un archivo que la persona guarda donde quiera. Yanapa no la recibe.
- Los textos con datos de la persona solo los lee una voz instalada en el dispositivo.
- Lo único que sale del dispositivo es el voto «¿Te sirvió?», al tocarlo: día, qué respuesta y sí o no.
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
1. La orientación básica es gratis y completa; Mi negocio es un complemento.
2. Mostrar la regla antes que pedir confianza.
3. Decir «no sé» antes que adivinar.
4. Menos texto: una idea por pantalla.

## Accessibility & Inclusion
WCAG AA en claro y oscuro (lo mide una prueba), teclado completo, respeta «reducir movimiento», voz opcional.
