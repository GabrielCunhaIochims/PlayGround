#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be numeric: $PORT" >&2; exit 1; }

# Install dependencies only when missing or newer manifests invalidate the install.
if [[ -f "$PROJECT_DIR/package.json" ]]; then
  if [[ ! -d "$PROJECT_DIR/node_modules" || "$PROJECT_DIR/package.json" -nt "$PROJECT_DIR/node_modules/.package-lock.json" || ( -f "$PROJECT_DIR/package-lock.json" && "$PROJECT_DIR/package-lock.json" -nt "$PROJECT_DIR/node_modules/.package-lock.json" ) ]]; then
    if [[ -f "$PROJECT_DIR/package-lock.json" ]]; then
      /usr/bin/time -p npm ci --no-audit --no-fund
    else
      /usr/bin/time -p npm install --no-audit --no-fund
    fi
  fi
  if /usr/bin/time -p node -e 'const p=require(process.argv[1]); process.exit(p.scripts?.build ? 0 : 1)' "$PROJECT_DIR/package.json"; then
    /usr/bin/time -p npm run build
  fi
fi

# Always serve a project-owned static build directory. Copy plain static projects
# into dist so deploy metadata points at an explicit build output.
STATIC_DIR="$PROJECT_DIR/dist"
for candidate in "$PROJECT_DIR/dist" "$PROJECT_DIR/build" "$PROJECT_DIR/out"; do
  if [[ -f "$candidate/index.html" ]]; then STATIC_DIR="$candidate"; break; fi
done
if [[ ! -f "$STATIC_DIR/index.html" && -f "$PROJECT_DIR/index.html" ]]; then
  /usr/bin/time -p mkdir -p "$STATIC_DIR"
  /usr/bin/time -p node --input-type=module - "$PROJECT_DIR" "$STATIC_DIR" <<'NODE'
import { cp, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
const [source, target] = process.argv.slice(2).map(resolve);
for (const name of await readdir(source)) {
  if (['.git', '.omgithub', '.agents', '.opencode-web', 'node_modules', 'dist', 'build', 'out'].includes(name)) continue;
  const from = join(source, name), to = join(target, name);
  if ((await stat(from)).isDirectory() && ['assets', 'public', 'images', 'fonts', 'sounds', 'models'].includes(name)) await cp(from, to, { recursive: true, force: true });
  else if (name === 'index.html' || /\.(css|js|mjs|json|svg|png|jpe?g|webp|ico|woff2?|ttf|glb|gltf|mp3|ogg)$/i.test(name)) await cp(from, to, { recursive: true, force: true });
}
NODE
fi
if [[ ! -f "$STATIC_DIR/index.html" ]]; then
  echo "No built static index.html found under $PROJECT_DIR (expected dist/index.html or a source index.html)." >&2
  exit 1
fi

# OPENCODE_WEB_DIR stores worker metadata only; the app and build stay in PROJECT_DIR.
WEB_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"
/usr/bin/time -p mkdir -p "$WEB_DIR"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const p=process.argv[1], d=process.argv[2]; fs.writeFileSync(p, JSON.stringify({project:process.argv[3],directory:d}));' "$WEB_DIR/deployment-output.json" "$STATIC_DIR" "$PROJECT_DIR"

# Built-in static server: no extra runtime package is needed.
/usr/bin/time -p node --input-type=module - "$STATIC_DIR" "$PORT" <<'NODE'
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import { extname, resolve, sep } from 'node:path';
const root = resolve(process.argv[2]);
const port = Number(process.argv[3]);
const types = { '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8', '.mjs':'text/javascript; charset=utf-8', '.json':'application/json; charset=utf-8', '.svg':'image/svg+xml', '.png':'image/png', '.jpg':'image/jpeg', '.jpeg':'image/jpeg', '.webp':'image/webp', '.ico':'image/x-icon', '.woff':'font/woff', '.woff2':'font/woff2', '.glb':'model/gltf-binary', '.gltf':'model/gltf+json', '.mp3':'audio/mpeg', '.ogg':'audio/ogg' };
createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403); res.end('Forbidden'); return; }
    let info;
    try { info = await stat(file); } catch {}
    if (info?.isDirectory()) file = resolve(file, 'index.html');
    try { info = await stat(file); } catch {}
    if (!info?.isFile()) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': types[extname(file).toLowerCase()] || 'application/octet-stream', 'Content-Length': info.size, 'Cache-Control': 'no-cache' });
    createReadStream(file).pipe(res);
  } catch (error) { res.writeHead(400); res.end('Bad request'); }
}).listen(port, '0.0.0.0', () => console.log(`Serving ${root} on 0.0.0.0:${port}`));
NODE
