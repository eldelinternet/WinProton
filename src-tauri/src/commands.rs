//! Tauri commands: the functions the interface can call.

use std::path::Path; // Turning paths from the interface into filesystem paths

use tauri::State; // Access to the shared library

use crate::icons::{self, GameIcon}; // Icons embedded in executables
use crate::library::{AddedGame, Game, Library, LibraryError, LibraryFolder}; // Library operations and shapes
use crate::scanner::{self, ScanError, ScanReport}; // Folder and executable scanning

// FUNCTIONS
// Scans on a worker thread so the window stays responsive during large scans
async fn scan_in_background(path: String) -> Result<ScanReport, ScanError> {
    tauri::async_runtime::spawn_blocking(move || scanner::scan_path(Path::new(&path)))
        .await
        .map_err(|error| ScanError::Internal {
            message: error.to_string(),
        })?
}

// ENTRY POINT
/// Scans a folder or executable without adding it to the library.
#[tauri::command]
pub async fn scan_path(path: String) -> Result<ScanReport, ScanError> {
    scan_in_background(path).await
}

/// Lists the library folders.
#[tauri::command]
pub fn list_library_folders(
    library: State<'_, Library>,
) -> Result<Vec<LibraryFolder>, LibraryError> {
    library.folders()
}

/// Adds a library folder.
#[tauri::command]
pub fn add_library_folder(
    library: State<'_, Library>,
    path: String,
) -> Result<LibraryFolder, LibraryError> {
    library.add_folder(Path::new(&path))
}

/// Removes a library folder from the list without touching its files.
#[tauri::command]
pub fn remove_library_folder(library: State<'_, Library>, id: i64) -> Result<(), LibraryError> {
    library.remove_folder(id)
}

/// Lists the registered games.
#[tauri::command]
pub fn list_games(library: State<'_, Library>) -> Result<Vec<Game>, LibraryError> {
    library.games()
}

/// Scans a dropped folder or executable and registers it as a game.
#[tauri::command]
pub async fn add_game(
    library: State<'_, Library>,
    path: String,
) -> Result<AddedGame, LibraryError> {
    let report = scan_in_background(path)
        .await
        .map_err(|error| LibraryError::Scan { error })?;
    let game = library.register_game(&report)?;

    Ok(AddedGame { game, report })
}

/// Removes a game from the library without touching its files.
#[tauri::command]
pub fn remove_game(library: State<'_, Library>, id: i64) -> Result<(), LibraryError> {
    library.remove_game(id)
}

/// Extracts the icon of an executable; None when it has none.
#[tauri::command]
pub async fn executable_icon(path: String) -> Option<GameIcon> {
    tauri::async_runtime::spawn_blocking(move || icons::executable_icon(Path::new(&path)))
        .await
        .ok()
        .flatten()
}
