import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Play, Settings2 } from 'lucide-react';
import type { MatchingConfig as MatchingConfigType } from '@/core/types';

interface MatchingConfigProps {
  config: MatchingConfigType;
  onChange: (config: MatchingConfigType) => void;
  onAnalyze: () => void;
  onBack: () => void;
  isLoading: boolean;
  playlistCount: number;
  libraryCount: number;
}

export function MatchingConfig({
  config,
  onChange,
  onAnalyze,
  onBack,
  isLoading,
  playlistCount,
  libraryCount,
}: MatchingConfigProps) {
  return (
    <Card className="glass-card">
      <CardHeader>
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <Settings2 className="h-5 w-5 text-primary" />
          </div>
          <div>
            <CardTitle className="text-xl">Configuración</CardTitle>
            <CardDescription>Ajusta los parámetros de búsqueda</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap gap-3 p-4 bg-muted/50 rounded-lg">
          <Badge variant="outline" className="text-sm">
            📋 {playlistCount} canciones en playlist
          </Badge>
          <Badge variant="outline" className="text-sm">
            💿 {libraryCount.toLocaleString()} tracks en biblioteca
          </Badge>
        </div>
        
        <div className="space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Umbral "Seguro"</Label>
              <Badge variant="secondary">{config.sureThreshold}%</Badge>
            </div>
            <Slider
              value={[config.sureThreshold]}
              onValueChange={([v]) => onChange({ ...config, sureThreshold: v })}
              min={50}
              max={100}
              step={5}
            />
            <p className="text-xs text-muted-foreground">
              Canciones con score ≥ {config.sureThreshold}% se marcan como encontradas
            </p>
          </div>
          
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label>Umbral "Probable"</Label>
              <Badge variant="secondary">{config.probableThreshold}%</Badge>
            </div>
            <Slider
              value={[config.probableThreshold]}
              onValueChange={([v]) => onChange({ ...config, probableThreshold: v })}
              min={30}
              max={config.sureThreshold - 5}
              step={5}
            />
            <p className="text-xs text-muted-foreground">
              Canciones con score entre {config.probableThreshold}% y {config.sureThreshold - 1}% requieren revisión
            </p>
          </div>
          
          <div className="flex items-center justify-between p-4 bg-muted/30 rounded-lg">
            <div className="space-y-1">
              <Label>Modo Estricto</Label>
              <p className="text-xs text-muted-foreground">
                Solo acepta matches exactos (ignora probables)
              </p>
            </div>
            <Switch
              checked={config.strictMode}
              onCheckedChange={(checked) => onChange({ ...config, strictMode: checked })}
            />
          </div>
        </div>
        
        <div className="flex items-center justify-between pt-4">
          <Button variant="ghost" onClick={onBack} className="gap-2">
            <ArrowLeft className="h-4 w-4" />
            Atrás
          </Button>
          
          <Button 
            onClick={onAnalyze}
            disabled={isLoading}
            size="lg"
            className="gap-2 px-8"
          >
            {isLoading ? (
              <>
                <div className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Analizando...
              </>
            ) : (
              <>
                <Play className="h-4 w-4" />
                Analizar
              </>
            )}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
