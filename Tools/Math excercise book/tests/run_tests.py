#!/usr/bin/env python3
"""End-to-end tests against the REAL running app (GTK window + WebKit view) in an Xvfb/xfwm4 session.
Input is injected as genuine X11 mouse/keyboard events (xdotool). Prints PASS/FAIL per check."""
import json, os, re, subprocess, sys, time, glob
sys.path.insert(0, os.path.dirname(__file__))
from mbclient import *

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
LIB = json.load(open(f"{ROOT}/app/data/library.json"))
RESULTS = []
ONLY = set(sys.argv[1:])


def check(name, ok, detail=""):
    RESULTS.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"   [{detail}]" if detail and not ok else (f"   ({detail})" if detail else "")), flush=True)


def section(title):
    print(f"\n== {title}", flush=True)


def want(tag):
    return not ONLY or tag in ONLY


def reset_page():
    js("MB.cmd('clearPage')"); time.sleep(0.15)
    click_editor_line(0)


def lines():
    return mb()["lines"]


def toolbar_keys():
    return [k for g in LIB["toolbar"] for k in g["keys"]]


def all_keys():
    return [(c, k) for c in LIB["categories"] for g in c["groups"] for k in g["keys"]]


def procs_of_app():
    pid = subprocess.run("pgrep -f '[m]athbook/main.py'", shell=True, capture_output=True, text=True).stdout.split()
    if not pid:
        return []
    seen, todo = set(), [int(pid[0])]
    while todo:
        p = todo.pop()
        if p in seen:
            continue
        seen.add(p)
        todo += [int(x) for x in subprocess.run(["pgrep", "-P", str(p)], capture_output=True, text=True).stdout.split()]
    return sorted(seen)


def pss_mb(pids):
    pss = rss = 0
    for p in pids:
        try:
            t = open(f"/proc/{p}/smaps_rollup").read()
            pss += int(re.search(r"Pss:\s+(\d+)", t).group(1)); rss += int(re.search(r"Rss:\s+(\d+)", t).group(1))
        except Exception:
            pass
    return pss / 1024, rss / 1024


# ------------------------------------------------------------------------------------------------
def t_window():
    section("1/2  Standalone native window, no external browser, no server")
    wid = xdo("search", "--name", "^Math Exercise Book$").split()
    check("1. a top-level X11 window titled 'Math Exercise Book' exists", len(wid) >= 1, str(wid))
    w = wid[-1]
    typ = subprocess.run(["xprop", "-id", w, "_NET_WM_WINDOW_TYPE", "WM_CLASS", "_NET_WM_ALLOWED_ACTIONS"], env=ENV, capture_output=True, text=True).stdout
    check("   window is a normal managed window (title bar, resize, minimise, close)",
          "NORMAL" in typ and "_NET_WM_ACTION_RESIZE" in typ and "_NET_WM_ACTION_MINIMIZE" in typ and "_NET_WM_ACTION_CLOSE" in typ, typ.replace("\n", " | ")[:200])
    pids = procs_of_app()
    names = [open(f"/proc/{p}/cmdline").read().replace("\0", " ")[:60] for p in pids if os.path.exists(f"/proc/{p}/cmdline")]
    bad = [n for n in names if re.search(r"firefox|chrom|brave|epiphany|xdg-open|electron", n, re.I)]
    check("2. no browser / electron process in the app's process tree", not bad, "; ".join(names))
    # try hard to open the outside world from inside the page
    js("(()=>{try{window.open('https://example.com','_blank')}catch(e){};const a=document.createElement('a');a.href='https://example.com';a.target='_blank';document.body.appendChild(a);a.click();return 1})()")
    js("setTimeout(()=>{location.href='https://example.com/'},10);1"); time.sleep(1.5)
    wins_after = xdo("search", "--onlyvisible", "--name", ".").split()
    names2 = subprocess.run("pgrep -afi 'firefox|chrom|epiphany|xdg-open' | grep -v pgrep || true", shell=True, capture_output=True, text=True).stdout.strip()
    check("   page cannot navigate away or open windows/browsers (blocked)", js("location.href").startswith("file://") and not names2, js("location.href"))
    listen = subprocess.run("ss -ltnH 2>/dev/null | wc -l", shell=True, capture_output=True, text=True).stdout.strip()
    own = subprocess.run("ss -ltnpH 2>/dev/null | grep -E 'python|WebKit' | wc -l", shell=True, capture_output=True, text=True).stdout.strip()
    check("   no TCP listening socket opened by the app (no localhost server)", own == "0", f"app listening sockets={own}")
    src = open(f"{ROOT}/app/mathbook/main.py").read() + open(f"{ROOT}/app/mathbook/config.py").read()
    check("   source contains no webbrowser/xdg-open/http.server/localhost use",
          not re.search(r"webbrowser|xdg-open|http\.server|localhost|127\.0\.0\.1|socketserver", src))


