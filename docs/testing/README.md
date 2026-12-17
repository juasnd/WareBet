# Pruebas

Ejecuta desde la raíz:

```bash
npm --prefix backend run test:all
npm --prefix backend run test:usuarios
npm --prefix backend run test:eventos
npm --prefix backend run test:apuestas
```

`npm test` y `test:all` ejecutan Jest y cobertura, incluida la suite `unit.test.js`. El laboratorio de rendimiento se ejecuta por separado con `test:performance` y `test:concurrency`.

| Archivo en backend/tests | Alcance |
| --- | --- |
| `usuarios_validacion.test.js` | Autenticación, perfil, privacidad y administración |
| `eventos_deportivos.responsable2.test.js` | Eventos, cuotas, resultados y permisos |
| `apuestas.responsable3.test.js` | Borradores, confirmación, liquidación y componentes compartidos |
| `detalle_apuestas.validacion.test.js` | Detalles, propiedad y validación |
| `unit.test.js` | Menús y campos permitidos, con Jest |

Las suites Jest simulan PostgreSQL. Para probar la concurrencia con PostgreSQL temporal, consulta el [laboratorio de JMeter](../../backend/performance/README.md) y el [informe de carga, estrés y concurrencia](../evidence/integrante-2-estres/README.md). Ninguna de estas pruebas necesita Neon.

[Validación de esta reorganización](REORGANIZATION_VALIDATION.md) → [Informe académico de apuestas](../academic/INFORME_VALIDACION_Y_VERIFICACION_APUESTAS.md).
