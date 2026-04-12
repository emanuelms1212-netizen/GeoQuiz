#!/bin/bash
# Downloads the world TopoJSON map file for offline play.
# Run once after npm install:  bash scripts/download-map.sh

set -e
OUT="public/data/maps/countries-110m.json"
URL="https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"

mkdir -p "$(dirname "$OUT")"

echo "⬇  Downloading world map data..."
if command -v curl &>/dev/null; then
  curl -fsSL "$URL" -o "$OUT"
elif command -v wget &>/dev/null; then
  wget -q "$URL" -O "$OUT"
else
  node -e "
    const https = require('https'), fs = require('fs');
    const file = fs.createWriteStream('$OUT');
    https.get('$URL', r => { r.pipe(file); file.on('finish', () => { file.close(); console.log('Done.'); }); });
  "
fi

SIZE=$(wc -c < "$OUT" | tr -d ' ')
echo "✓  Saved $OUT ($SIZE bytes)"
echo "   Map Quiz will now work offline."
