#!/usr/bin/env python3
"""
Hornea el color de fondo dentro de los fotogramas del hero.

Antes la página fundía la máquina con el fondo usando `mix-blend-lighten` en el navegador
(costoso en celulares: el navegador recalcula la mezcla en cada cuadro). Esta mezcla se hace
una sola vez acá: el resultado es idéntico (lighten = máximo por canal contra un fondo liso),
y en la página los fotogramas se dibujan sin ningún efecto.

Uso (desde la raíz del repo):
    pip install pillow numpy
    python3 scripts/bake-frames.py

Lee los originales de `frames-src/` (no se publican) y escribe en `public/images/`.
El color de fondo tiene que coincidir con `--color-ink` de app/globals.css.
"""
from pathlib import Path

import numpy as np
from PIL import Image

BG = (10, 10, 11)  # --color-ink (#0a0a0b)
QUALITY = 80
ROOT = Path(__file__).resolve().parent.parent
SETS = ["clipper-frames", "clipper-frames-m"]

for name in SETS:
    src_dir = ROOT / "frames-src" / name
    out_dir = ROOT / "public" / "images" / name
    out_dir.mkdir(parents=True, exist_ok=True)
    total_in = total_out = 0
    files = sorted(src_dir.glob("*.webp"))
    for f in files:
        rgb = np.asarray(Image.open(f).convert("RGB"), dtype=np.uint8)
        baked = np.maximum(rgb, np.array(BG, dtype=np.uint8))  # lighten contra el fondo
        dst = out_dir / f.name
        Image.fromarray(baked).save(dst, "WEBP", quality=QUALITY, method=6)
        total_in += f.stat().st_size
        total_out += dst.stat().st_size
    print(f"{name}: {len(files)} fotogramas, {total_in/1e6:.2f} MB -> {total_out/1e6:.2f} MB")
