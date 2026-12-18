-- Quién es la persona. El correo se confirma con un enlace antes de crear la cuenta.
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS nombre text NOT NULL DEFAULT '' CHECK (char_length(nombre) <= 60);
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS celular text NOT NULL DEFAULT '' CHECK (celular ~ '^(9[0-9]{8})?$');
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS foto text CHECK (char_length(foto) <= 90000);
-- El número con que Google identifica a la persona. NULL: no entra con Google.
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS google text UNIQUE CHECK (char_length(google) <= 64);

-- Enlaces del correo, para confirmar la cuenta o crear otra contraseña. Solo la huella, y sirven una vez.
CREATE TABLE IF NOT EXISTS enlaces (
  huella text PRIMARY KEY,
  uso    text NOT NULL CHECK (uso IN ('verificar', 'clave')),
  correo text NOT NULL CHECK (char_length(correo) BETWEEN 6 AND 120),
  datos  jsonb NOT NULL DEFAULT '{}',
  vence  timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS enlaces_correo ON enlaces (correo, uso);
