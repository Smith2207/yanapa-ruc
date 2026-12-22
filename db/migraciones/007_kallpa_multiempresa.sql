-- KALLPA · 007 · el modelo multiempresa.
--
-- Generado con `prisma migrate diff` a partir de prisma/schema.prisma y revisado a mano.
-- Es ADITIVO: no toca ninguna tabla que ya esté en producción. `cuentas`, `sesiones`,
-- `codigos`, `enlaces`, `avisos`, `enviados`, `limites`, `opiniones`, `dominios` y
-- `entregas_contador` quedan exactamente como están; lo único que las roza son claves
-- foráneas nuevas que apuntan a `cuentas (id)` desde las tablas nuevas.
--
-- Mientras el traspaso no termine, la app sigue leyendo el negocio de `cuentas.negocio`
-- (jsonb). Estas tablas nacen vacías y nadie las lee todavía: crear el esquema no cambia
-- el comportamiento de nada.
--
-- El dinero es numeric(12,2) y las cantidades numeric(12,3): ningún monto en float.
-- Lo financiero no se borra, se marca con `borrado_el`.

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Rol" AS ENUM ('PROPIETARIO', 'ADMIN', 'VENDEDOR', 'ALMACEN', 'CONTADOR', 'SOLO_LECTURA');

-- CreateEnum
CREATE TYPE "EstadoMembresia" AS ENUM ('ACTIVA', 'INVITADA', 'SUSPENDIDA');

-- CreateEnum
CREATE TYPE "Regimen" AS ENUM ('NRUS', 'RER', 'RMT', 'RG', 'SIN_RUC');

-- CreateEnum
CREATE TYPE "TipoDocumento" AS ENUM ('RUC', 'DNI', 'CE', 'PASAPORTE', 'SIN_DOCUMENTO');

