//! Inspects a single executable: format, graphics API, installer, protection and role.

use std::fs; // Reading the executable from disk
use std::path::Path; // Location of the executable being inspected

use goblin::pe::PE; // Parser for 32 and 64-bit Windows programs
use memchr::memmem; // Fast byte search for markers inside the binary

use super::types::{
    CopyProtection, DetectionSource, ExecutableFormat, ExecutableReport, ExecutableRole,
    GraphicsApi, GraphicsUsage, InstallerKind, ProtectionFinding, Subsystem, VersionDetails,
}; // Report shapes filled by this module

// CONSTANTS
pub const MAX_EXECUTABLE_BYTES: u64 = 512 * 1024 * 1024; // Larger files are data archives, not programs
const NEW_HEADER_OFFSET_FIELD: usize = 0x3C; // Where the MZ header stores the offset of the Windows header
const IMAGE_FILE_LARGE_ADDRESS_AWARE: u16 = 0x0020; // COFF flag that lets a 32-bit program use 4 GB
const IMAGE_SUBSYSTEM_WINDOWS_GUI: u16 = 2;
const IMAGE_SUBSYSTEM_WINDOWS_CUI: u16 = 3; // Console program

// Graphics libraries and the API each one belongs to
const GRAPHICS_LIBRARIES: [(&str, GraphicsApi); 16] = [
    ("ddraw.dll", GraphicsApi::DirectDraw),
    ("d3dim.dll", GraphicsApi::DirectDraw), // Direct3D immediate mode up to version 6
    ("d3dim700.dll", GraphicsApi::DirectDraw), // Direct3D 7
    ("d3drm.dll", GraphicsApi::DirectDraw), // Direct3D retained mode
    ("d3d8.dll", GraphicsApi::Direct3D8),
    ("d3d9.dll", GraphicsApi::Direct3D9),
    ("d3d10.dll", GraphicsApi::Direct3D10),
    ("d3d10_1.dll", GraphicsApi::Direct3D10),
    ("d3d11.dll", GraphicsApi::Direct3D11),
    ("d3d12.dll", GraphicsApi::Direct3D12),
    ("opengl32.dll", GraphicsApi::OpenGL),
    ("glide.dll", GraphicsApi::Glide),
    ("glide2x.dll", GraphicsApi::Glide),
    ("glide3x.dll", GraphicsApi::Glide),
    ("vulkan-1.dll", GraphicsApi::Vulkan),
    ("d3d10core.dll", GraphicsApi::Direct3D10),
];

// Byte markers each installer technology leaves in its stub
const INSTALLER_MARKERS: [(&[u8], InstallerKind); 3] = [
    (b"Inno Setup", InstallerKind::InnoSetup),
    (b"Nullsoft Install System", InstallerKind::Nsis),
    (b"InstallShield", InstallerKind::InstallShield),
];

// Section names added to the executable by disc protection wrappers
const PROTECTION_SECTIONS: [(&str, CopyProtection); 3] = [
    (".securom", CopyProtection::SecuRom),
    ("stxt774", CopyProtection::SafeDisc),
    ("stxt371", CopyProtection::SafeDisc),
];

// Byte markers disc protection wrappers leave in the executable
const PROTECTION_MARKERS: [(&[u8], CopyProtection); 1] =
    [(b"BoG_ *90.0&!!  Yy>", CopyProtection::SafeDisc)];

// Name fragments, lowercase, that reveal what an executable is for
const UNINSTALLER_NAMES: [&str; 2] = ["unins", "uninst"];
const REDISTRIBUTABLE_NAMES: [&str; 10] = [
    "vcredist",
    "vc_redist",
    "dxsetup",
    "dxwebsetup",
    "directx",
    "dotnetfx",
    "physx",
    "oalinst", // OpenAL installer
    "xnafx",
    "gfwlivesetup",
];
const INSTALLER_NAMES: [&str; 3] = ["setup", "install", "autorun"];
const TOOL_NAMES: [&str; 7] = [
    "config",
    "setting",
    "crash",
    "report",
    "update",
    "register",
    "rulemaker",
];

// FUNCTIONS
// Reads where the Windows header starts, if the MZ header points inside the file
fn read_new_header_offset(bytes: &[u8]) -> Option<usize> {
    let field = bytes.get(NEW_HEADER_OFFSET_FIELD..NEW_HEADER_OFFSET_FIELD + 4)?;
    let offset = u32::from_le_bytes([field[0], field[1], field[2], field[3]]) as usize;

    if offset + 4 > bytes.len() {
        return None;
    }

    Some(offset)
}

