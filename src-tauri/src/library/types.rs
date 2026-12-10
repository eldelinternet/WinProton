//! Shapes of the library data sent to the interface.

use serde::Serialize; // Converting library data to JSON for the interface

use crate::scanner::{ScanError, ScanReport}; // Scan results attached to added games

/// A folder where games live, like a Steam library folder.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct LibraryFolder {
    pub id: i64,
    pub path: String,
    pub is_default: bool, // The folder inside C:\WinProton, which cannot be removed
    pub game_count: i64,
}

/// A game registered in the library.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Game {
    pub id: i64,
    pub name: String,
    pub install_path: String, // Folder the game runs from; never moved or modified
    pub main_executable: Option<String>, // Relative to install_path
    pub library_folder_id: Option<i64>, // None when the game lives outside every library folder
    pub added_at: String,     // UTC, as SQLite writes it
}

/// A game just added, with the scan that identified it.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AddedGame {
    pub game: Game,
    pub report: ScanReport,
}

/// Why a library operation failed.
#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum LibraryError {
    Database { message: String },
    Filesystem { message: String },
    FolderNotFound,
    NotAFolder,
    FolderAlreadyAdded,
    DefaultFolderCannotBeRemoved,
    NoGameExecutable, // The scan found no executable that looks like a game
    InstallerOnly,    // The folder holds an installer, not an installed game
    Scan { error: ScanError },
}

impl From<rusqlite::Error> for LibraryError {
    fn from(error: rusqlite::Error) -> Self {
        LibraryError::Database {
            message: error.to_string(),
        }
    }
}

impl From<std::io::Error> for LibraryError {
    fn from(error: std::io::Error) -> Self {
        LibraryError::Filesystem {
            message: error.to_string(),
        }
    }
}
