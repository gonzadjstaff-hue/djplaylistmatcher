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
  artistNumeric?: string; // Artist with number words converted to digits
  titleNumeric?: string;  // Title with number words converted to digits
  tokens: string[];
  raw: string;
}

export interface SingleMatch {
  track: LibraryTrack;
  score: number;
  artistScore: number;
  titleScore: number;
  matchedTokens: {
    artist: string[];
    title: string[];
  };
  selected: boolean; // Whether this match is selected for export
}

export interface MatchResult {
  query: PlaylistEntry;
  matches: SingleMatch[]; // All matches above threshold, sorted by score
  bestScore: number;
  status: 'sure' | 'probable' | 'missing';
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
