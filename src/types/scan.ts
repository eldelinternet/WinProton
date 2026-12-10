// Mirrors the Rust scan report in src-tauri/src/scanner/types.rs

export type ExecutableFormat = 'Dos' | 'Win16' | 'Win32' | 'Win64';

export type Subsystem = 'Gui' | 'Console' | 'Other';

export type GraphicsApi =
  | 'DirectDraw'
  | 'Direct3D8'
  | 'Direct3D9'
  | 'Direct3D10'
  | 'Direct3D11'
  | 'Direct3D12'
  | 'OpenGL'
  | 'Glide'
  | 'Vulkan';

export type DetectionSource = 'Import' | 'Reference';

export type GraphicsUsage = {
  api: GraphicsApi;
  source: DetectionSource;
};

export type InstallerKind = 'InnoSetup' | 'Nsis' | 'InstallShield';

export type ExecutableRole = 'Game' | 'Installer' | 'Redistributable' | 'Uninstaller' | 'Tool' | 'Unknown';

export type CopyProtection = 'SafeDisc' | 'SecuRom' | 'StarForce';

export type ProtectionFinding = {
  protection: CopyProtection;
  path: string;
  evidence: string;
};

export type VersionDetails = {
  companyName: string | null;
  productName: string | null;
  fileDescription: string | null;
  fileVersion: string | null;
  productVersion: string | null;
  originalFilename: string | null;
};

export type ExecutableReport = {
  path: string;
  sizeBytes: number;
  format: ExecutableFormat;
  subsystem: Subsystem | null;
  largeAddressAware: boolean;
  imports: string[];
  graphics: GraphicsUsage[];
  usesGamesForWindowsLive: boolean;
  installer: InstallerKind | null;
  role: ExecutableRole;
  version: VersionDetails | null;
  copyProtection: ProtectionFinding[];
};

export type ExistingChangeKind = 'Dxvk' | 'DgVoodoo2' | 'XLiveLess' | 'GamesForWindowsLive' | 'AsiLoader' | 'Unknown';

export type ExistingChange = {
  path: string;
  kind: ExistingChangeKind;
};

export type SuggestionKind =
  | 'Dxvk'
  | 'DgVoodoo2'
  | 'WineVdm'
  | 'XLiveLess'
  | 'LargeAddressAware'
  | 'OutOfScope'
  | 'CopyProtection';

export type Suggestion = {
  kind: SuggestionKind;
  alreadyApplied: boolean;
};

export type SkippedFile = {
  path: string;
  reason: string;
};

export type ScanReport = {
  root: string;
  totalSizeBytes: number;
  fileCount: number;
  mainExecutable: string | null;
  executables: ExecutableReport[];
  existingChanges: ExistingChange[];
  copyProtection: ProtectionFinding[];
  suggestions: Suggestion[];
  skipped: SkippedFile[];
};

export type ScanError =
  | { kind: 'notFound' }
  | { kind: 'discImageNotYetSupported' }
  | { kind: 'unsupportedFile' }
  | { kind: 'internal'; message: string };
