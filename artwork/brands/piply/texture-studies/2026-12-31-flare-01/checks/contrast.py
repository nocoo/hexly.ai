import argparse
import json
import math
from pathlib import Path

from PIL import Image

PAGE = {'light': '#f0f0e9', 'dark': '#1e2824'}
SURFACE = {'light': '#f8f8f2', 'dark': '#27332c'}
INK = {'light': '#30372e', 'dark': '#e6e9dc'}
MUTED = {'light': '#68705f', 'dark': '#a0aa9a'}


def rgb(hex_value):
    return tuple(int(hex_value[index:index + 2], 16) for index in (1, 3, 5))


def linear(value):
    normalized = value / 255
    return normalized / 12.92 if normalized <= 0.04045 else ((normalized + 0.055) / 1.055) ** 2.4


def luminance(color):
    return sum(weight * linear(channel) for weight, channel in zip((0.2126, 0.7152, 0.0722), color))


def contrast(first, second):
    a, b = sorted((luminance(first), luminance(second)))
    return (b + 0.05) / (a + 0.05)


def blend(texture, background, opacity):
    return tuple(round(a * opacity + b * (1 - opacity)) for a, b in zip(texture, background))


def report(pixels, text):
    values = sorted(contrast(pixel, text) for pixel in pixels)
    return {'minimum': round(values[0], 4), 'p01': round(values[math.ceil(len(values) * 0.01) - 1], 4), 'median': round(values[len(values) // 2], 4), 'samples': len(values)}


def inspect(path, theme):
    with Image.open(path) as original:
        if original.size != (1024, 1024):
            raise ValueError('Expected native 1024 x 1024')
        native = original.convert('RGB')
        checks = {}
        for label, image in [('native', native), ('320px', native.resize((320, 320), Image.Resampling.LANCZOS))]:
            width, height = image.size
            full = list(image.getdata())
            left = [pixel for y in range(height) for pixel in [image.getpixel((x, y)) for x in range(math.ceil(width * 0.62))]]
            checks[label] = {'dimensions': [width, height], 'left62Pixels': math.ceil(width * 0.62), 'left62Ink': report(left, rgb(INK[theme])), 'left62Muted': report(left, rgb(MUTED[theme])), 'fullInk': report(full, rgb(INK[theme])), 'fullMuted': report(full, rgb(MUTED[theme]))}
            if label == '320px':
                checks[label]['left62InkOnPageAt045'] = report([blend(pixel, rgb(PAGE[theme]), 0.45) for pixel in left], rgb(INK[theme]))
                checks[label]['left62MutedOnPageAt045'] = report([blend(pixel, rgb(PAGE[theme]), 0.45) for pixel in left], rgb(MUTED[theme]))
                checks[label]['left62InkOnSurfaceAt045'] = report([blend(pixel, rgb(SURFACE[theme]), 0.45) for pixel in left], rgb(INK[theme]))
        return {'scope': 'read-only Pillow check; 320px is resized in memory only (Lanczos); no derivative file; raw unchanged', 'tokens': {'page': PAGE[theme], 'surface': SURFACE[theme], 'ink': INK[theme], 'muted': MUTED[theme]}, 'bodyTextTarget': 4.5, 'opacityEvidenceOnly': 0.45, 'checks': checks}


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('theme', choices=('light', 'dark'))
    parser.add_argument('image', type=Path)
    args = parser.parse_args()
    print(json.dumps(inspect(args.image, args.theme), indent=2))
