# Guía de testing de la API con Postman

Reproductor de música local (Nuxt + SQLite). La API expone JSON desde `http://localhost:3000/api` y sirve audio con range requests para streaming.

## 1. Configuración inicial

1. Levanta el servidor de desarrollo:

   ```bash
   npm run dev
   ```

2. En Postman crea una **Collection** (p. ej. `music-player`) y define una variable de entorno en espejo de la colección / entorno global:

   | Variable | Valor |
   |---|---|
   | `baseUrl` | `http://localhost:3000` |

3. Usa `{{baseUrl}}` en todas las URLs.

Consejo: para encadenar peticiones, usa el *Tests* tab de cada request y `pm.collectionVariables.set()`:

```js
const res = pm.response.json();
pm.collectionVariables.set('songId', res[0].id);
```

## 2. Resumen de endpoints

| Método | Ruta | Body | Respuesta |
|---|---|---|---|
| GET | `/api/health` | — | `{ status, uptimeMs, timestamp, counts }` |
| POST | `/api/scan` | `{ path, name? }` | `{ folderId, scanned, added, duplicates, skipped }` |
| GET | `/api/songs` | — | Lista de canciones (una fila por archivo de audio) |
| GET | `/api/artists` | — | Lista de artistas |
| GET | `/api/albums` | — | Lista de álbumes |
| GET | `/api/genres` | — | Lista de géneros |
| GET | `/api/playback` | — | Estado del reproductor o `null` |
| POST | `/api/playback` | parcial: `{ songId?, audioFileId?, positionMs?, volume?, isPlaying?, shuffle?, repeatMode? }` | `{ success: true }` |
| GET | `/api/audio/{audioFileId}/stream` | (headers Range) | 200 / 206 / 416 / 404 |
| GET | `/api/playlists` | — | Lista de playlists (con `songCount`) |
| POST | `/api/playlists` | `{ name, description? }` | Playlist creada |
| GET | `/api/playlists/{id}` | — | Playlist + `songs[]` |
| PATCH | `/api/playlists/{id}` | `{ name?, description? }` | Playlist actualizada |
| DELETE | `/api/playlists/{id}` | — | `{ success: true }` |
| GET | `/api/playlists/{id}/songs` | — | Lista de canciones de la playlist |
| POST | `/api/playlists/{id}/songs` | `{ songId }` | Entry creada |
| DELETE | `/api/playlists/{id}/songs/{entryId}` | — | `{ success: true }` |

## 3. Flujo recomendado

### 3.1 Escanear una carpeta

`POST /api/scan` — Body → raw → JSON:

```json
{
  "path": "/home/pepe-dev/Projects/personal/music-player/test-music",
  "name": "test-music"
}
```

Respuesta esperada:

```json
{
  "folderId": "y7_wrztJTKgu9pQR_8nN4",
  "scanned": 4,
  "added": 3,
  "duplicates": 1,
  "skipped": 0
}
```

- `added`: archivos nuevos importados.
- `duplicates`: mismo contenido por checksum ya existente (se reutiliza la canción).
- `skipped`: archivos ya registrados (misma ruta).
- Repetir el mismo scan debe devolver `added: 0`.
- Si `path` falta → `400 Path is required`.

### 3.2 Listar la biblioteca

`GET /api/songs` — ejemplo:

```json
[
  {
    "id": "oUm0e7vTgFOqGJd8n5L26",
    "title": "Cool Song",
    "artistId": "B_ZCgna5S93ngMzfinxwf",
    "albumId": "40dfT1rpmbMugZRZv3T1u",
    "trackNumber": 1,
    "discNumber": null,
    "year": 2020,
    "bpm": null,
    "composer": "Some Composer",
    "comment": null,
    "genres": ["Rock"],
    "audioFileId": "g03LRxU2e1JX-SkhPuXHx",
    "format": "flac",
    "durationMs": 3000,
    "fileSize": 54491,
    "checksum": "0cfee56541baa98f7b5fad2a40a8aace54f20d76e2ddf113844479fca9fb004b",
    "path": "/home/.../test-music/Test Artist/Test Album/01 Cool Song.flac"
  }
]
```

`GET /api/artists`, `GET /api/albums`, `GET /api/genres` — listas JSON simples.

Nota: una canción con varios formatos/archivos aparece una vez por `audio_file` (el join es por archivo).

