# WareBet · Informe de carga, estrés y concurrencia



En el equipo de prueba, el rendimiento se estabilizó cerca de **905 solicitudes por segundo**. Con 200 usuarios se alcanzaron 906 solicitudes/s. Aumentar a 350 usuarios duplicó el tiempo de respuesta P95 sin aumentar el caudal. La aplicación se recuperó al volver a 20 usuarios.

La serie de JMeter terminó con **73 004 solicitudes y cero errores**. En una comprobación de negocio separada se reprodujo un defecto de confirmación después de cancelar un evento. Se descontaron créditos y la apuesta quedó pendiente.

[Descargar informe HTML de JMeter y datos originales](jmeter.zip) · [Ver captura del tablero](jmeter.png) · [Reproducir las pruebas](../../../backend/performance/README.md)

Extraer el ZIP completo y abrir `html/index.html`. Se incluyen el plan ejecutado, los resultados JTL sin cabeceras HTTP ni cuerpos, la telemetría y los resúmenes. Para los percentiles globales se regeneró el HTML desde el JTL con `jmeter.reportgenerator.statistic_window=250000` y se contrastó el P95 con todas las muestras.

## Resultados por nivel

La primera columna de recuentos cubre la etapa completa. Las otras métricas corresponden a la ventana estable de 13 segundos. La cola mide solicitudes que esperan una conexión a PostgreSQL.

| Usuarios | Solicitudes totales | En ventana | Solicitudes/s | Media (ms) | P95 (ms) | P99 (ms) | Cola media | Errores totales |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 5 | 1 036 | 672 | 51,69 | 6,47 | 12 | 19 | 0 | 0 |
| 20 | 4 376 | 2 890 | 222,31 | 2,77 | 5 | 7 | 0 | 0 |
| 50 | 10 250 | 6 755 | 519,62 | 10,03 | 30 | 46 | 0,31 | 0 |
| 100 | 16 274 | 10 690 | 822,31 | 35,88 | 84 | 115 | 20,38 | 0 |
| 200 | 18 954 | 11 778 | 906,00 | 135,02 | 260 | 293 | 106,46 | 0 |
| 350 | 17 746 | 11 761 | 904,69 | 296,99 | 536 | 626 | 253,92 | 0 |
| 20 al volver | 4 368 | 2 897 | 222,85 | 3,43 | 7 | 12 | 0 | 0 |

En la serie completa, incluidas rampas y cierres, JMeter midió 474,21 solicitudes/s, media de 116,84 ms, mediana de 56 ms, P95 de 434 ms, P99 de 610 ms y máximo de 1 130 ms. La primera etapa incluye el calentamiento de Java, Groovy y el backend.

![Escalones de usuarios virtuales registrados por JMeter](usuarios.png)

### Saturación y recuperación

- **Entre 100 y 200 usuarios** aparece el primer indicio de saturación según el criterio exploratorio. Duplicar los usuarios solo aportó 10,2 % de caudal y el P95 pasó de 84 a 260 ms. A 200 y 350 usuarios las diez conexiones estaban ocupadas en todas las observaciones de la ventana.
- **A 350 usuarios**, la cola alcanzó 308 solicitudes. El P95 fue de 617 ms en historial, 605 ms en detalles y 344 ms en confirmación. En esas condiciones Node consumió en promedio 971 ms de CPU por segundo de muestreo. El pool tuvo esperas sostenidas y el proceso consumió cerca del equivalente a un núcleo. Estos datos por sí solos no permiten atribuir toda la demora a PostgreSQL.
- **Al regresar a 20 usuarios**, el P95 bajó a 7 ms frente a los 5 ms iniciales, sin espera observada en el pool. El caudal recuperó su nivel anterior. No se encontró un punto de caída de la API hasta 350 usuarios.

![Tiempo medio de respuesta por operación a lo largo de la prueba](tiempos.png)

### Integridad de la carga

PostgreSQL registró 10 465 apuestas creadas, 10 384 confirmadas en estado PENDIENTE y 81 en BORRADOR. Los grupos temporizados pueden detenerse entre la creación y la confirmación. La diferencia coincide exactamente con las muestras de ambos pasos. La [auditoría SQL](auditoria.json) encontró cero saldos incorrectos y cero discrepancias en el recuento de detalles a cuota 2. Los resultados se tomaron antes de las pruebas de concurrencia.

## Concurrencia y reglas de negocio

Las pruebas adicionales usan peticiones HTTP paralelas sobre cuentas y eventos reservados. Se ejecutan después de JMeter. Los conflictos HTTP 409 esperados de estas pruebas se contabilizan aparte.

| Caso | Resultado comprobado por API y SQL | Evaluación |
|---|---|---|
| 20 confirmaciones de un mismo borrador de 100 | 1 aceptada, 19 conflictos, saldo 900 | Un solo débito |
| 10 cierres del evento ganador, marcador 2–1 | 1 detalle procesado, apuesta GANADA, detalle ACERTADA y saldo 1 100 | Un solo premio de 200 |
| 10 borradores de 300 con 1 000 disponibles | 3 aceptados, 7 conflictos y saldo 100 | Sin sobregiro |
| 12 cambios de cuota y 12 borradores sobre el mismo evento | 12 detalles con cuota coherente con el total y el premio | Sin discrepancias observadas |
| 10 confirmaciones tras cancelar el evento | 1 aceptada, 9 conflictos, apuesta PENDIENTE y saldo 950 | **Fallo reproducido** |

### Confirmación posterior a la cancelación

1. Crear un borrador simple de 50 sobre el evento 94 cuando está programado.
2. Cancelar el evento como gestor y esperar la respuesta del cierre.
3. Enviar diez confirmaciones simultáneas del borrador y consultar apuesta y saldo.

