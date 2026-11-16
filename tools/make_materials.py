"""Small original procedural materials, informed by the linked location references.
No photographed texture is copied. Python 3, numpy and Pillow.
"""
from pathlib import Path
import base64
import json
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
rng = np.random.default_rng(20261027)
out = ROOT / 'game/assets/textures'
out.mkdir(exist_ok=True, parents=True)
files = {}
for name, rgb, amplitude in [
    ('concrete', (220, 218, 207), 9), ('asphalt', (206, 207, 200), 13),
    ('grass', (223, 226, 207), 12), ('sand', (220, 211, 184), 9),
    ('rust', (141, 91, 63), 19)
]:
    n = 128
    yy, xx = np.mgrid[:n, :n]
    noise = rng.normal(0, amplitude, (n, n))
    noise += np.sin(xx * 2 * np.pi / n) * 3 + np.cos(yy * 4 * np.pi / n) * 2
    data = np.clip(np.array(rgb)[None, None, :] + noise[:, :, None], 0, 255).astype(np.uint8)
    image = Image.fromarray(data)
    if name == 'concrete':
        draw = ImageDraw.Draw(image)
        draw.line([(0, 0), (127, 0)], fill=(174, 174, 165), width=1)
        draw.line([(0, 0), (0, 127)], fill=(174, 174, 165), width=1)
    path = out / (name + '_128.png')
    image.save(path, optimize=True)
    files[name] = 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode()
image = Image.new('RGB', (512, 256), '#d7d7c7')
draw = ImageDraw.Draw(image)
for row in range(7):
    for col in range(16):
        x0, y0 = col * 32 + 2, row * 32 + 2
        draw.rectangle((x0, y0, x0 + 27, y0 + 27), fill=['#517c8b', '#3c6272', '#6f98a0'][(col + row * 3) % 3])
        draw.line((x0 + 1, y0 + 19, x0 + 27, y0 + 19), fill='#afc6bf', width=1)
draw.rectangle((0, 226, 512, 256), fill='#c9c5af')
image.save(out / 'curtain_wall_study_512.png', optimize=True)
(ROOT / 'game/js/world/material-data.js').write_text('window.RUBEZH_TEXTURES=' + json.dumps(files) + ';\n', encoding='utf-8')
print('Created five 128px materials and one 512px facade study; all original procedural work.')
