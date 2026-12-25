# Sonoteca

**Tu música. Tu espacio.**

Plataforma self-hosted para gestionar, organizar y escuchar tu colección de música personal (FLAC, MP3, M4A), hecha con Nuxt 4, SQLite y Drizzle ORM. Se instala con Docker, con una contraseña inicial que se cambia en el primer acceso.

![Vista de álbumes con una biblioteca de demostración](docs/screenshot.png)

> [!WARNING]
> **Cambia la contraseña inicial.** Por defecto es `cambiame`, y es pública (está en este README). Si despliegas Sonoteca en un servidor accesible desde internet, quien llegue primero puede entrar con ella. Define `APP_PASSWORD` en tu `.env` antes de arrancar y cámbiala en el primer acceso, que la app obliga a hacer.

## Demo

Contraseña de la demostración: **`sonoteca-demo`**.

La instancia de demostración es de **solo lectura**: puedes explorar la biblioteca y escuchar, pero no modificar nada (añadir carpetas, editar, borrar, cambiar la contraseña). Para montar una igual, arranca con `DEMO_MODE=1`.

## Por qué existe

Quería una app propia para escuchar mi biblioteca de música sin servicios de terceros ni cuentas externas: un solo proceso Node, un archivo SQLite y mis archivos en disco. También es un ejercicio de diseño de backend: separación de dominio, API sobre Nitro y streaming HTTP con Range hecho a mano.

Lo que **no** es: no es multiusuario, no es un producto y no compite con Navidrome ni Jellyfin. Hay una sola contraseña y una sola biblioteca.

## Estado actual

Funciona hoy:

- **Favoritos:** estrella en el reproductor, en la pantalla completa y en el menú ⋯ de cada canción; la lista «Favoritos» muestra primero la última marcada.
- **Inicio:** pantalla de entrada con saludo, resumen de la biblioteca, «Continuar escuchando», lo escuchado recientemente y las más escuchadas. Con la biblioteca vacía invita a añadir una carpeta.
- **Biblioteca:** canciones con búsqueda (título, artista, álbum) y paginación; navegación por álbumes, artistas y géneros; carátulas extraídas al escanear y subida manual. Sin carátula, cada álbum o canción muestra un degradado propio con círculos suaves, siempre el mismo para el mismo elemento.
- **Escaneo:** carpetas desde la pestaña Biblioteca o por API, con deduplicación por checksum. Las copias idénticas de una canción se muestran una sola vez. Sin etiqueta de título se usa el nombre del archivo.
- **Reproducir y Aleatorio:** botones en álbumes, artistas, géneros, playlists, Favoritos, Recientes y Canciones. En Canciones cargan antes toda la biblioteca (respetando la búsqueda), no solo las que ves en pantalla, y la cola completa se mantiene aunque pulses «Cargar más».
- **Reproducción:** streaming HTTP Range, controles del sistema (Media Session), cola «A continuación», aleatorio y repetir. Se guardan y restauran la última canción, posición, volumen, aleatorio y repetir.
- **Una sola pestaña:** si abres la app en otra pestaña del mismo navegador, esa queda bloqueada hasta que pulses «Usar aquí», para que la música no suene dos veces.
- **Historial:** «Recientes» y «Más escuchadas». Una reproducción cuenta tras 30 s escuchados o la mitad de la canción, lo que ocurra antes. De cada una se guarda además el tiempo realmente escuchado y si llegó al final (aún no se muestra en la interfaz).
- **Playlists:** crear, renombrar, borrar, añadir, reordenar y reproducir.
- **Eliminar canciones:** desde el menú ⋯ de cada fila, «Quitar de la biblioteca» (conserva los archivos y el escaneo los ignora; se recuperan desde Biblioteca) o «Eliminar del disco» (borra los archivos para siempre). Además, limpieza de archivos que ya no existen.
- **Editar información:** en el menú ⋯ de una canción, «Editar información…» cambia título, artista, álbum y número de pista (solo en la base de datos, no en las etiquetas de los archivos). Escribir un artista o álbum que ya existe lo une a él.
- **Duplicados:** en Biblioteca, «Buscar duplicados» lista las copias idénticas (marcadas para quitar todas menos una) y los posibles duplicados (mismo título, artista y duración casi igual; siempre sin marcar). Se quitan de la biblioteca o también del disco.
- **Avisos:** los resultados de cada acción salen como notificaciones flotantes.
- **Acceso:** un solo usuario. Contraseña inicial que obliga a cambiarla al entrar, y cambio posterior en Ajustes.
- **Despliegue:** `docker compose`, o [sin Docker](#despliegue-sin-docker) con systemd y nginx.

Si lo subes a un VPS:

1. **Contraseña:** define `APP_PASSWORD` en `.env` antes de arrancar y entra nada más desplegar para cambiarla; hasta entonces cualquiera que conozca la inicial puede entrar.
2. **HTTPS:** ponlo detrás de un reverse proxy con certificado (nginx + certbot, Caddy…). Con HTTPS no definas `COOKIE_SECURE=false`, y define `TRUST_PROXY=1` si el proxy sobrescribe `X-Forwarded-For`.
3. **Red:** deja la app en `127.0.0.1` (`BIND`) para que solo el proxy llegue a ella y abre en el firewall únicamente 80 y 443. Docker publica el puerto aunque `ufw` lo bloquee.
4. **Música:** cópiala a `MUSIC_DIR` (`rsync`), da la carpeta al usuario 1000 si quieres usar «Eliminar del disco» y pulsa **Re-escanear**.
5. **Copias de seguridad:** guarda la base de datos, las portadas y el `.env` ([guía](#despliegue-sin-docker)).

## Docker

```bash
mkdir -p music            # copia aquí tu música
docker compose up -d --build
```

La app queda en http://localhost:3000.

- **Primer acceso:** la contraseña inicial es `cambiame` (o la de `APP_PASSWORD`, si creas un `.env` a partir de `.env.example`). Al entrar te obliga a elegir una nueva; después se cambia en **Ajustes → Cambiar contraseña**, y `APP_PASSWORD` se ignora. **En un servidor público, entra nada más desplegar:** hasta entonces cualquiera que conozca la inicial puede quedarse con la app.
- **Contraseña olvidada:** `docker compose exec app node .output/server/reset-password.mjs` vuelve a la inicial.
- Después entra en **Biblioteca / Carpetas**, añade `/music` y se escanea (el icono ⓘ explica cómo).

Más detalles:

- **Datos:** la base y las portadas están en el volumen `data`; la música, en `MUSIC_DIR` (por defecto `./music`). `docker compose down` los conserva; `down -v` borra el volumen.
- **Actualizar:** `git pull && docker compose up -d --build`. Las migraciones corren solas al arrancar.
- **«Eliminar del disco»:** el contenedor usa el usuario 1000; la carpeta de música debe ser suya (`sudo chown -R 1000:1000 music`).
- **Sin HTTPS (temporal):** para entrar desde otra máquina pon `BIND=0.0.0.0` y `COOKIE_SECURE=false` en `.env`. La contraseña viaja sin cifrar, y Docker publica el puerto aunque `ufw` lo bloquee. Con HTTPS, quita `COOKIE_SECURE`.
- **Subir música a un servidor:** copia los archivos a `MUSIC_DIR`, por ejemplo con `rsync -av ~/Música/ usuario@servidor:/ruta/music/`, y pulsa **Re-escanear**.

## Inicio rápido local

Requisitos: Node.js 22.22.3+, 24.15+ o 26+ (lo exige Nuxt) y npm.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

La app queda en http://localhost:3000. La base de datos es `sonoteca.db` en la raíz. La app no aplica migraciones sola: hay que correr `npm run db:migrate` antes del primer arranque. `SONOTECA_DB` cambia la DB que usa la app (los tests la usan con `:memory:`), pero `db:migrate` sigue apuntando a `sonoteca.db` porque así lo define `drizzle.config.ts`.

Variables de `.env`:

| Variable | Efecto |
|---|---|
| `APP_PASSWORD` | Contraseña inicial (por defecto `cambiame`). Al primer acceso la app obliga a cambiarla y después este valor se ignora. En desarrollo, si falta y no se ha cambiado, la autenticación se desactiva y se avisa por consola. |
| `SESSION_SECRET` | Secreto para firmar la cookie de sesión. Sin él se genera uno y se guarda en la base de datos. |
| `LIBRARY_ROOTS` | Rutas absolutas permitidas para `POST /api/scan`, separadas por `:`. Sin esta variable el scan responde 403. |
| `ARTWORK_DIR` | Carpeta donde se guardan las portadas de álbum. Por defecto `.data/artwork`. |
| `DEMO_MODE` | `1` desactiva el login y deja la instancia en solo lectura (solo se guardan el estado del reproductor y el historial). Pensada para una demo pública; no la actives en tu instalación personal. |

Escanear una carpeta (debe estar dentro de `LIBRARY_ROOTS`):

```bash
curl -c cookies.txt -X POST http://localhost:3000/api/auth/login \
  -H 'Content-Type: application/json' -d '{"password":"tu-password"}'

curl -b cookies.txt -X POST http://localhost:3000/api/scan \
  -H 'Content-Type: application/json' -d '{"path":"/home/user/Music"}'
```

La respuesta es `{ folderId, scanned, added, duplicates, skipped, artwork }`. Si no configuraste `APP_PASSWORD` en desarrollo, el login no es necesario.

Tests: `npm test` (Vitest).

## Arquitectura

```
  Nuxt UI (app/)
       |
       v
  server/middleware/auth  -->  server/api/*  (endpoints Nitro, JSON)
                                  |      \
                                  v       v
                       server/repositories   server/services
                                  |            ├─ scanner  (recorre carpetas, checksum)
                                  v            └─ metadata (music-metadata)
                       server/database (SQLite + Drizzle)
```

- Los endpoints validan entrada y delegan en repositorios; los repositorios son lo único que toca Drizzle en el flujo de la API.
- `metadata` es independiente de la DB: devuelve tipos de dominio, no filas.
- El scanner recorre carpetas, extrae metadata, calcula el checksum y crea o reutiliza artista, álbum, canción y archivo.

### Song != AudioFile

Una `Song` es la obra; un `AudioFile` es un archivo físico. Si tienes "Cool Song" en FLAC y en MP3, hay una fila en `songs` y dos en `audio_files`. El scanner detecta duplicados por checksum y reutiliza la canción existente (el contador `duplicates` de la respuesta del scan).

### Decisiones de modelo

- **IDs nanoid** en vez de autoincrement: no dependen de la DB y facilitan una migración futura a otro motor.
- **`durationMs` entero**: evita errores de coma flotante.
- **`checksum` no único**: la misma canción puede estar en dos carpetas; se usa para deduplicar canciones, no para impedir archivos.
- **`path` único**: un mismo archivo físico no se registra dos veces; el scan salta rutas ya registradas.
- Fechas en `timestamp_ms`, booleans como 0/1, enums como texto.

### Streaming

`GET /api/audio/:audioFileId/stream` lee el archivo del disco con `createReadStream`:

- Sin cabecera `Range`: 200 con el archivo completo y `Accept-Ranges: bytes`.
- Con `Range: bytes=a-b`, `bytes=a-` o `bytes=-n`: 206 con `Content-Range` y solo ese tramo.
- Rango inválido o fuera del archivo: 416 con `Content-Range: bytes */total`.
- 404 si el id no existe o el archivo ya no está en disco.

## Endpoints

Todo `/api/**` exige sesión, salvo `POST /api/auth/login`.

| Método | Ruta | Descripción |
|---|---|---|
| POST | `/api/auth/login` | `{ password }`; fija la cookie de sesión y responde `{ authenticated, mustChange }` |
| POST | `/api/auth/logout` | Cierra sesión |
| GET | `/api/auth/me` | `{ authenticated, mustChange }` o 401 |
| POST | `/api/auth/password` | `{ current, next }`; guarda la nueva contraseña (8-128 caracteres, distinta de la actual y de la inicial) y cierra las demás sesiones |
| GET | `/api/health` | Estado de la API y conteos de la DB |
| GET | `/api/songs` | Canciones con audio (copias idénticas, una vez); query `q`, `limit` (1-500), `offset`, `audioFileId`, `albumId`, `artistId`, `genreId` |
| GET | `/api/songs/:id` | Título, artista, álbum y pista de una canción |
| PATCH | `/api/songs/:id` | `{ title?, artist?, album?, trackNumber? }`; edita la canción (404 si no existe, 400 si es inválido) |
| GET | `/api/artists` | Artistas con `albumCount` y `songCount` |
| GET | `/api/albums` | Álbumes con `artistName`, `songCount` y `hasArtwork` |
| GET | `/api/albums/:id/artwork` | Portada del álbum (404 si no hay) |
| PUT | `/api/albums/:id/artwork` | Reemplaza la portada con el cuerpo binario (jpeg/png/webp/gif, máx. 10 MB) |
| GET | `/api/genres` | Géneros con canciones y su `songCount` |
| GET | `/api/favorites` | Canciones favoritas, la última marcada primero |
| PUT | `/api/favorites/:songId` | Marca como favorita (idempotente; 404 si la canción no existe) |
| DELETE | `/api/favorites/:songId` | Quita de favoritos (idempotente) |
| GET | `/api/history` | Escuchadas, una vez por canción; query `limit` (1-100, defecto 50) y `sort` (`recent` o `plays`, esta añade `plays`) |
| POST | `/api/history` | `{ songId, audioFileId }`; registra una reproducción y devuelve su `id` |
| PATCH | `/api/history/:id` | `{ durationPlayedMs, completed }`; guarda lo escuchado (en ms) y si llegó al final |
| GET | `/api/playback` | Estado guardado del reproductor o `null` |
| POST | `/api/playback` | `{ songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode }` |
| POST | `/api/scan` | `{ path, name? }`; escanea una carpeta dentro de `LIBRARY_ROOTS`; responde también `artwork` (portadas guardadas); 409 si ya hay un escaneo en curso |
| GET | `/api/audio/:audioFileId/stream` | Audio con soporte Range |
| GET | `/api/audio/:audioFileId` | `{ paths }` del archivo y sus copias idénticas |
| DELETE | `/api/audio/:audioFileId` | `{ fromDisk }`; quita la canción (y sus copias idénticas) de la biblioteca o también del disco, solo dentro de `LIBRARY_ROOTS` |
| GET | `/api/library/excluded` | `{ count }` de archivos quitados de la biblioteca que el escaneo ignora |
| DELETE | `/api/library/excluded` | Vuelve a permitir esos archivos en el próximo escaneo |
| GET | `/api/library/duplicates` | Grupos de copias idénticas y de posibles duplicados, con el elemento que se propone conservar |
| DELETE | `/api/library/duplicates` | `{ audioFileIds, fromDisk }`; quita esos archivos; nunca deja un grupo vacío (400) |
| GET | `/api/library/missing` | Vista previa de archivos que ya no existen (`missing`) y de los que no se pueden comprobar (`unknown`) |
| DELETE | `/api/library/missing` | `{ audioFileIds }`; quita de la biblioteca los que siguen faltando; no toca el disco, no se puede deshacer (409 si hay un escaneo en curso) |
| GET | `/api/folders` | Carpetas registradas y `roots` (`LIBRARY_ROOTS`) |
| POST | `/api/folders/:id/scan` | Re-escanea una carpeta registrada (404 si no existe; 409 si ya hay un escaneo en curso) |
| DELETE | `/api/folders/:id` | Quita la carpeta de la lista; no borra canciones ni archivos (404 si no existe) |
| GET | `/api/playlists` | Lista de playlists |
| POST | `/api/playlists` | `{ name, description? }`; `name` no puede estar vacío |
| GET | `/api/playlists/:id` | Playlist con sus canciones |
| PATCH | `/api/playlists/:id` | `{ name?, description? }` |
| DELETE | `/api/playlists/:id` | Borra la playlist |
| GET | `/api/playlists/:id/songs` | Canciones de la playlist |
| POST | `/api/playlists/:id/songs` | `{ songId }`; agrega una canción |
| PATCH | `/api/playlists/:id/songs` | `{ entryIds }`; reordena (todas las entradas, sin repetir) |
| DELETE | `/api/playlists/:id/songs/:entryId` | Quita una entrada |

Ejemplos de request y respuesta en [POSTMAN.md](POSTMAN.md).

## Modelo de seguridad

Qué protege:

- Cookie de sesión firmada con HMAC-SHA256, `httpOnly`, `sameSite=lax`, validez de 30 días.
- Middleware que exige sesión en todo `/api/**`.
- Rate limit de login: 5 fallos por minuto por IP, luego 429.
- La contraseña se guarda con scrypt y sal en la base de datos, y se compara en tiempo constante. Mientras sea la inicial, el servidor rechaza todo salvo `/api/auth/*`. Cambiarla cierra las demás sesiones.
- «Eliminar del disco» solo borra archivos cuyo `realpath` esté dentro de `LIBRARY_ROOTS`, y se niega si no puede comprobar que existen.
- El scan resuelve la ruta con `realpath` y solo acepta directorios dentro de `LIBRARY_ROOTS`, lo que bloquea `..` y symlinks que salgan de la raíz.

Límites:

- Un solo usuario y una sola contraseña. Con la inicial `cambiame` sin cambiar, quien llegue primero a un servidor público se queda con la app.
- «Eliminar del disco» no pasa por la papelera y no comprueba que el contenido del archivo siga siendo el escaneado.
- El rate limit usa la IP de la conexión. Detrás de un proxy, define `TRUST_PROXY=1` para usar `X-Forwarded-For`; el proxy debe sobrescribir esa cabecera. El contador vive en memoria.
- La cookie es `secure` solo con `NODE_ENV=production`: fuera de localhost hace falta HTTPS.

## Decisiones y problemas conocidos

- **Drizzle 0.45.2 + better-sqlite3**: `where((t) => t.col === val)` y `leftJoin(t, fn)` con `===` no filtran (devuelven la primera fila o un cross join silencioso). Se usa siempre `eq()` explícito.
- **Búsqueda**: usa `lower()` de SQLite, que solo normaliza ASCII. Buscar "ñ" o acentos en mayúsculas no es insensible a mayúsculas.
- **Paginación**: `limit`/`offset` cuentan filas canción+archivo, no canciones. Una canción con dos formatos (checksum distinto) ocupa dos posiciones; las copias idénticas cuentan una.
- **Duplicados parecidos**: dos archivos con el mismo título y artista pero contenido distinto no se unen; cada uno es una canción.
- `better-sqlite3` es un módulo nativo CJS y se declara externo en Nitro (`nuxt.config.ts`).
- Los endpoints de `artists` y `albums` no tienen búsqueda ni paginación.
- Si ya escaneaste, el scan salta por `path`: filas antiguas no se actualizan al cambiar el extractor de metadata.
- Sin etiqueta `albumartist`, una recopilación con artistas distintos queda partida en varios álbumes. Los álbumes ya fusionados no se separan al reescanear.

## Despliegue sin Docker

Guía para un VPS o servidor casero Linux, sin Docker (para Docker, ver arriba): un proceso Node gestionado por systemd, detrás de nginx con HTTPS.

**Qué se ha probado y qué no.** En una sola máquina Linux x64 con Node 24.19.0 se probaron `npm ci`, `db:migrate`, `build` y el arranque de `.output/server/index.mjs` (login, scan, streaming con Range, subida de una portada de 10 MB). La unidad systemd se validó con `systemd-analyze verify`. Adapta la configuración de nginx y certbot a tu distribución.

### 1. Requisitos

- Node.js 22.22.3+, 24.15+ o 26+, instalado para todo el sistema (con nvm la ruta de `node` cambia).
- `git`, `nginx` y, para el paso de instalación de módulos nativos, `python3`, `make` y `g++` (en Debian/Ubuntu: `apt install git nginx python3 make g++`).
- HTTPS. En producción la cookie de sesión es `Secure`: por HTTP plano el navegador la descarta y no se puede iniciar sesión.

### 2. Instalar

```bash
sudo useradd --system --create-home sonoteca
sudo install -d -o sonoteca -g sonoteca /opt/sonoteca
sudo -u sonoteca -H git clone <url-del-repo> /opt/sonoteca
cd /opt/sonoteca
sudo -u sonoteca -H cp .env.example .env
sudo chmod 600 .env
sudoedit .env
```

En `.env`:

```bash
APP_PASSWORD=una-contraseña-inicial
SESSION_SECRET=pega-aquí-la-salida-de-openssl-rand-hex-32
TRUST_PROXY=1
LIBRARY_ROOTS=/srv/musica
ARTWORK_DIR=.data/artwork
```

`APP_PASSWORD` es solo la contraseña inicial: al entrar por primera vez la app pide cambiarla. El usuario `sonoteca` necesita permiso de lectura sobre las carpetas de `LIBRARY_ROOTS` (y de escritura si quieres usar «Eliminar del disco»).

```bash
sudo -u sonoteca -H npm ci
sudo -u sonoteca -H mkdir -p .data/artwork
sudo -u sonoteca -H npm run db:migrate
sudo -u sonoteca -H npm run build
```

- No instales con `NODE_ENV=production` ni con `--omit=dev`: `nuxt build` y `drizzle-kit` necesitan las dependencias de desarrollo.
- `db:migrate` siempre migra `sonoteca.db` en la carpeta del proyecto (`drizzle.config.ts`). **No definas `SONOTECA_DB` en producción**: la app usaría otra base que las migraciones no tocan.

### 3. Cómo encuentra sus archivos

- El build **no lee `.env`**. Las variables tienen que llegar como variables de entorno; de eso se encarga `EnvironmentFile` en systemd. Sin `APP_PASSWORD` la contraseña inicial es `cambiame`.
- La base de datos (`sonoteca.db`) y `ARTWORK_DIR` son rutas relativas al **directorio de trabajo**, no a `.output`. Si arrancas desde otra carpeta se crea una base vacía y la API responde 500 (`no such table`).

### 4. systemd

`/etc/systemd/system/sonoteca.service`:

```ini
[Unit]
Description=Sonoteca
After=network.target

[Service]
User=sonoteca
WorkingDirectory=/opt/sonoteca
Environment=HOST=127.0.0.1
Environment=PORT=3000
EnvironmentFile=/opt/sonoteca/.env
ExecStart=/usr/bin/node .output/server/index.mjs
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now sonoteca
journalctl -u sonoteca -f
```

Ajusta `ExecStart` si `command -v node` no es `/usr/bin/node`. `HOST=127.0.0.1` es necesario: por defecto el servidor escucha en todas las interfaces, y con `TRUST_PROXY=1` un cliente que entrara sin pasar por nginx podría falsear su IP y saltarse el límite de intentos de login.

### 5. nginx y HTTPS

`/etc/nginx/sites-available/sonoteca` (en distros sin `sites-available`, usa `/etc/nginx/conf.d/sonoteca.conf` y omite el `ln`):

```nginx
server {
    listen 80;
    server_name musica.example.com;

    client_max_body_size 11m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_read_timeout 1h;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/sonoteca /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d musica.example.com
```

- `client_max_body_size`: el valor por defecto de nginx (1 MB) rechazaría portadas que la app sí admite (10 MB).
- `X-Forwarded-For $remote_addr` sobrescribe lo que envíe el cliente. No uses `$proxy_add_x_forwarded_for`.
- `proxy_read_timeout`: escanear una biblioteca grande es una sola petición que puede pasar de los 60 s por defecto.
- certbot (paquetes `certbot` y `python3-certbot-nginx`) necesita un dominio que apunte al servidor y el puerto 80 accesible. En una red local sin dominio hace falta un certificado propio (por ejemplo con `mkcert`) en el que confíen tus dispositivos.

### 6. Copia de seguridad

Hay que guardar la base, las portadas y `.env`. Con el servicio parado, para que la copia de SQLite sea consistente:

```bash
sudo systemctl stop sonoteca
sudo sh -c 'umask 077; tar -C /opt/sonoteca -czf /root/sonoteca-$(date +%F-%H%M).tar.gz sonoteca.db .data/artwork .env'
sudo systemctl start sonoteca
```

Si `ARTWORK_DIR` apunta fuera del proyecto, copia esa carpeta. Para restaurar, para el servicio, extrae el archivo con `tar -C /opt/sonoteca -xzf ...` y arranca de nuevo. La música no va incluida, y la base guarda rutas absolutas: en otra máquina tiene que estar en las mismas rutas.

### 7. Actualizar

Haz antes la copia de seguridad.

```bash
cd /opt/sonoteca
sudo systemctl stop sonoteca
sudo -u sonoteca -H git pull
sudo -u sonoteca -H npm ci
sudo -u sonoteca -H npm run db:migrate
sudo -u sonoteca -H npm run build
sudo systemctl start sonoteca
```

## Desarrollo

```
app/          Frontend Nuxt
  components/   Paneles, filas y grids
  composables/  usePlayer y useAuth
  utils/        Lógica pura (cola, historial, formato)
server/
  api/          Endpoints Nitro
  middleware/   Autenticación sobre /api
  repositories/ Acceso a datos (Drizzle)
  services/     scanner, metadata y artwork
  utils/        Sesión, rate limit, validación de rutas y parámetros
  database/     Conexión, schema y migraciones
shared/types/ Tipos compartidos frontend/backend
tests/        Vitest: API (auth, scan, songs, stream, playlists, historial…) y utilidades del cliente
```

- `npm test` corre Vitest (DB SQLite en memoria vía `SONOTECA_DB=:memory:`, no toca tu `sonoteca.db`).
- Cambios de schema: `npm run db:generate` y luego `npm run db:migrate`.
- TypeScript estricto, imports relativos en `server/`, IDs con `nanoid()`, `eq()` explícito en Drizzle.
- Commits con conventional commits (`feat:`, `fix:`, `docs:`).
- Las pruebas de borrado de archivos usan carpetas temporales, nunca una biblioteca real.