La regla evaluada exige rechazar todas las confirmaciones y conservar los 1 000 créditos. La primera se aceptó a pesar de que la liquidación ya había terminado. La apuesta puede quedar pendiente sin otro proceso que la resuelva.

[La creación del borrador](../../../backend/src/services/bettingService.js#L74) comprueba la disponibilidad del evento. [La confirmación](../../../backend/src/services/bettingService.js#L123) bloquea la apuesta y el usuario, pero no vuelve a validar el evento. [La liquidación](../../../backend/src/services/bettingService.js#L323) solo procesa apuestas pendientes en ese momento. Se recomienda validar los eventos dentro de la transacción de confirmación antes de debitar, coordinar el orden de bloqueos con la liquidación y probar también cierres simultáneos y apuestas combinadas. La revisión evaluada conserva la lógica original.

Ejecutar `npm --prefix backend run test:concurrency` para reproducir el caso en una base nueva. La salida estricta debe ser distinta de cero mientras exista el defecto. Los 104 casos Jest y 2 casos de Node de la suite previa pasaron con `npm --prefix backend run test:all`.

## Cómo se midió

- **Aplicación** · Revisión `0f1374d` de `integrante-2-estres`. Express y Socket.IO arrancaron desde [app.js](../../../backend/src/app.js). Se mantuvieron el límite de 300 solicitudes por IP cada 15 minutos, las transacciones y el pool de 10 conexiones con espera de 10 s.
- **Equipo** · Windows 11 Pro, Ryzen 7 7435HS, 16 procesadores lógicos, 16 203 MiB de RAM, Node 24.11.1, PostgreSQL 17.5, Java 21.0.6 y JMeter 5.6.3. Cliente, aplicación y servidor de datos compartieron el equipo.
- **Datos** · 100 eventos programados, 350 apostadores de carga y cinco cuentas auxiliares. Cada apostador comenzó con 1 000 créditos. El [esquema SQL](../../../backend/performance/fixture.sql) se dedujo de las consultas y campos del proyecto. Incluye claves foráneas e índices locales. Se desconoce la equivalencia de índices, restricciones, disparadores y volumen respecto a Neon.
- **Carga** · Siete grupos secuenciales de 22 s, con 4 s de subida incluidos. Cada hilo espera 600 ms al inicio de cada vuelta y emite siete solicitudes consecutivas. Se reutilizan cuentas entre etapas y se acumula historial. Cada par de etapa e hilo usa una dirección de loopback propia. Se descartó una calibración que reutilizaba direcciones y activaba HTTP 429.
- **Medición** · Para comparar a igual duración se toman las solicitudes iniciadas entre los segundos 5 y 18 desde la primera muestra de cada grupo, sin incluir el segundo 18. Se divide el recuento por 13 s. P95 indica el tiempo que no superó el 95 % de las solicitudes, en milisegundos, calculado por rango más cercano. JMeter usa todas las muestras para sus estadísticas globales. El tiempo HTTP excluye la pausa y las aserciones.
- **Criterio exploratorio** · Se busca el primer escalón con un aumento de usuarios de al menos 50 %, una mejora del caudal inferior al 15 % y un aumento de P95 de al menos 50 %. La lectura se contrasta con la cola del pool, muestreada cada segundo. Este criterio se eligió para el análisis local. El proyecto no estableció un objetivo contractual de latencia.

### Recorrido por la API

Se contrastaron [las rutas del backend](../../../backend/src/app.js) con [las llamadas del frontend](../../../frontend/src/services/api.ts). Cada hilo usa un JWT temporal firmado como APOSTADOR. El inicio de sesión con contraseña se verifica aparte para separar el coste de bcrypt. Se validan códigos HTTP y contenido JSON, incluido el propietario de las apuestas.

| Paso | Solicitud | Comprobación |
|---|---|---|
| 1 | GET `/api/auth/me` | Identidad asociada al hilo |
| 2 | GET `/api/eventos?limit=50` | Página con 50 eventos |
| 3 | GET `/api/eventos/1` | Evento programado común a todos |
| 4 | POST `/api/apuestas` | HTTP 201, borrador simple por 1 crédito a LOCAL, extracción del identificador |
| 5 | PATCH `/api/apuestas/:id` | Confirmación de ese borrador, estado PENDIENTE |
| 6 | GET `/api/apuestas/:id/detalles` | Selección asociada al evento y a la apuesta |
| 7 | GET `/api/apuestas?limit=50` | Historial limitado al usuario |

Las comprobaciones complementarias ejercitan `GET /api/health`, `POST /api/auth/login` y `PATCH /api/eventos/:id` con un GESTOR. El [inventario de API](../../api/README.md) incluye administración, detalles y reportes. La prueba no estima capacidad de registro, correo, gestión administrativa, renderizado del navegador ni distribución masiva por Socket.IO.

## Prioridades

1. Corregir la confirmación tras el cierre y volver a ejecutar la prueba estricta.
2. Medir el efecto de eliminar la consulta general de apuestas que se ejecuta antes de filtrar por apostador en [app.js](../../../backend/src/app.js). Revisar también las dos consultas de detalles y propiedad. Mantener las comprobaciones de acceso.
3. Repetir varias veces entre 100 y 200 usuarios, separar generador y servidor y medir CPU y bloqueos en PostgreSQL antes de variar el tamaño del pool. Esta serie breve, con datos sintéticos y carga de ciclo cerrado, permite comparar etapas locales. No establece una capacidad de producción.

[Resumen por etapa y operación](resumen.json) · [Pruebas de concurrencia](concurrencia.json) · [Captura de eventos y cupón en WareBet local](warebet.png)
