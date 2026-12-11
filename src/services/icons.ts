import { invoke } from '@tauri-apps/api/core'; // Calls Rust commands from the interface

import type { GameIcon } from '../types/icons'; // Shape of an extracted icon

// ENTRY POINT
// Extracts the icon embedded in an executable; null when it has none
export function executableIcon(path: string): Promise<GameIcon | null> {
  return invoke<GameIcon | null>('executable_icon', { path });
}
