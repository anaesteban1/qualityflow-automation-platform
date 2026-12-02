# QualityFlow

QualityFlow es una plataforma web para que equipos de desarrollo y QA gestionen proyectos, incidencias, casos de prueba y métricas de calidad con historial de auditoría.

## Objetivos

- Mantener trazabilidad entre proyectos, incidencias, pruebas y ejecuciones.
- Aplicar control de acceso por roles y membresía de proyecto.
- Medir la calidad desde datos persistidos, sin cifras simuladas.
- Automatizar validaciones con GitLab CI/CD y publicar la aplicación en Render.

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

Configura `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 14 caracteres) y `BOOTSTRAP_ADMIN_NAME` en `.env` antes de ejecutar `npm run db:seed`. Si esas variables faltan, el seed no crea cuentas con contraseñas predeterminadas. Si el correo ya existe, conserva íntegros contraseña, perfil, rol y estado; no duplica la auditoría. La API está en `http://localhost:4000`; Vite sirve el frontend en `http://localhost:5173` y reenvía `/api` al backend.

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

Las pruebas de integración y E2E requieren una base de prueba vacía, con migraciones aplicadas. Nunca apuntes esas suites a producción. La cobertura configurada incluye `domain.ts` (100 % de líneas y ramas comprobado en GitLab); aún no equivale a cobertura de todas las rutas de backend. Ver [docs/testing.md](docs/testing.md).

## GitLab CI/CD y Render

La pipeline `.gitlab-ci.yml` valida formato, lint, tipos, compilación, pruebas unitarias, integración con PostgreSQL, E2E y cobertura. Render se prepara con `render.yaml` y `autoDeployTrigger: checksPass`; no hay un mecanismo duplicado de despliegue.

Este repositorio conserva `origin` en GitHub y tiene `gitlab` como segundo remoto: [QualityFlow en GitLab](https://gitlab.com/ae2023078688/qualityflow-automation-platform). Los cinco commits originales se publicaron sin reescribir el historial. Cada nuevo commit debe publicarse y verificarse en ambos remotos; consulta [docs/deployment.md](docs/deployment.md).

La [pipeline #4](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139303441), del commit `94b94cf`, aprobó las 12 pruebas originales: 10 unitarias/API, 1 de integración y 1 E2E, sin fallos ni omisiones, con reportes y artefactos publicados. El commit `be0e835` adapta Render al entorno gratuito y añade siete pruebas del bootstrap; su [pipeline #5](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140170131) aprobó 19 pruebas (15 unitarias/API, 3 de integración y 1 E2E), con 0 fallos y 0 omisiones. Consulta siempre el resultado vigente en las [pipelines de main](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines?ref=main).

La aplicación está publicada en [https://qualityflow.onrender.com](https://qualityflow.onrender.com). El 2 de diciembre de 2026 se verificaron en el Dashboard de Render el repositorio GitLab, la rama `main`, la opción seleccionada **After CI Checks Pass**, el servicio Node Free y PostgreSQL 17 Free en Oregon. El [despliegue inicial Live](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0/deploys/dep-dc7l3jp7lnhs73bid7i0) corresponde a `3d66bfbc0d4599b6680aa5c2f6ffd0a107e8e053`, cuya [pipeline #6](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140189640) aprobó 19 pruebas, sin fallos ni omisiones.

`render.yaml` conserva ambos recursos con `plan: free` y `autoDeployTrigger: checksPass`. El comando `npm run start:production` aplica migraciones incrementales, ejecuta el bootstrap sin sobrescribir cuentas y arranca Express en `0.0.0.0:$PORT`. No usa `preDeployCommand`, que requiere un servicio de pago. La verificación final sigue un cambio documental real desde la pipeline hasta el auto-deploy del mismo hash; sus evidencias se registran en [docs/deployment.md](docs/deployment.md).

La prueba automática se completó con `b7a020e0625e168b9e8728d5875bdc27d6a067ac`: [pipeline #7 aprobada](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3141456913), 19 pruebas sin fallos ni omisiones, seguida de [Auto-Deploy Live del mismo commit](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0/deploys/dep-dc7rp1brjlhs73br9ngg). CI terminó a las 01:36:39 y Render inició a las 01:36:53, hora de Lima del 2 de diciembre de 2026. Tras el despliegue se conservaron los registros existentes y sus dos ejecuciones fallidas; frontend y health respondieron HTTP 200. No se modificaron datos de producción ni se crearon servicios adicionales.

El entorno gratuito es una demostración académica temporal: PostgreSQL expira a los 30 días, tiene 1 GB y no incluye copias administradas; el web service se suspende tras 15 minutos de inactividad. No añadir recursos de pago ni autorizar cargos. Revisa las instrucciones y fuentes actuales en [docs/deployment.md](docs/deployment.md).

## Estado comprobado

- Build API y frontend: correcto en entorno local.
- Formato, lint y tipos: aprobados localmente.
- Unitarias y Supertest: 15 aprobadas localmente, incluidas 5 de configuración del bootstrap.
- Cobertura de reglas compartidas (`domain.ts`): 100 % líneas y ramas.
- Integración PostgreSQL 17: 3 pruebas aprobadas contra una base local aislada, incluidas 2 de conservación de cuentas.
- Playwright E2E: ver [docs/testing.md](docs/testing.md) para el resultado y el ajuste del límite de tiempo del flujo completo.
- GitLab CI: activado con runners de GitLab tras completar la verificación de cuenta; resultados por commit en las pipelines de `main`.
- Arranque de producción en Docker: frontend, health, autenticación, cookies seguras, roles y flujo de calidad comprobados; datos y perfil conservados tras reinicio. Una migración fallida impide iniciar el servidor.
- Producción pública: frontend y `/api/health` responden HTTP 200; PostgreSQL conectado. Una consulta autenticada de solo lectura comprobó 1 proyecto, 1 incidencia, 1 caso y 2 ejecuciones fallidas reflejadas en el dashboard.
- Render: servicio y base gratuitos existentes, vinculados al Blueprint de QualityFlow; repositorio GitLab, `main` y **After CI Checks Pass** comprobados en la configuración efectiva. PostgreSQL vence el 31 de diciembre de 2026; conservar una copia antes de esa fecha.

No se incluye artículo ni video, según el alcance acordado.
