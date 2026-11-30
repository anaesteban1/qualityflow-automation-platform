# CI/CD y despliegue

## GitLab CI/CD

La pipeline usa las etapas `verify`, `unit`, `integration`, `e2e` y `coverage`. Los trabajos de integración y E2E usan instancias PostgreSQL efímeras independientes. El despliegue no se ejecuta desde un segundo script de CI: Render observa el resultado de GitLab y `autoDeployTrigger: checksPass` evita desplegar commits con una pipeline fallida.

El remoto GitHub configurado en este checkout se conserva. En esta revisión todavía no existe un proyecto remoto de GitLab, por lo que `.gitlab-ci.yml` está preparado pero GitLab no ha podido ejecutar una pipeline. Para activarla:

1. Crea un proyecto GitLab vacío, sin README ni commits iniciales.
2. En este checkout, agrega el remoto real que GitLab muestre: `git remote add gitlab <URL_REAL_DEL_PROYECTO>`.
3. Publica `main` con `git push -u gitlab main` y configura la conexión GitLab de Render al mismo proyecto.
4. Selecciona en Render el disparador de despliegue después de que las comprobaciones pasen y sincroniza este Blueprint.
5. Define `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD` (mínimo 14 caracteres) y `BOOTSTRAP_ADMIN_NAME` en Render. No guardes esos valores en Git.

No se debe desplegar desde GitHub ni añadir un remoto GitLab con una URL inventada.

## Render

`render.yaml` configura un servicio Node.js, un PostgreSQL administrado, migración y bootstrap antes del arranque, health check y publicación condicional a los checks de GitLab. La aplicación Express sirve el build del frontend y la API desde el mismo origen.

El Blueprint configura planes pagados (`starter` para el servicio y `0.1c-256mb` para PostgreSQL). Revisa el costo en Render antes de sincronizarlo. La base gratuita de Render expira a los 30 días y no satisface el requisito de persistencia a largo plazo. El endpoint `/api/health` devuelve 503 si PostgreSQL no está disponible.

Render requiere autorización de la cuenta GitLab y sincronizar el Blueprint. No se han proporcionado credenciales ni se ha creado un servicio remoto; no hay URL pública verificada aún.