def t_toolbar_tabs():
    section("3/4  Permanent toolbar survives every tab; every tab opens")
    base = {k["id"]: call(op="geom", target="key:" + k["id"]) for k in toolbar_keys()}
    check("3. toolbar: all %d keys are mapped (visible) at start" % len(base), all(g.get("mapped") for g in base.values()))
    ok_all, ok_pos, ok_open = True, True, True
    detail = []
    for c in LIB["categories"]:
        click_widget("tab:" + c["id"], settle=0.5)
        st = state()
        if st["tab"] != c["id"]:
            ok_open = False; detail.append(f"{c['id']} not shown")
        n_keys = sum(len(g["keys"]) for g in c["groups"])
        mapped = sum(1 for g in c["groups"] for k in g["keys"] if call(op="geom", target="key:" + k["id"]).get("mapped") is not None)
        for k in toolbar_keys():
            g = call(op="geom", target="key:" + k["id"])
            if not g.get("mapped"):
                ok_all = False; detail.append(f"{c['id']}: toolbar key {k['id']} hidden")
            elif (g["x"], g["y"]) != (base[k["id"]]["x"], base[k["id"]]["y"]):
                ok_pos = False; detail.append(f"{c['id']}: toolbar key {k['id']} moved")
        first = c["groups"][0]["keys"][0]
        fg = call(op="geom", target="key:" + first["id"])
        if not fg.get("mapped"):
            ok_open = False; detail.append(f"{c['id']}: first key not shown")
        if os.environ.get("MB_TAB_SHOTS"):
            shot(f"/tmp/mbt/tab_{c['id']}.png")
    check("3. toolbar never disappears or moves while switching all %d tabs (real mouse clicks)" % len(LIB["categories"]), ok_all and ok_pos, "; ".join(detail[:4]))
    check("4. every category tab opens and shows its keys", ok_open, "; ".join(detail[:4]))
    counts = {c["name"]: sum(len(g["keys"]) for g in c["groups"]) for c in LIB["categories"]}
    check("   key library size (logarithms >= 20 keys)", counts["Logarithms"] >= 20 and sum(counts.values()) >= 300, f"{sum(counts.values())} keys; Logarithms={counts['Logarithms']}")
    click_widget("tab:logs")
    s = state()
    check("   bottom panel label is exactly 'PASTE OUTPUT'", s["label"] == "PASTE OUTPUT")
    g_out = call(op="geom", target="ctl:copyall"); g_win = call(op="geom", target="webview")
    check("   PASTE OUTPUT panel sits at the bottom (below the editor)", g_out["y"] > g_win["y"] + g_win["h"])


