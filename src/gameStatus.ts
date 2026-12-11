import type { ScanReport } from './types/scan'; // Scan result the status is derived from

// TYPES
export type StatusTone = 'ready' | 'warning' | 'blocked' | 'neutral';

export type GameStatus = {
  tone: StatusTone;
  label: string;
};

// ENTRY POINT
// Summarizes whether WinProton can run a scanned game, for the status chip
export function deriveStatus(report: ScanReport): GameStatus {
  const kinds = report.suggestions.map((suggestion) => suggestion.kind);

  if (!report.mainExecutable) {
    return { tone: 'neutral', label: 'Sin ejecutable de juego' };
  }

  if (kinds.includes('OutOfScope')) {
    return { tone: 'neutral', label: 'Programa de MS-DOS' };
  }

  if (kinds.includes('CopyProtection')) {
    return { tone: 'blocked', label: 'Protección de disco' };
  }

  return { tone: 'ready', label: 'Compatible' };
}
