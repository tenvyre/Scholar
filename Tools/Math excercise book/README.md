# Math Exercise Book v5 (native GTK3 + embedded MathLive)

Install:  `bash install.sh`   Uninstall: `bash uninstall.sh`   Launch: `math-keyboard` (Super+M keeps working).
Needs python3-gi, gir1.2-gtk-3.0, gir1.2-webkit2-4.1 (installer checks; apt only if you say yes).

Why v4 opened Firefox: launch.py started a localhost HTTP server and called webbrowser.open(); the UI was a web page.
Also its installer looked for mathlive/dist/, which MathLive 0.111 no longer ships.

Architecture: native GTK3 window, toolbar, tabs, key library (pre-rendered typeset icons), PASTE OUTPUT and side
controls. Only the equation editor (MathLive) runs in an embedded WebKit view loaded from a local file: no browser,
no server, no network. Rebuild icons (dev only): MB_NODE_MODULES=<dir with mathlive,mathjax-full,katex> node tools/build.mjs
Tests (dev): tests/run_tests.py inside an Xvfb+xfwm4 session (see tests/env.sh).

Known limits: undo/redo is document-level and groups typing in ~0.5 s bursts; Tab on a filled slot hops to the end of the
next slot; Alt+Tab-style window switching is the window manager's. Memory ~260 MB (sandbox, software rendering).
