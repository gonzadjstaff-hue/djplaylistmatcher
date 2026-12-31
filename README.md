# DJ MatchMaker

(Desktop DJ Playlist Matcher + Multi-Export)
Quiero que desarrolles una aplicación de escritorio multiplataforma (Windows y macOS) orientada a DJs profesionales.
La app debe analizar playlists que envía un cliente (texto libre, Spotify o YouTube), compararlas con la biblioteca musical local del DJ, detectar qué canciones ya existen, cuáles faltan, y permitir exportar playlists / crates para distintos softwares de DJ, evitando duplicados y trabajo manual.
1) TECNOLOGÍA OBLIGATORIA
Electron + TypeScript
UI con React + TypeScript
Backend local con Node.js (Electron main process)
Procesamiento 100% local (sin subir música a la nube)
Código modular, claro y profesional (arquitectura limpia)
2) INPUTS (fuentes de playlist – MVP)
Debe soportar:
Texto pegado
Formatos libres:
Artista - Tema
Tema – Artista
líneas con ruido (feats, remixes, paréntesis)
URL de playlist de Spotify (pública)
URL de playlist de YouTube (pública)
Todas las entradas deben normalizarse a:
{
  artist: string
  title: string
  source: 'text' | 'spotify' | 'youtube'
  raw: string
}
3) BIBLIOTECA LOCAL (scan de música)
El usuario selecciona una o más carpetas de música
La app debe:
escanear miles de archivos
leer nombre de archivo
leer metadata ID3 si existe
Crear un índice local cacheado para evitar re-scans completos cada vez
Mostrar progreso durante el escaneo
4) MATCHING INTELIGENTE (CRÍTICO)
Implementar matching tolerante a errores:
mayúsculas/minúsculas y acentos
feat. / ft. / featuring
paréntesis (remix, edit, extended)
typos leves
versiones alternativas (radio / remix)
Usar fuzzy matching (Levenshtein o similar).
Cada resultado debe devolver:
{
  matchStatus: 'sure' | 'probable' | 'missing'
  confidence: number // 0–100
  matchedFilePath?: string
  notes?: string
}
El usuario debe poder configurar un umbral de confianza (ej. seguro > 85%).
5) RESULTADOS / REPORTES
Mostrar listas separadas:
Encontradas (sure)
Probables (probable)
Faltantes (missing)
Exportar reportes a:
CSV
TXT
6) EXPORTACIÓN MULTI SOFTWARE (CLAVE)
A) Serato
Opción: “Exportar a crate de Serato”
Flujo obligatorio:
Intentar auto-detectar la carpeta de Serato (Win/Mac)
Mostrar la ruta detectada
Permitir “Elegir carpeta…” manualmente (file picker)
Guardar esa ruta en configuración
Opción “Probar escritura” (crear archivo de prueba)
Export:
Crear crate real de Serato
Elegir incluir:
solo coincidencias seguras
o seguras + probables
B) VirtualDJ
Opción: “Exportar playlist para VirtualDJ”
Implementar exportación M3U compatible
Permitir elegir:
carpeta destino
nombre del archivo playlist
C) Rekordbox
Opción: “Exportar playlist para Rekordbox”
Implementar exportación M3U importable
Permitir elegir:
carpeta destino
nombre del archivo playlist
(Si el formato nativo exacto no es confiable o está poco documentado, usar M3U como fallback funcional.)
7) UI / UX (APLICACIÓN LINDA Y CLARA)
Estilo profesional, sobrio (herramienta de trabajo DJ)
Flujo guiado:
Elegir fuente de playlist
Pegar texto o URL
Seleccionar carpetas de música
Analizar
Revisar resultados (filtros)
Elegir export (Serato / VirtualDJ / Rekordbox)
Exportar y confirmar
Agregar:
barra de progreso
buscador en resultados
toggle “incluir probables”
8) ARQUITECTURA OBLIGATORIA
Separar capas claramente:
/core
  parsing/
  normalize/
  matching/
  reporting/
/adapters
  filesystem/
  spotify/
  youtube/
  exports/
    serato/
    m3u/
    virtualdj/
    rekordbox/
/ui
  components/
  pages/
  state/
9) GUÍA INSTRUCTIVA PARA DJs (OBLIGATORIA)
La app debe incluir una sección “Ayuda / ¿Dónde está mi biblioteca?” con:
Instrucciones paso a paso para encontrar:
carpeta de Serato
playlists en VirtualDJ
playlists en Rekordbox
La guía debe estar:
dentro de la app
exportable como README.md o PDF
(No es obligatorio generar video para el MVP, pero dejar previsto.)
10) RESTRICCIONES
No usar cloud para análisis de música
No asumir rutas fijas sin validación
No implementar features a medias
El MVP debe:
indexar
matchear
reportar
exportar correctamente
11) ENTREGABLES
Quiero que entregues:
Diseño de arquitectura explicado
Alcance del MVP claro
Código base ejecutable (Electron + React + TS)
Implementación real de:
parsing
indexado
matching con confianza
export selector multi software
guía instructiva integrada
Usar librerías estables y conocidas.
Evitar dependencias experimentales.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://djplaylistmatcher.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/675b65bd-829d-48ae-b22f-48436605b078).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
