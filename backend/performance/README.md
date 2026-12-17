# Laboratorio local de WareBet

[Informe y evidencias](../../docs/evidence/integrante-2-estres/README.md) · [Plan JMeter](warebet.jmx) · [Esquema de prueba](fixture.sql)

El programa arranca Express en `127.0.0.1:33082` y PostgreSQL en `127.0.0.1:55482`. Crea un directorio temporal y un clúster nuevo con contraseña aleatoria, autenticación SCRAM y escucha local. Se usa la base vacía `postgres` de ese clúster. No lee `backend/.env`. La API conserva su pool de diez conexiones, su límite de solicitudes y sus transacciones. Al terminar, detiene el servidor y elimina el clúster. No se necesita Docker.

## Preparación en Windows

Probado con Node 24, Java 21, PostgreSQL 17 y Apache JMeter 5.6.3. Comprueba que `java`, `initdb` y `pg_ctl` estén en PATH y que ambos puertos estén libres. Ejecuta desde la raíz del repositorio en PowerShell. Ajusta la ruta a la carpeta que contiene `bin/ApacheJMeter.jar`.

```powershell
npm --prefix backend ci
$env:JMETER_HOME = 'C:\tools\apache-jmeter-5.6.3'
node backend/performance/run.js --smoke
npm --prefix backend run test:performance
```

La prueba corta usa 2 y 4 usuarios durante 5 s por grupo. La completa usa 5, 20, 50, 100, 200, 350 y 20 usuarios durante 22 s por grupo. El archivo `warebet.jmx` define una etapa y `load.js` genera `escalera.jmx` con los siete grupos secuenciales. Para cambiar niveles, ajusta `stages` en ese módulo y las validaciones de `summary.js` si cambia el número de grupos. Hay 350 identidades de carga.

JMeter recibe mediante `-q` propiedades temporales por hilo con el JWT y la IP de origen. Ambos planes requieren el lanzador para las credenciales y el entorno. Cada etapa usa su propia subred de loopback y cada hilo una dirección distinta. El sistema debe permitir vincular clientes a 127.x.x.x. La pausa de 600 ms por vuelta mantiene cada hilo por debajo del límite de 300 solicitudes en 15 minutos. Una repetición completa debe comenzar con un servidor nuevo.

## Concurrencia e integridad

```powershell
npm --prefix backend run test:concurrency
```

Este comando solo necesita Node, dependencias del backend y PostgreSQL. Ejecuta cinco escenarios HTTP y comprueba los saldos mediante SQL. El modo estricto devuelve código 1 si se acepta una confirmación tras cancelar el evento. Es un hallazgo reproducible en la revisión evaluada. La ejecución completa registra esa sonda en `concurrencia.json` y avisa por consola. Añade `--strict` si también debe fallar por ese hallazgo. Las demás aserciones fallan en ambos modos.

## Resultados y capturas

Cada ejecución crea una carpeta en `backend/performance/runs/<marca de tiempo>`, excluida de Git. En la completa se generan el JTL con tiempos individuales, el plan expandido, `html/index.html`, el registro de JMeter, la telemetría por segundo, el resumen por etapa, los datos del equipo, la auditoría SQL y los resultados de concurrencia. El resumen termina con error si hay muestras fallidas o si no alcanza los usuarios previstos. Para repetir solo el análisis, pasa a `summary.js` la carpeta con `resultados.jtl`, `telemetria.json` y `html/statistics.json`.

Las capturas opcionales usan Playwright con el frontend del proyecto y Edge instalado. Para usar el Chromium de Playwright, omite `PW_CHANNEL` e instala su navegador. El puerto 5182 debe estar libre. La interfaz se inicia después de medir y se cierra tras la captura.

```powershell
npm --prefix frontend ci
$env:PW_CHANNEL = 'msedge'
node backend/performance/run.js --capture
$run = (Get-ChildItem backend/performance/runs | Sort-Object Name -Descending | Select-Object -First 1).FullName
node backend/performance/dashboard.mjs $run
node backend/performance/summary.js $run
```

Comparte únicamente los archivos revisados del informe. El plan, el JTL y las tablas de métricas no necesitan contraseñas, tokens, cabeceras ni cuerpos de respuesta.