def t_toolbar_keys():
    section("3b  Every permanent toolbar key works (real mouse clicks)")
    fails = []
    for k in toolbar_keys():
        reset_page()
        click_widget("key:" + k["id"], settle=0.3)
        s = mb()
        txt = s["lines"][0]
        if not txt:
            fails.append(f"{k['name']}: empty result {s['raw']}")
    check("   all %d toolbar keys insert something at the caret" % len(toolbar_keys()), not fails, "; ".join(fails[:5]))
    reset_page()
    expect = {"Plus": "+", "Times": r"\times", "Divide": r"\div", "Less than or equal": r"\le", "Infinity": r"\infty"}
    ok = True
    for name, want_ in expect.items():
        reset_page()
        kid = [k["id"] for k in toolbar_keys() if k["name"] == name][0]
        click_widget("key:" + kid, settle=0.3)
        got = lines()[0]
        if want_ not in got:
            ok = False; print("   mismatch", name, got)
    check("   spot-check of toolbar output (+, ×, ÷, ≤, ∞)", ok)
    reset_page()
    for ch, kid in (("x", "Variables"),):
        pass
    for name in ("x", "y", "z", "a", "b", "c", "n"):
        kid = [k["id"] for k in toolbar_keys() if k["name"] == name][0]
        click_widget("key:" + kid, settle=0.25)
    check("   variable keys x y z a b c n type letters", lines()[0] == "xyzabcn", lines()[0])
    reset_page()
    kid = [k["id"] for k in toolbar_keys() if k["name"] == "Open bracket ("][0]
    click_widget("key:" + kid, settle=0.3); r1 = mb()["raw"][0]
    type_text("x")
    check("   typing '(' auto-pairs brackets (caret stays inside)", re.search(r"\\left\(x\\right\)", mb()["lines"][0]) is not None, mb()["lines"][0])


def t_insert_at_cursor():
    section("6  Buttons insert at the caret / selection, never append")
    reset_page()
    type_text("ab"); key("Left")
    kid = [k["id"] for k in toolbar_keys() if k["name"] == "Times"][0]
    click_widget("key:" + kid, settle=0.3)
    check("6a. key clicked with caret between 'a|b' inserts there  -> a\\times b", lines()[0] == r"a\times b", lines()[0])
    reset_page()
    type_text("xy"); key("shift+Left", "shift+Left")
    kid = [k["id"] for k in toolbar_keys() if k["name"] == "Square root"][0]
    click_widget("key:" + kid, settle=0.3)
    check("6b. √ clicked with 'xy' selected wraps the selection -> \\sqrt{xy}", lines()[0] == r"\sqrt{xy}", lines()[0])
    reset_page()
    type_text("a+b"); key("Home"); key("Right")
    kid = [k["id"] for k in toolbar_keys() if k["name"] == "Fraction"][0]
    key("ctrl+a"); click_widget("key:" + kid, settle=0.3)
    check("6c. fraction with whole expression selected -> numerator is the selection", lines()[0] == r"\frac{a+b}{}", lines()[0])
    reset_page()
    type_text("12345"); key("Left", "Left")
    click_widget("tab:calc"); 
    kid = [k["id"] for c, k in all_keys() if c["id"] == "calc" and k["name"] == "dy/dx"][0]
    click_widget("key:" + kid, settle=0.3)
    check("6d. library key inserts in the middle of text (123|45)", lines()[0].replace(" ", "") == r"123\frac{dy}{dx}45", lines()[0])
    click_widget("tab:logs")
    reset_page()
    type_text("7"); js("MB.cmd('newLine')"); time.sleep(0.2); type_text("8"); click_editor_line(0)
    kid = [k["id"] for k in toolbar_keys() if k["name"] == "Plus"][0]
    click_widget("key:" + kid, settle=0.3)
    check("6e. inserts into the line the caret is in (line 1), not at the end of the page", lines() == ["7+", "8"], str(lines()))


