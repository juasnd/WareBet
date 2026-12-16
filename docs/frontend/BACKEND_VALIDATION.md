# Backend y lanzador: validación

Fecha: 13 de diciembre de 2026. No se realizaron escrituras en Neon ni cambios en reglas, permisos, rutas o transacciones.

## Reparación controlada del lockfile

La instalación limpia estaba bloqueada por dos entradas transitivas ausentes. Se añadieron únicamente `@emnapi/core@1.11.3` y `@emnapi/runtime@1.11.3` a `backend/package-lock.json` (25 líneas). Se compararon todos los paquetes anteriores: versiones, URLs resueltas y metadatos permanecen intactos. `backend/package.json` no cambió.

`npm ci --include=dev --no-audit --no-fund` terminó correctamente e instaló 491 paquetes. npm comunicó una advertencia de deprecación de glob y scripts de instalación pendientes de aprobación para dos paquetes; no impidieron ejecutar las comprobaciones descritas aquí.

## Verificaciones reales

- Dotenv cargó el entorno local; se comprobó el puerto 3000 sin imprimir secretos.
- Se firmó y verificó un JWT sintético en memoria con el secreto existente; no se creó ningún usuario ni sesión en la base.
- PostgreSQL/Neon respondió a `SELECT NOW()` y la inspección de `information_schema` identificó las cuatro tablas requeridas. La primera consulta tuvo un fallo transitorio y la repetición fue correcta.
- `pg-connection-string` emitió su advertencia de semántica SSL futura. Se mantuvo intacta la configuración actual y no se sustituyó la cadena local.
- `lint:eventos` y `lint:apuestas` terminaron correctamente.
- `test:unit`: 2 pruebas aprobadas.
- Primera ejecución Jest: 91 pruebas aprobadas y 3 fallidas entre 94. Las discrepancias estaban en expresiones regulares sin acentos de `detalle_apuestas.validacion.test.js`: esperaban `invalidos` o `seleccion`, mientras la API responde `inválidos` y `selección`.
- Corrección exclusivamente de pruebas: se añadieron los acentos a esas tres expectativas, conservando sus comprobaciones de código HTTP y rollback. No se modificaron mensajes de API ni código funcional. La repetición de `test:all` aprobó las cuatro suites Jest (94/94) y las dos pruebas `node:test` (2/2).
- Cobertura de aquella ejecución: 96,62 % sentencias, 92,23 % ramas, 100 % funciones y 99,32 % líneas sobre el alcance Jest configurado. No representa pruebas de concurrencia ni integración de escritura en PostgreSQL.

## Lanzador nativo

`server.js` utiliza `child_process.spawn` para ejecutar directamente Node y Vite con sus directorios propios. Comprueba dependencias, bloqueo por PID, disponibilidad de los puertos 3000 y 5173, y respuestas HTTP durante el inicio. Usa `strictPort` para evitar cambios silenciosos de puerto.

SIGINT y SIGTERM cierran ambos procesos. En Windows se termina exclusivamente el árbol de cada hijo propio con `taskkill /PID ... /T /F`; los procesos no relacionados no se terminan. La comprobación de puerto usa escucha dual para detectar también bindings IPv6 de Express en Windows.

Durante esta validación ya existía un proceso Node del usuario en el puerto 3000, iniciado desde una terminal de VS Code. Su raíz devolvió HTML con título «Gestor de tareas» y `/api/health` devolvió 404: es otra aplicación, no WAREBET. No se terminó. `node server.js` rechazó correctamente el puerto ocupado sin dejar hijos ni archivo de bloqueo. La prueba completa del lanzador con ambos puertos libres debe registrarse por separado después de la integración frontend.

Se verificaron además tres escenarios aislados ejecutando el lanzador con dobles de módulos nativos: arranque de ambos hijos y cierre SIGTERM con limpieza, rechazo de puerto ocupado sin hijos, y rechazo de un segundo lanzador conservando el bloqueo del primero. Los tres pasaron. Esto verifica el flujo del supervisor sin suplantar una ejecución integral real.

Las pruebas de frontend con escritura deben usar interceptación HTTP o un entorno aislado; no deben registrar, apostar, liquidar, administrar usuarios ni modificar eventos en Neon real.

## Integración real de lectura en puerto efímero

Para comprobar el backend sin interferir con «Gestor de tareas», se inició la aplicación Express existente con `server.listen(0, '127.0.0.1')`. Se consultó únicamente el identificador y perfil de un usuario activo existente; había un ADMIN. Se firmó en memoria un JWT de dos minutos con el secreto local, sin imprimir identidad, token ni datos de respuesta. Esta comprobación no verifica credenciales de contraseña mediante login.

Las siguientes solicitudes reales devolvieron HTTP 200: `/api/health`, `/api/auth/me`, `/api/menu`, `/api/eventos`, `/api/apuestas`, `/api/detalles`, `/api/reportes` y `/api/usuarios`. Solo se leyó información; no se modificaron registros.

Se conectó el cliente Socket.IO real del frontend mediante WebSocket a ese servidor efímero. El servidor emitió exclusivamente en memoria un `odds:updated` sintético con la propiedad `evento`; el cliente lo recibió y verificó correctamente. No se actualizó ninguna cuota en PostgreSQL para generar ese evento.

Al finalizar se desconectó el cliente, se cerraron Socket.IO/HTTP y el pool PostgreSQL. La integración real de lectura, JWT y transporte Socket.IO quedó comprobada sin utilizar el puerto ocupado ni alterar Neon.
