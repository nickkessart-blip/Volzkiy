from pathlib import Path
import base64,json,mimetypes
root=Path(__file__).resolve().parents[1]
audio={p.name:'data:'+('audio/ogg' if p.suffix=='.ogg' else 'audio/mpeg')+';base64,'+base64.b64encode(p.read_bytes()).decode('ascii') for p in sorted((root/'game/assets/audio').iterdir()) if p.suffix in ['.ogg','.mp3']}
(root/'game/js/world/audio-data.js').write_text('window.RUBEZH_AUDIO = '+json.dumps(audio,separators=(',',':'))+';\n',encoding='utf8')
print(len(audio),'audio files embedded')
