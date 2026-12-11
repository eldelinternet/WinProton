//! Extracts the icon embedded in a Windows executable, as an image the interface can show.

use std::fs; // Reading the executable
use std::path::Path; // Location of the executable

use base64::Engine; // Encoding the image for a data URL
use goblin::pe::PE; // Sections and data directories of the executable
use serde::Serialize; // Sending the icon to the interface

// CONSTANTS
const RT_ICON: u32 = 3; // Resource type of one icon image
const RT_GROUP_ICON: u32 = 14; // Resource type of an icon group (the list of sizes)
const SUBDIRECTORY_FLAG: u32 = 0x8000_0000; // High bit of an entry offset: it points to another directory
const NAME_IS_STRING_FLAG: u32 = 0x8000_0000; // High bit of an entry name: it is a string, not an id
const PNG_SIGNATURE: &[u8] = b"\x89PNG"; // Large icons since Windows Vista are stored as PNG
const GROUP_ENTRY_SIZE: usize = 14; // GRPICONDIRENTRY
const ICO_HEADER_SIZE: usize = 6; // ICONDIR
const ICO_ENTRY_SIZE: usize = 16; // ICONDIRENTRY
const MAX_ICON_BYTES: usize = 4 * 1024 * 1024; // Guards against damaged size fields

// TYPES
/// An icon ready to put in an <img>.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct GameIcon {
    pub data_url: String,
    pub width: u32, // Pixels; lets the interface scale small icons without blurring them
    pub height: u32,
}

// One size listed in an icon group
#[derive(Debug, Clone, Copy)]
struct GroupEntry {
    width: u32,
    height: u32,
    color_count: u8,
    planes: u16,
    bit_count: u16,
    id: u16, // Id of the RT_ICON resource holding the image
}

// FUNCTIONS
// Reads a little-endian u16 at an offset, if the bytes are there
fn read_u16(bytes: &[u8], offset: usize) -> Option<u16> {
    let slice = bytes.get(offset..offset + 2)?;

    Some(u16::from_le_bytes([slice[0], slice[1]]))
}

// Reads a little-endian u32 at an offset, if the bytes are there
fn read_u32(bytes: &[u8], offset: usize) -> Option<u32> {
    let slice = bytes.get(offset..offset + 4)?;

    Some(u32::from_le_bytes([slice[0], slice[1], slice[2], slice[3]]))
}

// Translates a virtual address into a position in the file through the section table
fn rva_to_offset(pe: &PE, rva: u32) -> Option<usize> {
    pe.sections.iter().find_map(|section| {
        let span = section.virtual_size.max(section.size_of_raw_data);
        let inside = rva >= section.virtual_address && rva < section.virtual_address + span;

        inside.then(|| (rva - section.virtual_address + section.pointer_to_raw_data) as usize)
    })
}

// Lists the (name or id, offset) entries of a resource directory
fn directory_entries(bytes: &[u8], directory: usize) -> Vec<(u32, u32)> {
    let named = read_u16(bytes, directory + 12).unwrap_or(0) as usize;
    let by_id = read_u16(bytes, directory + 14).unwrap_or(0) as usize;

    (0..named + by_id)
        .filter_map(|index| {
            let entry = directory + 16 + index * 8;

            Some((read_u32(bytes, entry)?, read_u32(bytes, entry + 4)?))
        })
        .collect()
}

// Follows a directory entry that must point to another directory
fn subdirectory(root: usize, offset: u32) -> Option<usize> {
    (offset & SUBDIRECTORY_FLAG != 0).then(|| root + (offset & !SUBDIRECTORY_FLAG) as usize)
}

// Reads the bytes of a resource from its language level: the first language wins
fn resource_bytes<'a>(pe: &PE, bytes: &'a [u8], root: usize, languages: usize) -> Option<&'a [u8]> {
    let (_, data_entry_offset) = *directory_entries(bytes, languages).first()?;

    // The language level points to a data entry, never to another directory
    if data_entry_offset & SUBDIRECTORY_FLAG != 0 {
        return None;
    }

    let data_entry = root + data_entry_offset as usize;
    let data_rva = read_u32(bytes, data_entry)?;
    let size = read_u32(bytes, data_entry + 4)? as usize;

    if size > MAX_ICON_BYTES {
        return None;
    }

    let start = rva_to_offset(pe, data_rva)?;

    bytes.get(start..start + size)
}

// Finds the directory of names for one resource type
fn type_directory(bytes: &[u8], root: usize, resource_type: u32) -> Option<usize> {
    directory_entries(bytes, root)
        .into_iter()
        .find(|(name, _)| name & NAME_IS_STRING_FLAG == 0 && *name == resource_type)
        .and_then(|(_, offset)| subdirectory(root, offset))
}