def t_templates():
    section("7  Template editing: Tab / Shift+Tab / arrows / backspace")
    def tpl(tex):
        reset_page(); js("MB.insert(%s)" % json.dumps(tex)); time.sleep(0.2)
    tpl(r"\frac{#@}{#?}"); type_text("1"); key("Tab"); type_text("2")
    check("7a. fraction: numerator focused first, Tab -> denominator", lines()[0] == r"\frac{1}{2}", lines()[0])
    key("shift+Tab"); sel_nonempty = mb()["sel"][0][0] != mb()["sel"][0][1]; type_text("9")
    check("7b. Shift+Tab goes back to the numerator (its content is selected, typing replaces it)", sel_nonempty and lines()[0] == r"\frac{9}{2}", lines()[0])
    key("Tab"); key("Tab"); type_text("=y")
    check("7c. Tab out of the denominator leaves the fraction", lines()[0] == r"\frac{9}{2}=y", lines()[0])
    tpl(r"\log_{#?}\left(#@\right)"); type_text("a"); key("Tab"); type_text("x"); key("Tab"); type_text("+1")
    check("7d. arbitrary-base log: base -> argument -> out", lines()[0] == r"\log_{a}\left(x\right)+1", lines()[0])
    tpl(r"\sqrt{#@}"); type_text("5"); key("Tab"); type_text("+2")
    check("7e. square root: caret goes inside the radical; Tab leaves it", lines()[0] == r"\sqrt{5}+2", lines()[0])
    tpl(r"\sqrt[#?]{#@}"); type_text("3"); key("Tab"); type_text("8")
    check("7f. nth root: index then radicand", lines()[0] == r"\sqrt[3]{8}", lines()[0])
    tpl(r"#@^{#?}"); type_text("x"); key("Tab"); type_text("2")
    check("7g. power: base then exponent", lines()[0] in ("x^2", "x^{2}"), lines()[0])
    tpl(r"#@_{#?}^{#?}"); type_text("a"); key("Tab"); type_text("i"); key("Tab"); type_text("n")
    check("7h. sub+superscript: three slots in order", lines()[0] == "a_{i}^{n}", lines()[0])
    tpl(r"\begin{pmatrix}#?&#?\\#?&#?\end{pmatrix}")
    for ch in "1234":
        type_text(ch); key("Tab")
    check("7i. 2x2 matrix: Tab walks all four cells in order", lines()[0].replace(" ", "") == r"\begin{pmatrix}1&2\\3&4\end{pmatrix}", lines()[0])
    tpl(r"\int_{#?}^{#?}#@\,dx"); type_text("0"); key("Tab"); type_text("1"); key("Tab"); type_text("x")
    check("7j. definite integral: lower, upper, integrand", lines()[0].replace("{", "").replace("}", "").startswith(r"\int_0^1x"), lines()[0])
    reset_page(); type_text("abc"); key("BackSpace"); key("Left"); key("Delete")
    check("7k. Backspace / Delete / arrow keys edit normally", lines()[0] == "a", lines()[0])
    reset_page(); type_text("("); type_text("x"); type_text(")"); type_text("+1")
    check("7l. brackets auto-pair and typing ')' steps over the closer", lines()[0] == r"\left(x\right)+1", lines()[0])
    reset_page(); type_text("1/2")
    check("7m. typing '/' builds a real fraction", lines()[0] == r"\frac{1}{2}", lines()[0])
    reset_page(); type_text("x^2")
    check("7n. typing ^ builds a superscript", lines()[0] in ("x^2", "x^{2}"), lines()[0])
    reset_page(); type_text("x<=y")
    check("7o. typing <= becomes ≤", lines()[0] == r"x\le y", lines()[0])
    reset_page(); js("MB.insert(%s)" % json.dumps(r"\begin{pmatrix}#?&#?\\#?&#?\end{pmatrix}"))
    click_widget("tab:mat"); click_widget("ctl:mat:addRow"); click_widget("ctl:mat:addCol")
    check("7p. 'Edit matrix' buttons add a row and a column", lines()[0].count(r"\\") == 2 and lines()[0].split(r"\\")[0].count("&") == 2, lines()[0])
    click_widget("tab:logs")


if __name__ == "__main__":
    ok = wait_ready()
    check("app started and editor is ready", ok)
    if ok:
        for tag, fn in (("window", t_window), ("tabs", t_toolbar_tabs), ("tbkeys", t_toolbar_keys), ("cursor", t_insert_at_cursor), ("templates", t_templates)):
            if want(tag):
                try:
                    fn()
                except Exception as e:
                    import traceback; traceback.print_exc()
                    check(f"{tag}: test crashed", False, repr(e))
        exec(open(os.path.join(os.path.dirname(__file__), "run_tests_part2.py")).read()) if os.path.exists(os.path.join(os.path.dirname(__file__), "run_tests_part2.py")) else None
    fails = [r for r in RESULTS if not r[1]]
    print(f"\n{len(RESULTS)-len(fails)}/{len(RESULTS)} checks passed")
    json.dump(RESULTS, open("/tmp/mbt/results.json", "w"))
