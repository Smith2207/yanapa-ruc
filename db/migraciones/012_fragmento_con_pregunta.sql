-- KALLPA · 012 · al fragmento le faltaban tres cosas que el buscador ya usa.
--
-- `data/fragmentos.json` lleva por fragmento, además del texto: un `id` estable
-- («nrus-limites»), el `titulo` —que no es un título, es LA PREGUNTA que ese fragmento
-- responde— y a veces una `accion`, la pantalla que conviene abrir después.
--
-- Los tres se usan hoy:
--   · el id lo guardan las opiniones («¿te sirvió esta respuesta?»), así que tiene que
--     sobrevivir a un reindexado: por eso es único y no el BIGSERIAL.
--   · con el título, escribir la pregunta sugerida tal cual abre ese fragmento directo.
--   · la acción es lo que convierte una respuesta en algo que se puede hacer.
--
-- Sin ellos, pasar el corpus del JSON a la base habría perdido información. Se añaden
-- con valor por defecto para no romper las filas que ya existan.

ALTER TABLE "fragmentos_sunat"
  ADD COLUMN IF NOT EXISTS "slug"   TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "titulo" TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS "accion" TEXT NOT NULL DEFAULT '';

-- Único cuando lo hay. Las filas viejas con slug vacío no se estorban entre sí.
CREATE UNIQUE INDEX IF NOT EXISTS "fragmentos_sunat_slug_key"
  ON "fragmentos_sunat" ("slug") WHERE "slug" <> '';
