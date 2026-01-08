import { useState, useRef, useCallback } from 'react';
import type { MatchingConfig, AnalysisResult, CSVColumnMapping, LibraryTrack } from '@/core/types';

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

// Process in chunks to avoid blocking UI
async function processInChunks<T, R>(
  items: T[],
  processor: (item: T) => R,
  chunkSize: number = 500,
  onProgress?: (progress: number) => void
): Promise<R[]> {
  const results: R[] = [];
  
  for (let i = 0; i < items.length; i += chunkSize) {
    const chunk = items.slice(i, i + chunkSize);
    
    // Process chunk
    for (const item of chunk) {
      results.push(processor(item));
    }
    
    // Report progress
    if (onProgress) {
      onProgress((i + chunk.length) / items.length * 100);
    }
    
    // Yield to UI thread
    await new Promise(resolve => setTimeout(resolve, 0));
  }
  
  return results;
}

export function useMatcherWorker(): UseMatcherWorkerReturn {
  const [isLoading, setIsLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [libraryCount, setLibraryCount] = useState(0);
  const [result, setResult] = useState<AnalysisResult | null>(null);
  
  // Store indexed library in memory
  const indexedLibraryRef = useRef<any>(null);
  const libraryTracksRef = useRef<LibraryTrack[]>([]);

  const indexLibrary = useCallback(async (content: string, filename: string, csvMapping?: CSVColumnMapping) => {
    setIsLoading(true);
    setError(null);
    setProgress(0);
    
    try {
      const { parseLibraryFile } = await import('@/core/parsing');
      const { indexLibrary: doIndex } = await import('@/core/matching');
      const { normalizeLibraryTrack } = await import('@/core/normalize');
      
      // Parse in chunks for large files
      setProgress(5);
      await new Promise(resolve => setTimeout(resolve, 0));
      
      const tracks = parseLibraryFile(content, filename, csvMapping);
      libraryTracksRef.current = tracks;
      setLibraryCount(tracks.length);
      setProgress(20);
      
      // For very large libraries, normalize in chunks
      if (tracks.length > 5000) {
        const normalizedTracks = await processInChunks(
          tracks,
          (t) => normalizeLibraryTrack(t),
          1000,
          (p) => setProgress(20 + p * 0.6) // 20-80%
        );
        
        // Build Fuse indexes in next tick
        await new Promise(resolve => setTimeout(resolve, 0));
        setProgress(85);
        
        // Import Fuse and build indexes
        const Fuse = (await import('fuse.js')).default;
        
        const artistData = normalizedTracks.map((t, index) => ({ artist: t.artist, index }));
        const titleData = normalizedTracks.map((t, index) => ({ title: t.title, index }));
        
        await new Promise(resolve => setTimeout(resolve, 0));
        setProgress(90);
        
        const artistFuse = new Fuse(artistData, {
          keys: ['artist'],
          threshold: 0.4,
          includeScore: true,
          ignoreLocation: true,
        });
        
        await new Promise(resolve => setTimeout(resolve, 0));
        setProgress(95);
        
        const titleFuse = new Fuse(titleData, {
          keys: ['title'],
          threshold: 0.4,
          includeScore: true,
          ignoreLocation: true,
        });
        
        indexedLibraryRef.current = {
          tracks,
          artistFuse,
          titleFuse,
          normalizedTracks,
        };
      } else {
        // For smaller libraries, use regular indexing
        indexedLibraryRef.current = doIndex(tracks);
      }
      
      setProgress(100);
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
      const { findAllMatches } = await import('@/core/matching');
      
      const playlist = parsePlaylistText(playlistText);
      
      const startTime = performance.now();
      const sure: any[] = [];
      const probable: any[] = [];
      const missing: any[] = [];
      
      // Process playlist in chunks
      for (let i = 0; i < playlist.length; i++) {
        const result = findAllMatches(playlist[i], indexedLibraryRef.current, config);
        
        switch (result.status) {
          case 'sure':
            sure.push(result);
            break;
          case 'probable':
            probable.push(result);
            break;
          case 'missing':
            missing.push(result);
            break;
        }
        
        // Update progress every 5 items or at the end
        if (i % 5 === 0 || i === playlist.length - 1) {
          setProgress(((i + 1) / playlist.length) * 100);
          await new Promise(resolve => setTimeout(resolve, 0));
        }
      }
      
      const endTime = performance.now();
      
      const analysisResult: AnalysisResult = {
        total: playlist.length,
        sure,
        probable,
        missing,
        processingTime: endTime - startTime,
      };
      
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
    libraryTracksRef.current = [];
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
