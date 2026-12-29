"""Builds web/textures from CC0 downloads (see CREDITS.md).

    python3 -I tools/textures.py <downloads folder> <project folder>

Each layer becomes <n>-<name>.webp (colour) and <n>-<name>-n.webp (R, G = normal x, y with green up; B = roughness).
"""
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

SIZE = 512
DOWNLOADS, PROJECT = Path(sys.argv[1]), Path(sys.argv[2])
OUT = PROJECT / "web" / "textures"
RNG = np.random.default_rng(24)


def load(path, mode="RGB"):
    image = Image.open(DOWNLOADS / path).convert(mode).resize((SIZE, SIZE), Image.LANCZOS)
    return np.asarray(image, dtype=np.float32) / 255.0


def haven(name):
    """Colour, normal and roughness of a Poly Haven texture, with its contact shadows when it has them."""
    folder = Path("ph-tex")
    color = load(folder / f"{name}_diff.jpg")
    if (DOWNLOADS / folder / f"{name}_ao.jpg").exists():
        color = color * (0.35 + 0.65 * load(folder / f"{name}_ao.jpg", "L"))[..., None]
    return color, load(folder / f"{name}_nor_gl.jpg"), load(folder / f"{name}_rough.jpg", "L")


def ambient(name):
    folder = Path(f"acg-{name}")
    part = lambda kind, mode: load(folder / f"{name}_1K-JPG_{kind}.jpg", mode)
    return part("Color", "RGB"), part("NormalGL", "RGB"), part("Roughness", "L")


