# Fix maximize flicker without animation

## Context
When a window is tiled/maximized, GNOME Shell plays a maximize animation showing the window at full size. Then our `size-changed` handler unmaximizes and resizes with gaps, causing a visible "snap to full then shrink" flicker. The previous attempt to fix this crashed GNOME Shell by poking at internal APIs (`__animationInfo`, `_resizePending`, `is_frozen`).

## Approach
Use `Main.wm.skipNextEffect(actor)` — a **public, stable API** confirmed working on GNOME 49 (used extensively by the ddterm extension installed on this machine). This tells GNOME Shell to skip its built-in animation for the next effect on that actor. When called in our `size-change` handler, GNOME Shell won't animate the maximize, so by the time `size-changed` fires and we apply gaps, there's no visible full-maximize frame.

## Changes — `src/extension.js`

1. Add import at top:
   ```js
   import * as Main from 'resource:///org/gnome/shell/ui/main.js';
   ```

2. In `window_manager_size_change`, after recording intent (`"gapmax"` or `"gapvert"`), call:
   ```js
   Main.wm.skipNextEffect(act);
   ```

   This suppresses GNOME's maximize animation so the window goes directly to its maximized geometry without any visual transition, then `size-changed` immediately applies the gapped size.

3. For the `"gapmax"` case with `noGapsForMaximizedWindows` enabled: do NOT call `skipNextEffect`, so the normal GNOME maximize animation plays.

That's it — two lines added, no internal API poking, no animation replacement.

## Evidence
- ddterm extension (`~/.local/share/gnome-shell/extensions/ddterm@amezin.github.com/ddterm/shell/wm.js`) calls `Main.wm.skipNextEffect(this.#actor)` 11 times for various animation suppression scenarios on GNOME 49
- The `act` parameter in our `size-change` handler is already the Clutter window actor, same type ddterm passes

## Verification
1. `npm run lint` (with `--parser-options=sourceType:module`)
2. `./install.sh local-install`
3. Restart GNOME Shell, then test:
   - Super+Up (maximize) — should go straight to gapped size, no flicker
   - Super+Left / Super+Right (tile) — same, no flicker
   - "No gap when maximized" pref enabled — maximize should still work normally with GNOME's animation
   - Rapid tiling left then right — no crash or visual glitch
4. Check `journalctl -f /usr/bin/gnome-shell` for any JS errors
