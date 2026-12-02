# CI/CD y despliegue

## GitLab CI/CD

La pipeline usa las etapas `verify`, `unit`, `integration`, `e2e` y `coverage`. Los trabajos de integración y E2E usan instancias PostgreSQL efímeras independientes. La configuración de despliegue usa exclusivamente la integración de Render con GitLab y `autoDeployTrigger: checksPass`; no hay deploy hooks ni otro job que publique en paralelo.

Los remotos del checkout son:

- `origin`: `https://github.com/anaesteban1/qualityflow-automation-platform.git`
- `gitlab`: `https://gitlab.com/ae2023078688/qualityflow-automation-platform.git`

El 1 de diciembre de 2026 se publicaron los cinco commits originales hasta `8a4d8dd2253e11507f7d425e22edff8452cc97a1` en GitLab, conservando el mismo historial que GitHub. `.gitlab-ci.yml` está presente en ambos repositorios.

El push creó automáticamente la [pipeline #1](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139236760), con origen `push`. GitLab la marcó `failed` antes de iniciar trabajos: su campo GraphQL `failureReason` devuelve `The pipeline failed due to the user not being verified.` No hay errores YAML reportados, trabajos, registros de runner ni artefactos en esa pipeline.

La persona titular completó la verificación de cuenta durante esta etapa. Como la credencial del administrador de Git permite publicar código pero no crear pipelines por API (requiere el scope `api`), se publicó el mismo commit `1615ad0` en la rama `codex/gitlab-ci-validation`, sin crear commits vacíos. Ese push creó la [pipeline #3](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139262434), ejecutada por un runner de GitLab.

La primera ejecución real pasó formato, lint y tipos, y falló al compilar por la ausencia de `@rolldown/binding-linux-x64-musl` en el lockfile. Se completaron las entradas de variantes nativas de plataforma manteniendo las versiones y entradas existentes. Los resultados posteriores deben consultarse en las [pipelines de main](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines?ref=main), comprobando `verify`, `unit`, `integration`, `e2e` y `coverage`, incluidos sus reportes y artefactos. Para reintentar sin cambios de código, usar **Build > Pipelines > New pipeline**, sin commits vacíos.

## Publicación en ambos repositorios

Cada nuevo commit debe publicarse en ambos remotos, sin `force push`, conservando `origin` en GitHub:

```sh
git push origin main
git push gitlab main
git ls-remote origin refs/heads/main
git ls-remote gitlab refs/heads/main
git rev-parse main
```

Los tres hashes deben coincidir. Si un push falla, resolverlo y verificar ambos remotos antes de considerar sincronizado el cambio. Usar el administrador de credenciales de Git o un token introducido de forma segura; nunca incluir credenciales en archivos, URLs ni registros.

## Render

### Configuración gratuita

La [pipeline #4](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139303441) de `94b94cfbcef3c07deb7032d2e0a7bca215e5850b` aprobó 12 pruebas, sin fallos ni omisiones. Cobertura: 100 % de líneas, sentencias, ramas y funciones de `apps/api/src/domain.ts`; JUnit, Playwright HTML y cobertura HTML/LCOV disponibles.

El commit `be0e835c4073f57f1565b848f0d45e6e65e9c963` (`deploy: prepara Render gratuito con arranque y seed idempotentes`) prepara la configuración gratuita y corrige el bootstrap; se publicó en ambos remotos con hashes coincidentes. Su [pipeline #5](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140170131) terminó en `success` en 316 segundos: 15 unitarias/API, 3 de integración y 1 E2E; 19 aprobadas, 0 fallidas y 0 omitidas. Se publicaron JUnit, Playwright HTML y cobertura HTML/LCOV. La cobertura de `domain.ts` permanece en 100 %. La revisión documental `3d66bfb` registró esa preparación antes de que el propietario completara el despliegue inicial.

| Parámetro | Valor verificado en Render el 2 de diciembre de 2026 |
| --- | --- |
| Servicio web | `qualityflow`, Node.js 24, `plan: free` |
| PostgreSQL | `qualityflow-db`, versión 17, `plan: free` |
| Región de ambos recursos | `oregon` |
| Repositorio | GitLab `ae2023078688/qualityflow-automation-platform` |
| Rama | `main` |
| Auto-deploy | `checksPass` / **After CI Checks Pass** |
| Build | `npm ci --include=dev --no-audit --no-fund && npm run db:generate && npm run build` |
| Inicio | `npm run start:production` |
| Health check | `/api/health` |

El Blueprint pasó la validación contra el [esquema oficial](https://render.com/schema/render.yaml.json). El build incluye herramientas de desarrollo porque TypeScript compila la aplicación y Prisma/tsx se usan durante el arranque. No se configuran discos, jobs ni instancias de pago.

### Migraciones y bootstrap antes del inicio

Los servicios web gratuitos no admiten `preDeployCommand`. El script de producción ejecuta, en orden y unido por `&&`, `prisma migrate deploy`, el seed y el servidor. Ante un error de migración o bootstrap, el servidor no arranca. No utiliza `migrate reset`, `db push` ni reconstruye la base de datos.

`migrate deploy` aplica solamente migraciones pendientes. El bootstrap inserta el administrador y su auditoría dentro de una transacción; si el correo ya existe no modifica ningún campo ni añade otra auditoría. Conserva incluso una cuenta desactivada o un correo perteneciente a un desarrollador. Las variables parciales o la contraseña menor de 14 caracteres provocan un error. Con las tres variables ausentes, omite el bootstrap.

El mismo script es el `CMD` del Dockerfile. En una base local aislada se comprobó el arranque y un reinicio del servicio: migraciones sin cambios pendientes, una sola auditoría de bootstrap y conservación de proyecto, incidencia, caso, ejecución, perfil y autenticación. También se reinició PostgreSQL por separado y se verificaron de nuevo los mismos datos y acceso. Una conexión de migración inválida detuvo el arranque antes del seed y del servidor. Estas pruebas no se ejecutaron sobre una base de Render.

### Variables y sesiones

| Variable | Configuración |
| --- | --- |
| `DATABASE_URL` | Inyectada por Render desde `qualityflow-db`, usando la conexión interna |
| `JWT_SECRET` | Generada por Render; mantener estable entre reinicios para conservar sesiones |
| `NODE_ENV` | `production` |
| `NODE_VERSION` | `24` |
| `PORT` | Inyectada por Render; Express escucha en `0.0.0.0` (normalmente puerto `10000`) |
| `RENDER_EXTERNAL_URL` | Inyectada por Render; origen permitido para la URL pública |
| `WEB_ORIGIN` | Opcional: definir solo para un origen adicional o dominio propio |
| `BOOTSTRAP_ADMIN_EMAIL` | Introducir de forma privada al crear el Blueprint |
| `BOOTSTRAP_ADMIN_PASSWORD` | Contraseña propia de al menos 14 caracteres; introducir solo en Render |
| `BOOTSTRAP_ADMIN_NAME` | Introducir junto con las otras dos variables de bootstrap |

No guardar credenciales en Git, capturas o logs. El seed solo registra el resultado, sin correo ni contraseña. Tras el primer bootstrap pueden retirarse las tres variables; volver a definirlas no restablece una cuenta existente. Las cookies de sesión en producción usan `HttpOnly`, `Secure`, `SameSite=Lax` y duración de ocho horas. Render termina TLS y Express confía en su proxy; cada petición autenticada vuelve a comprobar rol y estado de la cuenta en PostgreSQL.

### Conexión con Render y CI

1. Iniciar sesión en el [Dashboard de Render](https://dashboard.render.com/) con la cuenta propietaria y seleccionar el workspace **QualityFlow**. Los recursos existentes se consultan; no se vuelve a crear el Blueprint para verificar un despliegue.
2. Conectar GitLab mediante el proveedor autenticado y autorizar el acceso al repositorio indicado. Una URL pública pegada por sí sola no habilita auto-deploys.
3. Crear un Blueprint desde ese repositorio, rama `main`, archivo `render.yaml`. Esperar primero una pipeline aprobada para el commit que se va a desplegar.
4. Introducir las variables privadas de bootstrap. Comprobar que **ambos** recursos muestran **Free**. Si el workspace ya utiliza su única base gratuita, detener la creación; no aceptar un plan de pago como reemplazo.
5. Revisar que **Auto-Deploy** muestre **After CI Checks Pass** y que el origen sea GitLab. No crear un deploy hook ni añadir un segundo mecanismo en `.gitlab-ci.yml`.
6. Confirmar únicamente la creación gratuita. No añadir un método de pago, ampliar recursos ni autorizar cargos.

Render documenta que espera los jobs de GitLab y no inicia un auto-deploy cuando detecta una comprobación fallida o no detecta comprobaciones. El 2 de diciembre se abrió el selector de Auto-Deploy del servicio existente y se comprobó **After CI Checks Pass** como opción seleccionada; se canceló la edición sin cambiar la configuración. La prueba de extremo a extremo del nuevo commit debe conservar las fechas de finalización de CI e inicio del deploy. Consultar [Deploying on Render](https://render.com/docs/deploys), [Blueprint YAML Reference](https://render.com/docs/blueprint-spec) y [conexión del proveedor Git](https://render.com/docs/git-provider).

### Límites y conservación de datos

- El web service gratuito se suspende tras 15 minutos sin tráfico y tarda aproximadamente un minuto en reactivarse. Su disco es efímero; los datos se guardan en PostgreSQL.
- PostgreSQL gratuito admite una base por workspace, con 1 GB. Expira a los 30 días y no incluye backups administrados. Tras caducar, existe una gracia de 14 días antes de eliminar sus datos.
- La persistencia comprobada tras reinicios no elimina la caducidad del plan. Antes del vencimiento debe exportarse una copia con `pg_dump` y conservarse fuera de Render; para una demostración más larga puede restaurarse en PostgreSQL local o evaluarse otro proveedor gratuito, sin contratar servicios de pago automáticamente.
- Los servicios gratuitos comparten cuotas de horas, tráfico y builds. Si existe facturación habilitada, el propietario debe comprobar límites de gasto antes de crear recursos; no se autoriza ningún cargo en este procedimiento.

Fuente: [limitaciones actuales de Render Free](https://render.com/docs/free), consultadas el 1 de diciembre de 2026.

### Producción verificada el 2 de diciembre de 2026

| Evidencia | Enlace o resultado observado |
| --- | --- |
| Aplicación pública | [qualityflow.onrender.com](https://qualityflow.onrender.com), frontend HTTP 200 |
| Readiness | [/api/health](https://qualityflow.onrender.com/api/health), HTTP 200, `status: ok`, `database: connected` |
| Workspace | [QualityFlow](https://dashboard.render.com/w/tea-dc7kjmajnfac73fovr70/settings), con los dos recursos existentes |
| Servicio | [qualityflow](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0), Node Free, Oregon |
| Base | [qualityflow-db](https://dashboard.render.com/d/dpg-dc7l30h7lnhs73bib5g0-a), PostgreSQL 17 Free, `Available`, vencimiento mostrado: 31 de diciembre de 2026 |
| Blueprint | [QualityFlow](https://dashboard.render.com/blueprint/exs-dc7kjsnlot8c73b409e0) |
| Configuración efectiva | [Settings](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0/settings): proveedor GitLab, repositorio correcto, rama `main`, **After CI Checks Pass**, health `/api/health` |
| Versión inicial | `3d66bfbc0d4599b6680aa5c2f6ffd0a107e8e053` |
| Pipeline de esa versión | [#6, success](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140189640), 19 aprobadas, 0 fallidas, 0 omitidas |
| Deploy inicial | [dep-dc7l3jp7lnhs73bid7i0, Live](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0/deploys/dep-dc7l3jp7lnhs73bid7i0), disparador **Blueprint** |

El propietario informó haber verificado manualmente la creación de proyectos, incidencias y casos de prueba, así como el registro de ejecuciones fallidas y su visualización en el dashboard. En esta revisión se accedió con la cuenta existente y se consultaron los registros y su historial, sin crear ni editar datos:

| Referencia anterior al nuevo deploy | Estado y cantidad |
| --- | --- |
| Proyecto `MATRICULA` | 1 proyecto activo, con 1 incidencia y 1 caso |
| Incidencia `QF-MX5QDYD6-1XN9` | Abierta, prioridad y severidad altas, sin asignar |
| Caso `TC-MX5QETQR-4QKD` | 1 caso documentado, 2 ejecuciones en su historial |
| Ejecuciones de ese caso | Ambas fallidas, fechadas 2 de diciembre de 2026 a las 01:18:27 y 01:18:31, hora de Lima |
| Dashboard | 1 proyecto, 1 incidencia abierta, 1 caso, 0 ejecuciones aprobadas, 2 fallidas y tasa 0 % |

Las dos ejecuciones fallidas son resultados académicos guardados por el propietario y no fallos de la pipeline. No se expusieron contraseñas, tokens ni cadenas de conexión en este registro.

### Prueba final del despliegue automático

El cambio documental real `b7a020e0625e168b9e8728d5875bdc27d6a067ac` corrigió el estado antiguo de despliegue pendiente y registró las verificaciones de producción. Se publicó y verificó en GitHub y GitLab sin modificar código ni migraciones. El mismo hash completó el recorrido automático:

| Paso | Evidencia del 2 de diciembre de 2026 |
| --- | --- |
| GitLab CI | [Pipeline #7, success](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3141456913), SHA completo `b7a020e0625e168b9e8728d5875bdc27d6a067ac` |
| Etapas | `verify`, `unit`, `integration`, `e2e` y `coverage`: todas `success`; formato, lint, tipos y compilación incluidos en `verify` |
| Pruebas | 15 unitarias/API, 3 de integración PostgreSQL y 1 E2E: 19 aprobadas, 0 fallidas, 0 omitidas |
| Cobertura | 100 % de líneas, sentencias, ramas y funciones de `apps/api/src/domain.ts`; no equivale a toda la aplicación |
| Reportes | JUnit en los trabajos de pruebas, [Playwright HTML](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/jobs/18556695344/artifacts/browse) y [HTML/LCOV de cobertura](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/jobs/18556695345/artifacts/browse) disponibles |
| CI finalizado | 01:36:39.953, Lima (`2026-12-02T06:36:39.953Z`) |
| Render iniciado | 01:36:53, Lima; posterior al CI aprobado, disparador **Auto-Deploy** |
| Checkout | El log de las 01:36:57 identifica GitLab, rama `main` y el SHA completo anterior |
| Deploy | [dep-dc7rp1brjlhs73br9ngg, Live](https://dashboard.render.com/web/srv-dc7l3jh7lnhs73bid4t0/deploys/dep-dc7rp1brjlhs73br9ngg); log `Your service is live` a las 01:38:21, Lima |
| Arranque | `No pending migrations to apply`; `La cuenta de bootstrap ya existe; se conserva sin cambios` |
| Disponibilidad | Frontend y health HTTP 200 durante el build; health HTTP 200 y PostgreSQL conectado después de Live, a las 01:41:23, Lima |
| Persistencia posterior | Tras recargar la aplicación se conservaron `MATRICULA`, `QF-MX5QDYD6-1XN9` abierta y `TC-MX5QETQR-4QKD`, con las dos ejecuciones, notas y horarios originales (01:18:27 y 01:18:31). Dashboard: 1 proyecto, 1 incidencia, 1 caso, 0 aprobadas, 2 fallidas, 0 % |

No se utilizó **Manual Deploy**, no se introdujeron errores deliberados, no se ejecutaron suites sobre producción ni se crearon servicios adicionales. Las consultas no crearon, editaron ni borraron datos. El bootstrap no añadió otra auditoría. Esta comparación acredita la conservación de los registros visibles revisados; no constituye una comparación binaria de toda la base ni un backup.

Este registro posterior es una segunda mejora documental: deja enlaces, tiempos y resultados ya observados. Su publicación también debe superar CI y llegar a Live automáticamente; el hash y las URLs de esa última ejecución se entregan en el informe de cierre, sin añadir commits vacíos para autorreferenciar la documentación.
