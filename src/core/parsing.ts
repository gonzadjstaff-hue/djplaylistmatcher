// Parsing utilities for playlists and library files - Pure TypeScript

import type { LibraryTrack, PlaylistEntry, CSVColumnMapping } from './types';
import { normalizePlaylistEntry } from './normalize';

/**
 * Extract filename from a full path (handles both Windows and Unix paths)
 */
export function extractFilenameFromPath(path: string): string {
  if (!path) return '';
  // Handle both forward and backslashes
  const parts = path.split(/[/\\]/);
  return parts[parts.length - 1] || '';
}

/**
 * Parse a playlist text (one song per line)
 */
export function parsePlaylistText(text: string): PlaylistEntry[] {
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  return lines.map(line => ({
    original: line,
    normalized: normalizePlaylistEntry(line),
  }));
}

/**
 * Parse CSV content with column mapping
 */
export function parseCSV(
  content: string, 
  mapping: CSVColumnMapping,
  hasHeader: boolean = true
): LibraryTrack[] {
  const lines = content.split('\n').map(l => l.trim()).filter(l => l.length > 0);
  
  if (lines.length === 0) return [];
  
  // Detect delimiter (comma, semicolon, or tab)
  const firstLine = lines[0];
  let delimiter = ',';
  if (firstLine.includes('\t')) delimiter = '\t';
  else if (firstLine.includes(';') && !firstLine.includes(',')) delimiter = ';';
  
  // Parse header to get column indices
  const header = hasHeader ? parseCSVLine(lines[0], delimiter) : [];
  const dataLines = hasHeader ? lines.slice(1) : lines;
  
  // Map column names to indices
  const getColumnIndex = (colName: string): number => {
    if (!colName) return -1;
    if (hasHeader) {
      const idx = header.findIndex(h => 
        h.toLowerCase().trim() === colName.toLowerCase().trim()
      );
      return idx;
    }
    // If no header, try to parse as number
    const num = parseInt(colName, 10);
    return isNaN(num) ? -1 : num;
  };
  
  const artistIdx = getColumnIndex(mapping.artist);
  const titleIdx = getColumnIndex(mapping.title);
  const pathIdx = mapping.path ? getColumnIndex(mapping.path) : -1;
  const filenameIdx = mapping.filename ? getColumnIndex(mapping.filename) : -1;
  
  if (artistIdx === -1 || titleIdx === -1) {
    throw new Error('Could not find artist or title columns');
  }
  
  return dataLines.map(line => {
    const cols = parseCSVLine(line, delimiter);
    const path = pathIdx >= 0 ? cols[pathIdx]?.trim() : undefined;
    let filename = filenameIdx >= 0 ? cols[filenameIdx]?.trim() : undefined;
    
    // Extract filename from path if not provided separately
    if (!filename && path) {
      filename = extractFilenameFromPath(path);
    }
    
    return {
      artist: cols[artistIdx]?.trim() || '',
      title: cols[titleIdx]?.trim() || '',
      path,
      filename,
    };
  }).filter(t => t.artist && t.title);
}

/**
 * Parse a single CSV line handling quoted values
 */
function parseCSVLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    
    if (char === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      result.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  
  result.push(current);
  return result;
}

/**
 * Parse JSON library file
 */
export function parseJSONLibrary(content: string): LibraryTrack[] {
  const data = JSON.parse(content);
  
  // Handle different JSON structures
  let tracks: any[] = [];
  
  if (Array.isArray(data)) {
    tracks = data;
  } else if (data.tracks && Array.isArray(data.tracks)) {
    tracks = data.tracks;
  } else if (data.songs && Array.isArray(data.songs)) {
    tracks = data.songs;
  } else if (data.library && Array.isArray(data.library)) {
    tracks = data.library;
  } else {
    throw new Error('Could not find tracks array in JSON');
  }
  
  return tracks.map(t => {
    // Handle various property names
    const artist = t.artist || t.Artist || t.ARTIST || t.artists?.join(', ') || '';
    const title = t.title || t.Title || t.TITLE || t.name || t.Name || t.track || '';
    const path = t.path || t.Path || t.PATH || t.location || t.file || '';
    let filename = t.filename || t.Filename || t.FILENAME || '';
    
    const pathStr = path ? String(path).trim() : undefined;
    
    // Extract filename from path if not provided separately
    if (!filename && pathStr) {
      filename = extractFilenameFromPath(pathStr);
    }
    
    return {
      artist: String(artist).trim(),
      title: String(title).trim(),
      path: pathStr,
      filename: filename ? String(filename).trim() : undefined,
      album: t.album || t.Album,
      genre: t.genre || t.Genre,
      bpm: t.bpm || t.BPM,
    };
  }).filter(t => t.artist && t.title);
}

/**
 * Detect file type and parse accordingly
 */
export function parseLibraryFile(
  content: string, 
  filename: string,
  csvMapping?: CSVColumnMapping
): LibraryTrack[] {
  const ext = filename.toLowerCase().split('.').pop();
  
  if (ext === 'json') {
    return parseJSONLibrary(content);
  } else if (ext === 'csv' || ext === 'txt') {
    if (!csvMapping) {
      // Try to auto-detect columns
      csvMapping = autoDetectCSVColumns(content);
    }
    return parseCSV(content, csvMapping);
  }
  
  throw new Error(`Unsupported file type: ${ext}`);
}

/**
 * Try to auto-detect CSV column names
 */
export function autoDetectCSVColumns(content: string): CSVColumnMapping {
  const firstLine = content.split('\n')[0];
  const delimiter = firstLine.includes('\t') ? '\t' : 
                    (firstLine.includes(';') && !firstLine.includes(',')) ? ';' : ',';
  const headers = parseCSVLine(firstLine, delimiter).map(h => h.toLowerCase().trim());
  
  const artistCandidates = ['artist', 'artista', 'artists', 'performer', 'autor'];
  const titleCandidates = ['title', 'titulo', 'name', 'track', 'song', 'nombre'];
  const pathCandidates = ['path', 'file', 'location', 'filepath', 'ruta'];
  const filenameCandidates = ['filename', 'file_name', 'archivo'];
  
  const findColumn = (candidates: string[]): string => {
    for (const candidate of candidates) {
      const found = headers.find(h => h.includes(candidate));
      if (found) return found;
    }
    return '';
  };
  
  return {
    artist: findColumn(artistCandidates) || headers[0] || 'artist',
    title: findColumn(titleCandidates) || headers[1] || 'title',
    path: findColumn(pathCandidates),
    filename: findColumn(filenameCandidates),
  };
}

/**
 * Get CSV headers for column mapping UI
 */
export function getCSVHeaders(content: string): string[] {
  const firstLine = content.split('\n')[0];
  const delimiter = firstLine.includes('\t') ? '\t' : 
                    (firstLine.includes(';') && !firstLine.includes(',')) ? ';' : ',';
  return parseCSVLine(firstLine, delimiter).map(h => h.trim());
}
