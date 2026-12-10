#!/usr/bin/env bash
# usage: run_layers.sh name   (run from design/v9_사람)
n="$1"; D="$(pwd -W)"
bash ../../../tools/codex-image.sh "$D" "jobs/$n.txt" human_base2.png > jobs/$n.log 2>&1
for p in "/c/Users/Public/Documents/ESTsoft/CreatorTemp/$n.png" "$n.png"; do [ -f "$p" ] && cp "$p" layers/$n.png && echo ok > jobs/$n.done && break; done
