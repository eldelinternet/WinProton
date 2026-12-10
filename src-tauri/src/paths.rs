//! Where WinProton keeps its files: a short folder at the root of the system drive.

use std::env; // Reading the system drive letter
use std::fs; // Creating the folder layout
use std::io; // Errors from folder creation
use std::path::{Path, PathBuf}; // Building and normalizing paths

// CONSTANTS
const ROOT_FOLDER_NAME: &str = "WinProton"; // Short, ASCII-only name: old games break on long or accented paths
const FALLBACK_SYSTEM_DRIVE: &str = "C:";

// Subfolders created inside the root on every start
const LAYOUT: [&str; 5] = ["Games", "Runners", "Overlays", "Mirror", "Data"];

// FUNCTIONS
/// The WinProton folder on the system drive, usually `C:\WinProton`.
pub fn root() -> PathBuf {
    let drive = env::var("SystemDrive").unwrap_or_else(|_| FALLBACK_SYSTEM_DRIVE.to_string());

    PathBuf::from(format!("{drive}\\{ROOT_FOLDER_NAME}"))
}

/// The default library folder, where WinProton installs games.
pub fn default_games_folder() -> PathBuf {
    root().join("Games")
}

/// The SQLite database holding the library.
pub fn database_file() -> PathBuf {
    root().join("Data").join("library.db")
}

/// Turns a user path into an absolute one without a trailing separator, so equal folders compare equal.
pub fn normalize(path: &Path) -> io::Result<PathBuf> {
    let absolute = std::path::absolute(path)?;
    let text = absolute.to_string_lossy();

    // Keep "C:\" intact: only trim separators after a folder name
    let trimmed = if text.len() > 3 {
        text.trim_end_matches(['\\', '/'])
    } else {
        &text
    };

    Ok(PathBuf::from(trimmed))
}

// ENTRY POINT
/// Creates the WinProton folder and its subfolders if they are missing.
pub fn ensure_layout() -> io::Result<()> {
    let root = root();

    for folder in LAYOUT {
        fs::create_dir_all(root.join(folder))?;
    }

    Ok(())
}
