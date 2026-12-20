# Sonoteca - Documentación del Proyecto

## ¿Qué es este proyecto?

Reproductor de música local (local-first) basado en **Nuxt**. Es un monolito modular con arquitectura híbrida: puede correr en la máquina local del usuario o en un NAS/servidor.

## Decisiones de diseño

Decisiones clave:

- **Stack**: Nuxt (monolito modular) + SQLite + Drizzle ORM
- **Formato de audio**: FLAC, MP3, M4A (extensible a OGG, OPUS, WAV, AAC)
- **Decisión clave de dominio**: `Song` (obra musical) ≠ `AudioFile` (archivo físico). Una canción puede tener varios formatos.
- **Arquitectura**: Monolito modular. Nuxt expone la API desde `server/api`, el dominio queda desacoplado. No usar PostgreSQL/Redis/API externa en el MVP.
- **Futuro**: mutable a PostgreSQL + API separada + multiusuario sin romper el dominio.

## Estructura del proyecto

```
server/
├── api/                  # Endpoints Nitro (JSON y audio/imágenes)
│   ├── albums.get.ts, albums/[id]/artwork.{get,put}.ts
│   ├── artists.get.ts, genres.get.ts, songs.get.ts, health.get.ts
│   ├── audio/[audioFileId]/stream.get.ts  # Streaming con Range (206)
│   ├── auth/             # login, logout, me
│   ├── folders.get.ts, folders/[id]/     # carpetas: re-escanear y quitar
│   ├── history.{get,post}.ts             # Escuchadas recientemente
│   ├── playback.{get,post}.ts
│   ├── playlists/        # CRUD y canciones de playlists
│   └── scan.post.ts
├── middleware/auth.ts    # Sesión obligatoria en /api/**
├── database/             # Conexión, schema (Drizzle) y migraciones
├── repositories/         # Acceso a datos (Drizzle), uno por entidad
├── services/             # metadata, scanner, artwork
└── utils/                # auth, library-path, run-scan, validación de parámetros
app/
├── app.vue               # Login, pestañas (Inicio por defecto, Géneros…), lista y barra del reproductor
├── components/           # Paneles (Biblioteca, Playlists, Recientes), filas y grids
├── composables/          # usePlayer, useAuth
└── utils/                # Lógica pura (cola, historial, formato, filtros)
shared/types/             # Tipos compartidos frontend/backend
tests/                    # Vitest (DB en memoria)
```

## Base de datos

| Tabla | Descripción |
|---|---|
| `artists` | Nombre, sortName, imagePath |
| `albums` | Título, artistId, año, artworkPath, isCompilation |
| `songs` | Título, artistId, albumId, trackNumber, año, género, etc. |
| `audio_files` | SongId, path, format, durationMs, bitrate, checksum |
| `playlists` | Nombre, descripción |
| `playlist_songs` | playlistId, songId, position (relación N:M) |
| `playback_state` | Estado actual del reproductor (single row `id='default'`) |
| `play_history` | Historial de reproducción |
| `library_folders` | Carpetas escaneadas (path único) |
| `excluded_files` | Rutas quitadas de la biblioteca que el escaneo ignora |
| `favorite_songs` | songId (PK, cascade), addedAt: canciones marcadas como favoritas |
| `settings` | Clave/valor: `password_hash` (scrypt) y `session_secret` |
| `genres`, `song_genres` | Géneros y su relación N:M con canciones |

Decisiones del diseño incluidas en el modelo:
- IDs: nanoid (`nanoid()`), no autoincrement
- Fechas: `timestamp_ms` (integer)
- Booleans: integer 0/1
- Enums: text
- Duración: `durationMs` como integer (evita floating point)
- `audio_files.path` es UNIQUE (no duplicar mismo archivo)
- `audio_files.checksum` NO es unique (puede existir misma canción en 2 carpetas)

## Servicios implementados

### `metadata.ts` — Extractor de metadata
Usa `music-metadata` (`parseFile`). Devuelve `ExtractedAudioMetadata` (ver `shared/types/index.ts`).
El extractor es **independiente de la DB** — devuelve tipos del dominio, no filas de tablas.

