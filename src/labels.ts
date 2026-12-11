import type {
  CopyProtection,
  ExecutableFormat,
  ExecutableRole,
  ExistingChangeKind,
  GraphicsApi,
  ScanError,
  SuggestionKind,
} from './types/scan'; // Values that need a readable name on screen
import type { LibraryError } from './types/library'; // Library failures shown on screen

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

// Title and one-line explanation of each change WinProton recommends
export const SUGGESTION_TEXTS: Record<SuggestionKind, { title: string; description: string }> = {
  Dxvk: {
    title: 'DXVK',
    description: 'Traduce Direct3D a Vulkan: mejor rendimiento y menos errores gráficos.',
  },
  DgVoodoo2: {
    title: 'dgVoodoo2',
    description: 'Hace funcionar DirectDraw, Direct3D antiguo y Glide en tarjetas modernas.',
  },
  WineVdm: {
    title: 'WineVDM',
    description: 'Ejecuta programas de 16 bits, que Windows de 64 bits ya no abre.',
  },
  XLiveLess: {
    title: 'XLiveLess',
    description: 'Reemplaza Games for Windows LIVE, un servicio que ya no existe.',
  },
  LargeAddressAware: {
    title: 'Parche de 4 GB',
    description: 'Deja que el juego use hasta 4 GB de memoria en vez de 2 GB.',
  },
  OutOfScope: {
    title: 'Programa de MS-DOS',
    description: 'WinProton no ejecuta programas de MS-DOS. Usa DOSBox.',
  },
  CopyProtection: {
    title: 'Protección de disco',
    description: 'Windows 10/11 ya no soporta esta protección y puede impedir que el juego abra.',
  },
};

export const SCAN_ERROR_LABELS: Record<ScanError['kind'], string> = {
  notFound: 'No se encontró el archivo o la carpeta.',
  discImageNotYetSupported: 'Las imágenes de disco (ISO, BIN, MDF…) todavía no se pueden escanear. Monta la imagen o arrastra la carpeta del juego.',
  unsupportedFile: 'Arrastra una carpeta o un archivo .exe.',
  internal: 'Error interno del escáner.',
};

export const LIBRARY_ERROR_LABELS: Record<Exclude<LibraryError['kind'], 'scan'>, string> = {
  database: 'Error en la base de datos de la biblioteca.',
  filesystem: 'Error al leer o escribir en el disco.',
  folderNotFound: 'No se encontró la carpeta.',
  notAFolder: 'La ruta no es una carpeta.',
  folderAlreadyAdded: 'Esa carpeta ya está en la biblioteca.',
  defaultFolderCannotBeRemoved: 'La carpeta predeterminada de WinProton no se puede quitar.',
  noGameExecutable: 'No se encontró un ejecutable de juego. Arrastra directamente el .exe del juego.',
  installerOnly:
    'Esta carpeta contiene un instalador, no un juego instalado. Instálalo primero (de preferencia en C:\\WinProton\\Games) y luego arrastra la carpeta instalada.',
};

// FUNCTIONS
// Turns whatever a Rust command rejected with into a readable message
export function describeError(error: unknown): string {
  if (!error || typeof error !== 'object' || !('kind' in error)) {
    return String(error);
  }

  const failure = error as LibraryError | ScanError;

  // Scan errors arrive on their own or wrapped by the library
  if (failure.kind === 'scan') {
    return describeError(failure.error);
  }

  if (failure.kind === 'internal') {
    return `${SCAN_ERROR_LABELS.internal} ${failure.message}`;
  }

  if (failure.kind === 'database' || failure.kind === 'filesystem') {
    return `${LIBRARY_ERROR_LABELS[failure.kind]} ${failure.message}`;
  }

  return failure.kind in LIBRARY_ERROR_LABELS
    ? LIBRARY_ERROR_LABELS[failure.kind as keyof typeof LIBRARY_ERROR_LABELS]
    : SCAN_ERROR_LABELS[failure.kind as keyof typeof SCAN_ERROR_LABELS];
}
