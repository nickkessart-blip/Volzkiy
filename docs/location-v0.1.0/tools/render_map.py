"""Render the survey map from actual location data. No web tiles or Google imagery."""
from pathlib import Path
import json
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.colors import LinearSegmentedColormap, LightSource
from matplotlib.path import Path as MplPath
from matplotlib.patches import Polygon, Patch

ROOT = Path(__file__).resolve().parents[1]
d = json.loads((ROOT / 'data/location.json').read_text())
t = d['terrain']
h = np.array(t['samples']).reshape(t['height'], t['width'])
x = t['origin'][0] + np.arange(t['width']) * t['stepX']
y = -t['origin'][1] - np.arange(t['height']) * t['stepZ']
xx, yy = np.meshgrid(x, y)
cmap = LinearSegmentedColormap.from_list('utes', ['#b8b58d', '#a4ad85', '#839676', '#718567', '#9a9c77'])
shade = LightSource(azdeg=310, altdeg=48).shade(h, cmap=cmap, vert_exag=1, dx=t['stepX'], dy=t['stepZ'], blend_mode='soft')
plt.rcParams['font.family'] = 'DejaVu Sans'
fig = plt.figure(figsize=(14.5, 12.5), facecolor='#f2efe4')
ax = fig.add_axes([.065, .115, .87, .76], facecolor='#84947b')
ax.imshow(shade, extent=[x.min(), x.max(), y.min(), y.max()], origin='upper')
water = d['reservoir']
ax.add_patch(Polygon([[p[0], -p[1]] for p in water['polygon']], facecolor='#8eb6bd', edgecolor='none', zorder=2))
if water['westernBank']:
    ax.add_patch(Polygon([[p[0], -p[1]] for p in water['westernBank']], facecolor='#a5ad89', edgecolor='none', zorder=3))
cont = ax.contour(xx, yy, h, levels=[60, 80, 100, 120, 140, 160, 180, 200], colors='#526b51', linewidths=.35, alpha=.48, zorder=1)
ax.clabel(cont, fontsize=6, fmt='%d м', inline=True)
for f in d['forests']:
    ax.add_patch(Polygon([[p[0], -p[1]] for p in f['polygon']], facecolor='#4e7151', edgecolor='none', alpha=.16, zorder=4))
for pond in d['ponds']:
    ax.add_patch(Polygon([[p[0], -p[1]] for p in pond['polygon']], facecolor='#8eb6bd', edgecolor='#739ca0', linewidth=.5, zorder=5))
for a in d['settlement']:
    ring = a['polygon'] + [a['polygon'][0]]
    ax.plot([p[0] for p in ring], [-p[1] for p in ring], '--', lw=.8, color='#f3ecd2', zorder=7)
for road in d['roads']:
    ps = np.array(road['points'])
    if road['kind'] in ['path', 'track']:
        ax.plot(ps[:, 0], -ps[:, 1], color='#ccc2a1', lw=.65, zorder=8)
    else:
        ax.plot(ps[:, 0], -ps[:, 1], color='#5c6b60', lw=2.1, zorder=8)
        ax.plot(ps[:, 0], -ps[:, 1], color='#e5ddbc', lw=1.0, zorder=9)
for b in d['buildings']:
    ax.add_patch(Polygon([[p[0], -p[1]] for p in b['polygon']], facecolor='#4c5a56' if b['kind'] == 'building' else '#bf7f45', edgecolor='#eee6ce', linewidth=.25, zorder=10))
