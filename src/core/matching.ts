// Intelligent matching algorithm for DJ tracks - Pure TypeScript

import Fuse from 'fuse.js';
import type { LibraryTrack, PlaylistEntry, MatchResult, MatchingConfig, AnalysisResult, SingleMatch, NormalizedTrack } from './types';
import { normalizeLibraryTrack, extractTokens, convertNumberWords } from './normalize';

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
  artistNumericFuse: Fuse<{ artist: string; index: number }>;
  titleNumericFuse: Fuse<{ title: string; index: number }>;
  normalizedTracks: NormalizedTrack[];
}

/**
 * Create an indexed structure for fast searching
 */
export function indexLibrary(tracks: LibraryTrack[]): IndexedLibrary {
  const normalizedTracks = tracks.map(t => normalizeLibraryTrack(t));
  
  const artistData = normalizedTracks.map((t, index) => ({ artist: t.artist, index }));
  const titleData = normalizedTracks.map((t, index) => ({ title: t.title, index }));
  
  // Also create numeric variant indexes for matching "ocho cuarenta" with "840"
  const artistNumericData = normalizedTracks.map((t, index) => ({ 
    artist: t.artistNumeric || t.artist, 
    index 
  }));
  const titleNumericData = normalizedTracks.map((t, index) => ({ 
    title: t.titleNumeric || t.title, 
    index 
  }));
  
  const fuseOptions = {
    threshold: 0.4,
    includeScore: true,
    ignoreLocation: true,
  };
  
  const artistFuse = new Fuse(artistData, { ...fuseOptions, keys: ['artist'] });
  const titleFuse = new Fuse(titleData, { ...fuseOptions, keys: ['title'] });
  const artistNumericFuse = new Fuse(artistNumericData, { ...fuseOptions, keys: ['artist'] });
  const titleNumericFuse = new Fuse(titleNumericData, { ...fuseOptions, keys: ['title'] });
  
  return {
    tracks,
    artistFuse,
    titleFuse,
    artistNumericFuse,
    titleNumericFuse,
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
 * Find ALL matches above the probable threshold for a single playlist entry
 */
export function findAllMatches(
  entry: PlaylistEntry,
  library: IndexedLibrary,
  config: MatchingConfig = DEFAULT_CONFIG
): MatchResult {
  const normalized = entry.normalized;
  
  if (!normalized || (!normalized.artist && !normalized.title && normalized.tokens.length === 0)) {
    return {
      query: entry,
      matches: [],
      bestScore: 0,
      status: 'missing',
    };
  }
  
  // Map to store unique matches by track index
  const matchMap = new Map<number, {
    score: number;
    artistScore: number;
    titleScore: number;
    matchedTokens: { artist: string[]; title: string[] };
  }>();
  
  const updateMatch = (
    idx: number,
    score: number,
    artistScore: number,
    titleScore: number,
    matchedTokens: { artist: string[]; title: string[] }
  ) => {
    const existing = matchMap.get(idx);
    if (!existing || score > existing.score) {
      matchMap.set(idx, { score, artistScore, titleScore, matchedTokens });
    }
  };
  
  // Strategy 1: Direct artist + title matching using Fuse (only if we have artist)
  if (normalized.artist) {
    // Search both regular and numeric variants
    const artistNumeric = convertNumberWords(normalized.artist);
    const artistResults = library.artistFuse.search(normalized.artist, { limit: 20 });
    const artistNumericResults = artistNumeric !== normalized.artist 
      ? library.artistNumericFuse.search(artistNumeric, { limit: 20 })
      : [];
    
    const allArtistResults = [...artistResults, ...artistNumericResults];
    const seenArtistIdx = new Set<number>();
    
    for (const result of allArtistResults) {
      const idx = result.item.index;
      if (seenArtistIdx.has(idx)) continue;
      seenArtistIdx.add(idx);
      
      const normTrack = library.normalizedTracks[idx];
      
      const artistScore = (1 - (result.score || 0)) * 100;
      
      let titleScore = 0;
      if (normalized.title) {
        // Compare both regular and numeric versions, take the best
        const titleNumeric = convertNumberWords(normalized.title);
        const regularScore = stringSimilarity(normalized.title, normTrack.title);
        const numericScore = normTrack.titleNumeric 
          ? stringSimilarity(titleNumeric, normTrack.titleNumeric)
          : 0;
        titleScore = Math.max(regularScore, numericScore);
      }
      
      const combinedScore = artistScore * config.artistWeight + titleScore * config.titleWeight;
      
      if (combinedScore >= config.probableThreshold) {
        updateMatch(idx, combinedScore, artistScore, titleScore, {
          artist: [normTrack.artist],
          title: titleScore > 50 ? [normTrack.title] : []
        });
      }
    }
  }
  
  // Strategy 2: Title-first matching
  if (normalized.title) {
    // Search both regular and numeric variants
    const titleNumeric = convertNumberWords(normalized.title);
    const titleResults = library.titleFuse.search(normalized.title, { limit: 20 });
    const titleNumericResults = titleNumeric !== normalized.title 
      ? library.titleNumericFuse.search(titleNumeric, { limit: 20 })
      : [];
    
    const allTitleResults = [...titleResults, ...titleNumericResults];
    const seenTitleIdx = new Set<number>();
    
    for (const result of allTitleResults) {
      const idx = result.item.index;
      if (seenTitleIdx.has(idx)) continue;
      seenTitleIdx.add(idx);
      
      const normTrack = library.normalizedTracks[idx];
      
      const titleScore = (1 - (result.score || 0)) * 100;
      
      let artistScore = 0;
      if (normalized.artist) {
        // Compare both regular and numeric versions, take the best
        const artistNumeric = convertNumberWords(normalized.artist);
        const regularScore = stringSimilarity(normalized.artist, normTrack.artist);
        const numericScore = normTrack.artistNumeric 
          ? stringSimilarity(artistNumeric, normTrack.artistNumeric)
          : 0;
        artistScore = Math.max(regularScore, numericScore);
      } else {
        const artistTokens = extractTokens(normTrack.artist);
        const overlap = tokenOverlapScore(normalized.tokens, artistTokens);
        artistScore = overlap.score;
      }
      
      const combinedScore = artistScore * config.artistWeight + titleScore * config.titleWeight;
      
      if (combinedScore >= config.probableThreshold) {
        updateMatch(idx, combinedScore, artistScore, titleScore, {
          artist: artistScore > 50 ? [normTrack.artist] : [],
          title: [normTrack.title]
        });
      }
    }
  }
  
  // Strategy 3: Token-based matching
  const shouldUseTokenMatching = !normalized.artist || matchMap.size < 3;
  
  if (normalized.tokens.length > 0 && shouldUseTokenMatching) {
    for (let i = 0; i < library.tracks.length; i++) {
      const normTrack = library.normalizedTracks[i];
      
      const artistTokens = extractTokens(normTrack.artist);
      const titleTokens = extractTokens(normTrack.title);
      
      const artistOverlap = tokenOverlapScore(normalized.tokens, artistTokens);
      const titleOverlap = tokenOverlapScore(normalized.tokens, titleTokens);
      
      let combinedScore: number;
      if (!normalized.artist && artistOverlap.matched.length > 0 && titleOverlap.matched.length > 0) {
        combinedScore = (artistOverlap.score * config.artistWeight + titleOverlap.score * config.titleWeight) * 1.2;
      } else {
        combinedScore = artistOverlap.score * config.artistWeight + titleOverlap.score * config.titleWeight;
      }
      
      if (combinedScore >= config.probableThreshold) {
        updateMatch(i, combinedScore, artistOverlap.score, titleOverlap.score, {
          artist: artistOverlap.matched,
          title: titleOverlap.matched
        });
      }
    }
  }
  
  // Convert map to sorted array of matches
  const allMatches: SingleMatch[] = [];
  
  for (const [idx, data] of matchMap.entries()) {
    allMatches.push({
      track: library.tracks[idx],
      score: Math.round(data.score),
      artistScore: Math.round(data.artistScore),
      titleScore: Math.round(data.titleScore),
      matchedTokens: data.matchedTokens,
      selected: true, // All matches selected by default
    });
  }
  
  // Sort by score descending
  allMatches.sort((a, b) => b.score - a.score);
  
  // Limit to top 10 matches per track
  const matches = allMatches.slice(0, 10);
  
  // Determine status based on best score
  const bestScore = matches.length > 0 ? matches[0].score : 0;
  
  let status: 'sure' | 'probable' | 'missing' = 'missing';
  if (bestScore >= config.sureThreshold) {
    status = 'sure';
  } else if (bestScore >= config.probableThreshold) {
    status = 'probable';
  }
  
  if (config.strictMode && status === 'probable') {
    status = 'missing';
  }
  
  return {
    query: entry,
    matches,
    bestScore,
    status,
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
    const result = findAllMatches(playlist[i], library, config);
    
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