// Tells DOS, 16-bit, 32-bit and 64-bit programs apart from their headers
fn detect_format(bytes: &[u8]) -> Option<ExecutableFormat> {
    if !bytes.starts_with(b"MZ") {
        return None;
    }

    // A plain MZ program without a Windows header is a DOS program
    let Some(offset) = read_new_header_offset(bytes) else {
        return Some(ExecutableFormat::Dos);
    };

    let signature = &bytes[offset..offset + 4];

    if signature.starts_with(b"NE") {
        return Some(ExecutableFormat::Win16);
    }

    if signature != b"PE\0\0" {
        return Some(ExecutableFormat::Dos);
    }

    // The PE format is refined to 32 or 64 bits once goblin parses it
    Some(ExecutableFormat::Win32)
}

// Finds which installer technology built the stub, if any
fn detect_installer(bytes: &[u8]) -> Option<InstallerKind> {
    INSTALLER_MARKERS
        .iter()
        .find(|(marker, _)| memmem::find(bytes, marker).is_some())
        .map(|(_, kind)| *kind)
}

// Lists the graphics APIs from the import table first, then from names inside the binary
fn detect_graphics(imports: &[String], lowercase_bytes: &[u8]) -> Vec<GraphicsUsage> {
    let mut usages: Vec<GraphicsUsage> = Vec::new();

    // Check every known graphics library once
    for (library, api) in GRAPHICS_LIBRARIES {
        let source = if imports.iter().any(|import| import == library) {
            DetectionSource::Import
        } else if memmem::find(lowercase_bytes, library.as_bytes()).is_some() {
            DetectionSource::Reference
        } else {
            continue;
        };

        // Several libraries map to the same API: keep the strongest evidence
        match usages.iter_mut().find(|usage| usage.api == api) {
            Some(existing) if source == DetectionSource::Import => existing.source = source,
            Some(_) => {}
            None => usages.push(GraphicsUsage { api, source }),
        }
    }

    usages
}

// Copies the text fields of the version resource, if the program has one
fn read_version(pe: &PE) -> Option<VersionDetails> {
    let version_info = pe.resource_data.as_ref()?.version_info.as_ref()?;
    let strings = &version_info.string_info;

    let details = VersionDetails {
        company_name: strings.company_name(),
        product_name: strings.product_name(),
        file_description: strings.file_description(),
        file_version: strings.file_version(),
        product_version: strings.product_version(),
        original_filename: strings.original_filename(),
    };

    if details == VersionDetails::default() {
        return None;
    }

    Some(details)
}

// Looks for protection wrappers by section name and by known byte markers
fn detect_protection(pe: &PE, bytes: &[u8], path: &str) -> Vec<ProtectionFinding> {
    let mut findings: Vec<ProtectionFinding> = Vec::new();

    // Sections added by the wrapper
    for section in &pe.sections {
        let Ok(name) = section.name() else {
            continue;
        };

        let name = name.to_lowercase();

        for (section_name, protection) in PROTECTION_SECTIONS {
            if name == section_name {
                findings.push(ProtectionFinding {
                    protection,
                    path: path.to_string(),
                    evidence: format!("section {section_name}"),
                });
            }
        }
    }

    // Markers inside the code
    for (marker, protection) in PROTECTION_MARKERS {
        if memmem::find(bytes, marker).is_some() {
            findings.push(ProtectionFinding {
                protection,
                path: path.to_string(),
                evidence: "SafeDisc signature".to_string(),
            });
        }
    }

    findings
}

// Decides what the executable is for from its name, version text and contents
fn classify(
    file_name: &str,
    version: Option<&VersionDetails>,
    installer: Option<InstallerKind>,
    graphics: &[GraphicsUsage],
    subsystem: Option<Subsystem>,
) -> ExecutableRole {
    let description = version
        .and_then(|details| details.file_description.clone())
        .unwrap_or_default()
        .to_lowercase();

    let name_has = |fragments: &[&str]| {
        fragments
            .iter()
            .any(|fragment| file_name.contains(fragment))
    };

    // Checked from the most specific role to the most general one
    if name_has(&UNINSTALLER_NAMES) || description.contains("uninstall") {
        return ExecutableRole::Uninstaller;
    }

    if name_has(&REDISTRIBUTABLE_NAMES) || description.contains("redistributable") {
        return ExecutableRole::Redistributable;
    }

    if installer.is_some() || name_has(&INSTALLER_NAMES) || description.contains("setup") {
        return ExecutableRole::Installer;
    }

    if subsystem == Some(Subsystem::Console) || name_has(&TOOL_NAMES) {
        return ExecutableRole::Tool;
    }

    if !graphics.is_empty() {
        return ExecutableRole::Game;
    }

    ExecutableRole::Unknown
}

