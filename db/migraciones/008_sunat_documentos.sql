-- KALLPA · 008 · documentos oficiales y sus fragmentos, para el asistente tributario.
--
-- Va aparte de 007 a propósito: necesita la extensión pgvector. Si el proyecto de Neon
-- todavía no la tiene, esta migración falla sola y 007 queda aplicada igual.
--
-- `embedding` queda NULL mientras no haya proveedor de embeddings conectado. La búsqueda
-- por palabras clave (`claves`) funciona sin modelo, igual que hoy en data/fragmentos.json.

CREATE EXTENSION IF NOT EXISTS vector;

-- CreateTable
CREATE TABLE "documentos_sunat" (
    "id" BIGSERIAL NOT NULL,
    "titulo" TEXT NOT NULL,
    "entidad" TEXT NOT NULL DEFAULT 'SUNAT',
    "url" TEXT NOT NULL,
    "base_legal" TEXT NOT NULL DEFAULT '',
    "publicado" DATE,
    "descargado" DATE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vigencia_desde" DATE,
    "vigencia_hasta" DATE,
    "hash" TEXT NOT NULL DEFAULT '',
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "documentos_sunat_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "fragmentos_sunat" (
    "id" BIGSERIAL NOT NULL,
    "documento_id" BIGINT NOT NULL,
    "orden" INTEGER NOT NULL,
    "texto" TEXT NOT NULL,
    "claves" TEXT[],
    "tokens" INTEGER NOT NULL DEFAULT 0,
    "embedding" vector(1536),

    CONSTRAINT "fragmentos_sunat_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "documentos_sunat_activo_entidad_idx" ON "documentos_sunat"("activo", "entidad");

-- CreateIndex
CREATE UNIQUE INDEX "documentos_sunat_url_hash_key" ON "documentos_sunat"("url", "hash");

-- CreateIndex
CREATE UNIQUE INDEX "fragmentos_sunat_documento_id_orden_key" ON "fragmentos_sunat"("documento_id", "orden");

-- AddForeignKey
ALTER TABLE "fragmentos_sunat" ADD CONSTRAINT "fragmentos_sunat_documento_id_fkey" FOREIGN KEY ("documento_id") REFERENCES "documentos_sunat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
