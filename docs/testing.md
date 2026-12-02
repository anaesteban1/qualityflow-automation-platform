# Pruebas de QualityFlow

## Capas

- Unitarias: transiciones de incidencias, paginación, acceso a proyectos y creación de auditoría.
- API sin base: readiness, errores de validación y rutas inexistentes con Supertest.
- Integración PostgreSQL: registro y sesión, creación persistente de proyecto, incidencia y caso, validación de transiciones, ejecución fallida enlazada y métricas del dashboard.
- E2E Playwright: registro, inicio de sesión, creación de proyecto, incidencia, caso de prueba, ejecución y lectura de métricas.

## Comandos

```sh
npm test
npm run test:coverage
npm run test:integration --workspace @qualityflow/api
npm run test:e2e
```

Las pruebas de integración y E2E requieren un PostgreSQL aislado. Aplicar primero las migraciones con `npm --workspace @qualityflow/api run db:deploy`. Nunca apuntar `DATABASE_URL` de pruebas a producción. La pipeline de GitLab proporciona una base PostgreSQL efímera distinta para cada trabajo.

La cobertura configurada exige 85 % de líneas y 80 % de ramas en `src/domain.ts`, las reglas compartidas de negocio. El reporte actual de esa unidad acotada se muestra en terminal y HTML. No representa cobertura de todas las rutas: los porcentajes generales se deben medir después de ejecutar integración con PostgreSQL. La cobertura observada localmente para `domain.ts` es 100 % en líneas y ramas. En la verificación local se aprobaron 10 pruebas unitarias/API sin base, 1 prueba de integración contra PostgreSQL aislado y 1 flujo E2E en Chromium; 12 aprobadas y 0 fallidas entre esas tres ejecuciones.

## JUnit y artefactos

GitLab publica JUnit para unitarias, integración y Playwright, el informe HTML de Playwright y HTML/LCOV de cobertura. Un trabajo fallido bloquea las etapas posteriores.

## Regresión del arranque de producción

El commit `be0e835` conserva las 12 pruebas originales y añade cinco unitarias y dos de integración del bootstrap. Pasaron localmente 15 unitarias y 3 de integración en PostgreSQL 17 aislado. Las nuevas comprobaciones son:

- `leaves the database untouched when bootstrap is not configured`: omisión sin escrituras.
- `rejects incomplete or weak configuration without database writes`: cuatro configuraciones inválidas, sin iniciar transacciones.
- `creates one administrator and preserves changed credentials, profile, role and status on restart`: contraseña cifrada, normalización del correo y conservación de cambios; una cuenta y una auditoría.
- `does not promote or overwrite an existing developer with the bootstrap email`: preservación íntegra de una cuenta existente, sin elevar privilegios ni reactivarla.

Además, el Dockerfile compiló la aplicación y su `CMD` arrancó en producción con PostgreSQL aislado. Se comprobaron frontend/assets, health, login correcto/incorrecto, cookie segura, acceso de administrador, rechazo de acceso administrativo a desarrollador y creación de proyecto, incidencia, caso y ejecución con métricas reales. Después de reiniciar el servicio y, por separado, PostgreSQL, se conservaron los datos, el perfil editado y el inicio de sesión. Una migración fallida detuvo el seed y el servidor. Estas verificaciones locales no acreditan todavía un despliegue público de Render.

