# WareBet Web

React, TypeScript, Vite, Tailwind CSS, componentes shadcn/ui locales, Lucide, Motion, React Router, TanStack Query, React Hook Form, Zod y Socket.IO Client.

```bash
npm ci
npm run dev
npm run build
npm run test:e2e
npm run test:e2e:headed
npm run test:e2e:ui
npm run show-report
```

Para ejecutar backend y frontend juntos, desde la raíz: `node server.js`.

[Documentación](../docs/frontend/README.md) · [Sistema de diseño](../docs/frontend/DESIGN_SYSTEM.md) · [Pruebas](../docs/frontend/QA.md).

Sin `.env` frontend se usa el proxy de Vite. La plantilla `.env.example` permite configurar `VITE_API_URL`. No incluyas credenciales de Neon en el frontend.
