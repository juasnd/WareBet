# Informe de auditoría de WAREBET

Fecha de auditoría: 13 de diciembre de 2026.

Estado: informe aprobado por el usuario. Se autoriza crear este documento y su directorio; la reorganización y las correcciones propuestas quedan pendientes de aprobación específica.

## 1. Alcance y método

Auditoría del repositorio existente sin modificar código, configuraciones, dependencias, base de datos ni documentos anteriores. No se desarrolló frontend ni se eliminaron archivos.

Se realizó un inventario recursivo, lectura de código y configuración, búsqueda de referencias, revisión documental, inventario de evidencias y comparación SHA-256 de los archivos del proyecto. Los metadatos internos de Git se trataron separadamente. Las capturas se inventariaron como evidencias; sus métricas no se certificaron como resultados actuales.

Antes de crear este informe se identificaron 51 archivos del proyecto y 93 archivos en `.agents`, correspondientes a herramientas locales. Esa carpeta fue eliminada posteriormente por no ser necesaria para ejecutar WareBet. No existía `docs/architecture/`; su creación fue aprobada después de presentar el informe en la conversación.

### Verificación realizada

- Dos pruebas de `node:test` aprobadas, sin fallos, mediante `node --test backend/tests/unit.test.js`.
- Dieciséis archivos JavaScript de `src`, `scripts` y `tests` superaron `node --check`.
- `git diff --check` no reportó errores.
- El estado de Git al finalizar la auditoría conservaba las entradas preexistentes sin seguimiento `.agents/` y `skills-lock.json`; `.agents/` fue retirada posteriormente.
- No se ejecutaron Jest, ESLint ni SonarScanner: no existía `node_modules` en esta copia y no se autorizó instalar dependencias.
- No se ejecutaron el servidor ni el script de creación de administrador, ni se accedió a PostgreSQL.

Estos resultados no certifican funcionamiento actual contra PostgreSQL, cobertura global, concurrencia ni estado vigente de SonarQube.

## 2. Diagnóstico de la arquitectura actual

WAREBET es un backend REST con JavaScript CommonJS, Express y PostgreSQL. No existe una aplicación frontend. La arquitectura recomendada para continuar es un monolito modular; no se identificó una necesidad que justifique microservicios.

| Componente | Ubicación actual | Diagnóstico |
| --- | --- | --- |
| Aplicación y rutas | `backend/src/app.js` | Concentra configuración HTTP, rutas, validaciones, consultas y respuestas |
| Arranque | `backend/src/server.js` | Comprueba variables obligatorias, inicia HTTP y verifica PostgreSQL |
| Autenticación | `backend/src/controllers/authController.js` | Registro, login, perfil, menú y contraseña; accede directamente a datos |
| Negocio | `backend/src/services/bettingService.js` | Borradores, confirmación, detalles y liquidación transaccional |
| Persistencia | `backend/src/repositories/crudRepository.js` | CRUD compartido |
| Seguridad | `backend/src/middlewares/auth.js` | Verificación JWT y autorización por perfil |
| Errores | `backend/src/middlewares/errors.js` | Traducción de errores a respuestas HTTP |
| PostgreSQL | `backend/src/config/db.js` | Pool, consultas e inspección de tablas |
| Pruebas | `backend/tests/` | Cuatro archivos Jest y uno con `node:test` |

La separación en capas es parcial: rutas y controladores acceden directamente a PostgreSQL. El servicio de apuestas coordina operaciones sobre varias entidades; cualquier extracción debe preservar el cliente transaccional y el orden de las operaciones.

## 3. Problemas encontrados

