# Backend de WAREBET

API existente con Express, PostgreSQL/Neon, JWT y Socket.IO. El código interno conserva sus rutas, controladores, servicios, permisos y transacciones.

## Uso desde la raíz

```bash
npm --prefix backend ci
npm --prefix backend run dev
npm --prefix backend start
npm --prefix backend run test:all
```

También puedes ejecutar `npm ci`, `npm run dev` y los demás scripts desde `backend/`. La carga del entorno apunta siempre a `backend/.env`, sin sobrescribir variables ya definidas en el proceso. Puerto local: 3000.

La instalación limpia está bloqueada por dos entradas transitivas ausentes en el lockfile original. El [registro de validación](../docs/testing/REORGANIZATION_VALIDATION.md) documenta el error y las comprobaciones pendientes.

Conserva el `.env` local configurado. En una copia nueva utiliza `.env.example` como plantilla y proporciona credenciales de Neon y un secreto JWT. `.env` está excluido de Git.

El aprovisionamiento opcional del administrador requiere `ADMIN_NAME`, `ADMIN_EMAIL` y `ADMIN_PASSWORD` y se ejecuta mediante `npm run create-admin`. Este comando escribe en la base; no forma parte de las verificaciones de reorganización.

- [API y Postman](../docs/api/README.md).
- [Conexión y configuración](../docs/database/README.md).
- [Pruebas](../docs/testing/README.md).
- [Guía anterior preservada](../docs/quality/historical/README_BACKEND_BEFORE_REORGANIZATION.md).
