# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Smooth Gaps is a GNOME Shell Extension that adds gaps around tiled (left/right split) and maximized windows, with smooth animations. It hooks into GNOME's built-in tiling (Super+Left, Super+Right, Super+Up). UUID: `smooth-gaps@steeb-k.github.io`. Currently supports GNOME Shell 45-49.

## Commands

- **Lint**: `npm run lint` (runs `eslint src`)
- **Install locally**: `./install.sh local-install` (packs and installs to `~/.local`)
- **Create zip**: `./install.sh zip` (creates `.shell-extension.zip` for distribution)
- **Compile schemas**: `glib-compile-schemas --targetdir=src/schemas src/schemas`

## Architecture

All source lives in `src/`:

- **`extension.js`** — Main extension class (`SmoothGapsExtension`). Listens to `size-change` and `size-changed` signals on `global.window_manager` to detect maximize/tile events. Uses a two-phase approach: `size-change` records intent in `_windowids_size_change` map (either `"gapmax"` or `"gapvert"`), then `size-changed` applies the gap by unmaximizing and resizing the window frame. Settings are read from GSettings and re-read on any change.
- **`prefs.js`** — Preferences dialog using GTK4. Creates `SpinButton` widgets for gap size and margins, a checkbox for disabling gaps on maximized windows, all bound to GSettings.
- **`ui.js`** — Reusable GTK4 widget wrappers (`ListGrid`, `Box`, `Frame`, `Check`, `Label`, `LargeLabel`) used by the prefs UI.
- **`schemas/org.gnome.shell.extensions.smooth-gaps.gschema.xml`** — GSettings schema defining `gap-size`, `no-gap-when-maximized`, and per-side margins (`margin-top/bottom/left/right`).
- **`metadata.json`** — Extension metadata including `shell-version` array (update this when adding GNOME version support).

## Key Patterns

- Uses GNOME Shell ESM imports (`import ... from 'resource:///org/gnome/shell/...'` and `import ... from 'gi://...'`)
- The `enable()`/`disable()` lifecycle must be balanced: signal handlers connected in `enable()` are disconnected in `disable()` via the `_handles` array
- `_handles` and `_windowids_size_change` are **module-level** variables (not instance properties), so they persist across the extension object's lifetime
- **Mutter 18 / GNOME 49 compat**: `get_maximized()` was removed and `unmaximize()` changed to take no args. The `_hasMutter18Api` flag at module load detects this, with `_getMaximizeFlags()` and `_unmaximize()` wrappers abstracting the difference. Any new maximize/unmaximize logic must use these wrappers.
- Translations use gettext with domain `smooth-gaps`; translation files are in `po/`

## Known Gotchas

- If large windows auto-maximize without gaps, the cause is likely `/org/gnome/mutter/auto-maximize` (dconf). This is a GNOME setting, not a bug in the extension.

## ESLint Rules

- Unused vars must use suffix `_` (not prefix); unused args use prefix `_`
- `object-curly-spacing: always`
- `prefer-arrow-callback` is enforced
