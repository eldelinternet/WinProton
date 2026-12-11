mod commands; // Functions the interface can call
pub mod icons; // Icons embedded in game executables
mod library; // Library folders and registered games
mod paths; // Location of C:\WinProton
pub mod scanner; // Reads game folders and executables

use tauri::Manager; // Registering the library as shared state

use library::Library; // The game library opened at startup

// ENTRY POINT
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Without its folder and database WinProton cannot work, so a failure stops the start
            let library = Library::open().map_err(|error| format!("{error:?}"))?;
            app.manage(library);

            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::scan_path,
            commands::executable_icon,
            commands::list_library_folders,
            commands::add_library_folder,
            commands::remove_library_folder,
            commands::list_games,
            commands::add_game,
            commands::remove_game,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
