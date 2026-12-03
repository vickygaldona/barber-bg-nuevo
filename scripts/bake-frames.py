#!/usr/bin/env python3
"""
Genera los fotogramas del hero (la máquina) a partir del video original.

Fuente: frames-src/clipper.mp4 (720 x 1280, 24 fps, 240 cuadros). No se publica.
Salida:  public/images/clipper-frames    -> compu    (1 de cada 2 cuadros)
         public/images/clipper-frames-m  -> celular  (1 de cada 3 cuadros, misma resolución)

Qué se hace con cada cuadro (una sola vez acá, así el navegador solo dibuja la imagen):
  1. Recorte del negro que sobra alrededor de la máquina (queda más grande en pantalla).
  2. Un poco más de color y contraste en el azul y el violeta de la carcasa.
  3. Enfoque suave (bordes, tag blanco y cuchillas más definidos).
  4. Resplandor azul/violeta "horneado" detrás de la máquina. Se funde con "lighten"
     (máximo por canal), así no tapa nada, y en los bordes vuelve exactamente al color
     de fondo de la página, para que no se note el borde del fotograma.

Uso (desde la raíz del repo; requiere ffmpeg):
    pip install pillow numpy
    python3 scripts/bake-frames.py

Si cambiás algo acá, revisá `CLIPPER_SEQUENCE` en lib/sequences.ts (cantidad de cuadros).
"""
import shutil
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
VIDEO = ROOT / "frames-src" / "clipper.mp4"

BG = np.array((10, 10, 11), dtype=np.float32)  # --color-ink (#0a0a0b) de app/globals.css
# Recorte (x0, y0, x1, y1) sobre el video de 720 x 1280. La máquina ocupa x 41-634, y 61-1163
# en todo el recorrido; se deja aire para el resplandor y se centra sobre la máquina.
CROP = (18, 32, 658, 1192)  # 640 x 1160
SETS = [
    # (carpeta, tomar 1 de cada N cuadros, calidad WebP). En celu: menos cuadros y algo más de
    # compresión para cuidar los datos; a ese tamaño de pantalla la diferencia no se nota.
    ("clipper-frames", 2, 84),
    ("clipper-frames-m", 3, 76),
]


def make_glow(w: int, h: int) -> np.ndarray:
    """Fondo con resplandor: cobalto arriba, violeta abajo; vuelve al color de fondo en los bordes."""
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    nx = (x - w / 2) / (w * 0.42)
    ny = (y - h * 0.5) / (h * 0.40)
    r = np.sqrt(nx**2 + ny**2)
    falloff = np.clip(1 - r, 0, 1) ** 2.2  # 0 en los bordes
    t = (y / h)[..., None]
    cobalt = np.array((30, 52, 150), dtype=np.float32)
    violet = np.array((70, 30, 120), dtype=np.float32)
    tint = cobalt * (1 - t) + violet * t
    strength = 0.85
    glow = BG + (tint - BG) * (falloff[..., None] * strength)
    return glow


def process(img: Image.Image, glow: np.ndarray) -> Image.Image:
    img = img.convert("RGB").crop(CROP)
    img = ImageEnhance.Color(img).enhance(1.12)
    img = ImageEnhance.Contrast(img).enhance(1.06)
    img = img.filter(ImageFilter.UnsharpMask(radius=1.4, percent=70, threshold=2))
    rgb = np.asarray(img, dtype=np.float32)
    out = np.maximum(rgb, glow)  # lighten contra el resplandor
    return Image.fromarray(np.clip(out + 0.5, 0, 255).astype(np.uint8))


def main() -> None:
    if not shutil.which("ffmpeg"):
        raise SystemExit("Falta ffmpeg (por ejemplo: sudo apt install ffmpeg)")
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(
            ["ffmpeg", "-v", "error", "-y", "-i", str(VIDEO), "-vsync", "0", f"{tmp}/f-%04d.png"],
            check=True,
        )
        raw = sorted(Path(tmp).glob("f-*.png"))
        w, h = CROP[2] - CROP[0], CROP[3] - CROP[1]
        glow = make_glow(w, h)
        for name, step, quality in SETS:
            out_dir = ROOT / "public" / "images" / name
            if out_dir.exists():
                shutil.rmtree(out_dir)
            out_dir.mkdir(parents=True)
            picked = raw[::step]
            total = 0
            for i, f in enumerate(picked, start=1):
                dst = out_dir / f"frame-{i:04d}.webp"
                process(Image.open(f), glow).save(dst, "WEBP", quality=quality, method=6)
                total += dst.stat().st_size
            print(f"{name}: {len(picked)} fotogramas de {w}x{h}, {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
