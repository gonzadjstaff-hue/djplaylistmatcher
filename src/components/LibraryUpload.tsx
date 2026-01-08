import { useState, useCallback } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { 
  Upload, 
  FileJson, 
  FileSpreadsheet, 
  ArrowRight, 
  ArrowLeft,
  Check,
  AlertCircle,
  Database
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface LibraryUploadProps {
  onLibraryLoaded: (content: string, filename: string) => Promise<void>;
  libraryCount: number;
  isLoading: boolean;
  error: string | null;
  progress?: number;
  onNext: () => void;
  onBack: () => void;
}

export function LibraryUpload({ 
  onLibraryLoaded, 
  libraryCount, 
  isLoading, 
  error,
  progress = 0,
  onNext,
  onBack 
}: LibraryUploadProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleFile = useCallback(async (file: File) => {
    setFileName(file.name);
    const content = await file.text();
    await onLibraryLoaded(content, file.name);
  }, [onLibraryLoaded]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith('.json') || file.name.endsWith('.csv'))) {
      handleFile(file);
    }
  }, [handleFile]);

  const handleFileInput = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFile(file);
    }
  }, [handleFile]);

  return (
    <Card className="glass-card">
      <CardHeader>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
              <Database className="h-5 w-5 text-primary" />
            </div>
            <div>
              <CardTitle className="text-xl">Tu Biblioteca</CardTitle>
              <CardDescription>Sube tu archivo CSV o JSON</CardDescription>
            </div>
          </div>
          {libraryCount > 0 && (
            <Badge variant="secondary" className="text-base px-3 py-1">
              <Check className="h-4 w-4 mr-1" />
              {libraryCount.toLocaleString()} tracks
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div
          className={cn(
            'relative rounded-xl border-2 border-dashed p-8 transition-all text-center',
            isDragging && 'border-primary bg-primary/5',
            !isDragging && 'border-muted-foreground/25 hover:border-muted-foreground/50',
            libraryCount > 0 && 'border-primary/50 bg-primary/5'
          )}
          onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input
            type="file"
            accept=".json,.csv"
            onChange={handleFileInput}
            className="absolute inset-0 cursor-pointer opacity-0"
          />
          
          <div className="flex flex-col items-center gap-3">
          {isLoading ? (
              <>
                <div className="animate-pulse">
                  <Upload className="h-10 w-10 text-primary" />
                </div>
                <p className="text-sm text-muted-foreground">
                  {progress < 20 ? 'Parseando archivo...' : 
                   progress < 80 ? 'Normalizando canciones...' : 
                   'Indexando biblioteca...'}
                </p>
                <Progress value={progress} className="w-48" />
                <p className="text-xs text-muted-foreground">{Math.round(progress)}%</p>
              </>
            ) : libraryCount > 0 ? (
              <>
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/20">
                  <Check className="h-6 w-6 text-primary" />
                </div>
                <p className="font-medium">{fileName}</p>
                <p className="text-sm text-muted-foreground">
                  {libraryCount.toLocaleString()} canciones cargadas
                </p>
                <Button variant="ghost" size="sm" className="mt-2">
                  Cambiar archivo
                </Button>
              </>
            ) : (
              <>
                <Upload className="h-10 w-10 text-muted-foreground" />
                <div>
                  <p className="font-medium">Arrastra tu archivo aquí</p>
                  <p className="text-sm text-muted-foreground">o haz clic para seleccionar</p>
                </div>
                <div className="flex gap-2 mt-2">
                  <Badge variant="outline" className="gap-1">
                    <FileJson className="h-3 w-3" />
                    JSON
                  </Badge>
                  <Badge variant="outline" className="gap-1">
                    <FileSpreadsheet className="h-3 w-3" />
                    CSV
                  </Badge>
                </div>
              </>
            )}
          </div>
        </div>
        
        {error && (
          <div className="flex items-center gap-2 text-destructive text-sm">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
        
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={onBack} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Atrás
          </Button>
          
          <Button 
            onClick={onNext} 
            disabled={libraryCount === 0}
            className="gap-2"
          >
            Siguiente
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
