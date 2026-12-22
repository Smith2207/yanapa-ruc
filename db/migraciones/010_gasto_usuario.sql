-- Quién registró un gasto.
--
-- Las ventas y las compras ya guardaban su autor; los gastos no, y en un negocio con
-- varias personas eso deja un hueco: no se puede saber quién anotó los S/ 400 del
-- alquiler. La columna es opcional y se borra sola si la cuenta desaparece, así que
-- nada de lo que ya está guardado cambia.

ALTER TABLE gastos ADD COLUMN IF NOT EXISTS usuario_id BIGINT;

DO $$
BEGIN
  ALTER TABLE gastos ADD CONSTRAINT gastos_usuario_id_fkey
    FOREIGN KEY (usuario_id) REFERENCES cuentas(id) ON DELETE SET NULL;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS gastos_empresa_usuario_idx ON gastos (empresa_id, usuario_id);
