# QualityFlow

QualityFlow es una plataforma web para que equipos de desarrollo y QA gestionen proyectos, incidencias, casos de prueba y métricas de calidad con historial de auditoría.

## Objetivos

- Mantener trazabilidad entre proyectos, incidencias, pruebas y ejecuciones.
- Aplicar control de acceso por roles y membresía de proyecto.
- Medir la calidad desde datos persistidos, sin cifras simuladas.
- Automatizar validaciones con GitLab CI/CD y preparar el despliegue en Render.

## Arquitectura

Monorepo TypeScript: React 19 + Vite 8 + Tailwind CSS 4 en frontend; Node.js 24 + Express 5 + Zod en API; PostgreSQL 17 + Prisma 6 como persistencia. El backend sirve el build del frontend desde el mismo origen en producción.

```text
apps/
  api/     Express REST, Prisma, migraciones, unitarias e integración
  web/     React, componentes SaaS, Playwright E2E
docs/      pruebas y despliegue
```

## Módulos

- Registro e inicio/cierre de sesión, perfiles, roles Administrador/QA/Desarrollador y contraseñas con bcrypt.
- Proyectos con estados, responsable, miembros, búsqueda y paginación.
- Incidencias con prioridad, severidad, asignación, comentarios, historial y transiciones validadas.
- Casos de prueba con pasos, precondiciones, resultado esperado y ejecución histórica; fallos enlazables a incidencias.
- Dashboard con contadores, tasa de éxito, tendencia de ejecuciones, severidad y actividad calculadas con PostgreSQL.
- Auditoría de actividad con actor, fecha, entidad y resumen.

## Requisitos

Node.js 24, npm 11 y Docker con Compose para la base local. PostgreSQL 17.

## Inicio local

```sh
Copy-Item .env.example .env
docker compose up -d postgres
npm ci
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Configura `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 14 caracteres) y `BOOTSTRAP_ADMIN_NAME` en `.env` antes de ejecutar `npm run db:seed`. Si esas variables faltan, el seed no crea cuentas con contraseñas predeterminadas. La API está en `http://localhost:4000`; Vite sirve el frontend en `http://localhost:5173` y reenvía `/api` al backend.

## Variables

Consulta [.env.example](.env.example). En producción usa secretos propios y nunca subas `.env` al repositorio.

## Comprobaciones

```sh
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:coverage
npm run test:integration --workspace @qualityflow/api
npm run test:e2e
npm run build
```

Las pruebas de integración y E2E requieren una base de prueba vacía, con migraciones aplicadas. Nunca apuntes esas suites a producción. La cobertura local configurada cubre completamente `domain.ts` (100 % de líneas y ramas en 10 pruebas); aún no equivale a cobertura de todas las rutas de backend. Ver [docs/testing.md](docs/testing.md).

## GitLab CI/CD y Render

La pipeline `.gitlab-ci.yml` valida formato, lint, tipos, compilación, pruebas unitarias, integración con PostgreSQL, E2E y cobertura. Render se prepara con `render.yaml` y `autoDeployTrigger: checksPass`; no hay un mecanismo duplicado de despliegue.

Este repositorio conserva `origin` en GitHub y tiene `gitlab` como segundo remoto: [QualityFlow en GitLab](https://gitlab.com/ae2023078688/qualityflow-automation-platform). Los cinco commits originales se publicaron sin reescribir el historial. Cada nuevo commit debe publicarse y verificarse en ambos remotos; consulta [docs/deployment.md](docs/deployment.md).

El primer push creó automáticamente la [pipeline #1](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139236760), inicialmente bloqueada por la verificación de cuenta. Tras completar ese requisito, la [pipeline #3](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139262434) ejecutó trabajos reales y permitió detectar y corregir las dependencias nativas Linux ausentes del lockfile. Consulta el resultado vigente en las [pipelines de main](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines?ref=main). El despliegue en Render permanece pendiente hasta comprobar las pruebas allí.

## Estado comprobado

- Build API y frontend: correcto en entorno local.
- Formato, lint y tipos: configurados.
- Unitarias y Supertest: 10 aprobadas localmente.
- Cobertura de reglas compartidas (`domain.ts`): 100 % líneas y ramas.
- Integración PostgreSQL 17: 1 prueba aprobada contra una base local aislada.
- Playwright E2E: ver [docs/testing.md](docs/testing.md) para el resultado y el ajuste del límite de tiempo del flujo completo.
- GitLab CI: activado con runners de GitLab tras completar la verificación de cuenta; resultados por commit en las pipelines de `main`.
- Render: configuración versionada; despliegue pendiente, sin recursos creados en esta etapa.

No se incluye artículo ni video, según el alcance acordado.
