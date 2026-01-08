import { useState, useEffect } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardPaste, ListMusic, ArrowRight } from 'lucide-react';
import { PlaylistUrlInput } from './PlaylistUrlInput';

interface PlaylistInputProps {
  value: string;
  onChange: (value: string) => void;
  onNext: () => void;
}

export function PlaylistInput({ value, onChange, onNext }: PlaylistInputProps) {
  const [lineCount, setLineCount] = useState(0);
  
  useEffect(() => {
    const lines = value.split('\n').filter(l => l.trim().length > 0);
    setLineCount(lines.length);
  }, [value]);

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      onChange(text);
    } catch (err) {
      console.error('Failed to paste:', err);
    }
  };

  const handleUrlTracksLoaded = (text: string, source: string) => {
    onChange(text);
  };

  const examplePlaylist = `Daddy Yankee - Gasolina
Bad Bunny - Titi Me Pregunto
Shakira feat. Bizarrap - BZRP Music Session 53
KevinMontanerDj - FLORICIENTA - FLORES AMARILLAS REMIX
Karol G - Provenza
Rauw Alejandro - Todo De Ti`;

  return (
    <div className="space-y-4">
      <PlaylistUrlInput onTracksLoaded={handleUrlTracksLoaded} />
      
      <Card className="glass-card">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
                <ListMusic className="h-5 w-5 text-primary" />
              </div>
              <div>
                <CardTitle className="text-xl">Playlist del Cliente</CardTitle>
                <CardDescription>O pega la lista manualmente (una por línea)</CardDescription>
              </div>
            </div>
            {lineCount > 0 && (
              <Badge variant="secondary" className="text-base px-3 py-1">
                {lineCount} canciones
              </Badge>
            )}
          </div>
        </CardHeader>
      <CardContent className="space-y-4">
        <div className="relative">
          <Textarea
            placeholder="Pega la playlist aquí...

Ejemplo:
Daddy Yankee - Gasolina
Bad Bunny - Titi Me Pregunto
Shakira - BZRP Music Session 53"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="min-h-[250px] resize-none font-mono text-sm"
          />
          <Button
            variant="outline"
            size="sm"
            className="absolute right-2 top-2"
            onClick={handlePaste}
          >
            <ClipboardPaste className="h-4 w-4 mr-2" />
            Pegar
          </Button>
        </div>
        
        <div className="flex items-center justify-between gap-4">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onChange(examplePlaylist)}
            className="text-muted-foreground"
          >
            Cargar ejemplo
          </Button>
          
          <Button 
            onClick={onNext} 
            disabled={lineCount === 0}
            className="gap-2"
          >
            Siguiente
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
    </div>
  );
}
