/*********************************************************************
 * Smooth Gaps is based on Useless Gaps
 * Original work Copyright (C) 2021-2024 Pim Snel
 * Modifications Copyright (C) 2026 steeb-k
 *
 * Smooth Gaps is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3 as
 * published by the Free Software Foundation.
 *
 * Smooth Gaps is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with Smooth Gaps.  If not, see <http://www.gnu.org/licenses/>.
 **********************************************************************/

import { Extension, gettext as _ } from "resource:///org/gnome/shell/extensions/extension.js";
import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import Clutter from 'gi://Clutter';
import Meta from 'gi://Meta';
import Shell from 'gi://Shell';

const _handles = [];
const _windowids_size_change = {};
const _windowids_custom_maximize = {};

// GNOME 49 (Mutter 18) removed get_maximized() and changed unmaximize() to take no args.
// Detect at module load time which API is available.
const _hasMutter18Api = !Meta.Window.prototype.get_maximized;

function _getMaximizeFlags(win) {
  if (_hasMutter18Api)
    return win.get_maximize_flags();
  return win.get_maximized();
}

function _unmaximize(win) {
  if (_hasMutter18Api)
    win.unmaximize();
  else
    win.unmaximize(Meta.MaximizeFlags.BOTH);
}

export default class SmoothGapsExtension extends Extension {

  getRectangles(window) {
    const rect = window.get_frame_rect();
    const monitor = window.get_monitor();
    const workspace = window.get_workspace();
    const monitorWorkArea = workspace.get_work_area_for_monitor(monitor);

    return {
      window: {
        x: rect.x,
        y: rect.y,
        h: rect.height,
        w: rect.width,
      },
      workspace: {
        x: monitorWorkArea.x,
        y: monitorWorkArea.y,
        h: monitorWorkArea.height,
        w: monitorWorkArea.width,
      },
    };
  }

  addWindowMargins(window){
    const rects = this.getRectangles(window);

    const newWidth = rects.window.w - (this.gapSize*2) - this.marginLeft - this.marginRight;
    const newHeight = rects.window.h - (this.gapSize*2) - this.marginTop - this.marginBottom;

    const xStart = this.marginLeft + rects.workspace.x + this.gapSize;
    const yStart = this.marginTop + rects.workspace.y + this.gapSize;


    if (_getMaximizeFlags(window) === Meta.MaximizeFlags.BOTH){
      _windowids_size_change[window.get_id()] = "gap_unmax";
      _unmaximize(window);
      window.move_resize_frame(false, xStart, yStart, newWidth, newHeight);
    }
  }

  addSplitWindowMargins(window){

    const rects = this.getRectangles(window);

    let yStart = this.marginTop + rects.workspace.y + this.gapSize;
    let newHeight = rects.window.h - (this.gapSize*2) - this.marginTop - this.marginBottom;

    let xStart;
    let newWidth = rects.window.w - (this.gapSize*3/2) - (this.marginLeft/2) - (this.marginRight/2);

    // LEFT WINDOW
    if(rects.workspace.x === rects.window.x){
      xStart = this.marginLeft + this.gapSize + rects.window.x;
    }
    // RIGHT WINDOW
    else{
      xStart = rects.window.x + rects.window.w - this.marginRight - this.gapSize - newWidth;
    }

    _windowids_size_change[window.get_id()] = "gap_unmax";
    _unmaximize(window);
    window.move_resize_frame(false, xStart, yStart, newWidth, newHeight);
  }

  _getGappedMaximizeRect(window) {
    const rects = this.getRectangles(window);
    const wa = rects.workspace;
    const newWidth = wa.w - (this.gapSize * 2) - this.marginLeft - this.marginRight;
    const newHeight = wa.h - (this.gapSize * 2) - this.marginTop - this.marginBottom;
    const x = this.marginLeft + wa.x + this.gapSize;
    const y = this.marginTop + wa.y + this.gapSize;
    return { x, y, w: newWidth, h: newHeight };
  }

