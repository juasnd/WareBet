# Arquitectura

WAREBET conserva su monolito modular: Express recibe solicitudes, aplica JWT y permisos, coordina servicios y repositorios y utiliza PostgreSQL en Neon. Socket.IO comunica cambios de cuotas.

`backend/src/app.js` conserva las rutas. No se extraen controladores ni servicios durante esta reorganización. La única adaptación de arranque es la resolución explícita de `backend/.env` en `src/config/env.js`.

- [Auditoría original](PROJECT_AUDIT.md): documento histórico previo a la autorización estructural.
- [Registro de reorganización](REORGANIZATION.md).
- [Inventario previo y hashes](INVENTORY_BEFORE.json).
- [Movimientos y hashes](FILE_MOVEMENTS.json).
- [Resultado de validación](../testing/REORGANIZATION_VALIDATION.md).

La autorización posterior del propietario permite ejecutar la reorganización. Las restricciones de autorización descritas en la auditoría reflejan la fase anterior y se conservan por trazabilidad.
