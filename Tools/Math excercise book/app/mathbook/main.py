#!/usr/bin/env python3
"""Math Exercise Book — native GTK3 window with an embedded, fully local MathLive editor view.

Native: window, title bar, permanent operator toolbar, category tabs + key library, PASTE OUTPUT panel,
always-on-top, single instance.  Embedded (inside the window, no browser, no server): the WYSIWYG
math editor itself, because no native toolkit ships a structural math editor.
"""
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("WEBKIT_DISABLE_DMABUF_RENDERER", "1")      # avoids GPU-driver glitches on XFCE/Intel
os.environ.setdefault("WEBKIT_DISABLE_COMPOSITING_MODE", "1")

import gi

gi.require_version("Gtk", "3.0")
gi.require_version("Gdk", "3.0")
try:
    gi.require_version("WebKit2", "4.1")
except ValueError:
    gi.require_version("WebKit2", "4.0")
from gi.repository import Gdk, GdkPixbuf, Gio, GLib, Gtk, WebKit2  # noqa: E402

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from mathbook.config import Config  # noqa: E402
from mathbook.output import FORMATS, format_doc  # noqa: E402

APP_DIR = Path(__file__).resolve().parent.parent
DATA = APP_DIR / "data"
WEB = APP_DIR / "web"
APP_ID = "org.mathexercisebook.App"

CSS = b"""
window, .mb-root { background: #14171e; color: #e8e4d8; }
.keybar { background: #181c24; border-bottom: 1px solid #2a3140; padding: 5px 8px 4px 8px; }
.keygroup { background: #1d222c; border: 1px solid #2a3140; border-radius: 8px; padding: 2px; }
button.key { background-image: none; background: #252b38; border: 1px solid #333c4f; border-radius: 6px; padding: 0 4px;
  min-height: 0; min-width: 0; box-shadow: none; color: #e8e4d8; }
button.key:hover { background: #303a4e; border-color: #4a5978; }
button.key:active { background: #3d5280; border-color: #6f95e0; }
button.ctl, togglebutton.ctl { background-image: none; background: #232936; border: 1px solid #333c4f; border-radius: 6px; padding: 3px 9px;
  min-height: 0; min-width: 0; box-shadow: none; color: #cdd5e5; font-size: 12px; }
button.ctl:hover, togglebutton.ctl:hover { background: #2d364a; border-color: #4a5978; }
button.ctl:active { background: #3d5280; }
togglebutton.ctl:checked { background: #2c4a82; border-color: #6f95e0; color: #ffffff; }
.libwrap { background: #171b23; border-bottom: 1px solid #2a3140; }
.tabstrip { padding: 4px 8px 0 8px; }
.tab, button.tab, radiobutton.tab { background-image: none; background: transparent; border: 1px solid transparent; border-radius: 6px 6px 0 0;
  padding: 2px 4px; min-height: 0; min-width: 0; box-shadow: none; text-shadow: none; color: #8c96ab; font-size: 11.5px; }
.tab:hover, button.tab:hover { color: #e8e4d8; background: #1f2530; }
.tab:checked, button.tab:checked { background: #232a38; color: #ffffff; border-color: #333c4f; border-bottom-color: #232a38; font-weight: bold; }
.tab label { color: inherit; }
.sidebar { background: #181c24; padding: 8px; }
.sidescroll, .sidescroll viewport { background: #181c24; border-left: 1px solid #2a3140; }
.keypage { background: #232a38; border: 1px solid #333c4f; border-radius: 0 6px 6px 6px; margin: 0 8px 8px 8px; }
.keypage-scroll, .keypage-scroll viewport { background: #232a38; }
label.grouplabel { color: #7e8799; font-size: 11px; }
separator { background: #313a4d; min-height: 1px; }
.outpanel { background: #181c24; border-top: 1px solid #2a3140; padding: 6px 8px 8px 8px; }
label.outtitle { font-weight: bold; font-size: 12px; letter-spacing: 2px; color: #f2c26b; }
label.status { color: #7e8799; font-size: 11.5px; }
textview.latex, textview.latex text { background: #10131a; color: #cfe3ff; font-family: "DejaVu Sans Mono", "Liberation Mono", monospace; font-size: 12.5px; }
.latexscroll { border: 1px solid #2a3140; border-radius: 6px; }
button.copyall { background-image: none; background: #2c4a82; border: 1px solid #5b87d6; color: #fff; border-radius: 6px; padding: 3px 12px; min-height: 0; font-weight: bold; font-size: 12px; box-shadow: none; }
button.copyall:hover { background: #3860a8; }
paned > separator { background: #2a3140; min-height: 5px; }
combobox button.combo, combobox button { background-image: none; background: #232936; color: #cdd5e5; border: 1px solid #333c4f; border-radius: 6px; padding: 2px 8px; min-height: 0; box-shadow: none; font-size: 12px; }
combobox button:hover { background: #2d364a; }
combobox arrow { color: #8c96ab; }
"""

