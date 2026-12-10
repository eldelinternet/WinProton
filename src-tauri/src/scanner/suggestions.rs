//! Turns what the scanner found into recommendations for the main executable.

use super::types::{
    ExecutableFormat, ExecutableReport, ExistingChangeKind, GraphicsApi, ScanReport, Suggestion,
    SuggestionKind,
}; // Report shapes read and filled by this module

// CONSTANTS
// Graphics APIs each runner translates
const DXVK_APIS: [GraphicsApi; 4] = [
    GraphicsApi::Direct3D8, // Supported since DXVK 2.4
    GraphicsApi::Direct3D9,
    GraphicsApi::Direct3D10,
    GraphicsApi::Direct3D11,
];
const DGVOODOO_APIS: [GraphicsApi; 2] = [GraphicsApi::DirectDraw, GraphicsApi::Glide];

// FUNCTIONS
// Tells whether the main executable draws with any of the given APIs
fn uses_any(report: &ExecutableReport, apis: &[GraphicsApi]) -> bool {
    report
        .graphics
        .iter()
        .any(|usage| apis.contains(&usage.api))
}

// Tells whether the folder already carries a change of the given kind
fn has_change(scan: &ScanReport, kind: ExistingChangeKind) -> bool {
    scan.existing_changes
        .iter()
        .any(|change| change.kind == kind)
}

// Lists what the main executable needs, marking what the folder already has
fn suggest_for(scan: &ScanReport, main: &ExecutableReport) -> Vec<Suggestion> {
    let mut suggestions: Vec<Suggestion> = Vec::new();
    let mut add = |kind: SuggestionKind, already_applied: bool| {
        suggestions.push(Suggestion {
            kind,
            already_applied,
        });
    };

    // Programs WinProton does not run
    if main.format == ExecutableFormat::Dos {
        add(SuggestionKind::OutOfScope, false);

        return suggestions;
    }

    if main.format == ExecutableFormat::Win16 {
        add(SuggestionKind::WineVdm, false);
    }

    // Graphics translation
    if uses_any(main, &DXVK_APIS) {
        add(
            SuggestionKind::Dxvk,
            has_change(scan, ExistingChangeKind::Dxvk),
        );
    } else if uses_any(main, &DGVOODOO_APIS) {
        add(
            SuggestionKind::DgVoodoo2,
            has_change(scan, ExistingChangeKind::DgVoodoo2),
        );
    }

    // Games for Windows LIVE replacement
    if main.uses_games_for_windows_live {
        add(
            SuggestionKind::XLiveLess,
            has_change(scan, ExistingChangeKind::XLiveLess),
        );
    }

    // 4 GB patch, only meaningful for 32-bit games
    if main.format == ExecutableFormat::Win32 {
        add(SuggestionKind::LargeAddressAware, main.large_address_aware);
    }

    // Disc protection anywhere in the folder will block the game
    if !scan.copy_protection.is_empty() {
        add(SuggestionKind::CopyProtection, false);
    }

    suggestions
}

// ENTRY POINT
/// Fills the report's suggestions from its main executable.
pub fn add_suggestions(scan: &mut ScanReport) {
    let Some(main) = scan
        .main_executable
        .as_ref()
        .and_then(|path| scan.executables.iter().find(|report| &report.path == path))
    else {
        return;
    };

    scan.suggestions = suggest_for(scan, main);
}