labels = [
 ('osm-way-419716617', '01  Главный корпус', (25, -52)),
 ('osm-way-355450338', '02  Павильон переговоров', (-345, 68)),
 ('osm-node-1771110604', '03  Жилой посёлок', (-365, 100)),
 ('osm-node-3611171018', '04  Светёлка · 218 м в OSM', (65, -70)),
 ('osm-node-14178459345', '05  Пристань', (18, 40)),
 ('osm-way-1192519761', 'Церковь Иоанна Кронштадтского', (110, -52)),
 ('osm-node-11070152675', 'Администрация', (-315, -24)),
 ('osm-way-419716612', 'Водолечебница', (-230, -60)),
 ('osm-way-419716618', 'Крытый бассейн', (70, -70))
]
for id_, label, delta in labels:
    poi = next((p for p in d['pois'] if p['id'] == id_), None)
    if not poi:
        continue
    px, pz = poi['position']; py = -pz
    ax.scatter([px], [py], s=20, color='#f3d4a1', edgecolor='#4a5f4d', linewidth=.7, zorder=11)
    ax.annotate(label, xy=(px, py), xytext=(px + delta[0], py + delta[1]), fontsize=7.5, color='#263d32', fontweight='medium',
                bbox=dict(boxstyle='round,pad=.35', fc='#f2eedf', ec='none', alpha=.93),
                arrowprops=dict(arrowstyle='-', lw=.6, color='#4d6150'), zorder=12)
ax.text(530, 870, 'КУЙБЫШЕВСКОЕ\nВОДОХРАНИЛИЩЕ', fontsize=15, color='#355f6c', ha='center', linespacing=1.7, alpha=.8, zorder=13)
ax.text(-190, -300, 'ЛЕСНЫЕ СКЛОНЫ', fontsize=10, color='#455f43', rotation=8, alpha=.65)
ax.annotate('С', xy=(1380, 1030), xytext=(1380, 850), fontsize=12, color='#354e40', ha='center', arrowprops=dict(arrowstyle='-|>', color='#354e40', lw=1.5), zorder=14)
sx, sy = -1150, -1020
ax.plot([sx, sx + 500], [sy, sy], color='#344d3d', lw=2.5, zorder=14)
ax.plot([sx, sx, sx + 500, sx + 500], [sy + 12, sy - 12, sy - 12, sy + 12], color='#344d3d', lw=.6, zorder=14)
ax.text(sx + 250, sy + 30, '500 м', ha='center', fontsize=8, color='#344d3d', zorder=14)
ext = d['extent']; ax.set_xlim(ext[0][0], ext[1][0]); ax.set_ylim(-ext[1][1], -ext[0][1]); ax.set_aspect('equal')
ax.set_xlabel('Восток от начала координат, м', fontsize=8, color='#60705e'); ax.set_ylabel('Север от начала координат, м', fontsize=8, color='#60705e')
ax.tick_params(labelsize=7, colors='#6b7865'); ax.grid(alpha=.12, linewidth=.4); [sp.set_color('#aeb6a3') for sp in ax.spines.values()]
fig.text(.065, .95, 'РУБЕЖ', fontsize=13, color='#8c6943', weight='bold', family='DejaVu Sans')
fig.text(.065, .916, 'ВОЛЖСКИЙ УТЁС', fontsize=29, color='#2f4838', weight='bold')
fig.text(.065, .889, 'Географическая основа · посёлок, санаторий, берег и гора Светёлка', fontsize=10, color='#66765f')
fig.text(.935, .942, 'ПОЛЕВОЙ АТЛАС  01\n27 ОКТЯБРЯ 2026', fontsize=8, color='#6e7d63', ha='right', linespacing=1.8)
fig.text(.065, .065, '81 контур здания  /  99 участков дорог и троп  /  DEM 159 × 81 отсчёт  /  единицы: метры', fontsize=9, color='#3f5945')
fig.text(.065, .043, 'OSM — картографическая основа, не геодезическая съёмка. Высоты зданий и детали фасадов в 3D оценочные.', fontsize=8, color='#78836e')
fig.text(.065, .023, '© OpenStreetMap contributors · ODbL 1.0 · Mapzen / Tilezen Terrain Tiles; USGS SRTM и другие источники (см. ATTRIBUTION.md).', fontsize=6.7, color='#7d8774')
fig.savefig(ROOT / 'docs/MAP_OVERVIEW.png', dpi=160, facecolor=fig.get_facecolor())
plt.close(fig)
print('Rendered docs/MAP_OVERVIEW.png')
