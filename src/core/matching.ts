// Intelligent matching algorithm for DJ tracks - Pure TypeScript

import Fuse from 'fuse.js';
import type { LibraryTrack, PlaylistEntry, MatchResult, MatchingConfig, AnalysisResult } from './types';
import { normalizeLibraryTrack, extractTokens, removeAccents } from './normalize';

const DEFAULT_CONFIG: MatchingConfig = {
  sureThreshold: 85,
  probableThreshold: 70,
  artistWeight: 0.4,
  titleWeight: 0.6,
  strictMode: false,
};

interface IndexedLibrary {
  tracks: LibraryTrack[];
  artistFuse: Fuse<{ artist: string; index: number }>;
  titleFuse: Fuse<{ title: string; index: number }>;
  normalizedTracks: Array<{ artist: string; title: string; tokens: string[] }>;
}

/**
 * Create an indexed structure for fast searching
 */
export function indexLibrary(tracks: LibraryTrack[]): IndexedLibrary {
  const normalizedTracks = tracks.map(t => normalizeLibraryTrack(t));
  
  const artistData = normalizedTracks.map((t, index) => ({ artist: t.artist, index }));
  const titleData = normalizedTracks.map((t, index) => ({ title: t.title, index }));
  
  const artistFuse = new Fuse(artistData, {
    keys: ['artist'],
    threshold: 0.4,
    includeScore: true,
    ignoreLocation: true,
  });
  
  const titleFuse = new Fuse(titleData, {
    keys: ['title'],
    threshold: 0.4,
    includeScore: true,
    ignoreLocation: true,
  });
  
  return {
    tracks,
    artistFuse,
    titleFuse,
    normalizedTracks,
  };
}

/**
 * Calculate string similarity (0-100)
 */
function stringSimilarity(a: string, b: string): number {
  if (a === b) return 100;
  if (!a || !b) return 0;
  
  const longer = a.length > b.length ? a : b;
  const shorter = a.length > b.length ? b : a;
  
  if (longer.length === 0) return 100;
  
  // Check if one contains the other
  if (longer.includes(shorter)) {
    return (shorter.length / longer.length) * 100;
  }
  
  // Levenshtein distance based similarity
  const editDistance = levenshteinDistance(a, b);
  return Math.max(0, (1 - editDistance / longer.length) * 100);
}

function levenshteinDistance(a: string, b: string): number {
  const matrix: number[][] = [];
  
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) === a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        );
      }
    }
  }
  
  return matrix[b.length][a.length];
}

/**
 * Calculate token overlap score
 */
function tokenOverlapScore(queryTokens: string[], targetTokens: string[]): { score: number; matched: string[] } {
  if (queryTokens.length === 0 || targetTokens.length === 0) {
    return { score: 0, matched: [] };
  }
  
  const matched: string[] = [];
  let totalScore = 0;
  
  for (const qt of queryTokens) {
    let bestMatch = 0;
    let bestToken = '';
    
    for (const tt of targetTokens) {
      const sim = stringSimilarity(qt, tt);
      if (sim > bestMatch) {
        bestMatch = sim;
        bestToken = tt;
      }
    }
    
    if (bestMatch > 60) {
      matched.push(bestToken);
      totalScore += bestMatch;
    }
  }
  
  const avgScore = queryTokens.length > 0 ? totalScore / queryTokens.length : 0;
  return { score: avgScore, matched };
}

/**
 * Find best match for a single playlist entry
 */