  _getGappedTileRect(window, side) {
    const rects = this.getRectangles(window);
    const wa = rects.workspace;
    const newWidth = (wa.w - (this.gapSize * 2) - this.marginLeft - this.marginRight) / 2 - this.gapSize / 2;
    const newHeight = wa.h - (this.gapSize * 2) - this.marginTop - this.marginBottom;
    const y = this.marginTop + wa.y + this.gapSize;
    const x = side === 'w'
      ? this.marginLeft + wa.x + this.gapSize
      : wa.x + wa.w - this.marginRight - this.gapSize - newWidth;
    return { x, y, w: newWidth, h: newHeight };
  }

  _animateToRect(win, startRect, endRect) {
    const actor = win.get_compositor_private();
    if (!actor)
      return;

    // FLIP: set actor transform so it visually appears at startRect
    actor.translation_x = startRect.x - endRect.x;
    actor.translation_y = startRect.y - endRect.y;
    actor.scale_x = startRect.w / endRect.w;
    actor.scale_y = startRect.h / endRect.h;

    // Animate back to natural position (where the frame actually is)
    actor.ease({
      translation_x: 0,
      translation_y: 0,
      scale_x: 1,
      scale_y: 1,
      duration: 250,
      mode: Clutter.AnimationMode.EASE_OUT_QUAD,
    });
  }

  _applyGappedMaximizeFromKeybinding(win) {
    const rect = win.get_frame_rect();
    const startRect = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    _windowids_custom_maximize[win.get_id()] = {
      type: 'gapmax',
      savedRect: startRect,
    };
    const endRect = this._getGappedMaximizeRect(win);
    win.move_resize_frame(false, endRect.x, endRect.y, endRect.w, endRect.h);
    this._animateToRect(win, startRect, endRect);
  }

  _applyGappedTileFromKeybinding(win, side) {
    const rect = win.get_frame_rect();
    const startRect = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    _windowids_custom_maximize[win.get_id()] = {
      type: 'gapvert',
      savedRect: startRect,
    };
    const endRect = this._getGappedTileRect(win, side);
    win.move_resize_frame(false, endRect.x, endRect.y, endRect.w, endRect.h);
    this._animateToRect(win, startRect, endRect);
  }

  _onMaximizeKeybinding() {
    const win = global.display.focus_window;
    if (!win || win.window_type !== Meta.WindowType.NORMAL)
      return;
    if (this.noGapsForMaximizedWindows) {
      win.maximize(Meta.MaximizeFlags.BOTH);
      return;
    }
    this._applyGappedMaximizeFromKeybinding(win);
  }

  _restoreFromCustomMaximize(win) {
    const id = win.get_id();
    const rect = win.get_frame_rect();
    const startRect = { x: rect.x, y: rect.y, w: rect.width, h: rect.height };
    const { savedRect } = _windowids_custom_maximize[id];
    win.move_resize_frame(false, savedRect.x, savedRect.y, savedRect.w, savedRect.h);
    this._animateToRect(win, startRect, savedRect);
    delete _windowids_custom_maximize[id];
  }

  _onUnmaximizeKeybinding() {
    const win = global.display.focus_window;
    if (!win)
      return;
    const id = win.get_id();
    if (id in _windowids_custom_maximize) {
      this._restoreFromCustomMaximize(win);
      return;
    }
    _unmaximize(win);
  }

  _onToggleMaximizedKeybinding() {
    const win = global.display.focus_window;
    if (!win || win.window_type !== Meta.WindowType.NORMAL)
      return;
    const id = win.get_id();
    if (id in _windowids_custom_maximize) {
      this._restoreFromCustomMaximize(win);
      return;
    }
    if (_getMaximizeFlags(win) === Meta.MaximizeFlags.BOTH) {
      _unmaximize(win);
      return;
    }
    if (this.noGapsForMaximizedWindows) {
      win.maximize(Meta.MaximizeFlags.BOTH);
      return;
    }
    this._applyGappedMaximizeFromKeybinding(win);
  }

  _onTileKeybinding(side) {
    const win = global.display.focus_window;
    if (!win || win.window_type !== Meta.WindowType.NORMAL)
      return;
    this._applyGappedTileFromKeybinding(win, side);
  }

