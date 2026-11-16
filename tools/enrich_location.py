"""Apply sourced housing facts and mapped garage/pitch areas to the location dataset.
Run after prepare_map.py. Source records and the OSM snapshot are bundled.
"""
from pathlib import Path
import json,xml.etree.ElementTree as E,math,gzip
root=Path(__file__).resolve().parents[1]; d=json.loads((root/'data/location.json').read_text());rows=json.loads((root/'data/housing_registry.json').read_text()); by={str(x['number']):x for x in rows}
for b in d['buildings']:
 n=b['tags'].get('addr:housenumber','');valid={'1':'1192519759','2':'355450347','3':'355450352','4':'355450388','5':'355450357','6':'355450364','7':'355450389','8':'355450393','9':'355450368','10':'355450360','11':'355450367','12':'355450399','17':'355450335','18':'355450400','19':'355453663'};r=by.get(n) if valid.get(n)==b['osm_id'] else None
 if r:
  r=r.copy()
  for k in ['floors','entrances','apartments','year']:r[k]=int(r[k])
  r['floorHeight']=2.8;r['ceilingHeight']=2.64;r['dimensions_status']='OSM footprint; vertical dimensions reconstructed, not measured'
  r['layout_status']='reconstructed_generic_not_asbuilt';r['unitNumberStatus']='generated_numbering_not_surveyed';r['seriesRaw']=r['series'];r['series']=r['series'].split(',')[0]
  if n in ['1','10']:r['series']=r['series'].replace('11-','II-');r['normalization_status']='inference: registry prints 11, interpreted as Roman II'
  if n in ['17','18']:r['conflict']='Registry counts 6 floors; visible residential storeys require survey. Rendered 6 pending verification.'
  b['housing']=r;b['height']=r['floors']*r['floorHeight']+.85;b['height_status']='registry_floors_assumed_spacing';b['kind']='residential';b['name']='Безымянная, '+n
 if b['osm_id']=='355450333':b.update(height=7.0,kind='retail',name='Пятёрочка · торговое здание №13',height_status='panorama_2024_two_storeys_estimate')
 if b['osm_id']=='355450358':b.update(height=3.4,kind='market_candidate',name='Торговый павильон · положение крытого рынка требует сверки')
 if b['osm_id']=='355450334':b.update(kind='school',name='Школа · Безымянная, 84',height=7.2)
 if b['osm_id']=='355450339':b.update(kind='kindergarten',name='Детский сад · Безымянная, 85',height=7.1)
d['version']='0.2.0-settlement-interiors';d['surveyDate']='2026-10-28'
tree=E.parse(gzip.open(root/'research/snapshots/osm.xml.gz','rb')).getroot();nodes={n.attrib['id']:(float(n.attrib['lon']),float(n.attrib['lat'])) for n in tree.findall('node')};origin=d['origin'];sx=math.pi*6378137/180*math.cos(math.radians(origin[1]));sz=math.pi*6378137/180
extras={'garages':[],'pitches':[]}
for w in tree.findall('way'):
 tags={t.attrib['k']:t.attrib['v'] for t in w.findall('tag')};kind='garages' if tags.get('landuse')=='garages' else 'pitches' if tags.get('leisure')=='pitch' else None
 if not kind:continue
 ids=[n.attrib['ref'] for n in w.findall('nd')];p=[nodes[i] for i in ids if i in nodes]
 if len(p)<4 or p[0]!=p[-1]:continue
 p=p[:-1];poly=[[round((x-origin[0])*sx,3),round((origin[1]-y)*sz,3)] for x,y in p]
 if not any(d['extent'][0][0]<x<d['extent'][1][0] and d['extent'][0][1]<z<d['extent'][1][1] for x,z in poly):continue
 extras[kind].append({'osm_id':w.attrib['id'],'polygon':poly,'tags':tags,'status':'mapped_polygon; equipment/bays reconstructed'})
d['details']=extras;d['unlocated']=[{'name':'Заброшенный лагерь','status':'user_reported_location_unknown','note':'Historical list mentions Zvezdochka in Muransky Bor; no reliable match for the abandoned camp.'},{'name':'Старая свалка','status':'user_reported_location_unknown'},{'name':'Военные объекты','status':'user_reported_location_unknown'}]
(root/'data/location.json').write_text(json.dumps(d,ensure_ascii=False,separators=(',',':')),encoding='utf8');(root/'game/js/world/location-data.js').write_text('window.RUBEZH_MAP='+json.dumps(d,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf8')
geo=json.loads((root/'data/volzhsky_utes.geojson').read_text());buildings={b['id']:b for b in d['buildings']}
for f in geo['features']:
 b=buildings.get(f.get('id') or f.get('properties',{}).get('id'))
 if b:f['properties'].update({k:b[k] for k in ['height','height_status','name','kind']});f['properties'].update({'housing':b['housing']} if b.get('housing') else {})
geo['features']=[f for f in geo['features'] if not str(f.get('id','')).startswith('detail-')]
for kind,items in extras.items():
 for item in items:geo['features'].append({'type':'Feature','id':'detail-'+kind+'-'+item['osm_id'],'properties':{'layer':kind,'status':item['status'],'osm_id':item['osm_id']},'geometry':{'type':'Polygon','coordinates':[[[origin[0]+x/sx,origin[1]-z/sz] for x,z in item['polygon']+[item['polygon'][0]]]]}})
(root/'data/volzhsky_utes.geojson').write_text(json.dumps(geo,ensure_ascii=False,separators=(',',':')),encoding='utf8')
print('homes',len(by),'entrances',sum(int(r['entrances']) for r in rows),'apartments',sum(int(r['apartments']) for r in rows),'garages areas',len(extras['garages']),'pitches',len(extras['pitches']))
