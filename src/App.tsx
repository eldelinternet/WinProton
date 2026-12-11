import { useCallback, useEffect, useMemo, useState } from 'react'; // State, derived values and subscriptions

import { DownloadSimple, FolderSimple, FolderSimplePlus, GameController, PlusCircle } from '@phosphor-icons/react'; // Category and action icons
import { getCurrentWebview } from '@tauri-apps/api/webview'; // Native drag and drop events with real file paths
import { ask, open } from '@tauri-apps/plugin-dialog'; // Native folder picker and confirmation

import { ActionPanel } from './components/ActionPanel'; // Panel for action items
import { CategoryBar } from './components/CategoryBar'; // Horizontal category row
import type { Category } from './components/CategoryBar'; // Shape of a category
import { Clock } from './components/Clock'; // Date and time corner
import { FolderPanel } from './components/FolderPanel'; // Panel of a library folder
import { GameIcon } from './components/GameIcon'; // Executable icon or initials
import { GamePanel } from './components/GamePanel'; // Panel of a game
import { MenuList } from './components/MenuList'; // Vertical item column
import type { MenuItem } from './components/MenuList'; // Shape of a column item
import { WaveBackground } from './components/WaveBackground'; // Flowing light ribbons
import { describeError } from './labels'; // Readable error messages
import { executableIcon } from './services/icons'; // Icon extraction command
import { addGame, addLibraryFolder, listGames, listLibraryFolders, removeGame, removeLibraryFolder } from './services/library'; // Library commands
import { scanPath } from './services/scanner'; // Scanner command
import { monthBackground } from './theme'; // Background colors of the month
import type { GameIcon as GameIconData } from './types/icons'; // Shape of an extracted icon
import type { Game, LibraryFolder } from './types/library'; // Library shapes
import type { ScanReport } from './types/scan'; // Shape of a scan result
import './App.css'; // Application styles

// CONSTANTS
type CategoryKey = 'games' | 'folders';

const CATEGORIES: Category<CategoryKey>[] = [
  { key: 'games', label: 'Juegos', icon: GameController },
  { key: 'folders', label: 'Carpetas', icon: FolderSimple },
];

const ACTION_ITEMS = 1; // Each column starts with one action item ("Agregar …") before its entries
const ITEM_ICON_SIZE = 128; // Icons are drawn at the selected size and scaled down by CSS

// FUNCTIONS
// Path to scan for a game: its main executable when known, so the same one stays main
function gameScanPath(game: Game): string {
  return game.mainExecutable ? `${game.installPath}\\${game.mainExecutable}` : game.installPath;
}

// Last folder of a path, shown under a game's name
function folderName(path: string): string {
  return path.split('\\').filter(Boolean).pop() ?? path;
}

// Keeps an index inside a list of the given length
function clamp(index: number, length: number): number {
  return Math.max(0, Math.min(index, length - 1));
}

