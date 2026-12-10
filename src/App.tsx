import { useEffect, useState } from 'react'; // Component state and the drag and drop subscription

import { getCurrentWebview } from '@tauri-apps/api/webview'; // Native drag and drop events with real file paths

import { ScanReportView } from './components/ScanReportView'; // Renders the scan result
import { SCAN_ERROR_LABELS } from './labels'; // Readable scan error messages
import { scanPath } from './services/scanner'; // Calls the Rust scanner
import type { ScanError, ScanReport } from './types/scan'; // Shapes of the scan result
import './App.css'; // Application styles

// TYPES
type ScanState =
  | { status: 'idle' }
  | { status: 'scanning'; path: string }
  | { status: 'done'; report: ScanReport }
  | { status: 'failed'; message: string };

// FUNCTIONS
// Turns whatever the scanner rejected with into a readable message
function describeError(error: unknown): string {
  const scanError = error as ScanError;

  if (scanError && typeof scanError === 'object' && 'kind' in scanError) {
    return scanError.kind === 'internal'
      ? `${SCAN_ERROR_LABELS.internal} ${scanError.message}`
      : SCAN_ERROR_LABELS[scanError.kind];
  }

  return String(error);
}

// ENTRY POINT
// Main window: drop a game folder or executable to scan it
function App() {
  const [scanState, setScanState] = useState<ScanState>({ status: 'idle' });
  const [isDragging, setIsDragging] = useState(false);

  // Listen to native drag and drop while the window is open
  useEffect(() => {
    const unlisten = getCurrentWebview().onDragDropEvent(async (event) => {
      if (event.payload.type === 'enter' || event.payload.type === 'over') {
        setIsDragging(true);

        return;
      }

      setIsDragging(false);

      // Only the first dropped item is scanned
      if (event.payload.type !== 'drop' || event.payload.paths.length === 0) {
        return;
      }

      const path = event.payload.paths[0];
      setScanState({ status: 'scanning', path });

      try {
        setScanState({ status: 'done', report: await scanPath(path) });
      } catch (error) {
        setScanState({ status: 'failed', message: describeError(error) });
      }
    });

    return () => {
      unlisten.then((stopListening) => stopListening());
    };
  }, []);

  return (
    <main className={isDragging ? 'app dragging' : 'app'}>
      <header>
        <h1>WinProton</h1>
        <p className="muted">Arrastra la carpeta de un juego o su .exe para analizarlo</p>
      </header>

      {scanState.status === 'idle' && <div className="dropzone">Suelta aquí una carpeta o un .exe</div>}
      {scanState.status === 'scanning' && <div className="dropzone">Analizando {scanState.path}…</div>}
      {scanState.status === 'failed' && <div className="dropzone error">{scanState.message}</div>}
      {scanState.status === 'done' && <ScanReportView report={scanState.report} />}
    </main>
  );
}

export default App;
