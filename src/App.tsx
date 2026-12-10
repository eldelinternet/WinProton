import { useCallback, useEffect, useState } from 'react'; // Component state, stable callbacks and subscriptions

import { getCurrentWebview } from '@tauri-apps/api/webview'; // Native drag and drop events with real file paths

import { GameList } from './components/GameList'; // List of registered games
import { LibraryFolders } from './components/LibraryFolders'; // Library folder settings
import { ScanReportView } from './components/ScanReportView'; // Renders a scan result
import { describeError } from './labels'; // Readable error messages
import { addGame, listGames, removeGame } from './services/library'; // Library commands
import { scanPath } from './services/scanner'; // Scanner command
import type { Game } from './types/library'; // Shape of a registered game
import type { ScanReport } from './types/scan'; // Shape of a scan result
import './App.css'; // Application styles

// TYPES
type Tab = 'games' | 'folders';

type DetailState =
  | { status: 'empty' }
  | { status: 'loading'; label: string }
  | { status: 'ready'; report: ScanReport }
  | { status: 'failed'; message: string };

// FUNCTIONS
// Path to scan for a game: its main executable when known, so the same one stays main
function gameScanPath(game: Game): string {
  return game.mainExecutable ? `${game.installPath}\\${game.mainExecutable}` : game.installPath;
}

// ENTRY POINT
// Main window: game library with drag and drop, and library folder settings
function App() {
  const [tab, setTab] = useState<Tab>('games');
  const [games, setGames] = useState<Game[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [detail, setDetail] = useState<DetailState>({ status: 'empty' });
  const [isDragging, setIsDragging] = useState(false);

  // Reload the game list from the database
  const refreshGames = useCallback(async () => {
    try {
      setGames(await listGames());
    } catch (error) {
      setDetail({ status: 'failed', message: describeError(error) });
    }
  }, []);

  useEffect(() => {
    refreshGames();
  }, [refreshGames]);

  // Dropping a folder or executable adds it as a game and shows its report
  useEffect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent(async (event) => {
      if (event.payload.type === 'enter' || event.payload.type === 'over') {
        setIsDragging(true);

        return;
      }

      setIsDragging(false);

      // Only the first dropped item is added
      if (event.payload.type !== 'drop' || event.payload.paths.length === 0) {
        return;
      }

      const path = event.payload.paths[0];
      setTab('games');
      setDetail({ status: 'loading', label: `Analizando ${path}…` });

      try {
        const added = await addGame(path);
        await refreshGames();
        setSelectedId(added.game.id);
        setDetail({ status: 'ready', report: added.report });
      } catch (error) {
        setDetail({ status: 'failed', message: describeError(error) });
      }
    });

    return () => {
      unlisten.then((stopListening) => stopListening());
    };
  }, [refreshGames]);

  // Show a game's current scan
  async function handleSelect(game: Game) {
    setSelectedId(game.id);
    setDetail({ status: 'loading', label: `Analizando ${game.name}…` });

    try {
      setDetail({ status: 'ready', report: await scanPath(gameScanPath(game)) });
    } catch (error) {
      setDetail({ status: 'failed', message: describeError(error) });
    }
  }

  // Take the selected game out of the library; its files stay where they are
  async function handleRemove() {
    if (selectedId === null) {
      return;
    }

    try {
      await removeGame(selectedId);
      setSelectedId(null);
      setDetail({ status: 'empty' });
      await refreshGames();
    } catch (error) {
      setDetail({ status: 'failed', message: describeError(error) });
    }
  }

  return (
    <main className={isDragging ? 'app dragging' : 'app'}>
      <header className="app-header">
        <h1>WinProton</h1>
        <nav className="tabs">
          <button type="button" className={tab === 'games' ? 'tab active' : 'tab'} onClick={() => setTab('games')}>
            Juegos
          </button>
          <button type="button" className={tab === 'folders' ? 'tab active' : 'tab'} onClick={() => setTab('folders')}>
            Carpetas
          </button>
        </nav>
      </header>

      {tab === 'folders' && <LibraryFolders onChange={refreshGames} />}

      {tab === 'games' && (
        <div className="library">
          <aside className="sidebar">
            <GameList games={games} selectedId={selectedId} onSelect={handleSelect} />
          </aside>

          <section className="detail">
            {detail.status === 'empty' && (
              <div className="dropzone">Arrastra aquí la carpeta de un juego o su .exe para agregarlo</div>
            )}
            {detail.status === 'loading' && <div className="dropzone">{detail.label}</div>}
            {detail.status === 'failed' && <div className="dropzone error">{detail.message}</div>}
            {detail.status === 'ready' && (
              <>
                {selectedId !== null && (
                  <div className="detail-actions">
                    <button type="button" className="secondary" onClick={handleRemove}>
                      Quitar de la biblioteca
                    </button>
                  </div>
                )}
                <ScanReportView report={detail.report} />
              </>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

export default App;
