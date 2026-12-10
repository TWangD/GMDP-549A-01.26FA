"""Project 2: turn the colour artwork into black ink for the aluminum style.

Usage: python tools/project2_ink.py <colour portrait.png> <colour baitfish.png> <output folder>
Writes portrait-ink.png (grey ink on white, meant to be multiplied over the aluminum)
and baitfish-ink.png (black fish, original transparency kept).
Tune INK_GAMMA / INK_MAX to make the ink lighter or heavier.
"""
import sys
import numpy as np
from PIL import Image

INK_GAMMA = 0.85   # below 1 = heavier mid-tones
INK_MAX = 1.0      # 1 = deepest tones reach pure black
PAPER = 0.035      # ink amounts below this are cleaned to pure white

def ink(rgb):
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])
    low = rgb.min(axis=2)
    dark = 1 - (0.5 * lum + 0.5 * low)        # saturated colour counts as ink, not only darkness
    dark = np.clip((dark - PAPER) / (dark.max() - PAPER), 0, 1)
    return np.clip(dark ** INK_GAMMA * INK_MAX, 0, 1)

def main(portrait, fish, out):
    a = np.asarray(Image.open(portrait).convert('RGB'), dtype=np.float64) / 255
    g = ((1 - ink(a)) * 255).round().astype(np.uint8)
    Image.fromarray(g, 'L').save(f'{out}/portrait-ink.png', optimize=True)

    f = np.asarray(Image.open(fish).convert('RGBA'), dtype=np.float64) / 255
    shade = ink(f[..., :3]) * 0.45 + 0.55      # keep a little modelling inside each fish
    rgba = np.zeros_like(f)
    rgba[..., 3] = f[..., 3] * shade
    Image.fromarray((rgba * 255).round().astype(np.uint8), 'RGBA').save(f'{out}/baitfish-ink.png', optimize=True)

if __name__ == '__main__':
    main(*sys.argv[1:4])
