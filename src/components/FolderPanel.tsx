import { FolderOpen, Trash } from '@phosphor-icons/react'; // Folder and remove icons

import type { LibraryFolder } from '../types/library'; // Shape of a library folder

// TYPES
type FolderPanelProps = {
  folder: LibraryFolder;
  onRemove: () => void;
};

// ENTRY POINT
// Information panel of the selected library folder
export function FolderPanel({ folder, onRemove }: FolderPanelProps) {
  return (
    <aside className="side-panel" aria-label="Información de la carpeta">
      <header className="panel-header">
        <FolderOpen className="panel-glyph" size={64} weight="light" aria-hidden="true" />
        <div className="panel-title">
          <h2>{folder.isDefault ? 'Carpeta predeterminada' : 'Carpeta de biblioteca'}</h2>
          <p className="muted">{folder.gameCount === 1 ? '1 juego' : `${folder.gameCount} juegos`}</p>
        </div>
      </header>

      <p className="muted">
        WinProton busca e instala juegos en esta carpeta. Quitarla de la lista no borra ningún archivo.
      </p>

      <section className="panel-section">
        <h3>Información</h3>
        <dl className="info-rows">
          <div>
            <dt>Ruta</dt>
            <dd className="path">{folder.path}</dd>
          </div>
        </dl>
      </section>

      {!folder.isDefault && (
        <footer className="panel-footer">
          <button type="button" className="button-ghost danger" onClick={onRemove}>
            <Trash size={18} aria-hidden="true" />
            Quitar de la biblioteca
          </button>
        </footer>
      )}
    </aside>
  );
}