-- CreateEnum
CREATE TYPE "EstadoSuscripcion" AS ENUM ('ACTIVA', 'PRUEBA', 'VENCIDA', 'SUSPENDIDA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoMovimiento" AS ENUM ('ENTRADA', 'SALIDA', 'AJUSTE', 'TRANSFERENCIA');

-- CreateEnum
CREATE TYPE "EstadoVenta" AS ENUM ('BORRADOR', 'EMITIDA', 'ANULADA');

-- CreateEnum
CREATE TYPE "Comprobante" AS ENUM ('NINGUNO', 'BOLETA', 'FACTURA', 'NOTA_CREDITO');

-- CreateEnum
CREATE TYPE "MetodoPago" AS ENUM ('EFECTIVO', 'YAPE', 'PLIN', 'TRANSFERENCIA', 'TARJETA', 'FIADO', 'OTRO');

-- CreateEnum
CREATE TYPE "EstadoCompra" AS ENUM ('BORRADOR', 'ORDENADA', 'RECIBIDA', 'ANULADA');

-- CreateEnum
CREATE TYPE "TipoPago" AS ENUM ('COBRO', 'PAGO');

-- CreateEnum
CREATE TYPE "EstadoDeuda" AS ENUM ('PENDIENTE', 'PARCIAL', 'PAGADA', 'INCOBRABLE');

-- CreateEnum
CREATE TYPE "EstadoCotizacion" AS ENUM ('BORRADOR', 'ENVIADA', 'ACEPTADA', 'RECHAZADA', 'VENCIDA', 'CONVERTIDA');

-- CreateEnum
CREATE TYPE "EstadoPedido" AS ENUM ('NUEVO', 'CONFIRMADO', 'PREPARANDO', 'ENTREGADO', 'CANCELADO');

-- CreateEnum
CREATE TYPE "ModoAsistente" AS ENUM ('SUNAT_ESTRICTO', 'GENERAL', 'NEGOCIO');

-- CreateEnum
CREATE TYPE "RolMensaje" AS ENUM ('USUARIO', 'ASISTENTE', 'SISTEMA');

-- CreateEnum
CREATE TYPE "MotorRespuesta" AS ENUM ('REGLAS', 'RAG', 'MODELO', 'SIN_RESPALDO');

-- CreateEnum
CREATE TYPE "Naturaleza" AS ENUM ('DATO', 'ESTIMACION', 'PREDICCION');

-- CreateEnum
CREATE TYPE "Severidad" AS ENUM ('INFORMATIVO', 'ATENCION', 'RIESGO');

-- CreateEnum
CREATE TYPE "EstadoRecomendacion" AS ENUM ('NUEVA', 'VISTA', 'APLICADA', 'DESCARTADA');

-- CreateTable
CREATE TABLE "empresas" (
    "id" BIGSERIAL NOT NULL,
    "slug" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "nombre_comercial" TEXT NOT NULL DEFAULT '',
    "tipo_documento" "TipoDocumento" NOT NULL DEFAULT 'SIN_DOCUMENTO',
    "documento" TEXT NOT NULL DEFAULT '',
    "regimen" "Regimen",
    "rubro" TEXT NOT NULL DEFAULT '',
    "departamento" TEXT NOT NULL DEFAULT '',
    "provincia" TEXT NOT NULL DEFAULT '',
    "distrito" TEXT NOT NULL DEFAULT '',
    "direccion" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "correo" TEXT NOT NULL DEFAULT '',
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "zona_horaria" TEXT NOT NULL DEFAULT 'America/Lima',
    "ajustes" JSONB NOT NULL DEFAULT '{}',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizada" TIMESTAMPTZ(6) NOT NULL,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "empresas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membresias" (
    "id" BIGSERIAL NOT NULL,
    "usuario_id" BIGINT NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "rol" "Rol" NOT NULL DEFAULT 'PROPIETARIO',
    "estado" "EstadoMembresia" NOT NULL DEFAULT 'ACTIVA',
    "invitada_el" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aceptada_el" TIMESTAMPTZ(6),

    CONSTRAINT "membresias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "planes" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "precio_mensual" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "moneda" TEXT NOT NULL DEFAULT 'PEN',
    "nivel" INTEGER NOT NULL DEFAULT 0,
    "modulos" TEXT[],
    "limites" JSONB NOT NULL DEFAULT '{}',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "actualizado" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "planes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "suscripciones" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "estado" "EstadoSuscripcion" NOT NULL DEFAULT 'ACTIVA',
    "inicia" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vence" TIMESTAMPTZ(6),
    "renovacion" BOOLEAN NOT NULL DEFAULT false,
    "proveedor" TEXT NOT NULL DEFAULT '',
    "referencia" TEXT NOT NULL DEFAULT '',
    "actualizada" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "suscripciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cambios_suscripcion" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "de_plan" TEXT NOT NULL,
    "a_plan" TEXT NOT NULL,
    "motivo" TEXT NOT NULL DEFAULT '',
    "cerrados" TEXT[],
    "abiertos" TEXT[],
    "por_usuario_id" BIGINT,
    "cuando" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cambios_suscripcion_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL DEFAULT 0,
    "padre_id" BIGINT,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "codigo" TEXT NOT NULL DEFAULT '',
    "sku" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "categoria_id" BIGINT,
    "costo" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "precio" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "unidad" TEXT NOT NULL DEFAULT 'unidad',
    "stock_minimo" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "imagen" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "en_tienda" BOOLEAN NOT NULL DEFAULT false,
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMPTZ(6) NOT NULL,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "almacenes" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "nombre" TEXT NOT NULL,
    "direccion" TEXT NOT NULL DEFAULT '',
    "principal" BOOLEAN NOT NULL DEFAULT false,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "almacenes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "movimientos_inventario" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "producto_id" BIGINT NOT NULL,
    "almacen_id" BIGINT NOT NULL,
    "tipo" "TipoMovimiento" NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "costo_unitario" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "saldo" DECIMAL(12,3) NOT NULL,
    "motivo" TEXT NOT NULL DEFAULT '',
    "referencia_tipo" TEXT NOT NULL DEFAULT '',
    "referencia_id" BIGINT,
    "usuario_id" BIGINT,
    "cuando" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "movimientos_inventario_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clientes" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo_documento" "TipoDocumento" NOT NULL DEFAULT 'SIN_DOCUMENTO',
    "documento" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "correo" TEXT NOT NULL DEFAULT '',
    "direccion" TEXT NOT NULL DEFAULT '',
    "limite_credito" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "notas" TEXT NOT NULL DEFAULT '',
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "clientes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "proveedores" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo_documento" "TipoDocumento" NOT NULL DEFAULT 'SIN_DOCUMENTO',
    "documento" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "correo" TEXT NOT NULL DEFAULT '',
    "direccion" TEXT NOT NULL DEFAULT '',
    "notas" TEXT NOT NULL DEFAULT '',
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "proveedores_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ventas" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "numero" TEXT NOT NULL,
    "cliente_id" BIGINT,
    "almacen_id" BIGINT,
    "usuario_id" BIGINT,
    "fecha" DATE NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "descuento" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "igv" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoVenta" NOT NULL DEFAULT 'EMITIDA',
    "comprobante" "Comprobante" NOT NULL DEFAULT 'NINGUNO',
    "serie" TEXT NOT NULL DEFAULT '',
    "metodo_pago" "MetodoPago" NOT NULL DEFAULT 'EFECTIVO',
    "notas" TEXT NOT NULL DEFAULT '',
    "anulada_el" TIMESTAMPTZ(6),
    "anulada_motivo" TEXT NOT NULL DEFAULT '',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ventas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venta_items" (
    "id" BIGSERIAL NOT NULL,
    "venta_id" BIGINT NOT NULL,
    "producto_id" BIGINT,
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "precio_unitario" DECIMAL(12,2) NOT NULL,
    "costo_unitario" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "descuento" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "venta_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compras" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "numero" TEXT NOT NULL DEFAULT '',
    "proveedor_id" BIGINT,
    "almacen_id" BIGINT,
    "usuario_id" BIGINT,
    "fecha" DATE NOT NULL,
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "igv" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "otros_costos" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoCompra" NOT NULL DEFAULT 'RECIBIDA',
    "comprobante" "Comprobante" NOT NULL DEFAULT 'NINGUNO',
    "metodo_pago" "MetodoPago" NOT NULL DEFAULT 'EFECTIVO',
    "recibida_el" DATE,
    "notas" TEXT NOT NULL DEFAULT '',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "compras_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "compra_items" (
    "id" BIGSERIAL NOT NULL,
    "compra_id" BIGINT NOT NULL,
    "producto_id" BIGINT,
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "costo_unitario" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "compra_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "gastos" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "categoria" TEXT NOT NULL DEFAULT '',
    "descripcion" TEXT NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "fecha" DATE NOT NULL,
    "comprobante" "Comprobante" NOT NULL DEFAULT 'NINGUNO',
    "proveedor_id" BIGINT,
    "metodo_pago" "MetodoPago" NOT NULL DEFAULT 'EFECTIVO',
    "fijo" BOOLEAN NOT NULL DEFAULT false,
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "borrado_el" TIMESTAMPTZ(6),

    CONSTRAINT "gastos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pagos" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "tipo" "TipoPago" NOT NULL,
    "monto" DECIMAL(12,2) NOT NULL,
    "fecha" DATE NOT NULL,
    "metodo" "MetodoPago" NOT NULL DEFAULT 'EFECTIVO',
    "cliente_id" BIGINT,
    "proveedor_id" BIGINT,
    "referencia_tipo" TEXT NOT NULL DEFAULT '',
    "referencia_id" BIGINT,
    "notas" TEXT NOT NULL DEFAULT '',
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas_por_cobrar" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "cliente_id" BIGINT,
    "venta_id" BIGINT,
    "monto" DECIMAL(12,2) NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL,
    "vence" DATE,
    "estado" "EstadoDeuda" NOT NULL DEFAULT 'PENDIENTE',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cuentas_por_cobrar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cuentas_por_pagar" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "proveedor_id" BIGINT,
    "compra_id" BIGINT,
    "monto" DECIMAL(12,2) NOT NULL,
    "saldo" DECIMAL(12,2) NOT NULL,
    "vence" DATE,
    "estado" "EstadoDeuda" NOT NULL DEFAULT 'PENDIENTE',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cuentas_por_pagar_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cotizaciones" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "numero" TEXT NOT NULL DEFAULT '',
    "cliente_id" BIGINT,
    "fecha" DATE NOT NULL,
    "vence" DATE,
    "subtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "igv" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoCotizacion" NOT NULL DEFAULT 'BORRADOR',
    "notas" TEXT NOT NULL DEFAULT '',
    "venta_id" BIGINT,
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cotizaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cotizacion_items" (
    "id" BIGSERIAL NOT NULL,
    "cotizacion_id" BIGINT NOT NULL,
    "producto_id" BIGINT,
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "precio_unitario" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "cotizacion_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedidos" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "numero" TEXT NOT NULL DEFAULT '',
    "cliente_id" BIGINT,
    "nombre_contacto" TEXT NOT NULL DEFAULT '',
    "telefono" TEXT NOT NULL DEFAULT '',
    "total" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "estado" "EstadoPedido" NOT NULL DEFAULT 'NUEVO',
    "canal" TEXT NOT NULL DEFAULT 'tienda',
    "notas" TEXT NOT NULL DEFAULT '',
    "venta_id" BIGINT,
    "creado" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizado" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "pedidos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pedido_items" (
    "id" BIGSERIAL NOT NULL,
    "pedido_id" BIGINT NOT NULL,
    "producto_id" BIGINT,
    "descripcion" TEXT NOT NULL,
    "cantidad" DECIMAL(12,3) NOT NULL,
    "precio_unitario" DECIMAL(12,2) NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "pedido_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "tiendas" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "slug" TEXT NOT NULL,
    "publicada" BOOLEAN NOT NULL DEFAULT false,
    "logo" TEXT,
    "portada" TEXT,
    "descripcion" TEXT NOT NULL DEFAULT '',
    "whatsapp" TEXT NOT NULL DEFAULT '',
    "horarios" JSONB NOT NULL DEFAULT '{}',
    "colores" JSONB NOT NULL DEFAULT '{}',
    "plantilla" TEXT NOT NULL DEFAULT 'general',
    "carrito" BOOLEAN NOT NULL DEFAULT false,
    "politicas" TEXT NOT NULL DEFAULT '',
    "seo_titulo" TEXT NOT NULL DEFAULT '',
    "seo_descripcion" TEXT NOT NULL DEFAULT '',
    "actualizada" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tiendas_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notificaciones" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT,
    "usuario_id" BIGINT,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "cuerpo" TEXT NOT NULL DEFAULT '',
    "enlace" TEXT NOT NULL DEFAULT '',
    "leida" BOOLEAN NOT NULL DEFAULT false,
    "cuando" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notificaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "auditoria" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT,
    "usuario_id" BIGINT,
    "accion" TEXT NOT NULL,
    "entidad" TEXT NOT NULL,
    "entidad_id" TEXT NOT NULL DEFAULT '',
    "antes" JSONB,
    "despues" JSONB,
    "ip" TEXT NOT NULL DEFAULT '',
    "cuando" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auditoria_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "conversaciones_ia" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT,
    "usuario_id" BIGINT,
    "modo" "ModoAsistente" NOT NULL DEFAULT 'SUNAT_ESTRICTO',
    "titulo" TEXT NOT NULL DEFAULT '',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "conversaciones_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mensajes_ia" (
    "id" BIGSERIAL NOT NULL,
    "conversacion_id" BIGINT NOT NULL,
    "rol" "RolMensaje" NOT NULL,
    "texto" TEXT NOT NULL,
    "motor" "MotorRespuesta" NOT NULL DEFAULT 'REGLAS',
    "fuentes" JSONB NOT NULL DEFAULT '[]',
    "cuando" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mensajes_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "uso_ia" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT,
    "usuario_id" BIGINT,
    "dia" DATE NOT NULL,
    "modo" "ModoAsistente" NOT NULL,
    "consultas" INTEGER NOT NULL DEFAULT 0,
    "tokens_entrada" INTEGER NOT NULL DEFAULT 0,
    "tokens_salida" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "uso_ia_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hallazgos" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "tipo" TEXT NOT NULL,
    "area" TEXT NOT NULL DEFAULT '',
    "periodo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "detalle" TEXT NOT NULL DEFAULT '',
    "datos" JSONB NOT NULL DEFAULT '{}',
    "naturaleza" "Naturaleza" NOT NULL DEFAULT 'DATO',
    "severidad" "Severidad" NOT NULL DEFAULT 'INFORMATIVO',
    "calculado_el" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "hallazgos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "recomendaciones" (
    "id" BIGSERIAL NOT NULL,
    "empresa_id" BIGINT NOT NULL,
    "hallazgo_id" BIGINT,
    "titulo" TEXT NOT NULL,
    "que_se_detecto" TEXT NOT NULL,
    "que_significa" TEXT NOT NULL DEFAULT '',
    "accion" TEXT NOT NULL DEFAULT '',
    "que_monitorear" TEXT NOT NULL DEFAULT '',
    "estado" "EstadoRecomendacion" NOT NULL DEFAULT 'NUEVA',
    "creada" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resuelta_el" TIMESTAMPTZ(6),
    "por_usuario_id" BIGINT,

    CONSTRAINT "recomendaciones_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "empresas_slug_key" ON "empresas"("slug");

-- CreateIndex
CREATE INDEX "empresas_borrado_el_idx" ON "empresas"("borrado_el");

-- CreateIndex
CREATE INDEX "membresias_empresa_id_rol_idx" ON "membresias"("empresa_id", "rol");

-- CreateIndex
CREATE UNIQUE INDEX "membresias_usuario_id_empresa_id_key" ON "membresias"("usuario_id", "empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "suscripciones_empresa_id_key" ON "suscripciones"("empresa_id");

-- CreateIndex
CREATE INDEX "suscripciones_estado_vence_idx" ON "suscripciones"("estado", "vence");

-- CreateIndex
CREATE INDEX "cambios_suscripcion_empresa_id_cuando_idx" ON "cambios_suscripcion"("empresa_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "categorias_empresa_id_orden_idx" ON "categorias"("empresa_id", "orden");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_empresa_id_nombre_key" ON "categorias"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "productos_empresa_id_activo_borrado_el_idx" ON "productos"("empresa_id", "activo", "borrado_el");

-- CreateIndex
CREATE INDEX "productos_empresa_id_categoria_id_idx" ON "productos"("empresa_id", "categoria_id");

-- CreateIndex
CREATE INDEX "productos_empresa_id_en_tienda_idx" ON "productos"("empresa_id", "en_tienda");

-- CreateIndex
CREATE UNIQUE INDEX "productos_empresa_id_sku_key" ON "productos"("empresa_id", "sku");

-- CreateIndex
CREATE UNIQUE INDEX "almacenes_empresa_id_nombre_key" ON "almacenes"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "movimientos_inventario_empresa_id_producto_id_cuando_idx" ON "movimientos_inventario"("empresa_id", "producto_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "movimientos_inventario_empresa_id_almacen_id_cuando_idx" ON "movimientos_inventario"("empresa_id", "almacen_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "clientes_empresa_id_nombre_idx" ON "clientes"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "clientes_empresa_id_documento_idx" ON "clientes"("empresa_id", "documento");

-- CreateIndex
CREATE INDEX "proveedores_empresa_id_nombre_idx" ON "proveedores"("empresa_id", "nombre");

-- CreateIndex
CREATE INDEX "proveedores_empresa_id_documento_idx" ON "proveedores"("empresa_id", "documento");

-- CreateIndex
CREATE INDEX "ventas_empresa_id_fecha_idx" ON "ventas"("empresa_id", "fecha" DESC);

-- CreateIndex
CREATE INDEX "ventas_empresa_id_estado_fecha_idx" ON "ventas"("empresa_id", "estado", "fecha" DESC);

-- CreateIndex
CREATE INDEX "ventas_empresa_id_cliente_id_idx" ON "ventas"("empresa_id", "cliente_id");

-- CreateIndex
CREATE UNIQUE INDEX "ventas_empresa_id_serie_numero_key" ON "ventas"("empresa_id", "serie", "numero");

-- CreateIndex
CREATE INDEX "venta_items_venta_id_idx" ON "venta_items"("venta_id");

-- CreateIndex
CREATE INDEX "venta_items_producto_id_idx" ON "venta_items"("producto_id");

-- CreateIndex
CREATE INDEX "compras_empresa_id_fecha_idx" ON "compras"("empresa_id", "fecha" DESC);

-- CreateIndex
CREATE INDEX "compras_empresa_id_proveedor_id_idx" ON "compras"("empresa_id", "proveedor_id");

-- CreateIndex
CREATE INDEX "compra_items_compra_id_idx" ON "compra_items"("compra_id");

-- CreateIndex
CREATE INDEX "compra_items_producto_id_idx" ON "compra_items"("producto_id");

-- CreateIndex
CREATE INDEX "gastos_empresa_id_fecha_idx" ON "gastos"("empresa_id", "fecha" DESC);

-- CreateIndex
CREATE INDEX "gastos_empresa_id_categoria_idx" ON "gastos"("empresa_id", "categoria");

-- CreateIndex
CREATE INDEX "pagos_empresa_id_fecha_idx" ON "pagos"("empresa_id", "fecha" DESC);

-- CreateIndex
CREATE INDEX "pagos_empresa_id_tipo_fecha_idx" ON "pagos"("empresa_id", "tipo", "fecha" DESC);

-- CreateIndex
CREATE INDEX "cuentas_por_cobrar_empresa_id_estado_vence_idx" ON "cuentas_por_cobrar"("empresa_id", "estado", "vence");

-- CreateIndex
CREATE INDEX "cuentas_por_cobrar_empresa_id_cliente_id_idx" ON "cuentas_por_cobrar"("empresa_id", "cliente_id");

-- CreateIndex
CREATE INDEX "cuentas_por_pagar_empresa_id_estado_vence_idx" ON "cuentas_por_pagar"("empresa_id", "estado", "vence");

-- CreateIndex
CREATE INDEX "cuentas_por_pagar_empresa_id_proveedor_id_idx" ON "cuentas_por_pagar"("empresa_id", "proveedor_id");

-- CreateIndex
CREATE UNIQUE INDEX "cotizaciones_venta_id_key" ON "cotizaciones"("venta_id");

-- CreateIndex
CREATE INDEX "cotizaciones_empresa_id_estado_fecha_idx" ON "cotizaciones"("empresa_id", "estado", "fecha" DESC);

-- CreateIndex
CREATE INDEX "cotizacion_items_cotizacion_id_idx" ON "cotizacion_items"("cotizacion_id");

-- CreateIndex
CREATE UNIQUE INDEX "pedidos_venta_id_key" ON "pedidos"("venta_id");

-- CreateIndex
CREATE INDEX "pedidos_empresa_id_estado_creado_idx" ON "pedidos"("empresa_id", "estado", "creado" DESC);

-- CreateIndex
CREATE INDEX "pedido_items_pedido_id_idx" ON "pedido_items"("pedido_id");

-- CreateIndex
CREATE UNIQUE INDEX "tiendas_empresa_id_key" ON "tiendas"("empresa_id");

-- CreateIndex
CREATE UNIQUE INDEX "tiendas_slug_key" ON "tiendas"("slug");

-- CreateIndex
CREATE INDEX "tiendas_publicada_idx" ON "tiendas"("publicada");

-- CreateIndex
CREATE INDEX "notificaciones_usuario_id_leida_cuando_idx" ON "notificaciones"("usuario_id", "leida", "cuando" DESC);

-- CreateIndex
CREATE INDEX "notificaciones_empresa_id_cuando_idx" ON "notificaciones"("empresa_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "auditoria_empresa_id_cuando_idx" ON "auditoria"("empresa_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "auditoria_usuario_id_cuando_idx" ON "auditoria"("usuario_id", "cuando" DESC);

-- CreateIndex
CREATE INDEX "auditoria_entidad_entidad_id_idx" ON "auditoria"("entidad", "entidad_id");

-- CreateIndex
CREATE INDEX "conversaciones_ia_empresa_id_creada_idx" ON "conversaciones_ia"("empresa_id", "creada" DESC);

-- CreateIndex
CREATE INDEX "conversaciones_ia_usuario_id_creada_idx" ON "conversaciones_ia"("usuario_id", "creada" DESC);

-- CreateIndex
CREATE INDEX "mensajes_ia_conversacion_id_cuando_idx" ON "mensajes_ia"("conversacion_id", "cuando");

-- CreateIndex
CREATE INDEX "uso_ia_dia_idx" ON "uso_ia"("dia");

-- CreateIndex
CREATE UNIQUE INDEX "uso_ia_empresa_id_usuario_id_dia_modo_key" ON "uso_ia"("empresa_id", "usuario_id", "dia", "modo");

-- CreateIndex
CREATE INDEX "hallazgos_empresa_id_area_calculado_el_idx" ON "hallazgos"("empresa_id", "area", "calculado_el" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "hallazgos_empresa_id_tipo_periodo_key" ON "hallazgos"("empresa_id", "tipo", "periodo");

-- CreateIndex
CREATE INDEX "recomendaciones_empresa_id_estado_creada_idx" ON "recomendaciones"("empresa_id", "estado", "creada" DESC);

-- AddForeignKey
ALTER TABLE "membresias" ADD CONSTRAINT "membresias_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "membresias" ADD CONSTRAINT "membresias_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "suscripciones" ADD CONSTRAINT "suscripciones_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "planes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambios_suscripcion" ADD CONSTRAINT "cambios_suscripcion_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cambios_suscripcion" ADD CONSTRAINT "cambios_suscripcion_por_usuario_id_fkey" FOREIGN KEY ("por_usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "categorias" ADD CONSTRAINT "categorias_padre_id_fkey" FOREIGN KEY ("padre_id") REFERENCES "categorias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productos" ADD CONSTRAINT "productos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productos" ADD CONSTRAINT "productos_categoria_id_fkey" FOREIGN KEY ("categoria_id") REFERENCES "categorias"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "almacenes" ADD CONSTRAINT "almacenes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "almacenes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "movimientos_inventario" ADD CONSTRAINT "movimientos_inventario_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "proveedores" ADD CONSTRAINT "proveedores_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "almacenes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ventas" ADD CONSTRAINT "ventas_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venta_items" ADD CONSTRAINT "venta_items_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras" ADD CONSTRAINT "compras_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras" ADD CONSTRAINT "compras_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras" ADD CONSTRAINT "compras_almacen_id_fkey" FOREIGN KEY ("almacen_id") REFERENCES "almacenes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compras" ADD CONSTRAINT "compras_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra_items" ADD CONSTRAINT "compra_items_compra_id_fkey" FOREIGN KEY ("compra_id") REFERENCES "compras"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "compra_items" ADD CONSTRAINT "compra_items_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "gastos" ADD CONSTRAINT "gastos_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_cobrar" ADD CONSTRAINT "cuentas_por_cobrar_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_cobrar" ADD CONSTRAINT "cuentas_por_cobrar_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_cobrar" ADD CONSTRAINT "cuentas_por_cobrar_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_pagar" ADD CONSTRAINT "cuentas_por_pagar_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_pagar" ADD CONSTRAINT "cuentas_por_pagar_proveedor_id_fkey" FOREIGN KEY ("proveedor_id") REFERENCES "proveedores"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cuentas_por_pagar" ADD CONSTRAINT "cuentas_por_pagar_compra_id_fkey" FOREIGN KEY ("compra_id") REFERENCES "compras"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizaciones" ADD CONSTRAINT "cotizaciones_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizacion_items" ADD CONSTRAINT "cotizacion_items_cotizacion_id_fkey" FOREIGN KEY ("cotizacion_id") REFERENCES "cotizaciones"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cotizacion_items" ADD CONSTRAINT "cotizacion_items_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_cliente_id_fkey" FOREIGN KEY ("cliente_id") REFERENCES "clientes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedidos" ADD CONSTRAINT "pedidos_venta_id_fkey" FOREIGN KEY ("venta_id") REFERENCES "ventas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_items" ADD CONSTRAINT "pedido_items_pedido_id_fkey" FOREIGN KEY ("pedido_id") REFERENCES "pedidos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pedido_items" ADD CONSTRAINT "pedido_items_producto_id_fkey" FOREIGN KEY ("producto_id") REFERENCES "productos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tiendas" ADD CONSTRAINT "tiendas_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notificaciones" ADD CONSTRAINT "notificaciones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "auditoria" ADD CONSTRAINT "auditoria_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones_ia" ADD CONSTRAINT "conversaciones_ia_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "conversaciones_ia" ADD CONSTRAINT "conversaciones_ia_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mensajes_ia" ADD CONSTRAINT "mensajes_ia_conversacion_id_fkey" FOREIGN KEY ("conversacion_id") REFERENCES "conversaciones_ia"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uso_ia" ADD CONSTRAINT "uso_ia_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "uso_ia" ADD CONSTRAINT "uso_ia_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "cuentas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hallazgos" ADD CONSTRAINT "hallazgos_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recomendaciones" ADD CONSTRAINT "recomendaciones_empresa_id_fkey" FOREIGN KEY ("empresa_id") REFERENCES "empresas"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recomendaciones" ADD CONSTRAINT "recomendaciones_hallazgo_id_fkey" FOREIGN KEY ("hallazgo_id") REFERENCES "hallazgos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "recomendaciones" ADD CONSTRAINT "recomendaciones_por_usuario_id_fkey" FOREIGN KEY ("por_usuario_id") REFERENCES "cuentas"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- ─────────────────────────────────────────────────────────────────────
-- Los cuatro planes. Viven aquí, no como constantes en el código: el panel
-- administrativo cambia precios, módulos y topes sin tocar un despliegue.
--
-- Los precios son PROPUESTA, no promesa: ningún emprendedor los ha aceptado todavía.
-- Los topes también son hipótesis y se ajustan desde el panel.
--
-- Regla de oro: bajar de plan no borra nada. `modulos` se achica, las filas se quedan.
-- ─────────────────────────────────────────────────────────────────────

INSERT INTO "planes" ("id", "nombre", "descripcion", "precio_mensual", "moneda", "nivel", "modulos", "limites", "activo", "orden", "actualizado") VALUES
  ('radar', 'Radar Free', 'Para saber qué te toca, sin pagar nada.', 0, 'PEN', 0,
   ARRAY['orientacion','productos','ventas','tienda'],
   '{"usuarios":1,"productos":30,"almacenes":1,"consultasIaMes":20,"operacionesMes":100}'::jsonb,
   true, 0, now()),
  ('arranque', 'Arranque Perú', 'Para quien recién empieza y declara una cuota fija.', 29, 'PEN', 1,
   ARRAY['orientacion','productos','ventas','tienda','compras','impuestos','libros','clientes','cobrar','finanzas','reportes'],
   '{"usuarios":1,"productos":300,"almacenes":1,"consultasIaMes":100,"operacionesMes":1000}'::jsonb,
   true, 1, now()),
  ('impulso', 'Impulso MYPE', 'Para quien ya da factura, maneja stock y vende por redes.', 59, 'PEN', 2,
   ARRAY['orientacion','productos','ventas','tienda','compras','impuestos','libros','clientes','cobrar','finanzas','reportes','inventario','proveedores','pagar','cotizador','inteligencia'],
   '{"usuarios":3,"productos":3000,"almacenes":1,"consultasIaMes":400,"operacionesMes":10000}'::jsonb,
   true, 2, now()),
  ('comando', 'Comando Pro', 'Para quien despacha, cotiza al por mayor y trabaja con su contador.', 119, 'PEN', 3,
   ARRAY['orientacion','productos','ventas','tienda','compras','impuestos','libros','clientes','cobrar','finanzas','reportes','inventario','proveedores','pagar','cotizador','inteligencia','almacenes','despachos','usuarios','contador','dominio','pedidos'],
   '{"usuarios":10,"productos":null,"almacenes":5,"consultasIaMes":1500,"operacionesMes":null}'::jsonb,
   true, 3, now())
ON CONFLICT ("id") DO NOTHING;