### 3.3 Estado del reproductor (playback)

`GET /api/playback` → devuelve el estado o `null` la primera vez.

`POST /api/playback` con body **parcial** (solo envía los campos que cambias):

```json
{
  "songId": "oUm0e7vTgFOqGJd8n5L26",
  "audioFileId": "g03LRxU2e1JX-SkhPuXHx",
  "positionMs": 1234,
  "volume": 80,
  "isPlaying": true,
  "shuffle": false,
  "repeatMode": "all"
}
```

- `repeatMode` acepta solo `"off" | "one" | "all"`.
- Devuelve `{ "success": true }`. Un segundo `GET /api/playback` confirma los valores persistidos.

### 3.4 Streaming de audio (range requests)

`GET /api/audio/{audioFileId}/stream`

Pruebas típicas:

| Test | Header | Respuesta esperada |
|---|---|---|
| Descarga completa | — | `200 OK`, `Content-Type: audio/flac`, `Accept-Ranges: bytes`, `Content-Length` |
| Chunk inicial | `Range: bytes=0-99` | `206 Partial Content`, `Content-Range: bytes 0-99/{total}` |
| Rango sin fin | `Range: bytes=500-` | `206`, `Content-Range: bytes 500-{total-1}/{total}` |
| Últimos N bytes | `Range: bytes=-10` | `206`, `Content-Range: bytes {total-10}-{total-1}/{total}`, `Content-Length: 10` |
| Rango inválido | `Range: bytes=999999999-1000000000` | `416 Range Not Satisfiable`, `Content-Range: bytes */{total}` |
| ID inexistente | — | `404 Audio file not found` |
| Sin ID | — | `400 Missing audioFileId` |

Comprobación del magic FLAC: un `Range: bytes=0-3` debe devolver los bytes `66 4C 61 43` (`fLaC`).

En Postman el cuerpo binario no se previsualiza como audio; valida el **status** y los headers. Para escuchar de verdad, abre la URL en el navegador: `http://localhost:3000/api/audio/{audioFileId}/stream` (el navegador reproduce audio FLAC/MP3/M4A).

### 3.5 Playlists (CRUD)

1. `POST /api/playlists`:

   ```json
   { "name": "Mi Mix", "description": "favoritas" }
   ```

   → devuelve la playlist creada; guarda `playlistId` del `id` de la respuesta. Sin `name` → `400 Name is required`.

2. `GET /api/playlists` → lista con `songCount`.

3. `POST /api/playlists/{playlistId}/songs`:

   ```json
   { "songId": "oUm0e7vTgFOqGJd8n5L26" }
   ```

   → devuelve la entry `{ id, position, addedAt, songId, title, artistId, albumId, audioFileId, durationMs, format }`; guarda `entryId`. Errores: `400 songId is required`, `404 Playlist not found`, `404 Song not found`. Se permite la misma canción varias veces (cada entry tiene su propio `id`).

4. `GET /api/playlists/{playlistId}` → playlist con `songs[]` (o `404 Playlist not found`). Alternativa: `GET /api/playlists/{playlistId}/songs` solo con las canciones.

5. `PATCH /api/playlists/{playlistId}` — body parcial:

   ```json
   { "name": "Mi Mix Renamed" }
   ```

   → playlist actualizada (`404` si no existe).

6. `DELETE /api/playlists/{playlistId}/songs/{entryId}` → `{ "success": true }` (`404 Playlist entry not found` si no existe).

7. `DELETE /api/playlists/{playlistId}` → `{ "success": true }` (`404` si no existe).

## 4. Formato de errores

Todos los errores llegan como JSON de h3:

```json
{
  "statusCode": 404,
  "statusMessage": "Playlist not found",
  "message": "Playlist not found"
}
```

## 5. Notas y buenas prácticas

- Fechas: se serializan como ISO-8601 (p. ej. `"2026-09-10T21:41:16.830Z"`).
- IDs: strings tipo nanoid (p. ej. `oUm0e7vTgFOqGJd8n5L26`), no numéricos.
- Boléanos en body: `true/false` JSON (en DB se guardan como 0/1).
- No requiere autenticación (app local-first).
- Si usas `npm run dev`, los cambios del backend se recargan solos (Nitro).
- Para probar contra el build de producción: `npm run build && node .output/server/index.mjs`.