def noise(low, high, seed):
    """Tiling cloud noise, 0 to 1, with features between `low` and `high` waves across the tile."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(SIZE, 1 / SIZE)
    r = np.hypot(*np.meshgrid(f, f))
    band = np.where((r >= low) & (r <= high), 1 / np.maximum(r, 1) ** 1.3, 0)
    field = np.fft.ifft2(np.fft.fft2(rng.standard_normal((SIZE, SIZE))) * band).real
    return (np.argsort(np.argsort(field.ravel())) / field.size).reshape(SIZE, SIZE).astype(np.float32)


def smooth(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


def luma(c):
    return c @ np.array([0.3, 0.59, 0.11], dtype=np.float32)


def grey(c, keep=0.0):
    """Pull colours towards grey, keeping a share of the hue."""
    l = luma(c)[..., None]
    return l + (c - l) * keep


def level(c, mean, contrast=1.0):
    """Move the average brightness to `mean` and scale the contrast about it."""
    return np.clip((c - luma(c).mean()) * contrast + mean, 0, 1)


def tint(c, rgb):
    return c * np.array(rgb, dtype=np.float32)


def mix(a, b, t):
    t = t[..., None] if t.ndim < a.ndim else t
    return a * (1 - t) + b * t


def from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l, dy / l * -1, 1 / l], -1) * 0.5 + 0.5


def steeper(normal, k):
    n = normal * 2 - 1
    n[..., :2] *= k
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def snow():
    c, n, r = ambient("Snow006")
    drift = noise(1, 6, 1)
    c = level(grey(c, 0.3), 0.83, 1.6) + (drift[..., None] - 0.5) * 0.07
    return tint(c, (0.97, 0.985, 1.0)), steeper(n, 1.6), 0.55 + 0.3 * r


def asphalt():
    c, n, r = haven("asphalt_02")
    wet = smooth(0.5, 0.75, noise(1, 5, 3))
    c = level(grey(c, 0.4), 0.27, 1.5)
    c = mix(c, tint(c, (0.55, 0.58, 0.64)), wet)
    return c, mix(n, from_height(np.zeros((SIZE, SIZE)), 1), wet * 0.6), mix(r, np.full_like(r, 0.16), wet)


def dirty_snow():
    white, n1, _ = ambient("Snow006")
    slush, n2, _ = haven("asphalt_snow")
    mask = smooth(0.25, 0.95, noise(1, 24, 5) * 0.75 + luma(slush) * 0.45)
    c = mix(tint(level(grey(white, 0.2), 0.64, 1.8), (1, 0.98, 0.955)), tint(level(grey(slush, 0.3), 0.46, 1.0), (1, 0.95, 0.89)), mask * 0.85)
    return c, steeper(mix(n1, n2, mask), 1.7), 0.75 - 0.35 * mask


def ice():
    c, n, r = ambient("Ice004")
    c = level(grey(c, 0.45), 0.6, 0.8)
    return tint(c, (0.88, 0.98, 1.08)), steeper(n, 0.7), 0.08 + 0.35 * r


def corrugated():
    c, n, r = haven("container_side")
    rust, _, _ = haven("rusty_metal_05")
    ribs = np.clip(np.abs(n[..., 0] * 2 - 1), 0, 1)
    c = level(grey(c), 0.72, 2.2) * (1 - 0.35 * ribs)[..., None]
    streak = np.repeat(noise(3, 60, 8).mean(0, keepdims=True), SIZE, 0)
    streak = (streak - streak.min()) / np.ptp(streak)
    where = smooth(0.62, 0.92, noise(2, 40, 9) * 0.62 + streak * 0.38)
    c = mix(c, tint(rust, (1.0, 0.9, 0.85)), where * 0.85)
    c *= (0.9 + 0.2 * noise(1, 12, 10))[..., None]
    return c, n, 0.45 + 0.4 * where


def rust():
    c, n, r = haven("rusty_metal_05")
    plate, n2, _ = haven("metal_plate_02")
    c = mix(grey(c, 0.72), level(grey(plate, 0.7), 0.32, 1.3), smooth(0.45, 0.7, noise(1, 14, 11)))
    return level(grey(c, 0.85), 0.45, 1.1), steeper(mix(n, n2, np.full((SIZE, SIZE), 0.4)), 1.4), np.clip(r + 0.1, 0, 1)


def paint():
    c, n, r = ambient("PaintedMetal012")
    chips = smooth(0.62, 0.45, luma(c))
    c = mix(tint(level(grey(c, 0.2), 0.8, 0.8), (1, 0.99, 0.96)), grey(c, 0.8) * 0.9, chips)
    c *= (0.88 + 0.2 * noise(1, 20, 12))[..., None]
    return c, n, 0.35 + 0.45 * chips + 0.15 * r


def concrete():
    c, n, r = haven("concrete_wall_003")
    c = level(grey(c, 0.35), 0.6, 0.85)
    c *= (0.85 + 0.3 * noise(1, 30, 13))[..., None]
    return c, steeper(n, 1.5), r


def brick():
    c, n, r = haven("brick_wall_10")
    soot = noise(1, 7, 14)
    c = tint(level(grey(c, 0.9), 0.42, 1.15), (1.16, 0.95, 0.87))
    return c * (0.72 + 0.5 * soot)[..., None], steeper(n, 1.3), r


def planks():
    c, n, r = haven("weathered_brown_planks")
    return tint(level(grey(c, 0.45), 0.52, 1.3), (1.03, 1.0, 0.95)), steeper(n, 1.5), r


def burlap():
    c, n, r = haven("hessian_230")
    c = level(grey(c, 0.7), 0.56, 0.8)
    return c * (0.82 + 0.34 * noise(1, 10, 15))[..., None], n, np.clip(r + 0.1, 0, 1)


def canvas():
    c, n, r = haven("rough_linen")
    folds = noise(1, 9, 16)
    c = level(grey(c), 0.72, 1.3) * (0.78 + 0.4 * folds)[..., None]
    bumps = from_height(folds * 26, 1.0)
    return tint(c, (1, 0.985, 0.95)), mix(n, bumps, np.full((SIZE, SIZE), 0.55)), np.full((SIZE, SIZE), 0.82)


def needles():
    """Short strokes in every direction, dark below and light on top."""
    image = Image.new("L", (SIZE, SIZE), 40)
    pen = ImageDraw.Draw(image)
    count = 5200
    for i in range(count):
        x, y, a = RNG.uniform(0, SIZE), RNG.uniform(0, SIZE), RNG.normal(np.pi / 2, 0.9)
        l, shade = RNG.uniform(14, 34), int(50 + 170 * (i / count) * RNG.uniform(0.6, 1))
        for ox in (-SIZE, 0, SIZE):
            for oy in (-SIZE, 0, SIZE):
                pen.line([x + ox, y + oy, x + ox + np.cos(a) * l, y + oy + np.sin(a) * l], fill=shade, width=3)
    h = np.asarray(image, dtype=np.float32) / 255.0
    c = (0.22 + 0.75 * h)[..., None] * np.array([0.95, 1.0, 0.93], dtype=np.float32)
    frost = smooth(0.7, 0.95, h * 0.7 + noise(3, 30, 17) * 0.4)
    return mix(c, np.full_like(c, 0.92), frost * 0.55), from_height(h * 5, 1.0), 0.85 - 0.2 * h


def plain():
    fine, coarse = noise(40, 200, 18), noise(2, 20, 19)
    c = np.repeat((0.92 + 0.03 * (fine - 0.5) + 0.05 * (coarse - 0.5))[..., None], 3, -1)
    return c, from_height(fine * 0.08, 1.0), np.full((SIZE, SIZE), 0.78)


def rock():
    c, n, r = haven("dark_rock")
    c = level(grey(c, 0.4), 0.42, 2.6) * (0.8 + 0.4 * noise(1, 16, 20))[..., None]
    return tint(c, (1, 1, 1.03)), steeper(n, 1.4), r


LAYERS = [snow, asphalt, dirty_snow, ice, corrugated, rust, paint, concrete, brick, planks, burlap, canvas, needles, plain, rock]


def save(pixels, name, quality):
    data = (np.clip(pixels, 0, 1) * 255 + 0.5).astype(np.uint8)
    with tempfile.TemporaryDirectory() as folder:
        png, webp = Path(folder) / "a.png", OUT / f"{name}.new"
        Image.fromarray(data).save(png)
        subprocess.run(["cwebp", "-quiet", "-m", "6", "-sharp_yuv", "-q", str(quality), str(png), "-o", str(webp)], check=True)
        webp.rename(OUT / f"{name}.webp")


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    for i, layer in enumerate(LAYERS):
        color, normal, rough = layer()
        rough = np.broadcast_to(rough, (SIZE, SIZE)).astype(np.float32)
        save(color, f"{i}-{layer.__name__}", 84)
        save(np.stack([normal[..., 0], normal[..., 1], rough], -1), f"{i}-{layer.__name__}-n", 80)
    print(sum(f.stat().st_size for f in OUT.glob("*.webp")), "bytes")


main()
