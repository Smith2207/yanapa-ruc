-- Se entra con correo y contraseña. De la contraseña solo se guarda una huella lenta (scrypt) con su propia sal:
-- con la tabla no se puede saber cuál es. NULL: la cuenta aún no tiene; se crea con un código enviado al correo.
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS clave text CHECK (char_length(clave) <= 200);