export function findBestMatch(
  entry: PlaylistEntry,
  library: IndexedLibrary,
  config: MatchingConfig = DEFAULT_CONFIG
): MatchResult {
  const normalized = entry.normalized;
  
  if (!normalized || (!normalized.artist && !normalized.title && normalized.tokens.length === 0)) {
    return {
      query: entry,
      match: null,
      score: 0,
      status: 'missing',
      artistScore: 0,
      titleScore: 0,
      matchedTokens: { artist: [], title: [] },
    };
  }
  
  let bestMatch: LibraryTrack | null = null;
  let bestScore = 0;
  let bestArtistScore = 0;
  let bestTitleScore = 0;
  let bestMatchedTokens = { artist: [] as string[], title: [] as string[] };
  
  // Strategy 1: Direct artist + title matching using Fuse (only if we have artist)
  if (normalized.artist) {
    const artistResults = library.artistFuse.search(normalized.artist, { limit: 10 });
    
    for (const result of artistResults) {
      const idx = result.item.index;
      const track = library.tracks[idx];
      const normTrack = library.normalizedTracks[idx];
      
      // Calculate artist score from Fuse result
      const artistScore = (1 - (result.score || 0)) * 100;
      
      // Calculate title score
      let titleScore = 0;
      if (normalized.title) {
        titleScore = stringSimilarity(normalized.title, normTrack.title);
      }
      
      const combinedScore = artistScore * config.artistWeight + titleScore * config.titleWeight;
      
      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestMatch = track;
        bestArtistScore = artistScore;
        bestTitleScore = titleScore;
        bestMatchedTokens = { 
          artist: [normTrack.artist], 
          title: titleScore > 50 ? [normTrack.title] : [] 
        };
      }
    }
  }
  
  // Strategy 2: Title-first matching (for cases where artist is missing or wrong)
  if (normalized.title) {
    const titleResults = library.titleFuse.search(normalized.title, { limit: 10 });
    
    for (const result of titleResults) {
      const idx = result.item.index;
      const track = library.tracks[idx];
      const normTrack = library.normalizedTracks[idx];
      
      const titleScore = (1 - (result.score || 0)) * 100;
      
      // Check if any query token matches the artist
      let artistScore = 0;
      if (normalized.artist) {
        artistScore = stringSimilarity(normalized.artist, normTrack.artist);
      } else {
        // Try to find artist in tokens
        const artistTokens = extractTokens(normTrack.artist);
        const overlap = tokenOverlapScore(normalized.tokens, artistTokens);
        artistScore = overlap.score;
      }
      
      const combinedScore = artistScore * config.artistWeight + titleScore * config.titleWeight;
      
      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestMatch = track;
        bestArtistScore = artistScore;
        bestTitleScore = titleScore;
        bestMatchedTokens = { 
          artist: artistScore > 50 ? [normTrack.artist] : [], 
          title: [normTrack.title] 
        };
      }
    }
  }
  
  // Strategy 3: Token-based matching - ALWAYS run when no artist (like YouTube without separator)
  // or when we haven't found a good match yet
  const shouldUseTokenMatching = !normalized.artist || bestScore < config.sureThreshold;
  
  if (normalized.tokens.length > 0 && shouldUseTokenMatching) {
    for (let i = 0; i < library.tracks.length; i++) {
      const track = library.tracks[i];
      const normTrack = library.normalizedTracks[i];
      
      const artistTokens = extractTokens(normTrack.artist);
      const titleTokens = extractTokens(normTrack.title);
      const allTargetTokens = [...artistTokens, ...titleTokens];
      
      // For entries without artist, check if query tokens match BOTH artist and title in library
      const artistOverlap = tokenOverlapScore(normalized.tokens, artistTokens);
      const titleOverlap = tokenOverlapScore(normalized.tokens, titleTokens);
      
      // Special handling for no-separator entries (like "Feid Fuera" or "Duki Diganle")
      // We need BOTH artist AND title tokens to match from the query
      let combinedScore: number;
      if (!normalized.artist && artistOverlap.matched.length > 0 && titleOverlap.matched.length > 0) {
        // Both artist and title found in tokens - this is a strong match
        combinedScore = (artistOverlap.score * config.artistWeight + titleOverlap.score * config.titleWeight) * 1.2;
      } else {
        combinedScore = artistOverlap.score * config.artistWeight + titleOverlap.score * config.titleWeight;
      }
      
      if (combinedScore > bestScore) {
        bestScore = combinedScore;
        bestMatch = track;
        bestArtistScore = artistOverlap.score;
        bestTitleScore = titleOverlap.score;
        bestMatchedTokens = {
          artist: artistOverlap.matched,
          title: titleOverlap.matched,
        };
      }
    }
  }
  
  // Determine status
  let status: 'sure' | 'probable' | 'missing' = 'missing';
  if (bestScore >= config.sureThreshold) {
    status = 'sure';
  } else if (bestScore >= config.probableThreshold) {
    status = 'probable';
  }
  
  // In strict mode, downgrade probables to missing
  if (config.strictMode && status === 'probable') {
    status = 'missing';
  }
  
  return {
    query: entry,
    match: bestMatch,
    score: Math.round(bestScore),
    status,
    artistScore: Math.round(bestArtistScore),
    titleScore: Math.round(bestTitleScore),
    matchedTokens: bestMatchedTokens,
  };
}

/**
 * Analyze entire playlist against library
 */
export function analyzePlaylist(
  playlist: PlaylistEntry[],
  library: IndexedLibrary,
  config: MatchingConfig = DEFAULT_CONFIG,
  onProgress?: (progress: number) => void
): AnalysisResult {
  const startTime = performance.now();
  
  const sure: MatchResult[] = [];
  const probable: MatchResult[] = [];
  const missing: MatchResult[] = [];
  
  for (let i = 0; i < playlist.length; i++) {
    const result = findBestMatch(playlist[i], library, config);
    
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
    
    if (onProgress) {
      onProgress(((i + 1) / playlist.length) * 100);
    }
  }
  
  const endTime = performance.now();
  
  return {
    total: playlist.length,
    sure,
    probable,
    missing,
    processingTime: endTime - startTime,
  };
}
