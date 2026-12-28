#!/usr/bin/env bash
# Builds the site and publishes dist/ to the gh-pages branch, which GitHub
# Pages serves at kennedymacgregor.com. Run with: npm run deploy
set -euo pipefail
cd "$(dirname "$0")/.."
remote=$(git remote get-url origin)
# dist/ gets a repository of its own, which doesn't inherit this one's author.
# Without one, Git would make an address from the computer's network name.
name=$(git config user.name) && email=$(git config user.email) || {
  echo "Set git user.name and user.email for this project first." >&2
  exit 1
}
npm run build
cd dist
touch .nojekyll
rm -rf .git
git init -q -b gh-pages
git add -A
git -c user.name="$name" -c user.email="$email" commit -q -m "Deploy $(date -u +%Y-%m-%dT%H:%M:%SZ)"
git push -q --force "$remote" gh-pages
rm -rf .git
echo "Deployed to gh-pages."
