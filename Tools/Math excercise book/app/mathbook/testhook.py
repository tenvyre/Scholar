"""Test-only control channel. Inert unless MB_TEST_SOCKET is set. Uses a UNIX socket (never TCP)."""
import json
import os
import socket

from gi.repository import GLib, Gtk, Gdk


def install(win, path):
    try:
        os.unlink(path)
    except OSError:
        pass
    srv = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    srv.bind(path)
    srv.listen(4)
    srv.setblocking(False)

    def reply(conn, obj):
        try:
            conn.sendall((json.dumps(obj) + "\n").encode())
            conn.close()
        except OSError:
            pass

    def geom(name):
        w = win.registry.get(name)
        if w is None:
            return {"error": "no such widget: " + name}
        top = win
        ok, ox, oy = top.get_window().get_origin()
        a = w.get_allocation()
        res = w.translate_coordinates(top, 0, 0)
        if res is None:
            return {"error": "not mapped", "visible": w.get_mapped()}
        return {"x": ox + res[0], "y": oy + res[1], "w": a.width, "h": a.height, "cx": ox + res[0] + a.width // 2,
                "cy": oy + res[1] + a.height // 2, "mapped": w.get_mapped()}

    def handle(conn, req):
        op = req.get("op")
        if op == "js":
            def done(wv, res, _):
                try:
                    v = wv.evaluate_javascript_finish(res)
                    reply(conn, {"ok": True, "value": v.to_string()})
                except Exception as e:  # noqa
                    reply(conn, {"ok": False, "error": str(e)})
            win.wv.evaluate_javascript(req["code"], -1, None, None, None, done, None)
            return
        if op == "geom":
            return reply(conn, geom(req["target"]))
        if op == "click":
            w = win.registry.get(req["target"])
            if w is None:
                return reply(conn, {"error": "no such widget"})
            w.clicked()
            return reply(conn, {"ok": True})
        if op == "state":
            buf = win.out_view.get_buffer()
            text = buf.get_text(buf.get_start_iter(), buf.get_end_iter(), True)
            gdkwin = win.get_window()
            st = gdkwin.get_state()
            return reply(conn, {
                "output": text, "status": win.status_lbl.get_text(), "format": win.fmt_combo.get_active_id(),
                "above": bool(st & Gdk.WindowState.ABOVE), "pin_active": win.pin_btn.get_active(),
                "tab": win.stack.get_visible_child_name(), "keys_visible": win.library_revealer.get_reveal_child(),
                "title": win.get_title(), "clipboard": win.clipboard.wait_for_text(),
                "built_tabs": sorted(win.built), "label": win.out_title.get_text()})
        if op == "set_format":
            win.fmt_combo.set_active_id(req["id"])
            return reply(conn, {"ok": True})
        if op == "quit":
            reply(conn, {"ok": True})
            GLib.idle_add(win.get_application().quit)
            return
        reply(conn, {"error": "unknown op"})

    def on_conn(fd, cond):
        try:
            conn, _ = srv.accept()
        except OSError:
            return True
        conn.setblocking(True)
        conn.settimeout(5)
        try:
            data = b""
            while not data.endswith(b"\n"):
                chunk = conn.recv(65536)
                if not chunk:
                    break
                data += chunk
            handle(conn, json.loads(data.decode()))
        except Exception as e:  # noqa
            reply(conn, {"error": repr(e)})
        return True

    GLib.io_add_watch(srv.fileno(), GLib.IO_IN, on_conn)