### `scanner.ts` — Escáner de biblioteca
- Recorre carpetas recursivamente buscando `.flac`, `.mp3`, `.m4a`
- Para cada archivo: extrae metadata → calcula checksum → encuentra o crea Artist → Album → Song → AudioFile
- Salta archivos ya registrados (busca por `audio_files.path`)
- Sin etiqueta de título usa el nombre del archivo; al re-escanear corrige las canciones que quedaron como `Unknown Title`
- Devuelve `{ scanned, added, duplicates, skipped, artwork }`

## Endpoints API

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| GET | `/api/artists` | — | Lista de artistas con `albumCount` y `songCount` |
| GET | `/api/albums` | — | Lista de álbumes con `artistName`, `songCount` y `hasArtwork` |
| GET | `/api/albums/:id/artwork` | — | Imagen de portada (`Cache-Control: private, max-age=86400`); 404 si no hay |
| PUT | `/api/albums/:id/artwork` | cuerpo binario crudo, `Content-Type: image/jpeg\|png\|webp\|gif` | `{ success }`; reemplaza la portada (404 álbum, 415 mime o bytes que no coinciden, 413 >10MB, 400 vacío) |
| GET | `/api/songs` | query opcional: `q`, `limit` (1-500), `offset`, `albumId`, `artistId`, `genreId` (400 si vacío o repetido) | Lista de canciones con `artistName`/`albumTitle` (una fila por audio_file, salvo copias idénticas de una canción —mismo checksum—, que salen una vez salvo al pedir `audioFileId`; orden por título) |
| GET | `/api/songs/:id` | — | `{ id, title, artistName, albumTitle, albumId, trackNumber }`; 404 |
| PATCH | `/api/songs/:id` | `{ title?, artist?, album?, trackNumber? }` (textos recortados; `''`/`null` vacían artista, álbum o pista; título no puede quedar vacío) | Misma forma que el GET. Artista y álbum se buscan por nombre o se crean (un álbum se une al existente con el mismo título y artista); al dejar un álbum o artista sin canciones se borra. Solo cambia la DB, no las etiquetas de los archivos. 400 por datos inválidos (título >300, artista/álbum >200, pista fuera de 1-999), 404 |
| GET | `/api/playback` | — | Estado del reproductor o `null` |
| POST | `/api/playback` | `{ songId, audioFileId, positionMs, volume, isPlaying, shuffle, repeatMode }` | `{ success }` |
| GET | `/api/audio/:audioFileId/stream` | — | Audio; con `Range` responde 206 (416 rango inválido, 404 id o archivo en disco) |
| GET | `/api/audio/:audioFileId` | — | `{ paths }` del archivo y sus copias idénticas de la misma canción; 404 |
| DELETE | `/api/audio/:audioFileId` | `{ fromDisk: boolean }` | `{ audioFileIds }`; quita la fila y sus copias idénticas. `false`: conserva los archivos y los anota en `excluded_files` para que el escaneo los ignore. `true`: los borra del disco (403 fuera de `LIBRARY_ROOTS`, 422 si no se puede saber si existen, 409 escaneo en curso) |
| GET/DELETE | `/api/library/excluded` | — | `{ count }` / `{ restored }` (vacía la lista de excluidos) |
| GET | `/api/favorites` | — | Canciones favoritas (una fila por canción, con el mismo formato que `/api/history`), la última marcada primero |
| PUT/DELETE | `/api/favorites/:songId` | — | `{ success }`; marcar/desmarcar, repetir no falla (404 en PUT si la canción no existe) |
| GET | `/api/history` | query opcional `limit` (1-100, defecto 50) y `sort` (`recent` por defecto o `plays`; 400 si inválidos) | Canciones escuchadas, una vez por canción, más reciente primero; con `sort=plays`, por número de reproducciones y con `plays` (`id`, `title`, `artistName`, `albumTitle`, `audioFileId`, `durationMs`, `format`) |
| POST | `/api/history` | `{ songId, audioFileId }` | `{ success, id }` (400 si no son strings; 404 si no existe la canción o el audioFile, o no es de esa canción) |
| PATCH | `/api/history/:id` | `{ durationPlayedMs, completed }` (0-86 400 000 ms; boolean) | `{ success }`; guarda el tiempo realmente escuchado y marca `completed_at` si la canción llegó a su final natural. 400 si inválido, 404 |
| GET | `/api/genres` | — | Géneros con al menos una canción, con `songCount` |
| GET | `/api/health` | — | Estado de la API y conteos de la DB |
| DELETE | `/api/folders/:id` | — | Quita la carpeta de la lista sin borrar canciones ni archivos; 404 |
| GET | `/api/library/missing` | — | `{ missing, unknown, songsRemoved, playlistsAffected }`; `missing`/`unknown` son `{ audioFileId, songId, title, artistName, path }`. `unknown` = no se puede juzgar (carpeta/root ausente, carpeta vacía, enlace roto, error distinto de ENOENT/ENOTDIR) |
| DELETE | `/api/library/missing` | `{ audioFileIds: string[] }` | `{ removedFiles, removedSongs }`; revalida y quita de la DB solo los que siguen faltando, nunca toca el disco (400 body inválido, 409 escaneo en curso) |
| GET | `/api/library/duplicates` | — | `{ identical, similar, reclaimableBytes }`. Grupos `{ id, title, artistName, items }`; cada `item` es `{ songId, albumTitle, keep, files }` (`keep` = el que se propone conservar). `identical`: archivos con el mismo checksum dentro de una canción (conserva la ruta más corta). `similar`: canciones distintas con mismo título normalizado y artista y duración con ≤3 s de diferencia (conserva FLAC, luego bitrate, luego tamaño); se ignoran `Unknown Title` y canciones sin artista |
| DELETE | `/api/library/duplicates` | `{ audioFileIds, fromDisk }` | `{ audioFileIds }`; quita esos archivos concretos (no sus copias idénticas). 400 si un grupo se quedaría sin ningún elemento, si se quita solo parte de una canción que no es copia idéntica o si el id no está en ningún grupo; 409 escaneo en curso; con `fromDisk` mismos 403/422 que `DELETE /api/audio/:id` |
| POST | `/api/scan` | `{ path, name? }` | `{ folderId, scanned, added, duplicates, skipped, artwork }` (`artwork` = álbumes a los que se guardó portada) (403 si `path` está fuera de `LIBRARY_ROOTS`, 400 si no existe, 409 si ya hay un escaneo en curso) |
| GET | `/api/folders` | — | `{ folders: [{ id, path, name, lastScannedAt }], roots }` (`roots` = `LIBRARY_ROOTS`) |
| POST | `/api/folders/:id/scan` | — | Re-escanea una carpeta registrada; misma respuesta y guarda que `/api/scan` (404 si no existe el id) |
| DELETE | `/api/folders/:id` | — | `{ success }`; quita solo el registro, no canciones ni archivos (404) |
| GET | `/api/playlists` | — | Playlists con `songCount` |
| POST | `/api/playlists` | `{ name, description? }` | Playlist (400 si `name` no es string no vacío tras trim o `description` no es string/null) |
| GET | `/api/playlists/:id` | — | Playlist con `songs`; 404 |
| PATCH | `/api/playlists/:id` | `{ name?, description? }` | Playlist (mismas validaciones; 404) |
| DELETE | `/api/playlists/:id` | — | `{ success }`; 404 |
| GET | `/api/playlists/:id/songs` | — | Entradas (`id`, `position`, `songId`, `title`, `artistName`, `albumTitle`, `audioFileId`, `durationMs`, `format`); 404 |
| POST | `/api/playlists/:id/songs` | `{ songId }` | Entrada creada (400 si no es string; 404 si no existe la playlist o la canción) |
| PATCH | `/api/playlists/:id/songs` | `{ entryIds }` | Entradas reordenadas (400 si no son exactamente las de la playlist; 404) |
| DELETE | `/api/playlists/:id/songs/:entryId` | — | `{ success }` (404 si la entrada no es de esa playlist) |
| POST | `/api/auth/login` | `{ password }` | `{ authenticated, mustChange }` + cookie `session` (401, 400, 429 tras 5 fallos/min por IP) |
| POST | `/api/auth/password` | `{ current, next }` | `{ success }` + cookie nueva; guarda el hash, cierra las demás sesiones (401 actual incorrecta, 400 `next` fuera de 8-128 caracteres o igual a la actual o a la inicial, 429 comparte límite con login) |
| POST | `/api/auth/logout` | — | Borra la cookie `session` |
| GET | `/api/auth/me` | — | `{ authenticated: true, mustChange }` o 401 |

