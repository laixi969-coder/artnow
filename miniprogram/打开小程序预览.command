#!/bin/zsh
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
url="http://127.0.0.1:8789/"
if ! curl --silent --fail "$url" | grep -q 'ArtNow · 小程序本机预览'; then
  launchctl submit -l local.artnow.mini.preview -- "$(command -v node)" "$PWD/preview/server.cjs"
  for n in {1..35}; do
    curl --silent --fail "$url" | grep -q 'ArtNow · 小程序本机预览' && break
    sleep 0.2
  done
fi
curl --silent --fail "$url" | grep -q 'ArtNow · 小程序本机预览' && open "$url"
