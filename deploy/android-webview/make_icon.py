# -*- coding: utf-8 -*-
"""Generate EnterpriseMind AI launcher icons for the WebView APK."""
import os
import sys

from PIL import Image, ImageDraw

DENSITIES = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}


def make_icon(size: int) -> Image.Image:
    s = size * 4
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    mask = Image.new("L", (s, s), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=255)
    bg = Image.new("RGBA", (s, s), (23, 23, 28, 255))
    img.paste(bg, (0, 0), mask)

    d = ImageDraw.Draw(img)
    m = int(s * 0.22)
    d.rounded_rectangle(
        [m, m, s - m, s - m],
        radius=int(s * 0.12),
        outline=(255, 255, 255, 235),
        width=int(s * 0.045),
    )
    r = int(s * 0.075)
    cx, cy = int(s * 0.70), int(s * 0.30)
    d.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(255, 119, 89, 255))
    d.rounded_rectangle(
        [int(s * 0.32), int(s * 0.56), int(s * 0.68), int(s * 0.64)],
        radius=r // 2,
        fill=(0, 60, 51, 255),
    )
    return img.resize((size, size), Image.LANCZOS)


def main() -> None:
    out_dir = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "res")
    for name, size in DENSITIES.items():
        folder = os.path.join(out_dir, f"mipmap-{name}")
        os.makedirs(folder, exist_ok=True)
        make_icon(size).save(os.path.join(folder, "ic_launcher.png"))
    print("icons generated in", out_dir)


if __name__ == "__main__":
    main()