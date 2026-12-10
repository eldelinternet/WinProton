import { invoke } from '@tauri-apps/api/core'; // Calls Rust commands from the interface

import type { ScanReport } from '../types/scan'; // Shape of the scan result

// ENTRY POINT
// Asks Rust to scan a dropped folder or executable; rejects with a ScanError
export function scanPath(path: string): Promise<ScanReport> {
  return invoke<ScanReport>('scan_path', { path });
}
