import { Music2, HelpCircle } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export function Header() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-border/40 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-16 items-center justify-between px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Music2 className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold tracking-tight">DJ Playlist Matcher</h1>
            <p className="text-xs text-muted-foreground">Compara playlists con tu biblioteca</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          <Dialog>
            <DialogTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full">
                <HelpCircle className="h-5 w-5" />
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>Cómo usar DJ Playlist Matcher</DialogTitle>
                <DialogDescription>
                  Guía rápida para empezar
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <section>
                  <h3 className="font-semibold mb-2">1. Prepara tu biblioteca</h3>
                  <p className="text-muted-foreground">
                    Exporta tu biblioteca a CSV o JSON con columnas: artist, title, path (opcional).
                    El path es necesario para generar archivos M3U.
                  </p>
                </section>
                
                <section>
                  <h3 className="font-semibold mb-2">2. Pega la playlist del cliente</h3>
                  <p className="text-muted-foreground">
                    Una canción por línea. Acepta formatos como "Artista - Título",
                    "Título - Artista", o incluso nombres de DJ con remixes.
                  </p>
                </section>
                
                <section>
                  <h3 className="font-semibold mb-2">3. Analiza y exporta</h3>
                  <p className="text-muted-foreground">
                    Revisa los resultados, ajusta umbrales si es necesario,
                    y exporta M3U de encontradas o lista de faltantes.
                  </p>
                </section>
                
                <section>
                  <h3 className="font-semibold mb-2">Formato CSV ejemplo</h3>
                  <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto">
{`artist,title,path
"Daddy Yankee","Gasolina","/music/reggaeton/gasolina.mp3"
"Bad Bunny","Titi Me Pregunto","/music/reggaeton/titi.mp3"`}
                  </pre>
                </section>
                
                <section>
                  <h3 className="font-semibold mb-2">Formato JSON ejemplo</h3>
                  <pre className="bg-muted p-3 rounded-lg text-xs overflow-x-auto">
{`[
  {
    "artist": "Daddy Yankee",
    "title": "Gasolina",
    "path": "/music/reggaeton/gasolina.mp3"
  }
]`}
                  </pre>
                </section>
                
                <section>
                  <h3 className="font-semibold mb-2">Uso del M3U</h3>
                  <p className="text-muted-foreground">
                    El archivo M3U generado funciona con VirtualDJ, Rekordbox,
                    y la mayoría de reproductores. Asegúrate de que los paths
                    en tu CSV/JSON coincidan con la ubicación real de tus archivos.
                  </p>
                </section>
              </div>
            </DialogContent>
          </Dialog>
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
