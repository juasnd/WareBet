# Verificación E2E del frontend

## Corrección posterior: registro seguido de login

El registro exitoso ahora redirige a `/login` reemplazando la entrada del formulario en el historial. El login muestra la confirmación y precarga únicamente el correo; la contraseña queda vacía y no se inicia sesión automáticamente. Se eliminó el estado local que mantenía la pantalla de confirmación incluso al navegar de registro a login. Un error de registro conserva el formulario y sus datos para corregirlos.

Se ejecutaron cuatro casos Playwright seleccionados: registro → login → sesión, registro rechazado, login/logout y credenciales rechazadas. Todos aprobaron con API simulada, sin crear cuentas reales en Neon.

## Corrección posterior: cierre de sesión en pantallas bajas

Se reprodujo que el botón de ADMIN quedaba fuera del viewport en escritorio 1280 × 600 y móvil 390 × 600. La barra lateral fija no permitía desplazar el contenido desbordado. Se añadió desplazamiento vertical y una zona de navegación flexible, conservando accesible el pie con el cierre de sesión.

Las dos nuevas pruebas de regresión fallaron antes de la corrección y aprobaron después. También aprobó la prueba original de login/logout (3/3 casos seleccionados). Una comprobación adicional con la cuenta ADMIN real confirmó la redirección a `/login` y la eliminación del token de sessionStorage. No se modificó ningún registro de Neon.

Las pruebas de `frontend/e2e/` utilizan Playwright, Microsoft Edge y Firefox. Todas las solicitudes `/api/**` se interceptan y se resuelven con datos en memoria. Ningún registro de Neon se crea, modifica ni elimina durante estas pruebas.

## Ejecución

```bash
cd frontend
npm run test:e2e
npm run show-report
```

La configuración inicia Vite si no existe un servidor en `127.0.0.1:5173`. Puede reutilizar el frontend iniciado con el lanzador raíz. Cada prueba genera una captura y una traza completa con su línea de tiempo en `frontend/test-results/`; el informe interactivo queda en `frontend/playwright-report/`.

## Alcance

- Login, registro, cierre de sesión y errores de credenciales.
- Protección de rutas y descarte de JWT expirado.
- Interfaces y acceso por ADMIN, GESTOR y APOSTADOR.
- Consulta de eventos y navegación.
- Cupón, creación de borrador y confirmación mediante el contrato PATCH existente.
- Creación de evento mediante un formulario, con escritura simulada.
- Alta de detalle sin enviar cuotas calculadas desde el cliente.
- Reportes administrativos.
- Error de servicio, reintento y cierre de sesión por HTTP 401.
- Vista móvil y tablet, navegación adaptable y ausencia de desbordamiento horizontal (375, 390 y 768 px).
- Cierre de diálogo con Escape y restauración del foco al control que lo abrió.

Las capturas se guardan en `docs/evidence/integrante-4-alertas/`. Muestran la interfaz real con datos simulados explícitos; no certifican una autenticación contra Neon ni funcionamiento transaccional real de PostgreSQL.

## Límites

El transporte Socket.IO se bloquea durante la suite simulada. Su conexión y la API real requieren comprobaciones separadas. Las restricciones del servidor siguen siendo la autoridad para permisos y propiedad de datos.

## Resultado ejecutado

El 16 de diciembre de 2026 se ejecutó la suite final en **Microsoft Edge y Firefox: 72 pruebas aprobadas, 0 fallidas** —36 por navegador— en aproximadamente 3,6 minutos. Además de los flujos existentes, se verificaron la selección y retiro de cuotas, las operaciones de edición y eliminación de usuarios, eventos, borradores y detalles de apuestas, la validación del correo de recuperación y la ruta inexistente. Se comprobó también que ninguna página emitiera una excepción JavaScript no controlada durante los casos y que el texto visible no contuviera caracteres de reemplazo por errores UTF-8.

La primera ejecución se interrumpió para corregir un selector de prueba demasiado estricto: la etiqueta de contraseña incluía el indicador de campo obligatorio. Una iteración posterior ajustó selectores para distinguir el nuevo toast global de los mensajes de formulario. La prueba de teclado detectó que los diálogos programáticos no devolvían el foco; se corrigió el componente y se verificó su comportamiento en la suite final. Se corrigió también un carácter UTF-8 inválido del toast.

Revisión visual realizada sobre las capturas de login, dashboard, eventos y reportes en escritorio, eventos en móvil y usuarios en tablet: sin texto cortado ni desbordamiento horizontal de la página, con jerarquía, contraste y acciones visibles. Las tablas conservan desplazamiento dentro de su contenedor cuando el ancho es insuficiente.

| Captura | Contexto |
| --- | --- |
| [Login](../evidence/integrante-4-alertas/login-desktop.png) | Sin sesión |
| [Error de acceso](../evidence/integrante-4-alertas/login-error.png) | HTTP 401 simulado |
| [Dashboard](../evidence/integrante-4-alertas/dashboard-apostador.png) | APOSTADOR |
| [Eventos escritorio](../evidence/integrante-4-alertas/eventos-desktop.png) | Cuotas y cupón |
| [Eventos móvil](../evidence/integrante-4-alertas/eventos-mobile.png) | 390 × 844 |
| [Reportes](../evidence/integrante-4-alertas/reportes-admin.png) | ADMIN |
| [Usuarios móvil](../evidence/integrante-4-alertas/usuarios-375.png) | 375 × 900 |
| [Usuarios tablet](../evidence/integrante-4-alertas/usuarios-768.png) | 768 × 900 |

Las escrituras de registro, usuario, evento, perfil, contraseña y apuestas fueron simuladas en memoria; no se utilizaron credenciales reales ni se enviaron operaciones de escritura al backend real.
