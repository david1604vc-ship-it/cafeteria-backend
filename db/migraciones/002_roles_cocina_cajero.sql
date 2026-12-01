-- ============================================================================
--  Migración 002 — Roles de cocina y cajero + columnas que faltaban
-- ----------------------------------------------------------------------------
--  QUÉ HACE
--   1. Agrega los roles "cocina" (3) y "cajero" (4).
--   2. Agrega columnas que el código ya usaba pero no existían en la BD
--      (pedidos.nota, productos.subcategoria). Sin ellas crear un pedido
--      o un producto fallaba.
--   3. Agrega columnas nuevas para la caja y la cocina:
--        pedidos.origen          'app' (cliente desde su celular) o 'mostrador' (cajero)
--        pedidos.nombre_cliente  nombre para llamar al cliente en ventas de mostrador
--        pedidos.actualizado_en  cuándo cambió de estado por última vez
--        pagos.cobrado_por       qué usuario (cajero) cobró
--        pagos.cobrado_en        cuándo se cobró
--        pagos.monto_recibido    con cuánto pagó el cliente (para calcular cambio)
--   4. Todos los pagos de la app quedan "pendiente" hasta que el cajero cobra.
--
--  CÓMO EJECUTARLA
--   - phpMyAdmin (E-nova o XAMPP): selecciona la base de datos → pestaña SQL →
--     pega todo este archivo → Continuar.
--   - Consola XAMPP: mysql -u root cafeteria_itlc < 002_roles_cocina_cajero.sql
--
--  Se puede ejecutar más de una vez sin romper nada (usa IF NOT EXISTS).
--  Requiere MariaDB 10.0+ (XAMPP y E-nova usan MariaDB).
-- ============================================================================

SET NAMES utf8mb4;

-- ── 1. Roles ────────────────────────────────────────────────────────────────
INSERT IGNORE INTO roles (id_rol, nombre) VALUES
  (1, 'administrador'),
  (2, 'cliente'),
  (3, 'cocina'),
  (4, 'cajero');

-- ── 2. Columnas que el código ya usaba ──────────────────────────────────────
ALTER TABLE pedidos   ADD COLUMN IF NOT EXISTS nota         VARCHAR(255) NULL AFTER total;
ALTER TABLE productos ADD COLUMN IF NOT EXISTS subcategoria VARCHAR(50)  NULL AFTER unidad;

-- ── 3. Columnas nuevas para cocina y caja ───────────────────────────────────
ALTER TABLE pedidos
  ADD COLUMN IF NOT EXISTS origen         VARCHAR(20)  NOT NULL DEFAULT 'app' AFTER estado,
  ADD COLUMN IF NOT EXISTS nombre_cliente VARCHAR(100) NULL AFTER origen,
  ADD COLUMN IF NOT EXISTS actualizado_en TIMESTAMP    NULL DEFAULT NULL ON UPDATE CURRENT_TIMESTAMP;

ALTER TABLE pagos
  ADD COLUMN IF NOT EXISTS monto_recibido DECIMAL(8,2) NULL AFTER monto,
  ADD COLUMN IF NOT EXISTS cobrado_por    INT          NULL,
  ADD COLUMN IF NOT EXISTS cobrado_en     DATETIME     NULL;

-- Índices para que las pantallas de cocina y caja (que se actualizan cada
-- pocos segundos) no recorran toda la tabla
CREATE INDEX IF NOT EXISTS idx_pedidos_estado    ON pedidos (estado);
CREATE INDEX IF NOT EXISTS idx_pedidos_creado_en ON pedidos (creado_en);
CREATE INDEX IF NOT EXISTS idx_pagos_pedido      ON pagos (id_pedido);

-- ── 4. Estado de pagos ──────────────────────────────────────────────────────
-- Antes, tarjeta y QR quedaban como "procesando" aunque nadie los cobraba.
-- Ahora todo pago empieza "pendiente" y el cajero lo marca "pagado".
UPDATE pagos SET estado = 'pendiente' WHERE estado = 'procesando';
