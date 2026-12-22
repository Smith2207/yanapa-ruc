-- KALLPA · 009 · de qué cuenta heredada salió cada empresa.
--
-- Es el hilo que hace repetible el traspaso: `tools/traspaso.mjs` se puede correr las
-- veces que haga falta sin duplicar empresas. Mientras dure la convivencia, esta columna
-- dice qué fila de `cuentas` dio origen a qué empresa.
--
-- Se retira cuando `cuentas.negocio` quede vacío y la empresa sea la única verdad.
--
-- Aditiva y sobre una tabla nuestra: no toca `cuentas` salvo por la clave foránea.

ALTER TABLE "empresas" ADD COLUMN IF NOT EXISTS "de_cuenta" BIGINT;

CREATE UNIQUE INDEX IF NOT EXISTS "empresas_de_cuenta_key" ON "empresas"("de_cuenta");

DO $$
BEGIN
  ALTER TABLE "empresas" ADD CONSTRAINT "empresas_de_cuenta_fkey"
    FOREIGN KEY ("de_cuenta") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION
  WHEN duplicate_object THEN NULL; -- ya estaba
END $$;
