// Mirrors the Rust library shapes in src-tauri/src/library/types.rs

import type { ScanError, ScanReport } from './scan'; // Scan results attached to added games

export type LibraryFolder = {
  id: number;
  path: string;
  isDefault: boolean;
  gameCount: number;
};

export type Game = {
  id: number;
  name: string;
  installPath: string;
  mainExecutable: string | null;
  libraryFolderId: number | null;
  addedAt: string;
};

export type AddedGame = {
  game: Game;
  report: ScanReport;
};

export type LibraryError =
  | { kind: 'database'; message: string }
  | { kind: 'filesystem'; message: string }
  | { kind: 'folderNotFound' }
  | { kind: 'notAFolder' }
  | { kind: 'folderAlreadyAdded' }
  | { kind: 'defaultFolderCannotBeRemoved' }
  | { kind: 'noGameExecutable' }
  | { kind: 'installerOnly' }
  | { kind: 'scan'; error: ScanError };
