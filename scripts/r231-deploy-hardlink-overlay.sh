#!/usr/bin/env bash
# Atomic PlayMoru release overlay. Snapshot existing site via hardlinks;
# rsync replaces only changed files (never --inplace), then atomically swaps
# current. Previous releases are retained for rollback.
set -Eeuo pipefail
WEBROOT="${ASDC_WEBROOT:-/var/www/games.devcontrol.dev}"
WEBROOT="$(realpath "$WEBROOT")"
CURRENT="$WEBROOT/current"
RELEASES="$WEBROOT/releases"
BUILD_ROOT="${1:?usage: r231-deploy-hardlink-overlay.sh BUILD_ROOT RELEASE_ID [MANIFEST]}"
RELEASE_ID="${2:?missing release id}"
MANIFEST="${3:-$BUILD_ROOT/.asdc-runtime-manifest}"
MIN_FREE_BYTES="${ASDC_MIN_FREE_BYTES:-805306368}"
SKIP_HTTP="${ASDC_SKIP_HTTP_SMOKE:-0}"
SMOKE_HOST="${ASDC_SMOKE_HOST:-playmoru.com}"
SMOKE_IP="${ASDC_SMOKE_IP:-127.0.0.1}"
[[ "$RELEASE_ID" =~ ^asdc-r[0-9]+-[A-Za-z0-9._-]+$ ]] || { echo "invalid release id" >&2; exit 2; }
[[ $EUID -eq 0 || "$WEBROOT" == /tmp/asdc-overlay-test.* ]] || { echo "must run as root" >&2; exit 2; }
[[ -L "$CURRENT" && -d "$CURRENT" && -d "$RELEASES" ]] || { echo "current release layout invalid" >&2; exit 2; }
[[ -d "$BUILD_ROOT/AfterSchoolDuelClub-Playtest/r45-duel" && -f "$MANIFEST" ]] || { echo "staged build or manifest missing" >&2; exit 2; }
NEW="$RELEASES/$RELEASE_ID"
[[ ! -e "$NEW" ]] || { echo "release already exists; refusing overwrite" >&2; exit 2; }
OLD_LINK="$(readlink "$CURRENT")"
OLD_REAL="$(readlink -f "$CURRENT")"
[[ -d "$OLD_REAL/AfterSchoolDuelClub-Playtest/r45-duel" ]] || { echo "old release game missing" >&2; exit 2; }
free="$(df -B1 --output=avail "$WEBROOT" | tail -1 | tr -d ' ')"
(( free >= MIN_FREE_BYTES )) || { echo "insufficient disk headroom: $free bytes" >&2; exit 3; }
while IFS= read -r rel; do
 [[ -z "$rel" || "$rel" == \#* ]] && continue
 [[ "$rel" == AfterSchoolDuelClub-Playtest/r45-duel/* && "$rel" != *../* && "$rel" != */.. && "$rel" != */./* ]] || { echo "manifest path outside game root: $rel" >&2; exit 4; }
 [[ -f "$BUILD_ROOT/$rel" && ! -L "$BUILD_ROOT/$rel" ]] || { echo "missing/unsafe staged file: $rel" >&2; exit 4; }
done < "$MANIFEST"
mkdir "$NEW"
switched=0
rollback() {
 local status=$?
 if (( switched )) && [[ "$(readlink "$CURRENT")" == "releases/$RELEASE_ID" ]]; then
  local tmp="$WEBROOT/.current-rollback-$RELEASE_ID"
  ln -s "$OLD_LINK" "$tmp"
  mv -Tf "$tmp" "$CURRENT"
  echo "ROLLBACK restored $OLD_LINK" >&2
 fi
 exit "$status"
}
trap rollback ERR
# Source path with /./ dereferences only the root current symlink. Inner
# symlinks, if any, remain symlinks. Files are hardlinked; directories are new.
cp -al "$CURRENT/." "$NEW/"
# rsync's default temp-file + rename semantics break only changed hardlinks.
# Never add --inplace. No --delete: old unrelated files and rollback data survive.
while IFS= read -r rel; do
 [[ -z "$rel" || "$rel" == \#* ]] && continue
 dest="$NEW/$rel"
 [[ "$(realpath -m "$dest")" == "$NEW/"* ]] || { echo "unsafe destination: $rel" >&2; false; }
 if [[ -f "$dest" ]] && cmp -s "$BUILD_ROOT/$rel" "$dest"; then continue; fi
 mkdir -p "$(dirname "$dest")"
 tmp="$(mktemp "$(dirname "$dest")/.asdc-copy.XXXXXX")"
 install -m 0644 "$BUILD_ROOT/$rel" "$tmp"
 mv -Tf "$tmp" "$dest"
 cmp -s "$BUILD_ROOT/$rel" "$dest"
done < "$MANIFEST"
# Preflight critical versioned entrypoints before switching.
grep -q 'r231Release=3' "$NEW/AfterSchoolDuelClub-Playtest/r45-duel/index.html"
grep -q 'r231Release=3' "$NEW/AfterSchoolDuelClub-Playtest/r45-duel/scene/index.html"
grep -q 'r231-spirit-blades.mjs' "$NEW/AfterSchoolDuelClub-Playtest/r45-duel/scene/r226-mage-guest.mjs"
for f in r45-duel/game.mjs r45-duel/scene/scene.mjs r45-duel/scene/r226-mage-guest.mjs r45-duel/scene/r231-spirit-blades.mjs; do
 [[ -f "$NEW/AfterSchoolDuelClub-Playtest/$f" ]] || { echo "runtime file missing: $f" >&2; false; }
 node --check "$NEW/AfterSchoolDuelClub-Playtest/$f"
done
marker="$NEW/AfterSchoolDuelClub-Playtest/.r231-release-commit"
printf '%s\n' "$RELEASE_ID" > "$marker.tmp"
mv -Tf "$marker.tmp" "$marker"
[[ "$(readlink "$CURRENT")" == "$OLD_LINK" ]] || { echo "concurrent release changed current; abort" >&2; false; }
ln -s "releases/$RELEASE_ID" "$WEBROOT/.current-$RELEASE_ID"
mv -Tf "$WEBROOT/.current-$RELEASE_ID" "$CURRENT"
switched=1
if [[ "$SKIP_HTTP" != 1 ]]; then
 base="https://$SMOKE_HOST/AfterSchoolDuelClub-Playtest/r45-duel"
 for path in index.html game.mjs scene/index.html scene/scene.mjs scene/r226-mage-guest.mjs scene/r231-spirit-blades.mjs assets/research/mage.glb assets/research/spell-audio/blades-cast.ogg assets/research/spell-audio/blades-arrival.ogg; do
  code="$(curl --silent --show-error --fail --connect-timeout 5 --max-time 20 \
   --resolve "$SMOKE_HOST:443:$SMOKE_IP" -o /dev/null -w '%{http_code}' "$base/$path")"
  [[ "$code" == 200 ]] || { echo "HTTP smoke failed: $path $code" >&2; false; }
 done
fi
switched=0
trap - ERR
after="$(df -B1 --output=avail "$WEBROOT" | tail -1 | tr -d ' ')"
echo "DEPLOY_OK release=$RELEASE_ID old=$OLD_LINK free_before=$free free_after=$after"
echo "ROLLBACK_TARGET=$OLD_LINK (retained; no old releases deleted)"
