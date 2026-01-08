import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface YouTubeTrack {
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

    // Extract playlist ID from YouTube URL
    // Formats:
    // https://www.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf
    // https://youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf
    // https://music.youtube.com/playlist?list=PLrAXtmErZgOeiKm4sgNOknGvNjby9efdf
    const playlistIdMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (!playlistIdMatch) {
      return new Response(
        JSON.stringify({ error: 'Invalid YouTube playlist URL' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const playlistId = playlistIdMatch[1];
    console.log(`Fetching YouTube playlist: ${playlistId}`);

    const apiKey = Deno.env.get('YOUTUBE_API_KEY');

    if (!apiKey) {
      return new Response(
        JSON.stringify({ error: 'YouTube API key not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Fetch playlist items (paginated, max 50 per request)
    const tracks: YouTubeTrack[] = [];
    let pageToken: string | null = null;

    do {
      const apiUrl = new URL('https://www.googleapis.com/youtube/v3/playlistItems');
      apiUrl.searchParams.set('part', 'snippet');
      apiUrl.searchParams.set('playlistId', playlistId);
      apiUrl.searchParams.set('maxResults', '50');
      apiUrl.searchParams.set('key', apiKey);
      if (pageToken) {
        apiUrl.searchParams.set('pageToken', pageToken);
      }

      const response = await fetch(apiUrl.toString());

      if (!response.ok) {
        const errorData = await response.json();
        console.error('YouTube API error:', errorData);
        
        const errorMessage = errorData?.error?.message || 'Failed to fetch playlist';
        return new Response(
          JSON.stringify({ error: errorMessage }),
          { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }

      const data = await response.json();
      
      for (const item of data.items) {
        const title = item.snippet?.title;
        const channelTitle = item.snippet?.videoOwnerChannelTitle || item.snippet?.channelTitle || '';
        
        if (title && title !== 'Private video' && title !== 'Deleted video') {
          // Try to parse "Artist - Title" format, fallback to channel as artist
          const parsed = parseYouTubeTitle(title, channelTitle);
          tracks.push(parsed);
        }
      }

      pageToken = data.nextPageToken || null;
      
      // Safety limit
      if (tracks.length >= 500) {
        console.log('Reached 500 track limit');
        break;
      }
    } while (pageToken);

    console.log(`Fetched ${tracks.length} tracks from YouTube playlist`);

    return new Response(
      JSON.stringify({ tracks, source: 'youtube', playlistId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error in fetch-youtube-playlist:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});

/**
 * Parse YouTube video title to extract artist and song title
 * Uses channelTitle as fallback artist when title has no separator
 */
function parseYouTubeTitle(title: string, channelTitle: string = ''): YouTubeTrack {
  // Remove common suffixes
  let cleaned = title
    .replace(/\s*\(Official\s*(Video|Audio|Music Video|Lyric Video|Visualizer)\)/gi, '')
    .replace(/\s*\[Official\s*(Video|Audio|Music Video|Lyric Video|Visualizer)\]/gi, '')
    .replace(/\s*\(Lyrics?\)/gi, '')
    .replace(/\s*\[Lyrics?\]/gi, '')
    .replace(/\s*\(Audio\)/gi, '')
    .replace(/\s*\[Audio\]/gi, '')
    .replace(/\s*\(HD\)/gi, '')
    .replace(/\s*\[HD\]/gi, '')
    .replace(/\s*\(4K\)/gi, '')
    .replace(/\s*\[4K\]/gi, '')
    .replace(/\s*\(Video Oficial\)/gi, '')
    .replace(/\s*\[Video Oficial\]/gi, '')
    .replace(/\s*\(Clip Officiel\)/gi, '')
    .replace(/\s*\[Clip Officiel\]/gi, '')
    .replace(/\s*#\w+/gi, '') // Remove hashtags
    .replace(/\s*ft\.?\s*/gi, ' feat. ')
    .replace(/\s*feat\.?\s*/gi, ' feat. ')
    .trim();

  // Try different separators
  const separators = [' - ', ' – ', ' — ', ' | ', ': '];
  
  for (const sep of separators) {
    const parts = cleaned.split(sep);
    if (parts.length >= 2) {
      return {
        artist: parts[0].trim(),
        title: parts.slice(1).join(sep).trim(),
      };
    }
  }

  // No separator found - use channel name as artist if available
  // Clean channel name (remove "VEVO", "Official", "- Topic", etc.)
  let artist = channelTitle
    .replace(/VEVO$/i, '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\s*Official$/i, '')
    .replace(/\s*Music$/i, '')
    .trim();
  
  return {
    artist: artist,
    title: cleaned,
  };
}
