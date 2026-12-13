#!/usr/bin/env bash
# Run explicitly on macOS. No sudo, no destructive changes, no paid services.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(uname -s)" != Darwin ]]; then echo "This installer is for macOS."; exit 1; fi
if ! command -v brew >/dev/null 2>&1; then echo "Homebrew required: https://brew.sh/"; exit 1; fi
if ! command -v blender >/dev/null 2>&1 && [[ ! -x /Applications/Blender.app/Contents/MacOS/Blender ]]; then brew install --cask blender; fi
for app in ffmpeg python git; do
  case "$app" in python) command -v python3 >/dev/null 2>&1 || brew install python;; *) command -v "$app" >/dev/null 2>&1 || brew install "$app";; esac
done
command -v node >/dev/null 2>&1 || brew install node
command -v npm >/dev/null 2>&1 || { echo "npm missing"; exit 1; }
python3 cinematic/download-assets.py --profile studio --out .studio-assets
mkdir -p .studio-tools
npm install --prefix .studio-tools --no-audit --no-fund --save-exact playwright@1.58.2 @gltf-transform/cli@4.3.0
.studio-tools/node_modules/.bin/playwright install chromium webkit
echo "Tools and asset library ready."
echo "Run bash build.sh to build the portfolio."
echo "Run python3 -m http.server 8080 --directory public to view it."
