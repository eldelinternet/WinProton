import { useEffect, useState } from 'react'; // Component state and the first load

import { open } from '@tauri-apps/plugin-dialog'; // Native folder picker

import { describeError } from '../labels'; // Readable error messages
import { addLibraryFolder, listLibraryFolders, removeLibraryFolder } from '../services/library'; // Library folder commands
import type { LibraryFolder } from '../types/library'; // Shape of a library folder

// COMPONENTS
// One library folder with its game count and remove button
function FolderRow({ folder, onRemove }: { folder: LibraryFolder; onRemove: (folder: LibraryFolder) => void }) {
  return (
    <li className="folder-row">
      <div>
        <p className="path">{folder.path}</p>
        <p className="muted">
          {folder.gameCount === 1 ? '1 juego' : `${folder.gameCount} juegos`}
          {folder.isDefault && ' · Predeterminada'}
        </p>
      </div>
      {!folder.isDefault && (
        <button type="button" className="secondary" onClick={() => onRemove(folder)}>
          Quitar
        </button>
      )}
    </li>
  );
}

// ENTRY POINT
// Library folders: the default one in C:\WinProton plus any the user adds
export function LibraryFolders({ onChange }: { onChange: () => void }) {
  const [folders, setFolders] = useState<LibraryFolder[]>([]);
  const [message, setMessage] = useState<string | null>(null);

  // Reload the list after every change
  async function refresh() {
    try {
      setFolders(await listLibraryFolders());
    } catch (error) {
      setMessage(describeError(error));
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  // Ask Windows for a folder and add it
  async function handleAdd() {
    const path = await open({ directory: true, title: 'Elegir carpeta de biblioteca' });

    if (typeof path !== 'string') {
      return;
    }

    try {
      await addLibraryFolder(path);
      setMessage(null);
      await refresh();
      onChange();
    } catch (error) {
      setMessage(describeError(error));
    }
  }

  // Remove a folder from the list; files are never touched
  async function handleRemove(folder: LibraryFolder) {
    try {
      await removeLibraryFolder(folder.id);
      setMessage(null);
      await refresh();
      onChange();
    } catch (error) {
      setMessage(describeError(error));
    }
  }

  return (
    <section className="card">
      <div className="card-header">
        <h2>Carpetas de biblioteca</h2>
        <button type="button" onClick={handleAdd}>
          Agregar carpeta
        </button>
      </div>
      <p className="muted">
        WinProton busca e instala juegos en estas carpetas. Quitar una carpeta de la lista no borra ningún archivo.
      </p>
      {message && <p className="error-text">{message}</p>}
      <ul className="folder-list">
        {folders.map((folder) => (
          <FolderRow key={folder.id} folder={folder} onRemove={handleRemove} />
        ))}
      </ul>
    </section>
  );
}
