#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
if [ -z "${BLOOD:-}" ]; then
    if [ -x "$HOME/.blood/toolchains/v0.0.28/blood" ]; then
        BLOOD="$HOME/.blood/toolchains/v0.0.28/blood"
    else
        BLOOD=$(command -v blood)
    fi
fi
"$BLOOD" --version | grep -q 'blood 0\.0\.28 ' || { echo 'Expected Blood 0.0.28' >&2; exit 1; }
cache=$(mktemp -d "${TMPDIR:-/tmp}/crumb-brigade.XXXXXXXX")
trap 'rm -rf "$cache"' EXIT
export BLOOD_DB="$cache/store" TMPDIR="$cache/tmp" XDG_CACHE_HOME="$cache/cache"
mkdir -p "$TMPDIR" "$XDG_CACHE_HOME"
root=$PWD
cd src/sim
if [ $# -eq 0 ]; then
    set -- build sim --emit cdylib --target wasm32-unknown-unknown -o "$root/docs/play/game.wasm"
fi
"$BLOOD" "$@"
