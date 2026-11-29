# QualityFlow

Plataforma para organizar proyectos de software, incidencias, casos de prueba y métricas de calidad. El repositorio usa un monorepo TypeScript con una API REST en Express, una interfaz React/Vite y PostgreSQL con Prisma.

## Estructura

- `apps/api`: API, reglas de negocio y persistencia.
- `apps/web`: aplicación web de una sola página.
- `docs`: arquitectura, pruebas y operación.
- `docker-compose.yml`: PostgreSQL local.

## Inicio rápido

Requiere Node.js 22 o posterior y Docker. Copia `.env.example` a `.env`, inicia PostgreSQL con `docker compose up -d`, e instala dependencias con `npm install`. Después ejecuta `npm run db:generate`, `npm run db:migrate`, `npm run db:seed` y `npm run dev`.

La API estará en `http://localhost:4000`, el frontend en `http://localhost:5173` y la verificación de salud en `/api/health`.

## Estado del proyecto

La arquitectura base está en preparación. Los módulos, pruebas, CI/CD y despliegue se documentarán conforme se implementen y verifiquen. No se presentan métricas ni despliegues sin resultados reales.