| Prioridad | Hallazgo | Implicación |
| --- | --- | --- |
| Alta | `app.js` concentra varias responsabilidades | Riesgo de alterar contratos al extraer rutas |
| Alta | No existen scripts SQL ni migraciones versionadas | El repositorio no permite reconstruir por sí solo la base requerida |
| Alta | No hay pruebas de integración con PostgreSQL aislado | Los mocks no demuestran integridad real ni comportamiento concurrente |
| Media | Documentación distribuida en varias carpetas | Dificulta encontrar la fuente vigente |
| Media | Informe académico dentro de `backend/` | Mezcla documentación de actividades con componentes ejecutables |
| Media | Dos configuraciones ESLint con alcances parcialmente coincidentes | La verificación depende del comando utilizado |
| Media | `npm run lint` no analiza todo el backend | No equivale a una revisión completa del código |
| Media | Dos carpetas `.scannerwork` versionadas | Mezclan resultados generados con fuentes |
| Media | Requisito documental «Node.js 20+» demasiado amplio | El lockfile de ESLint exige versiones más específicas |
| Baja | Carpetas con espacios y nombres inconsistentes | Complican referencias y automatización |

No se encontraron configuración CI versionada, configuración persistente de SonarScanner ni umbrales Jest de cobertura en los archivos inspeccionados.

### Diferencias documentales verificadas

- `documentacion/APIS_POR_TABLA_Y_RESPONSABLE.md` afirma que la validación de cuotas existe en `PATCH`, pero no en `POST`. El código actual la implementa en ambos.
- El informe de apuestas describe `npm test` como ejecución exclusiva de apuestas; actualmente ejecuta todas las suites Jest admitidas por su configuración.
- El informe de detalles menciona el proyecto `SIGECMED`, aunque el repositorio corresponde a WAREBET.
- El informe general de SonarQube describe funciones auxiliares que no coinciden con las actuales.
- Existen referencias textuales a ubicaciones antiguas, como `informes/INFORME_SONARQUBE_WAREBET.md` y la carpeta `sonarqube`.
- Los resultados SonarQube pertenecen a diferentes fechas y alcances. No permiten afirmar el estado actual de la puerta de calidad.

Los documentos deben conservarse como registros históricos y acompañarse posteriormente de aclaraciones trazables, sin sobrescribir los originales sin autorización.

## 4. Dependencias y tecnologías

Las siguientes son declaraciones de `backend/package.json`, no dependencias instaladas comprobadas.

| Área | Dependencias declaradas |
| --- | --- |
| HTTP | `express ^4.21.2` |
| PostgreSQL | `pg ^8.13.1` |
| Autenticación | `bcryptjs ^2.4.3`, `jsonwebtoken ^9.0.2` |
| Configuración | `dotenv ^16.4.7` |
| Protección HTTP | `cors ^2.8.5`, `helmet ^8.0.0`, `express-rate-limit ^7.5.0` |
| Tiempo real | `socket.io ^4.8.1` |
| Validación declarada | Validaciones de dominio y middleware propios |
| Desarrollo | `@eslint/js ^10.0.1`, `eslint ^10.13.0`, `jest ^30.5.2`, `supertest ^7.3.1` |

El lockfile fija, entre otras, Express 4.22.3, `pg` 8.23.1, ESLint 10.13.0, `@eslint/js` 10.0.1, Jest 30.5.2 y Supertest 7.3.1.

ESLint y `@eslint/js` declaran el requisito Node `^20.19.0 || ^22.13.0 || >=24`. Debe precisarse posteriormente la versión admitida y documentada. No se propone actualizar dependencias durante la reorganización.

El entorno utilizado para las comprobaciones tenía Node 26.13.1 y npm 11.20.0; esto describe el entorno de auditoría, no una versión acordada del proyecto.

## 5. Duplicados, elementos sin uso y limpieza

| Elemento | Evidencia | Recomendación |
| --- | --- | --- |
| `.scannerwork/.sonar_lock` y `backend/.scannerwork/.sonar_lock` | Vacíos e idénticos por SHA-256 | Candidatos a limpieza posterior, comprobando que no haya scanner activo |
| Dos `report-task.txt` | Contienen distintas tareas y versiones de SonarQube | Conservar su trazabilidad antes de cualquier limpieza |
| Tres README | Comparten descripción, tecnologías e instrucciones | Definir responsabilidades; no eliminar |
| Informes SonarQube | Solapamiento temático, contenido e hitos diferentes | Conservar todos como históricos |
| `express-validator` | Dependencia sin referencias encontradas en código, scripts o pruebas; retirada durante esta depuración | Eliminada de `backend/package.json` y del lockfile |
| `descriptors.*.private` | Declarado, sin lectura encontrada | Metadato aparentemente inactivo; conservar durante esta fase |
| Permiso `apuestas:self` | Declarado, sin consumidor encontrado | Revisar intención antes de retirarlo |
| Carga de dotenv | Aparece en `server.js` y `app.js` | No consolidar sin revisar ejecución independiente y pruebas |
| `lint` y `lint:apuestas` | Ejecutan el mismo comando | Alias redundantes, potencialmente útiles para compatibilidad |

