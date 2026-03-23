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

// Spanish number words to digits mapping
const SPANISH_NUMBERS: Record<string, string> = {
  'cero': '0', 'uno': '1', 'una': '1', 'dos': '2', 'tres': '3', 'cuatro': '4',
  'cinco': '5', 'seis': '6', 'siete': '7', 'ocho': '8', 'nueve': '9',
  'diez': '10', 'once': '11', 'doce': '12', 'trece': '13', 'catorce': '14',
  'quince': '15', 'dieciseis': '16', 'diecisiete': '17', 'dieciocho': '18', 'diecinueve': '19',
  'veinte': '20', 'veintiuno': '21', 'veintidos': '22', 'veintitres': '23', 'veinticuatro': '24',
  'veinticinco': '25', 'veintiseis': '26', 'veintisiete': '27', 'veintiocho': '28', 'veintinueve': '29',
  'treinta': '30', 'cuarenta': '40', 'cincuenta': '50', 'sesenta': '60',
  'setenta': '70', 'ochenta': '80', 'noventa': '90', 'cien': '100', 'ciento': '100',
  'doscientos': '200', 'trescientos': '300', 'cuatrocientos': '400', 'quinientos': '500',
  'seiscientos': '600', 'setecientos': '700', 'ochocientos': '800', 'novecientos': '900',
  'mil': '1000',
};

const ENGLISH_NUMBERS: Record<string, string> = {
  'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4',
  'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
  'ten': '10', 'eleven': '11', 'twelve': '12', 'thirteen': '13', 'fourteen': '14',
  'fifteen': '15', 'sixteen': '16', 'seventeen': '17', 'eighteen': '18', 'nineteen': '19',
  'twenty': '20', 'thirty': '30', 'forty': '40', 'fifty': '50',
  'sixty': '60', 'seventy': '70', 'eighty': '80', 'ninety': '90',
  'hundred': '100', 'thousand': '1000',
};

// Pre-computed merged map (avoid creating on every call)
const ALL_NUMBERS: Record<string, string> = { ...SPANISH_NUMBERS, ...ENGLISH_NUMBERS };

/**
 * Convert number words to digits in a string (Spanish and English)
 * Handles compound numbers like "ocho cuarenta" -> "840"
 */
export function convertNumberWords(str: string): string {
  const allNumbers = { ...SPANISH_NUMBERS, ...ENGLISH_NUMBERS };
  const words = str.toLowerCase().split(/\s+/);
  const result: string[] = [];
  let numberBuffer: number[] = [];
  
  const flushNumbers = () => {
    if (numberBuffer.length > 0) {
      // Combine numbers: [8, 40] -> 840, [100, 20, 5] -> 125
      let total = 0;
      let current = 0;
      for (const num of numberBuffer) {
        if (num >= 100) {
          if (current === 0) current = 1;
          current *= num;
          if (num === 1000) {
            total += current;
            current = 0;
          }
        } else {
          current += num;
        }
      }
      total += current;
      result.push(String(total));
      numberBuffer = [];
    }
  };
  
  for (const word of words) {
    const cleanWord = removeAccents(word);
    if (allNumbers[cleanWord]) {
      numberBuffer.push(parseInt(allNumbers[cleanWord], 10));
    } else {
      flushNumbers();
      result.push(word);
    }
  }
  flushNumbers();
  
  return result.join(' ');
}

/**
 * Convert digits to possible number word variations for matching
 * Returns both the original and converted versions
 */
export function expandNumberVariants(str: string): string[] {
  const variants = [str];
  
  // Convert number words to digits
  const withDigits = convertNumberWords(str);
  if (withDigits !== str) {
    variants.push(withDigits);
  }
  
  return variants;
}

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
 * Also generates numeric variants for matching
 */
export function extractTokens(str: string): string[] {
  const cleaned = cleanString(removeAccents(str.toLowerCase()));
  
  // Also get a version with number words converted to digits
  const withDigits = convertNumberWords(cleaned);
  
  const tokens = cleaned.split(/\s+/).filter(t => t.length > 1);
  const digitTokens = withDigits.split(/\s+/).filter(t => t.length > 1);
  
  // Combine both sets of tokens
  const allTokens = [...new Set([...tokens, ...digitTokens])];
  
  // Filter out common noise words
  const noiseWords = new Set(['the', 'a', 'an', 'of', 'in', 'on', 'at', 'to', 'for', 'and', 'or', 'dj', 'remix', 'edit', 'mix', 'version', 'original', 'extended', 'radio', 'club', 'feat', 'ft', 'by']);
  
  return allTokens.filter(t => !noiseWords.has(t));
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
    // No separator found - leave artist empty, use full text as title
    // The matching algorithm will use token-based search for these cases
    title = segments[0];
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
 * Normalize artist/title for comparison (with number variants)
 */
export function normalizeForComparison(str: string): string {
  const base = removeAccents(cleanString(str).toLowerCase());
  return convertNumberWords(base);
}

/**
 * Normalize a library track for matching
 */
export function normalizeLibraryTrack(track: { artist: string; title: string }): NormalizedTrack {
  const artistBase = removeAccents(cleanString(track.artist).toLowerCase());
  const titleBase = removeAccents(cleanString(removeRemixSuffixes(track.title)).toLowerCase());
  
  // Store both original and number-converted versions for matching
  const artist = artistBase;
  const title = titleBase;
  const artistNumeric = convertNumberWords(artistBase);
  const titleNumeric = convertNumberWords(titleBase);
  
  const tokens = [
    ...extractTokens(track.artist),
    ...extractTokens(track.title),
  ];
  
  return {
    artist,
    title,
    artistNumeric,
    titleNumeric,
    tokens,
    raw: `${track.artist} - ${track.title}`,
  };
}
