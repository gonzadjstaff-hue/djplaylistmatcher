// Normalization utilities for DJ track names - Pure TypeScript

import type { NormalizedTrack } from './types';

// Common patterns to remove
const REMIX_PATTERNS = [
  /\s*[-–—]\s*remix\s*$/i,
  /\s*\(remix\)/i,
  /\s*\[remix\]/i,
  /\s*remix$/i,
  /\s*\(extended\s*(mix|version)?\)/i,
  /\s*\(radio\s*(edit|version)?\)/i,
  /\s*\(original\s*(mix|version)?\)/i,
  /\s*\(club\s*(mix|version)?\)/i,
  /\s*\(edit\)/i,
  /\s*\[edit\]/i,
  /\s*edit$/i,
];

// Pattern to extract "REMIX BY X" or "BY X" at the end
const REMIX_BY_PATTERN = /\s*[-–—]?\s*(remix\s+)?by\s+[\w\s]+[!.]*$/i;

// Pattern to detect DJ prefixes/names to potentially ignore
const DJ_PREFIX_PATTERN = /^(dj\s*)?[\w]+\s*[-–—]\s*/i;

// Featuring patterns to standardize
const FEAT_PATTERNS = [
  /\s*feat\.?\s*/gi,
  /\s*ft\.?\s*/gi,
  /\s*featuring\s*/gi,
  /\s*con\s*/gi, // Spanish
  /\s*x\s+/gi,   // "Artist X Artist2"
];

/**
 * Remove accents and diacritics from a string
 */
export function removeAccents(str: string): string {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

/**
 * Clean special characters and extra spaces
 */
export function cleanString(str: string): string {
  return str
    .replace(/[!@#$%^&*()_+=\[\]{};':"\\|,.<>?\/~`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Remove remix/edit/version suffixes
 */
export function removeRemixSuffixes(str: string): string {
  let result = str;
  
  // Remove "REMIX BY X" patterns first
  result = result.replace(REMIX_BY_PATTERN, '');
  
  // Remove other remix patterns
  for (const pattern of REMIX_PATTERNS) {
    result = result.replace(pattern, '');
  }
  
  return result.trim();
}

/**
 * Standardize featuring notation
 */
export function standardizeFeaturing(str: string): string {
  let result = str;
  for (const pattern of FEAT_PATTERNS) {
    result = result.replace(pattern, ' feat. ');
  }
  return result.replace(/\s+/g, ' ').trim();
}

/**
 * Extract all meaningful tokens from a string
 */
export function extractTokens(str: string): string[] {
  const cleaned = cleanString(removeAccents(str.toLowerCase()));
  const tokens = cleaned.split(/\s+/).filter(t => t.length > 1);
  
  // Filter out common noise words
  const noiseWords = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'dj', 'remix', 'edit', 'mix', 'version', 'original', 'extended', 'radio', 'club', 'feat', 'ft', 'by']);
  
  return tokens.filter(t => !noiseWords.has(t));
}

/**
 * Parse a raw playlist line into normalized track info
 * Handles various formats like:
 * - "Artist - Title"
 * - "Title - Artist"  
 * - "DJName - Artist - Title REMIX BY X"
 * - "Artist feat. Other - Title (Remix)"
 */
export function normalizePlaylistEntry(raw: string): NormalizedTrack {
  const trimmed = raw.trim();
  
  if (!trimmed) {
    return { artist: '', title: '', tokens: [], raw: '' };
  }
  
  // Remove REMIX BY X patterns first
  let cleaned = trimmed.replace(REMIX_BY_PATTERN, '').trim();
  
  // Remove remix suffixes
  cleaned = removeRemixSuffixes(cleaned);
  
  // Standardize featuring
  cleaned = standardizeFeaturing(cleaned);
  
  // Split by common separators
  const segments = cleaned.split(/\s*[-–—]\s*/).filter(s => s.trim());
  
  let artist = '';
  let title = '';
  
  if (segments.length === 1) {
    // No separator found - this is common for YouTube titles like "Feid Ferxxo"
    // In this case, the whole string might contain both artist and title
    // We'll use the full text for both fields to maximize matching opportunities
    const fullText = segments[0];
    artist = fullText;
    title = fullText;
  } else if (segments.length === 2) {
    // Standard "Artist - Title" format
    artist = segments[0];
    title = segments[1];
  } else if (segments.length >= 3) {
    // Complex format, could be "DJ - Artist - Title" or "Artist - Title - Remix Info"
    // Strategy: assume first is DJ/remixer if it looks like one, otherwise first is artist
    const firstLower = segments[0].toLowerCase();
    if (firstLower.includes('dj') || firstLower.match(/^[a-z]+\d*$/)) {
      // First segment looks like a DJ name, skip it
      artist = segments[1];
      title = segments.slice(2).join(' ');
    } else {
      artist = segments[0];
      title = segments.slice(1).join(' ');
    }
  }
  
  // Clean up
  artist = cleanString(artist);
  title = cleanString(removeRemixSuffixes(title));
  
  // Extract tokens from original for fuzzy matching
  const tokens = extractTokens(trimmed);
  
  return {
    artist: removeAccents(artist.toLowerCase()),
    title: removeAccents(title.toLowerCase()),
    tokens,
    raw: trimmed,
  };
}

/**
 * Normalize a library track for matching
 */
export function normalizeLibraryTrack(track: { artist: string; title: string }): NormalizedTrack {
  const artist = removeAccents(cleanString(track.artist).toLowerCase());
  const title = removeAccents(cleanString(removeRemixSuffixes(track.title)).toLowerCase());
  
  const tokens = [
    ...extractTokens(track.artist),
    ...extractTokens(track.title),
  ];
  
  return {
    artist,
    title,
    tokens,
    raw: `${track.artist} - ${track.title}`,
  };
}
