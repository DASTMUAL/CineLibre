# CineLibre

Sitio web estático inicial para explorar cine clásico con una política estricta de dominio público.

## Ejecutar

Abre `index.html` en un navegador. Para desarrollo, también puedes servir la carpeta con Live Server de VS Code.

## Estado actual

- Interfaz adaptable a escritorio y móvil.
- Catálogo editorial inicial de demostración.
- Búsqueda por título, director, año y descripción.
- Filtros por género y ordenamiento.
- Favoritos en memoria durante la sesión.
- Ficha de película con información de derechos y enlace a fuente externa.
- Reproductor deliberadamente bloqueado mientras no exista verificación legal por obra y por copia.

## Política de catálogo

No se debe marcar una película como reproducible solo porque sea gratuita o esté alojada en Internet Archive. Antes de habilitarla, registrar evidencia del estado de dominio público aplicable en Colombia y en los territorios donde se distribuirá, además de revisar derechos de restauraciones, subtítulos, música, doblaje y la copia concreta. Mantener una fuente documental por título.

## Próxima etapa

Implementar un registro de derechos por película, integrar metadatos de fuentes fiables y habilitar el reproductor HTML5 únicamente para archivos cuya licencia/estado haya sido revisado.

## Panel de administración (cuenta única)

La versión con administración necesita Node.js 20 o superior y un backend. No abras `index.html` directamente para gestionar películas.

1. En la carpeta `CineLibre`, instala dependencias con `npm install`.
2. Copia `.env.example` como `.env`.
3. Cambia `SESSION_SECRET` por una cadena aleatoria larga y `ADMIN_PASSWORD` por una contraseña fuerte. Define `ADMIN_USERNAME`.
4. Inicia con `npm start`.
5. Abre `http://localhost:3000` para el catálogo y `http://localhost:3000/admin` para el panel privado.

La primera ejecución crea una sola cuenta administradora (ID fijo 1). No hay registro público ni creación de cuentas adicionales. La contraseña se almacena con hash bcrypt. La sesión se guarda en SQLite y caduca después de 8 horas.

### Alta y publicación

- Desde el panel se pueden cargar metadatos, póster JPG/PNG/WEBP y vídeo MP4/WEBM.
- Las películas se guardan como privadas y pendientes por defecto.
- Para publicarlas se exige marcar la revisión y aportar evidencia (mínimo 15 caracteres). La publicación se confirma desde la lista.
- Solo las películas publicadas y verificadas aparecen en el catálogo público.
- La evidencia escrita por el administrador no sustituye una revisión jurídica real. Verifica la situación aplicable en Colombia y los derechos de la copia, restauración, música, subtítulos y doblaje.

### Consideraciones para producción

Este MVP está pensado para desarrollo/local. Antes de publicarlo en Internet, usa HTTPS, un `SESSION_SECRET` robusto, `NODE_ENV=production`, copias de seguridad de `server/data` y `uploads`, límites de tamaño acordes con el hosting y almacenamiento externo para vídeos grandes. Conviene añadir protección CSRF y rate limiting al inicio de sesión antes de exponerlo públicamente.


### Base de datos y sesiones

CineLibre utiliza `node:sqlite`, integrado en Node.js 22.5 y posteriores. No requiere `better-sqlite3`, `connect-sqlite3`, compiladores ni módulos nativos adicionales. Las sesiones y los datos del catálogo se guardan en `server/data/cinelibre.sqlite`.


## Despliegue estático gratuito (Netlify / Cloudflare Pages + Supabase)

CineLibre puede desplegarse como sitio 100% estático sin servidor Node.js:

1. **Supabase (Base de datos, Auth y Storage de pósters):**
   - Crea un proyecto en Supabase y ejecuta [supabase/schema.sql](supabase/schema.sql) en el **SQL Editor**.
   - En **Authentication -> Users**, crea el usuario administrador (email y contraseña) y asígnale `{"role": "admin"}` en `app_metadata` (desde el Dashboard o SQL/API administrativa; nunca en `user_metadata`).
   - Copia tu `Project URL` y tu clave pública (`publishable` / `anon`) en [assets/js/supabase-config.js](assets/js/supabase-config.js). Nunca expongas `service_role`.
2. **Netlify o Cloudflare Pages / Workers:**
   - Publica la raíz del repositorio (`.`) o `dist/` (`npm run build:static`) para Cloudflare Workers (`wrangler.jsonc`).
   - [_redirects](_redirects) y [netlify.toml](netlify.toml) resuelven `/admin` hacia `/admin.html`.

### CI/CD con GitHub Actions

El workflow [.github/workflows/ci-cd.yml](.github/workflows/ci-cd.yml) corre `npm run check` y `npm run build:static` en `develop` y `main`, y al hacer push a `main` despliega migraciones en Supabase (`supabase/migrations/`) y los assets estáticos en Cloudflare Workers.

Configura estos **Repository Secrets** en GitHub (`Settings -> Secrets and variables -> Actions`):

- `CLOUDFLARE_API_TOKEN` (token con permiso `Workers Scripts:Edit`)
- `CLOUDFLARE_ACCOUNT_ID` (`ec0be3227b7423a7027954f755842646`)
- `SUPABASE_PROJECT_REF` (`ujbyuoxodwtojmkevokf`)
- `SUPABASE_ACCESS_TOKEN` (Personal Access Token con scope al proyecto/org)
- `SUPABASE_DB_PASSWORD` (contraseña de la base de datos Postgres del proyecto)

## Reproducción externa

CineLibre no almacena archivos de películas. En el formulario del administrador se registra un póster y una URL de reproducción. Para reproductores integrados se debe pegar la URL oficial de inserción (`embed`) que proporcione el servicio y que esté autorizada para ese contenido. Para un archivo alojado en un proveedor externo, se puede elegir “Enlace directo a vídeo MP4 / WEBM”. El servidor solo guarda la URL y los metadatos; el vídeo se transmite desde el proveedor externo.

Los enlaces externos no acreditan por sí solos que una película sea de dominio público. Antes de publicar, documenta la situación legal de la obra y de la copia concreta, y verifica que la fuente permita la inserción o reproducción.
