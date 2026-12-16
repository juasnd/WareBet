# Registro de reorganización

Fecha: 13 de diciembre de 2026. Autorización: instrucción explícita del propietario posterior a la auditoría.

## Línea base y movimientos

Cambios preexistentes: `.agents/`, `skills-lock.json` y `docs/` estaban sin seguimiento. No se descartaron ni se realizaron commits.

El [inventario previo](INVENTORY_BEFORE.json) registra rutas, tamaños y SHA-256. El [mapa de movimientos](FILE_MOVEMENTS.json) registra los 28 traslados y hashes antes, después del traslado y después de ajustar enlaces.

| Origen | Destino |
| --- | --- |
| `documentacion/` | API en `docs/api/` y documentos anteriores en `docs/quality/historical/` |
| `correccion de errores/` | `docs/academic/` |
| `informe sobre errores/` | `docs/quality/historical/` |
| `sonarqube errores encontrados/` | `docs/evidence/sonarqube/` |
| `evidencias_responsable2_eventos_deportivos/` | `docs/evidence/eventos-deportivos/` |
| Informe académico de backend | `docs/academic/` |
| Colección Postman de backend | `docs/api/` |
| Ambos `.scannerwork/` | `docs/quality/historical/scanner-root/` y `scanner-backend/` |
| README raíz y backend anteriores | `docs/quality/historical/`, con nombres específicos |

No se eliminaron archivos. Solo se retiraron ocho directorios de origen comprobados como vacíos. Los registros scanner y locks se archivaron completos.

## Cambios de preparación

Se añadieron índices y documentación de frontend, base de datos, API, pruebas y calidad. Los README raíz y backend se renovaron después de archivar sus versiones previas. La auditoría original permanece intacta.

Se creó `.gitignore` raíz para secretos, dependencias y resultados generados. `backend/.env` contiene exclusivamente la configuración local proporcionada y está ignorado. `.env.example` usa los cinco valores de plantilla solicitados; no contiene secretos reales.

`backend/src/config/env.js` carga el archivo por ruta absoluta relativa al módulo y respeta variables existentes del proceso. Se sustituyó únicamente la llamada inicial de dotenv en `app.js`, `server.js` y `scripts/create-admin.js`. No se extrajeron rutas ni se cambiaron controladores, servicios, permisos, SQL o transacciones. `src/config/db.js` permanece intacto.

No se instaló framework frontend, no se ejecutaron migraciones y no se modificaron registros de Neon. La conexión principal continúa siendo Neon Cloud.

## Pendientes

La extracción de rutas, revisión funcional y seguridad del backend, unificación de lint, estrategia de migraciones y pruebas PostgreSQL aisladas son tareas posteriores. Las inconsistencias de informes históricos se explican mediante índices sin reescribir los originales.

Consulta el [resultado de validación](../testing/REORGANIZATION_VALIDATION.md) para las comprobaciones realmente realizadas y sus límites.
