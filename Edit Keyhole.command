#!/bin/zsh
cd "${0:A:h}" || exit 1
for runtime in "$(command -v node)" /Applications/ChatGPT.app/Contents/Resources/node /opt/homebrew/bin/node /usr/local/bin/node; do
  if [[ -x "$runtime" ]] && "$runtime" -e 'process.exit(Number(process.versions.node.split(".")[0]) < 22 ? 1 : 0)'; then
    exec "$runtime" scripts/keyhole-editor.mjs
  fi
done
echo "The paint editor needs Node.js 22 or newer. This project uses Node.js 24."
exit 1
