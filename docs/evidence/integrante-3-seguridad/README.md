# Evidencias de pruebas de seguridad — integrante 3

**Fecha:** 17 de diciembre de 2026. **Entorno:** WareBet, API REST local en `http://localhost:3000`, PostgreSQL de laboratorio en Docker y OWASP ZAP como proxy en el puerto 8080. Correcciones de referencia: [a882056](https://github.com/juasnd/WareBet/commit/a882056739bc5c0b68f1a78e5672a004e8389112).

Las capturas son evidencias de las ejecuciones realizadas. Se recortaron algunas para conservar los resultados relevantes y evitar publicar tokens, credenciales y datos de cuenta. No se modificaron los resultados mostrados.

## 1. Entorno local

- [Datos ficticios y tablas del laboratorio](01-entorno/01-datos-prueba.webp).
- [Backend iniciado y conexión a PostgreSQL](01-entorno/02-api-local.webp).
- [Instrucciones de instalación y ejecución del laboratorio](../../../tools/security/README.md).

## 2. Postman y tráfico HTTP

- [Tráfico de RUN 01 capturado en ZAP](02-postman/01-trafico-zap.webp).
- [RUN 01 local: autenticación y disponibilidad](02-postman/02-run01.webp): 25 comprobaciones, 0 errores.

En esta ejecución local se observa el rechazo de una consulta sin token (401), inicio de sesión válido (200) y consultas autorizadas (200). No se atribuyen al entorno local resultados de otros grupos no repetidos aquí.

## 3. Spider (ZAP)

- [Ámbito local](03-spider/01-ambito.webp).
- [Opciones de rastreo](03-spider/02-configuracion.webp).
- [Resultado de Spider](03-spider/03-resultados.webp): 100%, 11 URL registradas y 5 nodos añadidos. Las URL de la captura figuran como semillas; el resultado no equivale a 11 vulnerabilidades ni a cobertura total de endpoints.

## 4. Fuzzer: resultados iniciales

Las cantidades excluyen la petición original de referencia (HTTP 200).

- [Configuración](04-fuzzer/00-configuracion.webp): un subproceso, 200 ms de retraso, estrategia Cluster Bomb.
- [limit](04-fuzzer/01-limit.webp), [offset](04-fuzzer/02-offset.webp), [JWT](04-fuzzer/03-jwt.webp), [correo](04-fuzzer/04-correo.webp) y [contraseña](04-fuzzer/05-clave.webp).

| Entrada | Peticiones | HTTP 200 | HTTP 401 | HTTP 500 |
| --- | ---: | ---: | ---: | ---: |
| limit | 9 | 8 | 0 | 1 |
| offset | 8 | 7 | 0 | 1 |
| JWT inválido | 6 | 0 | 6 | 0 |
| Correo inválido | 8 | 0 | 8 | 0 |
| Contraseña incorrecta | 6 | 0 | 6 | 0 |
| Total | 37 | 15 | 20 | 2 |

**Hallazgo:** el valor decimal `1.5` en los parámetros de paginación originó HTTP 500 y expuso un mensaje interno de PostgreSQL relacionado con el tipo bigint. Los estados 200 con otros valores inválidos también motivaron revisar la validación. Los casos de autenticación inválida obtuvieron 401.

## 5. Corrección y reverificación

Se incorporó validación de enteros de paginación (limit de 1 a 200 y offset no negativo, entero seguro), y se ajustó el middleware para no revelar detalles internos en respuestas 5xx.

| Entrada | Peticiones | HTTP 200 | HTTP 400 | HTTP 500 |
| --- | ---: | ---: | ---: | ---: |
| [limit](05-reverificacion/01-limit.webp) | 9 | 3 | 6 | 0 |
| [offset](05-reverificacion/02-offset.webp) | 8 | 5 | 3 | 0 |
| Total | 17 | 8 | 9 | 0 |

Los decimales y demás entradas inválidas probadas se rechazan ahora con HTTP 400. Se verifica la ausencia de 500 en estos casos concretos; no se provocó otro error 500 independiente para verificar el ocultamiento de detalles mediante ZAP.

## 6. Pruebas automatizadas y cobertura

- [Resultados de Jest](06-cobertura/resultados.md): 104/104 pruebas, cinco suites aprobadas y 98,43 % de líneas en los archivos instrumentados.

## Alcance

Las evidencias corresponden al laboratorio local y a las ejecuciones indicadas. No constituyen una certificación de seguridad ni una medida de cobertura completa de la API. Los CSV exportados de ZAP no se incluyen porque no se proporcionaron los archivos originales.