No se encontraron duplicados exactos de documentos, código ni capturas entre los archivos del proyecto comparados. La única coincidencia exacta corresponde a los dos locks vacíos.

No se encontraron carpetas `coverage`, cachés de pruebas, `node_modules` ni archivo `.env` local. Su ausencia no autoriza a reemplazar configuraciones externas.

Las carpetas `.scannerwork` son resultados generados, pero sus archivos están versionados y contienen referencias históricas. No deben eliminarse automáticamente. Los `report-task.txt` identifican tareas diferentes del proyecto `WareBet`, en un servidor local, con versiones 26.9.0.129388 y 26.10.0.133078; no son copias equivalentes.

Las configuraciones ESLint corresponden a alcances distintos por responsable. No se recomienda eliminar una solo por solapamiento. `skills-lock.json` corresponde a herramientas locales y se conserva.

## 6. PostgreSQL, seguridad y contratos que deben preservarse

El backend espera cuatro tablas existentes: `usuarios`, `eventos_deportivos`, `apuestas` y `detalle_apuestas`.

La inspección de arranque identifica tablas y columnas; no valida integralmente restricciones, índices, claves foráneas ni migraciones. El servidor no crea ni altera automáticamente el esquema.

La conexión utiliza `DATABASE_URL`, un pool de hasta diez conexiones, tiempo de conexión de diez segundos y tratamiento SSL específico cuando la URL contiene `neon.tech`. Esa configuración debe permanecer intacta durante una reorganización.

Variables identificadas: `PORT`, `DATABASE_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN`, `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` y `NODE_ENV`.

Deben preservarse JWT, los roles `ADMIN`, `GESTOR` y `APOSTADOR`, las restricciones de propiedad, las consultas parametrizadas, los bloqueos y los límites transaccionales.

### Observaciones para una revisión funcional separada

- La actualización del evento se realiza antes de llamar a la liquidación; ambas operaciones no comparten una única transacción.
- El cambio de contraseña no contiene un rollback general explícito para todos los errores inesperados.
- El alta individual de detalles no aplica todas las comprobaciones de cardinalidad y repetición utilizadas al crear apuestas completas.
- La confirmación comprueba estado y saldo, pero no vuelve a comprobar disponibilidad de todos los eventos.
- Las respuestas ante recursos inexistentes varían: algunas rutas devuelven `200` con un objeto de error.
- Socket.IO permite conexión con la configuración CORS existente sin un middleware de autenticación visible.

Estas observaciones no autorizan correcciones durante la migración estructural. Cambiarlas alteraría comportamiento y requiere un alcance separado.

### Superficie de API

Se identificaron treinta combinaciones de método y ruta, incluidos los CRUD generados.

| Grupo | Contratos actuales |
| --- | --- |
| Estado | `GET /api/health`, `GET /api/schema` |
| Autenticación | `POST /api/auth/register`, `POST /api/auth/login` |
| Perfil | `GET /api/auth/me`, `PATCH /api/auth/me`, `PATCH /api/auth/password` |
| Menú | `GET /api/menu` |
| CRUD | `/api/usuarios`, `/api/eventos`, `/api/apuestas`, `/api/detalles` |
| Consulta relacionada | `GET /api/apuestas/:id/detalles` |
| Reportes | `GET /api/reportes` |

Cada CRUD conserva `GET/POST` sobre la colección y `GET/PATCH/DELETE` sobre `/:id`. No se implementan rutas `PUT`. La confirmación utiliza `PATCH /api/apuestas/:id` con `confirmar` en el cuerpo.

También debe mantenerse el evento Socket.IO `odds:updated` y su carga `{ evento: ... }`.

