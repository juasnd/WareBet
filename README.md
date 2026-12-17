# WAREBET

Aplicación web para gestionar eventos y simular apuestas deportivas con créditos virtuales. Incluye espacios para **APOSTADOR**, **GESTOR** y **ADMIN**, conectados a la API Express y a PostgreSQL en Neon Cloud.

## Iniciar con un comando

Instala las dependencias una vez:

```bash
npm --prefix backend ci
npm --prefix frontend ci
```

Conserva la configuración privada de `backend/.env`. En una copia nueva, parte de `backend/.env.example` y completa los valores propios de Neon y JWT.

```bash
node server.js
```

- Frontend: **http://localhost:5173**
- Backend: **http://localhost:3000**
- Ctrl+C cierra ambos procesos. El lanzador rechaza puertos ocupados para evitar duplicados.

Requiere Node compatible con Vite y ESLint (Node 22.13+ de la rama 22, o Node 24+; validado con Node 26). El lanzador es de desarrollo, no un servidor de despliegue.

## Funcionalidades

- Registro, sesión JWT, perfil y cambio de contraseña.
- Eventos deportivos, cuotas y cupón simple/combinado.
- Borradores, confirmación, consultas y detalles de apuestas.
- Gestión de eventos para GESTOR y ADMIN; usuarios para ADMIN.
- Reportes globales para GESTOR y ADMIN.
- Actualización de cuotas con Socket.IO y diseño adaptable a móviles.

Las autorizaciones y transacciones existentes siguen controladas por el backend. No hay dinero real, depósitos ni retiros.

## Arquitectura y tecnologías

React, TypeScript, Vite, Tailwind CSS, componentes locales shadcn/ui, Lucide, Motion, React Router, TanStack Query, React Hook Form, Zod, Socket.IO Client y Playwright. Backend Node.js/Express, JWT y PostgreSQL/Neon.

```text
WAREBET/
├── server.js          # Orquestador nativo de desarrollo
├── frontend/          # Aplicación React, componentes, servicios y E2E
├── backend/           # API existente, scripts y pruebas
├── database/          # Preparación documental, sin migraciones ejecutadas
├── docs/
│   ├── frontend/      # Diseño, arquitectura, ejecución y validación
│   ├── architecture/
│   ├── api/
│   ├── database/
│   ├── testing/
│   ├── quality/
│   ├── academic/
│   └── evidence/
```

El navegador consume HTTP/REST y Socket.IO exclusivamente. Nunca recibe credenciales de Neon ni el secreto JWT. La base existente no se reconstruye ni se modifica durante las pruebas de desarrollo.

## Frontend independiente y build

```bash
cd frontend
npm run dev
npm run build
npm run preview
```

Sin `.env` frontend, Vite utiliza proxy de `/api` y `/socket.io` al puerto 3000. La plantilla permite `VITE_API_URL=http://localhost:3000`. Para producción configura un origen de API público o un proxy, fallback SPA y CORS adecuados.

## Pruebas

```bash
npm --prefix backend run test:all
npm --prefix backend run lint:eventos
npm --prefix backend run lint:apuestas
cd frontend
npx playwright install chromium
npm run test:e2e
```

Las suites anteriores usan mocks para las escrituras. [Pruebas de rendimiento y concurrencia](backend/performance/README.md) incluye un laboratorio separado con JMeter y PostgreSQL temporal, sin usar Neon. Consulta el [informe de estrés](docs/evidence/integrante-2-estres/README.md), [QA frontend](docs/frontend/QA.md) y la [validación backend](docs/frontend/BACKEND_VALIDATION.md).

## Documentación

[Índice general](docs/README.md) · [Frontend](docs/frontend/README.md) · [API](docs/api/README.md) · [Neon](docs/database/README.md) · [Auditoría histórica](docs/architecture/PROJECT_AUDIT.md) · [Reorganización](docs/architecture/REORGANIZATION.md).

Los informes académicos, históricos y evidencias anteriores se conservan.
