# PostgreSQL en Neon Cloud

La base principal es la instancia existente de Neon Cloud. El backend utiliza `pg` y `DATABASE_URL` desde `backend/.env`; no hay acceso directo desde el navegador.

## Configuración

| Variable | Uso |
| --- | --- |
| `DATABASE_URL` | Cadena privada de Neon; SSL habilitado mediante `sslmode=require` |
| `PORT` | Puerto HTTP; 3000 en el entorno local |
| `JWT_SECRET` | Secreto privado para firma y verificación |
| `JWT_EXPIRES_IN` | Caducidad JWT; `8h` |
| `CORS_ORIGIN` | `*` en el entorno local entregado; origen explícito en la plantilla |

`backend/src/config/env.js` resuelve el archivo independientemente del directorio de ejecución. Las variables del proceso prevalecen. `.env` no se versiona y no se copian sus valores en informes.

La conexión mantiene el pool de 10 conexiones, espera de conexión de 10 segundos y tratamiento SSL existente para URLs Neon. No se ha cambiado `src/config/db.js`. La opción existente `rejectUnauthorized: false` no equivale a verificación estricta de certificado; su revisión queda para una tarea de seguridad separada.

## Entidades identificadas

| Tabla | Identificador | Propósito |
| --- | --- | --- |
| `usuarios` | `id_usuario` | Identidad, perfil, menú y saldo virtual |
| `eventos_deportivos` | `id_evento` | Equipos, cuotas, marcadores, resultado y estado |
| `apuestas` | `id_apuesta` | Propietario, monto, tipo, cuotas y estado |
| `detalle_apuestas` | `id_detalle` | Selecciones de eventos, cuota fijada y estado |

Relaciones inferidas del código: usuarios → apuestas → detalles; eventos → detalles. No se afirma que se hayan verificado todas las restricciones físicas del esquema.

`GET /api/health` realiza una consulta de salud; `GET /api/schema` requiere ADMIN. El arranque consulta disponibilidad y columnas, sin crear tablas. No ejecutar `create-admin`, migraciones o semillas como pruebas de reorganización.

[Preparación de artefactos de base de datos](../../database/README.md).
