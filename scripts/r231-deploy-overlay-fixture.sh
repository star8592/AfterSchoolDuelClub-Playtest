#!/usr/bin/env bash
set -Eeuo pipefail
script="$1"
lab=$(mktemp -d /tmp/asdc-overlay-test.XXXXXX)
trap 'rm -rf -- "$lab"' EXIT
game=AfterSchoolDuelClub-Playtest/r45-duel
mkdir -p "$lab/releases/base/$game/scene" "$lab/stage/$game/scene"
printf 'untouched\n' > "$lab/releases/base/site-other.txt"
printf 'old\n' > "$lab/releases/base/$game/index.html"
ln -s releases/base "$lab/current"
for f in index.html scene/index.html; do printf 'r231Release=3\n' > "$lab/stage/$game/$f"; done
for f in game.mjs scene/scene.mjs scene/r226-mage-guest.mjs scene/r231-spirit-blades.mjs; do printf '// r231-spirit-blades.mjs\nexport const ok=true;\n' > "$lab/stage/$game/$f"; done
(cd "$lab/stage"; find "$game" -type f | sort > .asdc-runtime-manifest)
oldhash=$(sha256sum "$lab/releases/base/$game/index.html")
ASDC_WEBROOT="$lab" ASDC_SKIP_HTTP_SMOKE=1 bash "$script" "$lab/stage" asdc-r231-fixture
test "$(readlink "$lab/current")" = releases/asdc-r231-fixture
test "$oldhash" = "$(sha256sum "$lab/releases/base/$game/index.html")"
test "$(stat -c %i "$lab/releases/base/site-other.txt")" = "$(stat -c %i "$lab/current/site-other.txt")"
echo 'SUCCESS_PATH=PASS; original inode contents preserved; unrelated asset hardlinked'
set +e
ASDC_WEBROOT="$lab" ASDC_SMOKE_HOST=localhost ASDC_SMOKE_IP=127.0.0.1 bash "$script" "$lab/stage" asdc-r231-failure
code=$?
set -e
test "$code" -ne 0
test "$(readlink "$lab/current")" = releases/asdc-r231-fixture
echo 'ROLLBACK_PATH=PASS; failed smoke restored previous current'