  _beforeSizeChange(act, change) {
    const win = act.meta_window;

    if (win.window_type !== Meta.WindowType.NORMAL)
      return;

    if (change === Meta.SizeChange.MAXIMIZE) {
      const flags = _getMaximizeFlags(win);
      if (flags === Meta.MaximizeFlags.BOTH) {
        _windowids_size_change[win.get_id()] = "gapmax";
        if (!this.noGapsForMaximizedWindows)
          Main.wm.skipNextEffect(act);
      } else if (flags === Meta.MaximizeFlags.VERTICAL) {
        _windowids_size_change[win.get_id()] = "gapvert";
        Main.wm.skipNextEffect(act);
      }
    } else if (change === Meta.SizeChange.UNMAXIMIZE) {
      if (_windowids_size_change[win.get_id()] === "gap_unmax")
        Main.wm.skipNextEffect(act);
    }
  }

  window_manager_size_changed(act)
  {
    const win = act.meta_window;
    const id = win.get_id();
    const state = _windowids_size_change[id];

    if (state === "gap_unmax") {
      delete _windowids_size_change[id];
    } else if (state === "gapmax" && !this.noGapsForMaximizedWindows) {
      delete _windowids_size_change[id];
      this.addWindowMargins(win);
    } else if (state === "gapvert") {
      delete _windowids_size_change[id];
      this.addSplitWindowMargins(win);
    }
  }

  initSettings(){
    this.gapSize = this._settings.get_int("gap-size");
    this.noGapsForMaximizedWindows = this._settings.get_boolean("no-gap-when-maximized");
    this.marginTop = this._settings.get_int("margin-top");
    this.marginBottom = this._settings.get_int("margin-bottom");
    this.marginLeft = this._settings.get_int("margin-left");
    this.marginRight = this._settings.get_int("margin-right");
  }

  enable() {
    this._settings = this.getSettings();
    this._settings.connect("changed::gap-size", ()=>{this.initSettings();} );
    this._settings.connect("changed::no-gap-when-maximized", ()=>{this.initSettings();} );
    this._settings.connect("changed::margin-top", ()=>{this.initSettings();} );
    this._settings.connect("changed::margin-bottom", ()=>{this.initSettings();} );
    this._settings.connect("changed::margin-left", ()=>{this.initSettings();} );
    this._settings.connect("changed::margin-right", ()=>{this.initSettings();} );
    this.initSettings();

    _handles.push(global.window_manager.connect('size-change', (_, act, change) => {this._beforeSizeChange(act, change);}));
    _handles.push(global.window_manager.connect('size-changed', (_, act) => {this.window_manager_size_changed(act);}));

    const mode = Shell.ActionMode.NORMAL;
    Main.wm.setCustomKeybindingHandler('maximize', mode, () => this._onMaximizeKeybinding());
    Main.wm.setCustomKeybindingHandler('unmaximize', mode, () => this._onUnmaximizeKeybinding());
    Main.wm.setCustomKeybindingHandler('toggle-maximized', mode, () => this._onToggleMaximizedKeybinding());
    // Super+Left / Super+Right use mutter keybindings (org.gnome.mutter.keybindings)
    Main.wm.setCustomKeybindingHandler('toggle-tiled-left', mode, () => this._onTileKeybinding('w'));
    Main.wm.setCustomKeybindingHandler('toggle-tiled-right', mode, () => this._onTileKeybinding('e'));
  }

  disable() {
    this._settings = null;
    _handles.splice(0).forEach(h => global.window_manager.disconnect(h));
    for (const key in _windowids_size_change) delete _windowids_size_change[key];
    for (const key in _windowids_custom_maximize) delete _windowids_custom_maximize[key];

    Meta.keybindings_set_custom_handler('maximize', null);
    Meta.keybindings_set_custom_handler('unmaximize', null);
    Meta.keybindings_set_custom_handler('toggle-maximized', null);
    Meta.keybindings_set_custom_handler('toggle-tiled-left', null);
    Meta.keybindings_set_custom_handler('toggle-tiled-right', null);
  }
}