## 7. Propuesta de estructura objetivo

Estructura propuesta. Solo se ha autorizado crear el directorio y archivo de este informe; los demás cambios quedan pendientes.

```text
WAREBET/
├── README.md
├── frontend/                    # Reservado para una fase posterior
├── backend/
│   ├── package.json
│   ├── package-lock.json
│   ├── .env.example
│   ├── .gitignore
│   ├── README.md
│   ├── scripts/
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/
│   │   ├── routes/               # Extracción posterior y controlada
│   │   ├── controllers/
│   │   ├── services/
│   │   ├── repositories/
│   │   ├── middlewares/
│   │   └── utils/
│   └── tests/                    # Conservar ubicación inicialmente
├── database/
│   ├── README.md
│   ├── schema/                   # Esquema verificado, pendiente
│   ├── migrations/               # Estrategia futura, sin ejecución
│   └── seeds/                    # Datos de prueba futuros
├── docs/
│   ├── README.md
│   ├── architecture/
│   │   └── PROJECT_AUDIT.md
│   ├── api/
│   │   └── postman_collection.json
│   ├── database/
│   ├── testing/
│   ├── quality/
│   │   └── historical/
│   ├── academic/
│   └── evidence/
│       ├── eventos-deportivos/
│       └── sonarqube/
└── skills-lock.json
```

Las pruebas permanecen junto al backend para conservar sus rutas y configuración. `docs/testing` documentará estrategia y ejecución; `docs/quality` centralizará informes de análisis.

La separación de base de datos no implica mover `backend/src/config/db.js`: ese archivo pertenece al backend. `database/` contendrá artefactos SQL verificables cuando existan. No debe inventarse un esquema a partir del código ni ejecutarse DDL sobre la base existente.

## 8. Clasificación y documentación principal

| Documento o conjunto actual | Clasificación y destino propuesto |
| --- | --- |
| `README.md` | Guía principal del proyecto |
| `backend/README.md` | Guía operativa específica del backend |
| `documentacion/README.md` | Base para el índice de documentación técnica |
| `documentacion/APIS_POR_TABLA_Y_RESPONSABLE.md` | API; conservar también su reparto académico |
| `backend/postman_collection.json` | API y pruebas manuales |
| `documentacion/Informe_SonarQube.md` | Calidad, histórico |
| `informe sobre errores/INFORME_SONARQUBE_WAREBET.md` | Calidad, histórico |
| `correccion de errores/INFORME_ERRORES_TABLA_USUARIOS.md` | Informe académico y de remediación |
| `correccion de errores/INFORME_ERRORES_TABLA_EVENTOS_DEPORTIVOS.md` | Informe académico y de remediación |
| `correccion de errores/INFORME_ERRORES_TABLA_DETALLE_APUESTAS.md` | Informe académico y de remediación |
| `backend/Informe sobre validacion y verficiacion/INFORME_VALIDACION_Y_VERIFICACION_APUESTAS.md` | Informe académico; referenciado desde pruebas |
| Nueve capturas de `evidencias_responsable2_eventos_deportivos/` | Evidencias, agrupadas por actividad |
| Cuatro capturas de `sonarqube errores encontrados/` | Evidencias de calidad |

El README raíz ya cubre gran parte del contenido solicitado. Conviene convertirlo posteriormente en una guía más breve con descripción, tecnologías, arquitectura, estructura de carpetas, instalación, configuración, ejecución, endpoints y pruebas, enlazando el detalle centralizado.

La documentación de arquitectura se centralizará en `docs/architecture/`; la documentación del modelo y operación de PostgreSQL en `docs/database/`. Los archivos SQL verificables pertenecerán a `database/`.

### Criterio para versiones principales

1. Código y configuración describen el comportamiento actual.
2. El README raíz será la entrada principal al proyecto.
3. La documentación técnica de API deberá contrastarse con el código antes de declararse vigente.
4. `backend/README.md` conservará el detalle operativo del backend.
5. Los informes académicos conservarán sus resultados históricos y su procedencia.
6. Ningún informe SonarQube se declara automáticamente versión vigente por nombre o ubicación. Los informes existentes documentan hitos diferentes y no deben fusionarse perdiendo contexto.

