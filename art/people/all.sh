#!/bin/sh
# Builds people one after the other (JOBS=4 for side by side), then packs and checks. usage: art/people/all.sh [name ...]
cd "$(dirname "$0")/../.."; B=C:/Users/Owner/apps/crew/tools/blender/blender.exe; P="$*"; [ -z "$P" ] && P="nadia margot ruben grace theo yusuf sofia amara mei arthur joss marta intruder"
mkdir -p media/people; echo $P | tr ' ' '\n' | xargs -P "${JOBS:-1}" -I{} sh -c "$B -b --factory-startup -P art/people/build.py -- {} 2>&1 | grep -E 'BUILT|rror|line ' "
node tools/pack-people.mjs | tail -30
# Nothing may come out from under a helmet, hat, vest, coat or jacket, in any movement.
$B -b --factory-startup -P art/people/check.py -- $P 2>&1 | grep -E 'THROUGH|HOLE|CHECK|rror|line ' > media/people/check.txt; tail -1 media/people/check.txt; grep -q 'CHECK passed' media/people/check.txt
