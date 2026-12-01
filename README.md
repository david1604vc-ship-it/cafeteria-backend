# Cafetería 2 ITLC — Backend

API en Node.js + Express + MariaDB para la app de la cafetería.
Roles: **cliente**, **cocina**, **cajero** y **administrador**.

📘 **La guía completa** (cómo funciona todo, roles, base de datos, Twilio, despliegue) está en el
repositorio del frontend: `cafeteria-itlc/docs/GUIA-DEL-PROYECTO.md`.

## Arranque rápido

```bash
cp .env.example .env     # y llena los valores
npm install
npm run dev              # http://localhost:4000  (se reinicia al guardar)
npm test                 # pruebas
```

## Fotos de productos

Se guardan en `uploads/productos/` (carpeta ignorada por Git: vive solo en el
servidor). Al actualizar el backend en E-nova **no borres esa carpeta**.
Requiere la dependencia `multer` → después de subir, ejecuta *Run NPM Install*.

## Base de datos (en este orden)

| Archivo | Para qué |
|---|---|
| `db/dump.sql` | Crea la base desde cero (solo si es nueva) |
| `db/migraciones/002_roles_cocina_cajero.sql` | Roles de cocina/cajero y columnas nuevas |
| `db/semillas/usuarios_prueba.sql` | Un usuario de prueba por rol |
| `db/semillas/productos_prueba.sql` | Catálogo simulado de 39 productos |
| `db/crear-usuario-bd.sql` | Usuario propio de la BD (en lugar de root) |

## Endpoints principales

| Método | URL | Quién |
|---|---|---|
| POST | `/api/auth/login` · `/registro` · `/recuperar/*` | Público |
| GET | `/api/menu/categorias` · `/productos` · `/promociones` | Público |
| POST/PUT/DELETE | `/api/menu/productos` | Administrador |
| POST/DELETE | `/api/menu/productos/:id/foto` | Administrador (subir/quitar foto) |
| GET | `/api/uploads/productos/...` | Público (las fotos) |
| POST | `/api/pedidos` | Cliente |
| GET | `/api/pedidos/mis` | Cualquiera con sesión |
| GET | `/api/pedidos/cocina` | Cocina, admin |
| GET | `/api/pedidos/caja?vista=activos\|hoy` · `/caja/corte` | Cajero, admin |
| POST | `/api/pedidos/mostrador` | Cajero, admin |
| PUT | `/api/pedidos/:id/cobrar` | Cajero, admin |
| PUT | `/api/pedidos/:id/estado` | Cocina, cajero, admin (cada uno con sus cambios permitidos) |
| GET | `/api/pedidos/todos` · `/stats/hoy` | Administrador |
| GET/POST/PUT/DELETE | `/api/usuarios/...` | Administrador |
