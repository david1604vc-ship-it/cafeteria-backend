-- ============================================================================
--  Usuarios de PRUEBA — uno por rol (para la demo y las pruebas)
-- ----------------------------------------------------------------------------
--  Rol        Teléfono
--  cocina     5500000001
--  cajero     5500000002
--  cliente    5500000003
--
--  Las contraseñas NO se escriben aquí porque el repositorio es público:
--  están en db/semillas/CREDENCIALES-PRUEBA.local.md (archivo que no se
--  sube a GitHub). Si no lo tienes, pídeselas al administrador.
--
--  ⚠️  En producción, después de probar, desactiva estos usuarios o cambia sus
--  contraseñas (Administrador → Usuarios).
--
--  Ejecutar DESPUÉS de migraciones/002_roles_cocina_cajero.sql.
--  Si el teléfono ya existe, no se duplica (INSERT IGNORE + teléfono UNIQUE).
-- ============================================================================

SET NAMES utf8mb4;

INSERT IGNORE INTO usuarios (nombre, apellido, telefono, contrasena, id_rol, intentos_fallidos, activo) VALUES
  ('Cocina',  'Turno Matutino', '5500000001', '$2b$12$I1Qj7OgxKUUqA3qvlyP8Fu0YhXk.m4u9DRn1IYAimSQjulkEHOIyq', 3, 0, 1),
  ('Caja',    'Principal',      '5500000002', '$2b$12$PWnYgD8Ye1Q/.5VeQckfk.KHioifINd9hy7/7eANAg5hITi3rPg2i', 4, 0, 1),
  ('Alumno',  'De Prueba',      '5500000003', '$2b$12$mtFjbAeiVH8n5h3SgzKetuyT.FBzrvuwIACqutyxEsRXzViQQmi7u', 2, 0, 1);
