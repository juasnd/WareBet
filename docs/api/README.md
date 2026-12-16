# API de WAREBET

Base local: `http://localhost:3000/api`. Se conservan 30 combinaciones de método y ruta, sin rutas PUT.

| área | Métodos y rutas |
| --- | --- |
| Estado | `GET /health`, `GET /schema` |
| Acceso | `POST /auth/register`, `POST /auth/login` |
| Perfil | `GET/PATCH /auth/me`, `PATCH /auth/password`, `GET /menu` |
| Recursos | `/usuarios`, `/eventos`, `/apuestas`, `/detalles` |
| Relacionados | `GET /apuestas/:id/detalles` |
| Reportes | `GET /reportes` |

Cada recurso tiene `GET/POST` de colección y `GET/PATCH/DELETE` en `/:id`. Registro, login y salud son públicos. Las demás rutas exigen Bearer JWT, con permisos y restricciones de propiedad existentes.

ADMIN administra usuarios; ADMIN y GESTOR escriben eventos y consultan reportes; ADMIN y APOSTADOR escriben apuestas y detalles. APOSTADOR consulta sus propias apuestas y detalles. La propiedad requerida por los servicios sigue aplicándose a ADMIN en operaciones de borradores.

La confirmación usa `PATCH /apuestas/:id` con `confirmar: true`. Socket.IO emite `odds:updated` con `{ evento: ... }`. Los errores de recurso inexistente no están uniformados: algunas consultas CRUD devuelven `200` con objeto de error; no cambiar este comportamiento durante la reorganización.

- [Inventario detallado y reparto académico](APIS_POR_TABLA_Y_RESPONSABLE.md).
- [Colección Postman](postman_collection.json), variables `baseUrl` y `token`.

Nota de vigencia: el documento detallado anterior afirma que POST de eventos no valida cuotas. El código actual sí valida cuotas en POST y PATCH. Se conserva el documento sin reescribir sus afirmaciones históricas.
