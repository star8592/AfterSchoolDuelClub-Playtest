#!/usr/bin/env bash
set -euo pipefail
dest="${1:-research/r225-techartist/mage.glb}"
mkdir -p "$(dirname "$dest")"
tmp=$(mktemp "${dest}.XXXXXX")
trap 'rm -f "$tmp"' EXIT
curl -fL --retry 2 --connect-timeout 10 --max-time 90 https://raw.githubusercontent.com/iamtechartist/spell-vfx-pack/5a764d3b5b56ead6e235df424413157b5d4042f1/public/models/mage.glb -o "$tmp"
printf '%s  %s\n' 3be0c4877384d21d384b1201cf58f8549a9915015aef776b606c3ac3615a2f42 "$tmp" | sha256sum -c -
mv "$tmp" "$dest"
