# Resultados de pruebas automatizadas

Transcripción de la salida de terminal comunicada tras las correcciones, no captura generada.

```text
> jest --runInBand --coverage

PASS tests/apuestas.responsable3.test.js
PASS tests/eventos_deportivos.responsable2.test.js
PASS tests/usuarios_validacion.test.js
PASS tests/detalle_apuestas.validacion.test.js
PASS tests/password_recovery.test.js

Test Suites: 5 passed, 5 total
Tests:       104 passed, 104 total
Snapshots:   0 total
Time:        1.85 s
```

| Métrica | Cobertura |
| --- | ---: |
| Sentencias | 96,28 % |
| Ramas | 92,01 % |
| Funciones | 100 % |
| Líneas | 98,43 % |

La cobertura corresponde a los archivos incluidos en la configuración de Jest: app.js, permissions.js, authController.js, auth.js, errors.js, crudRepository.js, bettingService.js y sql.js. No representa todo WareBet ni la cobertura de seguridad de ZAP.

Para reproducir desde la raíz del repositorio:

```bash
cd backend
npm test
```