ICON_CACHE = {}


def load_icon(win, key, scale_hint=None):
    """Pre-rendered (build-time) typeset icon -> Gtk.Image, crisp on 1x and 2x displays."""
    scale = win.get_scale_factor() if win else 1
    ck = (key["id"], scale)
    if ck in ICON_CACHE:
        return Gtk.Image.new_from_pixbuf(ICON_CACHE[ck]) if not isinstance(ICON_CACHE[ck], tuple) else Gtk.Image.new_from_surface(ICON_CACHE[ck][0])
    path = str(DATA / "icons" / (key["id"] + ".png"))
    w, h = key["w"], key["h"]
    pb = GdkPixbuf.Pixbuf.new_from_file_at_scale(path, w * scale, h * scale, False)
    if scale > 1:
        try:
            surf = Gdk.cairo_surface_create_from_pixbuf(pb, scale, None)
            ICON_CACHE[ck] = (surf,)
            return Gtk.Image.new_from_surface(surf)
        except Exception:  # pycairo missing: fall back to a pixbuf
            pass
    ICON_CACHE[ck] = pb
    return Gtk.Image.new_from_pixbuf(pb)


class MainWindow(Gtk.ApplicationWindow):
    def __init__(self, app, cfg):
        super().__init__(application=app, title="Math Exercise Book")
        self.cfg = cfg
        self.registry = {}
        self.built = set()
        self.doc_lines = [""]
        self.active_line = 0
        self.ready = False
        self.clipboard = Gtk.Clipboard.get(Gdk.SELECTION_CLIPBOARD)
        self._save_timer = 0
        self._doc_timer = 0
        self.lib = json.loads((DATA / "library.json").read_text())

        self.set_default_size(cfg.get("width"), cfg.get("height"))
        self.set_size_request(760, 560)
        self.set_icon_name("math-exercise-book")
        if cfg.get("x") is not None and cfg.get("y") is not None:
            self.move(int(cfg.get("x")), int(cfg.get("y")))
        if cfg.get("maximized"):
            self.maximize()
        self.set_keep_above(bool(cfg.get("pin")))

        root = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        root.get_style_context().add_class("mb-root")
        self.add(root)
        root.pack_start(self._build_toolbar(), False, False, 0)
        self.library_revealer = self._build_library()
        root.pack_start(self.library_revealer, False, False, 0)

        self.paned = Gtk.Paned(orientation=Gtk.Orientation.VERTICAL)
        self.paned.pack1(self._build_webview(), True, False)
        self.paned.pack2(self._build_output(), False, False)
        root.pack_start(self.paned, True, True, 0)
        self.registry['paned'] = self.paned

        self._accels()
        self.connect("delete-event", self._on_close)
        self.connect("configure-event", self._on_configure)
        self.connect("window-state-event", self._on_wstate)
        self.show_all()
        self.library_revealer.set_reveal_child(bool(cfg.get("keys_open")))
        self.paned.connect("size-allocate", self._place_paned_once)
        self._paned_done = False

    # ---------- toolbar (permanent) ----------
    def _key_button(self, key, on_click, min_w=34, h=36):
        b = Gtk.Button()
        b.add(load_icon(self, key))
        b.set_focus_on_click(False)                      # keep the caret in the editor
        b.set_can_focus(False)
        b.set_tooltip_text(key["name"])
        b.get_style_context().add_class("key")
        b.set_size_request(max(min_w, key["w"] + 14), h)
        b.connect("clicked", lambda _b: on_click(key))
        self.registry["key:" + key["id"]] = b
        return b

    def _ctl(self, label, tip, cb, toggle=False, name=None):
        b = Gtk.ToggleButton(label=label) if toggle else Gtk.Button(label=label)
        b.set_focus_on_click(False)
        b.set_can_focus(False)
        b.set_tooltip_text(tip)
        b.get_style_context().add_class("ctl")
        b.connect("toggled" if toggle else "clicked", cb)
        if name:
            self.registry["ctl:" + name] = b
        return b

    def _group(self, widgets, spacing=3):
        box = Gtk.Box(spacing=spacing)
        box.get_style_context().add_class("keygroup")
        for w in widgets:
            box.pack_start(w, False, False, 0)
        return box

    def _build_toolbar(self):
        outer = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        outer.get_style_context().add_class("keybar")
        fb = Gtk.FlowBox()
        fb.set_selection_mode(Gtk.SelectionMode.NONE)
        fb.set_homogeneous(False)
        fb.set_max_children_per_line(40)
        fb.set_row_spacing(4)
        fb.set_column_spacing(6)
        for g in self.lib["toolbar"]:
            btns = [self._key_button(k, self._press, min_w=30, h=30) for k in g["keys"]]
            grp = self._group(btns, spacing=2)
            grp.set_tooltip_text(g["name"])
            fb.add(grp)
        for child in fb.get_children():
            child.set_halign(Gtk.Align.START)
            child.set_can_focus(False)
        outer.pack_start(fb, False, False, 0)
        return outer

    # ---------- permanent side controls ----------
    def _build_side(self):
        grid = Gtk.Grid(column_spacing=4, row_spacing=4)
        grid.get_style_context().add_class("sidebar")
        row = [0]

        def add(label, tip, cb, name, col=0, span=1, **kw):
            b = self._ctl(label, tip, cb, name=name, **kw)
            b.set_hexpand(True)
            grid.attach(b, col, row[0], span, 1)
            return b

        def sep():
            row[0] += 1
            s_ = Gtk.Separator()
            s_.set_margin_top(3)
            s_.set_margin_bottom(3)
            grid.attach(s_, 0, row[0], 2, 1)
            row[0] += 1

        add("↶ Undo", "Undo (Ctrl+Z)", lambda _b: self.js("MB.undo()"), "undo", 0)
        add("↷ Redo", "Redo (Ctrl+Y)", lambda _b: self.js("MB.redo()"), "redo", 1)
        row[0] += 1
        add("⌫ Back", "Backspace: delete before the caret, or the selection", lambda _b: self.js("MB.cmd('backspace')"), "backspace", 0)
        add("⌦ Del", "Delete: forward delete", lambda _b: self.js("MB.cmd('delete')"), "delete", 1)
        row[0] += 1
        add("Deselect", "Clear the selection but keep the caret", lambda _b: self.js("MB.cmd('deselect')"), "deselect", 0, 2)
        sep()
        add("◀ Slot", "Previous slot (Shift+Tab)", lambda _b: self.js("MB.cmd('prevSlot')"), "prevslot", 0)
        add("Slot ▶", "Next slot (Tab)", lambda _b: self.js("MB.cmd('nextSlot')"), "nextslot", 1)
        sep()
        add("+ Line", "Add a new line below (Enter)", lambda _b: self.js("MB.cmd('newLine')"), "newline", 0)
        add("− Line", "Delete the current line", lambda _b: self.js("MB.cmd('deleteLine')"), "delline", 1)
        row[0] += 1
        add("Clear page", "Erase the whole page", self._clear_page, "clear", 0, 2)
        sep()
        self.pin_btn = add("On top", "Keep this window above all others (Ctrl+Shift+T)", self._toggle_pin, "pin", 0, toggle=True)
        self.pin_btn.set_active(bool(self.cfg.get("pin")))
        self.keys_btn = add("Keys", "Show or hide the key library (the operator toolbar stays)", self._toggle_keys, "keys", 1, toggle=True)
        self.keys_btn.set_active(bool(self.cfg.get("keys_open")))
        sw = Gtk.ScrolledWindow()
        sw.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        sw.set_min_content_height(0)
        sw.set_propagate_natural_height(False)
        sw.set_size_request(150, -1)
        sw.set_hexpand(False)                      # do not let the strip's expanding buttons steal editor width
        sw.get_style_context().add_class("sidescroll")
        sw.add(grid)
        self.registry['side'] = sw
        self.registry['sidegrid'] = grid
        return sw

    # ---------- category tabs + keys (lazy) ----------
    def _build_library(self):
        rev = Gtk.Revealer()
        rev.set_transition_type(Gtk.RevealerTransitionType.SLIDE_UP)
        rev.set_transition_duration(120)
        box = Gtk.Box(orientation=Gtk.Orientation.VERTICAL)
        box.get_style_context().add_class("libwrap")
        tabs = Gtk.FlowBox()
        tabs.set_selection_mode(Gtk.SelectionMode.NONE)
        tabs.set_homogeneous(False)
        tabs.set_max_children_per_line(30)
        tabs.set_column_spacing(2)
        tabs.set_row_spacing(0)
        tabs.get_style_context().add_class("tabstrip")
        self.stack = Gtk.Stack()
        self.stack.set_transition_type(Gtk.StackTransitionType.NONE)
        first = None
        self.cat_by_id = {c["id"]: c for c in self.lib["categories"]}
        for c in self.lib["categories"]:
            rb = Gtk.RadioButton.new_with_label_from_widget(first, c["name"])
            rb.set_mode(False)
            rb.set_focus_on_click(False)
            rb.set_can_focus(False)
            rb.get_style_context().add_class("tab")
            first = first or rb
            rb.connect("toggled", self._on_tab, c["id"])
            self.registry["tab:" + c["id"]] = rb
            tabs.add(rb)
            ph = Gtk.Box()
            self.stack.add_named(ph, c["id"])
        for ch in tabs.get_children():
            ch.set_can_focus(False)
        scroll = Gtk.ScrolledWindow()
        scroll.set_policy(Gtk.PolicyType.NEVER, Gtk.PolicyType.AUTOMATIC)
        self.lib_scroll = scroll
        scroll.set_size_request(-1, 158)
        scroll.set_propagate_natural_height(False)
        scroll.get_style_context().add_class("keypage")
        scroll.add(self.stack)
        box.pack_start(tabs, False, False, 0)
        box.pack_start(scroll, False, False, 0)
        rev.add(box)
        self._tabs_first = first
        start = self.cfg.get("tab") if self.cfg.get("tab") in self.cat_by_id else "logs"
        self._show_tab(start)
        self.registry["tab:" + start].set_active(True)
        return rev

    def _on_tab(self, rb, cid):
        if rb.get_active():
            self._show_tab(cid)
            self.cfg.set("tab", cid)
            self._schedule_save()

    def _show_tab(self, cid):
        if cid not in self.built:
            self._build_page(cid)
        self.stack.set_visible_child_name(cid)

    def _build_page(self, cid):
        cat = self.cat_by_id[cid]
        old = self.stack.get_child_by_name(cid)
        page = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=0)
        page.set_border_width(8)
        if cid == "mat":
            ops = Gtk.Box(spacing=6)
            lab = Gtk.Label(label="Edit matrix at caret")
            lab.get_style_context().add_class("grouplabel")
            lab.set_size_request(118, -1)
            lab.set_xalign(0)
            ops.pack_start(lab, False, False, 0)
            for text, cmd in (("+ Row", "addRow"), ("+ Column", "addCol"), ("− Row", "delRow"), ("− Column", "delCol")):
                ops.pack_start(self._ctl(text, "Matrix: " + text, (lambda c: lambda _b: self.js(f"MB.cmd('{c}')"))(cmd), name="mat:" + cmd), False, False, 0)
            page.pack_start(ops, False, False, 0)
            page.pack_start(Gtk.Separator(), False, False, 5)
        for gi_, g in enumerate(cat["groups"]):
            if gi_:
                page.pack_start(Gtk.Separator(), False, False, 5)
            row = Gtk.Box(spacing=10)
            lab = Gtk.Label(label=g["name"])
            lab.get_style_context().add_class("grouplabel")
            lab.set_xalign(0)
            lab.set_yalign(0)
            lab.set_line_wrap(True)
            lab.set_size_request(118, -1)
            lab.set_max_width_chars(16)
            lab.set_margin_top(10)
            fb = Gtk.FlowBox()
            fb.set_selection_mode(Gtk.SelectionMode.NONE)
            fb.set_homogeneous(False)
            fb.set_max_children_per_line(60)
            fb.set_row_spacing(4)
            fb.set_column_spacing(4)
            fb.set_hexpand(True)
            fb.set_valign(Gtk.Align.START)
            for k in g["keys"]:
                fb.add(self._key_button(k, self._press, min_w=40, h=44))
            for ch in fb.get_children():
                ch.set_can_focus(False)
                ch.set_halign(Gtk.Align.START)
            row.pack_start(lab, False, False, 0)
            row.pack_start(fb, True, True, 0)
            page.pack_start(row, False, False, 0)
        self.stack.remove(old)
        page.show_all()
        self.stack.add_named(page, cid)
        self.built.add(cid)

    # ---------- editor view ----------
    def _build_webview(self):
        ucm = WebKit2.UserContentManager()
        ucm.register_script_message_handler("mb")
        ucm.connect("script-message-received::mb", self._on_message)
        ctx = WebKit2.WebContext.new_ephemeral()          # nothing cached or stored on disk by the engine
        ctx.set_cache_model(WebKit2.CacheModel.DOCUMENT_VIEWER)
        self.wv = WebKit2.WebView(web_context=ctx, user_content_manager=ucm)
        s = self.wv.get_settings()
        s.set_enable_javascript(True)
        s.set_allow_file_access_from_file_urls(True)
        s.set_javascript_can_open_windows_automatically(False)
        s.set_enable_page_cache(False)
        s.set_enable_webgl(False)
        s.set_enable_media_stream(False)
        s.set_enable_html5_database(False)
        s.set_enable_offline_web_application_cache(False)
        s.set_hardware_acceleration_policy(WebKit2.HardwareAccelerationPolicy.NEVER)
        s.set_enable_developer_extras(bool(os.environ.get("MB_DEBUG")))
        s.set_enable_write_console_messages_to_stdout(bool(os.environ.get("MB_DEBUG")))
        self.wv.set_background_color(Gdk.RGBA(0.09, 0.10, 0.13, 1.0))
        self.wv.connect("decide-policy", self._on_policy)
        self.wv.connect("context-menu", lambda *a: True)
        self.wv.connect("create", lambda *a: None)
        self.wv.connect("load-failed", self._on_load_failed)
        self.wv.set_can_focus(True)
        self.wv.set_hexpand(True)
        self.wv.set_vexpand(True)
        self.registry["webview"] = self.wv
        self.wv.load_uri((WEB / "editor.html").as_uri())
        frame = Gtk.Box()
        frame.pack_start(self.wv, True, True, 0)
        frame.pack_start(self._build_side(), False, False, 0)
        self.registry['frame'] = frame
        return frame

    def _on_policy(self, wv, decision, dtype):
        if dtype in (WebKit2.PolicyDecisionType.NAVIGATION_ACTION, WebKit2.PolicyDecisionType.NEW_WINDOW_ACTION):
            uri = decision.get_navigation_action().get_request().get_uri()
            if dtype == WebKit2.PolicyDecisionType.NAVIGATION_ACTION and uri.startswith(WEB.as_uri()):
                decision.use()
            else:
                decision.ignore()            # never open anything externally: no browser, no network
            return True
        return False

    def _on_load_failed(self, wv, ev, uri, err):
        sys.stderr.write(f"editor failed to load: {uri}: {err.message}\n")
        return False

    def js(self, code):
        try:
            self.wv.evaluate_javascript(code, -1, None, None, None, None, None)
        except (AttributeError, TypeError):
            self.wv.run_javascript(code, None, None, None)
        self.wv.grab_focus()

    def _press(self, key):
        tex = json.dumps(key["tex"])
        if key.get("kind") == "text":
            self.js(f"MB.type({tex})")
        else:
            self.js(f"MB.insert({tex})")

    def _on_message(self, ucm, result):
        try:
            msg = json.loads(result.get_js_value().to_string())
        except (ValueError, AttributeError):
            return
        t = msg.get("t")
        if t == "ready":
            self.ready = True
            self.js("MB.init(%s)" % json.dumps({"lines": self.cfg.load_document(), "usage": self.cfg.get("usage")}))
        elif t == "doc":
            self.doc_lines = msg.get("lines") or [""]
            self.active_line = int(msg.get("active", 0))
            self.slots = int(msg.get("slots", 0))
            self._refresh_output()
            if self._doc_timer:
                GLib.source_remove(self._doc_timer)
            self._doc_timer = GLib.timeout_add(900, self._save_doc)
        elif t == "active":
            self.active_line = int(msg.get("i", 0))
            self._update_status()
        elif t == "copyline":
            i = int(msg.get("i", 0))
            if 0 <= i < len(self.doc_lines):
                self._copy(self.doc_lines[i].strip(), f"Copied line {i + 1}")
        elif t == "usage":
            u = self.cfg.get("usage") or {}
            u[msg["id"]] = u.get(msg["id"], 0) + 1
            self.cfg.set("usage", u)
            self._schedule_save()

    def _save_doc(self):
        self._doc_timer = 0
        self.cfg.save_document(self.doc_lines)
        return False

    # ---------- PASTE OUTPUT ----------
    def _build_output(self):
        panel = Gtk.Box(orientation=Gtk.Orientation.VERTICAL, spacing=5)
        panel.get_style_context().add_class("outpanel")
        panel.set_size_request(-1, 84)
        head = Gtk.Box(spacing=8)
        self.out_title = Gtk.Label(label="PASTE OUTPUT")
        self.out_title.get_style_context().add_class("outtitle")
        head.pack_start(self.out_title, False, False, 0)
        self.fmt_combo = Gtk.ComboBoxText()
        for fid, label in FORMATS:
            self.fmt_combo.append(fid, label)
        self.fmt_combo.set_active_id(self.cfg.get("format") if self.cfg.get("format") in dict(FORMATS) else "gather")
        self.fmt_combo.set_can_focus(False)
        self.fmt_combo.set_tooltip_text("How the lines are wrapped for pasting")
        self.fmt_combo.connect("changed", self._on_format)
        head.pack_start(self.fmt_combo, False, False, 0)
        self.status_lbl = Gtk.Label(label="")
        self.status_lbl.get_style_context().add_class("status")
        self.status_lbl.set_xalign(0)
        head.pack_start(self.status_lbl, True, True, 6)
        self.copy_line_btn = self._ctl("Copy line 1", "Copy only the line you are editing (plain LaTeX)", self._copy_line, name="copyline")
        head.pack_end(self._copy_all_button(), False, False, 0)
        head.pack_end(self.copy_line_btn, False, False, 0)
        panel.pack_start(head, False, False, 0)
        sw = Gtk.ScrolledWindow()
        sw.get_style_context().add_class("latexscroll")
        sw.set_policy(Gtk.PolicyType.AUTOMATIC, Gtk.PolicyType.AUTOMATIC)
        self.out_view = Gtk.TextView()
        self.out_view.set_editable(False)
        self.out_view.set_cursor_visible(True)
        self.out_view.set_monospace(True)
        self.out_view.set_wrap_mode(Gtk.WrapMode.NONE)
        self.out_view.set_left_margin(10)
        self.out_view.set_right_margin(10)
        self.out_view.set_top_margin(6)
        self.out_view.set_bottom_margin(6)
        self.out_view.get_style_context().add_class("latex")
        sw.add(self.out_view)
        panel.pack_start(sw, True, True, 0)
        return panel

    def _copy_all_button(self):
        b = Gtk.Button(label="Copy All")
        b.get_style_context().add_class("copyall")
        b.set_can_focus(False)
        b.set_focus_on_click(False)
        b.set_tooltip_text("Copy everything shown below (Ctrl+Shift+C)")
        b.connect("clicked", lambda _b: self._copy_all())
        self.copy_all_btn = b
        self.registry["ctl:copyall"] = b
        return b

    def _output_text(self):
        return format_doc(self.doc_lines, self.fmt_combo.get_active_id() or "gather")

    def _refresh_output(self):
        text = self._output_text()
        buf = self.out_view.get_buffer()
        cur = buf.get_text(buf.get_start_iter(), buf.get_end_iter(), True)
        if cur != text:
            buf.set_text(text)
        self._update_status()

    def _update_status(self):
        n = len([l for l in self.doc_lines if l.strip()])
        parts = [f"{n} line{'s' if n != 1 else ''}"]
        slots = getattr(self, "slots", 0)
        if slots:
            parts.append(f"{slots} empty slot{'s' if slots != 1 else ''} left blank")
        self.status_lbl.set_text("  ·  ".join(parts))
        self.copy_line_btn.set_label(f"Copy line {self.active_line + 1}")

    def _on_format(self, combo):
        self.cfg.set("format", combo.get_active_id())
        self._schedule_save()
        self._refresh_output()

    def _flash(self, btn, text, restore):
        btn.set_label(text)
        GLib.timeout_add(1300, lambda: (btn.set_label(restore() if callable(restore) else restore), False)[1])

    def _copy(self, text, msg=None):
        self.clipboard.set_text(text, -1)
        self.clipboard.store()
        if msg:
            self.status_lbl.set_text(msg)
            GLib.timeout_add(1500, lambda: (self._update_status(), False)[1])

    def _copy_all(self):
        self._copy(self._output_text())
        self._flash(self.copy_all_btn, "Copied ✓", "Copy All")

    def _copy_line(self, _b):
        i = self.active_line
        if 0 <= i < len(self.doc_lines):
            self._copy(self.doc_lines[i].strip())
            self._flash(self.copy_line_btn, "Copied ✓", lambda: f"Copy line {self.active_line + 1}")

    # ---------- window behaviour ----------
    def _toggle_pin(self, b):
        if not hasattr(self, "paned"):
            return
        self.set_keep_above(b.get_active())
        self.cfg.set("pin", b.get_active())
        self._schedule_save()

    def _toggle_keys(self, b):
        if not hasattr(self, "paned"):
            return
        self.library_revealer.set_reveal_child(b.get_active())
        self.cfg.set("keys_open", b.get_active())
        self._schedule_save()
        self.wv.grab_focus()

    def _clear_page(self, _b):
        dlg = Gtk.MessageDialog(transient_for=self, modal=True, message_type=Gtk.MessageType.QUESTION,
                                buttons=Gtk.ButtonsType.NONE, text="Clear the whole page?")
        dlg.format_secondary_text("All lines will be erased. You can undo this with Ctrl+Z.")
        dlg.add_button("Cancel", Gtk.ResponseType.CANCEL)
        dlg.add_button("Clear page", Gtk.ResponseType.OK)
        r = dlg.run()
        dlg.destroy()
        if r == Gtk.ResponseType.OK:
            self.js("MB.cmd('clearPage')")
        else:
            self.wv.grab_focus()

    def _accels(self):
        ag = Gtk.AccelGroup()
        self.add_accel_group(ag)
        def add(accel, fn):
            k, m = Gtk.accelerator_parse(accel)
            ag.connect(k, m, Gtk.AccelFlags.VISIBLE, lambda *a: (fn(), True)[1])
        add("<Primary><Shift>c", self._copy_all)
        add("<Primary><Shift>t", lambda: self.pin_btn.set_active(not self.pin_btn.get_active()))
        add("<Primary>q", lambda: (self._persist(), self.get_application().quit()))

    def _place_paned_once(self, paned, alloc):
        if self._paned_done:
            return
        self._paned_done = True
        out_h = int(self.cfg.get("output_height") or 130)
        paned.set_position(max(120, alloc.height - out_h))
        paned.connect("notify::position", lambda *a: self._schedule_save())

    def _on_configure(self, w, ev):
        h = max(150, min(270, int(ev.height * 0.30)))      # roomier key library on taller screens
        if getattr(self, "_lib_h", None) != h:
            self._lib_h = h
            self.lib_scroll.set_size_request(-1, h)
        self._schedule_save()
        return False

    def _on_wstate(self, w, ev):
        self.cfg.set("maximized", bool(ev.new_window_state & Gdk.WindowState.MAXIMIZED))

    def _schedule_save(self):
        if self._save_timer:
            GLib.source_remove(self._save_timer)
        self._save_timer = GLib.timeout_add(800, self._persist)

    def _persist(self):
        self._save_timer = 0
        if not self.cfg.get("maximized"):
            w, h = self.get_size()
            x, y = self.get_position()
            self.cfg.set("width", w)
            self.cfg.set("height", h)
            self.cfg.set("x", x)
            self.cfg.set("y", y)
        try:
            self.cfg.set("output_height", max(90, self.paned.get_allocated_height() - self.paned.get_position()))
        except Exception:
            pass
        self.cfg.save()
        return False

    def _on_close(self, *a):
        self._persist()
        self._save_doc()
        return False


class App(Gtk.Application):
    def __init__(self):
        super().__init__(application_id=APP_ID, flags=Gio.ApplicationFlags.FLAGS_NONE)
        self.win = None

    def do_startup(self):
        Gtk.Application.do_startup(self)
        Gtk.Settings.get_default().set_property("gtk-application-prefer-dark-theme", True)
        prov = Gtk.CssProvider()
        prov.load_from_data(CSS)
        Gtk.StyleContext.add_provider_for_screen(Gdk.Screen.get_default(), prov, Gtk.STYLE_PROVIDER_PRIORITY_APPLICATION)

    def do_activate(self):
        if self.win is None:
            self.win = MainWindow(self, Config())
            sock = os.environ.get("MB_TEST_SOCKET")
            if sock:
                from mathbook import testhook
                testhook.install(self.win, sock)
        self.win.present()
        self.win.wv.grab_focus()


def main():
    GLib.set_prgname("math-exercise-book")
    GLib.set_application_name("Math Exercise Book")
    return App().run(sys.argv)


if __name__ == "__main__":
    sys.exit(main())
