#!/bin/zsh -l
# Update the public website. Only builds already committed to git go up.
set -e
cd "${0:A:h}"
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
git archive HEAD builds | tar -x -C "$T"
BM_BUILDS="$T/builds" BM_SITE="$T/site" node server.mjs
WHO=$(git config user.email); URL=$(git remote get-url origin)
cd "$T/site"
git init -q -b gh-pages && git config user.email "$WHO"
git add -A && git commit -q -m "publish website"
git push -q -f "$URL" gh-pages
echo "sent, live in about a minute: https://zakeryk.github.io/build-manager/"
