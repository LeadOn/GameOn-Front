#!/usr/bin/env python3
"""GameOn! v9 logo generator: the LED shield.

Draws every brand asset from one dot grid, so the logo never drifts between
files. Standard library only.

    python3 tools/brand/generate_logo.py          # SVG sources + favicon.svg + Safari mask
    python3 tools/brand/generate_logo.py --png    # also the PNG icons and favicon.ico
                                                  # (macOS: needs Google Chrome and sips)

Run it from the repository root. See the "Branding" section of the README.
"""
import argparse
import pathlib
import shutil
import struct
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
BRAND = ROOT / "public/assets/img/brand"
FAVICON = ROOT / "public/assets/favicon"
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

# Palettes: "off" is an unlit LED, "ink" the white (or black) dots, a / b the two teams.
DARK = dict(bg="#0A0A0B", off="#202026", ink="#F2F2F2", a="#6A93FF", b="#FF6B9A")
LIGHT = dict(bg="#F2F2F2", off="#E2E2E6", ink="#0A0A0B", a="#2F5BEA", b="#E0336E")

# The shield: 11 dots wide. Rows are (first column, last column).
W = 11
SHIELD_ROWS = [(0, 10)] * 6 + [(1, 9), (2, 8), (3, 7), (4, 6), (5, 5)]
CENTRE = 5
# Three plus-shaped stars above the shield (the old logo's three stars).
PLUS = [(1, 0), (0, 1), (1, 1), (2, 1), (1, 2)]
STARS_AT = [(0, 1), (4, 0), (8, 1)]
STARS_HEIGHT = 5  # 3 rows of stars + 1 row of offset + 1 empty row

# 5 x 7 dot glyphs for the wordmark.
GLYPHS = {
    "G": [".###.", "#...#", "#....", "#.###", "#...#", "#...#", ".###."],
    "A": [".###.", "#...#", "#...#", "#####", "#...#", "#...#", "#...#"],
    "M": ["#...#", "##.##", "#.#.#", "#.#.#", "#...#", "#...#", "#...#"],
    "E": ["#####", "#....", "#....", "####.", "#....", "#....", "#####"],
    "O": [".###.", "#...#", "#...#", "#...#", "#...#", "#...#", ".###."],
    "N": ["#...#", "#...#", "##..#", "#.#.#", "#..##", "#...#", "#...#"],
    "!": ["#", "#", "#", "#", "#", ".", "#"],
}


def shield_cells(stars=True):
    """Lit cells {(x, y): key}. The '!' runs down the centre column and its dot is the tip."""
    cells, top = {}, 0
    if stars:
        for ox, oy in STARS_AT:
            for dx, dy in PLUS:
                cells[(ox + dx, oy + dy)] = "ink"
        top = STARS_HEIGHT
    last = len(SHIELD_ROWS) - 1
    for i, (first, end) in enumerate(SHIELD_ROWS):
        for x in range(first, end + 1):
            if x == CENTRE:
                if 1 <= i <= last - 2 or i == last:
                    cells[(x, top + i)] = "ink"
                continue
            cells[(x, top + i)] = "a" if x < CENTRE else "b"
    return cells, top + len(SHIELD_ROWS)


def word_cells(text="GAMEON!"):
    cells, x = {}, 0
    for ch in text:
        glyph = GLYPHS[ch]
        for y, row in enumerate(glyph):
            for dx, c in enumerate(row):
                if c == "#":
                    cells[(x + dx, y)] = "ink"
        x += len(glyph[0]) + 1
    return cells, x - 1


def dots(cells, w, h, ox, oy, pitch, pal, unlit=True, r=0.42):
    out = []
    for y in range(h):
        for x in range(w):
            key = cells.get((x, y))
            if key is None and not unlit:
                continue
            fill = pal[key] if key else pal["off"]
            out.append(
                f'<circle cx="{(ox + x + .5) * pitch:g}" cy="{(oy + y + .5) * pitch:g}" '
                f'r="{r * pitch:g}" fill="{fill}"/>'
            )
    return "".join(out)


def svg(w, h, body, bg=None, rx=0):
    rect = f'<rect width="{w:g}" height="{h:g}" rx="{rx:g}" fill="{bg}"/>' if bg else ""
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w:g} {h:g}" '
        f'width="{w:g}" height="{h:g}">{rect}{body}</svg>'
    )


def tile(size, cells, cw, ch, frac, rx=0, unlit=True, r=0.42):
    """The mark centred on a dark square, filling `frac` of its side."""
    pitch = size * frac / max(cw, ch)
    ox = (size - cw * pitch) / 2 / pitch
    oy = (size - ch * pitch) / 2 / pitch
    return svg(size, size, dots(cells, cw, ch, ox, oy, pitch, DARK, unlit=unlit, r=r), bg=DARK["bg"], rx=rx)


