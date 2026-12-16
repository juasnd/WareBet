# Arquitectura frontend

## Organización

`src/services/http.ts` centraliza URL, Bearer JWT, timeout y normalización de errores, incluidos errores incluidos en respuestas HTTP 200 del CRUD existente. `services/api.ts` expone servicios independientes de autenticación, usuarios, eventos, apuestas, detalles y reportes.

`context/session.tsx` gestiona sesión y expiración. `layouts/Shell.tsx` conecta navegación, saldo y Socket.IO. `pages/` organiza autenticación, dashboard, eventos, apuestas y gestión. `components/ui/` contiene componentes locales siguiendo la composición shadcn/ui (CVA, Radix Slot y Dialog); `forms.tsx` integra React Hook Form y Zod. TanStack Query mantiene caché y refresca los recursos afectados tras cada mutación.

## Pantallas y permisos

| Pantalla | Acceso y operaciones |
| --- | --- |
| Login y registro | Públicas; registro crea APOSTADOR, sin inicio automático |
| Vista general | Tres roles; resumen de recursos visibles |
| Eventos | Lectura de todos; ADMIN/GESTOR crean, editan y eliminan |
| Cupón | ADMIN/APOSTADOR; apuesta simple o combinada según selecciones |
| Apuestas | Lectura según API; editar, eliminar y confirmar borradores propios para ADMIN/APOSTADOR |
| Detalles | Lectura según API; escritura para ADMIN/APOSTADOR sobre borradores permitidos |
| Usuarios | ADMIN; alta, edición y eliminación con confirmación |
| Reportes | ADMIN/GESTOR; indicadores globales reales |
| Perfil | Nombre y contraseña del usuario autenticado |

La edición de eventos finalizados/cancelados avisa antes de activar la liquidación. La creación de borrador no descuenta saldo; confirmarlo sí. La cuota final y el saldo se validan en el backend. La interfaz no implementa pagos reales, filtros de servidor inexistentes ni endpoints nuevos.

Los listados solicitan 50 registros por página. Los resúmenes basados en la página actual se etiquetan como tales; los indicadores globales solo se obtienen de `/reportes`. La búsqueda de eventos filtra la página cargada.

## Sesión

El backend entrega `{token, usuario}`. El token se conserva en sessionStorage para limitar su persistencia a la pestaña y se añade como Bearer. Se valida la expiración al restaurar, se consulta `/auth/me`, se programa cierre por caducidad y se borra sesión/caché al recibir 401 o cerrar sesión. Las rutas verifican roles y el backend sigue siendo la autoridad de autorización.

sessionStorage es accesible a JavaScript: evitar inyecciones sigue siendo necesario. El backend actual no ofrece cookies HttpOnly ni revocación de tokens; el frontend no simula esas capacidades. No se renderiza HTML aportado por usuarios.

## Tiempo real

Socket.IO conecta a `VITE_API_URL` o al mismo origen con proxy. `odds:updated` recibe `{evento}` y reemplaza el evento en todas las páginas cacheadas, actualizando cuotas y cálculo del cupón sin recarga. Se informa el estado de conexión; HTTP continúa disponible si falla el socket.

## Errores y accesibilidad

Las pantallas muestran carga, vacío, error y reintento. Los formularios muestran errores junto al campo y resultados de envío. Radix Dialog gestiona foco, Escape y retorno al disparador. El layout ofrece enlace de salto, foco visible, nombres accesibles, estados no dependientes únicamente del color y reducción de movimiento.
