//! Shapes of the scan report sent to the interface.

use serde::Serialize; // Converting the report to JSON for the interface

/// How a program is packaged, which decides what can run it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum ExecutableFormat {
    Dos,   // MS-DOS program, outside WinProton's scope
    Win16, // 16-bit Windows (NE), needs WineVDM on 64-bit Windows
    Win32, // 32-bit Windows (PE32)
    Win64, // 64-bit Windows (PE32+)
}

/// Whether a Windows program opens a window or runs in a console.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum Subsystem {
    Gui,
    Console,
    Other,
}

/// Graphics API a program draws with.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum GraphicsApi {
    DirectDraw, // DirectDraw and Direct3D 7 or older
    Direct3D8,
    Direct3D9,
    Direct3D10,
    Direct3D11,
    Direct3D12,
    OpenGL,
    Glide, // 3dfx Voodoo cards
    Vulkan,
}

/// How a graphics library was found inside the program.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum DetectionSource {
    Import,    // Listed in the import table: loaded at startup
    Reference, // Only its name appears in the binary: probably loaded at runtime
}

/// One graphics API a program uses and how it was detected.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GraphicsUsage {
    pub api: GraphicsApi,
    pub source: DetectionSource,
}

/// Installer technology, which decides how to point it to another folder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum InstallerKind {
    InnoSetup,
    Nsis,
    InstallShield,
}

/// What an executable is for inside a game folder.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum ExecutableRole {
    Game,
    Installer,
    Redistributable, // DirectX, Visual C++, PhysX and similar runtimes
    Uninstaller,
    Tool, // Configuration utilities, crash reporters, updaters
    Unknown,
}

/// Disc copy protection that modern Windows no longer supports.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum CopyProtection {
    SafeDisc,
    SecuRom,
    StarForce,
}

/// A sign of copy protection and where it was found.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProtectionFinding {
    pub protection: CopyProtection,
    pub path: String, // File that carries the sign, relative to the scanned folder
    pub evidence: String, // Section name, file name or marker that matched
}

/// Text fields of the version resource embedded in a Windows program.
#[derive(Debug, Clone, Default, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct VersionDetails {
    pub company_name: Option<String>,
    pub product_name: Option<String>,
    pub file_description: Option<String>,
    pub file_version: Option<String>,
    pub product_version: Option<String>,
    pub original_filename: Option<String>,
}

/// Everything learned about one executable.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExecutableReport {
    pub path: String, // Relative to the scanned folder
    pub size_bytes: u64,
    pub format: ExecutableFormat,
    pub subsystem: Option<Subsystem>, // Only known for 32 and 64-bit programs
    pub large_address_aware: bool,    // 32-bit program already allowed to use 4 GB
    pub imports: Vec<String>,         // Lowercase DLL names from the import table
    pub graphics: Vec<GraphicsUsage>,
    pub uses_games_for_windows_live: bool,
    pub installer: Option<InstallerKind>,
    pub role: ExecutableRole,
    pub version: Option<VersionDetails>,
    pub copy_protection: Vec<ProtectionFinding>,
}

/// A library placed next to the game by a previous fix or mod.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum ExistingChangeKind {
    Dxvk,
    DgVoodoo2,
    XLiveLess,
    GamesForWindowsLive, // Microsoft's original xlive.dll
    AsiLoader,           // Loads .asi mods into the game
    Unknown,             // A system library name that does not belong in a game folder
}

/// A change already present in the folder, so it is not applied twice.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExistingChange {
    pub path: String,
    pub kind: ExistingChangeKind,
}

/// What WinProton recommends for the main executable.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub enum SuggestionKind {
    Dxvk,              // Direct3D 8 to 11 translated to Vulkan
    DgVoodoo2,         // DirectDraw, old Direct3D and Glide
    WineVdm,           // 16-bit Windows programs
    XLiveLess,         // Replaces the shut down Games for Windows LIVE
    LargeAddressAware, // Let a 32-bit game use 4 GB of memory
    OutOfScope,        // DOS programs belong to DOSBox
    CopyProtection,    // Disc protection that will block the game
}

/// One recommendation and whether the folder already has it.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Suggestion {
    pub kind: SuggestionKind,
    pub already_applied: bool,
}

/// A file that could not be read and why.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SkippedFile {
    pub path: String,
    pub reason: String,
}

/// Result of scanning a folder or an executable.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScanReport {
    pub root: String,          // Folder that was scanned
    pub total_size_bytes: u64, // Every file in the folder, up to the depth limit
    pub file_count: u64,
    pub main_executable: Option<String>, // Most likely game executable, relative to root
    pub executables: Vec<ExecutableReport>,
    pub existing_changes: Vec<ExistingChange>,
    pub copy_protection: Vec<ProtectionFinding>,
    pub suggestions: Vec<Suggestion>,
    pub skipped: Vec<SkippedFile>,
}

/// Why a dropped path could not be scanned.
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum ScanError {
    NotFound,
    DiscImageNotYetSupported, // Disc images arrive with the library stage
    UnsupportedFile,
    Internal { message: String },
}
