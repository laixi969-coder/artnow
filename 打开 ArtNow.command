#!/bin/zsh
set -eu
cd "${0:A:h}/../artnow-workbench/whole"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
exec python3 -B launcher.py "$@"