// ENTRY POINT
/// Reads one executable and reports everything WinProton needs to know about it.
pub fn inspect_executable(path: &Path, relative_path: &str) -> Result<ExecutableReport, String> {
    let bytes = fs::read(path).map_err(|error| error.to_string())?;
    let file_name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_lowercase())
        .unwrap_or_default();

    let Some(mut format) = detect_format(&bytes) else {
        return Err("not an executable (no MZ header)".to_string());
    };

    let mut report = ExecutableReport {
        path: relative_path.to_string(),
        size_bytes: bytes.len() as u64,
        format,
        subsystem: None,
        large_address_aware: false,
        imports: Vec::new(),
        graphics: Vec::new(),
        uses_games_for_windows_live: false,
        installer: detect_installer(&bytes),
        role: ExecutableRole::Unknown,
        version: None,
        copy_protection: Vec::new(),
    };

    // Only 32 and 64-bit programs carry imports, sections and version resources
    if format == ExecutableFormat::Win32 {
        let pe = PE::parse(&bytes).map_err(|error| format!("damaged PE header: {error}"))?;
        let lowercase_bytes = bytes.to_ascii_lowercase();

        if pe.is_64 {
            format = ExecutableFormat::Win64;
        }

        report.format = format;
        report.large_address_aware =
            pe.header.coff_header.characteristics & IMAGE_FILE_LARGE_ADDRESS_AWARE != 0;
        report.subsystem =
            pe.header
                .optional_header
                .map(|header| match header.windows_fields.subsystem {
                    IMAGE_SUBSYSTEM_WINDOWS_GUI => Subsystem::Gui,
                    IMAGE_SUBSYSTEM_WINDOWS_CUI => Subsystem::Console,
                    _ => Subsystem::Other,
                });
        report.imports = pe
            .libraries
            .iter()
            .map(|library| library.to_lowercase())
            .collect();
        report.graphics = detect_graphics(&report.imports, &lowercase_bytes);
        report.uses_games_for_windows_live =
            report.imports.iter().any(|import| import == "xlive.dll");
        report.version = read_version(&pe);
        report.copy_protection = detect_protection(&pe, &bytes, relative_path);
    }

    report.role = classify(
        &file_name,
        report.version.as_ref(),
        report.installer,
        &report.graphics,
        report.subsystem,
    );

    Ok(report)
}

#[cfg(test)]
mod tests {
    use super::*;

    // Builds the smallest buffer with an MZ header pointing to the given signature
    fn header_with_signature(signature: &[u8]) -> Vec<u8> {
        let mut bytes = vec![0u8; 0x80];
        bytes[..2].copy_from_slice(b"MZ");
        bytes[NEW_HEADER_OFFSET_FIELD..NEW_HEADER_OFFSET_FIELD + 4]
            .copy_from_slice(&0x40u32.to_le_bytes());
        bytes[0x40..0x40 + signature.len()].copy_from_slice(signature);
        bytes
    }

    #[test]
    fn detects_format_from_header() {
        assert_eq!(detect_format(b"not a program"), None);
        assert_eq!(
            detect_format(&header_with_signature(b"NE")),
            Some(ExecutableFormat::Win16)
        );
        assert_eq!(
            detect_format(&header_with_signature(b"PE\0\0")),
            Some(ExecutableFormat::Win32)
        );
        assert_eq!(
            detect_format(&header_with_signature(b"??")),
            Some(ExecutableFormat::Dos)
        );
    }

    #[test]
    fn prefers_import_over_reference() {
        let imports = vec!["d3d9.dll".to_string()];
        let usages = detect_graphics(&imports, b"... d3d9.dll ... d3d8.dll ...");

        assert_eq!(
            usages,
            vec![
                GraphicsUsage {
                    api: GraphicsApi::Direct3D8,
                    source: DetectionSource::Reference
                },
                GraphicsUsage {
                    api: GraphicsApi::Direct3D9,
                    source: DetectionSource::Import
                },
            ]
        );
    }

    #[test]
    fn classifies_by_name_before_contents() {
        let graphics = [GraphicsUsage {
            api: GraphicsApi::Direct3D9,
            source: DetectionSource::Import,
        }];

        assert_eq!(
            classify(
                "unins000.exe",
                None,
                Some(InstallerKind::InnoSetup),
                &[],
                None
            ),
            ExecutableRole::Uninstaller
        );
        assert_eq!(
            classify("dxsetup.exe", None, None, &graphics, None),
            ExecutableRole::Redistributable
        );
        assert_eq!(
            classify("autorun.exe", None, None, &[], None),
            ExecutableRole::Installer
        );
        assert_eq!(
            classify("fifa07.exe", None, None, &graphics, Some(Subsystem::Gui)),
            ExecutableRole::Game
        );
    }
}
