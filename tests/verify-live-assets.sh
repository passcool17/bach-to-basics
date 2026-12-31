#!/usr/bin/env bash
# After each gh-pages deploy: every asset in the live index.html must sit under /bach-to-basics/ and answer 200.
# Usage: bash tests/verify-live-assets.sh [site-root] [base]
set -u
ROOT=${1:-https://passcool17.github.io}; BASE=${2:-/bach-to-basics/}
html=$(curl -fsS "$ROOT$BASE?nocache=$RANDOM") || { echo "FAIL index"; exit 1; }
fail=0
for u in $(printf '%s' "$html" | grep -oE '(src|href)="/[^"]+"' | sed -E 's/^(src|href)="//; s/"$//'); do
  case "$u" in "$BASE"*) ;; *) echo "FAIL outside base: $u"; fail=1; continue;; esac
  c=$(curl -s -o /dev/null -w '%{http_code}' "$ROOT$u"); [ "$c" = 200 ] || { echo "FAIL $c $u"; fail=1; }
done
[ $fail = 0 ] && echo "PASS live assets" ; exit $fail
