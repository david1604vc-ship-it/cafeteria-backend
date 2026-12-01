-- ============================================================================
--  Usuario PROPIO de la base de datos para el backend (en lugar de root)
-- ----------------------------------------------------------------------------
--  ¿Por qué? "root" es el superusuario de MariaDB: puede borrar cualquier base,
--  crear usuarios, etc. Si alguien lograra explotar el backend, tendría todo
--  ese poder. Con un usuario propio, el backend solo puede leer y escribir
--  datos en cafeteria_itlc y nada más (principio de "mínimo privilegio").
--
--  LOCAL (XAMPP): ejecuta esto en phpMyAdmin → pestaña SQL (estando en el
--  servidor, no en una base), cambiando LA_CONTRASEÑA por una segura.
--  Luego en cafeteria-backend/.env:
--      DB_USER=cafeteria_app
--      DB_PASSWORD=LA_CONTRASEÑA
--
--  E-NOVA (hosting): normalmente NO se puede usar GRANT. El usuario se crea en
--  el panel (cPanel → "Bases de datos MySQL" → "Agregar usuario" → "Agregar
--  usuario a la base de datos" → marcar SELECT, INSERT, UPDATE, DELETE).
--  Ver docs/GUIA-DEL-PROYECTO.md, sección "Usuarios de la base de datos".
-- ============================================================================

CREATE USER IF NOT EXISTS 'cafeteria_app'@'localhost' IDENTIFIED BY 'LA_CONTRASEÑA';
CREATE USER IF NOT EXISTS 'cafeteria_app'@'127.0.0.1' IDENTIFIED BY 'LA_CONTRASEÑA';

-- Solo datos (leer, insertar, actualizar, borrar) y solo en esta base
GRANT SELECT, INSERT, UPDATE, DELETE ON cafeteria_itlc.* TO 'cafeteria_app'@'localhost';
GRANT SELECT, INSERT, UPDATE, DELETE ON cafeteria_itlc.* TO 'cafeteria_app'@'127.0.0.1';
FLUSH PRIVILEGES;
