# Research

Sources, licenses and libraries WinProton can build on, and what each one means for the
project. Checked in December 2026; licenses change, so check again before shipping a feature
that depends on one of them.

## Summary

| Need | Choice | License | How WinProton gets it |
|---|---|---|---|
| Direct3D 8–11 | DXVK | zlib | Download the official release from GitHub |
| DirectDraw (2D) | cnc-ddraw | MIT | Download the official release from GitHub |
| Direct3D 7 and older, Glide | dgVoodoo2 | Freeware, restricted | **Open question**: the author forbids bundling in launchers |
| 16-bit Windows | WineVDM (otvdm) | GPL-2.0 (Wine parts LGPL-2.1) | Download the official release from GitHub |
| Games for Windows LIVE | XLiveLessNess | LGPL-2.1 | Download from its GitLab |
| Copy protection signatures | Detect It Easy, BinaryObjectScanner | MIT | Port signatures to the Rust scanner, with credit |
| Covers | Executable icon; SteamGridDB opt-in | Personal use only | User's own API key |
| Recipe knowledge | Our own recipes; link to PCGamingWiki | CC BY-NC-SA 3.0 (PCGW) | Never copy PCGW text into recipes |
| Disc images | Windows `Mount-DiskImage` for ISO; a Rust reader for the rest | — | See [Disc images](#disc-images) |
| Mirror folder | `std::fs::hard_link`, `junction` crate | MIT/Apache | Cargo |

Rule for every runner: WinProton downloads it **from the official source, unmodified, on the
user's machine**, shows its name and license, and never hosts a copy.

## Runners

### DXVK

- Repository: <https://github.com/doitsujin/dxvk>, releases at `/releases`.
- License: zlib/libpng. Use and redistribution are allowed, including inside other software,
  as long as its origin is not misrepresented.
- **Direct3D 8 is supported since DXVK 2.4** (July 2024), when D8VK was merged. Its `d3d8.dll`
  is built on DXVK's `d3d9.dll`, so both files go next to the game. This covers FIFA 07, which
  imports Direct3D 8.
- On Windows the DLLs go in the game folder (in WinProton, the mirror folder), using the `x32`
  build for 32-bit games.
- If a game ships its own `d3d8.dll` or `d3d9.dll`, the scanner already reports it as an
  existing change; WinProton must not overwrite it silently.
- Needs a GPU with Vulkan. WinProton should check for Vulkan before suggesting DXVK and fall
  back to running without it.

### cnc-ddraw

- Repository: <https://github.com/FunkyFr3sh/cnc-ddraw>.
- License: MIT.
- Reimplements DirectDraw with GDI, OpenGL or Direct3D 9. Fixes black screens, slowness and
  broken Alt+Tab in classic 2D games.
- Does **not** support Direct3D games: only games with a DirectDraw (software) renderer.
- Because its license is permissive, it should be the first choice for 2D DirectDraw games,
  ahead of dgVoodoo2.

### dgVoodoo2

- Official site and readme: <https://dege.freeweb.hu/dgVoodoo2/ReadmeGeneral/>. Version 2.87.6
  (October 2026).
- Closed-source freeware. Its "Redistribution rights" say:
  1. Games and mods may ship unmodified dgVoodoo files.
  2. Hosting it as a standalone component requires the original, unmodified .zip.
  3. "You cannot bundle dgVoodoo inside launchers or frameworks, for general use across
     multiple applications."
- The author has objected publicly to Lutris bundling it, and LANCommander stopped hosting it.
- **Consequence:** WinProton must never ship or mirror dgVoodoo2. Whether downloading the
  official .zip on the user's request is acceptable under rule 3 is unclear.
- **Decision pending:** ask the author for permission before building the integration. Until
  then, the user can point WinProton to a dgVoodoo2 folder they downloaded themselves.

### WineVDM (otvdm)

- Repository: <https://github.com/otya128/winevdm>. Latest stable release 0.9.0
  (`otvdm-v0.9.0.zip`); newer development builds come from AppVeyor.
- License: GPL-2.0, with Wine parts under LGPL-2.1-or-later.
- Runs 16-bit Windows programs, mainly old installers, on 64-bit Windows.

### Games for Windows LIVE replacements

- **XLiveLessNess (XLLN)**: <https://gitlab.com/GlitchyScripts/xlivelessness>. LGPL-2.1. A full
  rewrite of GFWL with game-specific modules.
- The original **xliveless** (GTA IV) has no stated license and its mirror is archived. Avoid
  it.
- **xlive-steamworks** (MIT) bridges to Steamworks. Useful only for Steam copies.
- Decision: XLLN by default.

## Copy protection

- SafeDisc and some SecuROM versions rely on a driver (`secdrv.sys`) that Microsoft disabled by
  update in 2015 and that Windows 10 and 11 do not include. WinProton can only detect them and explain why the game will not start. It never
  provides a way around them; the user may add their own files through "Archivos locales".
- **Detect It Easy**: <https://github.com/horsicq/Detect-It-Easy>. MIT. About 2,400 rules in JS
  under `db/`.
- **BinaryObjectScanner** (formerly BurnOutSharp): <https://github.com/SabreTools/BinaryObjectScanner>.
  MIT, C#. Detects SafeDisc, SecuROM, StarForce, TAGES and more, with versions.
- Plan: port the relevant signatures (section names, strings, file names) into the Rust scanner,
  with a credit and a link in the source. Do not call either tool at runtime.

## Covers and art

- **Default: the executable's own icon**, already extracted locally. No network, no terms.
- **SteamGridDB**: <https://www.steamgriddb.com>. Its terms limit use to personal,
  non-commercial use and forbid automated use of the service; the API (v2) needs a personal key.
  Other launchers use it, but it is a gray area.
  - Decision: optional and off by default, with the user's own API key, a notice quoting the
    terms, and a local cache.
- **IGDB**: free under the Twitch Developer Services Agreement. Requires a Twitch Client ID and
  Client Secret, and the secret must not be embedded in client code. Since WinProton is open
  source and runs locally, each user would need their own credentials. Not worth it for now.

## Recipe sources

- **PCGamingWiki**: CC BY-NC-SA 3.0. Content is non-commercial and share-alike, and anonymous
  Cargo API queries are refused.
  - Decision: never copy its text or tables into recipes. Recipes may link to the game's PCGW
    page. Facts verified by testing are ours to write.
- **Lutris installers**: the lutris.net scripts have no stated license. Do not import them.
- **ProtonDB**: reports are about Proton on Linux and do not apply to Windows.
- Recipes will be written by WinProton contributors. Their license (CC0 or CC BY-SA 4.0) is still
  an open question in the roadmap.

## Disc images

- Windows can mount **ISO** natively (`Mount-DiskImage` in PowerShell, or the Virtual Disk API),
  without a driver. It does not mount BIN/CUE, MDF/MDS, NRG or CCD.
- Rust readers:
  - **iso9660-forensic-core**: reads ISO 9660 with Joliet and Rock Ridge, and opens BIN/CUE,
    MDS/MDF, NRG and CCD directly, including 2352-byte raw sectors. Check its license and
    maturity before adopting it.
  - **cdfs** and **hadris-iso**: plain ISO 9660 readers for 2048-byte sector images.
- Many DVD games use a UDF/ISO 9660 bridge, which these readers handle through the ISO 9660 side.
  A UDF-only disc would not be readable.
- Plan: copy the files out of the image into the library instead of mounting it. Only mount an
  image when the game checks for its disc.

## Mirror folder

- Files: `std::fs::hard_link` (`CreateHardLinkW`). The link must be on the same volume as the
  original, and NTFS allows at most 1024 links per file.
- Folders: the `junction` crate (`junction::create`). Junctions work across local volumes and
  do not need administrator rights; directory symlinks do, unless Developer Mode is on.
- These limits confirm the design: one `WinProton\Mirror` folder per drive, next to the games on
  that drive.

## Sources

- DXVK: <https://github.com/doitsujin/dxvk>, D3D8 merge <https://github.com/doitsujin/dxvk/pull/3411>
- cnc-ddraw: <https://github.com/FunkyFr3sh/cnc-ddraw>
- dgVoodoo2 readme: <https://dege.freeweb.hu/dgVoodoo2/ReadmeGeneral/>, Lutris discussion
  <https://github.com/lutris/dgvoodoo2/issues/5>
- WineVDM: <https://github.com/otya128/winevdm>
- XLiveLessNess: <https://gitlab.com/GlitchyScripts/xlivelessness>
- Detect It Easy: <https://github.com/horsicq/Detect-It-Easy>
- BinaryObjectScanner: <https://github.com/SabreTools/BinaryObjectScanner>
- IGDB terms: <https://api-docs.igdb.com/#terms-of-service>
- PCGamingWiki: <https://www.pcgamingwiki.com>
- Hard links and junctions: <https://learn.microsoft.com/en-us/windows/win32/fileio/hard-links-and-junctions>
- iso9660-forensic-core: <https://docs.rs/iso9660-forensic-core/latest/iso9660_core/>