La [pipeline #4](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139303441) aprobó las 12 pruebas originales, sin fallos ni omisiones. La [pipeline #5](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140170131) del nuevo arranque terminó en `success`: 15 unitarias, 3 de integración y 1 E2E, 19 aprobadas, 0 fallidas y 0 omitidas. La cobertura de `domain.ts` fue 100 % en líneas, sentencias, ramas y funciones; las 15 unitarias se repitieron durante la medición y no se cuentan como casos adicionales. Se publicaron los reportes JUnit y los artefactos de Playwright/cobertura.

## Comprobación de producción del 2 de diciembre de 2026

La aplicación pública [QualityFlow](https://qualityflow.onrender.com) y [/api/health](https://qualityflow.onrender.com/api/health) respondieron HTTP 200; el health indicó PostgreSQL conectado. Se comprobó el acceso con la cuenta existente y se consultaron los módulos y el dashboard sin modificar registros. Referencia anterior al nuevo deploy: 1 proyecto `MATRICULA`, 1 incidencia abierta `QF-MX5QDYD6-1XN9`, 1 caso `TC-MX5QETQR-4QKD` y 2 ejecuciones fallidas existentes. El historial del caso y el dashboard muestran los mismos resultados.

El propietario ya había comprobado manualmente la creación de esos registros. Esta revisión conserva los datos y prueba el despliegue automático mediante un cambio documental real, CI aislado y consultas de lectura antes y después. Las ejecuciones fallidas guardadas en el negocio no se cuentan como pruebas fallidas de CI. Consultar [deployment.md](deployment.md) para los enlaces, hashes y resultados de la comparación.

La [pipeline #7](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3141456913), de `b7a020e0625e168b9e8728d5875bdc27d6a067ac`, aprobó las cinco etapas y 19 pruebas (15 unitarias/API, 3 de integración y 1 E2E), con 0 fallos y 0 omisiones. Cobertura: 100 % de `apps/api/src/domain.ts`, con JUnit y artefactos HTML/LCOV y Playwright disponibles. Render inició su **Auto-Deploy** después del éxito de CI y alcanzó Live. Una recarga y consulta posterior conservó códigos, estados, cantidades, notas y horarios de las dos ejecuciones existentes; el health confirmó la conexión PostgreSQL. No se ejecutaron pruebas que escriban en producción.

## Verificación local y Linux del 1 de diciembre de 2026

Formato, lint, tipos y compilación de API/frontend pasaron localmente. Las 10 pruebas unitarias/API y la prueba de integración pasaron; integración utilizó PostgreSQL 17 en Docker, con migraciones aplicadas sobre una base aislada. La cobertura local de `src/domain.ts` fue 100 % de sentencias, líneas, ramas y funciones (43 líneas, 9 ramas y 4 funciones). Los archivos generados incluyen `apps/api/reports/unit.xml`, `apps/api/reports/integration.xml`, `apps/api/coverage/index.html` y `apps/api/coverage/lcov.info`.

El primer intento E2E alcanzó el límite global de 30 segundos; la traza registró 17 segundos en la navegación inicial y el reintento pasó. El flujo recorre autenticación, proyectos, incidencias, casos y dashboard. Su límite global se ajustó a 60 segundos, conservando todas las aserciones y sin añadir esperas fijas.

Después del ajuste, el flujo Chromium pasó en 11,3 segundos con `npm run test:e2e --workspace @qualityflow/web -- --retries=0`: 1 aprobada, 0 fallidas y 0 reintentos. El total final de las tres suites locales es 12 aprobadas y 0 fallidas. Playwright generó `apps/web/reports/e2e.xml` y `apps/web/playwright-report/index.html`.

Las pipelines #1 y #2 se crearon automáticamente, pero GitLab impidió iniciar sus trabajos por la verificación de cuenta. Sus resúmenes contienen 0 pruebas ejecutadas y no tienen artefactos. Tras completar la verificación, la [pipeline #3](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139262434) ejecutó formato, lint y tipos correctamente, y falló en la compilación por las variantes nativas Linux ausentes del lockfile.

La corrección añade 85 entradas de plataforma de Rolldown, Rollup, Tailwind Oxide, Lightning CSS y esbuild, conservando todas las versiones y entradas existentes. Una instalación limpia en `node:24-alpine`, la imagen usada por `verify`, pasó generación de Prisma, formato, lint, tipos, compilación, las 10 pruebas unitarias y cobertura (100 % en `domain.ts`). Consultar los resultados remotos por commit en las [pipelines de main](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines?ref=main); los resultados locales no sustituyen una pipeline aprobada. Ver [deployment.md](deployment.md) para publicar en ambos remotos y reintentar sin commits vacíos.
