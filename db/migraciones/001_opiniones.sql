-- Opiniones anónimas de «¿Te sirvió?»
-- Solo el día, el tipo (respuesta de SUNAT o régimen), cuál fue y si sirvió.
-- No hay columnas para preguntas, montos, DNI, RUC, IP ni navegador.
CREATE TABLE IF NOT EXISTS opiniones (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  dia     date NOT NULL DEFAULT current_date,
  tipo    text NOT NULL CHECK (tipo IN ('respuesta', 'regimen')),
  clave   text NOT NULL CHECK (char_length(clave) BETWEEN 1 AND 40),
  util    boolean NOT NULL
);

CREATE INDEX IF NOT EXISTS opiniones_tipo_clave ON opiniones (tipo, clave);
