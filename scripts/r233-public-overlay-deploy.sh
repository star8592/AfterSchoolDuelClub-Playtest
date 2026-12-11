#!/usr/bin/env bash
set -Eeuo pipefail
cd /tmp/asdc-r233-publish
sha=5ede3dee56375e755b4f029b9c8b99e1eba899d5
base=/var/www/games.devcontrol.dev
host=root@64.188.31.118
flags=(-F /dev/null -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=yes)
next="releases/asdc-r233-${sha:0:12}-$(date +%Y%m%d%H%M%S)"
prior="$(ssh "${flags[@]}" "$host" "readlink '$base/current'")"
remote="/tmp/asdc-r233-publish-$$"
switched=0
rollback(){
 local code=$?
 if [[ "$switched" == 1 ]];then
 ssh "${flags[@]}" "$host" "BASE='$base' PRIOR='$prior' NEXT='$next' bash -s" <<'REMOTE'
set -eu
if [[ "$(readlink "$BASE/current")" == "$NEXT" ]];then
 ln -s "$PRIOR" "$BASE/asdc-rollback-$$"; mv -Tf "$BASE/asdc-rollback-$$" "$BASE/current"
 echo "R233_ROLLED_BACK $PRIOR"
else echo "ROLLBACK_NOT_NEEDED current=$(readlink "$BASE/current")";fi
REMOTE
 fi
 exit "$code"
}
trap rollback EXIT
trap 'exit 1' INT TERM HUP
while IFS= read -r f;do case "$f" in *.mjs) node --check "/tmp/asdc-r233-lab/release/$f";; esac;done <runtime.txt
ssh "${flags[@]}" "$host" "mkdir -m 0700 '$remote'; test ! -e '$base/$next'"
scp "${flags[@]}" runtime.tgz runtime.txt sha256.txt "$host:$remote/"
ssh "${flags[@]}" "$host" "BASE='$base' PRIOR='$prior' NEXT='$next' TMP='$remote' SHA='$sha' bash -s" <<'REMOTE'
set -Eeuo pipefail
test "$(readlink "$BASE/current")" = "$PRIOR"
free0=$(df -B1 --output=avail "$BASE" | tail -1)
((free0>805306368))
mkdir "$BASE/$NEXT"
cp -al "$BASE/$PRIOR/." "$BASE/$NEXT/"
cd "$TMP"; tar -xzf runtime.tgz; sha256sum -c sha256.txt
game="$BASE/$NEXT/AfterSchoolDuelClub-Playtest"
while IFS= read -r rel; do
 dest="$game/$rel"
 [[ "$(realpath -m "$dest")" == "$game/"* ]]
 if [[ -f "$dest" ]] && cmp -s "$rel" "$dest";then continue;fi
 mkdir -p "$(dirname "$dest")"
 t=$(mktemp "$(dirname "$dest")/.asdc-copy.XXXXXX")
 install -m 0644 "$rel" "$t"
 mv -Tf "$t" "$dest"
done <runtime.txt
(cd "$game"; sha256sum -c "$TMP/sha256.txt")
printf '%s\n' "$SHA" > "$game/.r233-release-commit.new"
mv -Tf "$game/.r233-release-commit.new" "$game/.r233-release-commit"
cmp "$BASE/$PRIOR/index.html" "$BASE/$NEXT/index.html"
cmp "$BASE/$PRIOR/games.html" "$BASE/$NEXT/games.html"
test "$(stat -c %i "$BASE/$PRIOR/games.html")" = "$(stat -c %i "$BASE/$NEXT/games.html")"
test "$(readlink "$BASE/current")" = "$PRIOR"
free1=$(df -B1 --output=avail "$BASE" | tail -1)
echo "R233_STAGE_PASS $NEXT extra_bytes=$((free0-free1))"
REMOTE
switched=1
ssh "${flags[@]}" "$host" "BASE='$base' PRIOR='$prior' NEXT='$next' bash -s" <<'REMOTE'
set -eu
test "$(readlink "$BASE/current")" = "$PRIOR"
ln -s "$NEXT" "$BASE/asdc-next-$$"; mv -Tf "$BASE/asdc-next-$$" "$BASE/current"
echo "R233_ACTIVE $(readlink "$BASE/current")"
REMOTE
for rel in r45-duel/index.html r45-duel/scene/index.html;do
 curl -fsSL --connect-timeout 8 --max-time 25 "https://playmoru.com/AfterSchoolDuelClub-Playtest/$rel?verify=$sha" -o served.html
 grep -q 'r233Release=1' served.html
done
for rel in r45-duel/game.mjs r45-duel/scene/scene.mjs r45-duel/scene/r233-presentation-clock.mjs r45-duel/scene/r231-spirit-blades.mjs r45-duel/assets/research/mage.glb;do
 curl -fsSL --retry 1 --connect-timeout 8 --max-time 25 "https://playmoru.com/AfterSchoolDuelClub-Playtest/$rel?verify=$sha" | cmp - "/tmp/asdc-r233-lab/release/$rel"
 echo "PUBLIC_HASH_PASS $rel"
done
# Public actual cold browser, no local model routing.
PW_TEST_SCREENSHOT_NO_FONTS_READY=1 node /tmp/asdc-r233-lab/default-lightning-qa.cjs public >default-public.log 2>&1 || { cat default-public.log; exit 1; }
cat default-public.log
# Public guest path with original sound, actual legal Q07 card.
PW_TEST_SCREENSHOT_NO_FONTS_READY=1 node /tmp/asdc-r233-publish/moon-public.cjs >moon-public.log 2>&1 || { cat moon-public.log; exit 1; }
cat moon-public.log
test "$(ssh "${flags[@]}" "$host" "readlink '$base/current'")" = "$next"
switched=0
echo "R233_PUBLIC_DEPLOYED $next"
