import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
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
  Clock,
  Copy,
  CheckCheck
} from 'lucide-react';
import { toast } from 'sonner';
import type { AnalysisResult, MatchResult, SingleMatch } from '@/core/types';
import { generateM3U, generateMissingCSV, generateMissingTXT, downloadFile } from '@/core/reporting';
import { cn } from '@/lib/utils';

interface ResultsViewProps {
  result: AnalysisResult;
  onReset: () => void;
}

interface ResultItemProps {
  result: MatchResult;
  showMatches?: boolean;
  onMatchToggle?: (matchIndex: number, selected: boolean) => void;
}

function ResultItem({ result, showMatches = true, onMatchToggle }: ResultItemProps) {
  const [isOpen, setIsOpen] = useState(false);
  const bestMatch = result.matches[0];
  const hasMultipleMatches = result.matches.length > 1;
  const selectedCount = result.matches.filter(m => m.selected).length;
  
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
            {showMatches && bestMatch && (
              <p className="text-sm text-muted-foreground truncate">
                → {bestMatch.track.artist} - {bestMatch.track.title}
                {hasMultipleMatches && (
                  <span className="ml-2 text-xs">
                    (+{result.matches.length - 1} más)
                  </span>
                )}
              </p>
            )}
          </div>
          <div className="flex items-center gap-2 ml-4">
            {result.bestScore > 0 && (
              <Badge 
                variant={result.status === 'sure' ? 'default' : 'secondary'}
                className="text-xs"
              >
                {result.bestScore}%
              </Badge>
            )}
            {hasMultipleMatches && (
              <Badge variant="outline" className="text-xs">
                {selectedCount}/{result.matches.length}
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
        <div className="px-3 pb-3 pt-1 space-y-3">
          {showMatches && result.matches.length > 0 ? (
            <div className="space-y-2">
              {result.matches.map((match, idx) => (
                <MatchOption 
                  key={idx} 
                  match={match} 
                  index={idx}
                  onToggle={(selected) => onMatchToggle?.(idx, selected)}
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Sin coincidencias encontradas</p>
          )}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

interface MatchOptionProps {
  match: SingleMatch;
  index: number;
  onToggle: (selected: boolean) => void;
}

function MatchOption({ match, index, onToggle }: MatchOptionProps) {
  const [copied, setCopied] = useState(false);
  
  // Get directory path (without filename) for display
  const getDirectoryPath = (fullPath: string, filename: string) => {
    if (!fullPath || !filename) return fullPath || '';
    const idx = fullPath.lastIndexOf(filename);
    if (idx > 0) {
      return fullPath.substring(0, idx - 1); // -1 to remove trailing slash
    }
    return fullPath;
  };
  
  const filename = match.track.filename || '';
  const directoryPath = match.track.path ? getDirectoryPath(match.track.path, filename) : '';
  
  const handleCopyPath = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!directoryPath) return;
    
    try {
      await navigator.clipboard.writeText(directoryPath);
      setCopied(true);
      toast.success('Ruta copiada al portapapeles');
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      toast.error('Error al copiar la ruta');
    }
  };
  
  return (
    <div className={cn(
      'flex items-start gap-3 p-3 rounded-lg border transition-colors',
      match.selected ? 'bg-primary/5 border-primary/30' : 'bg-muted/30 border-transparent'
    )}>
      <Checkbox 
        checked={match.selected}
        onCheckedChange={(checked) => onToggle(checked === true)}
        className="mt-1"
      />
      <div className="flex-1 min-w-0 space-y-1">
        <div className="flex items-center gap-2">
          <span className="font-medium truncate">
            {match.track.artist} - {match.track.title}
          </span>
          <Badge variant={match.score >= 85 ? 'default' : 'secondary'} className="text-xs shrink-0">
            {match.score}%
          </Badge>
        </div>
        
        {/* Filename prominently displayed */}
        {filename && (
          <div className="flex items-center gap-2 text-sm">
            <FileMusic className="h-3.5 w-3.5 text-primary shrink-0" />
            <span className="font-mono text-foreground break-all">{filename}</span>
          </div>
        )}
        
        <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
          <div>Artista: <span className="text-foreground">{match.artistScore}%</span></div>
          <div>Título: <span className="text-foreground">{match.titleScore}%</span></div>
        </div>
        
        {match.matchedTokens.artist.length > 0 && (
          <div className="text-xs text-muted-foreground">
            Tokens: <span className="text-foreground">
              {[...match.matchedTokens.artist, ...match.matchedTokens.title].join(', ')}
            </span>
          </div>
        )}
        
        {/* Directory path with copy button */}
        {directoryPath && (
          <div 
            className="flex items-center gap-2 text-xs text-muted-foreground group cursor-pointer hover:text-foreground transition-colors"
            onClick={handleCopyPath}
            title="Click para copiar la ruta"
          >
            <span className="select-none">📁</span>
            <span className="font-mono text-muted-foreground/70 group-hover:text-foreground/70 break-all flex-1">
              {directoryPath}
            </span>
            {copied ? (
              <CheckCheck className="h-3.5 w-3.5 text-green-500 shrink-0" />
            ) : (
              <Copy className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function ResultsView({ result, onReset }: ResultsViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [includeProbable, setIncludeProbable] = useState(true);
  const [results, setResults] = useState(result);
  
  const filterResults = (matchResults: MatchResult[]) => {
    if (!searchQuery) return matchResults;
    const query = searchQuery.toLowerCase();
    return matchResults.filter(r => 
      r.query.original.toLowerCase().includes(query) ||
      r.matches.some(m => 
        m.track.artist.toLowerCase().includes(query) ||
        m.track.title.toLowerCase().includes(query)
      )
    );
  };
  
  const handleMatchToggle = (
    category: 'sure' | 'probable' | 'missing',
    resultIndex: number,
    matchIndex: number,
    selected: boolean
  ) => {
    setResults(prev => {
      const newResults = { ...prev };
      const categoryResults = [...prev[category]];
      const result = { ...categoryResults[resultIndex] };
      const matches = [...result.matches];
      matches[matchIndex] = { ...matches[matchIndex], selected };
      result.matches = matches;
      categoryResults[resultIndex] = result;
      newResults[category] = categoryResults;
      return newResults;
    });
  };
  
  const exportFile = (content: string, filename: string, mime: string, emptyMsg: string) => {
    if (!content.trim()) {
      toast({ title: 'Nada para exportar', description: emptyMsg, variant: 'destructive' });
      return;
    }
    const ok = downloadFile(content, filename, mime);
    if (ok) {
      toast({ title: 'Archivo generado', description: filename });
    } else {
      // Fallback: open content in a new tab so it can be saved manually
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(`<pre>${content.replace(/</g, '&lt;')}</pre>`);
        win.document.close();
      }
      toast({
        title: 'Descarga bloqueada',
        description: 'Abrí la app en una pestaña nueva para descargar el archivo.',
        variant: 'destructive',
      });
    }
  };

  const handleExportM3U = () => {
    const tracks = includeProbable 
      ? [...results.sure, ...results.probable]
      : results.sure;
    exportFile(
      generateM3U(tracks),
      'playlist.m3u',
      'audio/x-mpegurl',
      'No hay tracks seleccionados con ruta de archivo (campo "path") en tu biblioteca.'
    );
  };
  
  const handleExportMissingCSV = () => {
    exportFile(generateMissingCSV(results.missing), 'missing.csv', 'text/csv', 'No hay tracks faltantes.');
  };
  
  const handleExportMissingTXT = () => {
    exportFile(generateMissingTXT(results.missing), 'missing.txt', 'text/plain', 'No hay tracks faltantes.');
  };

  
  // Count total selected matches
  const countSelected = (matchResults: MatchResult[]) => {
    return matchResults.reduce((acc, r) => acc + r.matches.filter(m => m.selected).length, 0);
  };
  
  const sureSelected = countSelected(results.sure);
  const probableSelected = countSelected(results.probable);
  
  const surePercent = Math.round((results.sure.length / results.total) * 100);
  const probablePercent = Math.round((results.probable.length / results.total) * 100);
  const missingPercent = Math.round((results.missing.length / results.total) * 100);

  return (
    <div className="space-y-6">
      {/* Stats Header */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="glass-card">
          <CardContent className="p-4 text-center">
            <p className="text-3xl font-bold">{results.total}</p>
            <p className="text-sm text-muted-foreground">Total</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-green-500/30 bg-green-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <Check className="h-5 w-5 text-green-500" />
              <p className="text-3xl font-bold text-green-500">{results.sure.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Encontradas ({surePercent}%)</p>
            <p className="text-xs text-green-500/70">{sureSelected} seleccionadas</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-yellow-500/30 bg-yellow-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <AlertTriangle className="h-5 w-5 text-yellow-500" />
              <p className="text-3xl font-bold text-yellow-500">{results.probable.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Probables ({probablePercent}%)</p>
            <p className="text-xs text-yellow-500/70">{probableSelected} seleccionadas</p>
          </CardContent>
        </Card>
        <Card className="glass-card border-red-500/30 bg-red-500/5">
          <CardContent className="p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <X className="h-5 w-5 text-red-500" />
              <p className="text-3xl font-bold text-red-500">{results.missing.length}</p>
            </div>
            <p className="text-sm text-muted-foreground">Faltantes ({missingPercent}%)</p>
          </CardContent>
        </Card>
      </div>
      
      {/* Processing time */}
      <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
        <Clock className="h-4 w-4" />
        Procesado en {Math.round(results.processingTime)}ms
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
                <Badge variant="secondary" className="ml-1">{results.sure.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="probable" className="gap-2">
                <AlertTriangle className="h-4 w-4" />
                <span className="hidden sm:inline">Probables</span>
                <Badge variant="secondary" className="ml-1">{results.probable.length}</Badge>
              </TabsTrigger>
              <TabsTrigger value="missing" className="gap-2">
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Faltantes</span>
                <Badge variant="secondary" className="ml-1">{results.missing.length}</Badge>
              </TabsTrigger>
            </TabsList>
            
            <TabsContent value="sure" className="max-h-[400px] overflow-y-auto">
              {filterResults(results.sure).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(results.sure).map((r, i) => (
                    <ResultItem 
                      key={i} 
                      result={r}
                      onMatchToggle={(matchIdx, selected) => 
                        handleMatchToggle('sure', results.sure.indexOf(r), matchIdx, selected)
                      }
                    />
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="probable" className="max-h-[400px] overflow-y-auto">
              {filterResults(results.probable).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(results.probable).map((r, i) => (
                    <ResultItem 
                      key={i} 
                      result={r}
                      onMatchToggle={(matchIdx, selected) => 
                        handleMatchToggle('probable', results.probable.indexOf(r), matchIdx, selected)
                      }
                    />
                  ))}
                </div>
              )}
            </TabsContent>
            
            <TabsContent value="missing" className="max-h-[400px] overflow-y-auto">
              {filterResults(results.missing).length === 0 ? (
                <p className="text-center text-muted-foreground py-8">No hay resultados</p>
              ) : (
                <div className="space-y-1">
                  {filterResults(results.missing).map((r, i) => (
                    <ResultItem 
                      key={i} 
                      result={r} 
                      showMatches={false}
                    />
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
          
          <p className="text-sm text-muted-foreground">
            Se exportarán {includeProbable ? sureSelected + probableSelected : sureSelected} tracks seleccionados
          </p>
          
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Button 
              variant="outline" 
              onClick={handleExportM3U}
              className="gap-2"
              disabled={(sureSelected === 0 && (!includeProbable || probableSelected === 0))}
            >
              <FileMusic className="h-4 w-4" />
              M3U Encontradas
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportMissingCSV}
              className="gap-2"
              disabled={results.missing.length === 0}
            >
              <FileText className="h-4 w-4" />
              CSV Faltantes
            </Button>
            <Button 
              variant="outline" 
              onClick={handleExportMissingTXT}
              className="gap-2"
              disabled={results.missing.length === 0}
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
