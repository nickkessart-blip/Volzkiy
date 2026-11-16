"""Build the RUBEZH location dataset from OSM XML and Mapzen Skadi HGT.

Python 3.10+, numpy, Pillow and matplotlib. No game runtime dependencies.
The source snapshots are kept in research/snapshots for reproducibility.
"""
from pathlib import Path
import argparse
import gzip
import hashlib
import json
import math
import xml.etree.ElementTree as ET
import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
BBOX = [49.078, 53.3685, 49.1215, 53.3905]
ORIGIN = [49.098, 53.38]
RADIUS = 6378137.0
SCALE_X = math.pi * RADIUS / 180 * math.cos(math.radians(ORIGIN[1]))
SCALE_Z = math.pi * RADIUS / 180


def project(lon, lat):
    return [round((lon - ORIGIN[0]) * SCALE_X, 3),
            round((ORIGIN[1] - lat) * SCALE_Z, 3)]


def clip_polygon(points):
    output = list(points)
    for axis, limit, greater in [(0, BBOX[0], True), (0, BBOX[2], False),
                                  (1, BBOX[1], True), (1, BBOX[3], False)]:
        previous = output
        output = []
        if not previous:
            break
        def inside(p):
            return p[axis] >= limit if greater else p[axis] <= limit
        for p, q in zip(previous, previous[1:] + previous[:1]):
            ip, iq = inside(p), inside(q)
            if ip:
                output.append(p)
            if ip != iq:
                a = (limit - p[axis]) / (q[axis] - p[axis])
                output.append([p[0] + a * (q[0] - p[0]),
                               p[1] + a * (q[1] - p[1])])
    return output


def clip_line(points):
    lines = []
    line = []
    for p, q in zip(points, points[1:]):
        dx, dy = q[0] - p[0], q[1] - p[1]
        a, b = 0.0, 1.0
        visible = True
        for direction, distance in [(-dx, p[0] - BBOX[0]), (dx, BBOX[2] - p[0]),
                                     (-dy, p[1] - BBOX[1]), (dy, BBOX[3] - p[1])]:
            if abs(direction) < 1e-15:
                if distance < 0:
                    visible = False
                    break
            elif direction < 0:
                a = max(a, distance / direction)
            else:
                b = min(b, distance / direction)
        if not visible or a > b:
            if len(line) > 1:
                lines.append(line)
            line = []
            continue
        start = [p[0] + a * dx, p[1] + a * dy]
        end = [p[0] + b * dx, p[1] + b * dy]
        if line and np.linalg.norm(np.array(line[-1]) - np.array(start)) > 1e-8:
            lines.append(line)
            line = []
        if not line:
            line.append(start)
        line.append(end)
    if len(line) > 1:
        lines.append(line)
    return lines


