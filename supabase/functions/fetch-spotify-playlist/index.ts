import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { z } from 'npm:zod@3';
import { collectApiTracks, importWarning, type SpotifyTrack } from './tracks.ts';

const requestSchema = z.object({
  url: z.string().trim().min(1).max(2048),
  clientId: z.string().max(256).optional(),
  clientSecret: z.string().max(256).optional(),
});

function extractPlaylistId(rawUrl: string): string | null {
  const urlMatch = rawUrl.match(/open\.spotify\.com\/(?:intl-[a-z]{2}\/)?playlist\/([a-zA-Z0-9]+)/);
  if (urlMatch) return urlMatch[1];
  const uriMatch = rawUrl.match(/spotify:playlist:([a-zA-Z0-9]+)/);
  if (uriMatch) return uriMatch[1];
  return null;
}

// Robust HTML fetch: retries and reads the body as bytes (streaming reads can drop)
async function fetchHtml(url: string): Promise<string> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'en-US,en;q=0.9',
          'Accept-Encoding': 'identity',
          'Connection': 'close',
        },
      });
      if (!res.ok) {
        await res.body?.cancel();
        throw new Error(`Embed request failed (${res.status})`);
      }
      const buf = await res.arrayBuffer();
      return new TextDecoder().decode(buf);
    } catch (e) {
      lastError = e;
      await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Embed request failed');
}

// Fallback: read tracks from the public embed page (no credentials needed)
async function fetchFromEmbed(playlistId: string): Promise<SpotifyTrack[]> {
  const html = await fetchHtml(`https://open.spotify.com/embed/playlist/${playlistId}`);
  const match =
    html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/) ||
    html.match(/<script id="initial-state"[^>]*>([\s\S]*?)<\/script>/);
  if (!match) throw new Error('No se pudo leer la playlist publica de Spotify');

  let data: any;
  try {
    data = JSON.parse(match[1]);
  } catch {
    data = JSON.parse(atob(match[1].trim()));
  }
  const entity = data?.props?.pageProps?.state?.data?.entity ?? data?.data?.entity;
  const list = entity?.trackList ?? [];

  return list
    .filter((t: { title?: string }) => !!t?.title)
    .map((t: { title: string; subtitle?: string }) => ({
      title: String(t.title).replace(/\u00a0/g, ' ').trim(),
      artist: String(t.subtitle ?? '').replace(/\u00a0/g, ' ').trim(),
    }));
}

async function fetchFromApi(playlistId: string, clientId: string, clientSecret: string) {
  const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: {
      'Authorization': `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  });

  if (!tokenResponse.ok) throw new Error('Credenciales de Spotify invalidas');

  const { access_token } = await tokenResponse.json();
  return await collectApiTracks(`https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`, async nextUrl => {
    const tracksResponse: Response = await fetch(nextUrl, {
      headers: { 'Authorization': `Bearer ${access_token}` },
    });

    if (!tracksResponse.ok) {
      await tracksResponse.body?.cancel();
      throw new Error(`Spotify API ${tracksResponse.status}`);
    }

    const data: {
      items: Array<{ track: { artists: Array<{ name: string }>; name: string } | null }>;
      next: string | null;
      total: number;
    } = await tracksResponse.json();
    return data;
  });
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return new Response(
        JSON.stringify({ error: 'Datos de importación inválidos', fields: parsed.error.flatten().fieldErrors }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    const { url: rawUrl, clientId, clientSecret } = parsed.data;

    const playlistId = extractPlaylistId(rawUrl);
    if (!playlistId) {
      return new Response(
        JSON.stringify({ error: 'URL de playlist de Spotify invalida.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    console.log(`Fetching Spotify playlist: ${playlistId}`);

    let tracks: SpotifyTrack[] = [];
    let method: 'api' | 'embed' = 'embed';
    let total: number | null = null;

    if (clientId && clientSecret) {
      try {
        const result = await fetchFromApi(playlistId, clientId, clientSecret);
        tracks = result.tracks;
        total = result.total;
        method = 'api';
        console.log(`API returned ${tracks.length} tracks`);
      } catch (e) {
        console.error('Spotify API failed, falling back to embed:', e instanceof Error ? e.message : String(e));
      }
    }

    if (tracks.length === 0) {
      method = 'embed';
      total = null;
      tracks = await fetchFromEmbed(playlistId);
      console.log(`Embed returned ${tracks.length} tracks`);
    }

    if (tracks.length === 0) {
      return new Response(
        JSON.stringify({ error: 'No se encontraron canciones. Verifica que la playlist sea publica.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ tracks, source: 'spotify', playlistId, method, total, warning: importWarning(method, tracks.length, total) }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fetch-spotify-playlist:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: `No se pudo leer la playlist: ${message}` }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
