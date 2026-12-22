-- Planes, tienda pública con su enlace, y la cola de dominios propios.
-- Al bajar de plan no se borra nada: los módulos se bloquean por bandera, los datos se quedan.

ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS plan text NOT NULL DEFAULT 'radar'
  CHECK (plan IN ('radar', 'arranque', 'impulso', 'comando'));

-- El enlace gratis del negocio: yanaparuc.pe/t/<slug>, y más adelante <slug>.yanaparuc.pe
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS slug text UNIQUE
  CHECK (slug IS NULL OR slug ~ '^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$');
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS tienda jsonb; -- { activa, saludo, whatsapp, publicado }

-- Solicitudes de dominio propio. El alta en el proveedor la hace quien administra
CREATE TABLE IF NOT EXISTS dominios (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cuenta    bigint NOT NULL REFERENCES cuentas (id) ON DELETE CASCADE,
  dominio   text NOT NULL CHECK (char_length(dominio) BETWEEN 4 AND 253),
  estado    text NOT NULL DEFAULT 'pedido'
            CHECK (estado IN ('pedido', 'dns_pendiente', 'verificado', 'activo', 'fallo')),
  detalle   text NOT NULL DEFAULT '' CHECK (char_length(detalle) <= 500),
  pedida    timestamptz NOT NULL DEFAULT now(),
  movida    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dominio)
);
CREATE INDEX IF NOT EXISTS dominios_cuenta ON dominios (cuenta, pedida DESC);

-- Lo que se le entregó al contador: queda el rastro, no el archivo
CREATE TABLE IF NOT EXISTS entregas_contador (
  id       bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  cuenta   bigint NOT NULL REFERENCES cuentas (id) ON DELETE CASCADE,
  periodo  text NOT NULL CHECK (periodo ~ '^\d{4}-\d{2}$'),
  que      text NOT NULL CHECK (que IN ('ventas', 'compras', 'diario', 'todo')),
  cuando   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS entregas_cuenta ON entregas_contador (cuenta, cuando DESC);
