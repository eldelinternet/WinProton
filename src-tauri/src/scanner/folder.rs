//! Walks a game folder: finds executables, changes already applied and protection files.

use std::fs; // Reading proxy libraries
use std::path::Path; // Paths inside the scanned folder

use memchr::memmem; // Fast byte search for library signatures
use walkdir::WalkDir; // Recursive folder traversal

use super::executable; // Inspection of each executable found
use super::types::{
    CopyProtection, DetectionSource, ExecutableReport, ExecutableRole, ExistingChange,
    ExistingChangeKind, ProtectionFinding, ScanReport, SkippedFile,
}; // Report shapes filled by this module

// CONSTANTS
const MAX_SCAN_DEPTH: usize = 6; // Game folders rarely nest executables deeper
const MAX_SIZE_SCORE: u64 = 20; // Size helps pick the game up to 20 MB, then stops counting

// Library names that fixes and mods place next to the game executable
const PROXY_LIBRARIES: [&str; 14] = [
    "d3d8.dll",
    "d3d9.dll",
    "d3d10core.dll",
    "d3d11.dll",
    "dxgi.dll",
    "ddraw.dll",
    "d3dimm.dll",
    "glide.dll",
    "glide2x.dll",
    "glide3x.dll",
    "xlive.dll",
    "dinput8.dll",
    "dsound.dll",
    "winmm.dll",
];

// Lowercase byte signatures that identify who built a proxy library
const PROXY_SIGNATURES: [(&[u8], ExistingChangeKind); 4] = [
    (b"dxvk", ExistingChangeKind::Dxvk),
    (b"dgvoodoo", ExistingChangeKind::DgVoodoo2),
    (b"xliveless", ExistingChangeKind::XLiveLess),
    (b"asi loader", ExistingChangeKind::AsiLoader),
];

// Files, lowercase, that disc protection installs next to the game
const PROTECTION_FILES: [(&str, CopyProtection); 10] = [
    ("00000001.tmp", CopyProtection::SafeDisc),
    ("clcd16.dll", CopyProtection::SafeDisc),
    ("clcd32.dll", CopyProtection::SafeDisc),
    ("clokspl.exe", CopyProtection::SafeDisc),
    ("dplayerx.dll", CopyProtection::SafeDisc),
    ("drvmgt.dll", CopyProtection::SafeDisc),
    ("secdrv.sys", CopyProtection::SafeDisc),
    ("paul.dll", CopyProtection::SecuRom), // SecuROM product activation
    ("protect.dll", CopyProtection::StarForce),
    ("protect.exe", CopyProtection::StarForce),
];

// FUNCTIONS
// Writes a path relative to the scanned folder with Windows separators
fn relative_path(root: &Path, path: &Path) -> String {
    path.strip_prefix(root)
        .unwrap_or(path)
        .to_string_lossy()
        .replace('/', "\\")
}

// Counts how many folders deep a relative path sits
fn depth_of(relative_path: &str) -> u64 {
    relative_path.matches('\\').count() as u64
}

// Tells which fix or mod a proxy library comes from
fn identify_proxy_library(path: &Path, file_name: &str) -> Result<ExistingChangeKind, String> {
    let bytes = fs::read(path)
        .map_err(|error| error.to_string())?
        .to_ascii_lowercase();

    // A known signature settles it
    for (signature, kind) in PROXY_SIGNATURES {
        if memmem::find(&bytes, signature).is_some() {
            return Ok(kind);
        }
    }

    // Microsoft's own xlive.dll means Games for Windows LIVE is still in place
    if file_name == "xlive.dll" && memmem::find(&bytes, b"microsoft").is_some() {
        return Ok(ExistingChangeKind::GamesForWindowsLive);
    }

    Ok(ExistingChangeKind::Unknown)
}

// Rates how likely an executable is to be the game itself
fn score_candidate(report: &ExecutableReport) -> u64 {
    if report.role != ExecutableRole::Game {
        return 0;
    }

    let size_score = (report.size_bytes / (1024 * 1024)).min(MAX_SIZE_SCORE);
    let import_score = if report
        .graphics
        .iter()
        .any(|usage| usage.source == DetectionSource::Import)
    {
        30
    } else {
        10
    };

    // Executables closer to the root are more likely to be the one players launch
    (100 + import_score + size_score).saturating_sub(depth_of(&report.path) * 5)
}

