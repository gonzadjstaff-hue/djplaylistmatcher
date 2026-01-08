import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { 
  Check, 
  AlertTriangle, 
  X, 
  Download, 
  Search,
  ChevronDown,
  RefreshCw,
  FileMusic,
  FileText,
  Clock
} from 'lucide-react';
import type { AnalysisResult, MatchResult } from '@/core/types';
import { generateM3U, generateMissingCSV, generateMissingTXT, downloadFile } from '@/core/reporting';
import { cn } from '@/lib/utils';

interface ResultsViewProps {
  result: AnalysisResult;
  onReset: () => void;
}

function ResultItem({ result, showMatch = true }: { result: MatchResult; showMatch?: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  
  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <div className={cn(
          'flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors',
          'hover:bg-muted/50',
          isOpen && 'bg-muted/50'
        )}>
          <div className="flex-1 min-w-0">
            <p className="font-medium truncate">{result.query.original}</p>
            {showMatch && result.match && (
              <p className="text-sm text-muted-foreground truncate">
                → {result.match.artist} - {result.match.title}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 ml-4">
            {result.score > 0 && (
              <Badge 
                variant={result.status === 'sure' ? 'default' : 'secondary'}
                className="text-xs"
              >
                {result.score}%
              </Badge>
            )}
            <ChevronDown className={cn(
              'h-4 w-4 text-muted-foreground transition-transform',
              isOpen && 'rotate-180'
            )} />
          </div>
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="px-3 pb-3 pt-1 space-y-2 text-sm">
          <div className="grid grid-cols-2 gap-2 text-muted-foreground">
            <div>Score Artista: <span className="text-foreground">{result.artistScore}%</span></div>
            <div>Score Título: <span className="text-foreground">{result.titleScore}%</span></div>
          </div>
          {result.matchedTokens.artist.length > 0 && (
            <div className="text-muted-foreground">
              Tokens artista: <span className="text-foreground">{result.matchedTokens.artist.join(', ')}</span>
            </div>
          )}
          {result.matchedTokens.title.length > 0 && (
            <div className="text-muted-foreground">
              Tokens título: <span className="text-foreground">{result.matchedTokens.title.join(', ')}</span>
            </div>
          )}
          {result.match?.path && (
            <div className="text-muted-foreground text-xs truncate">
              Path: <span className="text-foreground">{result.match.path}</span>
            </div>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export function ResultsView({ result, onReset }: ResultsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [includeProbable, setIncludeProbable] = useState(true);
  
  const filterResults = (results: MatchResult[]) => {
    if (!searchQuery) return results;
    const query = searchQuery.toLowerCase();
    return results.filter(r => 
      r.query.original.toLowerCase().includes(query) ||
      r.match?.artist.toLowerCase().includes(query) ||
      r.match?.title.toLowerCase().includes(query)
    );
  };
  
  const handleExportM3U = () => {
    const tracks = includeProbable 
      ? [...result.sure, ...result.probable]
      : result.sure;
    const content = generateM3U(tracks);
    downloadFile(content, 'playlist.m3u', 'audio/x-mpegurl');
  };
  
  const handleExportMissingCSV = () => {
    const content = generateMissingCSV(result.missing);
    downloadFile(content, 'missing.csv', 'text/csv');
  };
  
  const handleExportMissingTXT = () => {
    const content = generateMissingTXT(result.missing);
    downloadFile(content, 'missing.txt', 'text/plain');
  };
  
  const surePercent = Math.round((result.sure.length / result.total) * 100);
  const probablePercent = Math.round((result.probable.length / result.total) * 100);
  const missingPercent = Math.round((result.missing.length / result.total) * 100);

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold">{result.total}</p>
            <p className="text-sm text-muted-foreground">Total</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-green-500/30 bg-green-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              <p className="text-3xl font-bold text-green-500">{result.sure.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Encontradas ({surePercent}%)</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <p className="text-3xl font-bold text-yellow-500">{result.probable.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Probables ({probablePercent}%)</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <X className="h-5 w-5 text-red-500" />
              <p className="text-3xl font-bold text-red-500">{result.missing.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Faltantes ({missingPercent}%)</p>
          </CardContent>
        </Card>
      </div>
      
      {/* Processing time */}
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Clock className="h-4 w-4" />
        Procesado en {Math.round(result.processingTime)}ms
      </div>
      
      {/* Main Results Card */}
      <Card className="glass-card">
        <CardHeader className="pb-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <CardTitle>Resultados</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Buscar..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="sure">
            <TabsList className="grid w-full grid-cols-3 mb-4">
              <TabsTrigger value="sure" className="gap-2">
                <Check className="h-4 w-4" />
                <span className="hidden sm:inline">Encontradas</span>
                <Badge variant="secondary" className="ml-1">{result.sure.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="probable" className="gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="hidden sm:inline">Probables</span>
                <Badge variant="secondary" className="ml-1">{result.probable.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="missing" className="gap-2">
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Faltantes</span>
                <Badge variant="secondary" className="ml-1">{result.missing.length}</Badge>
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="sure" className="max-h-[400px] overflow-y-auto">
              {filterResults(result.sure).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(result.sure).map((r, i) => (
                    <ResultItem key={i} result={r} />
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="probable" className="max-h-[400px] overflow-y-auto">
              {filterResults(result.probable).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(result.probable).map((r, i) => (
                    <ResultItem key={i} result={r} />
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="missing" className="max-h-[400px] overflow-y-auto">
              {filterResults(result.missing).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(result.missing).map((r, i) => (
                    <ResultItem key={i} result={r} showMatch={false} />
                  ))}
                </div>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
      
      {/* Export Panel */}
      <Card className="glass-card">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Download className="h-5 w-5" />
            Exportar
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center justify-between p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center gap-2">
              <Label htmlFor="include-probable">Incluir probables en M3U</Label>
            </div>
            <Switch
              id="include-probable"
              checked={includeProbable}
              onCheckedChange={setIncludeProbable}
            />
          </div>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button 
              variant="outline" 
              onClick={handleExportM3U}
              className="gap-2"
              disabled={result.sure.length === 0 && (!includeProbable || result.probable.length === 0)}
            >
              <FileMusic className="h-4 w-4" />
              M3U Encontradas
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportMissingCSV}
              className="gap-2"
              disabled={result.missing.length === 0}
            >
              <FileText className="h-4 w-4" />
              CSV Faltantes
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportMissingTXT}
              className="gap-2"
              disabled={result.missing.length === 0}
            >
              <FileText className="h-4 w-4" />
              TXT Faltantes
            </Button>
          </div>
        </CardContent>
      </Card>
      
      {/* Reset Button */}
      <div className="flex justify-center">
        <Button variant="outline" onClick={onReset} className="gap-2">
          <RefreshCw className="h-4 w-4" />
          Nueva comparación
        </Button>
      </div>
    </div>
  );
}
