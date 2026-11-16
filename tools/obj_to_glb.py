"""Convert this project's vertex-coloured triangle OBJ to a portable glTF 2 GLB.
Preserves metre units, Y-up axis and face normals. Python 3 and numpy.
"""
from pathlib import Path
import json
import struct
import numpy as np

ROOT = Path(__file__).resolve().parents[1]
src = ROOT / 'game/assets/models/RUBEZH_TERRAIN_BUILDINGS.obj'
positions, colors, groups = [], [], []
current = None
for line in src.read_text().splitlines():
    if line.startswith('o '):
        current = {'name': line[2:], 'indices': []}
        groups.append(current)
    elif line.startswith('v '):
        values = [float(s) for s in line.split()[1:]]
        positions.append(values[:3])
        colors.append(values[3:6] if len(values) >= 6 else [1, 1, 1])
    elif line.startswith('f '):
        current['indices'].extend(int(s.split('/')[0]) - 1 for s in line.split()[1:])
positions = np.array(positions, dtype=np.float32)
colors = np.array(colors, dtype=np.float32)
doc = {'asset': {'version': '2.0', 'generator': 'RUBEZH location 0.2.0',
                 'copyright': 'OpenStreetMap contributors; ODbL 1.0; see ATTRIBUTION.md'},
       'scene': 0, 'scenes': [{'nodes': list(range(len(groups)))}], 'nodes': [], 'meshes': [],
       'materials': [{'name': 'Vertex_colours_flat', 'doubleSided': True,
                      'pbrMetallicRoughness': {'baseColorFactor': [1, 1, 1, 1], 'metallicFactor': 0, 'roughnessFactor': 1}}],
       'buffers': [{'byteLength': 0}], 'bufferViews': [], 'accessors': [],
       'extras': {'originLonLat': [49.098, 53.38], 'units': 'metres', 'elevationOffset': 53,
                  'warning': 'OSM footprints; registry floor counts for village housing; reconstructed details and interiors; DEM regional surface with 22m shoreline blend. Not a measured architectural model.'}}
binary = bytearray()
def add_accessor(array, type_):
    global binary
    while len(binary) % 4:
        binary.append(0)
    start = len(binary)
    binary.extend(array.astype('<f4').tobytes())
    view = len(doc['bufferViews'])
    doc['bufferViews'].append({'buffer': 0, 'byteOffset': start, 'byteLength': len(binary) - start, 'target': 34962})
    accessor = len(doc['accessors'])
    doc['accessors'].append({'bufferView': view, 'componentType': 5126, 'count': len(array), 'type': type_,
                             'min': array.min(axis=0).astype(float).tolist(), 'max': array.max(axis=0).astype(float).tolist()})
    return accessor
for index, group in enumerate(groups):
    ids = np.array(group['indices'])
    p = positions[ids]
    triangles = p.reshape(-1, 3, 3)
    normal = np.cross(triangles[:, 1] - triangles[:, 0], triangles[:, 2] - triangles[:, 0])
    length = np.linalg.norm(normal, axis=1, keepdims=True)
    normal = normal / np.maximum(length, 1e-12)
    normal = np.repeat(normal, 3, axis=0).astype(np.float32)
    doc['meshes'].append({'name': group['name'], 'primitives': [{'attributes': {
        'POSITION': add_accessor(p, 'VEC3'), 'NORMAL': add_accessor(normal, 'VEC3'),
        'COLOR_0': add_accessor(colors[ids], 'VEC3')}, 'material': 0, 'mode': 4}]})
    doc['nodes'].append({'name': group['name'], 'mesh': index})
while len(binary) % 4:
    binary.append(0)
doc['buffers'][0]['byteLength'] = len(binary)
text = json.dumps(doc, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
while len(text) % 4:
    text += b' '
length = 12 + 8 + len(text) + 8 + len(binary)
target = src.with_suffix('.glb')
with target.open('wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, length))
    f.write(struct.pack('<I4s', len(text), b'JSON')); f.write(text)
    f.write(struct.pack('<I4s', len(binary), b'BIN\0')); f.write(binary)
print(f'Created {target.name}: {length:,} bytes; {len(groups)} meshes.')
