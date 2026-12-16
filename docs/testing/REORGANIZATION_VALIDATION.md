# Validación de reorganización

Fecha: 13 de diciembre de 2026.

## Comprobaciones completadas

- Inventario previo registrado; 28 movimientos verificados mediante SHA-256.
- Todos los archivos anteriores conservados, con las adaptaciones autorizadas documentadas.
- Trece capturas con contenido binario intacto; informes, registros scanner y locks conservados.
- Auditoría original, controladores, servicios, repositorios, permisos, middleware, configuración PostgreSQL y pruebas intactos por comparación de hashes.
- En app.js, server.js y create-admin.js la única diferencia es la llamada inicial de carga del entorno. Se conservan rutas, SQL, contratos y transacciones.
- Dos pruebas de node:test aprobadas, cero fallos.
- Archivo local de entorno comprobado sin mostrar valores: puerto 3000, host Neon, sslmode=require, caducidad 8h y secreto JWT presente.
- .env ignorado y sin seguimiento; .env.example no ignorado. Búsqueda de secretos reales fuera de .env sin coincidencias.
- Enlaces locales Markdown comprobados después de los traslados, sin destinos inexistentes.
- Diecisiete archivos JavaScript superaron node --check. La ruta de entorno se comprobó desde raíz, backend y frontend con un doble de dotenv, sin habilitar override.

## Bloqueo de dependencias

Se intentó `npm ci --include=dev --no-audit --no-fund` desde backend. Falló con EUSAGE: faltan `@emnapi/core@1.11.3` y `@emnapi/runtime@1.11.3` en el lockfile. No es un error de red. No se alteraron package.json ni package-lock.json y no se añadieron dependencias.

No se ejecutaron Jest, ESLint, firma/verificación JWT real, carga real mediante dotenv ni conexión a Neon, al no estar disponibles las dependencias. La resolución de la ruta del cargador se comprueba con un doble de dotenv; esto no sustituye ejecutar la biblioteca real. La URL y SSL se comprobaron estáticamente, sin afirmar conexión autenticada.

## Pendientes

Reparar de forma controlada el lockfile y repetir instalación limpia, Jest, ESLint y verificaciones reales de dotenv/JWT. Después podrá comprobarse Neon con consultas de solo lectura. No se ejecutaron migraciones, aprovisionamiento de administrador ni escrituras en la base. No se ejecutó SonarScanner ni se realizaron commits.
