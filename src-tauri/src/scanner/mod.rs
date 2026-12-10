//! Reads game folders and executables to find out what they need to run.

mod executable;
mod folder;
mod suggestions;
mod types;

use std::path::Path; // Location the user dropped

pub use types::{ExecutableRole, ScanError, ScanReport}; // Result shapes used by the library and the Tauri commands

// CONSTANTS
const DISC_IMAGE_EXTENSIONS: [&str; 8] = ["iso", "bin", "cue", "mdf", "mds", "nrg", "ccd", "img"];

// ENTRY POINT
/// Scans a dropped folder, or the folder of a dropped executable.
pub fn scan_path(path: &Path) -> Result<ScanReport, ScanError> {
    if !path.exists() {
        return Err(ScanError::NotFound);
    }

    // A folder is scanned as it is
    let mut report = if path.is_dir() {
        folder::scan_folder(path, None)
    } else {
        let extension = path
            .extension()
            .map(|extension| extension.to_string_lossy().to_lowercase())
            .unwrap_or_default();

        if DISC_IMAGE_EXTENSIONS.contains(&extension.as_str()) {
            return Err(ScanError::DiscImageNotYetSupported);
        }

        if extension != "exe" {
            return Err(ScanError::UnsupportedFile);
        }

        // An executable is scanned with its folder, so changes next to it are found
        let Some(parent) = path.parent() else {
            return Err(ScanError::UnsupportedFile);
        };

        folder::scan_folder(parent, Some(path))
    };

    suggestions::add_suggestions(&mut report);

    Ok(report)
}
