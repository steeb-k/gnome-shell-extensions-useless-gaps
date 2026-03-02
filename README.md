# Smooth Gaps

A GNOME Shell extension that adds gaps around tiled and maximized windows, with smooth animations.

This is a fork of [Useless Gaps](https://github.com/mipmip/gnome-shell-extensions-useless-gaps) by Pim Snel, extended with animation support and ongoing maintenance.

## Features

- Configurable gap size around tiled and maximized windows
- Smooth animations when windows are tiled or maximized
- Per-side margin controls (top, bottom, left, right)
- Option to disable gaps on maximized windows
- Works with GNOME's built-in tiling: <kbd>Super</kbd>+<kbd>Left</kbd>, <kbd>Super</kbd>+<kbd>Right</kbd>, <kbd>Super</kbd>+<kbd>Up</kbd>

## Installation

```
git clone https://github.com/steeb-k/gnome-shell-extensions-smooth-gaps.git
cd gnome-shell-extensions-smooth-gaps
./install.sh local-install
```

Supports GNOME Shell 45–49.

## Development

```bash
# Lint
npm run lint

# Compile schemas (required after schema changes)
glib-compile-schemas --targetdir=src/schemas src/schemas

# Pack and install locally
./install.sh local-install

# Create zip for distribution
./install.sh zip
```

## Troubleshooting

**Windows auto-maximize without gaps**: This is caused by the GNOME setting `/org/gnome/mutter/auto-maximize` (default: `true`). Set it to `false` via dconf editor to prevent auto-maximization.

## Credits

Original extension by [Pim Snel](https://github.com/mipmip/gnome-shell-extensions-useless-gaps).

The gap concept comes from window managers like [AwesomeWM](https://awesomewm.org) and [DWM](https://dwm.suckless.org/patches/uselessgap/).
