#!/usr/bin/env bash
set -euo pipefail
root=$(cd "$(dirname "$0")/../.." && pwd)
moqui=${MOQUI_BIN:-$(command -v moqui || echo "$HOME/.local/share/mr-otel-build/moqui")}
chromium=${CHROMIUM:-$(ls -d "$HOME"/.cache/ms-playwright/chromium_headless_shell-*/chrome-headless-shell-linux64/chrome-headless-shell 2>/dev/null | sort -V | tail -1)}
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
web="$work/components/base/webroot"
mkdir -p "$web/screen/webroot/libs/material-symbols" "$work/components/addon/mr-map"
: > "$web/screen/webroot/libs/material-symbols/outlined.css"
echo '<component name="webroot"/>' > "$web/component.xml"
echo '<components><component-dir location="base"/><component-dir location="addon"/></components>' > "$work/components/components.xml"
stage="$work/components/addon/mr-map"
tar -C "$root" --exclude=.git --exclude=./target -cf - . | tar -C "$stage" -xf -
find "$stage/test/client" -maxdepth 1 -name '*.spec.js' -delete
mkdir -p "$stage/test/client/fixes"
cp "$root"/test/fixes/*.spec.js "$stage/test/client/fixes/"
(cd "$work" && MOQUI_RUNTIME="$work" "$moqui" test-client mr-map --offline --fail-on-skip --chromium "$chromium" --out "$work/out" --spec P3ReleaseBugs)
