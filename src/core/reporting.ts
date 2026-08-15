// Export/reporting utilities - Pure TypeScript

import type { MatchResult, AnalysisResult, SingleMatch } from './types';

/**
 * Get all selected matches from results
 */
export function getSelectedMatches(results: MatchResult[]): SingleMatch[] {
  const selected: SingleMatch[] = [];
  
  for (const result of results) {
    for (const match of result.matches) {
      if (match.selected) {
        selected.push(match);
      }
    }
  }
  
  return selected;
}

/**
 * Generate M3U playlist content from selected matches
 */
export function generateM3U(
  results: MatchResult[],
  includeExtended: boolean = true
): string {
  const lines: string[] = [];
  
  if (includeExtended) {
    lines.push('#EXTM3U');
  }
  
  const selectedMatches = getSelectedMatches(results);
  
  for (const match of selectedMatches) {
    if (!match.track.path) continue;
    
    if (includeExtended) {
      const artist = match.track.artist || 'Unknown';
      const title = match.track.title || 'Unknown';
      lines.push(`#EXTINF:-1,${artist} - ${title}`);
    }
    
    lines.push(match.track.path);
  }
  
  return lines.join('\n');
}

/**
 * Generate CSV of missing tracks
 */
export function generateMissingCSV(results: MatchResult[]): string {
  const lines: string[] = [];
  
  lines.push('Original Query,Best Match Artist,Best Match Title,Confidence Score');
  
  for (const result of results) {
    const original = escapeCSV(result.query.original);
    const bestMatch = result.matches[0];
    const matchArtist = escapeCSV(bestMatch?.track.artist || '');
    const matchTitle = escapeCSV(bestMatch?.track.title || '');
    const score = result.bestScore;
    
    lines.push(`${original},${matchArtist},${matchTitle},${score}%`);
  }
  
  return lines.join('\n');
}

/**
 * Generate simple TXT list of missing tracks
 */
export function generateMissingTXT(results: MatchResult[]): string {
  return results.map(r => r.query.original).join('\n');
}

/**
 * Generate full analysis report
 */
export function generateReport(analysis: AnalysisResult): string {
  const lines: string[] = [];
  
  lines.push('=== DJ Playlist Matcher Report ===');
  lines.push('');
  lines.push(`Total tracks analyzed: ${analysis.total}`);
  lines.push(`Found (sure match): ${analysis.sure.length} (${Math.round(analysis.sure.length / analysis.total * 100)}%)`);
  lines.push(`Probable matches: ${analysis.probable.length} (${Math.round(analysis.probable.length / analysis.total * 100)}%)`);
  lines.push(`Missing: ${analysis.missing.length} (${Math.round(analysis.missing.length / analysis.total * 100)}%)`);
  lines.push(`Processing time: ${Math.round(analysis.processingTime)}ms`);
  lines.push('');
  
  if (analysis.missing.length > 0) {
    lines.push('=== Missing Tracks ===');
    for (const result of analysis.missing) {
      lines.push(`- ${result.query.original}`);
    }
    lines.push('');
  }
  
  if (analysis.probable.length > 0) {
    lines.push('=== Probable Matches (review recommended) ===');
    for (const result of analysis.probable) {
      const best = result.matches[0];
      lines.push(`- "${result.query.original}" → "${best?.track.artist} - ${best?.track.title}" (${result.bestScore}%)`);
    }
  }
  
  return lines.join('\n');
}

/**
 * Escape a value for CSV
 */
function escapeCSV(value: string): string {
  if (value.includes(',') || value.includes('"') || value.includes('\n')) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

/**
 * Download a file in the browser
 */
export function downloadFile(content: string, filename: string, mimeType: string = 'text/plain'): boolean {
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    // Delay revoke: revoking immediately cancels the download in some browsers
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    return true;
  } catch {
    return false;
  }
}

