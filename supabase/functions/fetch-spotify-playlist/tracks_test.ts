import { collectApiTracks, importWarning } from './tracks.ts';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

Deno.test('imports all 105 tracks across pages, in playlist order', async () => {
  const calls: string[] = [];
  const first = 'https://api.spotify.com/v1/playlists/example/tracks?limit=100';
  const second = `${first}&offset=100`;
  const result = await collectApiTracks(first, async url => {
    calls.push(url);
    const start = url === first ? 0 : 100;
    return {
      items: Array.from({ length: start === 0 ? 100 : 5 }, (_, i) => ({ track: { name: `Tema ${start + i + 1}`, artists: [{ name: 'Artista' }] } })),
      next: start === 0 ? second : null,
      total: 105,
    };
  });
  assert(calls.length === 2, 'must fetch both pages');
  assert(result.tracks.length === 105, 'must retain all 105 tracks');
  assert(result.tracks[104].title === 'Tema 105', 'must retain last track');
  assert(importWarning('api', 105, result.total) === null, 'complete import must not warn');
});

Deno.test('does not silently stop at 1000 tracks', async () => {
  let page = 0;
  const url = 'https://api.spotify.com/v1/playlists/example/tracks';
  const result = await collectApiTracks(url, async () => ({
    items: Array.from({ length: 100 }, () => ({ track: { name: 'Tema', artists: [] } })),
    next: ++page < 11 ? `${url}?offset=${page * 100}` : null,
    total: 1100,
  }));
  assert(result.tracks.length === 1100, 'must read past former cap');
});

Deno.test('100 embed tracks must warn without claiming a known total', () => {
  assert(importWarning('embed', 100, null)?.includes('no podemos confirmar el total'), 'must disclose possible truncation');
  assert(importWarning('embed', 99, null) === null, 'must not claim 100-track truncation below cap');
});

Deno.test('unavailable songs are disclosed', () => {
  assert(importWarning('api', 100, 105)?.includes('100 de 105'), 'must disclose known shortfall');
});

Deno.test('rejects foreign pagination before sending an access token', async () => {
  let calls = 0;
  try {
    await collectApiTracks('https://api.spotify.com/v1/playlists/example/tracks', async () => {
      calls++;
      return { items: [], next: 'https://example.org/tracks' };
    });
    throw new Error('should reject');
  } catch (error) {
    assert(error instanceof Error && error.message === 'Paginación de Spotify inválida', 'must reject unsafe next URL');
    assert(calls === 1, 'must never fetch foreign URL');
  }
});