// ENTRY POINT
// Main window: category row, item column and the panel of the selected item
function App() {
  const [category, setCategory] = useState<CategoryKey>('games');
  const [selection, setSelection] = useState<Record<CategoryKey, number>>({ games: 0, folders: 0 });
  const [games, setGames] = useState<Game[]>([]);
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [icons, setIcons] = useState<Record<number, GameIconData | null>>({});
  const [reports, setReports] = useState<Record<number, ScanReport>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  // Reload games and folders from the database
  const refresh = useCallback(async () => {
    try {
      const [loadedGames, loadedFolders] = await Promise.all([listGames(), listLibraryFolders()]);
      setGames(loadedGames);
      setFolders(loadedFolders);

      return loadedGames;
    } catch (error) {
      setMessage(describeError(error));

      return [];
    }
  }, []);

  // Scan and register a folder or executable, then select it
  const addFromPath = useCallback(
    async (path: string) => {
      setBusy('Analizando el juego…');
      setMessage(null);

      try {
        const added = await addGame(path);
        const loadedGames = await refresh();
        const position = loadedGames.findIndex((game) => game.id === added.game.id);

        setReports((current) => ({ ...current, [added.game.id]: added.report }));
        setCategory('games');
        setSelection((current) => ({ ...current, games: position + ACTION_ITEMS }));
      } catch (error) {
        setCategory('games');
        setSelection((current) => ({ ...current, games: 0 }));
        setMessage(describeError(error));
      } finally {
        setBusy(null);
      }
    },
    [refresh],
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Load the icon of every game that does not have one yet
  useEffect(() => {
    for (const game of games) {
      if (game.id in icons || !game.mainExecutable) {
        continue;
      }

      setIcons((current) => ({ ...current, [game.id]: null })); // Mark as requested so it is asked only once
      executableIcon(gameScanPath(game))
        .then((icon) => setIcons((current) => ({ ...current, [game.id]: icon })))
        .catch((error) => console.warn(`No icon for ${game.name}`, error)); // The initials tile stays instead
    }
  }, [games, icons]);

  // Items of each column, with the action item first
  const items = useMemo<Record<CategoryKey, MenuItem[]>>(
    () => ({
      games: [
        {
          key: 'add-game',
          title: 'Agregar juego',
          subtitle: 'Arrastra una carpeta o búscala',
          icon: <PlusCircle weight="light" aria-hidden="true" />,
        },
        ...games.map((game) => ({
          key: `game-${game.id}`,
          title: game.name,
          subtitle: folderName(game.installPath) === game.name ? undefined : folderName(game.installPath), // Only when it adds something
          icon: <GameIcon name={game.name} icon={icons[game.id]} size={ITEM_ICON_SIZE} />,
        })),
      ],
      folders: [
        {
          key: 'add-folder',
          title: 'Agregar carpeta',
          subtitle: 'Otra carpeta donde guardar juegos',
          icon: <FolderSimplePlus weight="light" aria-hidden="true" />,
        },
        ...folders.map((folder) => ({
          key: `folder-${folder.id}`,
          title: folderName(folder.path),
          subtitle: folder.isDefault ? 'Predeterminada' : folder.path,
          icon: <FolderSimple weight="light" aria-hidden="true" />,
        })),
      ],
    }),
    [games, folders, icons],
  );

  const columnItems = items[category];
  const selectedIndex = clamp(selection[category], columnItems.length);
  const selectedGame = category === 'games' && selectedIndex >= ACTION_ITEMS ? games[selectedIndex - ACTION_ITEMS] : null;
  const selectedFolder =
    category === 'folders' && selectedIndex >= ACTION_ITEMS ? folders[selectedIndex - ACTION_ITEMS] : null;

  // Scan the selected game once; later selections reuse the result
  useEffect(() => {
    if (!selectedGame || reports[selectedGame.id]) {
      return;
    }

    scanPath(gameScanPath(selectedGame))
      .then((report) => setReports((current) => ({ ...current, [selectedGame.id]: report })))
      .catch((error) => setMessage(describeError(error)));
  }, [selectedGame, reports]);

  // Ask Windows for a game folder
  const pickGameFolder = useCallback(async () => {
    const path = await open({ directory: true, title: 'Elegir la carpeta del juego' });

    if (typeof path === 'string') {
      await addFromPath(path);
    }
  }, [addFromPath]);

  // Ask Windows for a library folder
  const pickLibraryFolder = useCallback(async () => {
    const path = await open({ directory: true, title: 'Elegir carpeta de biblioteca' });

    if (typeof path !== 'string') {
      return;
    }

    try {
      await addLibraryFolder(path);
      setMessage(null);
      await refresh();
    } catch (error) {
      setMessage(describeError(error));
    }
  }, [refresh]);

  // Take a game out of the library after confirming; its files stay where they are
  async function handleRemoveGame(game: Game) {
    const confirmed = await ask(`¿Quitar ${game.name} de la biblioteca? Sus archivos no se borran.`, {
      title: 'Quitar juego',
      kind: 'warning',
      okLabel: 'Quitar',
      cancelLabel: 'Cancelar',
    });

    if (!confirmed) {
      return;
    }

    try {
      await removeGame(game.id);
      await refresh();
    } catch (error) {
      setMessage(describeError(error));
    }
  }

  // Take a library folder out of the list after confirming; its files stay where they are
  async function handleRemoveFolder(folder: LibraryFolder) {
    const confirmed = await ask(`¿Quitar ${folder.path} de la biblioteca? Sus archivos no se borran.`, {
      title: 'Quitar carpeta',
      kind: 'warning',
      okLabel: 'Quitar',
      cancelLabel: 'Cancelar',
    });

    if (!confirmed) {
      return;
    }

    try {
      await removeLibraryFolder(folder.id);
      await refresh();
    } catch (error) {
      setMessage(describeError(error));
    }
  }

  // Enter or double click: run the action items; games and folders only get selected
  const activate = useCallback(
    (index: number) => {
      if (index >= ACTION_ITEMS) {
        return;
      }

      if (category === 'games') {
        pickGameFolder();
      } else {
        pickLibraryFolder();
      }
    },
    [category, pickGameFolder, pickLibraryFolder],
  );

  // Arrow keys move across categories and items; Enter activates
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;

      // Leave keys alone inside the side panel, so its buttons and details keep working
      if (target.closest('input, textarea, select, .side-panel')) {
        return;
      }

      const categoryIndex = CATEGORIES.findIndex((entry) => entry.key === category);

      switch (event.key) {
        case 'ArrowLeft':
        case 'ArrowRight': {
          const next = clamp(categoryIndex + (event.key === 'ArrowRight' ? 1 : -1), CATEGORIES.length);
          setCategory(CATEGORIES[next].key);
          break;
        }
        case 'ArrowUp':
        case 'ArrowDown': {
          const next = clamp(selectedIndex + (event.key === 'ArrowDown' ? 1 : -1), columnItems.length);
          setSelection((current) => ({ ...current, [category]: next }));
          break;
        }
        case 'Enter':
          activate(selectedIndex);
          break;
        default:
          return;
      }

      event.preventDefault();
    };

    window.addEventListener('keydown', handleKey);

    return () => window.removeEventListener('keydown', handleKey);
  }, [category, selectedIndex, columnItems.length, activate]);

  // Dropping a folder or executable anywhere in the window adds it
  useEffect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent((event) => {
      if (event.payload.type === 'enter' || event.payload.type === 'over') {
        setIsDragging(true);

        return;
      }

      setIsDragging(false);

      // Only the first dropped item is added
      if (event.payload.type === 'drop' && event.payload.paths.length > 0) {
        addFromPath(event.payload.paths[0]);
      }
    });

    return () => {
      unlisten.then((stopListening) => stopListening());
    };
  }, [addFromPath]);

  return (
    <div className="app" style={monthBackground(new Date()) as React.CSSProperties}>
      <WaveBackground />

      <header className="corner">
        <div className="brand">WinProton</div>
        <Clock />
      </header>

      <main className="menu">
        <CategoryBar categories={CATEGORIES} selected={category} onSelect={setCategory} />
        <MenuList
          items={columnItems}
          selectedIndex={selectedIndex}
          onSelect={(index) => setSelection((current) => ({ ...current, [category]: index }))}
          onActivate={activate}
          label={category === 'games' ? 'Juegos' : 'Carpetas'}
        />
      </main>

      {selectedGame && (
        <GamePanel
          key={`game-${selectedGame.id}`}
          game={selectedGame}
          icon={icons[selectedGame.id]}
          report={reports[selectedGame.id] ?? null}
          onRemove={() => handleRemoveGame(selectedGame)}
        />
      )}
      {selectedFolder && (
        <FolderPanel
          key={`folder-${selectedFolder.id}`}
          folder={selectedFolder}
          onRemove={() => handleRemoveFolder(selectedFolder)}
        />
      )}
      {category === 'games' && selectedIndex === 0 && (
        <ActionPanel
          key="add-game"
          title="Agregar juego"
          description="Arrastra a esta ventana la carpeta de un juego o su .exe, o búscala en tu equipo. WinProton la analiza y la registra donde está, sin moverla."
          actionLabel="Buscar carpeta del juego"
          onAction={pickGameFolder}
          message={message}
        />
      )}
      {category === 'folders' && selectedIndex === 0 && (
        <ActionPanel
          key="add-folder"
          title="Agregar carpeta"
          description="Agrega otra carpeta de biblioteca, por ejemplo en otro disco. WinProton guardará ahí juegos y sus carpetas espejo."
          actionLabel="Elegir carpeta"
          onAction={pickLibraryFolder}
          message={message}
        />
      )}

      {busy && (
        <div className="toast" role="status">
          {busy}
        </div>
      )}

      {isDragging && (
        <div className="drop-overlay" aria-hidden="true">
          <DownloadSimple size={56} weight="light" />
          Suelta para agregar a la biblioteca
        </div>
      )}
    </div>
  );
}

export default App;