def write_sources():
    full, h = shield_cells()
    compact, hc = shield_cells(stars=False)
    word, ww = word_cells()
    p = 10
    BRAND.mkdir(parents=True, exist_ok=True)
    for name, pal in (("dark", DARK), ("light", LIGHT)):
        files = {
            "mark": svg(W * p, h * p, dots(full, W, h, 0, 0, p, pal)),
            "shield": svg(W * p, hc * p, dots(compact, W, hc, 0, 0, p, pal)),
            "wordmark": svg(ww * p, 7 * p, dots(word, ww, 7, 0, 0, p, pal)),
            "logo": svg(
                (W + 3 + ww) * p,
                h * p,
                dots(full, W, h, 0, 0, p, pal)
                + dots(word, ww, 7, W + 3, STARS_HEIGHT + (hc - 7) / 2 - 1, p, pal),
            ),
            "logo-compact": svg(
                (W + 3 + ww) * p,
                hc * p,
                dots(compact, W, hc, 0, 0, p, pal) + dots(word, ww, 7, W + 3, (hc - 7) / 2 - 1, p, pal),
            ),
        }
        for kind, content in files.items():
            (BRAND / f"gameon-{kind}-{name}.svg").write_text(content)

    favicon = tile(1024, compact, W, hc, 0.84, rx=200, unlit=False, r=0.47)
    (FAVICON / "favicon.svg").write_text(favicon.replace('width="1024" height="1024"', 'width="32" height="32"'))
    # Safari mask icon: one colour; the '!' stem stays a channel, its dot (the tip) stays.
    tip = (CENTRE, hc - 1)
    mono = {k: v for k, v in compact.items() if v != "ink" or k == tip}
    black = dict(DARK, a="#000", b="#000", ink="#000")
    (FAVICON / "safari-pinned-tab.svg").write_text(
        svg(W * p, W * p, dots(mono, W, hc, 0, (W - hc) / 2, p, black, unlit=False, r=0.47))
    )
    return {
        "app-any": tile(1024, full, W, h, 0.82, rx=224),  # installed app ("any")
        "app-maskable": tile(1024, full, W, h, 0.62),  # Android: inside the 80 % safe zone
        "apple-touch": tile(1024, full, W, h, 0.74),  # iOS rounds the corners itself
        "favicon": favicon,
        "mstile": tile(1024, full, W, h, 0.6),
    }


def write_pngs(masters):
    """Renders each master at 1024 px with headless Chrome, then downsizes with sips."""
    if not pathlib.Path(CHROME).exists() or not shutil.which("sips"):
        raise SystemExit("--png needs Google Chrome and sips (macOS).")
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        for name, content in masters.items():
            (tmp / f"{name}.svg").write_text(content)
            (tmp / f"{name}.html").write_text(
                f'<!doctype html><body style="margin:0;background:transparent">'
                f'<img src="{name}.svg" width="1024" height="1024" style="display:block">'
            )
            subprocess.run(
                [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars",
                 "--default-background-color=00000000", "--force-device-scale-factor=1",
                 f"--user-data-dir={tmp / 'profile'}", "--window-size=1024,1024",
                 f"--screenshot={tmp / (name + '.png')}", (tmp / f"{name}.html").as_uri()],
                check=True, capture_output=True,
            )
        sizes = [
            ("app-any", 192, FAVICON / "android-chrome-192x192.png"),
            ("app-any", 512, FAVICON / "android-chrome-512x512.png"),
            ("app-maskable", 512, FAVICON / "maskable-512x512.png"),
            ("apple-touch", 180, FAVICON / "apple-touch-icon.png"),
            ("mstile", 150, FAVICON / "mstile-150x150.png"),
            ("favicon", 32, FAVICON / "favicon-32x32.png"),
            ("favicon", 16, FAVICON / "favicon-16x16.png"),
            ("favicon", 48, tmp / "favicon-48.png"),
        ]
        for name, size, out in sizes:
            subprocess.run(["sips", "-z", str(size), str(size), str(tmp / f"{name}.png"), "--out", str(out)],
                           check=True, capture_output=True)
        # favicon.ico at the site root: 16, 32 and 48 px PNGs in one ICO.
        images = [(16, (FAVICON / "favicon-16x16.png").read_bytes()),
                  (32, (FAVICON / "favicon-32x32.png").read_bytes()),
                  (48, (tmp / "favicon-48.png").read_bytes())]
        offset = 6 + 16 * len(images)
        directory, data = b"", b""
        for size, png in images:
            directory += struct.pack("<BBBBHHII", size, size, 0, 0, 1, 32, len(png), offset + len(data))
            data += png
        (ROOT / "public/favicon.ico").write_bytes(struct.pack("<HHH", 0, 1, len(images)) + directory + data)


def main():
    parser = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    parser.add_argument("--png", action="store_true", help="also render the PNG icons and favicon.ico")
    args = parser.parse_args()
    masters = write_sources()
    if args.png:
        write_pngs(masters)
    print("Brand assets written to", BRAND.relative_to(ROOT), "and", FAVICON.relative_to(ROOT))


if __name__ == "__main__":
    main()
