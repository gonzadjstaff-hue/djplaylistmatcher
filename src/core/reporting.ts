// Export/reporting utilities - Pure TypeScript

import type { MatchResult, AnalysisResult } from './types';

/**
 * Generate M3U playlist content
 */
export function generateM3U(
  results: MatchResult[],
  includeExtended: boolean = true
): string {
  const lines: string[] = [];
  
  if (includeExtended) {
    lines.push('#EXTM3U');
  }
  
  for (const result of results) {
    if (!result.match?.path) continue;
    
    if (includeExtended) {
      // #EXTINF:duration,Artist - Title
      const artist = result.match.artist || 'Unknown';
      const title = result.match.title || 'Unknown';
      lines.push(`#EXTINF:-1,${artist} - ${title}`);
    }
    
    lines.push(result.match.path);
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
    const matchArtist = escapeCSV(result.match?.artist || '');
    const matchTitle = escapeCSV(result.match?.title || '');
    const score = result.score;
    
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
      lines.push(`- "${result.query.original}" → "${result.match?.artist} - ${result.match?.title}" (${result.score}%)`);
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
export function downloadFile(content: string, filename: string, mimeType: string = 'text/plain'): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
