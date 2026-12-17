# Laboratorio local de seguridad WareBet

Entorno reproducible del integrante 3, separado de Neon y Gmail.
El esquema SQL se exportó sin filas desde PostgreSQL 18.7; contiene las cuatro
tablas reales y sus restricciones. La revisión de referencia del backend es
c7906f1. No se incluyen contraseñas, tokens, registros originales ni URLs de Neon.

## Requisitos

- Node.js y npm compatibles con el backend.
- Docker con el servicio iniciado, espacio para la imagen oficial postgres:18.
- Puertos locales 3000 (API) y 5433 (PostgreSQL) disponibles para este laboratorio.
- Postman y OWASP ZAP para las pruebas manuales.

## Desde la raíz del repositorio

```bash
npm --prefix backend ci
node tools/security/warebet-seguridad-local.cjs init
```

`init` crea el contenedor y volumen locales, importa schema.sql si no hay tablas,
genera 7 usuarios, 10 eventos, 15 apuestas y 20 detalles. Si ya existe el contenedor
y las cuatro tablas están importadas y vacías, continúa desde allí. No elimina
contenedores, volúmenes ni registros existentes. Si ya existen los archivos de
configuración, no duplica datos. Para repetir una preparación fallida, revisar
el error antes de modificar el laboratorio.

Credenciales y configuración se generan fuera del repositorio, en
`~/.local/share/warebet-security/`, con permisos privados de archivo.
No copiar esos archivos al repositorio.

## Arrancar la API local

Detener primero cualquier backend anterior que use el puerto 3000, para
evitar que ZAP o Postman sigan enviando peticiones a Neon.

```bash
node tools/security/warebet-seguridad-local.cjs start
```

El script comprueba el puerto de Docker y la cadena de conexión local antes
de lanzar el backend. Sobrescribe las variables relevantes del proceso sin
modificar backend/.env. SMTP real se fuerza a vacío. La política CORS inicial
se mantiene como línea base para las mitigaciones del integrante 3.

En otra terminal:
```bash
curl http://localhost:3000/api/health
```

Resultado esperado: status=ok, database=connected.

## Postman y ZAP

Importa el Environment generado
`~/.local/share/warebet-security/WareBet_Seguridad_Local.postman_environment.json`
y selecciónalo antes de correr los cuatro Runs. Si algún script de la colección
lee variables de colección directamente, copia las seis variables de correo y
clave desde `cuentas-postman.txt` a esa colección en su copia de trabajo.
No reutilizar tokens anteriores: iniciar sesión de nuevo. No compartir estas
variables ni exportar los tokens. Se conservan los flags de escrituras y
recuperación positiva en false. La recuperación con SMTP real no se prueba aquí.

En ZAP utilizar únicamente los sitios locales autorizados. Separar las
evidencias de la sesión previa conectada a Neon de las del laboratorio local.
La prueba de recuperación positiva necesita un servicio de correo de prueba
adicional; no está incluido.

## Detener

Ctrl+C en el backend y
```bash
docker stop warebet-security-db
```
Para reanudar: `docker start warebet-security-db` y comando `start`.
Los datos se conservan en el volumen warebet-security-data.

## Versionado

Versionar únicamente tools/security/ (script, esquema y este README).
No versionar backend/.env, contraseñas locales, historiales con tokens ni
archivos de configuración generados fuera del repositorio.

La sintaxis del script se comprobó; sus pruebas de integración deben
ejecutarse en una máquina con Docker y las dependencias del proyecto.