// Parses an icon group and picks its largest, most colorful size
fn best_group_entry(group: &[u8]) -> Option<GroupEntry> {
    let count = read_u16(group, 4)? as usize;

    (0..count)
        .filter_map(|index| {
            let entry = 6 + index * GROUP_ENTRY_SIZE;
            let width = *group.get(entry)? as u32;
            let height = *group.get(entry + 1)? as u32;

            Some(GroupEntry {
                width: if width == 0 { 256 } else { width }, // 0 means 256 in the icon format
                height: if height == 0 { 256 } else { height },
                color_count: *group.get(entry + 2)?,
                planes: read_u16(group, entry + 4)?,
                bit_count: read_u16(group, entry + 6)?,
                id: read_u16(group, entry + 12)?,
            })
        })
        .max_by_key(|entry| (entry.width * entry.height, entry.bit_count))
}

// Wraps one icon image in a single-entry .ico file, which the webview can display
fn build_ico(entry: &GroupEntry, image: &[u8]) -> Vec<u8> {
    let mut ico = Vec::with_capacity(ICO_HEADER_SIZE + ICO_ENTRY_SIZE + image.len());

    // ICONDIR: reserved, type 1 (icon), one image
    ico.extend_from_slice(&[0, 0, 1, 0, 1, 0]);

    // ICONDIRENTRY: sizes over 255 are written as 0
    ico.push(if entry.width >= 256 {
        0
    } else {
        entry.width as u8
    });
    ico.push(if entry.height >= 256 {
        0
    } else {
        entry.height as u8
    });
    ico.push(entry.color_count);
    ico.push(0);
    ico.extend_from_slice(&entry.planes.to_le_bytes());
    ico.extend_from_slice(&entry.bit_count.to_le_bytes());
    ico.extend_from_slice(&(image.len() as u32).to_le_bytes());
    ico.extend_from_slice(&((ICO_HEADER_SIZE + ICO_ENTRY_SIZE) as u32).to_le_bytes());

    ico.extend_from_slice(image);
    ico
}

// ENTRY POINT
/// Returns the largest icon of an executable, or None when it has none or cannot be read.
pub fn executable_icon(path: &Path) -> Option<GameIcon> {
    let bytes = fs::read(path).ok()?;
    let pe = PE::parse(&bytes).ok()?;
    let optional_header = pe.header.optional_header?;
    let resource_table = optional_header.data_directories.get_resource_table()?;
    let root = rva_to_offset(&pe, resource_table.virtual_address)?;

    // The first icon group is the one Explorer shows for the file
    let groups = type_directory(&bytes, root, RT_GROUP_ICON)?;
    let (_, first_group) = *directory_entries(&bytes, groups).first()?;
    let group = resource_bytes(&pe, &bytes, root, subdirectory(root, first_group)?)?;
    let entry = best_group_entry(group)?;

    // The chosen size lives in an RT_ICON resource with the id the group gives
    let icons = type_directory(&bytes, root, RT_ICON)?;
    let (_, icon_offset) = directory_entries(&bytes, icons)
        .into_iter()
        .find(|(name, _)| *name == entry.id as u32)?;
    let image = resource_bytes(&pe, &bytes, root, subdirectory(root, icon_offset)?)?;

    let (mime, payload) = if image.starts_with(PNG_SIGNATURE) {
        ("image/png", image.to_vec())
    } else {
        ("image/x-icon", build_ico(&entry, image))
    };

    Some(GameIcon {
        data_url: format!(
            "data:{mime};base64,{}",
            base64::engine::general_purpose::STANDARD.encode(payload)
        ),
        width: entry.width,
        height: entry.height,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn picks_the_largest_and_deepest_icon() {
        // Group header (reserved, type, count 2) followed by a 32x32 4-bit and a 48x48 32-bit entry
        let mut group = vec![0, 0, 1, 0, 2, 0];
        group.extend_from_slice(&[32, 32, 16, 0, 1, 0, 4, 0, 0, 0, 0, 0, 1, 0]);
        group.extend_from_slice(&[48, 48, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 2, 0]);

        let entry = best_group_entry(&group).unwrap();

        assert_eq!((entry.width, entry.bit_count, entry.id), (48, 32, 2));
    }

    #[test]
    fn writes_a_valid_single_image_ico() {
        let entry = GroupEntry {
            width: 256,
            height: 256,
            color_count: 0,
            planes: 1,
            bit_count: 32,
            id: 1,
        };
        let ico = build_ico(&entry, &[1, 2, 3]);

        assert_eq!(&ico[..6], &[0, 0, 1, 0, 1, 0]);
        assert_eq!(ico[6], 0); // 256 is written as 0
        assert_eq!(read_u32(&ico, 18), Some(22)); // Image starts right after the headers
        assert_eq!(&ico[22..], &[1, 2, 3]);
    }
}