def build(osm_path, hgt_path):
    source = ET.parse(osm_path).getroot()
    nodes = {n.attrib['id']: [float(n.attrib['lon']), float(n.attrib['lat'])]
             for n in source.findall('node')}
    ways = {w.attrib['id']: w for w in source.findall('way')}
    tags = lambda e: {t.attrib['k']: t.attrib['v'] for t in e.findall('tag')}
    coords = lambda w: [nodes[n.attrib['ref']] for n in w.findall('nd')]
    in_bounds = lambda p: BBOX[0] <= p[0] <= BBOX[2] and BBOX[1] <= p[1] <= BBOX[3]
    local = lambda ps: [project(*p) for p in ps]
    buildings, roads, forests, waters, areas, pois = [], [], [], [], [], []
    overrides = {
        '419716617': ('Главный корпус', 'main', 26, 'S01,S02,S03', 'photo_approximation'),
        '419716613': ('Корпус №2 / ресторанный объём', 'dining', 11, 'S02,S03', 'identity_inferred'),
        '419716618': ('Крытый бассейн', 'pool', 8, 'S02,S04', 'identity_inferred'),
        '419716612': ('Водолечебница', 'balneo', 7, 'S02', 'identity_inferred'),
        '355450338': ('Павильон переговоров', 'pavilion', 9, 'S01,S02,S03', 'photo_approximation')
    }
    for wid, way in ways.items():
        t = tags(way)
        ps = coords(way)
        if not ps:
            continue
        center = np.mean(ps[:-1] if ps[0] == ps[-1] else ps, axis=0).tolist()
        if 'building' in t and ps[0] == ps[-1] and in_bounds(center):
            ps = ps[:-1]
            spec = overrides.get(wid)
            height_tag = t.get('height')
            try:
                height = float(height_tag.replace('m', '').strip()) if height_tag else float(t['building:levels']) * 3.1
                status = 'osm_height_tag' if height_tag else 'osm_levels_times_3_1'
            except (KeyError, ValueError):
                height, status = 6.5, 'assumed'
                if t.get('building') in ['garages', 'garage', 'shed']:
                    height = 3.0
            if spec:
                height, status = spec[2], spec[4]
            else:
                xs, zs = zip(*local(ps))
                length = max(max(xs) - min(xs), max(zs) - min(zs))
                if length > 42 and center[0] < 49.095:
                    height = 14.2
            entry = {'id': 'osm-way-' + wid, 'osm_id': wid, 'polygon': local(ps),
                     'lonlat': ps, 'center': project(*center), 'height': height,
                     'height_status': status, 'footprint_status': 'osm_mapped',
                     'kind': spec[1] if spec else 'building',
                     'name': spec[0] if spec else t.get('name', ''),
                     'references': spec[3] if spec else 'S05',
                     'tags': {k: v for k, v in t.items() if k in ['building', 'building:levels', 'height', 'addr:housenumber', 'addr:street', 'roof:shape']}}
            buildings.append(entry)
        if 'highway' in t and t.get('highway') not in ['bus_stop', 'crossing', 'traffic_signals']:
            for line in clip_line(ps):
                roads.append({'id': 'osm-way-' + wid, 'points': local(line),
                              'kind': t['highway'], 'name': t.get('name', ''),
                              'surface': t.get('surface', 'unknown'),
                              'width': float(t.get('width', '0')) if t.get('width', '').replace('.', '', 1).isdigit() else 0,
                              'width_status': 'osm_tag' if 'width' in t else 'assumed_by_road_type'})
        if ps[0] == ps[-1]:
            clipped = clip_polygon(ps[:-1])
            if len(clipped) >= 3:
                area = {'id': 'osm-way-' + wid, 'polygon': local(clipped), 'tags': t}
                if t.get('natural') == 'wood' or t.get('landuse') == 'forest':
                    forests.append(area)
                if t.get('natural') == 'water':
                    waters.append(area)
                if t.get('place') == 'village' and t.get('name') == 'Волжский Утёс':
                    areas.append(area)
        if t.get('amenity') == 'place_of_worship' and in_bounds(center):
            pois.append({'id': 'osm-way-' + wid, 'name': t.get('name', 'Храм'),
                         'position': project(*center), 'lonlat': center, 'evidence': 'osm_mapped',
                         'description': 'Контур территории из OSM. Архитектурная модель церкви ещё не восстановлена.'})
    for node in source.findall('node'):
        t = tags(node)
        p = nodes[node.attrib['id']]
        if in_bounds(p) and t.get('name') and (t.get('amenity') in ['townhall', 'doctors', 'ferry_terminal'] or t.get('natural') == 'peak' or t.get('shop') == 'supermarket' or t.get('place') == 'village'):
            pois.append({'id': 'osm-node-' + node.attrib['id'], 'name': t['name'],
                         'position': project(*p), 'lonlat': p, 'evidence': 'osm_mapped',
                         'description': 'Точка OpenStreetMap, а не геодезическая съёмка.',
                         'ele': t.get('ele')})
    for building in buildings:
        if building['kind'] != 'building':
            lonlat = np.mean(building['lonlat'], axis=0).tolist()
            pois.append({'id': building['id'], 'name': building['name'],
                         'position': building['center'], 'lonlat': lonlat,
                         'evidence': building['height_status'],
                         'description': 'Контур OSM. Силуэт по фото/схеме; высота и деталировка приблизительны.'})
    # Assemble the peninsula shoreline from actual outer members of reservoir relation 2809071.
    # The rectangular closing edges are outside the shore and are explicitly just the survey cut.
    shoreline = coords(ways['1510377647'])
    for wid in ['1510377660', '1510377618', '419721056']:
        next_points = coords(ways[wid])
        if np.linalg.norm(np.array(next_points[-1]) - np.array(shoreline[-1])) < 1e-7:
            next_points.reverse()
        shoreline.extend(next_points[1:])
    water_ring = shoreline + [[49.15, 53.42], [49.04, 53.42], [49.04, 53.35], shoreline[0]]
    reservoir = clip_polygon(water_ring)
    # Small western bank is taken from the neighbouring, mapped reservoir shoreline.
    bank = coords(ways['1525246628']) + coords(ways['1510377616'])[1:]
    bank_ring = bank + [[49.04, 53.44], [49.04, 53.38], bank[0]]
    western_bank = clip_polygon(bank_ring)
    b = gzip.open(hgt_path, 'rb').read()
    n = math.isqrt(len(b) // 2)
    if n * n * 2 != len(b):
        raise ValueError('Invalid square HGT tile')
    hgt = np.frombuffer(b, dtype='>i2').reshape(n, n)
    c0 = math.floor((BBOX[0] - 49) * (n - 1)); c1 = math.ceil((BBOX[2] - 49) * (n - 1))
    r0 = math.floor((54 - BBOX[3]) * (n - 1)); r1 = math.ceil((54 - BBOX[1]) * (n - 1))
    crop = hgt[r0:r1 + 1, c0:c1 + 1].astype(np.int16)
    if np.any(crop == -32768):
        raise ValueError('DEM contains unfilled no-data samples')
    west = 49 + c0 / (n - 1); north = 54 - r0 / (n - 1)
    east = 49 + c1 / (n - 1); south = 54 - r1 / (n - 1)
    nw, se = project(west, north), project(east, south)
    terrain = {'width': crop.shape[1], 'height': crop.shape[0], 'origin': nw,
               'stepX': (se[0] - nw[0]) / (crop.shape[1] - 1),
               'stepZ': (se[1] - nw[1]) / (crop.shape[0] - 1),
               'samples': crop.ravel().astype(int).tolist(), 'verticalOffset': 53,
               'sampleSpacingArcseconds': 3600 / (n - 1),
               'source': 'Mapzen / Tilezen Skadi N53E049, source attribution in docs/ATTRIBUTION.md',
               'min': int(crop.min()), 'max': int(crop.max())}
    dataset = {'version': '0.1.0-geographic-foundation', 'surveyDate': '2026-10-27',
               'origin': ORIGIN, 'bbox': BBOX, 'units': 'metres',
               'projection': 'local_equirectangular_WGS84',
               'axis': {'x': 'east', 'y': 'up, elevation minus 53m', 'z': 'south'},
               'extent': [project(BBOX[0], BBOX[3]), project(BBOX[2], BBOX[1])],
               'buildings': buildings, 'roads': roads, 'forests': forests,
               'ponds': waters, 'settlement': areas, 'pois': pois,
               'reservoir': {'id': 'osm-relation-2809071', 'polygon': local(reservoir),
                             'westernBank': local(western_bank), 'shoreline': local(shoreline),
                             'elevation': 53, 'level_status': 'osm_reference_not_live_water_level'},
               'terrain': terrain,
               'limits': ['DEM is a regional surface, not a building or shoreline survey.',
                          'Building heights, roofs and facade detail are estimates unless tagged.',
                          'Trees are scattered inside mapped forest polygons; individual trees are not mapped.',
                          'The scene is a location survey build, not a finished LDOE clone.']}
    (ROOT / 'data/location.json').write_text(json.dumps(dataset, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
    (ROOT / 'game/js/world/location-data.js').write_text('window.RUBEZH_MAP=' + json.dumps(dataset, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
    crop.astype('<i2').tofile(ROOT / 'data/terrain_i16_le.bin')
    normalized = np.round((crop.astype(float) - crop.min()) / (crop.max() - crop.min()) * 65535).astype(np.uint16)
    Image.fromarray(normalized).save(ROOT / 'data/heightmap_16bit.png')
    features = []
    def add_feature(id_, geometry, properties):
        features.append({'type': 'Feature', 'id': id_, 'geometry': geometry, 'properties': properties})
    for entry in buildings:
        p = entry['lonlat']
        add_feature(entry['id'], {'type': 'Polygon', 'coordinates': [p + [p[0]]]},
                    {k: v for k, v in entry.items() if k not in ['polygon', 'lonlat', 'center']})
    for entry in roads:
        ll = [[ORIGIN[0] + p[0] / SCALE_X, ORIGIN[1] - p[1] / SCALE_Z] for p in entry['points']]
        add_feature(entry['id'], {'type': 'LineString', 'coordinates': ll},
                    {k: v for k, v in entry.items() if k != 'points'})
    for entry in pois:
        add_feature(entry['id'], {'type': 'Point', 'coordinates': entry['lonlat']},
                    {k: v for k, v in entry.items() if k not in ['position', 'lonlat']})
    (ROOT / 'data/volzhsky_utes.geojson').write_text(json.dumps({'type': 'FeatureCollection', 'features': features}, ensure_ascii=False), encoding='utf-8')
    print(json.dumps({'buildings': len(buildings), 'roads': len(roads), 'forestPolygons': len(forests),
                      'pois': len(pois), 'demShape': list(crop.shape), 'elevationRange': [terrain['min'], terrain['max']],
                      'sizeMetres': [round(se[0] - nw[0]), round(se[1] - nw[1])]}, ensure_ascii=False))
    return dataset


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--osm', type=Path, default=ROOT / 'research/snapshots/osm.xml.gz')
    parser.add_argument('--dem', type=Path, default=ROOT / 'research/snapshots/N53E049.hgt.gz')
    args = parser.parse_args()
    if args.osm.suffix == '.gz':
        import io
        osm = io.BytesIO(gzip.open(args.osm, 'rb').read())
    else:
        osm = args.osm
    build(osm, args.dem)
