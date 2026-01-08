import { useState, useRef, useCallback } from 'react';
import type { MatchingConfig, AnalysisResult, CSVColumnMapping } from '@/core/types';

// We'll use inline worker to avoid build issues
const workerCode = `
importScripts('https://cdn.jsdelivr.net/npm/fuse.js@7.0.0/dist/fuse.min.js');

${/* Worker logic will be inlined here */''}
`;

interface UseMatcherWorkerReturn {
  isLoading: boolean;
  progress: number;
  error: string | null;
  libraryCount: number;
  result: AnalysisResult | null;
  indexLibrary: (content: string, filename: string, csvMapping?: CSVColumnMapping) => Promise<void>;
  analyze: (playlistText: string, config: MatchingConfig) => Promise<AnalysisResult>;
  reset: () => void;
}

export function useMatcherWorker(): UseMatcherWorkerReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [libraryCount, setLibraryCount] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  
  // Store indexed library in memory (no worker for simplicity)
  const indexedLibraryRef = useRef<any>(null);

  const indexLibrary = useCallback(async (content: string, filename: string, csvMapping?: CSVColumnMapping) => {
    setIsLoading(true);
    setError(null);
    
    try {
      // Dynamic import to avoid bundling issues
      const { parseLibraryFile } = await import('@/core/parsing');
      const { indexLibrary: doIndex } = await import('@/core/matching');
      
      const tracks = parseLibraryFile(content, filename, csvMapping);
      indexedLibraryRef.current = doIndex(tracks);
      setLibraryCount(tracks.length);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse library');
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const analyze = useCallback(async (playlistText: string, config: MatchingConfig): Promise<AnalysisResult> => {
    if (!indexedLibraryRef.current) {
      throw new Error('Library not loaded');
    }
    
    setIsLoading(true);
    setProgress(0);
    setError(null);
    
    try {
      const { parsePlaylistText } = await import('@/core/parsing');
      const { analyzePlaylist } = await import('@/core/matching');
      
      const playlist = parsePlaylistText(playlistText);
      
      // Use setTimeout to allow UI updates
      const analysisResult = await new Promise<AnalysisResult>((resolve) => {
        setTimeout(() => {
          const res = analyzePlaylist(
            playlist,
            indexedLibraryRef.current,
            config,
            (p) => setProgress(p)
          );
          resolve(res);
        }, 50);
      });
      
      setResult(analysisResult);
      return analysisResult;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Analysis failed';
      setError(message);
      throw err;
    } finally {
      setIsLoading(false);
      setProgress(100);
    }
  }, []);

  const reset = useCallback(() => {
    indexedLibraryRef.current = null;
    setLibraryCount(0);
    setResult(null);
    setProgress(0);
    setError(null);
  }, []);

  return {
    isLoading,
    progress,
    error,
    libraryCount,
    result,
    indexLibrary,
    analyze,
    reset,
  };
}
