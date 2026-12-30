"""Packs the page, its scripts, the compiled game, models, textures, photos and fonts into one index.html."""
import base64
import gzip
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
WEB = ROOT / "web"
SCRIPTS = ["render", "icons", "career", "title", "hud", "crew", "report", "screens", "sound", "bridge", "input", "main"]
LIMIT_MB = 16


def packed(path):
    return base64.b64encode(path.read_bytes()).decode()


def squeezed(path):
    """Gzipped, for main.js to unpack: the models are the largest part of the page."""
    return base64.b64encode(gzip.compress(path.read_bytes(), 9, mtime=0)).decode()


def data_tag(name, path):
    return f'<script type="application/octet-stream" id="{name}">{packed(path)}</script>'


def fonts():
    css = (WEB / "fonts" / "fonts.css").read_text()
    return re.sub(r"\{\{FONT:([\w.-]+)\}\}", lambda m: packed(WEB / "fonts" / m.group(1)), css)


def data():
    tags = [data_tag("wasm", ROOT / "out" / "game.wasm"), f'<script type="application/octet-stream" id="pack-bin">{squeezed(WEB / "pack.bin")}</script>']
    tags.append(f'<script type="application/json" id="pack">{(WEB / "pack.json").read_text()}</script>')
    for path in sorted((WEB / "textures").glob("*.webp")):
        layer = path.stem.split("-")[0]
        tags.append(data_tag(f"texture-{layer}-{'detail' if path.stem.endswith('-n') else 'color'}", path))
    for path in sorted((WEB / "photos").glob("*.webp")):
        tags.append(data_tag(f"photo-{path.stem}", path))
    for path in sorted((WEB / "sounds").glob("*.*")):
        tags.append(data_tag(f"sound-{path.stem}", path))
    return "\n".join(tags)


def main():
    page = (WEB / "page.html").read_text()
    scripts = "\n".join((WEB / f"{name}.js").read_text() for name in SCRIPTS if (WEB / f"{name}.js").exists())
    parts = {"STYLE": (WEB / "style.css").read_text(), "FONTS": fonts(), "SCRIPTS": scripts, "DATA": data()}
    # One pass, so that nothing inside a part is mistaken for a placeholder.
    page = re.sub(r"\{\{(STYLE|FONTS|SCRIPTS|DATA)\}\}", lambda m: parts[m.group(1)], page)
    (ROOT / "index.html").write_text(page)
    size = len(page) / 1e6
    print(f"index.html, {size:.1f} MB")
    if size > LIMIT_MB:
        raise SystemExit(f"Over the limit of {LIMIT_MB} MB")


main()
