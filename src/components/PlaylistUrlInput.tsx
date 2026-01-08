import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Link2, Music, Loader2, AlertCircle, CheckCircle2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PlaylistUrlInputProps {
  onTracksLoaded: (text: string, source: string) => void;
}

type Platform = 'spotify' | 'youtube' | null;

export function PlaylistUrlInput({ onTracksLoaded }: PlaylistUrlInputProps) {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [detectedPlatform, setDetectedPlatform] = useState<Platform>(null);
  const [trackCount, setTrackCount] = useState<number | null>(null);

  const detectPlatform = (input: string): Platform => {
    if (input.includes('spotify.com') || input.startsWith('spotify:')) {
      return 'spotify';
    }
    if (input.includes('youtube.com') || input.includes('youtu.be') || input.includes('music.youtube.com')) {
      return 'youtube';
    }
    return null;
  };

  const handleUrlChange = (value: string) => {
    setUrl(value);
    setDetectedPlatform(detectPlatform(value));
    setTrackCount(null);
  };

  const fetchPlaylist = async () => {
    if (!url.trim()) {
      toast.error('Ingresa una URL de playlist');
      return;
    }

    const platform = detectPlatform(url);
    if (!platform) {
      toast.error('URL no reconocida. Usa Spotify o YouTube.');
      return;
    }

    setIsLoading(true);
    setTrackCount(null);

    try {
      const functionName = platform === 'spotify' 
        ? 'fetch-spotify-playlist' 
        : 'fetch-youtube-playlist';

      const { data, error } = await supabase.functions.invoke(functionName, {
        body: { url },
      });

      if (error) {
        console.error('Function error:', error);
        throw new Error(error.message || 'Error al obtener la playlist');
      }

      if (data?.error) {
        throw new Error(data.error);
      }

      if (!data?.tracks || data.tracks.length === 0) {
        throw new Error('No se encontraron canciones en la playlist');
      }

      // Convert tracks to text format
      const textLines = data.tracks.map((track: { artist: string; title: string }) => {
        if (track.artist) {
          return `${track.artist} - ${track.title}`;
        }
        return track.title;
      });

      const playlistText = textLines.join('\n');
      setTrackCount(data.tracks.length);
      
      toast.success(`${data.tracks.length} canciones importadas de ${platform === 'spotify' ? 'Spotify' : 'YouTube'}`);
      onTracksLoaded(playlistText, platform);

    } catch (error) {
      console.error('Error fetching playlist:', error);
      toast.error(error instanceof Error ? error.message : 'Error al obtener la playlist');
    } finally {
      setIsLoading(false);
    }
  };

  const platformConfig = {
    spotify: {
      color: 'bg-green-500/10 text-green-600 dark:text-green-400',
      icon: '🎵',
      name: 'Spotify',
    },
    youtube: {
      color: 'bg-red-500/10 text-red-600 dark:text-red-400',
      icon: '▶️',
      name: 'YouTube',
    },
  };

  return (
    <Card className="glass-card">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Link2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-lg">Importar desde URL</CardTitle>
            <CardDescription>Pega un link de Spotify o YouTube</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              placeholder="https://open.spotify.com/playlist/... o youtube.com/playlist?list=..."
              value={url}
              onChange={(e) => handleUrlChange(e.target.value)}
              disabled={isLoading}
              className="pr-20"
            />
            {detectedPlatform && (
              <Badge 
                variant="secondary" 
                className={`absolute right-2 top-1/2 -translate-y-1/2 ${platformConfig[detectedPlatform].color}`}
              >
                {platformConfig[detectedPlatform].icon} {platformConfig[detectedPlatform].name}
              </Badge>
            )}
          </div>
          <Button 
            onClick={fetchPlaylist} 
            disabled={isLoading || !url.trim()}
            size="default"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Cargando...
              </>
            ) : (
              <>
                <Music className="h-4 w-4 mr-2" />
                Importar
              </>
            )}
          </Button>
        </div>

        {trackCount !== null && (
          <div className="flex items-center gap-2 text-sm text-green-600 dark:text-green-400">
            <CheckCircle2 className="h-4 w-4" />
            {trackCount} canciones cargadas
          </div>
        )}

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span>🎵</span> Spotify (playlist pública)
          </span>
          <span className="flex items-center gap-1">
            <span>▶️</span> YouTube / YouTube Music
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
