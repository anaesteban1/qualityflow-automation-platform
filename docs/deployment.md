# CI/CD y despliegue

## GitLab CI/CD

La pipeline usa las etapas `verify`, `unit`, `integration`, `e2e` y `coverage`. Los trabajos de integración y E2E usan instancias PostgreSQL efímeras independientes. El despliegue no se ejecuta desde un segundo script de CI: Render observa el resultado de GitLab y `autoDeployTrigger: checksPass` evita desplegar commits con una pipeline fallida.

Los remotos del checkout son:

- `origin`: `https://github.com/anaesteban1/qualityflow-automation-platform.git`
- `gitlab`: `https://gitlab.com/ae2023078688/qualityflow-automation-platform.git`

El 1 de diciembre de 2026 se publicaron los cinco commits originales hasta `8a4d8dd2253e11507f7d425e22edff8452cc97a1` en GitLab, conservando el mismo historial que GitHub. `.gitlab-ci.yml` está presente en ambos repositorios.

El push creó automáticamente la [pipeline #1](https://gitlab.com/ae2023078688/qualityflow-automation-platform/-/pipelines/3139236760), con origen `push`. GitLab la marcó `failed` antes de iniciar trabajos: su campo GraphQL `failureReason` devuelve `The pipeline failed due to the user not being verified.` No hay errores YAML reportados, trabajos, registros de runner ni artefactos en esa pipeline.

La persona titular debe completar la [verificación de cuenta de GitLab](https://gitlab.com/-/identity_verification). Después, iniciar una pipeline para `main` desde **Build > Pipelines > New pipeline** y comprobar `verify`, `unit`, `integration`, `e2e` y `coverage`, incluidos los reportes y artefactos. No crear un commit vacío para reintentarlo. La ejecución remota sigue pendiente hasta resolver este requisito de GitLab.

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

`render.yaml` configura un servicio Node.js, un PostgreSQL administrado, migración y bootstrap antes del arranque, health check y publicación condicional a los checks de GitLab. La aplicación Express sirve el build del frontend y la API desde el mismo origen.

No iniciar el despliegue hasta comprobar que las pruebas obligatorias pasan en GitLab. Esta etapa no crea ni sincroniza recursos en Render.

El Blueprint configura planes pagados (`starter` para el servicio y `0.1c-256mb` para PostgreSQL). Revisa el costo en Render antes de sincronizarlo. La base gratuita de Render expira a los 30 días y no satisface el requisito de persistencia a largo plazo. El endpoint `/api/health` devuelve 503 si PostgreSQL no está disponible.

Render requiere autorización de la cuenta GitLab y sincronizar el Blueprint. No se han proporcionado credenciales ni se ha creado un servicio remoto; no hay URL pública verificada aún.
