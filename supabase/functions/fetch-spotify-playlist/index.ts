import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SpotifyTrack {
  artist: string;
  title: string;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { url } = await req.json();
    
    if (!url) {
      return new Response(
        JSON.stringify({ error: 'URL is required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Extract playlist ID from Spotify URL
    // Formats: 
    // https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M
    // spotify:playlist:37i9dQZF1DXcBWIGoYBM5M
    const playlistIdMatch = url.match(/playlist[\/:]([a-zA-Z0-9]+)/);
    if (!playlistIdMatch) {
      return new Response(
        JSON.stringify({ error: 'Invalid Spotify playlist URL' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const playlistId = playlistIdMatch[1];
    console.log(`Fetching Spotify playlist: ${playlistId}`);

    // Get Spotify credentials
    const clientId = Deno.env.get('SPOTIFY_CLIENT_ID');
    const clientSecret = Deno.env.get('SPOTIFY_CLIENT_SECRET');

    if (!clientId || !clientSecret) {
      return new Response(
        JSON.stringify({ error: 'Spotify credentials not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get access token using Client Credentials flow
    const tokenResponse = await fetch('https://accounts.spotify.com/api/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });

    if (!tokenResponse.ok) {
      console.error('Failed to get Spotify token:', await tokenResponse.text());
      return new Response(
        JSON.stringify({ error: 'Failed to authenticate with Spotify' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { access_token } = await tokenResponse.json();

    // Fetch playlist tracks (paginated, max 100 per request)
    const tracks: SpotifyTrack[] = [];
    let nextUrl: string | null = `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`;

    while (nextUrl) {
      const tracksResponse: Response = await fetch(nextUrl, {
        headers: {
          'Authorization': `Bearer ${access_token}`,
        },
      });

      if (!tracksResponse.ok) {
        const errorText = await tracksResponse.text();
        console.error('Failed to fetch playlist:', errorText);
        return new Response(
          JSON.stringify({ error: 'Failed to fetch playlist. Make sure it is public.' }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data: { items: Array<{ track: { artists: Array<{ name: string }>; name: string } | null }>; next: string | null } = await tracksResponse.json();
      
      for (const item of data.items) {
        if (item.track && item.track.artists && item.track.name) {
          tracks.push({
            artist: item.track.artists.map((a) => a.name).join(', '),
            title: item.track.name,
          });
        }
      }

      nextUrl = data.next;
      
      // Safety limit
      if (tracks.length >= 1000) {
        console.log('Reached 1000 track limit');
        break;
      }
    }

    console.log(`Fetched ${tracks.length} tracks from Spotify playlist`);

    return new Response(
      JSON.stringify({ tracks, source: 'spotify', playlistId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fetch-spotify-playlist:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
