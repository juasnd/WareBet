# Ejecución

## Instalación inicial

Con Node compatible (se verificó con Node 26) y npm:

```bash
npm --prefix backend ci
npm --prefix frontend ci
npx --prefix frontend playwright install chromium
```

Conserva `backend/.env`. En otra copia, utiliza `.env.example` y completa las credenciales privadas. El frontend solo expone `VITE_API_URL=http://localhost:3000`; nunca debe incluir secretos de base ni JWT. Si no existe entorno frontend se utiliza el proxy de Vite.

## Desarrollo integrado

```bash
node server.js
```

Backend en 3000; Vite en 5173. El lanzador rechaza puertos ocupados y sesiones duplicadas, no detiene procesos ajenos. Ctrl+C cierra sus procesos. El servidor de desarrollo no es un despliegue de producción.

## Frontend independiente y build

```bash
cd frontend
npm run dev
npm run build
npm run preview
```

Vite reenvía `/api` y `/socket.io` (incluyendo WebSocket) al puerto 3000. El build requiere servir los archivos generados con fallback SPA y configurar una URL pública de API o un proxy equivalente.

## Calidad

```bash
npm --prefix backend run test:all
npm --prefix backend run lint:eventos
npm --prefix backend run lint:apuestas
npm --prefix frontend run test:e2e
```

Playwright intercepta solicitudes de API y simula escrituras en memoria. No registrar usuarios ni confirmar apuestas reales como parte de las pruebas. Las verificaciones Neon se limitan a lectura. Consulta los resultados reales en [QA](QA.md) y [backend](BACKEND_VALIDATION.md).
