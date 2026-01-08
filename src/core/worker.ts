// Web Worker for background processing - handles heavy matching operations

import { indexLibrary, analyzePlaylist } from './matching';
import { parsePlaylistText, parseLibraryFile } from './parsing';
import type { LibraryTrack, MatchingConfig, AnalysisResult, CSVColumnMapping } from './types';

export interface WorkerMessage {
  type: 'index' | 'analyze';
  payload: any;
}

export interface WorkerResponse {
  type: 'indexed' | 'progress' | 'result' | 'error';
  payload: any;
}

let indexedLibrary: ReturnType<typeof indexLibrary> | null = null;

self.onmessage = (event: MessageEvent<WorkerMessage>) => {
  const { type, payload } = event.data;

  try {
    switch (type) {
      case 'index': {
        const { content, filename, csvMapping } = payload as {
          content: string;
          filename: string;
          csvMapping?: CSVColumnMapping;
        };
        
        const tracks = parseLibraryFile(content, filename, csvMapping);
        indexedLibrary = indexLibrary(tracks);
        
        self.postMessage({
          type: 'indexed',
          payload: { trackCount: tracks.length },
        } as WorkerResponse);
        break;
      }
      
      case 'analyze': {
        const { playlistText, config } = payload as {
          playlistText: string;
          config: MatchingConfig;
        };
        
        if (!indexedLibrary) {
          throw new Error('Library not indexed yet');
        }
        
        const playlist = parsePlaylistText(playlistText);
        
        const result = analyzePlaylist(
          playlist,
          indexedLibrary,
          config,
          (progress) => {
            self.postMessage({
              type: 'progress',
              payload: { progress },
            } as WorkerResponse);
          }
        );
        
        self.postMessage({
          type: 'result',
          payload: result,
        } as WorkerResponse);
        break;
      }
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      payload: { message: error instanceof Error ? error.message : 'Unknown error' },
    } as WorkerResponse);
  }
};