// Chooses the dropped executable, or the best rated game executable
fn pick_main_executable(
    executables: &[ExecutableReport],
    preferred: Option<&str>,
) -> Option<String> {
    if let Some(preferred) = preferred {
        return Some(preferred.to_string());
    }

    executables
        .iter()
        .filter(|report| report.role == ExecutableRole::Game)
        .max_by_key(|report| score_candidate(report))
        .map(|report| report.path.clone())
}

// Orders executables: the main one first, then by role, then by path
fn sort_executables(executables: &mut [ExecutableReport], main_executable: Option<&str>) {
    executables.sort_by_key(|report| {
        let is_main = Some(report.path.as_str()) == main_executable;

        (!is_main, report.role as u8, report.path.to_lowercase())
    });
}

// ENTRY POINT
/// Scans a folder and, when given, treats one executable inside it as the main one.
pub fn scan_folder(root: &Path, preferred: Option<&Path>) -> ScanReport {
    let mut executables: Vec<ExecutableReport> = Vec::new();
    let mut existing_changes: Vec<ExistingChange> = Vec::new();
    let mut copy_protection: Vec<ProtectionFinding> = Vec::new();
    let mut skipped: Vec<SkippedFile> = Vec::new();
    let mut total_size_bytes: u64 = 0;
    let mut file_count: u64 = 0;

    // Visit every file up to the depth limit
    for entry in WalkDir::new(root).max_depth(MAX_SCAN_DEPTH) {
        let entry = match entry {
            Ok(entry) => entry,
            Err(error) => {
                // An unreadable folder must not stop the whole scan; it is reported instead
                skipped.push(SkippedFile {
                    path: error
                        .path()
                        .map(|path| relative_path(root, path))
                        .unwrap_or_default(),
                    reason: error.to_string(),
                });

                continue;
            }
        };

        if !entry.file_type().is_file() {
            continue;
        }

        // Count every file towards the folder size; an unreadable size counts as zero
        let size = entry.metadata().map(|metadata| metadata.len()).unwrap_or(0);
        total_size_bytes += size;
        file_count += 1;

        let path = entry.path();
        let relative = relative_path(root, path);
        let file_name = entry.file_name().to_string_lossy().to_lowercase();

        // Files left by disc protection
        if let Some((_, protection)) = PROTECTION_FILES.iter().find(|(name, _)| *name == file_name)
        {
            copy_protection.push(ProtectionFinding {
                protection: *protection,
                path: relative.clone(),
                evidence: format!("file {file_name}"),
            });
        }

        // Libraries placed by earlier fixes or mods
        if PROXY_LIBRARIES.contains(&file_name.as_str()) {
            match identify_proxy_library(path, &file_name) {
                Ok(kind) => existing_changes.push(ExistingChange {
                    path: relative.clone(),
                    kind,
                }),
                Err(reason) => skipped.push(SkippedFile {
                    path: relative.clone(),
                    reason,
                }),
            }
        }

        if !file_name.ends_with(".exe") {
            continue;
        }

        // Executables larger than the limit are skipped with a reason instead of read
        if size > executable::MAX_EXECUTABLE_BYTES {
            skipped.push(SkippedFile {
                path: relative,
                reason: format!("too large ({size} bytes)"),
            });

            continue;
        }

        match executable::inspect_executable(path, &relative) {
            Ok(report) => executables.push(report),
            Err(reason) => skipped.push(SkippedFile {
                path: relative,
                reason,
            }),
        }
    }

    // Protection found inside executables joins the protection found as files
    for report in &executables {
        copy_protection.extend(report.copy_protection.iter().cloned());
    }

    let preferred_relative = preferred.map(|path| relative_path(root, path));
    let main_executable = pick_main_executable(&executables, preferred_relative.as_deref());

    sort_executables(&mut executables, main_executable.as_deref());

    ScanReport {
        root: root.to_string_lossy().to_string(),
        total_size_bytes,
        file_count,
        main_executable,
        executables,
        existing_changes,
        copy_protection,
        suggestions: Vec::new(), // Filled by the suggestions module once the folder is known
        skipped,
    }
}
