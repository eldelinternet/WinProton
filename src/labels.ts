import type {
  CopyProtection,
  ExecutableFormat,
  ExecutableRole,
  ExistingChangeKind,
  GraphicsApi,
  ScanError,
  SuggestionKind,
} from './types/scan'; // Values that need a readable name on screen

// CONSTANTS
export const FORMAT_LABELS: Record<ExecutableFormat, string> = {
  Dos: 'MS-DOS',
  Win16: 'Windows 16 bits',
  Win32: 'Windows 32 bits',
  Win64: 'Windows 64 bits',
};

export const ROLE_LABELS: Record<ExecutableRole, string> = {
  Game: 'Juego',
  Installer: 'Instalador',
  Redistributable: 'Redistribuible',
  Uninstaller: 'Desinstalador',
  Tool: 'Herramienta',
  Unknown: 'Desconocido',
};

export const GRAPHICS_LABELS: Record<GraphicsApi, string> = {
  DirectDraw: 'DirectDraw / Direct3D 7 o anterior',
  Direct3D8: 'Direct3D 8',
  Direct3D9: 'Direct3D 9',
  Direct3D10: 'Direct3D 10',
  Direct3D11: 'Direct3D 11',
  Direct3D12: 'Direct3D 12',
  OpenGL: 'OpenGL',
  Glide: 'Glide (3dfx)',
  Vulkan: 'Vulkan',
};

export const PROTECTION_LABELS: Record<CopyProtection, string> = {
  SafeDisc: 'SafeDisc',
  SecuRom: 'SecuROM',
  StarForce: 'StarForce',
};

export const EXISTING_CHANGE_LABELS: Record<ExistingChangeKind, string> = {
  Dxvk: 'DXVK',
  DgVoodoo2: 'dgVoodoo2',
  XLiveLess: 'XLiveLess',
  GamesForWindowsLive: 'Games for Windows LIVE original',
  AsiLoader: 'Cargador de mods ASI',
  Unknown: 'Biblioteca desconocida',
};

export const SUGGESTION_LABELS: Record<SuggestionKind, string> = {
  Dxvk: 'DXVK: traduce Direct3D a Vulkan para mejor rendimiento y compatibilidad',
  DgVoodoo2: 'dgVoodoo2: hace funcionar DirectDraw, Direct3D antiguo y Glide',
  WineVdm: 'WineVDM: ejecuta programas de 16 bits en Windows de 64 bits',
  XLiveLess: 'XLiveLess: reemplaza Games for Windows LIVE, que ya no funciona',
  LargeAddressAware: 'Parche de 4 GB: deja que el juego use más memoria',
  OutOfScope: 'Es un programa de MS-DOS: usa DOSBox',
  CopyProtection: 'Protección anticopia de disco: Windows 10/11 ya no la soporta y puede impedir que el juego abra',
};

export const SCAN_ERROR_LABELS: Record<ScanError['kind'], string> = {
  notFound: 'No se encontró el archivo o la carpeta.',
  discImageNotYetSupported: 'Las imágenes de disco (ISO, BIN, MDF…) todavía no se pueden escanear. Monta la imagen o arrastra la carpeta del juego.',
  unsupportedFile: 'Arrastra una carpeta o un archivo .exe.',
  internal: 'Error interno del escáner.',
};
