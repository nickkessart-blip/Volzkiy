from pathlib import Path
import json,base64,hashlib
root=Path(__file__).resolve().parents[1];assets={};manifest=[]
for p in sorted((root/'game/assets/models').glob('*.glb')):
 if p.stem.startswith('RUBEZH_'):continue
 data=p.read_bytes()
 if data[:4]!=b'glTF':raise ValueError(str(p)+' is not GLB')
 assets[p.stem]=base64.b64encode(data).decode('ascii')
 manifest.append({'name':p.stem,'file':'game/assets/models/'+p.name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest(),'license':'CC0-1.0','creator':'Quaternius' if p.stem in ['walker','birchtree','mapletree','pine','zombie','deer','gun_pistol','gun_rifle','raider','horse'] else 'Kenney'})
(root/'game/js/world/asset-data.js').write_text('window.RUBEZH_ASSETS = '+json.dumps(assets,separators=(',',':'))+';\n',encoding='utf8')
(root/'data/asset_manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(len(assets),'models embedded for offline file:// launch')
