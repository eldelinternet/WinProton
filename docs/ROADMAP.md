# WinProton Roadmap

WinProton is a manager for classic PC gaming technology: it brings together
existing open tools (DXVK, dgVoodoo2, WineVDM, XLiveLess) so old Windows games
run on Windows 10/11 with one click, without modifying the game's own files.

## Principles

- **Never touch the original install.** Every change (DLLs, patched copies,
  config files, registry keys) is applied temporarily and cleaned up when the
  game exits.
- **Neutral tool.** WinProton runs whatever the user brings: an ISO, a disc's
  extracted contents or an installed game folder. It does not check where the
  files came from.
- **We never distribute games, disc images, CD keys or copy-protection
  bypasses.** Recipes only reference open tools and official patches.
- **Honest status.** Each game shows whether it is ready, needs a user step,
  or is not supported yet, before anything is installed.

## Stages

1. **Scanner**: read executables and folders.
   - Classify every executable: game, installer, redistributable,
     uninstaller, tool.
   - Inspect the main executable: 16/32/64-bit (NE/PE), graphics API
     (DirectDraw, D3D8, D3D9...), Games for Windows LIVE, Large Address Aware
     flag, version info.
   - Detect already-applied changes (DXVK, dgVoodoo2, XLiveLess DLLs, LAA)
     so nothing is applied twice.
   - Detect disc copy protection (SafeDisc, SecuROM, StarForce) and installer
     type (Inno Setup, NSIS, InstallShield, MSI, 16-bit).
2. **Library**: add games and persist them.
   - Inputs: ISO (and BIN/CUE, MDF/MDS), extracted disc contents, installed
     folder.
   - Installers are pointed to WinProton's library folder when the installer
     type allows it (`/DIR=`, `/D=`, `TARGETDIR`).
3. **Mirror folder and launch**.
   - Hardlink mirror of the game folder (copy as fallback when hardlinks are
     not possible); only changed files are real copies.
   - Journal of every change, replayed on next start after a crash.
   - Job Object to track the whole process tree (launchers spawn the game).
   - Per-process compatibility via `__COMPAT_LAYER` instead of the registry.
   - Registry keys the game expects, created temporarily (to test: HKCU
     VirtualStore for legacy 32-bit executables, avoiding admin rights).
   - Automatic mount/unmount of the user's disc image at launch.
4. **Runners**: download, verify and apply DXVK, dgVoodoo2, WineVDM,
   XLiveLess from their official sources, pinned by version and hash.
5. **Local files (overlays)**: per-game "⋮ → Local files" view.
   - Shows every file with its origin: original, runner, recipe or user.
   - Users can drag files in to add or replace them (mods, translations,
     fixes); they are applied in the mirror folder, never in the original.
   - Priority: original < runner < recipe < user, with a warning on conflicts.
   - Games are still identified by the original executable's hash.
6. **Recipes**: community JSON catalog per game and version.
   - Matched by hash first, then by name, version info and folder layout.
   - Install arguments, launch arguments, runners, registry keys, config
     file patches, required official patches (verified by hash).
   - Status: ready / needs a user step / not supported.

## Open questions

- Recipes license: CC0 or CC BY-SA 4.0.
- Final project name ("Proton" is a Valve trademark).
- Disc image formats beyond ISO: convert or read directly.
