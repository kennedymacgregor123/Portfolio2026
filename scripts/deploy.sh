#!/usr/bin/env bash
# Builds the site and publishes dist/ to the gh-pages branch, which GitHub
# Pages serves at kennedymacgregor.com. Run with: npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."
remote=$(git remote get-url origin)
npm run build
cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git commit -q -m "Deploy $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push -q --force "$remote" gh-pages
rm -rf .git
echo "Deployed to gh-pages."
