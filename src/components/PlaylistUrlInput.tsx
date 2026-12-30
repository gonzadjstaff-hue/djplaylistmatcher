import { useState, useEffect } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Link2, Music, Loader2, CheckCircle2, Settings, ChevronDown, ExternalLink, AlertTriangle } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

interface PlaylistUrlInputProps {
  onTracksLoaded: (text: string, source: string) => void;
}

type Platform = 'spotify' | 'youtube' | null;

interface SpotifyCredentials {
  clientId: string;
  clientSecret: string;
}

const SPOTIFY_CREDS_KEY = 'spotify_credentials';

export function PlaylistUrlInput({ onTracksLoaded }: PlaylistUrlInputProps) {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [detectedPlatform, setDetectedPlatform] = useState<Platform>(null);
  const [trackCount, setTrackCount] = useState<number | null>(null);
  const [importWarning, setImportWarning] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [spotifyCredentials, setSpotifyCredentials] = useState<SpotifyCredentials>({
    clientId: '',
    clientSecret: '',
  });
  const [hasSpotifyCredentials, setHasSpotifyCredentials] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(SPOTIFY_CREDS_KEY);
    if (saved) {
      try {
        const creds = JSON.parse(saved);
        setSpotifyCredentials(creds);
        setHasSpotifyCredentials(!!creds.clientId && !!creds.clientSecret);
      } catch (e) {
        console.error('Error loading Spotify credentials:', e);
      }
    }
  }, []);

  const saveSpotifyCredentials = () => {
    if (!spotifyCredentials.clientId.trim() || !spotifyCredentials.clientSecret.trim()) {
      toast.error('Ingresa Client ID y Client Secret');
      return;
    }
    localStorage.setItem(SPOTIFY_CREDS_KEY, JSON.stringify(spotifyCredentials));
    setHasSpotifyCredentials(true);
    toast.success('Credenciales de Spotify guardadas');
    setShowSettings(false);
  };

  const clearSpotifyCredentials = () => {
    localStorage.removeItem(SPOTIFY_CREDS_KEY);
    setSpotifyCredentials({ clientId: '', clientSecret: '' });
    setHasSpotifyCredentials(false);
    toast.success('Credenciales eliminadas');
  };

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
    setImportWarning(null);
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
    setImportWarning(null);

    try {
      const functionName = platform === 'spotify' 
        ? 'fetch-spotify-playlist' 
        : 'fetch-youtube-playlist';

      const body = platform === 'spotify' 
        ? { url, clientId: spotifyCredentials.clientId, clientSecret: spotifyCredentials.clientSecret }
        : { url };

      const { data, error } = await supabase.functions.invoke(functionName, {
        body,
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

      const textLines = data.tracks.map((track: { artist: string; title: string }) => {
        if (track.artist) {
          return `${track.artist} - ${track.title}`;
        }
        return track.title;
      });

      const playlistText = textLines.join('\n');
      setTrackCount(data.tracks.length);
      setImportWarning(data.warning || null);
      
      if (data.warning) {
        toast.warning(`${data.tracks.length} canciones importadas; revisá el aviso de posibles faltantes.`);
      } else {
        toast.success(`${data.tracks.length} canciones importadas de ${platform === 'spotify' ? 'Spotify' : 'YouTube'}`);
      }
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
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Link2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-lg">Importar desde URL</CardTitle>
              <CardDescription>Pega un link de Spotify o YouTube</CardDescription>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setShowSettings(!showSettings)}
            className="gap-1"
          >
            <Settings className="h-4 w-4" />
            <span className="hidden sm:inline">Config</span>
          </Button>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <Collapsible open={showSettings} onOpenChange={setShowSettings}>
          <CollapsibleContent className="space-y-3 pb-4">
            <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium flex items-center gap-2">
                  🎵 Credenciales de Spotify
                  {hasSpotifyCredentials && (
                    <Badge variant="secondary" className="bg-green-500/10 text-green-600">
                      <CheckCircle2 className="h-3 w-3 mr-1" />
                      Configurado
                    </Badge>
                  )}
                </h4>
                <a
                  href="https://developer.spotify.com/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-muted-foreground hover:text-primary flex items-center gap-1"
                >
                  Crear app <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <p className="text-xs text-muted-foreground">
                Opcional para playlists públicas. Se intentará la API con tus credenciales; si Spotify rechaza el acceso, se usará la vista pública, que puede devolver solo 100 canciones.
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  placeholder="Client ID"
                  value={spotifyCredentials.clientId}
                  onChange={(e) => setSpotifyCredentials(prev => ({ ...prev, clientId: e.target.value }))}
                  className="text-sm"
                />
                <Input
                  placeholder="Client Secret"
                  type="password"
                  value={spotifyCredentials.clientSecret}
                  onChange={(e) => setSpotifyCredentials(prev => ({ ...prev, clientSecret: e.target.value }))}
                  className="text-sm"
                />
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={saveSpotifyCredentials}>
                  Guardar
                </Button>
                {hasSpotifyCredentials && (
                  <Button size="sm" variant="outline" onClick={clearSpotifyCredentials}>
                    Eliminar
                  </Button>
                )}
              </div>
            </div>
          </CollapsibleContent>
        </Collapsible>

        <div className="flex gap-2">
          <div className="relative flex-1">
            <Input
              aria-label="URL de playlist"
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
          <div className={`flex items-center gap-2 text-sm ${importWarning ? 'text-muted-foreground' : 'text-green-600 dark:text-green-400'}`}>
            <CheckCircle2 className="h-4 w-4" />
            {trackCount} canciones cargadas
          </div>
        )}

        {importWarning && (
          <div role="alert" className="flex items-start gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3 text-sm">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="font-medium">Importación posiblemente incompleta</p>
              <p className="text-muted-foreground">{importWarning}</p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <span>🎵</span> Spotify 
            {hasSpotifyCredentials ? (
              <Badge variant="outline" className="text-[10px] px-1 py-0">✓</Badge>
            ) : (
              <Badge variant="outline" className="text-[10px] px-1 py-0">config opcional</Badge>
            )}
          </span>
          <span className="flex items-center gap-1">
            <span>▶️</span> YouTube / YouTube Music
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
