// Core types for DJ Playlist Matcher - Pure TypeScript, no React

export interface LibraryTrack {
  artist: string;
  title: string;
  path?: string;
  filename?: string;
  // Additional metadata
  album?: string;
  genre?: string;
  bpm?: number;
}

export interface PlaylistEntry {
  original: string;
  normalized?: NormalizedTrack;
}

export interface NormalizedTrack {
  artist: string;
  title: string;
  tokens: string[];
  raw: string;
}

export interface MatchResult {
  query: PlaylistEntry;
  match: LibraryTrack | null;
  score: number;
  status: 'sure' | 'probable' | 'missing';
  artistScore: number;
  titleScore: number;
  matchedTokens: {
    artist: string[];
    title: string[];
  };
}

export interface MatchingConfig {
  sureThreshold: number;      // default 85
  probableThreshold: number;  // default 70
  artistWeight: number;       // default 0.4
  titleWeight: number;        // default 0.6
  strictMode: boolean;        // exact matching only
}

export interface AnalysisResult {
  total: number;
  sure: MatchResult[];
  probable: MatchResult[];
  missing: MatchResult[];
  processingTime: number;
}

export interface CSVColumnMapping {
  artist: string;
  title: string;
  path?: string;
  filename?: string;
}

export type ExportFormat = 'm3u' | 'csv' | 'txt';
