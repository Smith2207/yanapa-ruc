-- Avisos por correo: solo quien confirmó desde su propio correo. Antes de confirmar no se guarda nada.
CREATE TABLE IF NOT EXISTS avisos (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  correo  text NOT NULL UNIQUE CHECK (char_length(correo) BETWEEN 6 AND 120),
  digito  smallint NOT NULL CHECK (digito BETWEEN 0 AND 9),
  nrus    boolean NOT NULL DEFAULT false,
  desde   date NOT NULL DEFAULT current_date
);

-- Cuenta del asesor: se entra con un código que llega al correo, sin contraseña.
CREATE TABLE IF NOT EXISTS cuentas (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  correo   text NOT NULL UNIQUE CHECK (char_length(correo) BETWEEN 6 AND 120),
  negocios jsonb NOT NULL DEFAULT '[]',
  logo     text CHECK (char_length(logo) <= 90000),
  avisar   boolean NOT NULL DEFAULT false,
  creada   date NOT NULL DEFAULT current_date
);
-- De los códigos y las sesiones solo se guarda una huella: con la tabla no se puede entrar a una cuenta.
CREATE TABLE IF NOT EXISTS codigos (
  correo   text PRIMARY KEY,
  huella   text NOT NULL,
  vence    timestamptz NOT NULL,
  intentos smallint NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sesiones (
  huella text PRIMARY KEY,
  cuenta bigint NOT NULL REFERENCES cuentas (id) ON DELETE CASCADE,
  vence  timestamptz NOT NULL
);

-- Qué aviso ya salió (para no repetirlo) y cuántos correos se pidieron en el día (para que nadie abuse).
CREATE TABLE IF NOT EXISTS enviados (
  clave text PRIMARY KEY,
  dia   date NOT NULL DEFAULT current_date
);
CREATE TABLE IF NOT EXISTS limites (
  dia   date NOT NULL DEFAULT current_date,
  clave text NOT NULL,
  n     integer NOT NULL DEFAULT 1,
  PRIMARY KEY (dia, clave)
);
