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

## Verificación del 1 de diciembre de 2026

Formato, lint, tipos y compilación de API/frontend pasaron localmente. Las 10 pruebas unitarias/API y la prueba de integración pasaron; integración utilizó PostgreSQL 17 en Docker, con migraciones aplicadas sobre una base aislada. La cobertura local de `src/domain.ts` fue 100 % de sentencias, líneas, ramas y funciones (43 líneas, 9 ramas y 4 funciones). Los archivos generados incluyen `apps/api/reports/unit.xml`, `apps/api/reports/integration.xml`, `apps/api/coverage/index.html` y `apps/api/coverage/lcov.info`.

El primer intento E2E alcanzó el límite global de 30 segundos; la traza registró 17 segundos en la navegación inicial y el reintento pasó. El flujo recorre autenticación, proyectos, incidencias, casos y dashboard. Su límite global se ajustó a 60 segundos, conservando todas las aserciones y sin añadir esperas fijas.

Después del ajuste, el flujo Chromium pasó en 11,3 segundos con `npm run test:e2e --workspace @qualityflow/web -- --retries=0`: 1 aprobada, 0 fallidas y 0 reintentos. El total final de las tres suites locales es 12 aprobadas y 0 fallidas. Playwright generó `apps/web/reports/e2e.xml` y `apps/web/playwright-report/index.html`.

La [pipeline #1 de GitLab](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139236760) se creó automáticamente, pero GitLab impidió iniciar trabajos porque la cuenta no está verificada. Su resumen de pruebas contiene 0 ejecutadas; no hay cobertura ni artefactos remotos. Los resultados locales anteriores no equivalen a una pipeline aprobada. Consultar [deployment.md](deployment.md) para resolver el bloqueo y reintentar sin commits vacíos.
