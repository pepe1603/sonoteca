# Music Player

Reproductor de música self-hosted para tu propia biblioteca local (FLAC, MP3, M4A), hecho con Nuxt 4, SQLite y Drizzle ORM.

<!-- TODO: captura -->

## Por qué existe

Quería una app propia para escuchar mi biblioteca de música sin servicios de terceros ni cuentas externas: un solo proceso Node, un archivo SQLite y mis archivos en disco. También es un ejercicio de diseño de backend: separación de dominio, API sobre Nitro y streaming HTTP con Range hecho a mano.

Lo que **no** es: no es multiusuario, no es un producto y no compite con Navidrome ni Jellyfin. Hay una sola contraseña y una sola biblioteca.

## Estado actual

Funciona hoy:

- Lista de canciones con búsqueda (título, artista, álbum) y paginación.
- Navegación por álbumes y artistas.
- Reproducción con streaming HTTP Range y controles del sistema (Media Session).
- Cola a partir de la lista que estás viendo, aleatorio y repetir (toda la lista o una canción).
- Vista de cola «A continuación»: saltar a una canción, quitarla y «reproducir a continuación» desde cualquier fila.
- Carátulas extraídas al escanear y subida manual.
- Escuchadas recientemente: una canción entra tras 30 s escuchados o la mitad de su duración, lo que ocurra antes.
- Guardado y restauración de la última canción, posición, volumen, aleatorio y repetir.
- Login de un solo usuario (cookie de sesión firmada).
- Scan de carpetas con deduplicación por checksum (desde la pestaña Biblioteca o por API).
- Playlists: crear, renombrar, borrar, añadir canciones, reordenar y reproducir.
- API de géneros (aún sin UI).

Falta:

- UI de géneros.
- Despliegue documentado.

## Inicio rápido local

Requisitos: Node.js y npm.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

La app queda en http://localhost:3000. La base de datos es `music-player.db` en la raíz. La app no aplica migraciones sola: hay que correr `npm run db:migrate` antes del primer arranque. `MUSIC_PLAYER_DB` cambia la DB que usa la app (los tests la usan con `:memory:`), pero `db:migrate` sigue apuntando a `music-player.db` porque así lo define `drizzle.config.ts`.

Variables de `.env`:

| Variable | Efecto |
|---|---|
| `APP_PASSWORD` | Contraseña de login. En producción es obligatoria: sin ella toda `/api/**` responde 503. En desarrollo, si falta, la autenticación se desactiva y se avisa por consola. |
| `SESSION_SECRET` | Secreto para firmar la cookie de sesión. Sin él se genera uno aleatorio en cada arranque y las sesiones se pierden al reiniciar. |
| `LIBRARY_ROOTS` | Rutas absolutas permitidas para `POST /api/scan`, separadas por `:`. Sin esta variable el scan responde 403. |
| `ARTWORK_DIR` | Carpeta donde se guardan las portadas de álbum. Por defecto `.data/artwork`. |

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
| POST | `/api/auth/login` | `{ password }`; fija la cookie de sesión |
| POST | `/api/auth/logout` | Cierra sesión |
| GET | `/api/auth/me` | `{ authenticated: true }` o 401 |
| GET | `/api/health` | Estado de la API y conteos de la DB |
| GET | `/api/songs` | Canciones con audio; query `q`, `limit` (1-500), `offset`, `audioFileId`, `albumId`, `artistId` |
| GET | `/api/artists` | Artistas con `albumCount` y `songCount` |
| GET | `/api/albums` | Álbumes con `artistName`, `songCount` y `hasArtwork` |
| GET | `/api/albums/:id/artwork` | Portada del álbum (404 si no hay) |
| PUT | `/api/albums/:id/artwork` | Reemplaza la portada con el cuerpo binario (jpeg/png/webp/gif, máx. 10 MB) |
| GET | `/api/genres` | Géneros |
| GET | `/api/history` | Escuchadas recientemente, una vez por canción; query `limit` (1-100, defecto 50) |
| POST | `/api/history` | `{ songId, audioFileId }`; registra una reproducción |
| GET | `/api/playback` | Estado guardado del reproductor o `null` |
| POST | `/api/playback` | `{ songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode }` |
| POST | `/api/scan` | `{ path, name? }`; escanea una carpeta dentro de `LIBRARY_ROOTS`; responde también `artwork` (portadas guardadas); 409 si ya hay un escaneo en curso |
| GET | `/api/audio/:audioFileId/stream` | Audio con soporte Range |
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
- La contraseña se compara con `timingSafeEqual` sobre hashes.
- El scan resuelve la ruta con `realpath` y solo acepta directorios dentro de `LIBRARY_ROOTS`, lo que bloquea `..` y symlinks que salgan de la raíz.

Límites:

- Un solo usuario y una sola contraseña.
- El rate limit usa la IP de la conexión. Detrás de un proxy, define `TRUST_PROXY=1` para usar `X-Forwarded-For`; el proxy debe sobrescribir esa cabecera. El contador vive en memoria.
- Sin `SESSION_SECRET`, las sesiones se pierden al reiniciar.
- La cookie es `secure` solo con `NODE_ENV=production`: fuera de localhost hace falta HTTPS.

## Decisiones y problemas conocidos

- **Drizzle 0.45.2 + better-sqlite3**: `where((t) => t.col === val)` y `leftJoin(t, fn)` con `===` no filtran (devuelven la primera fila o un cross join silencioso). Se usa siempre `eq()` explícito.
- **Búsqueda**: usa `lower()` de SQLite, que solo normaliza ASCII. Buscar "ñ" o acentos en mayúsculas no es insensible a mayúsculas.
- **Paginación**: `limit`/`offset` cuentan filas canción+archivo, no canciones. Una canción con dos formatos ocupa dos posiciones.
- `better-sqlite3` es un módulo nativo CJS y se declara externo en Nitro (`nuxt.config.ts`).
- Los endpoints de `artists` y `albums` no tienen búsqueda ni paginación.
- Si ya escaneaste, el scan salta por `path`: filas antiguas no se actualizan al cambiar el extractor de metadata.
- Sin etiqueta `albumartist`, una recopilación con artistas distintos queda partida en varios álbumes. Los álbumes ya fusionados no se separan al reescanear.

Roadmap corto: UI de géneros, documentar el despliegue.

## Despliegue

Pendiente de documentar; de momento solo se ha usado en local.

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

- `npm test` corre Vitest (DB SQLite en memoria vía `MUSIC_PLAYER_DB=:memory:`, no toca tu `music-player.db`).
- Cambios de schema: `npm run db:generate` y luego `npm run db:migrate`.
- TypeScript estricto, imports relativos en `server/`, IDs con `nanoid()`, `eq()` explícito en Drizzle.
- Commits con conventional commits (`feat:`, `fix:`, `docs:`).
