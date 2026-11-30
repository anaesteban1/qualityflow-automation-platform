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
npm run test:integration
npm run test:e2e
```

Las pruebas de integración y E2E requieren un PostgreSQL aislado. Aplicar primero las migraciones con `npm --workspace @qualityflow/api run db:deploy`. Nunca apuntar `DATABASE_URL` de pruebas a producción. La pipeline de GitLab proporciona una base PostgreSQL efímera distinta para cada trabajo.

La cobertura configurada exige 85 % de líneas y 80 % de ramas en `src/domain.ts`, las reglas compartidas de negocio. El reporte actual de esa unidad acotada se muestra en terminal y HTML. No representa cobertura de todas las rutas: los porcentajes generales se deben medir después de ejecutar integración con PostgreSQL. La cobertura observada localmente para `domain.ts` es 100 % en líneas y ramas. En la verificación local se aprobaron 10 pruebas unitarias/API sin base, 1 prueba de integración contra PostgreSQL aislado y 1 flujo E2E en Chromium; 12 aprobadas y 0 fallidas entre esas tres ejecuciones.

## JUnit y artefactos

GitLab publica JUnit para unitarias, integración y Playwright, el informe HTML de Playwright y HTML/LCOV de cobertura. Un trabajo fallido bloquea las etapas posteriores.
