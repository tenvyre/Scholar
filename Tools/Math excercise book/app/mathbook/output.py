"""Turns the editor's lines of LaTeX into the text shown in PASTE OUTPUT."""

FORMATS = [
    ("gather", "gather*  (centred block)"),
    ("align", "align*  (aligned at =)"),
    ("lines", "Plain lines"),
    ("dollars", "$$ … $$ per line"),
    ("document", "Complete .tex document"),
]


def first_top_level_equals(s: str) -> int:
    """Index of the first '=' that is not inside {...}, \\left..\\right or an environment, else -1."""
    depth = env = fence = 0
    i = 0
    n = len(s)
    while i < n:
        c = s[i]
        if c == "\\":
            m = i + 1
            while m < n and s[m].isalpha():
                m += 1
            name = s[i + 1:m]
            if m == i + 1:          # escaped symbol such as \{ or \\
                i += 2
                continue
            if name == "begin":
                env += 1
            elif name == "end":
                env -= 1
            elif name == "left":
                fence += 1
            elif name == "right":
                fence -= 1
            i = m
            continue
        if c == "{":
            depth += 1
        elif c == "}":
            depth -= 1
        elif c == "=" and depth == 0 and env == 0 and fence == 0:
            return i
        i += 1
    return -1


def _align_line(s: str) -> str:
    i = first_top_level_equals(s)
    if i < 0:
        return "&" + s
    return s[:i] + "&" + s[i:]


def _block(env: str, rows):
    body = " \\\\\n".join("  " + r for r in rows)
    return f"\\begin{{{env}}}\n{body}\n\\end{{{env}}}"


def format_doc(lines, fmt: str) -> str:
    rows = [l.strip() for l in lines if l and l.strip()]
    if not rows:
        return ""
    if fmt == "lines":
        return "\n".join(rows)
    if fmt == "dollars":
        return "\n".join(f"$$ {r} $$" for r in rows)
    if fmt == "align":
        return _block("align*", [_align_line(r) for r in rows])
    if fmt == "document":
        return ("\\documentclass[12pt]{article}\n\\usepackage{amsmath,amssymb}\n\\begin{document}\n\n"
                + _block("align*", [_align_line(r) for r in rows]) + "\n\n\\end{document}")
    return _block("gather*", rows)
