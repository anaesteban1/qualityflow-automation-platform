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

El commit `be0e835c4073f57f1565b848f0d45e6e65e9c963` (`deploy: prepara Render gratuito con arranque y seed idempotentes`) prepara la configuración gratuita y corrige el bootstrap; se publicó en ambos remotos con hashes coincidentes. Su [pipeline #5](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3140170131) terminó en `success` en 316 segundos: 15 unitarias/API, 3 de integración y 1 E2E; 19 aprobadas, 0 fallidas y 0 omitidas. Se publicaron JUnit, Playwright HTML y cobertura HTML/LCOV. La cobertura de `domain.ts` permanece en 100 %. La revisión documental posterior registra configuración, evidencias y pasos de acceso pendientes; su hash y pipeline figuran en el historial de `main`.

| Parámetro | Valor del Blueprint |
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

1. Iniciar sesión en el [Dashboard de Render](https://dashboard.render.com/) con la cuenta propietaria. En esta sesión, el navegador llegó a Google y solicitó la contraseña; ese acceso requiere intervención del propietario.
2. Conectar GitLab mediante el proveedor autenticado y autorizar el acceso al repositorio indicado. Una URL pública pegada por sí sola no habilita auto-deploys.
3. Crear un Blueprint desde ese repositorio, rama `main`, archivo `render.yaml`. Esperar primero una pipeline aprobada para el commit que se va a desplegar.
4. Introducir las variables privadas de bootstrap. Comprobar que **ambos** recursos muestran **Free**. Si el workspace ya utiliza su única base gratuita, detener la creación; no aceptar un plan de pago como reemplazo.
5. Revisar que **Auto-Deploy** muestre **After CI Checks Pass** y que el origen sea GitLab. No crear un deploy hook ni añadir un segundo mecanismo en `.gitlab-ci.yml`.
6. Confirmar únicamente la creación gratuita. No añadir un método de pago, ampliar recursos ni autorizar cargos.

Render documenta que espera los jobs de GitLab y no inicia un auto-deploy cuando detecta una comprobación fallida o no detecta comprobaciones. Esa política está declarada en el archivo; todavía falta verificarla en un servicio real. Consultar [Deploying on Render](https://render.com/docs/deploys), [Blueprint YAML Reference](https://render.com/docs/blueprint-spec) y [conexión del proveedor Git](https://render.com/docs/git-provider).

### Límites y conservación de datos

- El web service gratuito se suspende tras 15 minutos sin tráfico y tarda aproximadamente un minuto en reactivarse. Su disco es efímero; los datos se guardan en PostgreSQL.
- PostgreSQL gratuito admite una base por workspace, con 1 GB. Expira a los 30 días y no incluye backups administrados. Tras caducar, existe una gracia de 14 días antes de eliminar sus datos.
- La persistencia comprobada tras reinicios no elimina la caducidad del plan. Antes del vencimiento debe exportarse una copia con `pg_dump` y conservarse fuera de Render; para una demostración más larga puede restaurarse en PostgreSQL local o evaluarse otro proveedor gratuito, sin contratar servicios de pago automáticamente.
- Los servicios gratuitos comparten cuotas de horas, tráfico y builds. Si existe facturación habilitada, el propietario debe comprobar límites de gasto antes de crear recursos; no se autoriza ningún cargo en este procedimiento.

Fuente: [limitaciones actuales de Render Free](https://render.com/docs/free), consultadas el 1 de diciembre de 2026.

### Evidencias y comprobaciones públicas pendientes

Todavía no se han creado recursos en Render ni se dispone de una URL pública verificada. El bloqueo observado es el inicio de sesión del propietario. Tampoco se afirma que haya ocurrido un despliegue automático.

Tras obtener acceso: registrar URL y hash desplegado, comprobar frontend, `/api/health`, autenticación, roles, proyecto, incidencia, caso/ejecución y dashboard. Reiniciar el servicio y comprobar los mismos registros y acceso. No ejecutar las suites destructivas de integración/E2E contra la base pública.

Para demostrar el despliegue automático, publicar un cambio real en ambos remotos y conservar como evidencia el mismo hash en el commit, pipeline aprobada y deploy de Render posterior. Verificar además el ajuste **After CI Checks Pass** en el servicio; no introducir un commit artificial que rompa las pruebas para ensayar un fallo.
