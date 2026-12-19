"""Helpers to drive the running app: UNIX-socket control channel + real X11 input via xdotool."""
import json, os, socket, subprocess, time

SOCK = os.environ.get("MB_TEST_SOCKET", "/tmp/mbt/sock")
ENV = dict(os.environ, DISPLAY=":77")


def call(**req):
    s = socket.socket(socket.AF_UNIX, socket.SOCK_STREAM)
    s.settimeout(10)
    s.connect(SOCK)
    s.sendall((json.dumps(req) + "\n").encode())
    buf = b""
    while not buf.endswith(b"\n"):
        c = s.recv(65536)
        if not c:
            break
        buf += c
    s.close()
    return json.loads(buf.decode())


def js(code):
    r = call(op="js", code=code)
    if not r.get("ok"):
        raise RuntimeError(r)
    return r["value"]


def jsj(code):
    return json.loads(js("JSON.stringify(" + code + ")"))


def state():
    return call(op="state")


def mb():
    return jsj("MB.state()")


def xdo(*args):
    return subprocess.run(["xdotool", *map(str, args)], env=ENV, capture_output=True, text=True).stdout


def key(*keys, delay=40):
    xdo("key", "--delay", delay, *keys)
    time.sleep(0.25)


def type_text(s, delay=60):
    xdo("type", "--delay", delay, s)
    time.sleep(0.3)


def click_widget(name, settle=0.35):
    g = call(op="geom", target=name)
    if "cx" not in g:
        raise RuntimeError((name, g))
    xdo("mousemove", g["cx"], g["cy"])
    time.sleep(0.08)
    xdo("click", 1)
    time.sleep(settle)
    return g


def click_editor_line(n=0):
    r = jsj("(()=>{const l=document.querySelectorAll('.line')[%d].getBoundingClientRect();return [l.left,l.top,l.width,l.height]})()" % n)
    g = call(op="geom", target="webview")
    x = g["x"] + r[0] + r[2] * 0.6
    y = g["y"] + r[1] + r[3] / 2
    xdo("mousemove", int(x), int(y)); time.sleep(0.05); xdo("click", 1); time.sleep(0.3)


def shot(path, region=None):
    subprocess.run(["import", "-window", "root", path], env=ENV)


def wait_ready(timeout=20):
    t = time.time()
    while time.time() - t < timeout:
        try:
            if js("typeof MB!=='undefined' && MB.state().lines.length>0") == "true":
                return True
        except Exception:
            pass
        time.sleep(0.4)
    return False
