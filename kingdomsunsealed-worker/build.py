# Puts the pages of ../kingdomsunsealed into site_files.js, so the worker carries them itself. Run before wrangler deploy.
import base64, json, os
ROOT = os.path.join(os.path.dirname(__file__), '..', 'kingdomsunsealed')
TYPES = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'}
PICTURES = ('.jpg', '.png', '.woff2') # kept as base64 with a third mark
files = {}
for base, _, names in os.walk(ROOT):
    for n in names:
        ext = os.path.splitext(n)[1]
        if ext not in TYPES: raise SystemExit('no type for ' + n)
        p = os.path.join(base, n)
        name = '/' + os.path.relpath(p, ROOT).replace(os.sep, '/')
        files[name] = [TYPES[ext], base64.b64encode(open(p, 'rb').read()).decode(), 1] if ext in PICTURES else [TYPES[ext], open(p, encoding='utf-8').read()]
open(os.path.join(os.path.dirname(__file__), 'site_files.js'), 'w', encoding='utf-8').write('export default ' + json.dumps(files) + ';\n')
print(len(files), 'files')