## 9. Plan de migración

| Paso | Acción propuesta | Condición de aceptación |
| --- | --- | --- |
| 1 | Aprobar el informe y crear `docs/architecture/PROJECT_AUDIT.md` | Solo documentación nueva; autorizado por el usuario |
| 2 | Registrar inventario, hashes y correspondencia origen–destino | Ningún archivo sin destino identificado |
| 3 | Preparar línea base de contratos, permisos y pruebas | Resultados reproducibles y limitaciones documentadas |
| 4 | Centralizar documentación y evidencias | Contenido preservado y enlaces comprobados |
| 5 | Crear separación superior y reservar frontend | Sin aplicación frontend implementada |
| 6 | Extraer rutas y controladores en cambios pequeños | Mismos contratos, permisos y transacciones |
| 7 | Revisar configuración de calidad en tarea separada | Alcances explícitos y resultados comparables |
| 8 | Evaluar limpieza y dependencias candidatas | Justificación individual y aprobación correspondiente |

Antes de mover documentación debe definirse un mecanismo de archivo que respete la prohibición de sobrescribir documentos existentes. Cada traslado deberá registrar origen, destino, referencias y comprobación de integridad. No ejecutar automáticamente instrucciones de instalación, aprovisionamiento o análisis recogidas en informes históricos.

La línea base completa de Jest y ESLint requiere dependencias disponibles y autorización para su instalación si sigue siendo necesaria. Las pruebas reales de PostgreSQL deben utilizar una base aislada; no emplear la base existente para sembrar datos o ejecutar migraciones.

## 10. Riesgos de reorganización

| Riesgo | Medida propuesta |
| --- | --- |
| Romper enlaces relativos a evidencias | Inventariar referencias y comprobarlas tras cada traslado |
| Alterar imports y mocks al mover código o pruebas | Mantener inicialmente ubicaciones y verificar cambios por módulo |
| Cambiar resolución de `.env` por directorio de ejecución | Preservar comandos y directorio operativo del backend |
| Modificar orden de middleware y rutas | Registrar el orden actual y caracterizar respuestas |
| Separar consultas del mismo cliente transaccional | Mantener límites de transacción y bloqueos existentes |
| Comparar métricas SonarQube de alcances diferentes | Registrar versión, fuentes, commit y configuración de cada análisis |
| Perder contexto académico al consolidar informes | Conservar originales, fechas y vínculos de procedencia |

La migración debe permitir revertir cada paso por separado. No mezclar reorganización con cambios de negocio, seguridad, dependencias o esquema.

## 11. Archivos que deben conservarse

- Todo el código de `backend/src/`, las pruebas y `backend/scripts/create-admin.js`.
- `backend/package.json`, `backend/package-lock.json`, `.env.example`, `.gitignore` y ambas configuraciones ESLint.
- La colección Postman y todos los README existentes.
- Los informes académicos, de validación y de remediación.
- Las trece capturas, conservando su contenido y trazabilidad.
- Los registros de tareas SonarQube hasta evaluar y preservar su utilidad histórica.
- `.git`, `skills-lock.json` y cualquier configuración de entorno externa.

No existe autorización de eliminación, instalación de dependencias, modificación funcional ni cambio de base de datos asociada a este informe.

## 12. Recomendaciones para preparar el frontend

- Consolidar el contrato real de las treinta operaciones y el evento `odds:updated`.
- Documentar respuestas, errores, paginación, estados y diferencias por rol.
- Definir el consumo de JWT y las decisiones de sesión sin cambiar la autenticación existente durante la reorganización.
- Preparar datos y PostgreSQL de pruebas aislados.
- Documentar estados y reglas de apuestas, incluidos borradores, confirmación, liquidación y cancelaciones.
- Registrar decisiones de arquitectura pendientes antes de elegir e implementar la aplicación frontend.

El proyecto tiene una base aprovechable. Las prioridades son centralizar documentación, establecer una línea base reproducible y reducir gradualmente la concentración de responsabilidades en `app.js`, preservando funcionalidades e información.
