import { invoke } from '@tauri-apps/api/core'; // Calls Rust commands from the interface

import type { AddedGame, Game, LibraryFolder } from '../types/library'; // Library shapes

// ENTRY POINT
// Every call rejects with a LibraryError on failure

export function listLibraryFolders(): Promise<LibraryFolder[]> {
  return invoke<LibraryFolder[]>('list_library_folders');
}

export function addLibraryFolder(path: string): Promise<LibraryFolder> {
  return invoke<LibraryFolder>('add_library_folder', { path });
}

export function removeLibraryFolder(id: number): Promise<void> {
  return invoke<void>('remove_library_folder', { id });
}

export function listGames(): Promise<Game[]> {
  return invoke<Game[]>('list_games');
}

export function addGame(path: string): Promise<AddedGame> {
  return invoke<AddedGame>('add_game', { path });
}

export function removeGame(id: number): Promise<void> {
  return invoke<void>('remove_game', { id });
}