## Seguridad y variables de entorno

- `server/middleware/auth.ts` protege todo `/api/**` (excepto `/api/auth/login`) con la cookie firmada `session` (HMAC-SHA256, 30 días, httpOnly, sameSite lax, secure en production). Lógica en `server/utils/auth.ts`.
- Contraseña: la inicial es `APP_PASSWORD` o, sin ella, `cambiame`. Mientras no se cambie (no hay `password_hash` en `settings`) el middleware responde 403 a todo `/api/**` salvo `/api/auth/*`, y la UI obliga a cambiarla. Una vez guardada, `APP_PASSWORD` se ignora. La sesión incluye una versión derivada del hash: cambiar la contraseña cierra las demás sesiones. Sin `APP_PASSWORD` y sin contraseña guardada, en dev no se exige auth (warning); en production sí.
- Restablecer: `docker compose exec app node .output/server/reset-password.mjs` borra `password_hash`.
- `SESSION_SECRET`: firma de sesiones. Sin ella se genera uno aleatorio una vez y se guarda en `settings`, así que reiniciar no cierra sesiones.
- `LIBRARY_ROOTS`: rutas absolutas separadas por `:`. `POST /api/scan` solo acepta directorios cuyo realpath esté dentro de ellas (`server/utils/library-path.ts`); sin la variable responde 403.
- `ARTWORK_DIR`: carpeta donde se guardan las portadas (`<albumId>.<ext>`; en DB solo el nombre de archivo). Por defecto `.data/artwork`.
- Rate limit de login en memoria (se pierde al reiniciar), por IP de conexión. Detrás de proxy usar `TRUST_PROXY=1` (toma `X-Forwarded-For`; el proxy debe sobrescribirlo).
- `COOKIE_SECURE=false`: quita `secure` de la cookie en producción; solo mientras se sirva por HTTP.
- Docker: `Dockerfile` + `docker-compose.yml`; `docker/migrate.mjs` aplica las migraciones al arrancar el contenedor.
- Ver `.env.example`.

