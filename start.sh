#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
: "${OPENCODE_WEB_DIR:?OPENCODE_WEB_DIR must point to worker metadata}"
PORT="${PORT:-3000}"
export PORT PROJECT_DIR

if [[ -f package-lock.json ]]; then
  /usr/bin/time -p npm ci --no-audit --no-fund
else
  /usr/bin/time -p npm install --no-audit --no-fund
fi

/usr/bin/time -p mkdir -p "$PROJECT_DIR/dist" "$OPENCODE_WEB_DIR"
/usr/bin/time -p cp "$PROJECT_DIR/index.html" "$PROJECT_DIR/game.js" "$PROJECT_DIR/dist/"
/usr/bin/time -p node -e 'const fs=require("node:fs"); const path=require("node:path"); const project=process.env.PROJECT_DIR; const page=path.join(project,"dist","index.html"); let html=fs.readFileSync(page,"utf8"); if(!html.includes("rel=\"icon\"")) html=html.replace("</head>","<link rel=\"icon\" href=\"data:,\"></head>"); fs.writeFileSync(page,html); const output={project,directory:path.resolve(project,"dist")}; fs.writeFileSync(path.join(process.env.OPENCODE_WEB_DIR,"deployment-output.json"),JSON.stringify(output));'
/usr/bin/time -p node "$PROJECT_DIR/scripts/serve-static.mjs"
