export interface SpotifyTrack {
  artist: string;
  title: string;
}

interface TrackPage {
  items: Array<{ track: { artists?: Array<{ name: string }>; name: string } | null }>;
  next: string | null;
  total?: number;
}

// Follow every page; 100 is a page size, never a playlist size limit.
export async function collectApiTracks(
  initialUrl: string,
  readPage: (url: string) => Promise<TrackPage>,
) {
  const tracks: SpotifyTrack[] = [];
  const visited = new Set<string>();
  const initial = new URL(initialUrl);
  let nextUrl: string | null = initialUrl;
  let total: number | null = null;
  while (nextUrl) {
    const next = new URL(nextUrl);
    if (next.origin !== 'https://api.spotify.com' || next.pathname !== initial.pathname || visited.has(nextUrl)) {
      throw new Error('Paginación de Spotify inválida');
    }
    visited.add(nextUrl);
    const page = await readPage(nextUrl);
    if (typeof page.total === 'number') total = page.total;
    for (const { track } of page.items) {
      if (track?.name) {
        tracks.push({ artist: (track.artists ?? []).map(a => a.name).join(', '), title: track.name });
      }
    }
    nextUrl = page.next;
  }
  return { tracks, total };
}

export function importWarning(method: 'api' | 'embed', count: number, total: number | null): string | null {
  if (total !== null && count < total) {
    return `Se importaron ${count} de ${total} elementos. Spotify no devolvió todos como canciones disponibles. Revisá los faltantes y agregalos al texto de abajo.`;
  }
  if (method === 'embed' && count >= 100) {
    return 'Spotify solo devolvió 100 canciones desde su vista pública. La playlist puede tener más; no podemos confirmar el total. Si faltan temas, agregalos al texto de abajo antes de continuar. Las credenciales opcionales solo ayudan si Spotify permite el acceso a la playlist.';
  }
  return null;
}