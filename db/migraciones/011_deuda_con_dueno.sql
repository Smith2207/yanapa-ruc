-- Enlazar las deudas al fiado con su cliente.
--
-- `registrarVenta` guardaba el cliente en la venta pero no en la cuenta por cobrar,
-- así que toda deuda al fiado nacía sin dueño: salía en el total de «te deben», pero
-- no se le podía poner cara ni cobrar a nadie. El código ya está corregido; esto
-- recupera las filas que alcanzó a dejar mal.
--
-- Solo rellena NULOS, y solo cuando la venta sí sabe de quién fue. No pisa ningún
-- cliente ya puesto y no borra nada: una deuda que siga sin dueño se queda sin dueño,
-- porque nadie sabe a quién era y adivinarlo sería peor que dejarla así.

UPDATE "cuentas_por_cobrar" c
   SET "cliente_id" = v."cliente_id"
  FROM "ventas" v
 WHERE c."venta_id" = v."id"
   AND c."cliente_id" IS NULL
   AND v."cliente_id" IS NOT NULL
   AND c."empresa_id" = v."empresa_id";
