"""Write complete textual project files in the agreed ===FILE=== format."""
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
extensions = {'.md', '.js', '.cjs', '.mjs', '.json', '.html', '.css', '.bat', '.ps1', '.py', '.txt'}
chunks = []
for p in sorted(ROOT.rglob('*')):
    if not p.is_file() or p.suffix not in extensions or p.name == 'patch.txt':
        continue
    if '__pycache__' in p.parts or 'patch-backups' in p.parts:
        continue
    content = p.read_text(encoding='utf-8-sig').replace('\r\n', '\n')
    chunks.append('===FILE=== ' + p.relative_to(ROOT).as_posix() + '\n' + content.rstrip('\n') + '\n===END===\n')
(ROOT / 'patch.txt').write_text('\n'.join(chunks), encoding='utf-8')
print(f'Wrote {len(chunks)} complete text files to patch.txt. Runtime models and audio are embedded; separate editor files are in the ZIP.')
