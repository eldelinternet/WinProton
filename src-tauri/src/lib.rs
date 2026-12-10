pub mod scanner; // Reads game folders and executables

use std::path::Path; // Turning the dropped path into a filesystem path

use scanner::{ScanError, ScanReport}; // Result shapes returned to the interface

// FUNCTIONS
// Scans a dropped folder or executable without blocking the interface
#[tauri::command]
async fn scan_path(path: String) -> Result<ScanReport, ScanError> {
    tauri::async_runtime::spawn_blocking(move || scanner::scan_path(Path::new(&path)))
        .await
        .map_err(|error| ScanError::Internal {
            message: error.to_string(),
        })?
}

// ENTRY POINT
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![scan_path])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
