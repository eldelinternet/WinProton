//! The game library: library folders and registered games, stored in SQLite.

mod database;
mod types;

use std::path::Path; // Folders given by the user
use std::sync::{Mutex, MutexGuard}; // One connection shared by every command

use rusqlite::{Connection, OptionalExtension, params}; // SQLite queries

use crate::paths; // Location of C:\WinProton and its database
use crate::scanner::{ExecutableRole, ScanReport}; // Scan that identifies a game being added

pub use types::{AddedGame, Game, LibraryError, LibraryFolder}; // Shapes returned to the interface

// CONSTANTS
const SELECT_GAMES: &str =
    "SELECT id, name, install_path, main_executable, library_folder_id, added_at FROM games";

// FUNCTIONS
// Reads one games row into a Game
fn game_from_row(row: &rusqlite::Row) -> rusqlite::Result<Game> {
    Ok(Game {
        id: row.get(0)?,
        name: row.get(1)?,
        install_path: row.get(2)?,
        main_executable: row.get(3)?,
        library_folder_id: row.get(4)?,
        added_at: row.get(5)?,
    })
}

// Tells whether a path sits inside a folder, comparing without case like Windows does
fn is_inside(path: &str, folder: &str) -> bool {
    let path = path.to_lowercase();
    let folder = folder.to_lowercase();

    path == folder || path.starts_with(&format!("{}\\", folder.trim_end_matches('\\')))
}

// Picks a display name: the product name of the main executable, else the folder name
fn game_name(report: &ScanReport) -> String {
    let product_name = report
        .main_executable
        .as_ref()
        .and_then(|path| {
            report
                .executables
                .iter()
                .find(|executable| &executable.path == path)
        })
        .and_then(|executable| executable.version.as_ref())
        .and_then(|version| version.product_name.clone())
        .map(|name| name.trim().to_string())
        .filter(|name| !name.is_empty());

    product_name.unwrap_or_else(|| {
        Path::new(&report.root)
            .file_name()
            .map(|name| name.to_string_lossy().to_string())
            .unwrap_or_else(|| report.root.clone())
    })
}

// Registers the default library folder the first time the database is opened
fn ensure_default_folder(connection: &Connection) -> rusqlite::Result<()> {
    connection.execute(
        "INSERT INTO library_folders (path, is_default) VALUES (?1, 1) ON CONFLICT(path) DO NOTHING",
        params![paths::default_games_folder().to_string_lossy()],
    )?;

    Ok(())
}

// ENTRY POINT
/// The library, shared by every Tauri command.
pub struct Library {
    connection: Mutex<Connection>,
}

impl Library {
    /// Creates C:\WinProton if needed and opens the library database.
    pub fn open() -> Result<Self, LibraryError> {
        paths::ensure_layout()?;

        let connection = database::open(&paths::database_file())?;
        ensure_default_folder(&connection)?;

        Ok(Library {
            connection: Mutex::new(connection),
        })
    }