## Dependencias

- `nuxt` 4.5.2
- `drizzle-orm` + `drizzle-kit`
- `better-sqlite3` (nativo CJS — ver nota en nuxt.config)
- `music-metadata` (parsing de FLAC/MP3/M4A)
- `nanoid` (IDs)

## Scripts npm

```bash
npm run dev            # Servidor de desarrollo http://localhost:3000
npm run build          # Build de producción
npm run db:generate    # Genera migración SQL desde schema
npm run db:migrate     # Ejecuta migraciones pendientes
npm run db:push        # Empuja schema a la DB (dev)
npm run db:studio      # Abre Drizzle Studio
npm test               # Vitest (usa DB en memoria vía SONOTECA_DB=:memory:)
```

## Problemas conocidos / pendientes

- [ ] `health.get.ts` consulta la DB directamente, sin pasar por repositorios
- [ ] **Duplicados** — no se unen automáticamente dos canciones en una con dos formatos, ni se compara el audio real (huella acústica)
- [ ] **Historial** — la tabla crece sin poda
- [ ] **Despliegue** — documentado en README (systemd + nginx), sin probar en un VPS real
- [ ] **Test-music/ folder** puede existir con archivos de prueba (ignorar en git)
- [ ] El registro `playback_state` single-row `id='default'`

## Configuraciones importantes

- `nuxt.config.ts`: `nitro.rollupConfig.external: ['better-sqlite3']` — clave para que el módulo nativo CJS funcione en Nitro (requiere `require`, rompe en ESM bundle).
- `drizzle.config.ts`: schema en `./server/database/schema/index.ts`, migraciones en `./server/database/migrations`, DB `sonoteca.db` (ignorada en git).

## Convenciones de código

- TypeScript estricto, imports con ruta relativa en `server/`
- El dominio no depende del mecanismo de DB
- Sin comentarios en código salvo que se pidan
- Fechas → `new Date()`, guardadas como `timestamp_ms`
- IDs → `nanoid()` (ULID-like string)
- Sqlite boolean → integer 0/1, enums → text