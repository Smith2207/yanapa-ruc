-- La cuenta es para cualquiera: además de la cartera del asesor, guarda «Mi contador» de un emprendedor.
-- rev sube con cada cambio: si otro dispositivo guardó antes, no se le pisa lo suyo.
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS negocio jsonb;
ALTER TABLE cuentas ADD COLUMN IF NOT EXISTS rev integer NOT NULL DEFAULT 0;