    // Locks the shared connection; a poisoned lock means an earlier command panicked mid-query
    fn connection(&self) -> Result<MutexGuard<'_, Connection>, LibraryError> {
        self.connection
            .lock()
            .map_err(|error| LibraryError::Database {
                message: error.to_string(),
            })
    }

    // Finds the deepest library folder that contains a path
    fn containing_folder(&self, path: &str) -> Result<Option<i64>, LibraryError> {
        let folders = self.folders()?;

        Ok(folders
            .iter()
            .filter(|folder| is_inside(path, &folder.path))
            .max_by_key(|folder| folder.path.len())
            .map(|folder| folder.id))
    }

    /// Lists the library folders, the default one first.
    pub fn folders(&self) -> Result<Vec<LibraryFolder>, LibraryError> {
        let connection = self.connection()?;
        let mut statement = connection.prepare(
            "SELECT folder.id, folder.path, folder.is_default, COUNT(game.id)
             FROM library_folders folder
             LEFT JOIN games game ON game.library_folder_id = folder.id
             GROUP BY folder.id
             ORDER BY folder.is_default DESC, folder.path",
        )?;

        let folders = statement
            .query_map([], |row| {
                Ok(LibraryFolder {
                    id: row.get(0)?,
                    path: row.get(1)?,
                    is_default: row.get(2)?,
                    game_count: row.get(3)?,
                })
            })?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        Ok(folders)
    }

    /// Adds an existing folder as a library folder.
    pub fn add_folder(&self, path: &Path) -> Result<LibraryFolder, LibraryError> {
        if !path.exists() {
            return Err(LibraryError::FolderNotFound);
        }

        if !path.is_dir() {
            return Err(LibraryError::NotAFolder);
        }

        let normalized = paths::normalize(path)?.to_string_lossy().to_string();
        let inserted = self.connection()?.execute(
            "INSERT INTO library_folders (path) VALUES (?1) ON CONFLICT(path) DO NOTHING",
            params![normalized],
        )?;

        if inserted == 0 {
            return Err(LibraryError::FolderAlreadyAdded);
        }

        // Games already registered inside the new folder now belong to it
        let folder_id = self.connection()?.last_insert_rowid();
        let games = self.games()?;

        for game in games
            .iter()
            .filter(|game| is_inside(&game.install_path, &normalized))
        {
            let deepest = self.containing_folder(&game.install_path)?;

            self.connection()?.execute(
                "UPDATE games SET library_folder_id = ?1 WHERE id = ?2",
                params![deepest, game.id],
            )?;
        }

        self.folders()?
            .into_iter()
            .find(|folder| folder.id == folder_id)
            .ok_or(LibraryError::FolderNotFound)
    }

    /// Removes a library folder from the list; its games and files stay where they are.
    pub fn remove_folder(&self, id: i64) -> Result<(), LibraryError> {
        let connection = self.connection()?;
        let is_default: Option<bool> = connection
            .query_row(
                "SELECT is_default FROM library_folders WHERE id = ?1",
                params![id],
                |row| row.get(0),
            )
            .optional()?;

        match is_default {
            None => Err(LibraryError::FolderNotFound),
            Some(true) => Err(LibraryError::DefaultFolderCannotBeRemoved),
            Some(false) => {
                connection.execute("DELETE FROM library_folders WHERE id = ?1", params![id])?;

                Ok(())
            }
        }
    }

    /// Lists every registered game by name.
    pub fn games(&self) -> Result<Vec<Game>, LibraryError> {
        let connection = self.connection()?;
        let mut statement =
            connection.prepare(&format!("{SELECT_GAMES} ORDER BY name COLLATE NOCASE"))?;

        let games = statement
            .query_map([], game_from_row)?
            .collect::<rusqlite::Result<Vec<_>>>()?;

        Ok(games)
    }

    /// Registers a scanned game where it is; adding the same folder again refreshes its main executable.
    pub fn register_game(&self, report: &ScanReport) -> Result<Game, LibraryError> {
        // A folder with installers but no game has to be installed first
        if report.main_executable.is_none() {
            let has_installer = report
                .executables
                .iter()
                .any(|executable| executable.role == ExecutableRole::Installer);

            return Err(if has_installer {
                LibraryError::InstallerOnly
            } else {
                LibraryError::NoGameExecutable
            });
        }

        let folder_id = self.containing_folder(&report.root)?;
        let connection = self.connection()?;

        connection.execute(
            "INSERT INTO games (name, install_path, main_executable, library_folder_id)
             VALUES (?1, ?2, ?3, ?4)
             ON CONFLICT(install_path) DO UPDATE SET main_executable = excluded.main_executable",
            params![
                game_name(report),
                report.root,
                report.main_executable,
                folder_id
            ],
        )?;

        let game = connection.query_row(
            &format!("{SELECT_GAMES} WHERE install_path = ?1"),
            params![report.root],
            game_from_row,
        )?;

        Ok(game)
    }

    /// Removes a game from the library without touching its files.
    pub fn remove_game(&self, id: i64) -> Result<(), LibraryError> {
        self.connection()?
            .execute("DELETE FROM games WHERE id = ?1", params![id])?;

        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn compares_paths_like_windows() {
        assert!(is_inside(
            "C:\\WinProton\\Games\\FIFA 07",
            "c:\\winproton\\games"
        ));
        assert!(is_inside("D:\\Juegos", "D:\\Juegos"));
        assert!(!is_inside("D:\\JuegosViejos\\GTA", "D:\\Juegos"));
    }
}
