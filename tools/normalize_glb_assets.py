"""Repair declarations/container embedding, preserving model and image bytes.
Requires Python 3 only. Run before build_assets.py after replacing source GLBs.
"""
from pathlib import Path
import struct,json,base64
root=Path(__file__).resolve().parents[1]
for name in ['birchtree','mapletree','pine','dumpster','campfire-logs','crop-carrot','flower-purplea','log','plant-bushsmall','zombie','raider','deer']:
    p=root/'game/assets/models'/(name+'.glb');data=p.read_bytes()
    length=struct.unpack_from('<I',data,12)[0];doc=json.loads(data[20:20+length]);tail=data[20+length:]
    binary=bytearray(tail[8:8+struct.unpack_from('<I',tail,0)[0]]) if tail else bytearray()
    changed=False
    for texture in doc.get('textures',[]):
        index=texture.get('source')
        if index is not None and doc.get('images',[])[index].get('mimeType')=='image/webp':
            texture.setdefault('extensions',{})['EXT_texture_webp']={'source':index};del texture['source'];changed=True
    if changed:
        for key in ['extensionsUsed','extensionsRequired']:
            if 'EXT_texture_webp' not in doc.setdefault(key,[]):doc[key].append('EXT_texture_webp')
    for image in doc.get('images',[]):
        uri=image.get('uri','')
        if not uri.startswith('data:'):continue
        header,payload=uri.split(',',1);raw=base64.b64decode(payload)
        while len(binary)%4:binary.append(0)
        index=len(doc.setdefault('bufferViews',[]));doc['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(raw)});binary.extend(raw)
        while len(binary)%4:binary.append(0)
        image['bufferView']=index;image['mimeType']=header[5:].split(';')[0];del image['uri'];doc['buffers'][0]['byteLength']=len(binary);changed=True
    if name in ['campfire-logs','crop-carrot','flower-purplea','log','plant-bushsmall']:
        roots={n for scene in doc.get('scenes',[]) for n in scene.get('nodes',[])}
        for node in doc.get('nodes',[]):
            if node.get('name')=='tmpParent' and any(n in roots for n in node.get('children',[])):
                node['children']=[n for n in node['children'] if n not in roots];changed=True
    if name in ['zombie','raider']:
        for animation in doc.get('animations',[]):
            channels=animation['channels'];animation['channels']=[c for c in channels if not ('skin' in doc['nodes'][c['target']['node']] and c['target']['path'] in ['translation','rotation','scale'])]
            if len(channels)!=len(animation['channels']):changed=True
    for node in doc.get('nodes',[]):
        if node.get('children')==[]:del node['children'];changed=True
    if name=='deer':
        parents={child:i for i,n in enumerate(doc.get('nodes',[])) for child in n.get('children',[])}
        def ancestors(index):
            result=[index]
            while index in parents:index=parents[index];result.append(index)
            return result
        for skin in doc.get('skins',[]):
            chains=[ancestors(j) for j in skin['joints']]
            common=next((n for n in chains[0] if all(n in chain for chain in chains)),None)
            if 'skeleton' in skin and skin['skeleton']!=common:
                if common is None:del skin['skeleton']
                else:skin['skeleton']=common
                changed=True
    if not changed:continue
    text=json.dumps(doc,separators=(',',':')).encode('utf8');text+=b' '*((-len(text))%4)
    out=struct.pack('<III',0x46546c67,2,12+8+len(text)+8+len(binary))+struct.pack('<II',len(text),0x4e4f534a)+text+struct.pack('<II',len(binary),0x004e4942)+binary
    p.write_bytes(out);print(name+': fixed glTF declarations/embedded resources')
